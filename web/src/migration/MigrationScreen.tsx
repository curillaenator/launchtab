import { Button } from '@launchtab/ui/components/button';
import { EmptyState } from '@/components/EmptyState';
import { useDictionary } from '@/i18n/useDictionary';
import { useMigration } from './store';

/** Заменяет страницу, пока переносятся данные старого приложения. */
export function MigrationScreen() {
  const t = useDictionary();
  const { status, done, total, retry } = useMigration();

  if (status === 'failed') {
    return (
      <div role='alert'>
        <EmptyState title={t.migration.failedTitle} text={t.migration.failedText}>
          <Button className='h-10' onClick={retry}>
            {t.common.retry}
          </Button>
        </EmptyState>
      </div>
    );
  }
  return (
    <EmptyState title={t.migration.title} text={t.migration.text}>
      <progress
        aria-label={t.migration.title}
        value={total > 0 ? done : undefined}
        max={total || 1}
        className='h-2 w-full overflow-hidden rounded-full bg-muted accent-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary [&::-webkit-progress-value]:transition-all'
      />
      {total > 0 && <p className='text-sm text-muted-foreground tabular-nums'>{t.migration.progress(done, total)}</p>}
    </EmptyState>
  );
}
