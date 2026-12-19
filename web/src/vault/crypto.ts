import type { Values, Vault, WrappedKey } from '@launchtab/firebase';

/** Рекомендация OWASP для PBKDF2-SHA-256. Меньше не пропустят и правила Firestore. */
const ITERATIONS = 600_000;
const SALT_SIZE = 16;
const IV_SIZE = 12;
const DATA_KEY_SIZE = 32;

type Binary = Uint8Array<ArrayBuffer>;
type KeyPurpose = 'password' | 'recovery';

/** Пароль или код восстановления не подошёл. */
export class WrongSecretError extends Error {
  override name = 'WrongSecretError';
}

/** Шифротекст повреждён, изменён или зашифрован другим ключом. */
export class DamagedSecretError extends Error {
  override name = 'DamagedSecretError';
}

const randomBytes = (size: number): Binary => crypto.getRandomValues(new Uint8Array(size));
const encode = (text: string): Binary => new Uint8Array(new TextEncoder().encode(text));

// Встроенные toBase64 и fromBase64 есть только в браузерах с 2025 года
const toBase64 = (data: Binary) => btoa(Array.from(data, (byte) => String.fromCharCode(byte)).join(''));
const fromBase64 = (text: string): Binary => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

async function deriveKey(secret: string, salt: Binary, iterations: number) {
  const material = await crypto.subtle.importKey('raw', encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// Одна и та же буква с диакритикой может набираться по-разному на разных устройствах
const normalizePassword = (password: string) => password.normalize('NFKC');

// Алфавит Crockford: без I, L, O и U, которые легко перепутать при переписывании
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 32;

/** 160 случайных бит: 8 групп по 4 символа. */
function createRecoveryCode(): string {
  const code = Array.from(randomBytes(CODE_LENGTH), (byte) => CODE_ALPHABET[byte % 32]).join('');
  return code.match(/.{4}/g)!.join('-');
}

const normalizeRecoveryCode = (code: string) =>
  code
    .toUpperCase()
    .replaceAll('O', '0')
    .replaceAll(/[IL]/g, '1')
    .replaceAll(/[^0-9A-Z]/g, '');

const normalizers: Record<KeyPurpose, (secret: string) => string> = {
  password: normalizePassword,
  recovery: normalizeRecoveryCode,
};

/** Привязывает обёртку к хранилищу и назначению: её нельзя переставить на чужое место. */
const wrapContext = (keyId: string, purpose: KeyPurpose) => encode(`launchtab/vault/1/${keyId}/${purpose}`);

async function wrapKey(dataKey: Binary, secret: string, keyId: string, purpose: KeyPurpose): Promise<WrappedKey> {
  const salt = randomBytes(SALT_SIZE);
  const iv = randomBytes(IV_SIZE);
  const wrappingKey = await deriveKey(normalizers[purpose](secret), salt, ITERATIONS);
  const key = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: wrapContext(keyId, purpose) },
    wrappingKey,
    dataKey,
  );
  return { kdf: 'PBKDF2-SHA-256', iterations: ITERATIONS, salt, iv, key: new Uint8Array(key) };
}

async function unwrapKey(vault: Values<Vault>, secret: string, purpose: KeyPurpose): Promise<Binary> {
  const { salt, iterations, iv, key } = vault[purpose];
  const wrappingKey = await deriveKey(normalizers[purpose](secret), salt, iterations);
  try {
    const additionalData = wrapContext(vault.keyId, purpose);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData }, wrappingKey, key));
  } catch {
    throw new WrongSecretError('Секрет не подошёл');
  }
}

/** Из полученного ключа нельзя извлечь его байты, только шифровать и расшифровывать. */
const importDataKey = (dataKey: Binary) =>
  crypto.subtle.importKey('raw', dataKey, 'AES-GCM', false, ['encrypt', 'decrypt']);

/** Код восстановления нигде не сохраняется, показать его можно только сейчас. */
export async function createVaultKeys(password: string) {
  const keyId = crypto.randomUUID();
  const dataKey = randomBytes(DATA_KEY_SIZE);
  const recoveryCode = createRecoveryCode();
  const [passwordKey, recoveryKey, key] = await Promise.all([
    wrapKey(dataKey, password, keyId, 'password'),
    wrapKey(dataKey, recoveryCode, keyId, 'recovery'),
    importDataKey(dataKey),
  ]);

  const vault: Values<Vault> = { version: 1, keyId, password: passwordKey, recovery: recoveryKey };
  return { vault, recoveryCode, dataKey: key };
}

export async function unlockVault(vault: Values<Vault>, password: string): Promise<CryptoKey> {
  return importDataKey(await unwrapKey(vault, password, 'password'));
}

/**
 * Новый пароль по старому паролю или коду восстановления. Ключ данных прежний,
 * поэтому секреты не перешифровываются, а код восстановления продолжает работать.
 */
export async function replacePassword(
  vault: Values<Vault>,
  proof: { purpose: KeyPurpose; secret: string },
  newPassword: string,
) {
  const dataKey = await unwrapKey(vault, proof.secret, proof.purpose);
  const [password, key] = await Promise.all([
    wrapKey(dataKey, newPassword, vault.keyId, 'password'),
    importDataKey(dataKey),
  ]);
  return { password, dataKey: key };
}

/** Новый код восстановления по мастер-паролю. Прежний код перестаёт подходить, секреты не меняются. */
export async function replaceRecoveryCode(vault: Values<Vault>, password: string) {
  const dataKey = await unwrapKey(vault, password, 'password');
  const recoveryCode = createRecoveryCode();
  return { recovery: await wrapKey(dataKey, recoveryCode, vault.keyId, 'recovery'), recoveryCode };
}

/** Зашифрованный текст SecretBlock в base64. */
export interface EncryptedText {
  iv: string;
  ciphertext: string;
}

const SECRET_CONTEXT = encode('launchtab/secret-block/1');

export async function encryptText(dataKey: CryptoKey, text: string): Promise<EncryptedText> {
  const iv = randomBytes(IV_SIZE);
  const params = { name: 'AES-GCM', iv, additionalData: SECRET_CONTEXT };
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(params, dataKey, encode(text)));
  return { iv: toBase64(iv), ciphertext: toBase64(ciphertext) };
}

export async function decryptText(dataKey: CryptoKey, { iv, ciphertext }: EncryptedText): Promise<string> {
  try {
    const params = { name: 'AES-GCM', iv: fromBase64(iv), additionalData: SECRET_CONTEXT };
    const text = await crypto.subtle.decrypt(params, dataKey, fromBase64(ciphertext));
    return new TextDecoder().decode(text);
  } catch {
    throw new DamagedSecretError('Не удалось расшифровать секрет');
  }
}
