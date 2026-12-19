import { Skeleton } from '@launchtab/ui/components/skeleton';
import { useDictionary } from '@/i18n/useDictionary';

export function NoteBodySkeleton() {
  const { common } = useDictionary();

  return (
    <div role='status' aria-label={common.loading} className='flex flex-col gap-3'>
      <Skeleton className='h-10' />
      <Skeleton className='h-5 w-3/4' />
      <Skeleton className='h-5' />
      <Skeleton className='h-5 w-1/2' />
    </div>
  );
}
