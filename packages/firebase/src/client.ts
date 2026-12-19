import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseClient {
  auth: Auth;
  db: Firestore;
}

const EMULATOR_HOST = '127.0.0.1';

/** Проект demo-* не существует, поэтому запрос мимо эмулятора не попадёт в рабочую базу. */
const EMULATOR_OPTIONS: FirebaseOptions = {
  projectId: 'demo-launchtab',
  apiKey: 'demo',
  // Без него SDK не открывает окно входа
  authDomain: 'demo-launchtab.firebaseapp.com',
};

/** Без настроек подключается к эмулятору. */
export function createFirebaseClient(options?: FirebaseOptions): FirebaseClient {
  const app = initializeApp(options ?? EMULATOR_OPTIONS);
  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });

  if (!options) {
    connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, EMULATOR_HOST, 8080);
  }

  return { auth, db };
}
