import type { Link, LinkGroup } from '@launchtab/firebase';
import { Button } from '@launchtab/ui/components/button';
import { Skeleton } from '@launchtab/ui/components/skeleton';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { signIn } from '@/account/actions';
import { useAccount } from '@/account/store';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { useLastOpened } from '@/data/lastOpened';
import { useDictionary } from '@/i18n/useDictionary';
import { ownLinks, useLinkGroups, useLinks, visibleLinks } from './data';
import { CreateGroupDialog, GroupBar } from './GroupBar';
import { CARD_CLASS, LinkCard } from './LinkCard';
import { LinkDialog } from './LinkDialog';

const GRID_CLASS = 'grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8';

export function TabsPage() {
  const { account, tabs: t } = useDictionary();
  const isSignedOut = useAccount((state) => state.user === null);
  const groups = useLinkGroups();
  const links = useLinks();

  if (isSignedOut) {
    return (
      <EmptyState title={t.guestTitle} text={t.guestText}>
        <Button className='h-10' onClick={signIn}>
          {account.signInWithGoogle}
        </Button>
      </EmptyState>
    );
  }
  if (groups.data && links.data) return <Tabs groups={groups.data} links={links.data} />;
  if (groups.isError || links.isError) {
    const retry = () => [groups, links].forEach((query) => query.isError && query.refetch());
    return <ErrorState onRetry={retry} />;
  }
  return <TabsSkeleton />;
}

function Tabs({ groups, links }: { groups: LinkGroup[]; links: Link[] }) {
  const t = useDictionary().tabs;
  const lastGroupId = useLastOpened((state) => state.linkGroupId);
  const [dialog, setDialog] = useState<'createGroup' | 'createLink' | Link | null>(null);
  const close = () => setDialog(null);

  const selected = groups.find((group) => group.id === lastGroupId) ?? groups[0];
  if (!selected) {
    return (
      <EmptyState text={t.noGroups}>
        <Button className='h-10' onClick={() => setDialog('createGroup')}>
          {t.createGroup}
        </Button>
        {dialog === 'createGroup' && <CreateGroupDialog onClose={close} />}
      </EmptyState>
    );
  }

  const shown = visibleLinks(groups, links, selected.id);

  return (
    <div className='flex flex-col gap-4'>
      <h1 className='sr-only'>Tabs</h1>
      <GroupBar groups={groups} selected={selected} linkCount={ownLinks(links, selected.id).length} />
      {shown.length === 0 ? (
        <EmptyState text={t.emptyGroup}>
          <Button className='h-10' onClick={() => setDialog('createLink')}>
            {t.addLink}
          </Button>
        </EmptyState>
      ) : (
        <ul aria-label={selected.name} className={GRID_CLASS}>
          {shown.map((link, index) => (
            <LinkCard
              key={link.id}
              link={link}
              index={index}
              count={shown.length}
              groupId={selected.id}
              groups={groups}
              onEdit={() => setDialog(link)}
            />
          ))}
          <li>
            <button
              type='button'
              aria-label={t.addLink}
              title={t.addLink}
              className={`${CARD_CLASS} border-dashed bg-transparent text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50`}
              onClick={() => setDialog('createLink')}
            >
              <PlusIcon aria-hidden />
            </button>
          </li>
        </ul>
      )}
      {dialog === 'createLink' && <LinkDialog groupId={selected.id} groups={groups} onClose={close} />}
      {dialog !== null && typeof dialog === 'object' && (
        <LinkDialog link={dialog} groupId={selected.id} groups={groups} onClose={close} />
      )}
    </div>
  );
}

function TabsSkeleton() {
  const { common } = useDictionary();

  return (
    <div role='status' aria-label={common.loading} className='flex flex-col gap-4'>
      <div className='flex gap-1 py-1'>
        <Skeleton className='h-10 w-28' />
        <Skeleton className='h-10 w-28' />
      </div>
      <div className={GRID_CLASS}>
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className='h-28 rounded-xl' />
        ))}
      </div>
    </div>
  );
}
