import type { User } from '@launchtab/firebase';
import { create } from 'zustand';

export type AccountError = 'load' | 'signIn' | 'signOut' | 'sync';

interface AccountStore {
  /** undefined, пока Firebase не восстановил сессию. */
  user: User | null | undefined;
  error: AccountError | null;
}

export const useAccount = create<AccountStore>()(() => ({ user: undefined, error: null }));

export const showAccountError = (error: AccountError) => useAccount.setState({ error });
export const hideAccountError = () => useAccount.setState({ error: null });
