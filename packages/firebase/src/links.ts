import { doc, orderBy, query, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import type { Link, LinkGroup, Values } from './entities';
import { created, deleteAll, paths, updated, watchList, type UserStore } from './store';

export const watchLinkGroups = (
  store: UserStore,
  onData: (groups: LinkGroup[]) => void,
  onError: (error: Error) => void,
) => watchList(query(paths(store).linkGroups, orderBy('order')), onData, onError);

export const watchLinks = (store: UserStore, onData: (links: Link[]) => void, onError: (error: Error) => void) =>
  watchList(query(paths(store).links, orderBy('order')), onData, onError);

export async function createLinkGroup(store: UserStore, groupId: string, values: Values<LinkGroup>) {
  await setDoc(doc(paths(store).linkGroups, groupId), { ...values, ...created() });
}

export async function updateLinkGroup(store: UserStore, groupId: string, values: Partial<Values<LinkGroup>>) {
  await updateDoc(doc(paths(store).linkGroups, groupId), { ...values, ...updated() });
}

/** Удаляет группу вместе со ссылками. Их ID передаются готовыми: запрос к базе без сети ждал бы ответа. */
export async function deleteLinkGroup(store: UserStore, groupId: string, linkIds: string[]) {
  const { linkGroups, links } = paths(store);
  await deleteAll(store.db, [...linkIds.map((id) => doc(links, id)), doc(linkGroups, groupId)]);
}

export async function createLink(store: UserStore, linkId: string, values: Values<Link>) {
  await setDoc(doc(paths(store).links, linkId), { ...values, ...created() });
}

/** Возвращает удалённую ссылку с прежними ID, местом и временем создания. */
export async function restoreLink(store: UserStore, link: Link) {
  const { groupId, title, url, iconUrl, order } = link;
  const values = { groupId, title, url, iconUrl, order, createdAt: Timestamp.fromDate(link.createdAt) };
  await setDoc(doc(paths(store).links, link.id), { ...values, ...updated() });
}

/** Перенос в другую группу: новые groupId и order. */
export async function updateLink(store: UserStore, linkId: string, values: Partial<Values<Link>>) {
  await updateDoc(doc(paths(store).links, linkId), { ...values, ...updated() });
}

export async function deleteLink(store: UserStore, linkId: string) {
  await deleteAll(store.db, [doc(paths(store).links, linkId)]);
}
