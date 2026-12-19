import { useDictionary } from '@/i18n/useDictionary';

export function TabsPage() {
  const t = useDictionary();

  return (
    <>
      <h1 className='text-2xl font-semibold'>Tabs</h1>
      <p className='mt-2 text-muted-foreground'>{t.tabs.empty}</p>
    </>
  );
}
