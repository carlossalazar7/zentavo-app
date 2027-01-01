// Cuándo cobra la persona y cuánto puede gastar hasta el próximo pago.
import { addDays, daysInMonth, expensesForMonth, occurrence, shiftMonth, todayLocal } from './dates';
import type { Debt, Deposit, Expense, Income, PayFrequency, Profile } from './types';

export const DEFAULT_PAY_DAYS = [15, 30];
/** Viernes, contando el lunes como 1. */
export const DEFAULT_WEEKDAY = 5;

export interface PaySchedule {
  frequency: PayFrequency;
  /** Días del mes; si es semanal, un solo día de la semana (1 = lunes). */
  days: number[];
}

const between = (value: number, max: number) => Number.isInteger(value) && value >= 1 && value <= max;

/** El calendario de pago del perfil. Si nunca lo eligió, quincena el 15 y el 30. */
export function paySchedule(profile: Profile): PaySchedule {
  const frequency = profile.payFrequency;
  const saved = profile.payDays ?? [];
  const max = frequency === 'Semanal' ? 7 : 31;
  const wanted = frequency === 'Quincenal' ? 2 : 1;
  if (saved.length === wanted && saved.every((day) => between(day, max))) {
    return { frequency, days: [...saved].sort((a, b) => a - b) };
  }
  return { frequency: 'Quincenal', days: DEFAULT_PAY_DAYS };
}

const weekday = (date: string) => ((new Date(Date.parse(date)).getUTCDay() + 6) % 7) + 1;
const daysFrom = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** El día `day` de un mes, o el último si el mes es más corto (el 30 en febrero). */
export const dayOfMonth = (month: string, day: number) =>
  `${month}-${String(Math.min(day, daysInMonth(month))).padStart(2, '0')}`;

/** Los meses que toca un rango de fechas. */
export function monthsBetween(from: string, to: string): string[] {
  const months: string[] = [];
  for (let month = from.slice(0, 7); month <= to.slice(0, 7); month = shiftMonth(month, 1)) months.push(month);
  return months;
}

/** Fechas de pago entre `from` y `to`, las dos incluidas. */
export function payDatesBetween(schedule: PaySchedule, from: string, to: string): string[] {
  if (schedule.frequency === 'Semanal') {
    const dates: string[] = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      if (weekday(date) === schedule.days[0]) dates.push(date);
    }
    return dates;
  }
  const dates = monthsBetween(from, to).flatMap((month) => schedule.days.map((day) => dayOfMonth(month, day)));
  return [...new Set(dates)].filter((date) => date >= from && date <= to).sort((a, b) => a.localeCompare(b));
}

const PER_MONTH: Record<PayFrequency, number> = { Mensual: 1, Quincenal: 2, Semanal: 52 / 12 };

/** Lo que llega en cada pago: el sueldo y el extra fijo del mes repartidos entre los pagos. */
export const paycheck = (profile: Profile) =>
  Math.round((profile.salaryCents + profile.extraIncomeCents) / PER_MONTH[paySchedule(profile).frequency]);

/** Del último pago (hoy cuenta) al siguiente. */
export function payPeriod(profile: Profile, now: Date = new Date()) {
  const today = todayLocal(now);
  const dates = payDatesBetween(paySchedule(profile), addDays(today, -45), addDays(today, 45));
  const start = dates.filter((date) => date <= today).at(-1)!;
  const next = dates.find((date) => date > today)!;
  return { today, start, next, length: daysFrom(start, next), daysLeft: daysFrom(today, next) };
}

/** Los gastos de un mes con los recurrentes y las cuotas puestos en su día de ese mes. */
export function datedExpenses(expenses: Expense[], month: string): Expense[] {
  return expensesForMonth(expenses, month).map((e) =>
    e.date.startsWith(month) ? e : { ...e, date: occurrence(e, month).date });
}

/** Cuotas de deuda que hay que cubrir con este pago. */
function debtsInPeriod(debts: Debt[], schedule: PaySchedule, start: string, next: string): number {
  const last = addDays(next, -1);
  let total = 0;
  for (const debt of debts) {
    if (!debt.dueDay) {
      // Sin día de pago, la cuota se reparte entre los pagos del mes.
      if (debt.balanceCents > 0) total += Math.round(debt.monthlyPaymentCents / PER_MONTH[schedule.frequency]);
      continue;
    }
    for (const month of monthsBetween(start, last)) {
      const due = dayOfMonth(month, debt.dueDay);
      const owed = debt.balanceCents > 0 || debt.paidMonth === month;
      if (owed && due >= start && due <= last) total += debt.monthlyPaymentCents;
    }
  }
  return total;
}

type PeriodStatus = 'sin-ingreso' | 'bien' | 'rapido' | 'excedido';

function periodStatus(income: number, available: number, onPace: boolean): PeriodStatus {
  if (income <= 0) return 'sin-ingreso';
  if (available < 0) return 'excedido';
  return onPace ? 'bien' : 'rapido';
}

/** Lo que muestra Inicio: cuánto queda del último pago y cuánto se puede gastar al día hasta el próximo. */
export function periodSummary({ profile, expenses, debts, incomes, deposits = [] }: {
  profile: Profile; expenses: Expense[]; debts: Debt[]; incomes: Income[]; deposits?: Deposit[];
}, now: Date = new Date()) {
  const schedule = paySchedule(profile);
  const period = payPeriod(profile, now);
  const inPeriod = (date: string) => date >= period.start && date < period.next;
  const total = (items: { amountCents: number }[]) => items.reduce((sum, i) => sum + i.amountCents, 0);

  const income = paycheck(profile) + total(incomes.filter((i) => inPeriod(i.date)));
  // Las cuotas de deuda se toman de Deudas para no contarlas dos veces.
  const spent = total(monthsBetween(period.start, addDays(period.next, -1))
    .flatMap((month) => datedExpenses(expenses, month))
    .filter((e) => e.type !== 'Deuda' && inPeriod(e.date)));
  const committed = debtsInPeriod(debts, schedule, period.start, period.next);
  const saved = total(deposits.filter((d) => inPeriod(d.date)));
  const available = income - spent - committed - saved;

  const usedPct = income > 0 ? Math.round(((spent + committed + saved) / income) * 100) : 0;
  const elapsedPct = Math.round(((period.length - period.daysLeft + 1) / period.length) * 100);

  return {
    ...period,
    frequency: schedule.frequency,
    income,
    spent,
    committed,
    saved,
    available,
    perDay: available > 0 ? Math.floor(available / period.daysLeft) : 0,
    usedPct,
    elapsedPct,
    status: periodStatus(income, available, usedPct <= elapsedPct),
  };
}
