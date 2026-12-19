import type { ImageFile, ImageState, NoteImages } from '@launchtab/editor';
import type * as Firebase from '@launchtab/firebase';
import { write } from '@/data/write';

const LOADING: ImageState = { status: 'loading' };
const MISSING: ImageState = { status: 'missing' };

type Api = typeof Firebase;

/** Где искать картинки: у владельца и у посетителя открытой копии разные адреса. */
export interface ImageSource {
  /** Первый запрос при открытии. Посетителю список недоступен, картинки грузятся по одной. */
  loadAll?: () => Promise<Firebase.NoteImage[]>;
  loadOne: (imageId: string) => Promise<(ImageFile & { noteId?: string }) | null>;
  /** Нет у посетителя. */
  save?: (file: ImageFile) => string;
}

export interface LoadedImages extends NoteImages {
  /** Адреса картинок держат память, пока их не отозвать. Возвращает отмену. */
  hold: () => () => void;
}

/** Картинки одной заметки в памяти, пока она открыта. noteId: чужая картинка из буфера получит свою копию. */
export function createNoteImages(source: ImageSource, noteId?: string): LoadedImages {
  const states = new Map<string, ImageState>();
  const listeners = new Set<() => void>();
  let holders = 0;

  const set = (imageId: string, state: ImageState) => {
    states.set(imageId, state);
    listeners.forEach((listener) => listener());
  };
  const show = (imageId: string, { mimeType, data, width, height }: ImageFile) => {
    if (states.get(imageId)?.status === 'ready') return;
    const url = URL.createObjectURL(new Blob([data], { type: mimeType }));
    set(imageId, { status: 'ready', url, file: { mimeType, data, width, height } });
  };
  const add = (file: ImageFile) => {
    if (!source.save) throw new Error('Картинки открытой копии нельзя менять');
    const imageId = source.save(file);
    show(imageId, file);
    return imageId;
  };

  const first = source.loadAll?.().then(
    (images) => images.forEach((image) => show(image.id, image)),
    // Каждая картинка попробует загрузиться сама
    () => {},
  );

  async function load(imageId: string) {
    set(imageId, LOADING);
    await first;
    if (states.get(imageId)?.status === 'ready') return;
    const image = await source.loadOne(imageId).catch(() => null);
    if (!image) {
      set(imageId, MISSING);
      return;
    }
    show(imageId, image);
    if (source.save && noteId && image.noteId !== noteId) set(imageId, { status: 'copied', imageId: add(image) });
  }

  /** После возвращения сети недоступные картинки запрашиваются снова. */
  function retry() {
    for (const [imageId, state] of states) if (state === MISSING) void load(imageId);
  }

  return {
    get: (imageId) => states.get(imageId) ?? LOADING,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    request: (imageId) => {
      if (!states.has(imageId)) void load(imageId);
    },
    add,
    hold: () => {
      holders += 1;
      window.addEventListener('online', retry);
      return () => {
        holders -= 1;
        window.removeEventListener('online', retry);
        // В StrictMode эффект сразу запускается снова
        setTimeout(() => {
          if (holders > 0) return;
          for (const state of states.values()) if (state.status === 'ready') URL.revokeObjectURL(state.url);
          states.clear();
        });
      };
    },
  };
}

/** Картинки своей заметки. Заодно убирает те, которыми давно не пользуются. */
export function openNoteImages(api: Api, store: Firebase.UserStore, noteId: string): LoadedImages {
  return createNoteImages(
    {
      loadAll: async () => {
        const images = await api.getNoteImages(store, noteId);
        // Без сети уборка не состоится и повторится при следующем открытии
        api.deleteUnusedImages(store, noteId, images).catch(() => {});
        return images;
      },
      loadOne: (imageId) => api.getNoteImage(store, imageId),
      save: (file) => {
        const imageId = api.newId(store);
        void write(() => api.createNoteImage(store, imageId, { ...file, noteId }));
        return imageId;
      },
    },
    noteId,
  );
}
