import { Button } from '@launchtab/ui/components/button';
import { Skeleton } from '@launchtab/ui/components/skeleton';
import { lazy, Suspense, useEffect } from 'react';
import { signIn } from '@/account/actions';
import { useAccount } from '@/account/store';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { useDictionary } from '@/i18n/useDictionary';
import { useLinkGroups, useLinks } from './data';
import { GRID_CLASS } from './constants';

// Вместе с кодом перетаскивания: гостю и первой отрисовке он не нужен
const loadBoard = () => import('./TabsBoard');
const TabsBoard = lazy(loadBoard);

export function TabsPage() {
  const { account, tabs: t } = useDictionary();
  const isSignedOut = useAccount((state) => state.user === null);
  const groups = useLinkGroups();
  const links = useLinks();

  // Вместе с данными, а не после них
  useEffect(() => {
    if (!isSignedOut) void loadBoard();
  }, [isSignedOut]);

  if (isSignedOut) {
    return (
      <EmptyState title={t.guestTitle} text={t.guestText}>
        <Button className='h-10' onClick={signIn}>
          {account.signInWithGoogle}
        </Button>
      </EmptyState>
    );
  }
  if (groups.data && links.data)
    return (
      <Suspense fallback={<TabsSkeleton />}>
        <TabsBoard groups={groups.data} links={links.data} />
      </Suspense>
    );
  if (groups.isError || links.isError) {
    const retry = () => [groups, links].forEach((query) => query.isError && query.refetch());
    return <ErrorState onRetry={retry} />;
  }
  return <TabsSkeleton />;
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
