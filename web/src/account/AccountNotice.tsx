import { Button } from '@launchtab/ui/components/button';
import { useDictionary } from '@/i18n/useDictionary';
import { hideAccountError, useAccount } from './store';

export function AccountNotice() {
  const t = useDictionary();
  const error = useAccount((state) => state.error);
  if (!error) return null;

  return (
    <div role='alert' className='border-b bg-muted'>
      <div className='mx-auto flex w-full max-w-screen-2xl items-center justify-between gap-4 px-4 py-2 text-sm md:px-6'>
        {t.account.errors[error]}
        <Button variant='ghost' className='h-10' onClick={hideAccountError}>
          {t.account.hideError}
        </Button>
      </div>
    </div>
  );
}
