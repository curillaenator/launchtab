import { createFirebaseClient } from '@launchtab/firebase';

// Только прямые обращения: при деструктуризации с ...rest сборка теряет поля, не названные явно
const isEmulator = import.meta.env.DEV || import.meta.env.VITE_FIREBASE_EMULATOR === 'true';

if (!isEmulator && !import.meta.env.VITE_FIREBASE_PROJECT_ID)
  throw new Error('Не заданы VITE_FIREBASE_*, см. web/.env.example');

export const firebaseClient = createFirebaseClient(
  isEmulator
    ? undefined
    : {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
      },
);
