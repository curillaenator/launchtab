import { createFirebaseClient } from '@launchtab/firebase';

const { DEV, VITE_FIREBASE_EMULATOR, ...env } = import.meta.env;
const isEmulator = DEV || VITE_FIREBASE_EMULATOR === 'true';

if (!isEmulator && !env.VITE_FIREBASE_PROJECT_ID) throw new Error('Не заданы VITE_FIREBASE_*, см. web/.env.example');

export const firebaseClient = createFirebaseClient(
  isEmulator
    ? undefined
    : {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        appId: env.VITE_FIREBASE_APP_ID,
      },
);
