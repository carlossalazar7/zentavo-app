// La Agenda: qué día se cobra, qué día se paga y cuándo se gastó.
import { currentMonth, repeats } from './dates';
import { datedExpenses, dayOfMonth, payDatesBetween, paycheck, paySchedule } from './paydays';
import type { Debt, Deposit, Expense, Income, PayFrequency, Profile } from './types';

export type AgendaKind = 'cobro' | 'ingreso' | 'pago' | 'gasto' | 'ahorro';

export interface AgendaItem {
  key: string;
  kind: AgendaKind;
  date: string;
  title: string;
  amountCents: number;
}

const PAY_NAMES: Record<PayFrequency, string> = { Mensual: 'Sueldo', Quincenal: 'Quincena', Semanal: 'Pago semanal' };

export function monthAgenda({ profile, expenses, debts, incomes, deposits }: {
  profile: Profile; expenses: Expense[]; debts: Debt[]; incomes: Income[]; deposits: Deposit[];
}, month: string, now: Date = new Date()) {
  const schedule = paySchedule(profile);
  const items: AgendaItem[] = payDatesBetween(schedule, `${month}-01`, dayOfMonth(month, 31)).map((date) => ({
    key: `cobro-${date}`, kind: 'cobro', date, title: PAY_NAMES[schedule.frequency], amountCents: paycheck(profile),
  }));

  for (const debt of debts) {
    const paid = debt.paidMonth === month;
    // De meses pasados solo se sabe lo que quedó marcado como pagado.
    const pending = debt.balanceCents > 0 && month >= currentMonth(now);
    if (!debt.dueDay || !(paid || pending)) continue;
    items.push({
      key: debt.id, kind: 'pago', date: dayOfMonth(month, debt.dueDay),
      title: paid ? `${debt.name} (pagada)` : debt.name, amountCents: debt.monthlyPaymentCents,
    });
  }

  for (const e of datedExpenses(expenses, month)) {
    if (e.type === 'Deuda') continue;
    items.push({ key: e.id, kind: repeats(e) ? 'pago' : 'gasto', date: e.date, title: e.title, amountCents: e.amountCents });
  }
  for (const i of incomes.filter((i) => i.date.startsWith(month))) {
    items.push({ key: i.id, kind: 'ingreso', date: i.date, title: i.title, amountCents: i.amountCents });
  }
  for (const d of deposits.filter((d) => d.date.startsWith(month))) {
    items.push({ key: d.id, kind: 'ahorro', date: d.date, title: 'Abono a una meta', amountCents: d.amountCents });
  }

  const total = (...kinds: AgendaKind[]) =>
    items.filter((i) => kinds.includes(i.kind)).reduce((sum, i) => sum + i.amountCents, 0);
  return { items, incoming: total('cobro', 'ingreso'), fixed: total('pago') };
}
