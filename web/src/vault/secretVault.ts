import type { SecretSession, SecretVault } from '@launchtab/editor';
import { decryptText, encryptText } from './crypto';
import { requestUnlock, useVault } from './store';

// Слабые ссылки: после закрытия хранилища ключ не должен оставаться в памяти
const sessions = new WeakMap<CryptoKey, SecretSession>();

function getSession(): SecretSession | null {
  const { dataKey } = useVault.getState();
  if (!dataKey) return null;

  let session = sessions.get(dataKey);
  if (!session) {
    session = {
      encrypt: (text) => encryptText(dataKey, text),
      decrypt: (content) => decryptText(dataKey, content),
    };
    sessions.set(dataKey, session);
  }
  return session;
}

/** Даёт SecretBlock доступ к хранилищу. */
export const secretVault: SecretVault = {
  getSession,
  subscribe: (onChange) => useVault.subscribe(onChange),
  requestSession: async () => {
    await requestUnlock();
    return getSession();
  },
};
