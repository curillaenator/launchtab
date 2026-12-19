import { useDictionary } from '@/i18n/useDictionary';

export function NotesPage() {
  const t = useDictionary();

  return (
    <>
      <h1 className='text-2xl font-semibold'>Notes</h1>
      <p className='mt-2 text-muted-foreground'>{t.notes.empty}</p>
    </>
  );
}
