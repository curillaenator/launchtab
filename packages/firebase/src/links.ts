import { addDoc, doc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import type { Link, LinkGroup, Values } from './entities';
import { created, deleteAll, paths, updated, watchList, type UserStore } from './store';

export const watchLinkGroups = (
  store: UserStore,
  onData: (groups: LinkGroup[]) => void,
  onError: (error: Error) => void,
) => watchList(query(paths(store).linkGroups, orderBy('order')), onData, onError);

export const watchLinks = (store: UserStore, onData: (links: Link[]) => void, onError: (error: Error) => void) =>
  watchList(query(paths(store).links, orderBy('order')), onData, onError);

export async function createLinkGroup(store: UserStore, values: Values<LinkGroup>): Promise<string> {
  return (await addDoc(paths(store).linkGroups, { ...values, ...created() })).id;
}

export async function updateLinkGroup(store: UserStore, groupId: string, values: Partial<Values<LinkGroup>>) {
  await updateDoc(doc(paths(store).linkGroups, groupId), { ...values, ...updated() });
}

/** Удаляет группу вместе со ссылками. */
export async function deleteLinkGroup(store: UserStore, groupId: string) {
  const { linkGroups, links } = paths(store);
  const groupLinks = await getDocs(query(links, where('groupId', '==', groupId)));
  await deleteAll(store.db, [...groupLinks.docs.map((item) => item.ref), doc(linkGroups, groupId)]);
}

export async function createLink(store: UserStore, values: Values<Link>): Promise<string> {
  return (await addDoc(paths(store).links, { ...values, ...created() })).id;
}

/** Перенос в другую группу: новые groupId и order. */
export async function updateLink(store: UserStore, linkId: string, values: Partial<Values<Link>>) {
  await updateDoc(doc(paths(store).links, linkId), { ...values, ...updated() });
}

export async function deleteLink(store: UserStore, linkId: string) {
  await deleteAll(store.db, [doc(paths(store).links, linkId)]);
}
