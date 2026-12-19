import { useQuery, type QueryFunctionContext } from '@tanstack/react-query';
import type { UserStore } from '@launchtab/firebase';
import { useAccount } from '@/account/store';
import { queryClient } from './queryClient';

type Watch<T> = (store: UserStore, onData: (data: T) => void, onError: (error: Error) => void) => () => void;

const active = new Map<string, () => void>();

/**
 * Запрос, который открывает подписку: первое значение завершает загрузку, каждое следующее обновляет кэш.
 * После ошибки подписка Firestore больше не работает, поэтому повтор запроса открывает новую.
 */
async function subscribe<T>(
  store: UserStore,
  watch: Watch<T>,
  { client, queryKey }: Pick<QueryFunctionContext, 'client' | 'queryKey'>,
): Promise<T> {
  const id = JSON.stringify(queryKey);
  active.get(id)?.();

  await new Promise<void>((resolve, reject) => {
    let isOpen = false;
    const stop = watch(
      store,
      (data) => {
        isOpen = true;
        client.setQueryData(queryKey, data);
        resolve();
      },
      (error) => {
        active.delete(id);
        reject(error);
        // Новая подписка либо продолжит обновлять данные, либо переведёт запрос в состояние ошибки
        if (isOpen) void client.invalidateQueries({ queryKey, exact: true });
      },
    );
    active.set(id, stop);
  });
  return client.getQueryData<T>(queryKey)!;
}

/**
 * Данные пользователя, которые обновляются сами. Подписка остаётся до выхода, даже если страница закрыта.
 * До входа и загрузки профиля запрос ждёт. load загружает Firebase отдельно от страницы.
 */
export function useSubscription<T>(name: string, load: () => Promise<Watch<T>>) {
  const store = useAccount((state) => state.store);

  return useQuery({
    queryKey: [store?.uid, name],
    enabled: store !== null,
    queryFn: async (context) => subscribe(store!, await load(), context),
  });
}

/** При выходе и смене пользователя: чужие данные не должны остаться в памяти. */
export function closeSubscriptions() {
  active.forEach((stop) => stop());
  active.clear();
  queryClient.clear();
}
