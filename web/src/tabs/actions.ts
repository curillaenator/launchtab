import type { Link } from '@launchtab/firebase';
import { toast } from '@launchtab/ui/components/sonner';
import { useLastOpened } from '@/data/lastOpened';
import { currentDictionary, write } from '@/data/write';
import { getLinkGroups, getLinks, ownLinks, visibleLinks } from './data';

const UNDO_TIME = 6000;

export const selectGroup = (linkGroupId: string) => useLastOpened.setState({ linkGroupId });

export const createGroup = (name: string) =>
  write(({ createLinkGroup, newId, orderAt }, store) => {
    const groups = getLinkGroups();
    const id = newId(store);
    const saved = createLinkGroup(store, id, { name, order: orderAt(groups, groups.length) });
    selectGroup(id);
    return saved;
  });

export const renameGroup = (groupId: string, name: string) =>
  write(({ updateLinkGroup }, store) => updateLinkGroup(store, groupId, { name }));

/** index: место среди остальных групп. */
export const moveGroup = (groupId: string, index: number) =>
  write(({ orderAt, updateLinkGroup }, store) => {
    const others = getLinkGroups().filter((group) => group.id !== groupId);
    return updateLinkGroup(store, groupId, { order: orderAt(others, index) });
  });

/** Выбирается соседняя группа: следующая, а после последней предыдущая. */
export const deleteGroup = (groupId: string) =>
  write(({ deleteLinkGroup }, store) => {
    const groups = getLinkGroups();
    const index = groups.findIndex((group) => group.id === groupId);
    const neighbor = groups[index + 1] ?? groups[index - 1];
    if (neighbor) selectGroup(neighbor.id);

    const linkIds = ownLinks(getLinks(), groupId).map((link) => link.id);
    return deleteLinkGroup(store, groupId, linkIds);
  });

export type LinkValues = Pick<Link, 'groupId' | 'title' | 'url' | 'iconUrl'>;

export const createLink = (values: LinkValues) =>
  write((api, store) => {
    const links = ownLinks(getLinks(), values.groupId);
    return api.createLink(store, api.newId(store), { ...values, order: api.orderAt(links, links.length) });
  });

/** При смене группы ссылка встаёт в её конец. */
export const updateLink = (link: Link, values: LinkValues) =>
  write((api, store) => {
    if (values.groupId === link.groupId) return api.updateLink(store, link.id, values);
    const links = ownLinks(getLinks(), values.groupId);
    return api.updateLink(store, link.id, { ...values, order: api.orderAt(links, links.length) });
  });

/** index: место среди остальных ссылок группы. Без него ссылка встаёт в конец. */
export const moveLink = (linkId: string, groupId: string, index?: number) =>
  write(({ orderAt, updateLink }, store) => {
    const others = ownLinks(getLinks(), groupId).filter((link) => link.id !== linkId);
    const order = orderAt(others, Math.min(index ?? others.length, others.length));
    return updateLink(store, linkId, { groupId, order });
  });

/** offset: -1 левее, 1 правее. */
export function shiftLink(link: Link, screenGroupId: string, offset: -1 | 1) {
  const index = visibleLinks(getLinkGroups(), getLinks(), screenGroupId).findIndex((item) => item.id === link.id);
  return moveLink(link.id, screenGroupId, index + offset);
}

export function deleteLink(link: Link) {
  const t = currentDictionary().tabs;
  void write((api, store) => api.deleteLink(store, link.id));
  toast(t.linkDeleted(link.title), {
    duration: UNDO_TIME,
    action: { label: t.undo, onClick: () => restoreLink(link) },
  });
}

function restoreLink(link: Link) {
  if (!getLinkGroups().some((group) => group.id === link.groupId)) {
    toast.error(currentDictionary().tabs.undoUnavailable);
    return;
  }
  void write((api, store) => api.restoreLink(store, link));
}
