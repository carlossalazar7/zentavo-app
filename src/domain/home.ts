// Los bloques de Inicio: gastos repetidos, próximos pagos, la semana, lo último y la meta más cercana.
import { addDays, repeats, seriesKey, shiftMonth, shortDate, todayLocal } from './dates';
import { upcomingPayments } from './finance';
import { datedExpenses, monthsBetween } from './paydays';
import type { Debt, Expense, Goal, Income } from './types';

const daysFrom = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const byDateDesc = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);

/** Gastos anotados al menos dos veces en los últimos 60 días, para repetirlos con un toque. */
export function quickExpenses(expenses: Expense[], today: string, limit = 3): Expense[] {
  const since = addDays(today, -60);
  const groups = new Map<string, Expense[]>();
  const recent = expenses
    .filter((e) => !repeats(e) && e.type !== 'Deuda' && e.date >= since && e.date <= today)
    .sort(byDateDesc);
  for (const e of recent) {
    const key = [e.title.trim().toLowerCase(), e.category, e.amountCents].join('|');
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.values()]
    .filter((group) => group.length >= 2)
    .sort((a, b) => b.length - a.length || byDateDesc(a[0]!, b[0]!))
    .slice(0, limit)
    .map((group) => group[0]!);
}

export interface Charge {
  key: string;
  title: string;
  date: string;
  days: number;
  amountCents: number;
  overdue: boolean;
  debt: boolean;
}

/** Cuotas de deudas y pagos fijos que vienen en los próximos 31 días. */
export function upcomingCharges(expenses: Expense[], debts: Debt[], now: Date = new Date(), limit = 3): Charge[] {
  const today = todayLocal(now);
  const charges: Charge[] = upcomingPayments(debts, now).map(({ debt, date, days, overdue }) => ({
    key: debt.id, title: debt.name, date, days, amountCents: debt.monthlyPaymentCents, overdue, debt: true,
  }));

  const seen = new Set<string>();
  const month = today.slice(0, 7);
  for (const e of [month, shiftMonth(month, 1)].flatMap((m) => datedExpenses(expenses, m))) {
    const key = seriesKey(e);
    if (!repeats(e) || e.type === 'Deuda' || e.date <= today || seen.has(key)) continue;
    seen.add(key);
    charges.push({
      key: `${e.id}-${e.date}`, title: e.title, date: e.date, days: daysFrom(today, e.date),
      amountCents: e.amountCents, overdue: false, debt: false,
    });
  }

  return charges
    .filter((c) => c.days <= 31)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}

/** Gasto de lunes a domingo, comparado con los mismos días de la semana pasada. */
export function weekSpending(expenses: Expense[], today: string) {
  const index = (new Date(Date.parse(today)).getUTCDay() + 6) % 7;
  const monday = addDays(today, -index);
  const from = addDays(monday, -7);
  const byDate = new Map<string, number>();
  for (const e of monthsBetween(from, today).flatMap((month) => datedExpenses(expenses, month))) {
    if (e.type === 'Deuda' || e.date < from || e.date > today) continue;
    byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amountCents);
  }
  const amount = (date: string) => byDate.get(date) ?? 0;
  const days = Array.from({ length: 7 }, (_, i) => (i <= index ? amount(addDays(monday, i)) : 0));
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const lastWeek = sum(Array.from({ length: index + 1 }, (_, i) => amount(addDays(from, i))));
  return { days, today: index, total: sum(days), lastWeek };
}

export interface Move {
  key: string;
  title: string;
  date: string;
  amountCents: number;
  income: boolean;
}

/** Lo más reciente que se anotó, gastos e ingresos juntos. */
export function latestMoves(expenses: Expense[], incomes: Income[], today: string, limit = 3): Move[] {
  const move = (item: Expense | Income, income: boolean): Move => ({
    key: item.id, title: item.title, date: item.date, amountCents: item.amountCents, income,
  });
  return [...expenses.map((e) => move(e, false)), ...incomes.map((i) => move(i, true))]
    .filter((m) => m.date <= today)
    .sort(byDateDesc)
    .slice(0, limit);
}

/** La meta sin cumplir que va más adelantada. */
export function nearestGoal(goals: Goal[]): Goal | null {
  const progress = (g: Goal) => (g.targetCents ? g.currentCents / g.targetCents : 0);
  const open = goals.filter((g) => g.currentCents < g.targetCents);
  open.sort((a, b) => progress(b) - progress(a));
  return open[0] ?? null;
}

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const weekdayName = (date: string) => WEEKDAYS[new Date(Date.parse(date)).getUTCDay()]!;

/** "Hoy", "Ayer", "Mañana", "viernes 15" si es de estos días, o "3 nov". */
export function relativeDay(date: string, today: string): string {
  const days = daysFrom(today, date);
  if (days === 0) return 'Hoy';
  if (days === -1) return 'Ayer';
  if (days === 1) return 'Mañana';
  return Math.abs(days) <= 31 ? `${weekdayName(date)} ${Number(date.slice(8, 10))}` : shortDate(date);
}

/** Cuándo vence algo, en palabras: "En 3 días, el viernes 15". */
export function dueText(charge: Charge, today: string): string {
  const day = `el ${weekdayName(charge.date)} ${Number(charge.date.slice(8, 10))}`;
  if (charge.overdue) return `Venció ${day}`;
  if (charge.days === 0) return 'Vence hoy';
  if (charge.days === 1) return `Mañana, ${day}`;
  return `En ${charge.days} días, ${day}`;
}

