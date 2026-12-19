import {
  convertLegacyNote,
  readLegacyBody as parseLegacyBody,
  type ConvertedNote,
} from '@launchtab/editor/legacy-notes';
import { SCHEMA_VERSION } from '@launchtab/editor/schema-version';
import {
  AlreadyMigratedError,
  ContentTooLargeError,
  importNote,
  importProfile,
  ordersFor,
  publishNote,
  readLegacyBody,
  type ImportedProfile,
  type LegacyLink,
  type LegacyNote,
  type LegacyProfile,
  type LegacySpace,
  type UserStore,
} from '@launchtab/firebase';
import { sanitizePreferences, type Preferences } from '@/preferences/store';
import { parseAddress } from '@/tabs/address';
import type { MigrationProblem } from './store';

interface Options {
  /** Настройки браузера: язык и то, чего нет в старом профиле. */
  current: Preferences;
  /** Чем заменить недостающие закладки и спейсы. */
  starter: Pick<ImportedProfile, 'groups' | 'spaces'>;
  signal: AbortSignal;
  onProgress: (done: number, total: number) => void;
}

/** ID не случайные: прерванный перенос при повторе не создаёт вторую копию картинки. */
function imageIdsFor(noteId: string) {
  let count = 0;
  return () => `${noteId}-${String((count += 1)).padStart(3, '0')}`;
}

function convert(note: LegacyNote, body: string): ConvertedNote | null {
  try {
    return convertLegacyNote(parseLegacyBody(body), imageIdsFor(note.id));
  } catch {
    // Текст ошибки может содержать часть заметки, поэтому дальше не передаётся
    return null;
  }
}

async function migrateNote(
  store: UserStore,
  space: LegacySpace,
  note: LegacyNote,
  order: string,
): Promise<MigrationProblem | null> {
  const body = await readLegacyBody(store, note.id);
  const converted = body === null ? null : convert(note, body);
  if (!converted) return { title: note.title, isLost: true };

  try {
    await importNote(store, {
      id: note.id,
      values: { spaceId: space.id, title: note.title, order, isLocked: note.isLocked },
      content: converted.content,
      schemaVersion: SCHEMA_VERSION,
      images: converted.images.map(({ id, file }) => ({ id, image: file })),
      createdAt: note.createdAt,
    });
  } catch (error) {
    if (error instanceof ContentTooLargeError) return { title: note.title, isLost: true };
    throw error;
  }
  if (space.isShared) await publishNote(store, note.id);
  return converted.problems.length > 0 ? { title: note.title, isLost: false } : null;
}

const toLink = ({ title, address, iconUrl }: LegacyLink) => {
  const url = parseAddress(address);
  if (!url) return null;
  return { title, url, iconUrl: iconUrl?.startsWith('https://') && iconUrl.length <= 8192 ? iconUrl : null };
};

/**
 * Переносит данные старого приложения: сначала заметки по одной, в конце всё остальное сразу.
 * Прерванный перенос продолжается с начала и пропускает готовое. Возвращает то, что перенеслось не полностью.
 */
export async function migrate(
  store: UserStore,
  legacy: LegacyProfile,
  { current, starter, signal, onProgress }: Options,
): Promise<MigrationProblem[]> {
  const problems: MigrationProblem[] = [];
  const total = legacy.spaces.reduce((count, { notes }) => count + notes.length, 0);
  let done = 0;
  onProgress(done, total);

  try {
    for (const space of legacy.spaces) {
      const orders = ordersFor(space.notes.length);
      for (const [index, note] of space.notes.entries()) {
        const problem = await migrateNote(store, space, note, orders[index]!);
        if (problem) problems.push(problem);
        signal.throwIfAborted();
        onProgress((done += 1), total);
      }
    }
  } catch (error) {
    // Другое устройство закончило раньше, профиль придёт подпиской
    if (error instanceof AlreadyMigratedError) return [];
    throw error;
  }

  const groups = legacy.groups.map(({ name, links }) => ({
    name,
    links: links.flatMap((link) => {
      const converted = toLink(link);
      if (!converted) problems.push({ title: link.title, isLost: true });
      return converted ?? [];
    }),
  }));
  const spaces = legacy.spaces.length > 0 ? legacy.spaces : starter.spaces;
  const last = spaces.find(({ id }) => id === legacy.lastSpaceId) ?? spaces[0];
  const { themeName, darkMode, isDynamicWallpaper, dynamicWallpaper } = legacy.settings;

  await importProfile(store, {
    preferences: {
      ...sanitizePreferences(
        {
          theme: themeName,
          mode: typeof darkMode === 'boolean' ? (darkMode ? 'dark' : 'light') : null,
          background: isDynamicWallpaper === true ? dynamicWallpaper : null,
        },
        current,
      ),
      lastSpaceId: last?.id ?? null,
    },
    groups: groups.length > 0 ? groups : starter.groups,
    spaces: spaces.map(({ id, name, createdAt }) => ({ id, name, createdAt })),
  });
  return problems;
}
