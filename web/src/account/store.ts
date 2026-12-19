import type { User, UserStore } from '@launchtab/firebase';
import { create } from 'zustand';

export type AccountError = 'load' | 'signIn' | 'signOut' | 'sync';

interface AccountStore {
  /** undefined, пока Firebase не восстановил сессию. */
  user: User | null | undefined;
  /** База пользователя. Появляется, когда загружен профиль: у нового пользователя раньше неё данных ещё нет. */
  store: UserStore | null;
  /** Спейс, выбранный последним на любом устройстве. Читается один раз при загрузке профиля. */
  lastSpaceId: string | null;
  error: AccountError | null;
}

export const useAccount = create<AccountStore>()(() => ({
  user: undefined,
  store: null,
  lastSpaceId: null,
  error: null,
}));

export const showAccountError = (error: AccountError) => useAccount.setState({ error });
export const hideAccountError = () => useAccount.setState({ error: null });
