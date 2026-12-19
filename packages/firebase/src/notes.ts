import {
  doc,
  getDoc,
  getDocFromCache,
  getDocFromServer,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  waitForPendingWrites,
  where,
  writeBatch,
  type DocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';
import { compressContent, decompressContent, findImageIds, replaceImageIds } from './content';
import type { ContentNode, Note, NoteBody, NoteImage, Space, Values } from './entities';
import { unpublishNote } from './publishing';
import {
  created,
  deleteAll,
  newId,
  paths,
  readEntity,
  toStoredBytes,
  updated,
  watchList,
  type UserStore,
} from './store';

export const watchSpaces = (store: UserStore, onData: (spaces: Space[]) => void, onError: (error: Error) => void) =>
  watchList(query(paths(store).spaces, orderBy('order')), onData, onError);

export async function createSpace(store: UserStore, spaceId: string, values: Values<Space>) {
  await setDoc(doc(paths(store).spaces, spaceId), { ...values, ...created() });
}

export async function updateSpace(store: UserStore, spaceId: string, values: Partial<Values<Space>>) {
  await updateDoc(doc(paths(store).spaces, spaceId), { ...values, ...updated() });
}

/** Заметки всех спейсов без содержимого. */
export const watchNotes = (store: UserStore, onData: (notes: Note[]) => void, onError: (error: Error) => void) =>
  watchList(query(paths(store).notes, orderBy('order')), onData, onError);

async function getSpaceNotes(store: UserStore, spaceId: string): Promise<Note[]> {
  const snapshot = await getDocs(query(paths(store).notes, where('spaceId', '==', spaceId)));
  return snapshot.docs.map((item) => readEntity<Note>(item)!);
}

/** Ссылки на все документы заметки, сама заметка последняя. */
async function getNoteRefs(store: UserStore, noteId: string) {
  const { notes, noteBodies, noteImages } = paths(store);
  const images = await getDocs(query(noteImages, where('noteId', '==', noteId)));
  return [...images.docs.map((item) => item.ref), doc(noteBodies, noteId), doc(notes, noteId)];
}

/** Удаляет спейс со всеми заметками, в том числе опубликованными копиями. */
export async function deleteSpace(store: UserStore, spaceId: string) {
  const notes = await getSpaceNotes(store, spaceId);
  for (const note of notes) if (note.publishedAt) await unpublishNote(store, note.id);

  const refs = await Promise.all(notes.map((note) => getNoteRefs(store, note.id)));
  await deleteAll(store.db, [...refs.flat(), doc(paths(store).spaces, spaceId)]);
}

export async function createNote(
  store: UserStore,
  noteId: string,
  values: Pick<Note, 'spaceId' | 'title' | 'order'>,
  content: ContentNode,
  schemaVersion: number,
) {
  const { notes, noteBodies } = paths(store);
  const data = toStoredBytes(await compressContent(content));

  const batch = writeBatch(store.db);
  batch.set(doc(notes, noteId), { ...values, parentId: null, isLocked: false, publishedAt: null, ...created() });
  batch.set(doc(noteBodies, noteId), { content: data, schemaVersion, ...created() });
  await batch.commit();
}

/** Перенос в другой спейс: новые spaceId и order. Содержимое, картинки и адрес не меняются. */
export async function updateNote(
  store: UserStore,
  noteId: string,
  values: Partial<Pick<Note, 'spaceId' | 'order' | 'isLocked'>>,
) {
  await updateDoc(doc(paths(store).notes, noteId), { ...values, ...updated() });
}

/** Удаляет заметку с картинками и опубликованной копией. Нужна сеть: иначе известны не все картинки. */
export async function deleteNote(store: UserStore, noteId: string) {
  const note = readEntity<Note>(await getDoc(doc(paths(store).notes, noteId)));
  if (!note) return;
  if (note.publishedAt) await unpublishNote(store, noteId);
  await deleteAll(store.db, await getNoteRefs(store, noteId));
}

type StoredBody = Omit<NoteBody, 'content' | 'version'> & { content: Uint8Array<ArrayBuffer> };

/** Точное время сервера строкой, которую можно сравнивать. null, пока запись не дошла до сервера. */
function readVersion(snapshot: DocumentSnapshot): string | null {
  if (snapshot.metadata.hasPendingWrites) return null;
  const { seconds, nanoseconds } = snapshot.get('updatedAt') as Timestamp;
  return `${String(seconds).padStart(12, '0')}.${String(nanoseconds).padStart(9, '0')}`;
}

async function readBody(snapshot: DocumentSnapshot): Promise<NoteBody | null> {
  const body = readEntity<StoredBody>(snapshot);
  return body && { ...body, content: await decompressContent(body.content), version: readVersion(snapshot) };
}

export async function getNoteBody(store: UserStore, noteId: string): Promise<NoteBody | null> {
  return readBody(await getDoc(doc(paths(store).noteBodies, noteId)));
}

/** isFromCache: сервер ещё не подтвердил, что это последняя версия. body null: заметки нет, а в кэше она не открывалась. */
export function watchNoteBody(
  store: UserStore,
  noteId: string,
  onData: (body: NoteBody | null, isFromCache: boolean) => void,
  onError: (error: Error) => void,
) {
  // Распаковка идёт не мгновенно, более поздняя версия не должна прийти раньше
  let last = 0;
  const stop = onSnapshot(
    doc(paths(store).noteBodies, noteId),
    { includeMetadataChanges: true },
    (snapshot) => {
      last += 1;
      const current = last;
      readBody(snapshot).then(
        (body) => current === last && onData(body, snapshot.metadata.fromCache),
        (error) => current === last && onError(error),
      );
    },
    onError,
  );
  return () => {
    last = -1;
    stop();
  };
}

export interface NoteEdits {
  title?: string;
  content?: ContentNode;
  schemaVersion: number;
}

export type SaveResult =
  | { status: 'saved' }
  /** На сервере другая версия. Ничего не записано. */
  | { status: 'changed'; current: NoteBody; title: string }
  /** Заметку удалили. */
  | { status: 'missing' };

/** Записывает правки, только если на сервере та версия, с которой они начаты. Без сети завершается ошибкой. */
export async function saveNote(
  store: UserStore,
  noteId: string,
  { title, content, schemaVersion }: NoteEdits,
  baseVersion: string | null,
): Promise<SaveResult> {
  const note = doc(paths(store).notes, noteId);
  const body = doc(paths(store).noteBodies, noteId);
  const data = content && toStoredBytes(await compressContent(content));
  // Заметка, созданная только что, могла ещё не дойти до сервера
  if (baseVersion === null) await waitForPendingWrites(store.db);

  return runTransaction<SaveResult>(store.db, async (transaction) => {
    const stored = await transaction.get(body);
    if (!stored.exists()) return { status: 'missing' };
    if (readVersion(stored) !== baseVersion) {
      const current = readEntity<Note>(await transaction.get(note));
      if (!current) return { status: 'missing' };
      return { status: 'changed', current: (await readBody(stored))!, title: current.title };
    }
    transaction.update(body, { ...(data && { content: data, schemaVersion }), ...updated() });
    transaction.update(note, { ...(title !== undefined && { title }), ...updated() });
    return { status: 'saved' };
  });
}

/** Меняет и версию содержимого: иначе чужая неотправленная правка названия записалась бы поверх без вопроса. */
export async function renameNote(store: UserStore, noteId: string, title: string) {
  const { notes, noteBodies } = paths(store);
  const batch = writeBatch(store.db);
  batch.update(doc(notes, noteId), { title, ...updated() });
  batch.update(doc(noteBodies, noteId), updated());
  await batch.commit();
}

/** Новая заметка со своими копиями картинок. Картинки удалённой заметки берутся из кэша браузера. */
export async function createNoteCopy(
  store: UserStore,
  noteId: string,
  values: Pick<Note, 'spaceId' | 'title' | 'order'>,
  content: ContentNode,
  schemaVersion: number,
) {
  const imageIds = new Map<string, string>();
  for (const id of findImageIds(content)) {
    const ref = doc(paths(store).noteImages, id);
    const image = readEntity<NoteImage>(await getDocFromCache(ref).catch(() => getDoc(ref)));
    if (!image) continue;
    const { mimeType, data, width, height } = image;
    const copyId = newId(store);
    await createNoteImage(store, copyId, { noteId, mimeType, data, width, height });
    imageIds.set(id, copyId);
  }
  await createNote(store, noteId, values, replaceImageIds(content, imageIds), schemaVersion);
}

export async function createNoteImage(store: UserStore, imageId: string, image: Values<NoteImage>) {
  const values = { ...image, data: toStoredBytes(image.data) };
  await setDoc(doc(paths(store).noteImages, imageId), { ...values, ...created() });
}

/** Все картинки заметки одним запросом. Без сети отвечает кэш браузера. */
export async function getNoteImages(store: UserStore, noteId: string): Promise<NoteImage[]> {
  const snapshot = await getDocs(query(paths(store).noteImages, where('noteId', '==', noteId)));
  return snapshot.docs.map((item) => readEntity<NoteImage>(item)!);
}

/** Запас для отмены правки и для черновиков на других устройствах. */
const UNUSED_IMAGE_LIFETIME = 7 * 24 * 60 * 60 * 1000;

/**
 * Удаляет картинки, на которые нет ссылки в сохранённом документе и которые старше 7 дней.
 * Документ читается с сервера: в кэше может лежать старый, где новой картинки ещё нет.
 */
export async function deleteUnusedImages(store: UserStore, noteId: string, images: NoteImage[], now = Date.now()) {
  const old = images.filter((image) => now - image.createdAt.getTime() > UNUSED_IMAGE_LIFETIME);
  if (old.length === 0) return;
  const body = readEntity<StoredBody>(await getDocFromServer(doc(paths(store).noteBodies, noteId)));
  if (!body) return;

  const text = JSON.stringify(await decompressContent(body.content));
  const unused = old.filter((image) => !text.includes(image.id));
  await deleteAll(
    store.db,
    unused.map((image) => doc(paths(store).noteImages, image.id)),
  );
}

export async function getNoteImage(store: UserStore, imageId: string): Promise<NoteImage | null> {
  return readEntity<NoteImage>(await getDoc(doc(paths(store).noteImages, imageId)));
}
