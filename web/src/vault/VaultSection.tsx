import { Button } from '@launchtab/ui/components/button';
import { useDictionary } from '@/i18n/useDictionary';
import { lockVault, openVaultDialog, useVault, type VaultView } from './store';

/** Раздел настроек. Форма открывается отдельным окном, поэтому настройки закрываются. */
export function VaultSection({ onOpenDialog }: { onOpenDialog: () => void }) {
  const t = useDictionary().vault;
  const vault = useVault((state) => state.vault);
  const isUnlocked = useVault((state) => state.dataKey !== null);
  if (vault === undefined) return null;

  const status = vault === null ? 'none' : isUnlocked ? 'unlocked' : 'locked';
  const open = (view: VaultView) => {
    onOpenDialog();
    openVaultDialog(view);
  };

  return (
    <section className='flex flex-col gap-2'>
      <h3 className='text-sm font-medium'>{t.title}</h3>
      <p className='text-sm text-muted-foreground'>{t.status[status]}</p>
      {isUnlocked ? (
        <Button variant='outline' className='h-10' onClick={lockVault}>
          {t.lock}
        </Button>
      ) : (
        <Button variant='outline' className='h-10' onClick={() => open('main')}>
          {vault ? t.unlock : t.create}
        </Button>
      )}
      {vault && (
        <Button variant='outline' className='h-10' onClick={() => open('changePassword')}>
          {t.changePassword}
        </Button>
      )}
      {vault && (
        <Button variant='outline' className='h-10' onClick={() => open('renewCode')}>
          {t.renewCode}
        </Button>
      )}
    </section>
  );
}
