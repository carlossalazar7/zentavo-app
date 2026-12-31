// Avisos: son notificaciones locales, programadas en el propio teléfono. No hay servidor.
import * as Notifications from 'expo-notifications';
import type { Repository } from '../data/repository';
import { dailyReminders, goalReminders, paymentReminders, type GoalReminder } from '../domain/reminders';

const CHANNEL = 'pagos';
const DAILY_CHANNEL = 'diario';
const GOALS_CHANNEL = 'ahorro';

export const DAILY_TEXT = { title: '¿Qué gastaste hoy?', body: 'Anótalo en un momento antes de que se te olvide.' };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

async function prepareChannels() {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Pagos que vencen', importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync(DAILY_CHANNEL, {
    name: 'Recordatorio diario', importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync(GOALS_CHANNEL, {
    name: 'Metas de ahorro', importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function allowReminders(): Promise<boolean> {
  await prepareChannels(); // Android 13 pide permiso solo si ya existe un canal
  return (await Notifications.requestPermissionsAsync()).granted;
}

export function dailySettings(repo: Repository) {
  const [hour = 20, minute = 0] = (repo.setting('daily_time') ?? '20:00').split(':').map(Number);
  return {
    enabled: repo.setting('daily') === 'on',
    hour,
    minute,
    onlyIfEmpty: repo.setting('daily_only_empty') !== 'off',
    lastEntry: repo.setting('last_entry'),
  };
}

const dateTrigger = (date: Date, channelId: string) =>
  ({ type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId }) as const;

async function schedulePayments(repo: Repository) {
  const debts = repo.profiles().flatMap((p) => repo.list('debts', p.id));
  for (const reminder of paymentReminders(debts)) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Mañana vence un pago', body: reminder.name },
      trigger: dateTrigger(reminder.at, CHANNEL),
    });
  }
}

async function scheduleDaily(repo: Repository) {
  const content = { ...DAILY_TEXT, data: { screen: 'anotar' } };
  const settings = dailySettings(repo);
  // Sin condiciones, un aviso que se repite solo. Con la condición, uno por día para poder saltarse el de hoy.
  if (!settings.onlyIfEmpty) {
    await Notifications.scheduleNotificationAsync({
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: settings.hour, minute: settings.minute, channelId: DAILY_CHANNEL,
      },
    });
    return;
  }
  for (const date of dailyReminders(settings)) {
    await Notifications.scheduleNotificationAsync({ content, trigger: dateTrigger(date, DAILY_CHANNEL) });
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
      const payments = repo.setting('reminders') === 'on';
      const daily = repo.setting('daily') === 'on';
      // Cada meta tiene su propio interruptor, aparte de los de la pantalla de avisos.
      const goals = goalReminders(repo.profiles().flatMap((p) => repo.list('goals', p.id)));
      if (!payments && !daily && !goals.length) return;
      await prepareChannels();
      if (payments) await schedulePayments(repo);
      if (daily) await scheduleDaily(repo);
      await scheduleGoals(goals);
    })
    .catch((error) => console.warn('No se pudieron programar los avisos', error));
  return queue;
}
