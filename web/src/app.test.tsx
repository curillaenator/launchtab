import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { syncPreferences } from '@/preferences/applyPreferences';
import { PREFERENCES_KEY, sanitizePreferences, usePreferences } from '@/preferences/store';
import { routes } from '@/routes';

vi.mock('@/firebase', () => ({ firebaseClient: {} }));

let stopSync: () => void;

beforeEach(() => {
  localStorage.clear();
  usePreferences.setState({ theme: 'classic', mode: 'system', language: 'ru', background: null });
  stopSync = syncPreferences();
});

afterEach(() => stopSync());

function renderApp(path = '/') {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
  return userEvent.setup();
}

const savedPreferences = () => JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? '{}').state;

test('вкладки переключают страницы', async () => {
  const user = renderApp();
  expect(screen.getByRole('link', { name: 'Tabs' })).toHaveAttribute('aria-current', 'page');

  await user.click(screen.getByRole('link', { name: 'Notes' }));

  expect(screen.getByRole('link', { name: 'Notes' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Tabs' })).not.toHaveAttribute('aria-current');
});

test('неизвестный адрес показывает ссылку на главную', () => {
  renderApp('/missing');
  expect(screen.getByRole('link', { name: 'На главную' })).toHaveAttribute('href', '/');
});

test('SVG наследует цвет текста', () => {
  renderApp();
  expect(screen.getByRole('link', { name: 'Notes' }).querySelector('[stroke="currentColor"]')).toBeInTheDocument();
});

test('тема и режим применяются и сохраняются', async () => {
  const user = renderApp();
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  await user.click(await screen.findByRole('button', { name: 'Мята' }));
  await user.click(screen.getByRole('button', { name: 'Тёмный' }));

  expect(document.documentElement).toHaveAttribute('data-theme', 'mint');
  expect(document.documentElement).toHaveClass('dark');
  expect(savedPreferences()).toEqual({ theme: 'mint', mode: 'dark', language: 'ru', background: null });
});

test('повторное нажатие не снимает выбор', async () => {
  const user = renderApp();
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  const classic = await screen.findByRole('button', { name: 'Классика' });
  await user.click(classic);

  expect(classic).toHaveAttribute('aria-pressed', 'true');
  expect(usePreferences.getState().theme).toBe('classic');
});

test('язык меняет надписи и атрибут lang', async () => {
  const user = renderApp();
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  await user.click(await screen.findByRole('button', { name: 'English' }));

  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  expect(document.documentElement).toHaveAttribute('lang', 'en');
  expect(savedPreferences().language).toBe('en');
});

test('анимированный фон включается, следует за мышью и выключается', async () => {
  const user = renderApp();
  expect(screen.queryByTestId('background')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Настройки' }));
  await user.click(await screen.findByRole('button', { name: 'Пляж' }));

  const background = screen.getByTestId('background');
  expect(background).toHaveAttribute('aria-hidden', 'true');
  expect(document.documentElement).toHaveAttribute('data-background', 'beach');
  expect(savedPreferences().background).toBe('beach');

  const shift = () => Number(background.style.getPropertyValue('--x'));
  fireEvent.pointerMove(window, { pointerType: 'touch', clientX: window.innerWidth });
  fireEvent.pointerMove(window, { pointerType: 'mouse', clientX: 0 });
  await waitFor(() => expect(shift()).toBe(-1), { timeout: 3000 });

  await user.click(screen.getByRole('button', { name: 'Нет' }));
  expect(screen.queryByTestId('background')).not.toBeInTheDocument();
  expect(document.documentElement).not.toHaveAttribute('data-background');
});

test('облака днём и в тёмной теме загружают разные картинки', async () => {
  usePreferences.setState({ mode: 'light', background: 'clouds' });
  renderApp();

  const sources = () => [...screen.getByTestId('background').querySelectorAll('img')].map(({ src }) => src);
  await waitFor(() => expect(sources()).toHaveLength(4), { timeout: 3000 });
  expect(sources().every((src) => src.includes('day'))).toBe(true);

  act(() => usePreferences.getState().setMode('dark'));
  expect(sources()).toHaveLength(4);
  expect(sources().every((src) => src.includes('night'))).toBe(true);
});

test('испорченные сохранённые настройки заменяются исправными', () => {
  const fallback = { theme: 'classic', mode: 'system', language: 'en', background: null } as const;

  expect(sanitizePreferences({ theme: 'unknown', mode: 'dark', language: 5 }, fallback)).toEqual({
    theme: 'classic',
    mode: 'dark',
    language: 'en',
    background: null,
  });
  expect(sanitizePreferences({ background: 'beach' }, fallback).background).toBe('beach');
  expect(sanitizePreferences({ background: null }, { ...fallback, background: 'beach' }).background).toBeNull();
  expect(sanitizePreferences({ background: 'space' }, fallback).background).toBeNull();
  expect(sanitizePreferences(null, fallback)).toEqual(fallback);
});
