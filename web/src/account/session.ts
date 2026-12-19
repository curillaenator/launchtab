import { signInWithGoogle, signOutAndClear, watchUser } from '@launchtab/firebase';
import { firebaseClient } from '@/firebase';
import { hideAccountError, showAccountError, useAccount } from './store';
import { syncProfile } from './syncProfile';

// Этот модуль тянет за собой Firebase. Компоненты вызывают его через actions.ts

/** Следит за входом и держит профиль связанным с браузером. Возвращает функцию отписки. */
export function startAccount(): () => void {
  let stopSync: (() => void) | undefined;

  const stopUser = watchUser(firebaseClient.auth, (user) => {
    stopSync?.();
    stopSync = user ? syncProfile({ db: firebaseClient.db, uid: user.uid }, () => showAccountError('sync')) : undefined;
    useAccount.setState({ user });
  });

  return () => {
    stopUser();
    stopSync?.();
  };
}

export async function signIn() {
  hideAccountError();
  try {
    await signInWithGoogle(firebaseClient.auth);
  } catch {
    showAccountError('signIn');
  }
}

export async function signOut() {
  hideAccountError();
  try {
    await signOutAndClear(firebaseClient);
    // Клиент Firestore остановлен, чтобы стереть кэш. Новый создаётся при загрузке страницы
    location.reload();
  } catch {
    showAccountError('signOut');
  }
}
