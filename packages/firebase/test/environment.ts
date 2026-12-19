import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestContext } from '@firebase/rules-unit-testing';
import type { Firestore } from 'firebase/firestore';
import { afterAll, beforeEach } from 'vitest';
import type { UserStore } from '../src';

const rules = readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8');

/** У каждого файла тестов свой проект, чтобы параллельные файлы не очищали данные друг друга. */
export async function setupFirestore(projectId: `demo-${string}`) {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '').split(':');
  if (!host || !port) throw new Error('Тесты запускаются через pnpm test: им нужен эмулятор Firestore');

  const environment = await initializeTestEnvironment({ projectId, firestore: { rules, host, port: Number(port) } });
  beforeEach(() => environment.clearFirestore());
  afterAll(() => environment.cleanup());

  // Пакет отдаёт совместимую обёртку, функции модульного SDK с ней работают
  const firestore = (context: RulesTestContext) => context.firestore() as unknown as Firestore;

  return {
    anonymous: () => firestore(environment.unauthenticatedContext()),
    user: (uid: string): UserStore => ({ db: firestore(environment.authenticatedContext(uid)), uid }),
    /** Запись в обход правил, чтобы подготовить данные. */
    seed: (write: (db: Firestore) => Promise<unknown>) =>
      environment.withSecurityRulesDisabled(async (context) => void (await write(firestore(context)))),
  };
}
