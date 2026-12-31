import { Redirect, router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { currentMonth, MONTHS, todayLocal } from '../../domain/dates';
import { debtMetrics, debtsOfMonth, monthSummary } from '../../domain/finance';
import { formatMoney } from '../../domain/money';
import { addDays, needsBackupReminder } from '../../domain/reminders';
import { exportBackup } from '../../services/backup';
import { useStore } from '../../state/store';
import { AddExpenseButton } from '../../ui/AddButton';
import { Bar, Button, Empty, Row, Screen, SectionTitle, T, useStyles } from '../../ui/components';
import { useColors } from '../../ui/ThemeContext';

const MESSAGES = {
  'sin-ingreso': 'Anota tu sueldo para saber cuánto puedes gastar.',
  bien: 'Vas bien. Gastas más lento de lo que avanza el mes.',
  rapido: 'Cuidado. Gastas más rápido de lo que avanza el mes.',
  excedido: 'Este mes ya comprometiste más de lo que ganas.',
};

export default function Home() {
  const { profile, expenses, debts, goals, incomes, repo, change } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const s = monthSummary(profile, expenses, debts, new Date(), incomes);
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const month = currentMonth();
  const open = debtsOfMonth(debts, month);
  const calm = s.status === 'bien' || s.status === 'sin-ingreso';
  const period = s.daysLeft === 1 ? 'hoy' : `los ${s.daysLeft} días que quedan`;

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
          <T size={19} color={colors.onHeader} style={{ marginTop: 8 }}>Puedes gastar al día</T>
          <T w="700" size={88} color={colors.onHeader} numberOfLines={1} adjustsFontSizeToFit>{money(s.perDay)}</T>
          <T size={16} color={colors.onHeader}>
            {s.available >= 0
              ? `Tienes ${money(s.available)} para ${period}`
              : `Te faltan ${money(-s.available)} este mes`}
          </T>
          <View style={{ marginTop: 16, gap: 12 }}>
            {[
              { label: 'Mes transcurrido', pct: s.elapsedPct, color: colors.onHeader },
              { label: 'Ingreso usado', pct: s.usedPct, color: colors.lime },
            ].map((item) => (
              <View key={item.label} style={{ gap: 5 }}>
                <Row>
                  <T w="500" size={14} color={colors.onHeader}>{item.label}</T>
                  <T w="500" size={14} color={colors.onHeader}>{item.pct}%</T>
                </Row>
                <Bar pct={item.pct} color={item.color} track={colors.headerTrack} height={12} />
              </View>
            ))}
          </View>
        </>
      }
    >
      <Pressable
        disabled={s.status !== 'sin-ingreso'}
        onPress={() => router.push('/ajustes')}
        style={{
          padding: 14, borderRadius: 20,
          backgroundColor: calm ? colors.lime : colors.dangerSoft,
        }}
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

      <SectionTitle title="Deudas" right={<T color={colors.muted}>{money(debtMetrics(debts, s.income).balance)} en total</T>} />
      {open.length === 0 ? <Empty text="No tienes deudas anotadas." /> : null}
      {open.map((debt) => {
        const paid = debt.paidMonth === month;
        const due = debt.dueDay ? ` vencen el ${debt.dueDay}` : ' por pagar';
        return (
          <Pressable key={debt.id} onPress={() => router.push('/deudas')}>
            <Row style={{ padding: 14, borderRadius: 20, backgroundColor: paid ? colors.surface : colors.dangerSoft }}>
              <View style={{ flex: 1 }}>
                <T w="600">{debt.name}</T>
                <T size={13}>
                  {paid ? `Pagada en ${MONTHS[Number(month.slice(5, 7)) - 1]}` : `${money(debt.monthlyPaymentCents)}${due}`}
                </T>
              </View>
              <T w="600" size={18}>{money(debt.balanceCents)}</T>
            </Row>
          </Pressable>
        );
      })}
    </Screen>
  );
}
