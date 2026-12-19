import { Button } from '@launchtab/ui/components/button';
import { PANEL_CLASS } from '@/backgrounds/panel';
import { useDictionary } from '@/i18n/useDictionary';

/** Данные не прочитались. */
export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const t = useDictionary().common;

  return (
    <div role='alert' className={`flex flex-col items-center gap-4 py-16 text-center ${PANEL_CLASS}`}>
      <p className='text-muted-foreground'>{t.readError}</p>
      <Button variant='outline' className='h-10' onClick={onRetry}>
        {t.retry}
      </Button>
    </div>
  );
}
