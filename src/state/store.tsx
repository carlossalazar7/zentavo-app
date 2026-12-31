import { randomUUID } from 'expo-crypto';
import { openDatabaseSync } from 'expo-sqlite';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { SqlDb } from '../data/db';
import { createRepository, type Repository } from '../data/repository';
import { seedDemo } from './demo';

let repository: Repository | null = null;

export function getRepository(): Repository {
  if (!repository) {
    const native = openDatabaseSync('zentavo.db');
    const db: SqlDb = {
      execSync: (sql) => native.execSync(sql),
      runSync: (sql, params) => native.runSync(sql, params),
      getAllSync: <T,>(sql: string, params: (string | number | null)[]) => native.getAllSync<T>(sql, params),
      withTransactionSync: (task) => native.withTransactionSync(task),
    };
    repository = createRepository(db, randomUUID);
    if (process.env.EXPO_PUBLIC_DEMO === '1') seedDemo(repository);
  }
  return repository;
}

function snapshot(repo: Repository) {
  const profile = repo.activeProfile();
  return { ...repo.exportProfile(profile), profiles: repo.profiles() };
}

type Store = ReturnType<typeof snapshot> & {
  repo: Repository;
  /** Ejecuta un cambio y vuelve a leer los datos para que las pantallas se actualicen. */
  change: (action: (repo: Repository) => void) => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [data, setData] = useState(() => snapshot(getRepository()));
  const store = useMemo<Store>(() => {
    const repo = getRepository();
    return {
      ...data,
      repo,
      change: (action) => {
        action(repo);
        setData(snapshot(repo));
      },
    };
  }, [data]);
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('Falta StoreProvider');
  return store;
}
