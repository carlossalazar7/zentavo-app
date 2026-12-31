import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { INCOME_SOURCES } from '../domain/categories';
import { currentMonth, monthName, shortDate, todayLocal } from '../domain/dates';
import { incomesOfMonth } from '../domain/finance';
import { formatMoney, parseMoney } from '../domain/money';
import type { Income, IncomeSource } from '../domain/types';
import { useStore } from '../state/store';
import { Button, Chip, Empty, Field, HeaderTitle, Row, Screen, SectionTitle, T, useStyles } from '../ui/components';
import { DateField } from '../ui/DateField';
import { closeForm } from '../ui/form';
import { useColors } from '../ui/ThemeContext';

export default function IncomeScreen() {
  const { profile, incomes, change } = useStore();
  const colors = useColors();
  const styles = useStyles();
  const [editing, setEditing] = useState<Income | null>(null);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<IncomeSource>('Remesa');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayLocal());
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);

  const month = currentMonth();
  const inMonth = incomesOfMonth(incomes, month);
  const total = inMonth.reduce((sum, i) => sum + i.amountCents, 0);

  function load(income: Income | null) {
    setEditing(income);
    setAmount(income ? String(income.amountCents / 100) : '');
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
      <Field
        label="Monto" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00"
        style={{ height: 84, borderWidth: 0, textAlign: 'center', fontSize: 56, fontFamily: 'Fredoka_700Bold' }}
      />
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
        <T w="600" color={colors.onLime} style={{ flex: 1 }}>Estos ingresos se suman a lo que puedes gastar en el mes en que llegan.</T>
      </Row>
    </Screen>
  );
}
