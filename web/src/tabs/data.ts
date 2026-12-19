import type { Link, LinkGroup } from '@launchtab/firebase';
import { itemsOnScreen } from '@/data/containers';
import { readList } from '@/data/read';
import { useSubscription } from '@/data/subscriptions';

const GROUPS = 'linkGroups';
const LINKS = 'links';

export const useLinkGroups = () =>
  useSubscription<LinkGroup[]>(GROUPS, async () => (await import('@launchtab/firebase')).watchLinkGroups);
export const useLinks = () =>
  useSubscription<Link[]>(LINKS, async () => (await import('@launchtab/firebase')).watchLinks);

export const getLinkGroups = () => readList<LinkGroup>(GROUPS);
export const getLinks = () => readList<Link>(LINKS);

/** Ссылки группы в том порядке, в каком они лежат в базе. */
export const ownLinks = (links: Link[], groupId: string) => links.filter((link) => link.groupId === groupId);

export const visibleLinks = (groups: LinkGroup[], links: Link[], groupId: string) =>
  itemsOnScreen(groups, links, (link) => link.groupId, groupId);
