import { Button } from '@launchtab/ui/components/button';
import { useDictionary } from '@/i18n/useDictionary';
import { signIn, signOut } from './actions';
import { useAccount } from './store';

/** Раздел настроек. */
export function AccountSection() {
  const t = useDictionary();
  const user = useAccount((state) => state.user);
  if (user === undefined) return null;

  return (
    <section className='flex flex-col gap-2'>
      <h3 className='text-sm font-medium'>{t.account.title}</h3>
      <p className='text-sm break-words text-muted-foreground'>
        {user ? (user.email ?? user.name) : t.account.description}
      </p>
      <Button variant='outline' className='h-10' onClick={user ? signOut : signIn}>
        {user ? t.account.signOut : t.account.signInWithGoogle}
      </Button>
    </section>
  );
}
