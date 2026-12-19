import { QueryClient } from '@tanstack/react-query';

/**
 * Данные приходят из подписок Firestore, поэтому сами не устаревают и живут до выхода.
 * Без сети отвечает кэш Firestore: запрос не нужно откладывать.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: Infinity, gcTime: Infinity, retry: false, networkMode: 'always' },
  },
});
