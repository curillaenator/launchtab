import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';

export type ImageMimeType = 'image/webp' | 'image/jpeg' | 'image/png' | 'image/gif';

/** Картинка в том виде, в каком она лежит в базе. */
export interface ImageFile {
  mimeType: ImageMimeType;
  data: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}

export type ImageState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; url: string; file: ImageFile }
  /** Картинка вставлена из другой заметки: у этой теперь своя копия с новым ID. */
  | { status: 'copied'; imageId: string };

/** Редактор не знает, где лежат картинки: их предоставляет приложение. */
export interface NoteImages {
  /** Между изменениями возвращает один и тот же объект. */
  get: (imageId: string) => ImageState;
  subscribe: (onChange: () => void) => () => void;
  /** Сообщает, что картинка нужна на экране: её могло не быть в первом запросе. */
  request: (imageId: string) => void;
  /** Запоминает картинку и сразу возвращает её ID, запись идёт в фоне. */
  add: (file: ImageFile) => string;
}

/** Один предел для Firestore и для файлов, которые нельзя сжать. */
export const MAX_IMAGE_SIZE = 1_000_000;

export const NoteImagesContext = createContext<NoteImages | null>(null);

export function useNoteImages(): NoteImages {
  const images = useContext(NoteImagesContext);
  if (!images) throw new Error('Картинкам нужен NoteImagesContext вокруг EditorContent');
  return images;
}

const NO_IMAGE: ImageState = { status: 'missing' };

export function useImage(imageId: string | null): ImageState {
  const images = useNoteImages();
  useEffect(() => {
    if (imageId) images.request(imageId);
  }, [images, imageId]);
  return useSyncExternalStore(images.subscribe, () => (imageId ? images.get(imageId) : NO_IMAGE));
}
