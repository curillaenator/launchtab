import { Button } from '@launchtab/ui/components/button';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useDictionary } from '@/i18n/useDictionary';
import { signIn, signOut } from './actions';
import { useAccount } from './store';

/** Раздел настроек. */
export function AccountSection() {
  const t = useDictionary();
  const user = useAccount((state) => state.user);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isUnsaved, setIsUnsaved] = useState(false);
  if (user === undefined) return null;

  async function leave() {
    setIsSigningOut(true);
    if ((await signOut()) === 'unsaved') setIsUnsaved(true);
    setIsSigningOut(false);
  }

  return (
    <section className='flex flex-col gap-2'>
      <h3 className='text-sm font-medium'>{t.account.title}</h3>
      <p className='text-sm break-words text-muted-foreground'>
        {user ? (user.email ?? user.name) : t.account.description}
      </p>
      <Button variant='outline' className='h-10' disabled={isSigningOut} onClick={user ? leave : signIn}>
        {user ? t.account.signOut : t.account.signInWithGoogle}
      </Button>
      {isUnsaved && (
        <ConfirmDialog
          title={t.account.unsavedTitle}
          description={t.account.unsavedText}
          confirmLabel={t.account.signOutAnyway}
          onConfirm={() => signOut(true)}
          onClose={() => setIsUnsaved(false)}
        />
      )}
    </section>
  );
}
