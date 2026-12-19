import {
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { compressContent, decompressContent } from './content';
import type { ContentNode, Note, NoteBody, NoteImage, Space, Values } from './entities';
import { unpublishNote } from './publishing';
import { created, deleteAll, paths, readEntity, toStoredBytes, updated, watchList, type UserStore } from './store';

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
  values: Partial<Pick<Note, 'spaceId' | 'title' | 'order' | 'isLocked'>>,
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

type StoredBody = Omit<NoteBody, 'content'> & { content: Uint8Array<ArrayBuffer> };

export async function getNoteBody(store: UserStore, noteId: string): Promise<NoteBody | null> {
  const body = readEntity<StoredBody>(await getDoc(doc(paths(store).noteBodies, noteId)));
  return body && { ...body, content: await decompressContent(body.content) };
}

export async function saveNoteBody(store: UserStore, noteId: string, content: ContentNode, schemaVersion: number) {
  const data = toStoredBytes(await compressContent(content));
  const { notes, noteBodies } = paths(store);

  const batch = writeBatch(store.db);
  batch.update(doc(noteBodies, noteId), { content: data, schemaVersion, ...updated() });
  batch.update(doc(notes, noteId), updated());
  await batch.commit();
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
