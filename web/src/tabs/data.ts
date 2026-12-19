import type { Link, LinkGroup } from '@launchtab/firebase';
import { useAccount } from '@/account/store';
import { queryClient } from '@/data/queryClient';
import { useSubscription } from '@/data/subscriptions';

const GROUPS = 'linkGroups';
const LINKS = 'links';

export const useLinkGroups = () =>
  useSubscription<LinkGroup[]>(GROUPS, async () => (await import('@launchtab/firebase')).watchLinkGroups);
export const useLinks = () =>
  useSubscription<Link[]>(LINKS, async () => (await import('@launchtab/firebase')).watchLinks);

const read = <T>(name: string) => queryClient.getQueryData<T[]>([useAccount.getState().store?.uid, name]) ?? [];
export const getLinkGroups = () => read<LinkGroup>(GROUPS);
export const getLinks = () => read<Link>(LINKS);

/** Ссылки группы в том порядке, в каком они лежат в базе. */
export const ownLinks = (links: Link[], groupId: string) => links.filter((link) => link.groupId === groupId);

/**
 * Ссылки на экране группы. Ссылка могла остаться без группы: одно устройство группу удалило,
 * другое без сети добавило в неё ссылку. Такие видны в конце первой группы.
 */
export function visibleLinks(groups: LinkGroup[], links: Link[], groupId: string): Link[] {
  const own = ownLinks(links, groupId);
  if (groups[0]?.id !== groupId) return own;
  const groupIds = new Set(groups.map((group) => group.id));
  return [...own, ...links.filter((link) => !groupIds.has(link.groupId))];
}
