// Única puerta a los datos: las pantallas nunca escriben SQL.
import type { ProfileData } from '../domain/backup';
import { DEFAULT_PLAN } from '../domain/categories';
import type { Budget, ChatMessage, CustomCategory, Debt, Deposit, Expense, Goal, Income, Profile } from '../domain/types';
import { migrate, type SqlDb, type SqlValue } from './db';

type Row = Record<string, any>;

// columna -> propiedad del objeto
const TABLES = {
  expenses: {
    id: 'id', profile_id: 'profileId', title: 'title', amount_cents: 'amountCents', category: 'category',
    type: 'type', date: 'date', payment_method: 'paymentMethod', is_recurring: 'isRecurring',
    is_leak: 'isLeak', installment_number: 'installmentNumber', total_installments: 'totalInstallments',
    notes: 'notes', end_month: 'endMonth',
  },
  debts: {
    id: 'id', profile_id: 'profileId', name: 'name', creditor: 'creditor', balance_cents: 'balanceCents',
    monthly_payment_cents: 'monthlyPaymentCents', minimum_payment_cents: 'minimumPaymentCents',
    annual_rate: 'annualRate', due_day: 'dueDay', category: 'category', paid_month: 'paidMonth', notes: 'notes',
    paid_cents: 'paidCents',
  },
  goals: {
    id: 'id', profile_id: 'profileId', name: 'name', target_cents: 'targetCents', current_cents: 'currentCents',
    reminder_time: 'reminderTime',
  },
  deposits: { id: 'id', profile_id: 'profileId', goal_id: 'goalId', amount_cents: 'amountCents', date: 'date' },
  budgets: { id: 'id', profile_id: 'profileId', category: 'category', limit_cents: 'limitCents' },
  messages: { id: 'id', profile_id: 'profileId', role: 'role', content: 'content', created_at: 'createdAt' },
  categories: { id: 'id', profile_id: 'profileId', name: 'name', type: 'type', color: 'color' },
  incomes: { id: 'id', profile_id: 'profileId', title: 'title', amount_cents: 'amountCents', source: 'source', date: 'date' },
} as const;

export interface Entities {
  expenses: Expense;
  debts: Debt;
  goals: Goal;
  deposits: Deposit;
  budgets: Budget;
  messages: ChatMessage;
  categories: CustomCategory;
  incomes: Income;
}
export type Table = keyof Entities;

const toSql = (value: unknown): SqlValue =>
  typeof value === 'boolean' ? Number(value) : ((value ?? null) as SqlValue);

const ORDER: Partial<Record<Table, string>> = {
  expenses: 'date DESC, updated_at DESC', deposits: 'date DESC, updated_at DESC', incomes: 'date DESC, updated_at DESC', messages: 'created_at',
};

export function createRepository(db: SqlDb, newId: () => string) {
  migrate(db);
  const now = () => new Date().toISOString();

  function upsert(table: string, values: Record<string, SqlValue>) {
    const columns = Object.keys(values);
    const marks = columns.map(() => '?').join(', ');
    const updates = columns.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ');
    db.runSync(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${marks}) ON CONFLICT(id) DO UPDATE SET ${updates}`,
      Object.values(values),
    );
  }

  function save<T extends Table>(table: T, item: Entities[T]) {
    const values: Record<string, SqlValue> = {};
    for (const [column, prop] of Object.entries(TABLES[table])) values[column] = toSql((item as Row)[prop]);
    values.updated_at = now();
    values.deleted_at = null;
    upsert(table, values);
  }

  function list<T extends Table>(table: T, profileId: string): Entities[T][] {
    const order = ORDER[table] ?? 'rowid';
    const rows = db.getAllSync<Row>(
      `SELECT * FROM ${table} WHERE profile_id = ? AND deleted_at IS NULL ORDER BY ${order}`,
      [profileId],
    );
    return rows.map((row) => {
      const item: Row = {};
      for (const [column, prop] of Object.entries(TABLES[table])) item[prop] = row[column];
      if (table === 'expenses') {
        item.isRecurring = Boolean(item.isRecurring);
        item.isLeak = Boolean(item.isLeak);
      }
      return item as unknown as Entities[T];
    });
  }

  /** Borrado suave: la fila queda marcada para poder sincronizar el borrado más adelante. */
  function remove(table: Table, id: string) {
    db.runSync(`UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE id = ?`, [now(), now(), id]);
  }

  function saveProfile(p: Profile) {
    upsert('profiles', {
      id: p.id, name: p.name, kind: p.kind, salary_cents: p.salaryCents, extra_cents: p.extraIncomeCents,
      pay_frequency: p.payFrequency, pay_days: p.payDays?.join(',') ?? null, currency: p.currency, currency_symbol: p.currencySymbol,
      plan_json: JSON.stringify(p.plan), updated_at: now(), deleted_at: null,
    });
  }

  function profiles(): Profile[] {
    return db.getAllSync<Row>('SELECT * FROM profiles WHERE deleted_at IS NULL ORDER BY rowid', []).map((r) => ({
      id: r.id, name: r.name, kind: r.kind, salaryCents: r.salary_cents, extraIncomeCents: r.extra_cents,
      payFrequency: r.pay_frequency, payDays: r.pay_days ? String(r.pay_days).split(',').map(Number) : null, currency: r.currency, currencySymbol: r.currency_symbol,
      plan: JSON.parse(r.plan_json),
    }));
  }

  function setting(key: string): string | null {
    return db.getAllSync<Row>('SELECT value FROM settings WHERE key = ?', [key])[0]?.value ?? null;
  }

  function setSetting(key: string, value: string) {
    db.runSync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, value],
    );
  }

  function createProfile(name: string, kind: Profile['kind'] = 'Personal'): Profile {
    const profile: Profile = {
      id: newId(), name, kind, salaryCents: 0, extraIncomeCents: 0, payFrequency: 'Quincenal', payDays: null,
      currency: 'USD', currencySymbol: '$', plan: DEFAULT_PLAN,
    };
    saveProfile(profile);
    return profile;
  }

  /** Perfil en uso; crea el primero si la app está recién instalada. */
  function activeProfile(): Profile {
    const all = profiles();
    const current = all.find((p) => p.id === setting('active_profile')) ?? all[0] ?? createProfile('Personal');
    setSetting('active_profile', current.id);
    return current;
  }

  function exportProfile(profile: Profile): ProfileData {
    return {
      profile,
      expenses: list('expenses', profile.id),
      debts: list('debts', profile.id),
      goals: list('goals', profile.id),
      deposits: list('deposits', profile.id),
      budgets: list('budgets', profile.id),
      messages: list('messages', profile.id),
      categories: list('categories', profile.id),
      incomes: list('incomes', profile.id),
    };
  }

  function importData(data: ProfileData[]) {
    db.withTransactionSync(() => {
      for (const entry of data) {
        saveProfile(entry.profile);
        for (const table of Object.keys(TABLES) as Table[]) {
          for (const item of entry[table]) save(table, item);
        }
      }
    });
  }

  /** Guarda una categoría propia. Si cambió de nombre, sus gastos y topes pasan al nombre nuevo. */
  function saveCategory(category: CustomCategory) {
    db.withTransactionSync(() => {
      const before = list('categories', category.profileId).find((c) => c.id === category.id);
      if (before && before.name !== category.name) {
        for (const table of ['expenses', 'budgets']) {
          db.runSync(`UPDATE ${table} SET category = ?, updated_at = ? WHERE profile_id = ? AND category = ?`,
            [category.name, now(), category.profileId, before.name]);
        }
      }
      save('categories', category);
    });
  }

  /** Borra una categoría propia y su tope. Los gastos ya anotados conservan el nombre. */
  function removeCategory(category: CustomCategory) {
    db.withTransactionSync(() => {
      db.runSync('UPDATE budgets SET deleted_at = ?, updated_at = ? WHERE profile_id = ? AND category = ?',
        [now(), now(), category.profileId, category.name]);
      remove('categories', category.id);
    });
  }

  /** Aparta dinero para una meta: suma a lo que lleva y lo deja en el historial. */
  function addDeposit(goal: Goal, amountCents: number, date: string) {
    db.withTransactionSync(() => {
      save('deposits', { id: newId(), profileId: goal.profileId, goalId: goal.id, amountCents, date });
      save('goals', { ...goal, currentCents: goal.currentCents + amountCents });
    });
  }

  /** Quita un abono anotado por error y lo descuenta de la meta. */
  function removeDeposit(deposit: Deposit) {
    db.withTransactionSync(() => {
      const goal = list('goals', deposit.profileId).find((g) => g.id === deposit.goalId);
      if (goal) save('goals', { ...goal, currentCents: Math.max(0, goal.currentCents - deposit.amountCents) });
      remove('deposits', deposit.id);
    });
  }

  /** Borra una meta con su historial de abonos. */
  function removeGoal(goal: Goal) {
    db.withTransactionSync(() => {
      db.runSync('UPDATE deposits SET deleted_at = ?, updated_at = ? WHERE goal_id = ?', [now(), now(), goal.id]);
      remove('goals', goal.id);
    });
  }

  function clearProfile(profileId: string) {
    db.withTransactionSync(() => {
      for (const table of Object.keys(TABLES)) {
        db.runSync(`DELETE FROM ${table} WHERE profile_id = ?`, [profileId]);
      }
    });
  }

  /** Borra un perfil con todo lo suyo. Siempre debe quedar al menos uno. */
  function deleteProfile(profileId: string) {
    if (profiles().length < 2) return;
    clearProfile(profileId);
    db.runSync('UPDATE profiles SET deleted_at = ?, updated_at = ? WHERE id = ?', [now(), now(), profileId]);
  }

  function wipeAll() {
    db.withTransactionSync(() => {
      for (const table of [...Object.keys(TABLES), 'profiles', 'settings']) db.runSync(`DELETE FROM ${table}`, []);
    });
  }

  return {
    save, list, remove, addDeposit, removeDeposit, removeGoal, saveCategory, removeCategory, saveProfile, profiles, createProfile, activeProfile,
    setting, setSetting, exportProfile, importData, clearProfile, deleteProfile, wipeAll, newId,
  };
}

export type Repository = ReturnType<typeof createRepository>;
