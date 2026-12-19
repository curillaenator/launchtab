import { useAccount } from '@/account/store';
import { queryClient } from './queryClient';

/** Последние данные подписки для действий вне компонентов. */
export const readList = <T>(name: string) =>
  queryClient.getQueryData<T[]>([useAccount.getState().store?.uid, name]) ?? [];
