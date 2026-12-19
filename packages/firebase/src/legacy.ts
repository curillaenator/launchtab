import {
  doc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type DocumentReference,
  type Transaction,
} from 'firebase/firestore';
import { compressContent } from './content';
import type { ContentNode, Link, Note, NoteImage, Preferences, Space, Values } from './entities';
import { ordersFor } from './order';
import { createProfileOnce } from './preferences';
import { newId, paths, toStoredBytes, updated, type UserStore } from './store';

// Перенос из старого приложения, см. docs/specs/009-migration.md. Старые документы только читаются

/** Справка лежит в общем спейсе, который есть у каждого пользователя. */
const SHARED_SPACE_ID = 'launch-documents';

export interface LegacyNote {
  id: string;
  title: string;
  isLocked: boolean;
  createdAt: Date | null;
}

export interface LegacySpace {
  id: string;
  name: string;
  createdAt: Date | null;
  /** Заметки этого спейса должны остаться открытыми для всех. */
  isShared: boolean;
  notes: LegacyNote[];
}

export interface LegacyLink {
  title: string;
  address: string;
  iconUrl: string | null;
}

export interface LegacyProfile {
  settings: Record<string, unknown>;
  groups: { name: string; links: LegacyLink[] }[];
  spaces: LegacySpace[];
  lastSpaceId: string | null;
}

type Fields = Record<string, unknown>;

const toFields = (value: unknown): Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : {};
const toList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
/** Названия в новой базе не длиннее 500 знаков. */
const toName = (value: unknown) => (typeof value === 'string' ? value.slice(0, 500) : '');
const toDate = (value: unknown) => (typeof value === 'number' && value > 0 ? new Date(value) : null);

async function read({ db }: UserStore, collection: string, id: string): Promise<Fields | null> {
  return (await getDocFromServer(doc(db, collection, id))).data() ?? null;
}

/** ID дочерних заметок. Порядок задаёт число, при равенстве порядок полей, как в старом списке. */
const childIds = (hierarchy: unknown) =>
  Object.entries(toFields(hierarchy))
    .sort(([, a], [, b]) => Number(a) - Number(b))
    .map(([id]) => id);

/** Свои заметки спейса. Вложенная встаёт сразу после родительской. */
async function readNotes(store: UserStore, ids: string[], seen: Set<string>): Promise<LegacyNote[]> {
  const fresh = ids.filter((id) => !seen.has(id));
  fresh.forEach((id) => seen.add(id));
  const units = await Promise.all(fresh.map((id) => read(store, 'units', id)));

  const branches = fresh.map(async (id, index): Promise<LegacyNote[]> => {
    const unit = units[index];
    if (!unit) return [];
    const children = await readNotes(store, childIds(unit.hierarchy), seen);
    if (unit.createdBy !== store.uid) return children;
    const { name, locked, createdAt } = unit;
    return [{ id, title: toName(name), isLocked: locked === true, createdAt: toDate(createdAt) }, ...children];
  });
  return (await Promise.all(branches)).flat();
}

async function readSpace(store: UserStore, id: string, seen: Set<string>): Promise<LegacySpace | null> {
  const space = await read(store, 'spaces', id);
  if (!space) return null;
  const notes = await readNotes(store, childIds(space.hierarchy), seen);
  // Чужой спейс нужен, только если в нём есть свои заметки
  if (space.createdBy !== store.uid && notes.length === 0) return null;
  const { name, createdAt } = space;
  return { id, name: toName(name), createdAt: toDate(createdAt), isShared: id === SHARED_SPACE_ID, notes };
}

/** Всё, что пользователь хранил в старом приложении, кроме текста заметок. null, если его там не было. */
export async function readLegacyProfile(store: UserStore): Promise<LegacyProfile | null> {
  const [user, bookmarks] = await Promise.all([read(store, 'users', store.uid), read(store, 'bookmarks', store.uid)]);
  if (!user && !bookmarks) return null;

  const spaceIds = [...new Set(toList(user?.spaces).filter((id) => typeof id === 'string' && id !== ''))] as string[];
  const seen = new Set<string>();
  const spaces = await Promise.all(spaceIds.map((id) => readSpace(store, id, seen)));

  return {
    settings: toFields(user?.settings),
    groups: toList(bookmarks?.bookmarks).map((group) => {
      const { name, pages } = toFields(group);
      return {
        name: toName(name),
        links: toList(pages).map((page) => {
          const { name: title, link, iconURL } = toFields(page);
          return {
            title: toName(title),
            address: typeof link === 'string' ? link : '',
            iconUrl: typeof iconURL === 'string' ? iconURL : null,
          };
        }),
      };
    }),
    spaces: spaces.filter((space) => space !== null),
    lastSpaceId: typeof user?.lastViewedSpace === 'string' ? user.lastViewedSpace : null,
  };
}

/** Сжатый документ TipTap 2. null, если текста в базе нет. */
export async function readLegacyBody(store: UserStore, noteId: string): Promise<string | null> {
  const body = (await read(store, 'notes', noteId))?.tiptap;
  return typeof body === 'string' ? body : null;
}

/** Правила не принимают дату из будущего, а часы старого устройства могли спешить. */
const createdAs = (createdAt: Date | null) => ({
  createdAt: createdAt && createdAt.getTime() < Date.now() - 60_000 ? Timestamp.fromDate(createdAt) : serverTimestamp(),
  ...updated(),
});

/** Профиль уже есть: перенос закончило другое устройство. Писать дальше нельзя, там могли начаться правки. */
export class AlreadyMigratedError extends Error {
  override name = 'AlreadyMigratedError';
}

export interface ImportedNote {
  id: string;
  values: Pick<Note, 'spaceId' | 'title' | 'order' | 'isLocked'>;
  content: ContentNode;
  schemaVersion: number;
  images: { id: string; image: Omit<Values<NoteImage>, 'noteId'> }[];
  createdAt: Date | null;
}

/**
 * Создаёт заметку, если её ещё нет. Сама заметка пишется после картинок: прерванный перенос
 * при повторе доделает то, чего не хватает. Без сети завершается ошибкой, а не ждёт подключения.
 */
export async function importNote(store: UserStore, note: ImportedNote) {
  const { preferences, notes, noteBodies, noteImages } = paths(store);
  const content = toStoredBytes(await compressContent(note.content));
  const images = note.images.map(({ id, image }) => ({ id, ...image, data: toStoredBytes(image.data) }));

  const createOnce = (ref: DocumentReference, write: (transaction: Transaction) => void) =>
    runTransaction(store.db, async (transaction) => {
      if ((await transaction.get(preferences)).exists()) throw new AlreadyMigratedError();
      if (!(await transaction.get(ref)).exists()) write(transaction);
    });

  for (const { id, ...image } of images) {
    const ref = doc(noteImages, id);
    await createOnce(ref, (transaction) =>
      transaction.set(ref, { ...image, noteId: note.id, ...createdAs(note.createdAt) }),
    );
  }
  const ref = doc(notes, note.id);
  await createOnce(ref, (transaction) => {
    const { schemaVersion, createdAt, values } = note;
    transaction.set(ref, { ...values, parentId: null, publishedAt: null, ...createdAs(createdAt) });
    transaction.set(doc(noteBodies, note.id), { content, schemaVersion, ...createdAs(createdAt) });
  });
}

export interface ImportedProfile {
  preferences: Values<Preferences>;
  groups: { name: string; links: Pick<Link, 'title' | 'url' | 'iconUrl'>[] }[];
  spaces: (Pick<Space, 'id' | 'name'> & { createdAt: Date | null })[];
}

/** Завершает перенос: группы, ссылки, спейсы и настройки появляются вместе. Наличие настроек означает, что он закончен. */
export async function importProfile(store: UserStore, { preferences, groups, spaces }: ImportedProfile) {
  const refs = paths(store);
  const groupOrders = ordersFor(groups.length);
  const spaceOrders = ordersFor(spaces.length);

  await createProfileOnce(store, (transaction) => {
    transaction.set(refs.preferences, { ...preferences, ...createdAs(null) });
    groups.forEach(({ name, links }, index) => {
      const groupId = newId(store);
      transaction.set(doc(refs.linkGroups, groupId), { name, order: groupOrders[index], ...createdAs(null) });
      const linkOrders = ordersFor(links.length);
      links.forEach((link, place) =>
        transaction.set(doc(refs.links, newId(store)), {
          ...link,
          groupId,
          order: linkOrders[place],
          ...createdAs(null),
        }),
      );
    });
    spaces.forEach(({ id, name, createdAt }, index) =>
      transaction.set(doc(refs.spaces, id), { name, order: spaceOrders[index], ...createdAs(createdAt) }),
    );
  });
}
