import { createContext } from 'react';

/** Всё, что попадает в документ вместо исходного текста. */
export interface SecretContent {
  iv: string;
  ciphertext: string;
}

/** Открытое хранилище. Каждое открытие создаёт новый объект. */
export interface SecretSession {
  encrypt: (text: string) => Promise<SecretContent>;
  /** Отклоняется, если шифротекст повреждён. */
  decrypt: (content: SecretContent) => Promise<string>;
}

/** Редактор не знает, где лежат ключи: их предоставляет приложение. */
export interface SecretVault {
  /** null, пока хранилище закрыто. Между изменениями возвращает один и тот же объект. */
  getSession: () => SecretSession | null;
  subscribe: (onChange: () => void) => () => void;
  /** Просит пользователя открыть хранилище. null, если он отказался. */
  requestSession: () => Promise<SecretSession | null>;
}

export interface SecretBlockLabels {
  title: string;
  titleHint: string;
  text: string;
  show: string;
  hide: string;
  copy: string;
  copied: string;
  damaged: string;
}

/** Задаётся вокруг EditorContent: узлы редактора рисуются внутри него. */
export const SecretBlockContext = createContext<{ vault: SecretVault; labels: SecretBlockLabels } | null>(null);
