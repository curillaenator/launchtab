import { Button } from '@launchtab/ui/components/button';
import { Toaster } from '@launchtab/ui/components/sonner';
import { QueryClientProvider } from '@tanstack/react-query';
import { NavLink, Outlet } from 'react-router';
import { AccountNotice } from '@/account/AccountNotice';
import { signIn } from '@/account/actions';
import { useAccount } from '@/account/store';
import NotesIcon from '@/assets/icons/document.svg?react';
import TabsIcon from '@/assets/icons/grid.svg?react';
import { Background } from '@/backgrounds/Background';
import { queryClient } from '@/data/queryClient';
import { useDictionary } from '@/i18n/useDictionary';
import { MigrationReport } from '@/migration/MigrationReport';
import { MigrationScreen } from '@/migration/MigrationScreen';
import { useMigration } from '@/migration/store';
import { usePreferences } from '@/preferences/store';
import { SettingsSheet } from '@/settings/SettingsSheet';
import { VaultDialog } from '@/vault/VaultDialog';

const SECTIONS = [
  { to: '/', label: 'Tabs', Icon: TabsIcon },
  { to: '/notes', label: 'Notes', Icon: NotesIcon },
];

export function AppLayout() {
  const t = useDictionary();
  const isSignedOut = useAccount((state) => state.user === null);
  const isMigrating = useMigration((state) => state.status !== 'idle');
  const mode = usePreferences((state) => state.mode);

  return (
    <QueryClientProvider client={queryClient}>
      <Background />
      <div className='flex min-h-svh flex-col'>
        <header className='sticky top-0 z-20 border-b bg-background'>
          <div className='mx-auto flex h-16 w-full max-w-screen-2xl items-center justify-between gap-4 px-4 md:px-6'>
            <nav aria-label={t.navigation} className='flex gap-1'>
              {SECTIONS.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className='flex h-10 items-center gap-2 rounded-lg px-3 font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground'
                >
                  <Icon aria-hidden className='size-5' />
                  {label}
                </NavLink>
              ))}
            </nav>
            <div className='flex items-center gap-1'>
              {isSignedOut && (
                <Button variant='outline' className='h-10' onClick={signIn}>
                  {t.account.signIn}
                </Button>
              )}
              <SettingsSheet />
            </div>
          </div>
        </header>
        <AccountNotice />
        <main className='mx-auto w-full max-w-screen-2xl flex-1 px-4 py-6 md:px-6'>
          {isMigrating ? <MigrationScreen /> : <Outlet />}
        </main>
        <VaultDialog />
        <MigrationReport />
        <Toaster theme={mode} containerAriaLabel={t.common.notifications} />
      </div>
    </QueryClientProvider>
  );
}
