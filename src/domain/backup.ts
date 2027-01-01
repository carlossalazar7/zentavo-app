import { isValidEntry } from './backupCheck';
import { DEFAULT_PLAN, matchCategory, PAYMENT_METHODS } from './categories';
import { isValidDate, todayLocal } from './dates';
import { toCents } from './money';
import type { Budget, ChatMessage, CustomCategory, Debt, Deposit, Expense, Goal, Income, Plan, Profile } from './types';

export interface ProfileData {
  profile: Profile;
  expenses: Expense[];
  debts: Debt[];
  goals: Goal[];
  deposits: Deposit[];
  budgets: Budget[];
  messages: ChatMessage[];
  categories: CustomCategory[];
  incomes: Income[];
}

export interface Backup {
  app: 'Zentavo';
  version: '3.0';
  exportedAt: string;
  data: ProfileData[];
}

export function createBackup(data: ProfileData[]): Backup {
  return { app: 'Zentavo', version: '3.0', exportedAt: new Date().toISOString(), data };
}

type Raw = Record<string, any>;
const list = (value: unknown): Raw[] => (Array.isArray(value) ? value.filter((v) => v && typeof v === 'object') : []);
const text = (value: unknown, fallback = '') => (typeof value === 'string' && value.trim() ? value : fallback);
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

function planFrom(raw: unknown): Plan {
  const p = (raw ?? {}) as Raw;
  if (typeof p.needsPercentage !== 'number') return DEFAULT_PLAN;
  return {
    id: text(p.id, 'custom'),
    name: text(p.name, 'Mi plan'),
    needs: p.needsPercentage,
    wants: Number(p.wantsPercentage) || 0,
    debts: Number(p.debtPercentage) || 0,
    savings: Number(p.savingsPercentage) || 0,
  };
}

/** Convierte un perfil de la app web (montos en unidades) al formato de la app (centavos). */
function fromWebProfile(raw: Raw, newId: () => string): ProfileData {
  const profileId = newId();
  const profile: Profile = {
    id: profileId,
    name: text(raw.name, 'Perfil importado'),
    kind: oneOf(raw.type, ['Personal', 'Trabajo', 'Empresa', 'Otro'] as const, 'Personal'),
    salaryCents: toCents(raw.monthlySalary),
    extraIncomeCents: toCents(raw.extraIncome),
    payFrequency: oneOf(raw.payFrequency, ['Mensual', 'Quincenal', 'Semanal'] as const, 'Mensual'),
    currency: text(raw.currency, 'USD'),
    currencySymbol: text(raw.currencySymbol, '$'),
    plan: planFrom(raw.selectedPlan),
  };

  const expenses: Expense[] = list(raw.expenses).map((e) => {
    const category = matchCategory(e.category);
    return {
      id: newId(),
      profileId,
      title: text(e.title, 'Gasto'),
      amountCents: toCents(e.amount),
      category: category.name,
      type: oneOf(e.type, ['Necesidad', 'Deseo', 'Deuda'] as const, category.type),
      date: isValidDate(e.date) ? e.date : todayLocal(),
      paymentMethod: oneOf(e.paymentMethod, PAYMENT_METHODS, 'Efectivo'),
      isRecurring: Boolean(e.isRecurring),
      isLeak: Boolean(e.isLeak),
      installmentNumber: e.isInstallment ? Number(e.installmentNumber) || 1 : null,
      totalInstallments: e.isInstallment ? Number(e.totalInstallments) || 1 : null,
      notes: text(e.notes),
    };
  });

  const debts: Debt[] = list(raw.debts).map((d) => ({
    id: newId(),
    profileId,
    name: text(d.name, 'Deuda'),
    creditor: text(d.creditor),
    balanceCents: toCents(d.totalBalance),
    monthlyPaymentCents: toCents(d.monthlyPayment),
    minimumPaymentCents: toCents(d.minimumPayment),
    annualRate: Number(d.interestRate) || 0,
    dueDay: Number(d.dueDateDay) || null,
    category: text(d.category, 'Préstamo Personal'),
    paidMonth: text(d.paidMonth) || null,
    notes: text(d.notes),
  }));

  const goals: Goal[] = list(raw.savingsGoals).map((g) => ({
    id: newId(),
    profileId,
    name: text(g.name, 'Meta'),
    targetCents: toCents(g.targetAmount),
    currentCents: toCents(g.currentAmount),
  }));
  if (Number(raw.emergencyFundGoal) > 0 && !goals.some((g) => /emergencia/i.test(g.name))) {
    goals.push({
      id: newId(),
      profileId,
      name: 'Fondo de emergencia',
      targetCents: toCents(raw.emergencyFundGoal),
      currentCents: toCents(raw.emergencyFundCurrent),
    });
  }

  const budgets: Budget[] = list(raw.categoryBudgets).map((b) => ({
    id: newId(),
    profileId,
    category: matchCategory(b.category).name,
    limitCents: toCents(b.monthlyLimit),
  }));

  return { profile, expenses, debts, goals, deposits: [], budgets, messages: [], categories: [], incomes: [] };
}

/** Lee un respaldo de esta app (3.0) o de la versión web (2.0). Lanza un Error con un mensaje claro. */
export function parseBackup(json: string, newId: () => string): ProfileData[] {
  let data: Raw;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('El archivo no es un respaldo de Zentavo.');
  }

  if (data?.version === '3.0' && list(data.data).length) {
    // Se asignan identificadores nuevos para no pisar datos que ya estén en el teléfono.
    const entries: unknown[] = data.data;
    if (!entries.every(isValidEntry)) throw new Error('La copia está dañada y no se importó nada.');
    return list(entries).map((entry) => {
      const profileId = newId();
      const renew = (items: unknown) => list(items).map((item) => ({ ...item, id: newId(), profileId }));
      // Los abonos apuntan a su meta: al cambiar el identificador de la meta hay que cambiarlo también aquí.
      const goals = renew(entry.goals);
      const goalIds = new Map(list(entry.goals).map((g, i) => [g.id, goals[i]!.id]));
      const deposits = renew(entry.deposits)
        .map((d: Raw) => ({ ...d, goalId: goalIds.get(d.goalId) }))
        .filter((d) => d.goalId);
      return {
        profile: { ...entry.profile, id: profileId },
        expenses: renew(entry.expenses),
        debts: renew(entry.debts),
        goals,
        deposits,
        budgets: renew(entry.budgets),
        messages: renew(entry.messages),
        categories: renew(entry.categories),
        incomes: renew(entry.incomes),
      } as unknown as ProfileData;
    });
  }

  const webProfiles = data?.profile ? [data.profile] : list(data?.profiles);
  const valid = webProfiles.filter((p) => typeof p?.name === 'string');
  if (!valid.length) throw new Error('El archivo no tiene perfiles de Zentavo.');
  return valid.map((p) => fromWebProfile(p, newId));
}
