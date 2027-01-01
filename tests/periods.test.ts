import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import type { SqlDb } from '../src/data/db';
import { createRepository } from '../src/data/repository';
import { monthAgenda } from '../src/domain/agenda';
import { createBackup, parseBackup } from '../src/domain/backup';
import { DEFAULT_PLAN } from '../src/domain/categories';
import { latestMoves, nearestGoal, quickExpenses, relativeDay, upcomingCharges, weekSpending } from '../src/domain/home';
import { payDatesBetween, paycheck, paySchedule, payPeriod, periodSummary } from '../src/domain/paydays';
import { estimatedFinish } from '../src/domain/savings';
import type { Debt, Deposit, Expense, Goal, Income, Profile } from '../src/domain/types';

const profile: Profile = {
  id: 'p', name: 'Personal', kind: 'Personal', salaryCents: 120_000, extraIncomeCents: 0,
  payFrequency: 'Quincenal', payDays: [15, 30], currency: 'USD', currencySymbol: '$', plan: DEFAULT_PLAN,
};

let counter = 0;
const newId = () => `n-${++counter}`;
const expense = (date: string, amountCents: number, over: Partial<Expense> = {}): Expense => ({
  id: newId(), profileId: 'p', title: 'Café', amountCents, category: 'Gastos Hormiga (Café, Snacks, Kiosco)', type: 'Deseo',
  date, paymentMethod: 'Efectivo', isRecurring: false, isLeak: false, installmentNumber: null, totalInstallments: null,
  notes: '', ...over,
});
const debt = (over: Partial<Debt> = {}): Debt => ({
  id: 'moto', profileId: 'p', name: 'Moto', creditor: '', balanceCents: 100_000, monthlyPaymentCents: 7200,
  minimumPaymentCents: 0, annualRate: 0, dueDay: 15, category: 'Préstamo Personal', paidMonth: null, notes: '', ...over,
});

// 12 de enero de 2027, martes.
const now = new Date(2027, 0, 12, 10);

test('sin días elegidos se asume quincena el 15 y el 30', () => {
  const schedule = paySchedule({ ...profile, payFrequency: 'Mensual', payDays: null });
  assert.deepEqual(schedule, { frequency: 'Quincenal', days: [15, 30] });
  assert.deepEqual(paySchedule({ ...profile, payFrequency: 'Mensual', payDays: [25] }).days, [25]);
});

test('el periodo va del último pago al siguiente', () => {
  const period = payPeriod(profile, now);
  assert.deepEqual([period.start, period.next, period.daysLeft, period.length], ['2026-12-30', '2027-01-15', 3, 16]);
  // El día de pago empieza un periodo nuevo.
  assert.equal(payPeriod(profile, new Date(2027, 0, 15)).start, '2027-01-15');
});

test('el 30 se paga el último día de febrero', () => {
  assert.deepEqual(payDatesBetween(paySchedule(profile), '2027-02-01', '2027-03-01'), ['2027-02-15', '2027-02-28']);
});

test('pago semanal y mensual', () => {
  const weekly = { ...profile, payFrequency: 'Semanal' as const, payDays: [5] };
  assert.equal(payPeriod(weekly, now).next, '2027-01-15');
  assert.equal(payPeriod(weekly, now).start, '2027-01-08');
  assert.equal(paycheck(weekly), 27_692);
  const monthly = { ...profile, payFrequency: 'Mensual' as const, payDays: [1] };
  assert.equal(payPeriod(monthly, now).next, '2027-02-01');
  assert.equal(paycheck(monthly), 120_000);
});

test('hasta la quincena: resta gastos, fijos, cuotas y abonos del periodo', () => {
  const expenses = [
    expense('2027-01-05', 10_000),
    expense('2026-12-20', 99_000), // de la quincena anterior
    expense('2026-11-01', 20_000, { title: 'Alquiler', isRecurring: true }), // cae el 1 de enero
    expense('2026-11-16', 1299, { title: 'Netflix', isRecurring: true }), // el 16 ya es la siguiente
  ];
  const incomes: Income[] = [{ id: 'r', profileId: 'p', title: 'Remesa', amountCents: 5000, source: 'Remesa', date: '2027-01-10' }];
  const deposits: Deposit[] = [{ id: 'd', profileId: 'p', goalId: 'g', amountCents: 2000, date: '2027-01-08' }];
  const debts = [debt({ dueDay: 10 }), debt({ id: 'tarjeta', dueDay: 30, monthlyPaymentCents: 8500 })];
  const s = periodSummary({ profile, expenses, debts, incomes, deposits }, now);
  assert.equal(s.income, 65_000);
  assert.equal(s.spent, 30_000);
  assert.equal(s.committed, 7200 + 8500); // el 10 de enero y el 30 de diciembre
  assert.equal(s.saved, 2000);
  assert.equal(s.available, 65_000 - 30_000 - 15_700 - 2000);
  assert.equal(s.perDay, Math.floor(s.available / 3));
});

test('una cuota sin día de pago se reparte entre las quincenas', () => {
  const s = periodSummary({ profile, expenses: [], debts: [debt({ dueDay: null })], incomes: [] }, now);
  assert.equal(s.committed, 3600);
});

test('anota en un toque solo lo repetido', () => {
  const expenses = [
    expense('2027-01-11', 325), expense('2027-01-08', 325), expense('2027-01-02', 325),
    expense('2027-01-09', 50, { title: 'Bus' }), expense('2027-01-03', 50, { title: 'Bus' }),
    expense('2027-01-04', 900, { title: 'Una vez' }),
  ];
  assert.deepEqual(quickExpenses(expenses, '2027-01-12').map((e) => e.title), ['Café', 'Bus']);
});

test('próximos pagos junta cuotas y gastos fijos por fecha', () => {
  const expenses = [expense('2026-12-16', 1299, { title: 'Netflix', isRecurring: true })];
  const charges = upcomingCharges(expenses, [debt({ dueDay: 30 }), debt({ id: 'x', name: 'Casa', dueDay: 15 })], now);
  assert.deepEqual(charges.map((c) => [c.title, c.date, c.days]), [
    ['Casa', '2027-01-15', 3], ['Netflix', '2027-01-16', 4], ['Moto', '2027-01-30', 18],
  ]);
});

test('la semana se compara con los mismos días de la anterior', () => {
  const week = weekSpending([
    expense('2027-01-11', 2400), expense('2027-01-12', 1400),
    expense('2027-01-04', 5000), expense('2027-01-09', 7000), // el sábado pasado no cuenta todavía
  ], '2027-01-12');
  assert.deepEqual(week.days, [2400, 1400, 0, 0, 0, 0, 0]);
  assert.equal(week.total, 3800);
  assert.equal(week.lastWeek, 5000);
});

test('lo último anotado y la meta más cercana', () => {
  const incomes: Income[] = [{ id: 'r', profileId: 'p', title: 'Remesa', amountCents: 5000, source: 'Remesa', date: '2027-01-10' }];
  const moves = latestMoves([expense('2027-01-12', 1400), expense('2027-01-20', 100)], incomes, '2027-01-12');
  assert.deepEqual(moves.map((m) => m.amountCents), [1400, 5000]);
  assert.equal(relativeDay('2027-01-10', '2027-01-12'), 'domingo 10');
  const goal = (id: string, currentCents: number): Goal => ({ id, profileId: 'p', name: id, targetCents: 1000, currentCents });
  assert.equal(nearestGoal([goal('a', 100), goal('b', 700), goal('c', 1000)])!.id, 'b');
});

test('estima cuándo se cumple una meta según lo abonado', () => {
  const goal: Goal = { id: 'g', profileId: 'p', name: 'Playa', targetCents: 30_000, currentCents: 21_000 };
  const deposit = (date: string, amountCents: number): Deposit => ({ id: newId(), profileId: 'p', goalId: 'g', amountCents, date });
  assert.equal(estimatedFinish(goal, [], '2027-01-12'), null);
  assert.equal(estimatedFinish(goal, [deposit('2027-01-08', 4500)], '2027-01-12'), null);
  assert.equal(estimatedFinish(goal, [deposit('2027-01-08', 2500), deposit('2027-01-01', 2000)], '2027-01-12'), 'marzo');
});

test('la agenda marca cobros y pagos del mes', () => {
  const expenses = [expense('2027-01-05', 500), expense('2026-12-16', 1299, { title: 'Netflix', isRecurring: true })];
  const agenda = monthAgenda({ profile, expenses, debts: [debt()], incomes: [], deposits: [] }, '2027-01', now);
  assert.deepEqual(agenda.items.filter((i) => i.kind === 'cobro').map((i) => i.date), ['2027-01-15', '2027-01-30']);
  assert.equal(agenda.incoming, 120_000);
  assert.equal(agenda.fixed, 7200 + 1299);
});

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

test('abonar, quitar un abono y borrar la meta', () => {
  const repo = createRepository(memoryDb(), newId);
  const me = repo.activeProfile();
  const goal: Goal = { id: newId(), profileId: me.id, name: 'Playa', targetCents: 30_000, currentCents: 1000 };
  repo.save('goals', goal);
  repo.addDeposit(goal, 2000, '2027-01-08');
  assert.equal(repo.list('goals', me.id)[0]!.currentCents, 3000);
  repo.removeDeposit(repo.list('deposits', me.id)[0]!);
  assert.equal(repo.list('goals', me.id)[0]!.currentCents, 1000);
  assert.equal(repo.list('deposits', me.id).length, 0);
  repo.addDeposit(repo.list('goals', me.id)[0]!, 500, '2027-01-09');
  repo.removeGoal(goal);
  assert.equal(repo.list('deposits', me.id).length, 0);
});

test('la copia lleva los días de pago y los abonos siguen unidos a su meta', () => {
  const repo = createRepository(memoryDb(), newId);
  const me = { ...repo.activeProfile(), payFrequency: 'Quincenal' as const, payDays: [1, 16] };
  repo.saveProfile(me);
  assert.deepEqual(repo.activeProfile().payDays, [1, 16]);
  const goal: Goal = { id: newId(), profileId: me.id, name: 'Playa', targetCents: 30_000, currentCents: 0 };
  repo.save('goals', goal);
  repo.addDeposit(goal, 2000, '2027-01-08');
  const [restored] = parseBackup(JSON.stringify(createBackup([repo.exportProfile(repo.activeProfile())])), newId);
  assert.deepEqual(restored!.profile.payDays, [1, 16]);
  assert.equal(restored!.deposits[0]!.goalId, restored!.goals[0]!.id);
});
