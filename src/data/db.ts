// Interfaz mínima de SQLite. expo-sqlite la cumple; las pruebas usan node:sqlite.
export type SqlValue = string | number | null;

export interface SqlDb {
  execSync(sql: string): void;
  runSync(sql: string, params: SqlValue[]): unknown;
  getAllSync<T>(sql: string, params: SqlValue[]): T[];
  withTransactionSync(task: () => void): void;
}

// Cada entrada es una versión del esquema. Nunca se edita una publicada: se agrega otra.
const MIGRATIONS: string[] = [
  `
  CREATE TABLE profiles (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
    salary_cents INTEGER NOT NULL, extra_cents INTEGER NOT NULL,
    pay_frequency TEXT NOT NULL, currency TEXT NOT NULL, currency_symbol TEXT NOT NULL,
    plan_json TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE TABLE expenses (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, title TEXT NOT NULL,
    amount_cents INTEGER NOT NULL, category TEXT NOT NULL, type TEXT NOT NULL,
    date TEXT NOT NULL, payment_method TEXT NOT NULL,
    is_recurring INTEGER NOT NULL, is_leak INTEGER NOT NULL,
    installment_number INTEGER, total_installments INTEGER, notes TEXT NOT NULL,
    updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE TABLE debts (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, name TEXT NOT NULL, creditor TEXT NOT NULL,
    balance_cents INTEGER NOT NULL, monthly_payment_cents INTEGER NOT NULL,
    minimum_payment_cents INTEGER NOT NULL, annual_rate REAL NOT NULL, due_day INTEGER,
    category TEXT NOT NULL, paid_month TEXT, notes TEXT NOT NULL,
    updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE TABLE goals (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, name TEXT NOT NULL,
    target_cents INTEGER NOT NULL, current_cents INTEGER NOT NULL,
    updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE TABLE budgets (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, category TEXT NOT NULL,
    limit_cents INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE TABLE messages (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, role TEXT NOT NULL,
    content TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE INDEX expenses_by_profile ON expenses (profile_id, date);
  `,
  `
  ALTER TABLE expenses ADD COLUMN end_month TEXT;
  ALTER TABLE debts ADD COLUMN paid_cents INTEGER;
  `,
  `
  CREATE TABLE categories (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL,
    color TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  CREATE TABLE incomes (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, title TEXT NOT NULL, amount_cents INTEGER NOT NULL,
    source TEXT NOT NULL, date TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  `,
  `
  ALTER TABLE goals ADD COLUMN reminder_time TEXT;
  `,
  `
  ALTER TABLE profiles ADD COLUMN pay_days TEXT;
  CREATE TABLE deposits (
    id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, goal_id TEXT NOT NULL, amount_cents INTEGER NOT NULL,
    date TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
  );
  `,
];

export function migrate(db: SqlDb): void {
  const [row] = db.getAllSync<{ user_version: number }>('PRAGMA user_version', []);
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[version]!);
      db.execSync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
