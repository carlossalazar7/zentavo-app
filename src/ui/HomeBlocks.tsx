// Los bloques de Inicio, debajo de "Puedes gastar al día".
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { shortName } from '../domain/categories';
import { currentMonth, todayLocal } from '../domain/dates';
import { budgetsProgress } from '../domain/finance';
import { dueText, latestMoves, nearestGoal, quickExpenses, relativeDay, upcomingCharges, weekSpending } from '../domain/home';
import { formatMoney } from '../domain/money';
import type { Expense } from '../domain/types';
import { useStore } from '../state/store';
import { Bar, Button, Empty, Row, SectionTitle, T, useStyles } from './components';
import { useColors } from './ThemeContext';

function useMoney() {
  const { profile } = useStore();
  return (cents: number) => formatMoney(cents, profile.currencySymbol);
}

export function QuickAdd() {
  const { profile, expenses, change } = useStore();
  const colors = useColors();
  const money = useMoney();
  const [added, setAdded] = useState<{ id: string; profileId: string; text: string } | null>(null);
  const options = quickExpenses(expenses, todayLocal());
  const shown = added?.profileId === profile.id ? added : null;

  function repeat(expense: Expense) {
    change((r) => {
      const id = r.newId();
      r.save('expenses', { ...expense, id, date: todayLocal(), notes: '', endMonth: null });
      r.setSetting('last_entry', todayLocal());
      setAdded({ id, profileId: profile.id, text: `${expense.title}, ${money(expense.amountCents)}` });
    });
  }

  function undo(id: string) {
    change((r) => r.remove('expenses', id));
    setAdded(null);
  }

  return (
    <>
      <SectionTitle title="Anota en un toque" />
      {options.length === 0 ? <Empty text="Cuando repitas un gasto, aparecerá aquí como botón." /> : null}
      {options.length ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {options.map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={`Anotar ${e.title}, ${money(e.amountCents)}`}
              onPress={() => repeat(e)}
              style={({ pressed }) => ({
                flex: 1, minHeight: 66, padding: 8, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
                backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1,
              })}
            >
              <T size={14} numberOfLines={1}>{e.title}</T>
              <T w="700" size={18} numberOfLines={1} adjustsFontSizeToFit>{money(e.amountCents)}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      {shown ? (
        <Row>
          <T size={14} color={colors.muted} style={{ flex: 1 }}>Anotado hoy: {shown.text}</T>
          <Button label="Deshacer" variant="link" size={14} onPress={() => undo(shown.id)} />
        </Row>
      ) : null}
    </>
  );
}

export function UpcomingCharges() {
  const { expenses, debts } = useStore();
  const colors = useColors();
  const money = useMoney();
  const charges = upcomingCharges(expenses, debts);
  const today = todayLocal();
  return (
    <>
      <SectionTitle title="Próximos pagos" right={<Button label="Ver agenda" variant="link" size={14} onPress={() => router.navigate('/agenda')} />} />
      {charges.length === 0 ? <Empty text="No tienes pagos fijos ni cuotas en los próximos días." /> : null}
      {charges.map((charge) => (
        <Pressable
          key={charge.key} accessibilityRole="button"
          onPress={() => router.navigate(charge.debt ? '/deudas' : '/agenda')}
        >
          <Row style={{ padding: 14, borderRadius: 20, backgroundColor: charge.overdue || charge.days <= 3 ? colors.dangerSoft : colors.surface }}>
            <View style={{ flex: 1 }}>
              <T w="600">{charge.title}</T>
              <T size={13}>{dueText(charge, today)}</T>
            </View>
            <T w="600" size={18}>{money(charge.amountCents)}</T>
          </Row>
        </Pressable>
      ))}
    </>
  );
}

export function BudgetLimits() {
  const { expenses, budgets } = useStore();
  const colors = useColors();
  const money = useMoney();
  const rows = budgetsProgress(expenses, budgets, currentMonth()).slice(0, 3);
  return (
    <>
      <SectionTitle title="Topes del mes" right={<Button label={rows.length ? 'Editar' : 'Poner topes'} variant="link" size={14} onPress={() => router.push('/topes')} />} />
      {rows.length === 0 ? <Empty text="Pon un tope por categoría para saber cuándo frenar." /> : null}
      {rows.map((b) => (
        <View key={b.id} style={{ gap: 4 }}>
          <Row>
            <T>{shortName(b.category)}</T>
            <T w={b.warning ? '600' : '400'} color={b.warning ? colors.danger : colors.text}>{money(b.spent)} de {money(b.limitCents)}</T>
          </Row>
          <Bar pct={b.pct} color={b.warning ? colors.pink : colors.accent} />
        </View>
      ))}
    </>
  );
}

const WEEK_LETTERS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const BAR_HEIGHT = 66;

export function WeekChart() {
  const { expenses } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const money = useMoney();
  const week = weekSpending(expenses, todayLocal());
  const top = Math.max(...week.days, 1);
  const difference = week.total - week.lastWeek;
  let comparison = '.';
  if (week.lastWeek > 0) {
    const direction = difference < 0 ? 'menos' : 'más';
    const changed = `, ${money(Math.abs(difference))} ${direction} que la pasada a esta altura.`;
    comparison = difference === 0 ? ', igual que la pasada a esta altura.' : changed;
  }
  const spoken = week.days.slice(0, week.today + 1).map((cents, i) => `${WEEK_LETTERS[i]} ${money(cents)}`).join(', ');
  return (
    <>
      <SectionTitle title="Tu semana" />
      <View style={[styles.card, { backgroundColor: colors.lime }]}>
        <T w="600" size={16} color={colors.onLime}>Llevas {money(week.total)} esta semana{comparison}</T>
        <View accessible accessibilityLabel={`Gasto por día: ${spoken}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: BAR_HEIGHT + 20 }}>
          {week.days.map((cents, i) => (
            <View key={WEEK_LETTERS[i]} style={{ flex: 1, alignItems: 'stretch', gap: 4 }}>
              <View style={{ height: Math.max(6, (cents / top) * BAR_HEIGHT), borderRadius: cents ? 8 : 3, backgroundColor: cents ? colors.onLime : 'rgba(35, 26, 69, 0.18)' }} />
              <T w={i === week.today ? '700' : '400'} size={13} color={colors.onLime} style={{ textAlign: 'center' }}>{WEEK_LETTERS[i]}</T>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

export function LatestMoves() {
  const { expenses, incomes } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const money = useMoney();
  const today = todayLocal();
  const moves = latestMoves(expenses, incomes, today);
  return (
    <>
      <SectionTitle title="Lo último que anotaste" right={<Button label="Ver gastos" variant="link" size={14} onPress={() => router.navigate('/gastos')} />} />
      {moves.length === 0 ? <Empty text="Todavía no hay nada anotado." /> : null}
      <View>
        {moves.map((move) => (
          <Pressable
            key={move.key} accessibilityRole="button" style={styles.listRow}
            onPress={() => router.push(move.income ? `/ingreso?id=${move.key}` : `/anotar?id=${move.key}`)}
          >
            <View style={{ flex: 1 }}>
              <T w="600">{move.title}</T>
              <T size={13} color={colors.muted}>{relativeDay(move.date, today)}</T>
            </View>
            <T w="600" color={move.income ? colors.accent : colors.text}>{move.income ? '+ ' : ''}{money(move.amountCents)}</T>
          </Pressable>
        ))}
      </View>
    </>
  );
}

export function GoalHighlight() {
  const { goals } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const money = useMoney();
  const goal = nearestGoal(goals);
  const none = goals.length ? '¡Cumpliste tus metas! Crea otra en Ahorro.' : 'Crea tu primera meta en Ahorro.';
  return (
    <>
      <SectionTitle title="Tu meta más cercana" right={<Button label="Ver ahorro" variant="link" size={14} onPress={() => router.navigate('/ahorro')} />} />
      {goal ? null : <Empty text={none} />}
      {goal ? (
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/ahorro')} style={styles.card}>
          <Row>
            <T w="600" style={{ flex: 1 }}>{goal.name}</T>
            <T w="600">{money(goal.currentCents)} de {money(goal.targetCents)}</T>
          </Row>
          <Bar pct={(goal.currentCents / goal.targetCents) * 100} track={colors.bg} height={12} />
          <T size={14} color={colors.muted}>Te faltan {money(goal.targetCents - goal.currentCents)}</T>
        </Pressable>
      ) : null}
    </>
  );
}
