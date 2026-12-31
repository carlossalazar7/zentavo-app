// Lo que muestra el widget de la pantalla de inicio.
import { currentMonth, monthName } from './dates';
import { monthSummary } from './finance';
import { formatMoney } from './money';
import type { Debt, Expense, Income, Profile } from './types';

export interface WidgetData {
  amount: string;
  month: string;
  usedPct: number;
}

export function widgetData({ profile, expenses, debts, incomes, locked }: {
  profile: Profile; expenses: Expense[]; debts: Debt[]; incomes: Income[]; locked: boolean;
}, now: Date = new Date()): WidgetData {
  const summary = monthSummary(profile, expenses, debts, now, incomes);
  const month = monthName(currentMonth(now));
  // Con el bloqueo activado, el monto no se enseña en la pantalla de inicio.
  if (locked) return { amount: `${profile.currencySymbol} • • •`, month, usedPct: 0 };
  return {
    amount: formatMoney(summary.perDay, profile.currencySymbol),
    month,
    usedPct: Math.max(0, Math.min(100, summary.usedPct)),
  };
}
