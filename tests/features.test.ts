import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import type { SqlDb } from '../src/data/db';
import { createRepository } from '../src/data/repository';
import { createBackup, parseBackup } from '../src/domain/backup';
import { allCategories, CATEGORIES, categoryNameProblem } from '../src/domain/categories';
import { monthSummary, planAllocation } from '../src/domain/finance';
import { dailyReminders, timeLabel } from '../src/domain/reminders';
import { categoryTotals, monthlyTotals } from '../src/domain/summary';
import type { Expense, Income } from '../src/domain/types';
import { widgetData } from '../src/domain/widget';

function memoryDb(): SqlDb {
  const db = new DatabaseSync(':memory:');
  return {
    execSync: (sql) => db.exec(sql),
    runSync: (sql, params) => db.prepare(sql).run(...params),
    getAllSync: <T>(sql: string, params: (string | number | null)[]) => db.prepare(sql).all(...params) as T[],
    withTransactionSync: (task) => {
      db.exec('BEGIN');
      task();
      db.exec('COMMIT');
    },
  };
}

let counter = 0;
const newId = () => `f-${++counter}`;
const expense = (profileId: string, date: string, amountCents: number, category: string, extra: Partial<Expense> = {}): Expense => ({
  id: newId(), profileId, title: `${category} ${date}`, amountCents, category, type: 'Deseo', date,
  paymentMethod: 'Efectivo', isRecurring: false, isLeak: false, installmentNumber: null, totalInstallments: null,
  notes: '', endMonth: null, ...extra,
});

function setup() {
  const repo = createRepository(memoryDb(), newId);
  const profile = { ...repo.activeProfile(), salaryCents: 100_000 };
  repo.saveProfile(profile);
  return { repo, profile };
}

test('un ingreso suelto suma al mes en que se recibió', () => {
  const { profile } = setup();
  const incomes: Income[] = [
    { id: 'a', profileId: profile.id, title: 'De mi tía', amountCents: 5000, source: 'Remesa', date: '2026-12-05' },
    { id: 'b', profileId: profile.id, title: 'Venta', amountCents: 9000, source: 'Venta', date: '2026-11-05' },
  ];
  const now = new Date(2026, 11, 22, 10);
  assert.equal(monthSummary(profile, [], [], now, incomes).income, 105_000);
  assert.equal(planAllocation(profile, [], [], profile.plan, now, incomes).income, 105_000);
});

test('renombrar una categoría propia arrastra sus gastos y topes; borrarla quita el tope', () => {
  const { repo, profile } = setup();
  const category = { id: newId(), profileId: profile.id, name: 'Mascotas', type: 'Necesidad' as const, color: '#FF8FA3' };
  repo.saveCategory(category);
  repo.save('expenses', expense(profile.id, '2026-12-01', 1000, 'Mascotas'));
  repo.save('budgets', { id: newId(), profileId: profile.id, category: 'Mascotas', limitCents: 3000 });
  repo.saveCategory({ ...category, name: 'Perro' });
  assert.equal(repo.list('expenses', profile.id)[0]!.category, 'Perro');
  assert.equal(repo.list('budgets', profile.id)[0]!.category, 'Perro');
  repo.removeCategory({ ...category, name: 'Perro' });
  assert.equal(repo.list('categories', profile.id).length, 0);
  assert.equal(repo.list('budgets', profile.id).length, 0);
  assert.equal(repo.list('expenses', profile.id)[0]!.category, 'Perro');
});

test('no deja repetir el nombre de una categoría', () => {
  const custom = [{ id: 'x', profileId: 'p', name: 'Iglesia', type: 'Deseo' as const, color: '#000000' }];
  assert.ok(categoryNameProblem('  ', custom));
  assert.ok(categoryNameProblem('iglesia', custom));
  assert.ok(categoryNameProblem('Transporte', custom));
  assert.equal(categoryNameProblem('Iglesia', custom, 'x'), null);
  assert.equal(allCategories(custom).length, CATEGORIES.length + 1);
});

test('la copia de seguridad lleva categorías e ingresos, y acepta copias anteriores', () => {
  const { repo, profile } = setup();
  repo.saveCategory({ id: newId(), profileId: profile.id, name: 'Iglesia', type: 'Deseo', color: '#FF8FA3' });
  repo.save('incomes', { id: newId(), profileId: profile.id, title: 'Remesa', amountCents: 5000, source: 'Remesa', date: '2026-12-05' });
  const copy = JSON.stringify(createBackup([repo.exportProfile(profile)]));
  const [restored] = parseBackup(copy, newId);
  assert.equal(restored!.categories[0]!.name, 'Iglesia');
  assert.equal(restored!.incomes[0]!.amountCents, 5000);

  const old = JSON.parse(copy);
  delete old.data[0].categories;
  delete old.data[0].incomes;
  assert.deepEqual(parseBackup(JSON.stringify(old), newId)[0]!.incomes, []);
});

test('el resumen junta por mes y por categoría, sin las cuotas de deudas', () => {
  const list = [
    expense('p', '2026-11-03', 2000, 'Transporte y Movilidad'),
    expense('p', '2026-12-03', 500, 'Transporte y Movilidad'),
    expense('p', '2026-12-04', 3000, 'Iglesia'),
    expense('p', '2026-12-05', 9000, 'Cuotas de Deudas y Tarjetas', { type: 'Deuda' }),
  ];
  assert.deepEqual(monthlyTotals(list, '2026-12', 2), [{ month: '2026-11', total: 2000 }, { month: '2026-12', total: 3500 }]);
  assert.deepEqual(categoryTotals(list, '2026-12'), [{ name: 'Iglesia', total: 3000 }, { name: 'Transporte', total: 500 }]);
  assert.deepEqual(categoryTotals(list, '2026-12', 1), [{ name: 'Las demás', total: 3500 }]);
});

test('el recordatorio diario salta el día en que ya se anotó algo', () => {
  const now = new Date(2026, 11, 30, 10);
  const base = { hour: 20, minute: 0, onlyIfEmpty: true, lastEntry: '2026-12-30' };
  const dates = dailyReminders(base, now, 3);
  assert.deepEqual(dates.map((d) => d.getDate()), [31, 1]);
  assert.equal(dailyReminders({ ...base, onlyIfEmpty: false }, now, 3).length, 3);
  assert.equal(dailyReminders({ ...base, lastEntry: null }, new Date(2026, 11, 30, 21), 3).length, 2);
  assert.equal(timeLabel(20, 0), '8:00 p. m.');
  assert.equal(timeLabel(0, 30), '12:30 a. m.');
});

test('el widget oculta el monto cuando la app está bloqueada', () => {
  const { profile } = setup();
  const input = { profile, expenses: [], debts: [], incomes: [], locked: false };
  const now = new Date(2026, 11, 22, 10);
  assert.equal(widgetData(input, now).amount, '$62.50');
  assert.equal(widgetData(input, now).until, 'Hasta el 30 dic');
  assert.equal(widgetData({ ...input, locked: true }, now).amount, '$ • • •');
});
