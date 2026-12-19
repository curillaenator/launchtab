import type { UserStore } from '@launchtab/firebase';
import { act } from '@testing-library/react';
import { vi } from 'vitest';

interface Doc {
  id: string;
  order: string;
  [field: string]: unknown;
}

/**
 * Список документов в памяти с подпиской, как в Firestore: запись сразу видна подписчикам.
 * Порядок тот же, что в базе: order, затем id.
 */
export function fakeCollection() {
  let docs: Doc[] = [];
  let emit: (() => void) | undefined;
  const set = (next: Doc[]) => {
    docs = next.toSorted((a, b) => (a.order === b.order ? (a.id < b.id ? -1 : 1) : a.order < b.order ? -1 : 1));
    emit?.();
  };

  return {
    get docs() {
      return docs;
    },
    set: (next: Doc[]) => act(() => set(next)),
    create: vi.fn(async (_: UserStore, id: string, values: object) =>
      set([...docs, { createdAt: new Date(1), updatedAt: new Date(1), ...values, id } as unknown as Doc]),
    ),
    update: vi.fn(async (_: UserStore, id: string, values: object) =>
      set(docs.map((doc) => (doc.id === id ? { ...doc, ...values } : doc))),
    ),
    remove: (ids: string[]) => set(docs.filter((doc) => !ids.includes(doc.id))),
    watch: vi.fn((_: UserStore, onData: (docs: never[]) => void) => {
      emit = () => onData(docs as never[]);
      emit();
      return () => {
        emit = undefined;
      };
    }),
  };
}
