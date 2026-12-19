import { SecretBlock } from '@launchtab/editor';
import { PRIVATE_NODE_TYPES } from '@launchtab/firebase';
import { afterEach, expect, test } from 'vitest';
import { secretVault } from './secretVault';
import { closeVaultDialog, lockVault, useVault } from './store';

const open = () => useVault.setState({ dataKey: {} as CryptoKey });

afterEach(() => useVault.setState(useVault.getInitialState()));

test('публикация убирает именно узел SecretBlock', () => {
  expect(PRIVATE_NODE_TYPES).toContain(SecretBlock.name);
});

test('сессия одна на всё время, пока хранилище открыто', () => {
  expect(secretVault.getSession()).toBeNull();
  open();
  const first = secretVault.getSession();
  expect(first).not.toBeNull();
  expect(secretVault.getSession()).toBe(first);

  lockVault();
  expect(secretVault.getSession()).toBeNull();
  open();
  expect(secretVault.getSession()).not.toBe(first);
});

test('запрос ждёт ответа пользователя', async () => {
  const refused = secretVault.requestSession();
  closeVaultDialog();
  expect(await refused).toBeNull();

  const allowed = secretVault.requestSession();
  open();
  closeVaultDialog();
  expect(await allowed).toBe(secretVault.getSession());
});
