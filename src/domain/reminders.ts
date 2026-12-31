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

const hourAndMinute = (time: string) => ({ hour: Number(time.slice(0, 2)), minute: Number(time.slice(3, 5)) });

export interface GoalReminder {
  name: string;
  hour: number;
  minute: number;
}

export function goalReminders(goals: Goal[]): GoalReminder[] {
  return goals.flatMap((goal) => {
    const time = activeReminder(goal);
    return time ? [{ name: goal.name, ...hourAndMinute(time) }] : [];
  });
}

export interface DailyReminderSettings {
  hour: number;
  minute: number;
  /** No avisar el día en que ya se anotó algo. */
  onlyIfEmpty: boolean;
  /** Último día (YYYY-MM-DD) en que se anotó algo. */
  lastEntry: string | null;
}

/** Momentos en que toca recordar anotar los gastos, para los próximos `days` días. */
export function dailyReminders(settings: DailyReminderSettings, now: Date = new Date(), days = 30): Date[] {
  const dates = Array.from({ length: days }, (_, offset) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, settings.hour, settings.minute));
  return dates.filter((at) => at > now && !(settings.onlyIfEmpty && settings.lastEntry === todayLocal(at)));
}

/** "20:00" como se dice en el teléfono: "8:00 p. m.". */
export function timeLabel(hour: number, minute: number): string {
  const suffix = hour < 12 ? 'a. m.' : 'p. m.';
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** Igual que `timeLabel`, para una hora guardada como "HH:MM". */
export function savedTimeLabel(time: string): string {
  const { hour, minute } = hourAndMinute(time);
  return timeLabel(hour, minute);
}
