// Lo que se va apartando para las metas.
import { addDays, MONTHS } from './dates';
import type { Deposit, Goal } from './types';

export const totalSaved = (goals: Goal[]) => goals.reduce((sum, g) => sum + g.currentCents, 0);

export const savedInMonth = (deposits: Deposit[], month: string) =>
  deposits.filter((d) => d.date.startsWith(month)).reduce((sum, d) => sum + d.amountCents, 0);

/** El mes en que se cumpliría la meta si se sigue abonando como en los últimos 90 días. */
export function estimatedFinish(goal: Goal, deposits: Deposit[], today: string): string | null {
  const remaining = goal.targetCents - goal.currentCents;
  const since = addDays(today, -90);
  const recent = deposits.filter((d) => d.goalId === goal.id && d.date >= since && d.date <= today);
  // Con un solo abono todavía no hay ritmo que medir.
  if (remaining <= 0 || recent.length < 2) return null;

  const first = recent.reduce((min, d) => (d.date < min ? d.date : min), today);
  // Con menos de un mes de historia se calcula sobre un mes, para no prometer de más.
  const span = Math.max(30, (Date.parse(today) - Date.parse(first)) / 86_400_000);
  const perDay = recent.reduce((sum, d) => sum + d.amountCents, 0) / span;
  const days = Math.ceil(remaining / perDay);
  if (days > 365 * 5) return null;

  const date = addDays(today, days);
  const month = MONTHS[Number(date.slice(5, 7)) - 1]!;
  return date.slice(0, 4) === today.slice(0, 4) ? month : `${month} de ${date.slice(0, 4)}`;
}
