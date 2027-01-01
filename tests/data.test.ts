import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { migrate, type SqlDb } from '../src/data/db';
import { createRepository } from '../src/data/repository';
import { createBackup, parseBackup } from '../src/domain/backup';

function memoryDb(): SqlDb {
  const db = new DatabaseSync(':memory:');
  return {
    execSync: (sql) => db.exec(sql),
    runSync: (sql, params) => db.prepare(sql).run(...params),
    getAllSync: <T>(sql: string, params: (string | number | null)[]) => db.prepare(sql).all(...params) as T[],
    withTransactionSync: (task) => {
      db.exec('BEGIN');
      try {
        task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

let counter = 0;
const newId = () => `id-${++counter}`;

const webBackup = JSON.stringify({
  version: '2.0',
  type: 'all_profiles',
  profiles: [{
    name: 'Finanzas Personales', type: 'Personal', monthlySalary: 850, extraIncome: 0,
    emergencyFundGoal: 500, emergencyFundCurrent: 120,
    expenses: [{ title: 'Pupusas', amount: 6.75, category: 'Alimentación', type: 'Necesidad', date: '2026-12-26', paymentMethod: 'Efectivo' }],
    debts: [{ name: 'Tarjeta', totalBalance: 1200, monthlyPayment: 95, minimumPayment: 40, interestRate: 36, dueDateDay: 15 }],
    categoryBudgets: [{ category: 'Transporte y Movilidad', monthlyLimit: 80 }],
  }],
});

test('crea el primer perfil y guarda, lee y borra un gasto', () => {
  const repo = createRepository(memoryDb(), newId);
  const profile = repo.activeProfile();
  assert.equal(repo.activeProfile().id, profile.id);
  const expense = {
    id: newId(), profileId: profile.id, title: 'Café', amountCents: 150, category: 'Otros Imprevistos',
    type: 'Deseo' as const, date: '2026-12-28', paymentMethod: 'Efectivo' as const, isRecurring: true,
    isLeak: false, installmentNumber: null, totalInstallments: null, notes: '',
  };
  repo.save('expenses', expense);
  repo.save('expenses', { ...expense, amountCents: 200 });
  assert.deepEqual(repo.list('expenses', profile.id), [{ ...expense, amountCents: 200, endMonth: null }]);
  repo.remove('expenses', expense.id);
  assert.equal(repo.list('expenses', profile.id).length, 0);
});

test('importa un respaldo de la web y vuelve a exportarlo', () => {
  const repo = createRepository(memoryDb(), newId);
  repo.importData(parseBackup(webBackup, newId));
  const [profile] = repo.profiles();
  assert.equal(profile!.salaryCents, 85000);
  const data = repo.exportProfile(profile!);
  assert.equal(data.expenses[0]!.amountCents, 675);
  assert.equal(data.expenses[0]!.category, 'Alimentación y Supermercado');
  assert.equal(data.debts[0]!.balanceCents, 120000);
  assert.equal(data.goals[0]!.targetCents, 50000);
  assert.equal(data.budgets[0]!.limitCents, 8000);

  const again = parseBackup(JSON.stringify(createBackup([data])), newId);
  repo.importData(again);
  assert.equal(repo.profiles().length, 2);
  assert.equal(repo.list('expenses', again[0]!.profile.id).length, 1);

  repo.wipeAll();
  assert.equal(repo.profiles().length, 0);
});

test('rechaza archivos que no son respaldos', () => {
  assert.throws(() => parseBackup('hola', newId), /no es un respaldo/);
  assert.throws(() => parseBackup('{"a":1}', newId), /no tiene perfiles/);
});

test('rechaza una copia dañada sin importar nada', () => {
  const [good] = parseBackup(webBackup, newId);
  const file = (entry: object) => JSON.stringify({ app: 'Zentavo', version: '3.0', data: [entry] });
  const expense = good!.expenses[0]!;
  const damaged = [
    { ...good!, expenses: [{ ...expense, amountCents: 'mil' }] },
    { ...good!, expenses: [{ ...expense, date: 'ayer' }] },
    { ...good!, expenses: 'ninguno' },
    { ...good!, debts: [null] },
    { ...good!, goals: [{ ...good!.goals[0]!, reminderTime: '25:00' }] },
    { ...good!, profile: { ...good!.profile, plan: undefined } },
  ];
  for (const entry of damaged) assert.throws(() => parseBackup(file(entry), newId), /dañada/);
  // Una copia de una versión anterior no trae los campos nuevos, y sigue siendo válida.
  const { endMonth, ...old } = expense;
  assert.equal(parseBackup(file({ ...good!, expenses: [old] }), newId).length, 1);
});

test('actualiza una base anterior, guarda los campos nuevos y borra un perfil', () => {
  const db = memoryDb();
  const repo = createRepository(db, newId);
  const first = repo.activeProfile();
  const second = repo.createProfile('Negocio');
  repo.save('debts', {
    id: newId(), profileId: second.id, name: 'Préstamo', creditor: '', balanceCents: 1000, monthlyPaymentCents: 100,
    minimumPaymentCents: 0, annualRate: 0, dueDay: null, category: 'Préstamo Personal', paidMonth: '2026-12', notes: '',
    paidCents: 100,
  });
  assert.equal(repo.list('debts', second.id)[0]!.paidCents, 100);
  repo.deleteProfile(second.id);
  assert.deepEqual(repo.profiles().map((p) => p.id), [first.id]);
  assert.equal(repo.list('debts', second.id).length, 0);
  repo.deleteProfile(first.id); // el último no se borra
  assert.equal(repo.profiles().length, 1);
  createRepository(db, newId); // volver a abrir no repite las migraciones
});

test('una base con metas sin aviso se actualiza sin perderlas, y el aviso viaja en la copia', () => {
  const db = memoryDb();
  migrate(db);
  // Se deja la base como en la versión 3, antes de que las metas tuvieran aviso.
  db.execSync('ALTER TABLE goals DROP COLUMN reminder_time; ALTER TABLE profiles DROP COLUMN pay_days; DROP TABLE deposits; PRAGMA user_version = 3');
  db.runSync("INSERT INTO goals VALUES ('g', 'p', 'Viaje', 50000, 1000, '2026-12-01', NULL)", []);
  const repo = createRepository(db, newId);
  const goal = { id: 'g', profileId: 'p', name: 'Viaje', targetCents: 50000, currentCents: 1000 };
  assert.deepEqual(repo.list('goals', 'p'), [{ ...goal, reminderTime: null }]);

  const profile = repo.activeProfile();
  repo.save('goals', { ...goal, profileId: profile.id, reminderTime: '20:00' });
  const [copy] = parseBackup(JSON.stringify(createBackup([repo.exportProfile(profile)])), newId);
  assert.equal(copy!.goals[0]!.reminderTime, '20:00');
});
