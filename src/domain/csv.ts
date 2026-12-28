import { fromCents } from './money';
import type { Expense } from './types';

const escape = (value: string | number) => {
  let text = String(value ?? '');
  // Evita que una hoja de cálculo ejecute texto que empiece como fórmula.
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function expensesToCsv(expenses: Expense[]): string {
  const header = ['Fecha', 'Concepto', 'Monto', 'Categoría', 'Tipo', 'Método de pago', 'Nota'];
  const rows = expenses.map((e) =>
    [e.date, e.title, fromCents(e.amountCents), e.category, e.type, e.paymentMethod, e.notes].map(escape).join(','),
  );
  return '\ufeff' + [header.join(','), ...rows].join('\n');
}
