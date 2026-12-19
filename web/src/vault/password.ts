import type { VaultErrorKind } from './store';

const MIN_PASSWORD_LENGTH = 12;

/** Ошибка, понятная пользователю. */
export class VaultFormError extends Error {
  readonly kind: VaultErrorKind;

  constructor(kind: VaultErrorKind) {
    super(kind);
    this.kind = kind;
  }
}

/** Новый пароль из полей NewPasswordFields. */
export function readNewPassword(form: FormData): string {
  const password = String(form.get('newPassword'));
  if (password.length < MIN_PASSWORD_LENGTH) throw new VaultFormError('tooShort');
  if (password !== form.get('repeatPassword')) throw new VaultFormError('mismatch');
  return password;
}
