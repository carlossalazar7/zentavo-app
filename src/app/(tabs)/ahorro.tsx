import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { currentMonth, monthName, shortDate, todayLocal } from '../../domain/dates';
import { formatMoney } from '../../domain/money';
import { activeReminder, savedTimeLabel } from '../../domain/reminders';
import { estimatedFinish, savedInMonth, totalSaved } from '../../domain/savings';
import type { Deposit, Goal } from '../../domain/types';
import { useStore } from '../../state/store';
import { Bar, Button, Empty, HeaderTitle, Row, Screen, SectionTitle, T, useStyles } from '../../ui/components';
import { useColors } from '../../ui/ThemeContext';

export default function Savings() {
  const { profile, goals, deposits } = useStore();
  const colors = useColors();
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const month = currentMonth();
  const thisMonth = savedInMonth(deposits, month);

  return (
    <Screen
      header={
        <>
          <HeaderTitle title="Tu ahorro" />
          <T w="700" size={56} color={colors.onHeader} numberOfLines={1} adjustsFontSizeToFit>{money(totalSaved(goals))}</T>
          <T color={colors.onHeader}>
            {thisMonth ? `Apartaste ${money(thisMonth)} en ${monthName(month).toLowerCase()}` : `Todavía no has apartado nada en ${monthName(month).toLowerCase()}`}
          </T>
        </>
      }
    >
      {goals.length === 0 ? <Empty text="Empieza por un fondo de emergencia. Crea tu primera meta." /> : null}
      {goals.map((goal) => <GoalCard key={goal.id} goal={goal} />)}
      <Button label="+ Nueva meta" variant="outline" onPress={() => router.push('/meta')} />
      <History />
    </Screen>
  );
}

function GoalCard({ goal }: Readonly<{ goal: Goal }>) {
  const { profile, deposits } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const pct = goal.targetCents ? Math.floor((goal.currentCents / goal.targetCents) * 100) : 0;
  const done = goal.currentCents >= goal.targetCents;
  const finish = estimatedFinish(goal, deposits, todayLocal());
  const reminder = activeReminder(goal);

  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Editar la meta ${goal.name}`} onPress={() => router.push(`/meta?id=${goal.id}`)} style={{ gap: 8 }}>
        <Row>
          <T w="600" size={17} style={{ flex: 1 }}>{goal.name}</T>
          <T w="600">{pct}%</T>
        </Row>
        <Bar pct={pct} track={colors.bg} height={14} />
      </Pressable>
      <Row>
        <View style={{ flex: 1 }}>
          <T size={14}>{money(goal.currentCents)} de {money(goal.targetCents)}</T>
          {done ? <T w="600" size={14}>¡Meta cumplida!</T> : null}
          {finish ? <T size={13} color={colors.muted}>A este ritmo llegas en {finish}</T> : null}
          {reminder ? <T size={13} color={colors.muted}>Aviso diario: {savedTimeLabel(reminder)}</T> : null}
        </View>
        <Button label="+ Abonar" onPress={() => router.push(`/apartar?meta=${goal.id}`)} />
      </Row>
    </View>
  );
}

function History() {
  const { profile, goals, deposits, change } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const [all, setAll] = useState(false);
  if (deposits.length === 0) return null;
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const name = (deposit: Deposit) => goals.find((g) => g.id === deposit.goalId)?.name ?? 'Meta';

  function confirmRemove(deposit: Deposit) {
    Alert.alert('¿Quitar este abono?', `${money(deposit.amountCents)} saldrán de ${name(deposit)}.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Quitar', style: 'destructive', onPress: () => change((r) => r.removeDeposit(deposit)) },
    ]);
  }

  return (
    <>
      <SectionTitle title="Lo que has apartado" />
      <View>
        {(all ? deposits : deposits.slice(0, 8)).map((d) => (
          <Pressable key={d.id} accessibilityRole="button" accessibilityHint="Toca para quitarlo" style={styles.listRow} onPress={() => confirmRemove(d)}>
            <T style={{ flex: 1 }}>{shortDate(d.date)}, {name(d)}</T>
            <T w="600" color={colors.accent}>+ {money(d.amountCents)}</T>
          </Pressable>
        ))}
      </View>
      {deposits.length > 8 ? <Button label={all ? 'Ver menos' : 'Ver todos'} variant="link" onPress={() => setAll(!all)} /> : null}
    </>
  );
}
