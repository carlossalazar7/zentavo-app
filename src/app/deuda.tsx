import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { amountFromCents, parseMoney, typeAmount, typeWhole } from '../domain/money';
import { useStore } from '../state/store';
import { Button, Field, HeaderTitle, Screen } from '../ui/components';
import { closeForm } from '../ui/form';
import { MoneyField } from '../ui/MoneyField';

export default function DebtForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { profile, debts, change } = useStore();
  const debt = debts.find((d) => d.id === id);
  const units = (cents?: number) => (cents ? amountFromCents(cents) : '');

  const [name, setName] = useState(debt?.name ?? '');
  const [balance, setBalance] = useState(units(debt?.balanceCents));
  const [payment, setPayment] = useState(units(debt?.monthlyPaymentCents));
  const [rate, setRate] = useState(debt ? String(debt.annualRate) : '');
  const [day, setDay] = useState(debt?.dueDay ? String(debt.dueDay) : '');

  function save() {
    const balanceCents = parseMoney(balance);
    const paymentCents = parseMoney(payment);
    const dueDay = day.trim() ? Number(day) : null;
    const annualRate = Number(rate.replace(',', '.') || 0);
    if (!name.trim() || balanceCents === null || !paymentCents) {
      return Alert.alert('Faltan datos', 'Escribe el nombre, el saldo y la cuota mensual.');
    }
    if (Number.isNaN(annualRate) || annualRate < 0) return Alert.alert('Revisa el interés', 'Escribe el porcentaje anual, por ejemplo 36.');
    if (dueDay !== null && !(Number.isInteger(dueDay) && dueDay >= 1 && dueDay <= 31)) {
      return Alert.alert('Revisa el día', 'El día de pago va de 1 a 31.');
    }
    change((r) =>
      r.save('debts', {
        id: debt?.id ?? r.newId(), profileId: profile.id, name: name.trim(), creditor: debt?.creditor ?? '',
        balanceCents, monthlyPaymentCents: paymentCents,
        minimumPaymentCents: debt?.minimumPaymentCents ?? 0, annualRate, dueDay,
        category: debt?.category ?? 'Préstamo Personal', paidMonth: debt?.paidMonth ?? null, notes: debt?.notes ?? '',
        // Si el saldo se corrige a mano, ya no hay nada que devolver al desmarcar.
        paidCents: balanceCents === debt?.balanceCents ? debt.paidCents ?? 0 : 0,
      }),
    );
    closeForm();
  }

  const remove = () =>
    Alert.alert('¿Borrar esta deuda?', debt!.name, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => { change((r) => r.remove('debts', debt!.id)); closeForm(); } },
    ]);

  return (
    <Screen header={<HeaderTitle title={debt ? 'Editar deuda' : 'Nueva deuda'} right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      <Field label="Nombre" placeholder="Tarjeta de crédito" value={name} onChangeText={setName} />
      <MoneyField label="Cuánto debes" value={balance} onChangeText={setBalance} />
      <MoneyField label="Cuota al mes" value={payment} onChangeText={setPayment} />
      <Field label="Interés anual (%)" value={rate} onChangeText={(text) => setRate(typeAmount(rate, text, 3))} keyboardType="decimal-pad" />
      <Field label="Día de pago (opcional)" value={day} onChangeText={(text) => setDay(typeWhole(day, text, 31))} keyboardType="number-pad" />
      <Button label="Guardar deuda" onPress={save} />
      {debt ? <Button label="Borrar deuda" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
