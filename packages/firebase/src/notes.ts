import { addDoc, doc, getDoc, getDocs, orderBy, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { compressContent, decompressContent } from './content';
import type { ContentNode, Note, NoteBody, NoteImage, Space, Values } from './entities';
import { unpublishNote } from './publishing';
import { created, deleteAll, paths, readEntity, toStoredBytes, updated, watchList, type UserStore } from './store';

export const watchSpaces = (store: UserStore, onData: (spaces: Space[]) => void, onError: (error: Error) => void) =>
  watchList(query(paths(store).spaces, orderBy('order')), onData, onError);

export async function createSpace(store: UserStore, values: Values<Space>): Promise<string> {
  return (await addDoc(paths(store).spaces, { ...values, ...created() })).id;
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

type NewNote = Omit<Values<Note>, 'publishedAt' | 'isLocked'>;

export async function createNote(store: UserStore, values: NewNote, content: ContentNode, schemaVersion: number) {
  const { notes, noteBodies } = paths(store);
  const ref = doc(notes);
  const data = toStoredBytes(await compressContent(content));

  const batch = writeBatch(store.db);
  batch.set(ref, { ...values, isLocked: false, publishedAt: null, ...created() });
  batch.set(doc(noteBodies, ref.id), { content: data, schemaVersion, ...created() });
  await batch.commit();
  return ref.id;
}

export async function updateNote(
  store: UserStore,
  noteId: string,
  values: Partial<Pick<Note, 'title' | 'order' | 'isLocked'>>,
) {
  await updateDoc(doc(paths(store).notes, noteId), { ...values, ...updated() });
}

/** Сама заметка и все вложенные в неё на любую глубину. */
function withDescendants(notes: Note[], noteId: string): Set<string> {
  const ids = new Set([noteId]);
  // Set обходит и те элементы, что добавлены во время обхода
  for (const id of ids) notes.filter((note) => note.parentId === id).forEach((note) => ids.add(note.id));
  return ids;
}

/** Переносит заметку вместе с вложенными. Содержимое, картинки и адрес не меняются. */
export async function moveNote(store: UserStore, noteId: string, target: Pick<Note, 'spaceId' | 'parentId' | 'order'>) {
  const { notes } = paths(store);
  const note = readEntity<Note>(await getDoc(doc(notes, noteId)));
  if (!note) throw new Error('Заметка не найдена');

  const moved = withDescendants(await getSpaceNotes(store, note.spaceId), noteId);
  if (target.parentId && moved.has(target.parentId)) throw new Error('Нельзя вложить заметку в саму себя');

  const batch = writeBatch(store.db);
  batch.update(doc(notes, noteId), { ...target, ...updated() });
  if (target.spaceId !== note.spaceId) {
    moved.delete(noteId);
    moved.forEach((id) => batch.update(doc(notes, id), { spaceId: target.spaceId, ...updated() }));
  }
  await batch.commit();
}

/** Удаляет заметку. Вложенные в неё заметки поднимаются на её уровень, как в старом приложении. */
export async function deleteNote(store: UserStore, noteId: string) {
  const { notes } = paths(store);
  const note = readEntity<Note>(await getDoc(doc(notes, noteId)));
  if (!note) return;
  if (note.publishedAt) await unpublishNote(store, noteId);

  const children = await getDocs(query(notes, where('parentId', '==', noteId)));
  const batch = writeBatch(store.db);
  children.docs.forEach((child) => batch.update(child.ref, { parentId: note.parentId, ...updated() }));
  await batch.commit();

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

export async function createNoteImage(store: UserStore, image: Values<NoteImage>): Promise<string> {
  const values = { ...image, data: toStoredBytes(image.data) };
  return (await addDoc(paths(store).noteImages, { ...values, ...created() })).id;
}

export async function getNoteImage(store: UserStore, imageId: string): Promise<NoteImage | null> {
  return readEntity<NoteImage>(await getDoc(doc(paths(store).noteImages, imageId)));
}

export async function deleteNoteImage(store: UserStore, imageId: string) {
  await deleteAll(store.db, [doc(paths(store).noteImages, imageId)]);
}
