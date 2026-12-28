import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { formatMoney, parseMoney } from '../domain/money';
import { useStore } from '../state/store';
import { Button, Field, HeaderTitle, Screen, T } from '../ui/components';
import { closeForm } from '../ui/form';

export default function ExtraPayment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, debts, change } = useStore();
  const debt = debts.find((d) => d.id === id);
  const [amount, setAmount] = useState('');

  function save() {
    const cents = parseMoney(amount);
    if (!cents) return Alert.alert('Falta el monto', 'Escribe cuánto vas a abonar.');
    change((r) => r.save('debts', { ...debt!, balanceCents: Math.max(0, debt!.balanceCents - cents) }));
    closeForm();
  }

  return (
    <Screen header={<HeaderTitle title="Abonar extra" right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      {debt ? (
        <>
          <T size={17}>{debt.name}: debes {formatMoney(debt.balanceCents, profile.currencySymbol)}</T>
          <Field label="Monto del abono" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" autoFocus />
          <Button label="Guardar abono" onPress={save} />
        </>
      ) : (
        <T>Esta deuda ya no existe.</T>
      )}
    </Screen>
  );
}
