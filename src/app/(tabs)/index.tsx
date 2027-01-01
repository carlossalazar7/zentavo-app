import { Redirect, router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { addDays, longDate, MONTHS, todayLocal } from '../../domain/dates';
import { weekdayName } from '../../domain/home';
import { formatMoney } from '../../domain/money';
import { periodSummary } from '../../domain/paydays';
import { needsBackupReminder } from '../../domain/reminders';
import { exportBackup } from '../../services/backup';
import { useStore } from '../../state/store';
import { AddExpenseButton } from '../../ui/AddButton';
import { Bar, Button, Row, Screen, T, useStyles } from '../../ui/components';
import { BudgetLimits, GoalHighlight, LatestMoves, QuickAdd, UpcomingCharges, WeekChart } from '../../ui/HomeBlocks';
import { useColors } from '../../ui/ThemeContext';

const MESSAGES = {
  'sin-ingreso': 'Anota tu sueldo para saber cuánto puedes gastar.',
  bien: 'Vas bien. Gastas más lento de lo que pasan los días.',
  rapido: 'Cuidado. Gastas más rápido de lo que pasan los días.',
  excedido: 'Lo que tienes que pagar es más de lo que te llegó.',
};

/** "Cobras mañana" o "Cobras el viernes 15". Con pago mensual la fecha puede quedar lejos: se dice el mes. */
function nextPayText(next: string, today: string): string {
  if (next === addDays(today, 1)) return 'Cobras mañana';
  const day = Number(next.slice(8, 10));
  if (next <= addDays(today, 7)) return `Cobras el ${weekdayName(next)} ${day}`;
  return `Cobras el ${day} de ${MONTHS[Number(next.slice(5, 7)) - 1]}`;
}

export default function Home() {
  const { profile, expenses, debts, goals, incomes, deposits, repo, change } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const s = periodSummary({ profile, expenses, debts, incomes, deposits });
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const calm = s.status === 'bien' || s.status === 'sin-ingreso';
  const days = s.daysLeft === 1 ? '1 día' : `${s.daysLeft} días`;

  const empty = !profile.salaryCents && expenses.length === 0 && debts.length === 0 && incomes.length === 0;
  if (empty && repo.setting('onboarded') !== 'yes') return <Redirect href="/bienvenida" />;

  const remindBackup = needsBackupReminder({
    today: todayLocal(),
    lastBackup: repo.setting('last_backup'),
    snoozedUntil: repo.setting('backup_snooze'),
    records: expenses.length + debts.length + goals.length + incomes.length,
  });

  return (
    <Screen
      footer={<AddExpenseButton withIncome />}
      header={
        <>
          <Row>
            <T w="700" size={22} color={colors.onHeader}>Zentavo</T>
            <Button label={profile.name} variant="header" size={14} onPress={() => router.push('/ajustes')} />
          </Row>
          <T size={18} color={colors.onHeader} style={{ marginTop: 8 }}>
            Puedes gastar al día hasta tu {s.frequency === 'Quincenal' ? 'quincena' : 'próximo pago'}
          </T>
          <T w="700" size={76} color={colors.onHeader} numberOfLines={1} adjustsFontSizeToFit>{money(s.perDay)}</T>
          <T size={16} color={colors.onHeader}>
            {s.available >= 0 ? `Te quedan ${money(s.available)} para ${days}` : `Te faltan ${money(-s.available)} para llegar a tu pago`}
          </T>
          <Row style={{ marginTop: 12 }}>
            <T w="500" size={14} color={colors.onHeader}>Hoy, {longDate(s.today).replace(/ de \d{4}$/, '')}</T>
            <T w="500" size={14} color={colors.onHeader}>{nextPayText(s.next, s.today)}</T>
          </Row>
          <View accessible accessibilityLabel={`Ha pasado el ${s.elapsedPct}% del tiempo hasta tu próximo pago`}>
            <Bar pct={s.elapsedPct} color={colors.lime} track={colors.headerTrack} height={12} />
          </View>
        </>
      }
    >
      <Pressable
        disabled={s.status !== 'sin-ingreso'}
        onPress={() => router.push('/ajustes')}
        style={{ padding: 14, borderRadius: 20, backgroundColor: calm ? colors.lime : colors.dangerSoft }}
      >
        <T w="600" size={16} color={calm ? colors.onLime : colors.text}>{MESSAGES[s.status]}</T>
      </Pressable>

      {remindBackup ? (
        <View style={styles.card}>
          <T w="600" size={16}>Guarda una copia de tus datos</T>
          <T size={14} color={colors.muted}>Solo están en este teléfono. Si lo pierdes, se pierden con él.</T>
          <Row>
            <Button label="Guardar copia" variant="violet" size={14} style={{ flex: 1 }} onPress={() => exportBackup(repo, change)} />
            <Button label="Ahora no" variant="outline" size={14} style={{ flex: 1 }} onPress={() => change((r) => r.setSetting('backup_snooze', addDays(todayLocal(), 7)))} />
          </Row>
        </View>
      ) : null}

      <QuickAdd />
      <UpcomingCharges />
      <BudgetLimits />
      <WeekChart />
      <LatestMoves />
      <GoalHighlight />
    </Screen>
  );
}
