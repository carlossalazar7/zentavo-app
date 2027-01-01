import type { Expense } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Fecha local YYYY-MM-DD (toISOString usa UTC y adelanta el día por la noche). */
export function todayLocal(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

export function currentMonth(d: Date = new Date()): string {
  return todayLocal(d).slice(0, 7);
}

function monthIndex(yyyyMm: string): number {
  const [y = 0, m = 1] = yyyyMm.split('-').map(Number);
  return y * 12 + (m - 1);
}

export function shiftMonth(yyyyMm: string, delta: number): string {
  const i = monthIndex(yyyyMm) + delta;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
}

export function daysInMonth(yyyyMm: string): number {
  const [y = 0, m = 1] = yyyyMm.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function monthName(yyyyMm: string): string {
  const name = MONTHS[Number(yyyyMm.slice(5, 7)) - 1] ?? '';
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function shortDate(date: string): string {
  const month = MONTHS[Number(date.slice(5, 7)) - 1] ?? '';
  return `${Number(date.slice(8, 10))} ${month.slice(0, 3)}`;
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(value.slice(0, 7));
}

/** Los gastos con la misma clave son el mismo pago que se repite. */
export const seriesKey = (e: Expense) =>
  [e.title.trim().toLowerCase(), e.category, e.totalInstallments ?? ''].join('|');

export const repeats = (e: Expense) => e.isRecurring || Boolean(e.totalInstallments);

/** true si en `month` el gasto se ve como repetición de un registro de un mes anterior. */
export const isFromEarlierMonth = (e: Expense, month: string) => monthIndex(month) > monthIndex(e.date.slice(0, 7));

/** Cómo queda en `month` un gasto recurrente o en cuotas registrado antes. */
export function occurrence(e: Expense, month: string): Expense {
  const day = Math.min(Number(e.date.slice(8, 10)), daysInMonth(month));
  const passed = monthIndex(month) - monthIndex(e.date.slice(0, 7));
  return {
    ...e,
    date: `${month}-${pad(day)}`,
    installmentNumber: e.totalInstallments ? (e.installmentNumber || 1) + passed : e.installmentNumber,
  };
}

/**
 * Registros anteriores de la misma serie que volverían a repetirse si `target`
 * se borra o cambia de nombre. Se devuelven ya cerrados desde `month`.
 */
export function retireOlder(expenses: Expense[], target: Expense, month: string): Expense[] {
  const key = seriesKey(target);
  return expenses
    .filter((e) => e.id !== target.id && !e.endMonth && repeats(e) && seriesKey(e) === key && e.date.slice(0, 7) < month)
    .map((e) => ({ ...e, endMonth: month }));
}

/**
 * Gastos que cuentan en un mes: los fechados en ese mes, más los recurrentes
 * y las cuotas pendientes registradas en meses anteriores.
 * No modifica lo guardado; las proyecciones se calculan al vuelo.
 */
export function expensesForMonth(expenses: Expense[], month: string = currentMonth()): Expense[] {
  const target = monthIndex(month);
  const inMonth = expenses.filter((e) => e.date.startsWith(month));
  const seen = new Set(inMonth.map(seriesKey));

  const projected: Expense[] = [];
  const previous = expenses
    .filter((e) => e.date && monthIndex(e.date.slice(0, 7)) < target)
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const e of previous) {
    const key = seriesKey(e);
    if (seen.has(key)) continue;
    seen.add(key); // solo manda el registro más reciente
    if (e.endMonth && month >= e.endMonth) continue;

    if (e.totalInstallments) {
      const number = (e.installmentNumber || 1) + target - monthIndex(e.date.slice(0, 7));
      if (number <= e.totalInstallments) projected.push({ ...e, installmentNumber: number });
    } else if (e.isRecurring) {
      projected.push(e);
    }
  }

  return [...inMonth, ...projected];
}

/** Días del mes en filas de lunes a domingo; null en los huecos del principio. */
export function monthGrid(yyyyMm: string): (number | null)[] {
  const [y = 0, m = 1] = yyyyMm.split('-').map(Number);
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  return [...Array<null>(blanks).fill(null), ...Array.from({ length: daysInMonth(yyyyMm) }, (_, i) => i + 1)];
}

/** El mes en filas de 7 días, de lunes a domingo; `null` donde no hay día. */
export function monthWeeks(yyyyMm: string): (number | null)[][] {
  const days = monthGrid(yyyyMm);
  return Array.from({ length: Math.ceil(days.length / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => days[week * 7 + day] ?? null));
}

export function longDate(date: string): string {
  return `${Number(date.slice(8, 10))} de ${MONTHS[Number(date.slice(5, 7)) - 1]} de ${date.slice(0, 4)}`;
}
