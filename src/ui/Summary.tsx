import { View } from 'react-native';
import { MONTHS, monthName, shiftMonth } from '../domain/dates';
import { formatMoney } from '../domain/money';
import { categoryTotals, monthlyTotals } from '../domain/summary';
import { useStore } from '../state/store';
import { Empty, Row, SectionTitle, T } from './components';
import { useColors } from './ThemeContext';

const CHART_HEIGHT = 110;

/** Encabezado del resumen: el total del mes y la diferencia con el anterior. */
export function MonthTotal({ month }: Readonly<{ month: string }>) {
  const { profile, expenses } = useStore();
  const colors = useColors();
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const [before, now] = monthlyTotals(expenses, month, 2);
  const previous = MONTHS[Number(shiftMonth(month, -1).slice(5, 7)) - 1]!;
  return (
    <>
      <T w="700" size={52} color={colors.onHeader} numberOfLines={1} adjustsFontSizeToFit>{money(now!.total)}</T>
      <T color={colors.onHeader}>{comparison(now!.total, before!.total, previous, money)}</T>
    </>
  );
}

function comparison(total: number, before: number, previous: string, money: (cents: number) => string) {
  if (!before) return `Sin gastos en ${previous} para comparar`;
  if (total === before) return `Igual que en ${previous}`;
  return `${money(Math.abs(total - before))} ${total < before ? 'menos' : 'más'} que en ${previous}`;
}

export function MonthSummary({ month }: Readonly<{ month: string }>) {
  const { profile, expenses } = useStore();
  const colors = useColors();
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const months = monthlyTotals(expenses, month);
  const top = Math.max(...months.map((m) => m.total), 1);
  const categories = categoryTotals(expenses, month);
  const biggest = categories[0]?.total ?? 1;
  const spoken = months.map((m) => `${monthName(m.month)} ${money(m.total)}`).join(', ');
  const whole = (cents: number) => formatMoney(Math.round(cents / 100) * 100, profile.currencySymbol);

  return (
    <>
      <SectionTitle title="Últimos 6 meses" />
      <View
        accessible
        accessibilityLabel={`Gasto por mes: ${spoken}`}
        style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}
      >
        {months.map((m) => {
          const current = m.month === month;
          return (
            <View key={m.month} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <T w={current ? '600' : '400'} size={12} color={current ? colors.text : colors.muted} numberOfLines={1} adjustsFontSizeToFit>
                {whole(m.total)}
              </T>
              <View
                style={{
                  width: 26, height: Math.max(3, Math.round((m.total / top) * CHART_HEIGHT)),
                  borderTopLeftRadius: 4, borderTopRightRadius: 4,
                  backgroundColor: current ? colors.accent : colors.pastBar,
                }}
              />
              <T w={current ? '600' : '400'} size={13} color={current ? colors.text : colors.muted}>
                {monthName(m.month).slice(0, 3)}
              </T>
            </View>
          );
        })}
      </View>

      <SectionTitle title={`En qué se fue en ${monthName(month).toLowerCase()}`} />
      {categories.length === 0 ? <Empty text="No hay gastos en este mes." /> : null}
      {categories.map((c) => (
        <View key={c.name} style={{ gap: 5 }}>
          <Row>
            <T>{c.name}</T>
            <T w="600">{money(c.total)}</T>
          </Row>
          <View
            style={{
              height: 10, width: `${Math.max(1, Math.round((c.total / biggest) * 100))}%`,
              borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: colors.accent,
            }}
          />
        </View>
      ))}
    </>
  );
}
