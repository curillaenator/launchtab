interface Entity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Поля, которые приложение задаёт само. Остальные проставляют функции пакета. */
export type Values<T extends Entity> = Omit<T, keyof Entity>;

export interface LinkGroup extends Entity {
  name: string;
  order: string;
}

export interface Link extends Entity {
  groupId: string;
  title: string;
  url: string;
  iconUrl: string | null;
  order: string;
}

export interface Space extends Entity {
  name: string;
  order: string;
}

export interface Note extends Entity {
  spaceId: string;
  /** Заметка, в которую вложена эта. null на верхнем уровне спейса. */
  parentId: string | null;
  title: string;
  order: string;
  isLocked: boolean;
  publishedAt: Date | null;
}

/** Узел документа TipTap. Описан здесь, чтобы пакет не зависел от редактора. */
export interface ContentNode {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: ContentNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
}

export interface NoteBody extends Entity {
  content: ContentNode;
  schemaVersion: number;
  /** Растёт с каждой записью. null, пока последняя запись не дошла до сервера. */
  version: string | null;
}

export const IMAGE_MIME_TYPES = ['image/webp', 'image/jpeg', 'image/png', 'image/gif'] as const;
export type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

export interface NoteImage extends Entity {
  noteId: string;
  mimeType: ImageMimeType;
  data: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}

export interface Preferences extends Entity {
  theme: string;
  mode: string;
  language: string;
  background: string | null;
  lastSpaceId: string | null;
}

/** Ключ данных, зашифрованный ключом из пароля или кода восстановления. */
export interface WrappedKey {
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  salt: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  key: Uint8Array<ArrayBuffer>;
}

export interface Vault extends Entity {
  version: 1;
  /** Меняется вместе с ключом данных. Правила запрещают его менять: иначе секреты не расшифровать. */
  keyId: string;
  password: WrappedKey;
  recovery: WrappedKey;
}

export interface PublishedNote extends Entity {
  ownerId: string;
  title: string;
  content: ContentNode;
  schemaVersion: number;
}
