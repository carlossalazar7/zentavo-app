// Resumen de gastos por mes y por categoría. No cuenta las cuotas de deudas, igual que la pantalla de Gastos.
import { shortName } from './categories';
import { expensesForMonth, shiftMonth } from './dates';
import { totalExpenses } from './finance';
import type { Expense } from './types';

const spending = (expenses: Expense[], month: string) =>
  expensesForMonth(expenses, month).filter((e) => e.type !== 'Deuda');

/** Total gastado en `count` meses que terminan en `month`, del más antiguo al más reciente. */
export function monthlyTotals(expenses: Expense[], month: string, count = 6) {
  return Array.from({ length: count }, (_, index) => {
    const current = shiftMonth(month, index - count + 1);
    return { month: current, total: totalExpenses(spending(expenses, current)) };
  });
}

/** En qué se fue el dinero de un mes, de mayor a menor. Lo que no cabe en `max` filas se junta. */
export function categoryTotals(expenses: Expense[], month: string, max = 6) {
  const totals = new Map<string, number>();
  for (const e of spending(expenses, month)) {
    const name = shortName(e.category);
    totals.set(name, (totals.get(name) ?? 0) + e.amountCents);
  }
  const rows = [...totals].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
  if (rows.length <= max) return rows;
  const rest = rows.slice(max - 1).reduce((sum, row) => sum + row.total, 0);
  return [...rows.slice(0, max - 1), { name: 'Las demás', total: rest }];
}
