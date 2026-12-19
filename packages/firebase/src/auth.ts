import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type Auth } from 'firebase/auth';
import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from 'firebase/firestore';
import type { FirebaseClient } from './client';

export interface User {
  uid: string;
  name: string | null;
  email: string | null;
  photoUrl: string | null;
}

export function watchUser(auth: Auth, onUser: (user: User | null) => void) {
  return onAuthStateChanged(auth, (user) =>
    onUser(user && { uid: user.uid, name: user.displayName, email: user.email, photoUrl: user.photoURL }),
  );
}

const CANCEL_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

/** false, если пользователь сам закрыл окно входа. */
export async function signInWithGoogle(auth: Auth): Promise<boolean> {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    return true;
  } catch (error) {
    if (CANCEL_CODES.includes((error as { code?: string }).code ?? '')) return false;
    throw error;
  }
}

const SYNC_TIMEOUT = 3000;

/**
 * Выходит и стирает копию данных из браузера. Если записи не успели уйти на сервер
 * или открыта другая вкладка, копия остаётся: потеря правок хуже.
 * После вызова клиент больше не работает, страницу нужно перезагрузить.
 */
export async function signOutAndClear({ auth, db }: FirebaseClient) {
  const isSynced = await Promise.race([
    waitForPendingWrites(db).then(() => true),
    new Promise<boolean>((resolve) => setTimeout(resolve, SYNC_TIMEOUT, false)),
  ]);

  await auth.signOut();
  await terminate(db);
  if (isSynced) await clearIndexedDbPersistence(db).catch(() => undefined);
}
