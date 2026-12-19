// @vitest-environment node
import { beforeAll, describe, expect, test } from 'vitest';
import {
  createVaultKeys,
  DamagedSecretError,
  decryptText,
  encryptText,
  replacePassword,
  replaceRecoveryCode,
  unlockVault,
  WrongSecretError,
} from './crypto';

const PASSWORD = 'correct horse battery';
const SECRET = 'API_KEY=12345\nпароль: ёлка 🎄';

let created: Awaited<ReturnType<typeof createVaultKeys>>;
beforeAll(async () => {
  created = await createVaultKeys(PASSWORD);
});

/** Меняет один бит. */
function damage(base64: string) {
  const bytes = Buffer.from(base64, 'base64');
  bytes[0]! ^= 1;
  return bytes.toString('base64');
}

describe('хранилище', () => {
  test('параметры соответствуют правилам Firestore', () => {
    for (const key of [created.vault.password, created.vault.recovery]) {
      expect(key.iterations).toBeGreaterThanOrEqual(600_000);
      expect([key.salt.length, key.iv.length, key.key.length]).toEqual([16, 12, 48]);
    }
    expect(created.vault.password.salt).not.toEqual(created.vault.recovery.salt);
  });

  test('открывается правильным паролем и не открывается другим', async () => {
    const encrypted = await encryptText(created.dataKey, SECRET);
    const dataKey = await unlockVault(created.vault, PASSWORD);
    expect(await decryptText(dataKey, encrypted)).toBe(SECRET);
    await expect(unlockVault(created.vault, `${PASSWORD} `)).rejects.toThrow(WrongSecretError);
    await expect(unlockVault(created.vault, created.recoveryCode)).rejects.toThrow(WrongSecretError);
  });

  test('байты ключа нельзя извлечь', async () => {
    const dataKey = await unlockVault(created.vault, PASSWORD);
    expect(dataKey.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', dataKey)).rejects.toThrow();
  });

  test('пароль с составными символами одинаков при разном наборе', async () => {
    const { vault } = await createVaultKeys('й'.normalize('NFC').repeat(12));
    await expect(unlockVault(vault, 'й'.normalize('NFD').repeat(12))).resolves.toBeTruthy();
  });

  test('обёртки нельзя поменять местами или перенести в другое хранилище', async () => {
    const { vault } = created;
    await expect(unlockVault({ ...vault, keyId: 'other' }, PASSWORD)).rejects.toThrow(WrongSecretError);
    const swapped = { ...vault, recovery: vault.password };
    await expect(replacePassword(swapped, { purpose: 'recovery', secret: PASSWORD }, 'новый пароль!')).rejects.toThrow(
      WrongSecretError,
    );
  });
});

describe('смена пароля', () => {
  test('по старому паролю: секреты читаются, старый пароль не подходит', async () => {
    const encrypted = await encryptText(created.dataKey, SECRET);
    const { password } = await replacePassword(
      created.vault,
      { purpose: 'password', secret: PASSWORD },
      'новый пароль',
    );
    const vault = { ...created.vault, password };

    expect(await decryptText(await unlockVault(vault, 'новый пароль'), encrypted)).toBe(SECRET);
    await expect(unlockVault(vault, PASSWORD)).rejects.toThrow(WrongSecretError);
  });

  test('по коду восстановления, набранному небрежно; код остаётся рабочим', async () => {
    const encrypted = await encryptText(created.dataKey, SECRET);
    const typed = ` ${created.recoveryCode.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l')} `;
    const first = await replacePassword(created.vault, { purpose: 'recovery', secret: typed }, 'второй пароль');
    const vault = { ...created.vault, password: first.password };
    expect(await decryptText(first.dataKey, encrypted)).toBe(SECRET);

    const proof = { purpose: 'recovery' as const, secret: created.recoveryCode };
    const second = await replacePassword(vault, proof, 'третий пароль');
    expect(await decryptText(second.dataKey, encrypted)).toBe(SECRET);
  });

  test('новый код заменяет прежний, пароль и секреты остаются', async () => {
    const encrypted = await encryptText(created.dataKey, SECRET);
    await expect(replaceRecoveryCode(created.vault, 'другой пароль')).rejects.toThrow(WrongSecretError);

    const { recovery, recoveryCode } = await replaceRecoveryCode(created.vault, PASSWORD);
    const vault = { ...created.vault, recovery };
    const oldCode = { purpose: 'recovery' as const, secret: created.recoveryCode };
    await expect(replacePassword(vault, oldCode, 'новый пароль')).rejects.toThrow(WrongSecretError);

    const { dataKey } = await replacePassword(vault, { ...oldCode, secret: recoveryCode }, 'новый пароль');
    expect(await decryptText(dataKey, encrypted)).toBe(SECRET);
    expect(await decryptText(await unlockVault(vault, PASSWORD), encrypted)).toBe(SECRET);
  });

  test('неверный код отклоняется', async () => {
    const proof = { purpose: 'recovery' as const, secret: 'AAAA-'.repeat(8) };
    await expect(replacePassword(created.vault, proof, 'новый пароль')).rejects.toThrow(WrongSecretError);
  });

  test('код восстановления: 8 групп по 4 символа, каждый раз новый', async () => {
    expect(created.recoveryCode).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect((await createVaultKeys(PASSWORD)).recoveryCode).not.toBe(created.recoveryCode);
  });
});

describe('секреты', () => {
  test('одинаковый текст шифруется по-разному, исходного текста в результате нет', async () => {
    const [a, b] = await Promise.all([encryptText(created.dataKey, SECRET), encryptText(created.dataKey, SECRET)]);
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toBe(b.ciphertext);
    expect(Buffer.from(a.ciphertext, 'base64').toString()).not.toContain('API_KEY');
  });

  test('изменённый шифротекст, чужой ключ и мусор дают ошибку', async () => {
    const encrypted = await encryptText(created.dataKey, SECRET);
    const other = await createVaultKeys(PASSWORD);
    const broken = [
      { ...encrypted, ciphertext: damage(encrypted.ciphertext) },
      { ...encrypted, iv: damage(encrypted.iv) },
      { ...encrypted, ciphertext: '' },
      { ...encrypted, ciphertext: '%%%' },
    ];
    for (const item of broken) {
      await expect(decryptText(created.dataKey, item)).rejects.toThrow(DamagedSecretError);
    }
    await expect(decryptText(other.dataKey, encrypted)).rejects.toThrow(DamagedSecretError);
  });

  test('пустой текст сохраняется', async () => {
    expect(await decryptText(created.dataKey, await encryptText(created.dataKey, ''))).toBe('');
  });
});
