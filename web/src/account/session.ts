import { signInWithGoogle, signOutAndClear, watchUser } from '@launchtab/firebase';
import { firebaseClient } from '@/firebase';
import { forgetLastOpened } from '@/data/lastOpened';
import { closeSubscriptions } from '@/data/subscriptions';
import { startVault } from '@/vault/session';
import { hideAccountError, showAccountError, useAccount } from './store';
import { syncProfile } from './syncProfile';

// Этот модуль тянет за собой Firebase. Компоненты вызывают его через actions.ts

/** Следит за входом и держит профиль связанным с браузером. Возвращает функцию отписки. */
export function startAccount(): () => void {
  let stopUserData = () => {};

  const stopUser = watchUser(firebaseClient.auth, (user) => {
    stopUserData();
    stopUserData = () => {};
    useAccount.setState({ user, store: null, lastSpaceId: null });
    if (!user) {
      forgetLastOpened();
      return;
    }

    const store = { db: firebaseClient.db, uid: user.uid };
    const stopProfile = syncProfile(store, {
      onReady: (lastSpaceId) => {
        if (!useAccount.getState().store) useAccount.setState({ store, lastSpaceId });
      },
      onError: () => showAccountError('sync'),
    });
    const stopVault = startVault(store);
    stopUserData = () => {
      stopProfile();
      stopVault();
      closeSubscriptions();
    };
  });

  return () => {
    stopUser();
    stopUserData();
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
