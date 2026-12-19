import type { Vault } from '@launchtab/firebase';
import { create } from 'zustand';

export type VaultErrorKind = 'wrongPassword' | 'wrongCode' | 'mismatch' | 'tooShort' | 'unknown';

/** main показывает создание или открытие, в зависимости от того, есть ли хранилище. */
export type VaultView = 'main' | 'recover' | 'changePassword' | 'renewCode';

interface VaultStore {
  /** undefined, пока не загружено или нет входа. null, если хранилища ещё нет. */
  vault: Vault | null | undefined;
  /** Есть только в памяти и только пока хранилище открыто. */
  dataKey: CryptoKey | null;
  isDialogOpen: boolean;
  view: VaultView;
  /** Хранилище появляется в базе раньше, чем показан код восстановления: экран создания должен остаться. */
  isCreating: boolean;
  recoveryCode: string | null;
}

export const useVault = create<VaultStore>()(() => ({
  vault: undefined,
  dataKey: null,
  isDialogOpen: false,
  view: 'main',
  isCreating: false,
  recoveryCode: null,
}));

export const openVaultDialog = (view: VaultView = 'main') => useVault.setState({ isDialogOpen: true, view });
export const closeVaultDialog = () => useVault.setState({ isDialogOpen: false });
export const lockVault = () => useVault.setState({ dataKey: null });

/** Если хранилище закрыто, показывает форму. true, когда после этого оно открыто. */
export function requestUnlock(): Promise<boolean> {
  if (useVault.getState().dataKey) return Promise.resolve(true);
  openVaultDialog();

  return new Promise((resolve) => {
    const stop = useVault.subscribe(({ isDialogOpen, dataKey }) => {
      if (isDialogOpen) return;
      stop();
      resolve(dataKey !== null);
    });
  });
}
