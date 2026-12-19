import { render, screen } from '@testing-library/react';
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
  usePreferences.setState({ theme: 'classic', mode: 'system', language: 'ru' });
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

  expect(screen.getByRole('heading', { name: 'Notes' })).toBeInTheDocument();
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
  expect(savedPreferences()).toEqual({ theme: 'mint', mode: 'dark', language: 'ru' });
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

test('испорченные сохранённые настройки заменяются исправными', () => {
  const fallback = { theme: 'classic', mode: 'system', language: 'en' } as const;

  expect(sanitizePreferences({ theme: 'unknown', mode: 'dark', language: 5 }, fallback)).toEqual({
    theme: 'classic',
    mode: 'dark',
    language: 'en',
  });
  expect(sanitizePreferences(null, fallback)).toEqual(fallback);
});
