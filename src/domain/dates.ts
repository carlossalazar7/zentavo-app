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

/**
 * Gastos que cuentan en un mes: los fechados en ese mes, más los recurrentes
 * y las cuotas pendientes registradas en meses anteriores.
 * No modifica lo guardado; las proyecciones se calculan al vuelo.
 */
export function expensesForMonth(expenses: Expense[], month: string = currentMonth()): Expense[] {
  const target = monthIndex(month);
  const keyOf = (e: Expense) =>
    [e.title.trim().toLowerCase(), e.category, e.totalInstallments ?? ''].join('|');

  const inMonth = expenses.filter((e) => e.date.startsWith(month));
  const seen = new Set(inMonth.map(keyOf));

  const projected: Expense[] = [];
  const previous = expenses
    .filter((e) => e.date && monthIndex(e.date.slice(0, 7)) < target)
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const e of previous) {
    const key = keyOf(e);
    if (seen.has(key)) continue;
    seen.add(key); // solo manda el registro más reciente

    if (e.totalInstallments) {
      const number = (e.installmentNumber || 1) + target - monthIndex(e.date.slice(0, 7));
      if (number <= e.totalInstallments) projected.push({ ...e, installmentNumber: number });
    } else if (e.isRecurring) {
      projected.push(e);
    }
  }

  return [...inMonth, ...projected];
}
