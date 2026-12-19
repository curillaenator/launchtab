import { createVault, updateVaultKeys, VaultExistsError, watchVault, type UserStore } from '@launchtab/firebase';
import { createVaultKeys, replacePassword, replaceRecoveryCode, unlockVault } from './crypto';
import { useVault } from './store';

// Этот модуль тянет за собой Firebase. Компоненты вызывают его через actions.ts

let userStore: UserStore | undefined;

/** Загружает хранилище пользователя. При выходе оно закрывается и забывается. */
export function startVault(store: UserStore): () => void {
  userStore = store;
  const stop = watchVault(
    store,
    (vault) => useVault.setState({ vault }),
    () => useVault.setState({ vault: undefined }),
  );

  return () => {
    stop();
    userStore = undefined;
    useVault.setState(useVault.getInitialState());
  };
}

function current() {
  const { vault } = useVault.getState();
  if (!userStore || !vault) throw new Error('Хранилище не загружено');
  return { store: userStore, vault };
}

export async function create(password: string) {
  if (!userStore) throw new Error('Нет входа');
  useVault.setState({ isCreating: true });
  try {
    const { vault, recoveryCode, dataKey } = await createVaultKeys(password);
    await createVault(userStore, vault);
    useVault.setState({ dataKey, recoveryCode });
  } catch (error) {
    // Хранилище только что создали на другом устройстве: вместо создания откроется форма входа
    if (!(error instanceof VaultExistsError)) throw error;
  } finally {
    useVault.setState({ isCreating: false });
  }
}

export async function unlock(password: string) {
  useVault.setState({ dataKey: await unlockVault(current().vault, password) });
}

export async function setNewPassword(proof: Parameters<typeof replacePassword>[1], newPassword: string) {
  const { store, vault } = current();
  const { password, dataKey } = await replacePassword(vault, proof, newPassword);
  await updateVaultKeys(store, { password });
  useVault.setState({ dataKey });
}

/** Код показывается, только когда он уже сохранён: иначе пользователь записал бы неработающий. */
export async function renewCode(password: string) {
  const { store, vault } = current();
  const { recovery, recoveryCode } = await replaceRecoveryCode(vault, password);
  await updateVaultKeys(store, { recovery });
  useVault.setState({ recoveryCode });
}
