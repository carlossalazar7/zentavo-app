import { currentMonth, daysInMonth, expensesForMonth, todayLocal } from './dates';
import type { Budget, Debt, Expense, Income, Plan, Profile } from './types';

const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((acc, i) => acc + value(i), 0);

export const totalIncome = (p: Profile) => p.salaryCents + p.extraIncomeCents;
export const totalExpenses = (expenses: Expense[]) => sum(expenses, (e) => e.amountCents);
/** Ingresos sueltos fechados en un mes. */
export const incomesOfMonth = (incomes: Income[], month: string) => incomes.filter((i) => i.date.startsWith(month));
/** Todo lo que entra en un mes: sueldo, extra fijo e ingresos sueltos. */
export const monthIncome = (p: Profile, incomes: Income[], month: string) =>
  totalIncome(p) + sum(incomesOfMonth(incomes, month), (i) => i.amountCents);
export const openDebts = (debts: Debt[]) => debts.filter((d) => d.balanceCents > 0);
/** Deudas que pesan en el mes: las que tienen saldo y las que se terminaron de pagar en él. */
export const debtsOfMonth = (debts: Debt[], month: string) =>
  debts.filter((d) => d.balanceCents > 0 || d.paidMonth === month);

/** Marca o desmarca la cuota del mes. Al marcarla, al saldo se le resta la cuota menos el interés. */
export function togglePaid(debt: Debt, month: string): Debt {
  if (debt.paidMonth === month) {
    return { ...debt, paidMonth: null, paidCents: 0, balanceCents: debt.balanceCents + (debt.paidCents ?? 0) };
  }
  const interest = Math.round((debt.balanceCents * debt.annualRate) / 1200);
  const principal = Math.max(0, Math.min(debt.balanceCents, paymentOf(debt) - interest));
  return { ...debt, paidMonth: month, paidCents: principal, balanceCents: debt.balanceCents - principal };
}

type MonthStatus = 'sin-ingreso' | 'bien' | 'rapido' | 'excedido';

function monthStatus(income: number, available: number, onPace: boolean): MonthStatus {
  if (income <= 0) return 'sin-ingreso';
  if (available < 0) return 'excedido';
  return onPace ? 'bien' : 'rapido';
}

/** Lo que muestra Inicio: cuánto queda y cuánto se puede gastar al día. */
export function monthSummary(
  profile: Profile, expenses: Expense[], debts: Debt[], now: Date = new Date(), incomes: Income[] = [],
) {
  const month = currentMonth(now);
  const day = Number(todayLocal(now).slice(8, 10));
  const length = daysInMonth(month);
  const income = monthIncome(profile, incomes, month);
  const monthExpenses = expensesForMonth(expenses, month);
  // Las cuotas de deuda se toman de la sección Deudas para no contarlas dos veces.
  const spent = totalExpenses(monthExpenses.filter((e) => e.type !== 'Deuda'));
  const committedDebt = sum(debtsOfMonth(debts, month), (d) => d.monthlyPaymentCents);
  const available = income - spent - committedDebt;
  const daysLeft = length - day + 1;
  const usedPct = income > 0 ? Math.round(((spent + committedDebt) / income) * 100) : 0;
  const elapsedPct = Math.round((day / length) * 100);

  const status = monthStatus(income, available, usedPct <= elapsedPct);

  return {
    month,
    income,
    spent,
    committedDebt,
    available,
    daysLeft,
    perDay: available > 0 ? Math.floor(available / daysLeft) : 0,
    usedPct,
    elapsedPct,
    status,
  };
}

/** Qué tan pesadas son las cuotas frente al ingreso (porcentaje). */
function debtLevel(ratio: number): 'Excelente' | 'Saludable' | 'Alerta' | 'Crítico' {
  if (ratio <= 20) return 'Excelente';
  if (ratio <= 35) return 'Saludable';
  return ratio <= 45 ? 'Alerta' : 'Crítico';
}

export function debtMetrics(debts: Debt[], income: number) {
  const open = openDebts(debts);
  const balance = sum(open, (d) => d.balanceCents);
  const committed = sum(open, (d) => d.monthlyPaymentCents);
  const ratio = income > 0 ? (committed / income) * 100 : 0;
  return { balance, committed, ratio: Math.round(ratio), level: debtLevel(ratio) };
}

export type Strategy = 'avalancha' | 'nieve';

export function orderDebts(debts: Debt[], strategy: Strategy): Debt[] {
  return [...openDebts(debts)].sort((a, b) =>
    strategy === 'avalancha' ? b.annualRate - a.annualRate : a.balanceCents - b.balanceCents,
  );
}

const paymentOf = (d: Debt) => Math.max(d.monthlyPaymentCents, d.minimumPaymentCents);

/** Simula todas las deudas juntas: lo que libera una deuda pagada pasa a la siguiente. */
export function simulateStrategy(ordered: Debt[], extraCents = 0) {
  const items = ordered.map((d) => ({
    balance: d.balanceCents,
    rate: d.annualRate / 100 / 12,
    payment: paymentOf(d),
  }));
  const budget = sum(items, (d) => (d.balance > 0 ? d.payment : 0)) + extraCents;

  let months = 0;
  let interestTotal = 0;
  while (items.some((d) => d.balance > 0.5) && months < 600) {
    months++;
    let pool = budget;
    for (const d of items) {
      const interest = d.balance * d.rate;
      interestTotal += interest;
      d.balance += interest;
      const paid = Math.min(d.payment, d.balance, pool);
      d.balance -= paid;
      pool -= paid;
    }
    for (const d of items) {
      const paid = Math.min(d.balance, pool);
      d.balance -= paid;
      pool -= paid;
    }
  }

  return {
    months,
    interestCents: Math.round(interestTotal),
    neverPaysOff: items.some((d) => d.balance > 0.5),
  };
}

export interface AmortizationRow {
  month: number;
  interestCents: number;
  principalCents: number;
  paymentCents: number;
  balanceCents: number;
}

export function amortizationSchedule(debt: Debt, extraCents = 0) {
  const monthlyRate = debt.annualRate / 100 / 12;
  const payment = paymentOf(debt) + extraCents;
  const rows: AmortizationRow[] = [];
  let balance = debt.balanceCents;

  if (balance <= 0 || payment <= 0) return { rows, neverPaysOff: false, interestCents: 0 };
  if (monthlyRate > 0 && payment <= balance * monthlyRate) return { rows, neverPaysOff: true, interestCents: 0 };

  let interestTotal = 0;
  while (balance > 0 && rows.length < 360) {
    const interest = Math.round(balance * monthlyRate);
    const paid = Math.min(payment, balance + interest);
    balance = balance + interest - paid;
    interestTotal += interest;
    rows.push({
      month: rows.length + 1,
      interestCents: interest,
      principalCents: paid - interest,
      paymentCents: paid,
      balanceCents: balance,
    });
  }
  return { rows, neverPaysOff: balance > 0, interestCents: interestTotal };
}

/** Próximos vencimientos a partir de hoy, incluyendo el mes siguiente si ya se pagó. */
export function upcomingPayments(debts: Debt[], now: Date = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return openDebts(debts)
    .filter((d) => d.dueDay)
    .map((debt) => {
      const dateFor = (offset: number) => {
        const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
        const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        return new Date(first.getFullYear(), first.getMonth(), Math.min(debt.dueDay!, length));
      };
      const paid = debt.paidMonth === currentMonth(now);
      let due = dateFor(paid ? 1 : 0);
      const overdue = !paid && due < today;
      if (overdue) due = dateFor(0);
      const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
      return { debt, date: todayLocal(due), days, overdue };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function planAllocation(
  profile: Profile, expenses: Expense[], debts: Debt[], plan: Plan, now = new Date(), incomes: Income[] = [],
) {
  const income = monthIncome(profile, incomes, currentMonth(now));
  const month = expensesForMonth(expenses, currentMonth(now));
  const byType = (type: Expense['type']) => totalExpenses(month.filter((e) => e.type === type));
  const share = (pct: number) => Math.round((income * pct) / 100);
  const debtPayments = sum(debtsOfMonth(debts, currentMonth(now)), (d) => d.monthlyPaymentCents);
  // Los planes sin porcentaje de deudas (como 50/30/20) pagan las cuotas con la parte de ahorro.
  const debtsFromSavings = plan.debts === 0 && debtPayments > 0;
  return {
    income,
    needs: { limit: share(plan.needs), used: byType('Necesidad') },
    wants: { limit: share(plan.wants), used: byType('Deseo') },
    debts: { limit: share(plan.debts), used: debtPayments },
    debtsFromSavings,
    savings: share(plan.savings) - (debtsFromSavings ? debtPayments : 0),
  };
}

export function budgetsProgress(expenses: Expense[], budgets: Budget[], month = currentMonth()) {
  const inMonth = expensesForMonth(expenses, month);
  return budgets
    .filter((b) => b.limitCents > 0)
    .map((b) => {
      const spent = totalExpenses(inMonth.filter((e) => e.category === b.category));
      const pct = Math.round((spent / b.limitCents) * 100);
      return { ...b, spent, pct, over: spent > b.limitCents, warning: pct >= 80 };
    })
    .sort((a, b) => b.pct - a.pct);
}

/** Fugas: gastos hormiga, suscripciones repetidas y mucha comida fuera (mismas reglas que la web). */
export function detectLeaks(expenses: Expense[]) {
  const group = (items: Expense[], title: string, cut: number) => {
    const total = totalExpenses(items);
    return { title, total, cutPct: cut, saving: Math.round((total * cut) / 100) };
  };
  const leaks: ReturnType<typeof group>[] = [];

  const small = expenses.filter((e) => e.isLeak || e.category.includes('Hormiga'));
  if (totalExpenses(small) > 0) leaks.push(group(small, 'Gastos hormiga', 60));

  const subs = expenses.filter((e) => e.category.includes('Suscripciones'));
  if (subs.length >= 2) leaks.push(group(subs, 'Suscripciones', 40));

  const delivery = expenses.filter((e) => e.category.includes('Restaurantes'));
  if (totalExpenses(delivery) > 7000) leaks.push(group(delivery, 'Comida fuera', 50));

  return leaks;
}
