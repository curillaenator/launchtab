import { toast } from '@launchtab/ui/components/sonner';
import type * as Firebase from '@launchtab/firebase';
import { useAccount } from '@/account/store';
import { DICTIONARIES } from '@/i18n/dictionary';
import { usePreferences } from '@/preferences/store';

type Operation = (api: typeof Firebase, store: Firebase.UserStore) => Promise<unknown> | void;

/** Словарь вне компонентов. */
export const currentDictionary = () => DICTIONARIES[usePreferences.getState().language];

/**
 * Запись в базу. Подписки показывают её сразу, а обещание выполнится после ответа сервера,
 * поэтому ждать его не нужно. Если сервер отклонит правку, Firestore вернёт прежнее значение.
 * Возвращает true, если сервер принял запись.
 */
export async function write(operation: Operation): Promise<boolean> {
  const { store } = useAccount.getState();
  if (!store) return false;
  try {
    await operation(await import('@launchtab/firebase'), store);
    return true;
  } catch {
    toast.error(currentDictionary().writeError);
    return false;
  }
}
