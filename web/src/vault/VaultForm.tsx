import { Button } from '@launchtab/ui/components/button';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useAccount } from '@/account/store';
import { Field } from '@/components/Field';
import { useDictionary } from '@/i18n/useDictionary';
import { VaultFormError } from './password';
import type { VaultErrorKind } from './store';

/** Новый пароль с повтором. Значение читается функцией readNewPassword. */
export function NewPasswordFields() {
  const t = useDictionary().vault;

  return (
    <>
      <Field
        label={t.newPassword}
        hint={t.passwordHint}
        name='newPassword'
        type='password'
        autoComplete='new-password'
        required
      />
      <Field label={t.repeatPassword} name='repeatPassword' type='password' autoComplete='new-password' required />
    </>
  );
}

interface VaultFormProps {
  submitLabel: string;
  /** Что означает WrongSecretError в этой форме. */
  wrongSecret?: VaultErrorKind;
  onSubmit: (form: FormData) => Promise<void>;
  children: ReactNode;
}

/** Пароли читаются из полей при отправке и не попадают в состояние React. */
export function VaultForm({ submitLabel, wrongSecret = 'unknown', onSubmit, children }: VaultFormProps) {
  const t = useDictionary().vault;
  const user = useAccount((state) => state.user);
  const [error, setError] = useState<VaultErrorKind | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;
    const form = new FormData(event.currentTarget);
    setIsBusy(true);
    setError(null);
    try {
      await onSubmit(form);
    } catch (caught) {
      if (caught instanceof VaultFormError) setError(caught.kind);
      else setError((caught as Error).name === 'WrongSecretError' ? wrongSecret : 'unknown');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form className='flex flex-col gap-4' onSubmit={submit}>
      {/* По имени пользователя менеджер паролей находит нужную запись. Фокус сразу получает пароль */}
      <Field
        label={t.account}
        name='username'
        autoComplete='username'
        value={user?.email ?? user?.name ?? ''}
        readOnly
        tabIndex={-1}
      />
      {children}
      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {t.errors[error]}
        </p>
      )}
      <Button type='submit' className='h-10' disabled={isBusy} aria-busy={isBusy}>
        {submitLabel}
      </Button>
    </form>
  );
}
