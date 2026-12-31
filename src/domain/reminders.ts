// Cuándo avisar: copia de seguridad, pagos que se acercan y metas de ahorro.
import { daysInMonth, shiftMonth, currentMonth, todayLocal } from './dates';
import type { Debt, Goal } from './types';

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Recordar la copia cuando ya hay datos que perder y la última tiene 30 días o más. */
export function needsBackupReminder({ today, lastBackup, snoozedUntil, records }: {
  today: string; lastBackup: string | null; snoozedUntil: string | null; records: number;
}): boolean {
  if (records < 10) return false;
  if (snoozedUntil && today < snoozedUntil) return false;
  return !lastBackup || daysBetween(lastBackup, today) >= 30;
}

export interface PaymentReminder {
  debtId: string;
  name: string;
  at: Date;
}

/** Un aviso a las 9:00 del día anterior a cada vencimiento, para los próximos meses. */
export function paymentReminders(debts: Debt[], now: Date = new Date(), months = 3): PaymentReminder[] {
  const thisMonth = currentMonth(now);
  const reminders: PaymentReminder[] = [];
  for (const debt of debts) {
    if (!debt.dueDay || debt.balanceCents <= 0) continue;
    // Se mira un mes más: el aviso de un pago del día 1 cae en el mes anterior.
    for (let offset = 0; offset <= months; offset++) {
      const month = shiftMonth(thisMonth, offset);
      if (debt.paidMonth === month) continue;
      const day = Math.min(debt.dueDay, daysInMonth(month));
      const due = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, day);
      const at = new Date(due.getFullYear(), due.getMonth(), due.getDate() - 1, 9, 0);
      if (at > now && todayLocal(at) < `${shiftMonth(thisMonth, months)}-01`) {
        reminders.push({ debtId: debt.id, name: debt.name, at });
      }
    }
  }
  return reminders.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Horas que se pueden elegir para el aviso diario de una meta. */
export const GOAL_REMINDER_TIMES = ['07:00', '09:00', '12:00', '18:00', '20:00', '21:00'];

/** La hora del aviso diario, o null si la meta no lo lleva o ya se cumplió. */
export const activeReminder = (goal: Goal): string | null =>
  goal.currentCents < goal.targetCents ? goal.reminderTime ?? null : null;

export interface GoalReminder {
  name: string;
  hour: number;
  minute: number;
}

export function goalReminders(goals: Goal[]): GoalReminder[] {
  return goals.flatMap((goal) => {
    const time = activeReminder(goal);
    return time ? [{ name: goal.name, hour: Number(time.slice(0, 2)), minute: Number(time.slice(3, 5)) }] : [];
  });
}
