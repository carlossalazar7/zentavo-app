import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { currentMonth, MONTHS } from '../../domain/dates';
import {
  debtMetrics, orderDebts, simulateStrategy, togglePaid, totalIncome, upcomingPayments, type Strategy,
} from '../../domain/finance';
import { formatMoney } from '../../domain/money';
import { useStore } from '../../state/store';
import { Bar, Button, Empty, HeaderTitle, Row, Screen, SectionTitle, Segmented, T, useStyles } from '../../ui/components';
import { useColors } from '../../ui/ThemeContext';

const EXTRA_STEP = 500; // centavos

function dueLabel(days: number, overdue: boolean) {
  if (overdue) return 'atrasado';
  if (days === 0) return 'vence hoy';
  return days === 1 ? 'mañana' : `en ${days} días`;
}

export default function Debts() {
  const { profile, debts, change } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const [strategy, setStrategy] = useState<Strategy>('avalancha');
  const [extra, setExtra] = useState(2500);
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const month = currentMonth();
  const metrics = debtMetrics(debts, totalIncome(profile));
  const ordered = orderDebts(debts, strategy);

  // Las que se terminaron de pagar este mes siguen visibles para poder deshacerlo.
  const cards = [...ordered, ...debts.filter((d) => d.balanceCents <= 0 && d.paidMonth === month)];

  return (
    <Screen
      header={
        <>
          <HeaderTitle title="Deudas" right={<Button label="+ Agregar" variant="lime" size={14} onPress={() => router.push('/deuda')} />} />
          <T w="700" size={56} color={colors.onHeader} numberOfLines={1} adjustsFontSizeToFit>{money(metrics.balance)}</T>
          <T color={colors.onHeader}>Pagas {money(metrics.committed)} al mes{metrics.ratio ? `, el ${metrics.ratio}% de tu ingreso` : ''}</T>
          <View style={{ marginTop: 12, gap: 6 }}>
            <Bar pct={metrics.ratio} color={colors.lime} track={colors.headerTrack} height={12} />
            <Row>
              <T w="600" size={14} color={colors.onHeader}>Nivel {metrics.level.toLowerCase()}</T>
              <T size={14} color={colors.onHeader}>Cuida no pasar de 35%</T>
            </Row>
          </View>
        </>
      }
    >
      {cards.length === 0 ? <Empty text="Agrega tus tarjetas y préstamos para ver cuál pagar primero." /> : null}

      {cards.length > 0 ? (
        <>
          <SectionTitle title="¿Cuál pagar primero?" />
          <Segmented value={strategy} onChange={setStrategy} options={[{ value: 'avalancha', label: 'Avalancha' }, { value: 'nieve', label: 'Bola de nieve' }]} />
          <T size={14} color={colors.muted}>
            {strategy === 'avalancha' ? 'Primero la de mayor interés. Es la que más te ahorra.' : 'Primero la de menor saldo. Ves resultados antes.'}
          </T>

          {cards.map((debt, index) => {
            const paid = debt.paidMonth === month;
            return (
              <View key={debt.id} style={styles.card}>
                <Pressable accessibilityRole="button" accessibilityHint="Editar deuda" onPress={() => router.push(`/deuda?id=${debt.id}`)}>
                  <Row>
                    <T w="600" size={18} style={{ flex: 1 }}>{index + 1}. {debt.name}</T>
                    <T w="600" size={18}>{money(debt.balanceCents)}</T>
                  </Row>
                  <T size={13} color={colors.muted}>
                    {debt.annualRate}% anual, cuota {money(debt.monthlyPaymentCents)}{debt.dueDay ? `, vence el ${debt.dueDay}` : ''}
                  </T>
                </Pressable>
                <Row>
                  <Button label={paid ? 'Pagada este mes' : 'Marcar pagada'} variant={paid ? 'lime' : 'dark'} size={14} style={{ flex: 1 }} onPress={() => change((r) => r.save('debts', togglePaid(debt, month)))} />
                  {debt.balanceCents > 0 ? (
                    <Button label="Abonar extra" variant="outline" size={14} style={{ flex: 1 }} onPress={() => router.push(`/abono?id=${debt.id}`)} />
                  ) : null}
                </Row>
              </View>
            );
          })}

          {ordered.length > 0 ? (
            <>
              <SectionTitle title={`Si pagas ${money(extra)} extra al mes`} />
              <Row>
                <Button label={`− ${money(EXTRA_STEP)}`} variant="soft" style={{ flex: 1 }} disabled={extra === 0} onPress={() => setExtra(Math.max(0, extra - EXTRA_STEP))} />
                <Button label={`+ ${money(EXTRA_STEP)}`} variant="soft" style={{ flex: 1 }} onPress={() => setExtra(extra + EXTRA_STEP)} />
              </Row>
              <Row style={{ alignItems: 'stretch' }}>
                {(['avalancha', 'nieve'] as const).map((option) => {
                  const result = simulateStrategy(orderDebts(debts, option), extra);
                  return (
                    <View key={option} style={{ flex: 1, padding: 14, borderRadius: 20, backgroundColor: option === strategy ? colors.lime : colors.surface }}>
                      <T w="600" size={14} color={option === strategy ? colors.onLime : colors.text}>{option === 'avalancha' ? 'Avalancha' : 'Bola de nieve'}</T>
                      <T w="700" size={28} color={option === strategy ? colors.onLime : colors.text}>{result.neverPaysOff ? 'Nunca' : `${result.months} meses`}</T>
                      <T size={13} color={option === strategy ? colors.onLime : colors.text}>{result.neverPaysOff ? 'La cuota no cubre el interés' : `${money(result.interestCents)} de interés`}</T>
                    </View>
                  );
                })}
              </Row>
              <Button label={`Ver ${ordered[0]!.name} mes por mes`} variant="link" onPress={() => router.push(`/tabla?id=${ordered[0]!.id}&extra=${extra}`)} />
            </>
          ) : null}

          <SectionTitle title="Próximos pagos" />
          {upcomingPayments(debts).map(({ debt, date, days, overdue }) => (
            <Row key={debt.id} style={{ padding: 14, borderRadius: 20, borderWidth: 2, borderColor: colors.surface, backgroundColor: overdue || days <= 5 ? colors.dangerSoft : colors.bg }}>
              <View style={{ flex: 1 }}>
                <T w="600">{Number(date.slice(8))} de {MONTHS[Number(date.slice(5, 7)) - 1]}</T>
                <T size={13}>
                  {debt.name}, {dueLabel(days, overdue)}
                </T>
              </View>
              <T w="600" size={18}>{money(debt.monthlyPaymentCents)}</T>
            </Row>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
