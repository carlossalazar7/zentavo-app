import { isValidDate } from './dates';

/** Revisa una copia de la app antes de guardarla: un archivo dañado no debe llegar a la base de datos. */

type Check = (value: unknown) => boolean;
type Shape = Record<string, Check>;

const isText: Check = (v) => typeof v === 'string';
const isName: Check = (v) => typeof v === 'string' && v.trim() !== '';
const isWhole: Check = (v) => Number.isInteger(v); // los montos van en centavos
const isNumber: Check = (v) => Number.isFinite(v);
const isFlag: Check = (v) => typeof v === 'boolean';
const isDate: Check = (v) => typeof v === 'string' && isValidDate(v);
const isTime: Check = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isOneOf = (...allowed: string[]): Check => (v) => allowed.includes(v as string);
/** Campos que pueden venir vacíos o no existir en copias de versiones anteriores. */
const orNothing = (check: Check): Check => (v) => v === null || v === undefined || check(v);

const matches = (value: unknown, shape: Shape): boolean =>
  typeof value === 'object' && value !== null &&
  Object.entries(shape).every(([field, check]) => check((value as Record<string, unknown>)[field]));

const PLAN: Shape = { id: isText, name: isText, needs: isNumber, wants: isNumber, debts: isNumber, savings: isNumber };

const PROFILE: Shape = {
  name: isName,
  kind: isOneOf('Personal', 'Trabajo', 'Empresa', 'Otro'),
  salaryCents: isWhole,
  extraIncomeCents: isWhole,
  payFrequency: isOneOf('Mensual', 'Quincenal', 'Semanal'),
  payDays: orNothing((v) => Array.isArray(v) && v.every(isWhole)),
  currency: isText,
  currencySymbol: isText,
  plan: (v) => matches(v, PLAN),
};

const TABLES: Record<string, Shape> = {
  expenses: {
    title: isText, amountCents: isWhole, category: isText, type: isOneOf('Necesidad', 'Deseo', 'Deuda'), date: isDate,
    paymentMethod: isText, isRecurring: isFlag, isLeak: isFlag, installmentNumber: orNothing(isNumber),
    totalInstallments: orNothing(isNumber), notes: isText, endMonth: orNothing(isText),
  },
  debts: {
    name: isText, creditor: isText, balanceCents: isWhole, monthlyPaymentCents: isWhole, minimumPaymentCents: isWhole,
    annualRate: isNumber, dueDay: orNothing(isNumber), category: isText, paidMonth: orNothing(isText),
    paidCents: orNothing(isWhole), notes: isText,
  },
  goals: { name: isText, targetCents: isWhole, currentCents: isWhole, reminderTime: orNothing(isTime) },
  deposits: { goalId: isText, amountCents: isWhole, date: isDate },
  budgets: { category: isText, limitCents: isWhole },
  messages: { role: isOneOf('user', 'model'), content: isText, createdAt: isText },
  categories: { name: isName, type: isOneOf('Necesidad', 'Deseo', 'Deuda'), color: isText },
  incomes: { title: isText, amountCents: isWhole, source: isText, date: isDate },
};

/** Verdadero si el perfil y todas sus listas tienen la forma que la app sabe leer. */
export function isValidEntry(entry: unknown): boolean {
  if (typeof entry !== 'object' || entry === null) return false;
  const data = entry as Record<string, unknown>;
  return matches(data.profile, PROFILE) && Object.entries(TABLES).every(([table, shape]) => {
    const rows = data[table] ?? [];
    return Array.isArray(rows) && rows.every((row) => matches(row, shape));
  });
}
