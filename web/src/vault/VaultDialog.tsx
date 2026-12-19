import { Button } from '@launchtab/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@launchtab/ui/components/dialog';
import { Field } from '@/components/Field';
import { useDictionary } from '@/i18n/useDictionary';
import { createVault, renewRecoveryCode, setNewPassword, unlockVault } from './actions';
import { readNewPassword } from './password';
import { RecoveryCode } from './RecoveryCode';
import { closeVaultDialog, openVaultDialog, useVault } from './store';
import { NewPasswordFields, VaultForm } from './VaultForm';

type Screen = 'create' | 'unlock' | 'recover' | 'changePassword' | 'renewCode' | 'code' | 'unavailable';

function useScreen(): Screen {
  return useVault(({ vault, view, isCreating, recoveryCode }) => {
    if (recoveryCode) return 'code';
    if (isCreating || vault === null) return 'create';
    if (!vault) return 'unavailable';
    return view === 'main' ? 'unlock' : view;
  });
}

export function VaultDialog() {
  const dictionary = useDictionary();
  const t = dictionary.vault;
  const screen = useScreen();
  const isOpen = useVault((state) => state.isDialogOpen);
  const recoveryCode = useVault((state) => state.recoveryCode);

  const texts: Record<Screen, { title: string; description: string }> = {
    create: { title: t.create, description: t.createDescription },
    unlock: { title: t.unlock, description: t.unlockDescription },
    recover: { title: t.forgotPassword, description: t.recoverDescription },
    changePassword: { title: t.changePassword, description: t.changeDescription },
    renewCode: { title: t.renewCode, description: t.renewDescription },
    code: { title: t.codeTitle, description: t.codeDescription },
    unavailable: { title: t.title, description: t.unavailable },
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        // Код показывается один раз: случайное нажатие мимо окна не должно его закрыть
        if (!open && screen !== 'code') closeVaultDialog();
      }}
      onOpenChangeComplete={(open) => {
        if (!open) useVault.setState({ recoveryCode: null });
      }}
    >
      <DialogContent
        closeLabel={screen === 'code' ? undefined : dictionary.settings.close}
        className='max-h-[calc(100dvh-2rem)] overflow-y-auto'
      >
        <DialogHeader>
          <DialogTitle className='pr-8'>{texts[screen].title}</DialogTitle>
          <DialogDescription>{texts[screen].description}</DialogDescription>
        </DialogHeader>

        {screen === 'create' && (
          <VaultForm key='create' submitLabel={t.create} onSubmit={(form) => createVault(readNewPassword(form))}>
            <NewPasswordFields />
          </VaultForm>
        )}

        {screen === 'unlock' && (
          <VaultForm
            key='unlock'
            submitLabel={t.unlock}
            wrongSecret='wrongPassword'
            onSubmit={async (form) => {
              await unlockVault(String(form.get('password')));
              closeVaultDialog();
            }}
          >
            <Field label={t.password} name='password' type='password' autoComplete='current-password' required />
            <Button variant='link' className='h-10 self-start px-0' onClick={() => openVaultDialog('recover')}>
              {t.forgotPassword}
            </Button>
          </VaultForm>
        )}

        {screen === 'recover' && (
          <VaultForm
            key='recover'
            submitLabel={t.changePassword}
            wrongSecret='wrongCode'
            onSubmit={async (form) => {
              const secret = String(form.get('recoveryCode'));
              await setNewPassword({ purpose: 'recovery', secret }, readNewPassword(form));
              closeVaultDialog();
            }}
          >
            <Field label={t.recoveryCode} name='recoveryCode' autoComplete='off' spellCheck={false} required />
            <NewPasswordFields />
          </VaultForm>
        )}

        {screen === 'changePassword' && (
          <VaultForm
            key='changePassword'
            submitLabel={t.changePassword}
            wrongSecret='wrongPassword'
            onSubmit={async (form) => {
              const secret = String(form.get('password'));
              await setNewPassword({ purpose: 'password', secret }, readNewPassword(form));
              closeVaultDialog();
            }}
          >
            <Field label={t.currentPassword} name='password' type='password' autoComplete='current-password' required />
            <NewPasswordFields />
          </VaultForm>
        )}

        {screen === 'renewCode' && (
          <VaultForm
            key='renewCode'
            submitLabel={t.renewCode}
            wrongSecret='wrongPassword'
            onSubmit={(form) => renewRecoveryCode(String(form.get('password')))}
          >
            <Field label={t.password} name='password' type='password' autoComplete='current-password' required />
          </VaultForm>
        )}

        {screen === 'code' && recoveryCode && <RecoveryCode code={recoveryCode} onDone={closeVaultDialog} />}
      </DialogContent>
    </Dialog>
  );
}
