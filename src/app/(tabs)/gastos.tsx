import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { shortName } from '../../domain/categories';
import { expensesToCsv } from '../../domain/csv';
import { currentMonth, expensesForMonth, monthName, shiftMonth, shortDate } from '../../domain/dates';
import { budgetsProgress, totalExpenses } from '../../domain/finance';
import { formatMoney } from '../../domain/money';
import { aiEnabled } from '../../services/api';
import { shareText } from '../../services/files';
import { useStore } from '../../state/store';
import { AddExpenseButton } from '../../ui/AddButton';
import { Bar, Button, Chip, Empty, Field, Row, Screen, SectionTitle, styles, T } from '../../ui/components';
import { colors } from '../../ui/theme';

type Filter = 'todos' | 'cuotas' | 'recurrentes';

export default function Expenses() {
  const { profile, expenses, budgets } = useStore();
  const [month, setMonth] = useState(currentMonth());
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('todos');
  const [showAll, setShowAll] = useState(false);
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);

  const inMonth = expensesForMonth(expenses, month).sort((a, b) => b.date.localeCompare(a.date));
  const visible = inMonth.filter(
    (e) =>
      (filter === 'todos' || (filter === 'cuotas' ? e.totalInstallments : e.isRecurring)) &&
      `${e.title} ${e.category} ${e.notes}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const shown = showAll ? visible : visible.slice(0, 8);

  const download = () =>
    shareText(`zentavo-${month}.csv`, expensesToCsv(visible), 'text/csv').catch(() =>
      Alert.alert('No se pudo compartir', 'Intenta de nuevo.'),
    );

  return (
    <Screen
      footer={<AddExpenseButton />}
      header={
        <>
          <Row>
            <T w="600" size={24} color={colors.white}>Gastos</T>
            <Row>
              <Button label="‹" variant="header" onPress={() => setMonth(shiftMonth(month, -1))} />
              <T w="600" color={colors.white}>{monthName(month)} {month.slice(0, 4)}</T>
              <Button label="›" variant="header" disabled={month >= currentMonth()} onPress={() => setMonth(shiftMonth(month, 1))} />
            </Row>
          </Row>
          <T w="700" size={56} color={colors.white}>{money(totalExpenses(inMonth.filter((e) => e.type !== 'Deuda')))}</T>
          <T color={colors.white}>Sin contar las cuotas de deudas</T>
        </>
      }
    >
      {aiEnabled ? (
        <View style={styles.card}>
          <T w="600" size={17}>Anota más rápido</T>
          <Row>
            <Button label="Escribir con IA" variant="violet" style={{ flex: 1 }} onPress={() => router.push('/anotar?modo=ia')} />
            <Button label="Escanear ticket" variant="outline" style={{ flex: 1 }} onPress={() => router.push('/anotar?modo=ticket')} />
          </Row>
        </View>
      ) : null}

      <SectionTitle title="Presupuestos" right={<Button label="Editar topes" variant="link" onPress={() => router.push('/topes')} />} />
      {budgets.length === 0 ? <Empty text="Pon un tope por categoría para saber cuándo frenar." /> : null}
      {budgetsProgress(expenses, budgets, month).map((b) => (
        <View key={b.id} style={{ gap: 4 }}>
          <Row>
            <T>{shortName(b.category)}</T>
            <T w={b.warning ? '600' : '400'} color={b.warning ? colors.red : colors.ink}>
              {money(b.spent)} de {money(b.limitCents)}
            </T>
          </Row>
          <Bar pct={b.pct} color={b.warning ? colors.pink : colors.violet} />
        </View>
      ))}

      <Field placeholder="Buscar gasto o comercio" value={query} onChangeText={setQuery} />
      <Row style={{ justifyContent: 'flex-start' }}>
        {([['todos', 'Todos'], ['cuotas', 'En cuotas'], ['recurrentes', 'Recurrentes']] as const).map(([value, label]) => (
          <Chip key={value} label={label} active={filter === value} onPress={() => setFilter(value)} />
        ))}
      </Row>

      <View>
        {visible.length === 0 ? <Empty text="No hay gastos aquí. Anota el primero con el botón de abajo." /> : null}
        {shown.map((e) => (
          <Pressable key={e.id} accessibilityRole="button" style={styles.listRow} onPress={() => router.push(`/anotar?id=${e.id}&mes=${month}`)}>
            <View style={{ flex: 1 }}>
              <T w="600">{e.title}</T>
              <T size={13} color={colors.muted}>
                {shortDate(e.date)}, {e.paymentMethod.replace('Tarjeta de ', '').toLowerCase()}
                {e.totalInstallments ? `, cuota ${e.installmentNumber} de ${e.totalInstallments}` : ''}
                {e.isRecurring ? ', cada mes' : ''}
              </T>
            </View>
            <T w="600">{money(e.amountCents)}</T>
          </Pressable>
        ))}
      </View>

      <Row style={{ justifyContent: 'center' }}>
        {visible.length > 8 ? <Button label={showAll ? 'Ver menos' : 'Ver todos'} variant="link" onPress={() => setShowAll(!showAll)} /> : null}
        <Button label="Compartir CSV" variant="link" disabled={visible.length === 0} onPress={download} />
      </Row>
    </Screen>
  );
}
