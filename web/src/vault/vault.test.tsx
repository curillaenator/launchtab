import { createVault, updateVaultKeys, watchVault, type Vault } from '@launchtab/firebase';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useAccount } from '@/account/store';
import { usePreferences } from '@/preferences/store';
import { routes } from '@/routes';
import { LOCK_AFTER, startAutoLock } from './autoLock';
import { createVaultKeys, replacePassword, replaceRecoveryCode, unlockVault, WrongSecretError } from './crypto';
import { startVault } from './session';
import { lockVault, requestUnlock, useVault } from './store';

vi.mock('@/firebase', () => ({ firebaseClient: {} }));
vi.mock('@launchtab/firebase');
// Шифрование проверяет crypto.test.ts
vi.mock('./crypto', async (original) => ({
  WrongSecretError: (await original<typeof import('./crypto')>()).WrongSecretError,
  createVaultKeys: vi.fn(),
  unlockVault: vi.fn(),
  replacePassword: vi.fn(),
  replaceRecoveryCode: vi.fn(),
}));

const PASSWORD = 'correct horse battery';
const CODE = 'AAAA-BBBB';
const vault = { id: 'main', keyId: 'k1' } as Vault;
const dataKey = { type: 'secret' } as CryptoKey;

let setVault: (vault: Vault | null) => void;
let stop: () => void;

beforeEach(() => {
  vi.resetAllMocks();
  usePreferences.setState({ language: 'ru' });
  useAccount.setState({ user: { uid: 'anna', name: 'Анна', email: 'anna@example.com', photoUrl: null } });
  vi.mocked(watchVault).mockImplementation((_, onData) => {
    setVault = (value) => act(() => onData(value));
    return vi.fn();
  });
  vi.mocked(createVaultKeys).mockResolvedValue({ vault, recoveryCode: CODE, dataKey });
  vi.mocked(unlockVault).mockResolvedValue(dataKey);
  vi.mocked(replacePassword).mockResolvedValue({ password: vault.password, dataKey });
  stop = startVault({ db: {} as never, uid: 'anna' });
  render(<RouterProvider router={createMemoryRouter(routes)} />);
});

afterEach(() => act(() => stop()));

const isOpen = () => useVault.getState().dataKey !== null;

function ask() {
  let promise!: Promise<boolean>;
  act(() => {
    promise = requestUnlock();
  });
  return promise;
}

test('создание: пароль проверяется, код нельзя пропустить', async () => {
  const user = userEvent.setup();
  setVault(null);
  const unlocked = ask();

  const submit = await screen.findByRole('button', { name: 'Создать хранилище' });
  await user.type(screen.getByLabelText('Новый мастер-пароль'), 'короткий');
  await user.type(screen.getByLabelText('Повторите пароль'), 'короткий');
  await user.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('короче 12');

  await user.clear(screen.getByLabelText('Новый мастер-пароль'));
  await user.type(screen.getByLabelText('Новый мастер-пароль'), PASSWORD);
  await user.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('не совпадают');
  expect(createVaultKeys).not.toHaveBeenCalled();

  // База сообщает о новом хранилище раньше, чем завершилась запись
  vi.mocked(createVault).mockImplementation(async () => setVault(vault));
  await user.clear(screen.getByLabelText('Повторите пароль'));
  await user.type(screen.getByLabelText('Повторите пароль'), PASSWORD);
  await user.click(submit);

  expect(await screen.findByText(CODE)).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.getByText(CODE)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Готово' })).toBeDisabled();
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Готово' }));

  expect(await unlocked).toBe(true);
  await waitFor(() => expect(useVault.getState().recoveryCode).toBeNull());
});

test('открытие: поля понятны менеджеру паролей, неверный пароль даёт ошибку', async () => {
  const user = userEvent.setup();
  setVault(vault);
  const unlocked = ask();

  const password = await screen.findByLabelText('Мастер-пароль');
  expect(password).toHaveAttribute('autocomplete', 'current-password');
  expect(screen.getByLabelText('Аккаунт')).toHaveAttribute('autocomplete', 'username');
  expect(screen.getByLabelText('Аккаунт')).toHaveValue('anna@example.com');

  vi.mocked(unlockVault).mockRejectedValueOnce(new WrongSecretError());
  await user.type(password, 'неверный{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('Пароль не подошёл');
  expect(isOpen()).toBe(false);

  await user.clear(password);
  await user.type(password, `${PASSWORD}{Enter}`);
  expect(await unlocked).toBe(true);
  expect(unlockVault).toHaveBeenLastCalledWith(vault, PASSWORD);
});

test('закрытое окно означает отказ', async () => {
  const user = userEvent.setup();
  setVault(vault);
  const unlocked = ask();
  await screen.findByLabelText('Мастер-пароль');
  await user.keyboard('{Escape}');
  expect(await unlocked).toBe(false);
});

test('восстановление: неверный код, затем новый пароль', async () => {
  const user = userEvent.setup();
  setVault(vault);
  const unlocked = ask();
  await user.click(await screen.findByRole('button', { name: 'Забыли пароль?' }));
  await user.type(screen.getByLabelText('Код восстановления'), CODE);
  await user.type(screen.getByLabelText('Новый мастер-пароль'), PASSWORD);
  await user.type(screen.getByLabelText('Повторите пароль'), PASSWORD);

  vi.mocked(replacePassword).mockRejectedValueOnce(new WrongSecretError());
  await user.click(screen.getByRole('button', { name: 'Сменить мастер-пароль' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Код не подошёл');
  expect(updateVaultKeys).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Сменить мастер-пароль' }));
  expect(await unlocked).toBe(true);
  expect(replacePassword).toHaveBeenLastCalledWith(vault, { purpose: 'recovery', secret: CODE }, PASSWORD);
});

test('если новый пароль не сохранился, хранилище не открывается', async () => {
  const user = userEvent.setup();
  setVault(vault);
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  await user.click(await screen.findByRole('button', { name: 'Сменить мастер-пароль' }));
  await user.type(await screen.findByLabelText('Текущий мастер-пароль'), PASSWORD);
  await user.type(screen.getByLabelText('Новый мастер-пароль'), PASSWORD);
  await user.type(screen.getByLabelText('Повторите пароль'), PASSWORD);

  vi.mocked(updateVaultKeys).mockRejectedValueOnce(new Error('offline'));
  await user.click(screen.getByRole('button', { name: 'Сменить мастер-пароль' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось сохранить');
  expect(isOpen()).toBe(false);
});

test('новый код: нужен пароль, показывается только после сохранения', async () => {
  const user = userEvent.setup();
  setVault(vault);
  vi.mocked(replaceRecoveryCode).mockResolvedValue({ recovery: vault.recovery, recoveryCode: CODE });
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  await user.click(await screen.findByRole('button', { name: 'Выпустить новый код' }));
  await user.type(await screen.findByLabelText('Мастер-пароль'), PASSWORD);
  const submit = screen.getByRole('button', { name: 'Выпустить новый код' });

  vi.mocked(replaceRecoveryCode).mockRejectedValueOnce(new WrongSecretError());
  await user.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('Пароль не подошёл');

  vi.mocked(updateVaultKeys).mockRejectedValueOnce(new Error('offline'));
  await user.click(submit);
  expect(await screen.findByText(/Не удалось сохранить/)).toBeInTheDocument();
  expect(screen.queryByText(CODE)).not.toBeInTheDocument();

  await user.click(submit);
  expect(await screen.findByText(CODE)).toBeInTheDocument();
  expect(updateVaultKeys).toHaveBeenLastCalledWith(expect.anything(), { recovery: vault.recovery });
  // Закрытое хранилище выпуск кода не открывает
  expect(isOpen()).toBe(false);
});

test('выход из аккаунта закрывает хранилище', () => {
  setVault(vault);
  act(() => useVault.setState({ dataKey }));
  act(() => stop());
  expect(useVault.getState()).toMatchObject({ vault: undefined, dataKey: null });
});

describe('автоматическое закрытие', () => {
  let stopAutoLock: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    stopAutoLock = startAutoLock();
    act(() => useVault.setState({ dataKey }));
  });
  afterEach(() => {
    stopAutoLock();
    vi.useRealTimers();
  });

  const wait = (time: number) => act(() => vi.advanceTimersByTime(time));
  const press = () => act(() => window.dispatchEvent(new Event('keydown')));

  test('закрывается через 5 минут бездействия', () => {
    expect(LOCK_AFTER).toBe(300_000);
    wait(LOCK_AFTER - 1);
    expect(isOpen()).toBe(true);
    wait(1);
    expect(isOpen()).toBe(false);
  });

  test('действие продлевает время', () => {
    wait(LOCK_AFTER - 1000);
    press();
    wait(LOCK_AFTER - 1);
    expect(isOpen()).toBe(true);
    wait(1);
    expect(isOpen()).toBe(false);
  });

  test('после сна компьютера первое действие закрывает, а не продлевает', () => {
    // Часы ушли вперёд, но таймеры не сработали
    vi.setSystemTime(Date.now() + LOCK_AFTER * 3);
    press();
    expect(isOpen()).toBe(false);
  });

  test('повторное открытие отсчитывает время заново', () => {
    wait(LOCK_AFTER / 2);
    act(() => lockVault());
    act(() => useVault.setState({ dataKey }));
    wait(LOCK_AFTER - 1);
    expect(isOpen()).toBe(true);
  });
});
