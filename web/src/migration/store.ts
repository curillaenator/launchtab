import { create } from 'zustand';

export interface MigrationProblem {
  title: string;
  /** false: перенеслось, но не полностью. */
  isLost: boolean;
}

interface MigrationStore {
  status: 'idle' | 'running' | 'failed';
  done: number;
  /** Сколько заметок всего. 0, пока список не прочитан. */
  total: number;
  /** Что перенеслось не полностью. Показывается один раз после переноса. */
  problems: MigrationProblem[];
  retry: () => void;
}

export const useMigration = create<MigrationStore>()(() => ({
  status: 'idle',
  done: 0,
  total: 0,
  problems: [],
  retry: () => {},
}));

export const resetMigration = () => useMigration.setState(useMigration.getInitialState());
