// Avisos de pago: son notificaciones locales, programadas en el propio teléfono. No hay servidor.
import * as Notifications from 'expo-notifications';
import type { Repository } from '../data/repository';
import { paymentReminders } from '../domain/reminders';

const CHANNEL = 'pagos';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

const prepareChannel = () =>
  Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Pagos que vencen', importance: Notifications.AndroidImportance.DEFAULT,
  });

export async function allowReminders(): Promise<boolean> {
  await prepareChannel(); // Android 13 pide permiso solo si ya existe un canal
  return (await Notifications.requestPermissionsAsync()).granted;
}

let queue: Promise<void> = Promise.resolve();

/** Vuelve a programar todos los avisos a partir de lo guardado, de todos los perfiles. */
export function syncReminders(repo: Repository): Promise<void> {
  queue = queue
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (repo.setting('reminders') !== 'on') return;
      await prepareChannel();
      const debts = repo.profiles().flatMap((p) => repo.list('debts', p.id));
      for (const reminder of paymentReminders(debts)) {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Mañana vence un pago', body: reminder.name },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: CHANNEL },
        });
      }
    })
    .catch((error) => console.warn('No se pudieron programar los avisos', error));
  return queue;
}
