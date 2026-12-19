import {
  createProfile,
  readLegacyProfile,
  signInWithGoogle,
  signOutAndClear,
  updatePreferences,
  watchLinkGroups,
  watchLinks,
  watchPreferences,
  watchUser,
  watchVault,
  type Preferences as Profile,
  type User,
} from '@launchtab/firebase';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { usePreferences } from '@/preferences/store';
import { routes } from '@/routes';
import { startAccount } from './session';
import { useAccount } from './store';

vi.mock('@launchtab/firebase');
const { sendAllNotes } = vi.hoisted(() => ({ sendAllNotes: vi.fn(async () => true) }));
vi.mock('@/notes/sync', async (original) => ({
  ...(await original<object>()),
  startNoteSync: () => () => {},
  sendAllNotes,
}));
const { migrate } = vi.hoisted(() => ({ migrate: vi.fn() }));
vi.mock('@/migration/migrate', () => ({ migrate }));
vi.mock('@/firebase', () => ({ firebaseClient: { auth: {}, db: {} } }));

const anna: User = { uid: 'anna', name: 'Анна', email: 'anna@example.com', photoUrl: null };
const profile = { theme: 'mint', mode: 'dark', language: 'ru', background: 'beach' } as Profile;

let stop: () => void;
let setUser: (user: User | null) => void;
let setProfile: (profile: Profile | null) => void;
const stopProfile = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  usePreferences.setState({ theme: 'classic', mode: 'light', language: 'ru', background: null });
  useAccount.setState({ user: undefined, store: null, error: null });
  vi.mocked(createProfile).mockResolvedValue();
  vi.mocked(readLegacyProfile).mockResolvedValue(null);
  migrate.mockReset().mockResolvedValue([]);
  vi.mocked(updatePreferences).mockResolvedValue();
  vi.mocked(watchUser).mockImplementation((_, onUser) => {
    setUser = (user) => act(() => onUser(user));
    return vi.fn();
  });
  vi.mocked(watchPreferences).mockImplementation((_, onData) => {
    setProfile = (value) => act(() => onData(value));
    return stopProfile;
  });
  for (const watch of [watchVault, watchLinkGroups, watchLinks]) vi.mocked(watch).mockReturnValue(vi.fn());
  render(<RouterProvider router={createMemoryRouter(routes)} />);
  stop = startAccount();
});

afterEach(() => stop());

test('кнопка входа видна только гостю и не мигает при загрузке', () => {
  const button = () => screen.queryByRole('button', { name: 'Войти' });
  expect(button()).not.toBeInTheDocument();
  setUser(null);
  expect(button()).toBeInTheDocument();
  setUser(anna);
  expect(button()).not.toBeInTheDocument();
});

test('неудачный вход показывает сообщение, отменённый нет', async () => {
  const user = userEvent.setup();
  setUser(null);
  vi.mocked(signInWithGoogle).mockResolvedValueOnce(false);
  await user.click(screen.getByRole('button', { name: 'Войти' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  vi.mocked(signInWithGoogle).mockRejectedValueOnce(new Error('network'));
  await user.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось войти');

  await user.click(screen.getByRole('button', { name: 'Скрыть' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('в настройках видна почта и есть выход', async () => {
  const user = userEvent.setup();
  setUser(anna);
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  expect(await screen.findByText('anna@example.com')).toBeInTheDocument();

  // Отказ, а не успех: после успеха страница перезагружается, jsdom этого не умеет
  vi.mocked(signOutAndClear).mockRejectedValueOnce(new Error('network'));
  await user.click(screen.getByRole('button', { name: 'Выйти' }));
  await waitFor(() => expect(useAccount.getState().error).toBe('signOut'));
});

test('выход с неотправленными правками предупреждает', async () => {
  const user = userEvent.setup();
  setUser(anna);
  sendAllNotes.mockResolvedValueOnce(false);
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  await user.click(await screen.findByRole('button', { name: 'Выйти' }));
  expect(await screen.findByRole('alertdialog', { name: 'Есть неотправленные правки' })).toBeInTheDocument();
  expect(signOutAndClear).not.toHaveBeenCalled();

  vi.mocked(signOutAndClear).mockRejectedValueOnce(new Error('network'));
  await user.click(screen.getByRole('button', { name: 'Всё равно выйти' }));
  await waitFor(() => expect(signOutAndClear).toHaveBeenCalledOnce());
});

test('настройки профиля заменяют настройки браузера и не пишутся обратно', () => {
  setUser(anna);
  setProfile(profile);
  expect(usePreferences.getState()).toMatchObject({ theme: 'mint', mode: 'dark', background: 'beach' });
  expect(updatePreferences).not.toHaveBeenCalled();
});

test('новый профиль создаётся один раз из настроек браузера вместе со стартовым набором', async () => {
  setUser(anna);
  setProfile(null);
  setProfile(null);
  await waitFor(() => expect(createProfile).toHaveBeenCalled());
  expect(createProfile).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ uid: 'anna' }),
    { theme: 'classic', mode: 'light', language: 'ru', background: null },
    expect.objectContaining({ groupName: 'Главная', spaceName: 'Личное' }),
  );
});

test('данные пользователя доступны после загрузки профиля и закрываются при выходе', () => {
  const isReady = () => useAccount.getState().store !== null;
  setUser(anna);
  setProfile(null);
  expect(isReady()).toBe(false);
  setProfile(profile);
  expect(isReady()).toBe(true);
  setUser(null);
  expect(isReady()).toBe(false);
});

test('если профиль не создался, приложение сообщает об этом и не ждёт бесконечно', async () => {
  vi.mocked(createProfile).mockRejectedValueOnce(new Error('network'));
  setUser(anna);
  setProfile(null);
  expect(await screen.findByRole('alert')).toHaveTextContent('Настройки не сохранились');
  expect(useAccount.getState().store).not.toBeNull();
});

test('изменение в браузере пишется в профиль только после его загрузки', () => {
  setUser(anna);
  act(() => usePreferences.getState().setTheme('wine'));
  expect(updatePreferences).not.toHaveBeenCalled();

  setProfile(profile);
  act(() => usePreferences.getState().setTheme('sunset'));
  expect(updatePreferences).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
    theme: 'sunset',
    mode: 'dark',
    background: 'beach',
    language: 'ru',
  });
});

test('неизвестная тема из профиля не применяется', () => {
  setUser(anna);
  setProfile({ ...profile, theme: 'future' });
  expect(usePreferences.getState().theme).toBe('classic');
  expect(updatePreferences).not.toHaveBeenCalled();
});

test('после выхода профиль больше не меняется', () => {
  setUser(anna);
  setProfile(profile);
  setUser(null);
  expect(stopProfile).toHaveBeenCalledOnce();
  act(() => usePreferences.getState().setTheme('wine'));
  expect(updatePreferences).not.toHaveBeenCalled();
});

test('данные старого приложения переносятся: видны ход, результат и отчёт', async () => {
  const legacy = { settings: {}, groups: [], spaces: [], lastSpaceId: null };
  vi.mocked(readLegacyProfile).mockResolvedValue(legacy);
  let finish: (problems: object[]) => void = () => {};
  migrate.mockImplementation((_store, _legacy, { onProgress }) => {
    onProgress(2, 5);
    return new Promise((resolve) => (finish = resolve));
  });
  setUser(anna);
  setProfile(null);

  expect(await screen.findByText('Заметок готово: 2 из 5')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Переносим ваши данные' })).toHaveAttribute('value', '2');
  expect(createProfile).not.toHaveBeenCalled();

  setProfile(profile);
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  await act(async () => finish([{ title: 'Список', isLost: false }]));
  const report = await screen.findByRole('dialog', { name: 'Не всё удалось перенести' });
  expect(report).toHaveTextContent('Список');
  await userEvent.click(screen.getByRole('button', { name: 'Понятно' }));
  await waitFor(() => expect(report).not.toBeInTheDocument());
});

test('прерванный перенос не открывает пустое приложение и повторяется по кнопке', async () => {
  vi.mocked(readLegacyProfile).mockRejectedValueOnce(new Error('network'));
  setUser(anna);
  setProfile(null);
  const retry = await screen.findByRole('button', { name: 'Повторить' });
  expect(screen.getByRole('alert')).toHaveTextContent('Перенос прервался');
  expect(useAccount.getState().store).toBeNull();

  await userEvent.click(retry);
  await waitFor(() => expect(createProfile).toHaveBeenCalledOnce());
});

test('после выхода экран переноса исчезает', async () => {
  vi.mocked(readLegacyProfile).mockRejectedValueOnce(new Error('network'));
  setUser(anna);
  setProfile(null);
  await screen.findByRole('button', { name: 'Повторить' });
  setUser(null);
  expect(screen.queryByText('Перенос прервался')).not.toBeInTheDocument();
});
