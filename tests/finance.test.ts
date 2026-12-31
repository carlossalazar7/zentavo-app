import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expensesForMonth, isValidDate, monthGrid, monthWeeks, occurrence, retireOlder, shiftMonth, todayLocal } from '../src/domain/dates';
import { goalReminders, savedTimeLabel, needsBackupReminder, paymentReminders } from '../src/domain/reminders';
import { debtMetrics, monthSummary, simulateStrategy, orderDebts, amortizationSchedule, upcomingPayments, planAllocation, togglePaid } from '../src/domain/finance';
import { amountFromCents, formatMoney, parseMoney, typeAmount, typeWhole } from '../src/domain/money';
import { changesForDelete, changesForSave } from '../src/domain/series';
import { expensesToCsv } from '../src/domain/csv';
import { DEFAULT_PLAN } from '../src/domain/categories';
import type { Debt, Expense, Profile } from '../src/domain/types';

const profile: Profile = {
  id: 'p', name: 'Personal', kind: 'Personal', salaryCents: 85000, extraIncomeCents: 0,
  payFrequency: 'Quincenal', currency: 'USD', currencySymbol: '$', plan: DEFAULT_PLAN,
};

const expense = (over: Partial<Expense>): Expense => ({
  id: 'e', profileId: 'p', title: 'Gasto', amountCents: 1000, category: 'Otros Imprevistos', type: 'Deseo',
  date: '2026-12-10', paymentMethod: 'Efectivo', isRecurring: false, isLeak: false,
  installmentNumber: null, totalInstallments: null, notes: '', ...over,
});

const debt = (over: Partial<Debt>): Debt => ({
  id: 'd', profileId: 'p', name: 'Deuda', creditor: '', balanceCents: 120000, monthlyPaymentCents: 9500,
  minimumPaymentCents: 0, annualRate: 36, dueDay: 15, category: 'Tarjeta de Crédito', paidMonth: null, notes: '', ...over,
});

const card = debt({ id: 'a' });
const loan = debt({ id: 'b', balanceCents: 60000, monthlyPaymentCents: 5000, annualRate: 18, dueDay: 30 });

test('resumen del mes: disponible y gasto diario', () => {
  const s = monthSummary(profile, [expense({ amountCents: 50000 })], [card, loan], new Date(2026, 11, 26));
  assert.equal(s.available, 20500);
  assert.equal(s.daysLeft, 6);
  assert.equal(s.perDay, 3416);
  assert.equal(s.usedPct, 76);
  assert.equal(s.elapsedPct, 84);
  assert.equal(s.status, 'bien');
});

test('las cuotas registradas como gasto no se cuentan dos veces', () => {
  const paid = expense({ type: 'Deuda', amountCents: 9500 });
  const s = monthSummary(profile, [paid], [card], new Date(2026, 11, 26));
  assert.equal(s.available, 85000 - 9500);
});

test('recurrentes y cuotas pasan a meses siguientes', () => {
  const items = [
    expense({ id: '1', title: 'Música', isRecurring: true, date: '2026-10-18' }),
    expense({ id: '2', title: 'Teléfono', installmentNumber: 1, totalInstallments: 3, date: '2026-11-05' }),
  ];
  assert.deepEqual(expensesForMonth(items, '2026-12').map((e) => [e.title, e.installmentNumber]), [['Teléfono', 2], ['Música', null]]);
  assert.equal(expensesForMonth(items, '2027-02').length, 1);
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(isValidDate('2026-02-30'), false);
});

test('avalancha paga menos interés que bola de nieve', () => {
  const avalanche = simulateStrategy(orderDebts([card, loan], 'avalancha'), 2500);
  const snowball = simulateStrategy(orderDebts([card, loan], 'nieve'), 2500);
  assert.equal(avalanche.months, 13);
  assert.ok(Math.abs(avalanche.interestCents - 31440) <= 2);
  assert.ok(Math.abs(snowball.interestCents - 33998) <= 2);
});

test('una cuota que no cubre el interés nunca termina', () => {
  const stuck = debt({ monthlyPaymentCents: 1000 });
  assert.equal(amortizationSchedule(stuck).neverPaysOff, true);
  assert.equal(simulateStrategy([stuck]).neverPaysOff, true);
  assert.equal(amortizationSchedule(card).rows.at(-1)!.balanceCents, 0);
});

test('nivel de deuda y próximos pagos', () => {
  assert.equal(debtMetrics([card, loan], 85000).level, 'Excelente');
  const next = upcomingPayments([debt({ paidMonth: '2026-12' }), loan], new Date(2026, 11, 26));
  assert.deepEqual(next.map((p) => [p.date, p.days]), [['2026-12-30', 4], ['2027-01-15', 20]]);
});

test('montos: lo que se escribe y lo que se muestra', () => {
  assert.equal(parseMoney('$6.75'), 675);
  assert.equal(parseMoney('6,75'), 675);
  assert.equal(parseMoney('1,234.5'), 123450);
  assert.equal(parseMoney('1,234'), 123400);
  assert.equal(parseMoney('abc'), null);
  assert.equal(formatMoney(180000), '$1,800');
  assert.equal(formatMoney(99900), '$999');
  assert.equal(formatMoney(123456789012), '$1,234,567,890.12');
  assert.equal(formatMoney(-675), '-$6.75');
});

test('el CSV no deja pasar fórmulas', () => {
  assert.match(expensesToCsv([expense({ title: '=HYPERLINK("x")' })]), /'=HYPERLINK/);
});

test('plan sin porcentaje de deudas: las cuotas salen del ahorro', () => {
  const a = planAllocation(profile, [], [card, loan], DEFAULT_PLAN);
  assert.equal(a.debtsFromSavings, true);
  assert.equal(a.savings, 17000 - 14500);
  const b = planAllocation(profile, [], [card, loan], { ...DEFAULT_PLAN, debts: 25, savings: 10 });
  assert.equal(b.debtsFromSavings, false);
  assert.equal(b.savings, 8500);
});

test('marcar pagada baja el saldo menos el interés y se puede deshacer', () => {
  const paid = togglePaid(card, '2026-12');
  assert.equal(paid.balanceCents, 120000 - (9500 - 3600));
  assert.equal(paid.paidMonth, '2026-12');
  const undone = togglePaid(paid, '2026-12');
  assert.equal(undone.balanceCents, 120000);
  assert.equal(undone.paidMonth, null);
});

test('la última cuota deja la deuda en cero y sigue contando ese mes', () => {
  const last = togglePaid(debt({ balanceCents: 5000, annualRate: 0 }), '2026-12');
  assert.equal(last.balanceCents, 0);
  assert.equal(monthSummary(profile, [], [last], new Date(2026, 11, 26)).committedDebt, 9500);
  assert.equal(monthSummary(profile, [], [last], new Date(2027, 0, 5)).committedDebt, 0);
});

test('editar o borrar un pago repetido no cambia los meses anteriores', () => {
  const music = expense({ id: 'old', title: 'Música', isRecurring: true, date: '2026-10-18' });
  const closed = { ...music, endMonth: '2026-12' };
  const renamed = { ...occurrence(music, '2026-12'), id: 'new', title: 'Música familiar', amountCents: 1500 };
  const after = [closed, renamed];
  const titles = (month: string) => expensesForMonth(after, month).map((e) => e.title);
  assert.deepEqual(titles('2026-10'), ['Música']);
  assert.deepEqual(titles('2026-11'), ['Música']);
  assert.deepEqual(titles('2026-12'), ['Música familiar']);
  assert.deepEqual(titles('2027-02'), ['Música familiar']);
  assert.deepEqual(expensesForMonth([closed], '2027-02'), []);
});

test('borrar el último registro de una serie no revive los anteriores', () => {
  const january = expense({ id: '1', title: 'Internet', isRecurring: true, date: '2026-01-05' });
  const february = expense({ id: '2', title: 'Internet', isRecurring: true, date: '2026-02-05' });
  const retired = retireOlder([january, february], february, '2026-02');
  assert.deepEqual(retired.map((e) => [e.id, e.endMonth]), [['1', '2026-02']]);
  assert.deepEqual(expensesForMonth(retired, '2026-03'), []);
  assert.equal(expensesForMonth(retired, '2026-01').length, 1);
});

test('una cuota que se ve en otro mes lleva su número y su fecha', () => {
  const item = occurrence(expense({ installmentNumber: 1, totalInstallments: 6, date: '2026-12-31' }), '2027-02');
  assert.deepEqual([item.installmentNumber, item.date], [3, '2027-02-28']);
});

test('calendario y avisos', () => {
  const grid = monthGrid('2026-12'); // el 1 de diciembre de 2026 es martes
  assert.deepEqual(grid.slice(0, 3), [null, 1, 2]);
  assert.equal(grid.filter(Boolean).length, 31);

  const base = { today: '2026-12-28', lastBackup: null, snoozedUntil: null, records: 12 };
  assert.equal(needsBackupReminder(base), true);
  assert.equal(needsBackupReminder({ ...base, records: 3 }), false);
  assert.equal(needsBackupReminder({ ...base, lastBackup: '2026-12-10' }), false);
  assert.equal(needsBackupReminder({ ...base, snoozedUntil: '2027-01-04' }), false);

  const at = paymentReminders([debt({ dueDay: 1 })], new Date(2026, 11, 28, 12)).map((r) => todayLocal(r.at));
  assert.deepEqual(at, ['2026-12-31', '2027-01-31', '2027-02-28']);
  const paid = paymentReminders([debt({ dueDay: 30, paidMonth: '2026-12' })], new Date(2026, 11, 28, 12));
  assert.equal(todayLocal(paid[0]!.at), '2027-01-29');
});

test('una meta avisa cada día a su hora hasta que se cumple', () => {
  const goal = { id: 'g', profileId: 'p', name: 'Viaje', targetCents: 50000, currentCents: 1000, reminderTime: '07:30' };
  assert.deepEqual(goalReminders([goal]), [{ name: 'Viaje', hour: 7, minute: 30 }]);
  assert.equal(savedTimeLabel('07:30'), '7:30 a. m.');
  assert.deepEqual(goalReminders([{ ...goal, reminderTime: null }, { ...goal, currentCents: 50000 }]), []);
});

test('guardar y borrar desde un mes posterior cierra la serie sin tocar lo anterior', () => {
  const rent = expense({ id: 'renta', title: 'Renta', date: '2026-10-05', isRecurring: true });
  const next = expense({ id: 'nuevo', title: 'Renta', amountCents: 2000, date: '2026-12-05', isRecurring: true });
  assert.deepEqual(changesForSave([rent], rent, '2026-12', next), [{ ...rent, endMonth: '2026-12' }, next]);
  assert.deepEqual(changesForDelete([rent], rent, '2026-12'), { save: [{ ...rent, endMonth: '2026-12' }], removeId: null });
  assert.deepEqual(changesForSave([rent], undefined, '2026-12', next), [next]);
  assert.deepEqual(changesForDelete([rent], rent, '2026-10'), { save: [], removeId: 'renta' });
});

test('el calendario tiene semanas de 7 días con cada fecha en su día', () => {
  const weeks = monthWeeks('2026-12');
  assert.ok(weeks.every((week) => week.length === 7));
  assert.equal(weeks[0]!.indexOf(1), 1); // 1 de diciembre de 2026: martes
  assert.equal(weeks[4]!.indexOf(29), 1); // 29: martes
  assert.equal(weeks.flat().filter(Boolean).length, 31);
});

/** Lo que queda en el campo al escribir tecla por tecla. */
const typed = (keys: string, start = '') => [...keys].reduce((value, key) => typeAmount(value, value + key), start);

test('los montos se escriben con comas y no pasan del máximo', () => {
  assert.equal(typed('1250.5'), '1,250.5');
  assert.equal(typed('9'.repeat(30)), '999,999,999');
  assert.equal(typed('.999', '999,999,999'), '999,999,999.99');
  assert.equal(typed('007'), '7');
  assert.equal(typed('.5'), '0.5');
  assert.equal(parseMoney(typed('999999999999.99')), 99_999_999_999);
});

test('coma como decimal, texto pegado y borrado', () => {
  assert.equal(typed('1250,5'), '1,250.5');
  assert.equal(typeAmount('', '6,75'), '6.75');
  assert.equal(typeAmount('', '123456789012345'), '123,456,789');
  assert.equal(typeAmount('1,250', '1,25'), '125');
  // Borrar la coma de miles borra también el dígito anterior, para no quedar atascado.
  assert.equal(typeAmount('1,250', '1250'), '250');
  assert.equal(typeAmount('12,500', '12500'), '1,500');
  assert.equal(typeAmount('$999,999,999', '$999,999,9999'), '999,999,999');
});

test('montos guardados, interés, día de pago y cuotas', () => {
  assert.equal(amountFromCents(125050), '1,250.50');
  assert.equal(amountFromCents(0), '0');
  assert.equal(amountFromCents(1e22), '999,999,999.99');
  assert.equal(typeAmount('999', '9999', 3), '999');
  assert.equal(typeWhole('3', '32', 31), '3');
  assert.equal(typeWhole('3', '31', 31), '31');
  assert.equal(typeWhole('36', '361', 360), '36');
});
