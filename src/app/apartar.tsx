import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { todayLocal } from '../domain/dates';
import { formatMoney, parseMoney } from '../domain/money';
import { useStore } from '../state/store';
import { Button, HeaderTitle, Screen, T } from '../ui/components';
import { closeForm } from '../ui/form';
import { MoneyField } from '../ui/MoneyField';

export default function Deposit() {
  const { meta } = useLocalSearchParams<{ meta?: string }>();
  const { profile, goals, change } = useStore();
  const goal = goals.find((g) => g.id === meta);
  const [amount, setAmount] = useState('');
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);
  const missing = goal ? goal.targetCents - goal.currentCents : 0;
  const rest = missing > 0 ? ` Te faltan ${money(missing)}.` : '';

  function save() {
    const cents = parseMoney(amount);
    if (!goal) return closeForm();
    if (!cents) return Alert.alert('Falta el monto', 'Escribe cuánto vas a apartar.');
    change((r) => r.addDeposit(goal, cents, todayLocal()));
    closeForm();
  }

  return (
    <Screen header={<HeaderTitle title="Abonar" right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      {goal ? (
        <>
          <T w="600" size={19}>{goal.name}</T>
          <T>Llevas {money(goal.currentCents)} de {money(goal.targetCents)}.{rest}</T>
          <MoneyField large label="¿Cuánto vas a apartar?" value={amount} onChangeText={setAmount} />
          <T size={13}>Se descuenta de lo que puedes gastar hasta tu próximo pago.</T>
          <Button label="Guardar abono" size={18} style={{ minHeight: 56 }} onPress={save} />
        </>
      ) : <T>Esa meta ya no existe.</T>}
    </Screen>
  );
}
