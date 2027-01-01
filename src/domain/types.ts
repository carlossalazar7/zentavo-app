// Los montos se guardan siempre en centavos (enteros).

export type ProfileKind = 'Personal' | 'Trabajo' | 'Empresa' | 'Otro';
export type PayFrequency = 'Mensual' | 'Quincenal' | 'Semanal';
export type ExpenseType = 'Necesidad' | 'Deseo' | 'Deuda';
export type PaymentMethod =
  | 'Efectivo'
  | 'Tarjeta de Débito'
  | 'Tarjeta de Crédito'
  | 'Transferencia'
  | 'Mercado Pago / Billetera Virtual';

export interface Plan {
  id: string;
  name: string;
  needs: number; // porcentajes
  wants: number;
  debts: number;
  savings: number;
}

export interface Profile {
  id: string;
  name: string;
  kind: ProfileKind;
  salaryCents: number;
  extraIncomeCents: number;
  payFrequency: PayFrequency;
  /** Días del mes en que cobra (o día de la semana, 1 = lunes, si es semanal). Vacío: quincena el 15 y el 30. */
  payDays?: number[] | null;
  currency: string;
  currencySymbol: string;
  plan: Plan;
}

export interface Expense {
  id: string;
  profileId: string;
  title: string;
  amountCents: number;
  category: string;
  type: ExpenseType;
  date: string; // YYYY-MM-DD local
  paymentMethod: PaymentMethod;
  isRecurring: boolean;
  isLeak: boolean;
  installmentNumber: number | null;
  totalInstallments: number | null;
  notes: string;
  /** Primer mes (YYYY-MM) en que ya no se repite. */
  endMonth?: string | null;
}

export interface Debt {
  id: string;
  profileId: string;
  name: string;
  creditor: string;
  balanceCents: number;
  monthlyPaymentCents: number;
  minimumPaymentCents: number;
  annualRate: number; // % anual
  dueDay: number | null;
  category: string;
  paidMonth: string | null; // YYYY-MM
  /** Cuánto bajó el saldo al marcarla pagada, para poder deshacerlo. */
  paidCents?: number | null;
  notes: string;
}

export interface Goal {
  id: string;
  profileId: string;
  name: string;
  targetCents: number;
  currentCents: number;
  /** Hora local (HH:MM) del aviso diario; vacío si no lleva aviso. */
  reminderTime?: string | null;
}

/** Dinero apartado para una meta. */
export interface Deposit {
  id: string;
  profileId: string;
  goalId: string;
  amountCents: number;
  date: string; // YYYY-MM-DD local
}

export interface Budget {
  id: string;
  profileId: string;
  category: string;
  limitCents: number;
}

/** Categoría creada por la persona; se suma a las que trae la app. */
export interface CustomCategory {
  id: string;
  profileId: string;
  name: string;
  type: ExpenseType;
  color: string;
}

export type IncomeSource = 'Remesa' | 'Trabajo extra' | 'Venta' | 'Regalo' | 'Otro';

/** Dinero que entra una sola vez, además del sueldo. */
export interface Income {
  id: string;
  profileId: string;
  title: string;
  amountCents: number;
  source: IncomeSource;
  date: string; // YYYY-MM-DD local
}

export interface ChatMessage {
  id: string;
  profileId: string;
  role: 'user' | 'model';
  content: string;
  createdAt: string;
}
