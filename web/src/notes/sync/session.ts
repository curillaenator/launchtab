import type { ContentNode, NoteBody, SaveResult, UserStore } from '@launchtab/firebase';
import { openNoteImages } from '../noteImages';
import { deleteDraft, putDraft, type Base, type Draft } from './drafts';
import { hashOf } from './hash';
import { INITIAL_STATE, useNoteStates, type NoteState } from './state';

const SAVE_DELAY = 5_000;
/** При непрерывном наборе. */
const MAX_SAVE_DELAY = 30_000;
const RETRY_DELAY = 30_000;
/** Сколько ждать ответа сервера, прежде чем показать версию из кэша. */
const CACHE_DELAY = 2_000;

const loadFirebase = () => import('@launchtab/firebase');

export type NoteSession = ReturnType<typeof createSession>;

/**
 * Одна заметка от открытия до отправки последней правки. Живёт и после ухода со страницы, пока есть что отправлять.
 *
 * Правки отправляются транзакцией, которая сверяет версию. Если версия другая, содержимое и название сравниваются
 * с тем, от чего начата правка: изменились и там и здесь, значит выбирает пользователь.
 */
export function createSession(store: UserStore, noteId: string, onClose: () => void) {
  let base: Base = { version: null, hash: '', title: '' };
  /** Документ собирается, только когда он нужен. */
  let getContent: () => ContentNode = () => ({});
  let schemaVersion = 0;
  let contentVersion = 0;
  let isContentEdited = false;
  let title: string | null = null;
  let sent: Draft['sent'] = [];

  let remote: { body: NoteBody; hash: string } | null = null;
  let isSending = false;
  /** Правка записана, но её версия ещё неизвестна. */
  let isVersionAwaited = false;
  /** Своё название, которое уже записано, но ещё не пришло в список заметок. */
  let savedTitle: string | null = null;
  let isClosed = false;
  let viewers = 0;
  let firstEditAt: number | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let cacheTimer: ReturnType<typeof setTimeout> | undefined;
  let stopWatching = () => {};

  const state = () => useNoteStates.getState()[noteId] ?? INITIAL_STATE;
  const set = (values: Partial<NoteState>) => {
    if (!isClosed) useNoteStates.setState({ [noteId]: { ...state(), ...values } });
  };
  const isDirty = () => isContentEdited || title !== null;
  const isReady = () => state().phase === 'ready';

  // ===== Черновик =====

  let isStoring = false;
  let isDraftOld = false;

  const writeDraft = () =>
    putDraft({
      ...{ uid: store.uid, noteId, base, title, isContentEdited, sent, schemaVersion },
      content: getContent(),
    });

  /** Запись начинается сразу, а правки за время записи попадут в следующую. */
  async function storeDraft() {
    isDraftOld = true;
    if (isStoring || !isReady()) return;
    isStoring = true;
    while (isDraftOld && isDirty() && !isClosed) {
      isDraftOld = false;
      // Без черновика правка всё равно уйдёт на сервер
      await writeDraft().catch(() => {});
    }
    isStoring = false;
  }

  function dropEdits() {
    isContentEdited = false;
    title = null;
    sent = [];
    firstEditAt = null;
    clearTimeout(saveTimer);
    void deleteDraft(store.uid, noteId).catch(() => {});
  }

  // ===== Версия с сервера =====

  function show(body: NoteBody, hash: string) {
    base = { ...base, version: body.version, hash };
    getContent = () => body.content;
    schemaVersion = body.schemaVersion;
    set({ phase: 'ready', revision: state().revision + 1 });
  }

  function open(body: NoteBody) {
    clearTimeout(cacheTimer);
    show(body, hashOf(body.content));
    // Название могли начать менять раньше, чем загрузилось содержимое
    if (isDirty()) edited();
  }

  function onRemote(body: NoteBody | null, isFromCache: boolean) {
    if (isClosed) return;
    if (!body) {
      if (!isReady()) set({ phase: isFromCache ? 'offline' : 'error' });
      return;
    }
    remote = { body, hash: hashOf(body.content) };
    set({ savedAt: body.updatedAt });
    if (isReady()) settle();
    else if (isFromCache && navigator.onLine && body.version !== null) {
      // Правка поверх старой версии из кэша закончилась бы лишним вопросом
      clearTimeout(cacheTimer);
      cacheTimer = setTimeout(() => open(body), CACHE_DELAY);
    } else open(body);
  }

  /** Принимает последнюю версию из подписки, если свои правки этому не мешают. */
  function settle() {
    if (!remote || isSending || state().problem) return;
    const { body, hash } = remote;
    if (body.version === null || (base.version !== null && body.version <= base.version)) return;
    // Своё название ещё не отправлено, а чужое отсюда не видно: сверит транзакция
    if (title !== null) return;
    if (hash === base.hash) {
      base.version = body.version;
      isVersionAwaited = false;
    } else if (isContentEdited) {
      void send();
      return;
    } else {
      isVersionAwaited = false;
      show(body, hash);
    }
    savedTitle = null;
    if (state().title !== null) set({ title: null });
    closeIfDone();
  }

  // ===== Отправка =====

  function edited() {
    const status = navigator.onLine ? 'saving' : 'offline';
    if (state().status !== status) set({ status });
    void storeDraft();
    if (state().problem || !isReady()) return;
    firstEditAt ??= Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(send, Math.min(SAVE_DELAY, Math.max(0, firstEditAt + MAX_SAVE_DELAY - Date.now())));
  }

  async function send(): Promise<void> {
    clearTimeout(saveTimer);
    if (!isDirty() || isSending || isClosed || !isReady() || state().problem) return;

    const content = getContent();
    const hash = isContentEdited ? hashOf(content) : base.hash;
    if (hash === base.hash && (title ?? base.title) === base.title) {
      // Правку отменили, отправлять нечего
      dropEdits();
      set({ status: 'saved', title: null });
      settle();
      closeIfDone();
      return;
    }
    if (!navigator.onLine) {
      set({ status: 'offline' });
      return;
    }

    isSending = true;
    firstEditAt = null;
    set({ status: 'saving' });
    const attempt = { hash, title: title ?? base.title, contentVersion };
    const edits = { schemaVersion, ...(title !== null && { title }), ...(isContentEdited && { content }) };
    let result: SaveResult;
    try {
      const api = await loadFirebase();
      // До отправки: если ответ потеряется, по черновику будет видно, что чужая версия на самом деле своя
      const before = sent;
      sent = [...before, { hash, title: attempt.title }].slice(-20);
      void storeDraft();
      result = await api.saveNote(store, noteId, edits, base.version);
      if (result.status !== 'saved') sent = before;
    } catch (error) {
      isSending = false;
      onSendError(error as Error & { code?: string });
      return;
    }
    isSending = false;
    if (isClosed) return;

    if (result.status === 'missing') set({ problem: { kind: 'missing' }, isPostponed: false });
    else if (result.status === 'changed') reconcile(result.current, result.title);
    else {
      base = { ...base, hash, title: attempt.title };
      sent = [];
      isVersionAwaited = true;
      if (title !== null) savedTitle = attempt.title;
      if (title === attempt.title) title = null;
      if (contentVersion === attempt.contentVersion) isContentEdited = false;
      if (isDirty()) edited();
      else {
        dropEdits();
        set({ status: 'saved' });
      }
      settle();
      closeIfDone();
    }
  }

  function onSendError(error: Error & { code?: string }) {
    if (error.name === 'ContentTooLargeError') set({ status: 'tooLarge' });
    else if (!navigator.onLine || error.code === 'unavailable') {
      set({ status: 'offline' });
      saveTimer = setTimeout(send, RETRY_DELAY);
    } else set({ status: 'failed' });
  }

  function reconcile(current: NoteBody, currentTitle: string) {
    const hash = hashOf(current.content);
    const known = [base, ...sent];
    const isContentSafe =
      !isContentEdited || hash === hashOf(getContent()) || known.some((version) => version.hash === hash);
    const isTitleSafe =
      title === null || title === currentTitle || known.some((version) => version.title === currentTitle);

    if (!isContentSafe || !isTitleSafe) {
      set({ problem: { kind: 'conflict', current, title: currentTitle }, isPostponed: false });
      return;
    }
    if (!isContentEdited && hash !== base.hash) show(current, hash);
    base = { version: current.version, hash, title: currentTitle };
    sent = [];
    void send();
  }

  /** Ждёт, пока уйдут все правки. false, если сейчас их не отправить. */
  function flush(): Promise<boolean> {
    void send();
    return new Promise((resolve) => {
      const stop = useNoteStates.subscribe(check);
      function check() {
        const isSent = !isDirty();
        if (!isSent && !isClosed && !state().problem && state().status === 'saving') return;
        stop();
        resolve(isSent);
      }
      check();
    });
  }

  // ===== Жизнь сеанса =====

  function close() {
    if (isClosed) return;
    isClosed = true;
    clearTimeout(saveTimer);
    clearTimeout(cacheTimer);
    stopWatching();
    useNoteStates.setState({ [noteId]: undefined });
    onClose();
  }

  function closeIfDone() {
    if (viewers === 0 && !isDirty() && !isSending && !isVersionAwaited && !state().problem) close();
  }

  async function watch() {
    stopWatching();
    set({ phase: isReady() ? 'ready' : 'loading' });
    try {
      const api = await loadFirebase();
      if (isClosed) return;
      const onError = () => !isReady() && set({ phase: 'error' });
      stopWatching = api.watchNoteBody(store, noteId, onRemote, onError);
    } catch {
      if (!isReady()) set({ phase: 'error' });
    }
  }

  set({});
  void watch();

  return {
    /** Продолжает правку, которую не успела отправить закрытая вкладка. */
    restore(draft: Draft) {
      ({ base, title, isContentEdited, sent, schemaVersion } = draft);
      getContent = () => draft.content;
      set({ phase: 'ready', title, revision: state().revision + 1 });
      edited();
      return send();
    },
    /** Заметка открыта на странице. Возвращает функцию закрытия. */
    enter() {
      viewers += 1;
      if (viewers === 1) {
        void loadFirebase().then((api) => {
          if (viewers > 0 && !state().images) set({ images: openNoteImages(api, store, noteId) });
        });
      }
      return () => {
        viewers -= 1;
        // В StrictMode страница сразу открывается снова
        setTimeout(() => {
          if (viewers > 0 || isClosed) return;
          set({ images: null });
          void send();
          closeIfDone();
        });
      };
    },
    /** listTitle: название в списке заметок. С ним сверится чужая версия. */
    editContent(next: () => ContentNode, nextSchemaVersion: number, listTitle: string) {
      if (title === null) base.title = savedTitle ?? listTitle;
      getContent = next;
      schemaVersion = nextSchemaVersion;
      isContentEdited = true;
      contentVersion += 1;
      edited();
    },
    editTitle(next: string, listTitle: string) {
      if (title === null) base.title = savedTitle ?? listTitle;
      title = next;
      set({ title });
      edited();
    },
    send,
    flush,
    retryLoading: () => void watch(),
    /** Страницу закрывают: записать черновик, не дожидаясь очереди, и попробовать отправить. */
    hide() {
      if (!isDirty() || !isReady()) return;
      void writeDraft().catch(() => {});
      void send();
    },
    onOnline: () => void send(),
    onOffline: () => isDirty() && set({ status: 'offline' }),
    isDirty,
    /** Заметка вместе с неотправленными правками. */
    getNote: () => ({ title: title ?? base.title, content: getContent(), schemaVersion }),
    keepMine() {
      const { problem } = state();
      if (problem?.kind !== 'conflict') return;
      const { current } = problem;
      base = { version: current.version, hash: hashOf(current.content), title: problem.title };
      sent = [];
      set({ problem: null });
      void send();
    },
    loadOther() {
      const { problem } = state();
      if (problem?.kind !== 'conflict') return;
      dropEdits();
      base.title = problem.title;
      set({ problem: null, status: 'saved', title: null });
      show(problem.current, hashOf(problem.current.content));
      settle();
      closeIfDone();
    },
    /** Заметку удалили, её правки больше не нужны. */
    discard() {
      dropEdits();
      close();
    },
    close,
  };
}
