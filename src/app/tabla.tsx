import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { currentMonth, monthName, shiftMonth } from '../domain/dates';
import { amortizationSchedule } from '../domain/finance';
import { formatMoney } from '../domain/money';
import { useStore } from '../state/store';
import { Button, Empty, HeaderTitle, Screen, T, useStyles } from '../ui/components';
import { closeForm } from '../ui/form';
import { useColors } from '../ui/ThemeContext';

export default function Schedule() {
  const { id, extra } = useLocalSearchParams<{ id: string; extra?: string }>();
  const { profile, debts } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const debt = debts.find((d) => d.id === id);
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const result = debt ? amortizationSchedule(debt, Number(extra) || 0) : null;

  return (
    <Screen
      header={
        <>
          <HeaderTitle title={debt?.name ?? 'Deuda'} right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />
          {result && !result.neverPaysOff ? (
            <T color={colors.onHeader}>{result.rows.length} meses, {money(result.interestCents)} de interés</T>
          ) : null}
        </>
      }
    >
      {result?.neverPaysOff ? <Empty text="Con esta cuota la deuda no baja. Sube la cuota o revisa que el interés sea anual." /> : null}
      <View>
        {result?.rows.map((row) => {
          const month = shiftMonth(currentMonth(), row.month);
          return (
            <View key={row.month} style={styles.listRow}>
              <View>
                <T w="600">{monthName(month)} {month.slice(0, 4)}</T>
                <T size={13} color={colors.muted}>Pagas {money(row.paymentCents)}, {money(row.interestCents)} de interés</T>
              </View>
              <T w="600">{money(row.balanceCents)}</T>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
