// Avisos de pago y de ahorro: son notificaciones locales, programadas en el propio teléfono. No hay servidor.
import * as Notifications from 'expo-notifications';
import type { Repository } from '../data/repository';
import { goalReminders, paymentReminders, type GoalReminder, type PaymentReminder } from '../domain/reminders';

const CHANNEL = 'pagos';
const GOALS_CHANNEL = 'ahorro';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

async function prepareChannels() {
  const importance = Notifications.AndroidImportance.DEFAULT;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Pagos que vencen', importance });
  await Notifications.setNotificationChannelAsync(GOALS_CHANNEL, { name: 'Metas de ahorro', importance });
}

export async function allowReminders(): Promise<boolean> {
  await prepareChannels(); // Android 13 pide permiso solo si ya existe un canal
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function schedulePayments(reminders: PaymentReminder[]) {
  for (const reminder of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Mañana vence un pago', body: reminder.name },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: CHANNEL },
    });
  }
}

async function scheduleGoals(reminders: GoalReminder[]) {
  for (const { name, hour, minute } of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: '¿Apartaste algo hoy?', body: `Tu meta: ${name}` },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: GOALS_CHANNEL },
    });
  }
}

let queue: Promise<void> = Promise.resolve();

/** Vuelve a programar todos los avisos a partir de lo guardado, de todos los perfiles. */
export function syncReminders(repo: Repository): Promise<void> {
  queue = queue
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      const all = <K extends 'debts' | 'goals'>(table: K) => repo.profiles().flatMap((p) => repo.list(table, p.id));
      // Cada meta tiene su propio interruptor; el de Ajustes es solo para los pagos.
      const goals = goalReminders(all('goals'));
      const payments = repo.setting('reminders') === 'on' ? paymentReminders(all('debts')) : [];
      if (!goals.length && !payments.length) return;
      await prepareChannels();
      await scheduleGoals(goals);
      await schedulePayments(payments);
    })
    .catch((error) => console.warn('No se pudieron programar los avisos', error));
  return queue;
}
