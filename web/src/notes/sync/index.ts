import { SCHEMA_VERSION } from '@launchtab/editor/schema-version';
import type { ContentNode, UserStore } from '@launchtab/firebase';
import { claimDrafts, hasDrafts } from './drafts';
import { createSession, type NoteSession } from './session';

const SIGN_OUT_TIMEOUT = 5_000;

const sessions = new Map<string, NoteSession>();
let account: UserStore | null = null;
/** Пока черновики не разобраны, открывать заметки рано: правка началась бы без них. */
let recovery: Promise<void> | null = null;

function getSession(noteId: string): NoteSession {
  const session = sessions.get(noteId) ?? createSession(account!, noteId, () => sessions.delete(noteId));
  sessions.set(noteId, session);
  return session;
}

/** Запускается после входа. Отправляет черновики, оставшиеся от закрытых вкладок. Возвращает остановку. */
export function startNoteSync(store: UserStore): () => void {
  account = store;
  const recovering = claimDrafts(store.uid).then(
    (drafts) => {
      if (account !== store) return;
      for (const draft of drafts) void getSession(draft.noteId).restore(draft);
    },
    // Нет доступа к IndexedDB: правки уходят на сервер без черновиков
    () => {},
  );
  recovery = recovering;
  void recovering.then(() => {
    if (recovery === recovering) recovery = null;
  });

  const forEach = (action: (session: NoteSession) => void) => () => [...sessions.values()].forEach(action);
  const onOnline = forEach((session) => session.onOnline());
  const onOffline = forEach((session) => session.onOffline());
  const onPageHide = forEach((session) => session.hide());
  const onVisibility = () => document.visibilityState === 'hidden' && onPageHide();
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    window.removeEventListener('pagehide', onPageHide);
    document.removeEventListener('visibilitychange', onVisibility);
    forEach((session) => session.close())();
    account = null;
    recovery = null;
  };
}

/** Открывает заметку на странице. Возвращает функцию закрытия: после неё правки уходят на сервер сразу. */
export function openNote(noteId: string): () => void {
  let leave = () => {};
  let isLeft = false;
  const enter = () => {
    if (!isLeft && account) leave = getSession(noteId).enter();
  };
  if (recovery) void recovery.then(enter);
  else enter();
  return () => {
    isLeft = true;
    leave();
  };
}

export const editNoteContent = (noteId: string, getContent: () => ContentNode, listTitle: string) =>
  sessions.get(noteId)?.editContent(getContent, SCHEMA_VERSION, listTitle);
export const editNoteTitle = (noteId: string, title: string, listTitle: string) =>
  sessions.get(noteId)?.editTitle(title, listTitle);

/** Отправить сейчас, не дожидаясь паузы. */
export const sendNote = (noteId: string) => sessions.get(noteId)?.send();
export const getNoteSession = (noteId: string) => sessions.get(noteId);
export const discardNote = (noteId: string) => sessions.get(noteId)?.discard();

/** Перед выходом. true, если все правки этого браузера уже на сервере. */
export async function sendAllNotes(): Promise<boolean> {
  if (!account) return true;
  const { uid } = account;
  const sending = Promise.all([...sessions.values()].map((session) => session.flush()));
  await Promise.race([sending, new Promise((resolve) => setTimeout(resolve, SIGN_OUT_TIMEOUT))]);
  if ([...sessions.values()].some((session) => session.isDirty())) return false;
  return !(await hasDrafts(uid).catch(() => false));
}
