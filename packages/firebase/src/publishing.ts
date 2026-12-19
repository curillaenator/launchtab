import { doc, getDoc, getDocs, query, setDoc, where, writeBatch, type Firestore } from 'firebase/firestore';
import { compressContent, decompressContent, withoutPrivateNodes } from './content';
import type { Note, NoteImage, PublishedNote } from './entities';
import { getNoteBody } from './notes';
import {
  created,
  deleteAll,
  paths,
  publishedImagesRef,
  publishedNoteRef,
  readEntity,
  toStoredBytes,
  updated,
  type UserStore,
} from './store';

/** Создаёт или обновляет открытую копию заметки без SecretBlock. */
export async function publishNote(store: UserStore, noteId: string) {
  const { notes, noteImages } = paths(store);
  const [note, body] = await Promise.all([
    getDoc(doc(notes, noteId)).then((snapshot) => readEntity<Note>(snapshot)),
    getNoteBody(store, noteId),
  ]);
  if (!note || !body) throw new Error('Заметка не найдена');

  const content = withoutPrivateNodes(body.content);
  const ref = publishedNoteRef(store.db, noteId);
  const wasPublished = (await getDoc(ref)).exists();
  const values = {
    ownerId: store.uid,
    title: note.title,
    content: toStoredBytes(await compressContent(content)),
    schemaVersion: body.schemaVersion,
  };

  // Картинка, удалённая из текста, могла остаться в базе. Публикуются только те, на которые есть ссылка
  const text = JSON.stringify(content);
  const images = await getDocs(query(noteImages, where('noteId', '==', noteId)));
  const usedImages = images.docs.filter((image) => text.includes(image.id));

  const batch = writeBatch(store.db);
  if (wasPublished) batch.update(ref, { ...values, ...updated() });
  else batch.set(ref, { ...values, ...created() });
  batch.update(doc(notes, noteId), { publishedAt: updated().updatedAt, ...updated() });
  await batch.commit();

  // Правила проверяют владельца картинки по опубликованной заметке, поэтому она записана раньше
  const published = publishedImagesRef(store.db, noteId);
  const previous = await getDocs(published);
  const usedIds = new Set(usedImages.map((image) => image.id));
  await deleteAll(
    store.db,
    previous.docs.filter((image) => !usedIds.has(image.id)).map((image) => image.ref),
  );
  // Картинка не меняется после создания: уже скопированные заново не отправляются
  const previousIds = new Set(previous.docs.map((image) => image.id));
  for (const image of usedImages) {
    if (previousIds.has(image.id)) continue;
    const { mimeType, data, width, height } = image.data();
    await setDoc(doc(published, image.id), { mimeType, data, width, height, ...created() });
  }
}

export async function unpublishNote(store: UserStore, noteId: string) {
  const ref = publishedNoteRef(store.db, noteId);
  const images = await getDocs(publishedImagesRef(store.db, noteId));
  await deleteAll(
    store.db,
    images.docs.map((image) => image.ref),
  );

  const batch = writeBatch(store.db);
  batch.delete(ref);
  batch.update(doc(paths(store).notes, noteId), { publishedAt: null, ...updated() });
  await batch.commit();
}

type StoredNote = Omit<PublishedNote, 'content'> & { content: Uint8Array<ArrayBuffer> };

/** Читается без входа по ID. */
export async function getPublishedNote(db: Firestore, noteId: string): Promise<PublishedNote | null> {
  const note = readEntity<StoredNote>(await getDoc(publishedNoteRef(db, noteId)));
  return note && { ...note, content: await decompressContent(note.content) };
}

export type PublishedImage = Omit<NoteImage, 'noteId'>;

export async function getPublishedImage(db: Firestore, noteId: string, imageId: string) {
  return readEntity<PublishedImage>(await getDoc(doc(publishedImagesRef(db, noteId), imageId)));
}
