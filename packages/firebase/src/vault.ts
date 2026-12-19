import { Bytes, onSnapshot, runTransaction } from 'firebase/firestore';
import type { Values, Vault, WrappedKey } from './entities';
import { created, paths, readEntity, updated, type UserStore } from './store';

const toStoredKey = ({ salt, iv, key, ...params }: WrappedKey) => ({
  ...params,
  salt: Bytes.fromUint8Array(salt),
  iv: Bytes.fromUint8Array(iv),
  key: Bytes.fromUint8Array(key),
});

/** null приходит, только когда сервер подтвердил, что хранилища нет. */
export function watchVault(store: UserStore, onData: (vault: Vault | null) => void, onError: (error: Error) => void) {
  return onSnapshot(
    paths(store).vault,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (snapshot.exists() || !snapshot.metadata.fromCache) onData(readEntity<Vault>(snapshot));
    },
    onError,
  );
}

export class VaultExistsError extends Error {
  override name = 'VaultExistsError';
}

/**
 * Транзакция обязательна: второе хранилище, созданное на другом устройстве,
 * заменило бы ключ данных, и прежние секреты стало бы нечем расшифровать.
 */
export async function createVault(store: UserStore, vault: Values<Vault>) {
  const ref = paths(store).vault;

  await runTransaction(store.db, async (transaction) => {
    if ((await transaction.get(ref)).exists()) throw new VaultExistsError('Хранилище уже создано');
    const keys = { password: toStoredKey(vault.password), recovery: toStoredKey(vault.recovery) };
    transaction.set(ref, { ...vault, ...keys, ...created() });
  });
}

/**
 * Меняет обёртки ключа данных. Сам ключ и секреты остаются прежними.
 * Без сети транзакция завершается ошибкой, а обычная запись ждала бы бесконечно.
 */
export async function updateVaultKeys(store: UserStore, keys: Partial<Pick<Vault, 'password' | 'recovery'>>) {
  const stored = Object.entries(keys).map(([name, key]) => [name, toStoredKey(key)]);
  const values = { ...Object.fromEntries(stored), ...updated() };
  const ref = paths(store).vault;

  await runTransaction(store.db, async (transaction) => {
    if (!(await transaction.get(ref)).exists()) throw new Error('Хранилище не найдено');
    transaction.update(ref, values);
  });
}
