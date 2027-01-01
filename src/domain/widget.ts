// Lo que muestra el widget de la pantalla de inicio.
import { shortDate } from './dates';
import { formatMoney } from './money';
import { periodSummary } from './paydays';
import type { Debt, Deposit, Expense, Income, Profile } from './types';

export interface WidgetData {
  amount: string;
  until: string;
  usedPct: number;
}

export function widgetData({ profile, expenses, debts, incomes, deposits, locked }: {
  profile: Profile; expenses: Expense[]; debts: Debt[]; incomes: Income[]; deposits?: Deposit[]; locked: boolean;
}, now: Date = new Date()): WidgetData {
  const summary = periodSummary({ profile, expenses, debts, incomes, deposits }, now);
  const until = `Hasta el ${shortDate(summary.next)}`;
  // Con el bloqueo activado, el monto no se enseña en la pantalla de inicio.
  if (locked) return { amount: `${profile.currencySymbol} • • •`, until, usedPct: 0 };
  return {
    amount: formatMoney(summary.perDay, profile.currencySymbol),
    until,
    usedPct: Math.max(0, Math.min(100, summary.usedPct)),
  };
}
