import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { currentMonth, MONTHS } from '../../domain/dates';
import { debtMetrics, debtsOfMonth, monthSummary } from '../../domain/finance';
import { formatMoney } from '../../domain/money';
import { useStore } from '../../state/store';
import { AddExpenseButton } from '../../ui/AddButton';
import { Bar, Button, Empty, Row, Screen, SectionTitle, T } from '../../ui/components';
import { colors } from '../../ui/theme';

const MESSAGES = {
  'sin-ingreso': 'Anota tu sueldo para saber cuánto puedes gastar.',
  bien: 'Vas bien. Gastas más lento de lo que avanza el mes.',
  rapido: 'Cuidado. Gastas más rápido de lo que avanza el mes.',
  excedido: 'Este mes ya comprometiste más de lo que ganas.',
};

export default function Home() {
  const { profile, expenses, debts } = useStore();
  const s = monthSummary(profile, expenses, debts);
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const month = currentMonth();
  const open = debtsOfMonth(debts, month);

  return (
    <Screen
      footer={<AddExpenseButton />}
      header={
        <>
          <Row>
            <T w="700" size={22} color={colors.white}>Zentavo</T>
            <Button label={profile.name} variant="header" size={14} onPress={() => router.push('/ajustes')} />
          </Row>
          <T size={19} color={colors.white} style={{ marginTop: 8 }}>Puedes gastar al día</T>
          <T w="700" size={88} color={colors.white} numberOfLines={1} adjustsFontSizeToFit>{money(s.perDay)}</T>
          <T size={16} color={colors.white}>
            {s.available >= 0
              ? `Tienes ${money(s.available)} para ${s.daysLeft === 1 ? 'hoy' : `los ${s.daysLeft} días que quedan`}`
              : `Te faltan ${money(-s.available)} este mes`}
          </T>
          <View style={{ marginTop: 16, gap: 12 }}>
            {[
              { label: 'Mes transcurrido', pct: s.elapsedPct, color: colors.white },
              { label: 'Ingreso usado', pct: s.usedPct, color: colors.lime },
            ].map((item) => (
              <View key={item.label} style={{ gap: 5 }}>
                <Row>
                  <T w="500" size={14} color={colors.white}>{item.label}</T>
                  <T w="500" size={14} color={colors.white}>{item.pct}%</T>
                </Row>
                <Bar pct={item.pct} color={item.color} track={colors.violetTrack} height={12} />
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
          backgroundColor: s.status === 'bien' || s.status === 'sin-ingreso' ? colors.lime : colors.pinkSoft,
        }}
      >
        <T w="600" size={16}>{MESSAGES[s.status]}</T>
      </Pressable>

      <SectionTitle title="Deudas" right={<T color={colors.muted}>{money(debtMetrics(debts, s.income).balance)} en total</T>} />
      {open.length === 0 ? <Empty text="No tienes deudas anotadas." /> : null}
      {open.map((debt) => {
        const paid = debt.paidMonth === month;
        return (
          <Pressable key={debt.id} onPress={() => router.push('/deudas')}>
            <Row style={{ padding: 14, borderRadius: 20, backgroundColor: paid ? colors.lavender : colors.pinkSoft }}>
              <View style={{ flex: 1 }}>
                <T w="600">{debt.name}</T>
                <T size={13}>
                  {paid
                    ? `Pagada en ${MONTHS[Number(month.slice(5, 7)) - 1]}`
                    : `${money(debt.monthlyPaymentCents)}${debt.dueDay ? ` vencen el ${debt.dueDay}` : ' por pagar'}`}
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
