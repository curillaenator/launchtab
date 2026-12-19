import type { UserStore } from '@launchtab/firebase';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useAccount } from '@/account/store';
import { queryClient } from './queryClient';
import { closeSubscriptions, useSubscription } from './subscriptions';

interface Handlers {
  onData: (data: string[]) => void;
  onError: (error: Error) => void;
}

const anna = { uid: 'anna' } as UserStore;
const stop = vi.fn();
let opened: Handlers[];

const watch = (_: UserStore, onData: Handlers['onData'], onError: Handlers['onError']) => {
  opened.push({ onData, onError });
  return stop;
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const open = () => renderHook(() => useSubscription('links', async () => watch), { wrapper });

beforeEach(() => {
  opened = [];
  stop.mockClear();
  useAccount.setState({ store: anna });
});
afterEach(() => closeSubscriptions());

test('подписка обновляет данные, переживает закрытие страницы и остаётся одной', async () => {
  const page = open();
  await waitFor(() => expect(opened).toHaveLength(1));
  expect(page.result.current.isPending).toBe(true);

  act(() => opened[0]!.onData(['a']));
  await waitFor(() => expect(page.result.current.data).toEqual(['a']));
  page.unmount();
  act(() => opened[0]!.onData(['a', 'b']));

  expect(open().result.current.data).toEqual(['a', 'b']);
  expect(opened).toHaveLength(1);
});

test('до загрузки профиля подписка не открывается', () => {
  useAccount.setState({ store: null });
  expect(open().result.current.isPending).toBe(true);
  expect(opened).toHaveLength(0);
});

test('после ошибки чтения повтор открывает новую подписку', async () => {
  const { result } = open();
  await waitFor(() => expect(opened).toHaveLength(1));
  act(() => opened[0]!.onError(new Error('denied')));
  await waitFor(() => expect(result.current.isError).toBe(true));

  act(() => void result.current.refetch());
  await waitFor(() => expect(opened).toHaveLength(2));
  act(() => opened[1]!.onData(['a']));
  await waitFor(() => expect(result.current).toMatchObject({ data: ['a'], isError: false }));
});

test('оборвавшаяся подписка открывается снова, прежние данные видны', async () => {
  const { result } = open();
  await waitFor(() => expect(opened).toHaveLength(1));
  act(() => opened[0]!.onData(['a']));
  await waitFor(() => expect(result.current.isFetching).toBe(false));

  act(() => opened[0]!.onError(new Error('network')));
  await waitFor(() => expect(opened).toHaveLength(2));
  expect(result.current.data).toEqual(['a']);
});

test('при выходе подписки закрываются, данные забываются', async () => {
  open();
  await waitFor(() => expect(opened).toHaveLength(1));
  act(() => opened[0]!.onData(['a']));
  closeSubscriptions();
  expect(stop).toHaveBeenCalledOnce();
  expect(queryClient.getQueryData(['anna', 'links'])).toBeUndefined();
});
