import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { INCOME_SOURCES } from '../domain/categories';
import { currentMonth, monthName, shortDate, todayLocal } from '../domain/dates';
import { incomesOfMonth } from '../domain/finance';
import { amountFromCents, formatMoney, parseMoney } from '../domain/money';
import type { Income, IncomeSource } from '../domain/types';
import { useStore } from '../state/store';
import { Button, Chip, Empty, Field, HeaderTitle, Row, Screen, SectionTitle, T, useStyles } from '../ui/components';
import { DateField } from '../ui/DateField';
import { closeForm } from '../ui/form';
import { useColors } from '../ui/ThemeContext';
import { MoneyField } from '../ui/MoneyField';

export default function IncomeScreen() {
  const { profile, incomes, change } = useStore();
  const colors = useColors();
  const styles = useStyles();
  // Desde Inicio se puede llegar directo a editar un ingreso.
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [opened] = useState(() => incomes.find((i) => i.id === id) ?? null);
  const [editing, setEditing] = useState<Income | null>(opened);
  const [amount, setAmount] = useState(opened ? amountFromCents(opened.amountCents) : '');
  const [source, setSource] = useState<IncomeSource>(opened?.source ?? 'Remesa');
  const [title, setTitle] = useState(opened && opened.title !== opened.source ? opened.title : '');
  const [date, setDate] = useState(opened?.date ?? todayLocal());
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);

  const month = currentMonth();
  const inMonth = incomesOfMonth(incomes, month);
  const total = inMonth.reduce((sum, i) => sum + i.amountCents, 0);

  function load(income: Income | null) {
    setEditing(income);
    setAmount(income ? amountFromCents(income.amountCents) : '');
    setSource(income?.source ?? 'Remesa');
    setTitle(income && income.title !== income.source ? income.title : '');
    setDate(income?.date ?? todayLocal());
  }

  function save() {
    const cents = parseMoney(amount);
    if (!cents) return Alert.alert('Falta el monto', 'Escribe cuánto recibiste.');
    change((r) => {
      r.save('incomes', {
        id: editing?.id ?? r.newId(), profileId: profile.id, title: title.trim() || source,
        amountCents: cents, source, date,
      });
      if (!editing) r.setSetting('last_entry', todayLocal());
    });
    load(null);
  }

  function confirmDelete(income: Income) {
    Alert.alert('¿Borrar este ingreso?', income.title, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => { change((r) => r.remove('incomes', income.id)); load(null); } },
    ]);
  }

  return (
    <Screen header={<HeaderTitle title={editing ? 'Editar ingreso' : 'Anotar ingreso'} right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      <MoneyField large label="Monto" value={amount} onChangeText={setAmount} />
      <View style={{ gap: 6 }}>
        <T w="500">¿De dónde vino?</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {INCOME_SOURCES.map((s) => <Chip key={s} label={s} active={s === source} onPress={() => setSource(s)} />)}
        </View>
      </View>
      <Field placeholder="Descripción (opcional)" value={title} onChangeText={setTitle} />
      <DateField label="Fecha" value={date} onChange={setDate} />
      <Button label={editing ? 'Guardar cambios' : 'Guardar ingreso'} size={17} style={{ minHeight: 52 }} onPress={save} />
      {editing ? (
        <>
          <Button label="Borrar ingreso" variant="danger" onPress={() => confirmDelete(editing)} />
          <Button label="Cancelar" variant="link" onPress={() => load(null)} />
        </>
      ) : null}

      <SectionTitle title="Ingresos sueltos" right={<T size={14} color={colors.muted}>{money(total)} en {monthName(month).toLowerCase()}</T>} />
      {inMonth.length === 0 ? <Empty text="Este mes no has anotado ingresos sueltos." /> : null}
      <View>
        {inMonth.map((income) => (
          <Pressable key={income.id} accessibilityRole="button" accessibilityHint="Editar ingreso" style={styles.listRow} onPress={() => load(income)}>
            <View style={{ flex: 1 }}>
              <T w="500" size={16}>{income.title}</T>
              <T size={13} color={colors.muted}>{shortDate(income.date)}, {income.source.toLowerCase()}</T>
            </View>
            <T w="600" size={16}>+ {money(income.amountCents)}</T>
          </Pressable>
        ))}
      </View>

      <Row style={{ padding: 14, borderRadius: 20, backgroundColor: colors.lime }}>
        <T w="600" color={colors.onLime} style={{ flex: 1 }}>Estos ingresos se suman a lo que puedes gastar hasta tu próximo pago.</T>
      </Row>
    </Screen>
  );
}
