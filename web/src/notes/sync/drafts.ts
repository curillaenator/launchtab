import type { ContentNode } from '@launchtab/firebase';
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

/** Версия, с которой начата правка. Вместо содержимого хранится его отпечаток. */
export interface Base {
  version: string | null;
  hash: string;
  title: string;
}

/** Неотправленные правки одной заметки в одной вкладке браузера. */
export interface Draft {
  uid: string;
  noteId: string;
  tabId: string;
  base: Base;
  /** null: название не меняли. */
  title: string | null;
  /** Есть всегда: если заметку удалят, из черновика можно будет собрать новую. */
  content: ContentNode;
  isContentEdited: boolean;
  schemaVersion: number;
  /** Что уже отправлялось без ответа: сервер мог записать это, а ответ потерялся. */
  sent: { hash: string; title: string }[];
  savedAt: number;
}

interface Schema extends DBSchema {
  drafts: { key: [uid: string, noteId: string, tabId: string]; value: Draft };
}

const tabId = crypto.randomUUID();
const lockName = (id: string) => `launchtab:tab:${id}`;

let opened: Promise<IDBPDatabase<Schema>> | undefined;

/** Если IndexedDB недоступна, ошибку получит каждое обращение. */
const database = async () =>
  (opened ??= openDB<Schema>('launchtab', 1, {
    upgrade: (db) => void db.createObjectStore('drafts', { keyPath: ['uid', 'noteId', 'tabId'] }),
  }));

/** Пока вкладка открыта, она держит блокировку. Черновик без блокировки остался от закрытой вкладки. */
const isAlive = new Promise<void>((resolve) => {
  if (!('locks' in navigator)) return resolve();
  navigator.locks.request(lockName(tabId), () => (resolve(), new Promise(() => {}))).catch(() => resolve());
});

async function openTabs(): Promise<Set<string | undefined>> {
  if (!('locks' in navigator)) return new Set();
  const { held } = await navigator.locks.query();
  return new Set(held?.map((lock) => lock.name));
}

const ofUser = (uid: string) => IDBKeyRange.bound([uid], [uid, []]);

export async function putDraft(draft: Omit<Draft, 'tabId' | 'savedAt'>) {
  const transaction = (await database()).transaction('drafts', 'readwrite', { durability: 'relaxed' });
  const request = transaction.store.put({ ...draft, tabId, savedAt: Date.now() });
  // Иначе транзакция завершится только после ответа базы. Если страницу закроют раньше, запись отменится
  transaction.commit();
  await Promise.all([request, transaction.done]);
}

export async function deleteDraft(uid: string, noteId: string) {
  await (await database()).delete('drafts', [uid, noteId, tabId]);
}

export async function hasDrafts(uid: string): Promise<boolean> {
  return (await (await database()).count('drafts', ofUser(uid))) > 0;
}

/**
 * Забирает черновики закрытых вкладок, по одному на заметку, самый новый. Остальные дождутся следующего запуска.
 * Одна транзакция: две вкладки, открытые одновременно, не возьмут один черновик.
 */
export async function claimDrafts(uid: string): Promise<Draft[]> {
  await isAlive;
  const tabs = await openTabs();
  const { store, done } = (await database()).transaction('drafts', 'readwrite');
  const claimed = new Map<string, Draft>();
  for (const draft of (await store.getAll(ofUser(uid))).toSorted((a, b) => b.savedAt - a.savedAt)) {
    if (tabs.has(lockName(draft.tabId)) || claimed.has(draft.noteId)) continue;
    claimed.set(draft.noteId, { ...draft, tabId });
    void store.delete([uid, draft.noteId, draft.tabId]);
    void store.put({ ...draft, tabId });
  }
  await done;
  return [...claimed.values()];
}
