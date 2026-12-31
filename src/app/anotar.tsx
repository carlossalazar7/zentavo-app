import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { allCategories, CATEGORIES, PAYMENT_METHODS, shortName, type Category } from '../domain/categories';
import { currentMonth, monthName, occurrence, repeats, todayLocal } from '../domain/dates';
import { parseMoney } from '../domain/money';
import { changesForDelete, changesForSave, startedEarlier } from '../domain/series';
import type { Expense, ExpenseType, PaymentMethod } from '../domain/types';
import { aiEnabled } from '../services/api';
import type { Repository } from '../data/repository';
import { useStore } from '../state/store';
import { AiEntry, type Draft } from '../ui/AiEntry';
import { Button, Chip, Field, HeaderTitle, Row, Screen, Segmented, T } from '../ui/components';
import { DateField } from '../ui/DateField';
import { useColors } from '../ui/ThemeContext';

type Mode = 'mano' | 'ia' | 'ticket';

/** Con qué empieza el formulario: el gasto que se edita o uno en blanco. */
function initialValues(editing: Expense | undefined) {
  if (!editing) {
    return {
      amount: '', title: '', category: CATEGORIES[0]!.name, type: CATEGORIES[0]!.type, date: todayLocal(),
      method: 'Efectivo' as PaymentMethod, recurring: false, installments: '', inParts: false, notes: '',
    };
  }
  return {
    amount: String(editing.amountCents / 100), title: editing.title, category: editing.category, type: editing.type,
    date: editing.date, method: editing.paymentMethod, recurring: editing.isRecurring,
    installments: editing.totalInstallments ? String(editing.totalInstallments) : '',
    inParts: Boolean(editing.totalInstallments), notes: editing.notes,
  };
}

function applyChanges(repo: Repository, { save, removeId }: { save: Expense[]; removeId: string | null }) {
  save.forEach((expense) => repo.save('expenses', expense));
  if (removeId) repo.remove('expenses', removeId);
}

/** Lo que falta para poder guardar. `total` es null cuando no es una compra en cuotas. */
function formProblem(cents: number | null, total: number | null): [string, string] | null {
  if (!cents) return ['Falta el monto', 'Escribe cuánto gastaste.'];
  if (total !== null && !(Number.isFinite(total) && total >= 2)) {
    return ['Revisa las cuotas', 'Escribe en cuántas cuotas es (2 o más).'];
  }
  return null;
}

const close = () => (router.canGoBack() ? router.back() : router.replace('/gastos'));

export default function AddExpense() {
  const params = useLocalSearchParams<{ id?: string; mes?: string; modo?: Mode }>();
  const { profile, expenses, change } = useStore();
  const colors = useColors();
  const source = expenses.find((e) => e.id === params.id);
  const viewMonth = params.mes ?? currentMonth();
  // Un pago que viene de un mes anterior: los cambios valen desde el mes que se está viendo.
  const fromEarlier = source && startedEarlier(source, viewMonth) ? source : null;
  const editing = fromEarlier ? occurrence(fromEarlier, viewMonth) : source;

  const [initial] = useState(() => initialValues(editing));
  const [mode, setMode] = useState<Mode>(aiEnabled ? params.modo ?? 'mano' : 'mano');
  const [amount, setAmount] = useState(initial.amount);
  const [title, setTitle] = useState(initial.title);
  const [category, setCategory] = useState(initial.category);
  const [type, setType] = useState<ExpenseType>(initial.type);
  const [date, setDate] = useState(initial.date);
  const [method, setMethod] = useState<PaymentMethod>(initial.method);
  const [recurring, setRecurring] = useState(initial.recurring);
  const [installments, setInstallments] = useState(initial.installments);
  const [inParts, setInParts] = useState(initial.inParts);
  const [notes, setNotes] = useState(initial.notes);

  function fill(draft: Draft) {
    setAmount(draft.amount);
    setTitle(draft.title);
    setCategory(draft.category);
    setType(draft.type);
    setMethod(draft.method);
    if (draft.date) setDate(draft.date);
    setNotes(draft.notes);
    setMode('mano'); // la persona revisa antes de guardar
  }

  function save() {
    const cents = parseMoney(amount);
    const total = inParts ? Math.floor(Number(installments)) : null;
    const problem = formProblem(cents, total);
    if (problem) return Alert.alert(...problem);
    change((r) => {
      const next: Expense = {
        id: fromEarlier || !source ? r.newId() : source.id, profileId: profile.id,
        title: title.trim() || shortName(category),
        amountCents: cents!, category, type, date, paymentMethod: method,
        isRecurring: !inParts && recurring, isLeak: editing?.isLeak ?? false,
        installmentNumber: inParts ? editing?.installmentNumber ?? 1 : null,
        totalInstallments: total, notes: notes.trim(), endMonth: source?.endMonth ?? null,
      };
      applyChanges(r, { save: changesForSave(expenses, source, viewMonth, next), removeId: null });
      if (!source) r.setSetting('last_entry', todayLocal());
    });
    close();
  }

  function deleteExpense(expense: Expense) {
    change((r) => applyChanges(r, changesForDelete(expenses, expense, viewMonth)));
    close();
  }

  function confirmDelete() {
    const message = editing && repeats(editing)
      ? `Deja de contar desde ${monthName(editing.date.slice(0, 7)).toLowerCase()}. Los meses anteriores no cambian.`
      : editing!.title;
    Alert.alert('¿Borrar este gasto?', message, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => deleteExpense(source!) },
    ]);
  }

  return (
    <Screen
      header={<HeaderTitle title={editing ? 'Editar gasto' : 'Anotar gasto'} right={<Button label="Cerrar" variant="header" onPress={close} />} />}
    >
      {!editing && aiEnabled ? (
        <Segmented
          value={mode}
          onChange={setMode}
          options={[{ value: 'mano', label: 'A mano' }, { value: 'ia', label: 'Con IA' }, { value: 'ticket', label: 'Ticket' }]}
        />
      ) : null}
      {mode !== 'mano' ? <AiEntry mode={mode} onDraft={fill} onSaved={close} /> : null}

      {mode === 'mano' ? (
        <>
          <Field
            label="Monto" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00"
            style={{ height: 84, borderWidth: 0, textAlign: 'center', fontSize: 56, fontFamily: 'Fredoka_700Bold' }}
          />
          <Field label="¿En qué gastaste?" value={title} onChangeText={setTitle} />

          <CategoryPicker value={category} onChange={(c) => { setCategory(c.name); setType(c.type); }} />

          <View style={{ gap: 6 }}>
            <T w="500">Tipo</T>
            <Segmented
              light value={type} onChange={setType}
              options={[{ value: 'Necesidad', label: 'Necesidad' }, { value: 'Deseo', label: 'Gusto' }, { value: 'Deuda', label: 'Deuda' }]}
            />
          </View>

          {fromEarlier ? (
            <T color={colors.muted}>Los cambios valen desde {monthName(viewMonth).toLowerCase()}. Los meses anteriores quedan igual.</T>
          ) : null}
          <DateField label="Fecha" value={date} onChange={setDate} fixedMonth={fromEarlier ? viewMonth : undefined} />

          <MethodPicker value={method} onChange={setMethod} />

          <RepeatFields
            inParts={inParts} onInParts={setInParts} installments={installments} onInstallments={setInstallments}
            recurring={recurring} onRecurring={setRecurring}
          />

          <Field placeholder="Nota (opcional)" value={notes} onChangeText={setNotes} />
          <Button label="Guardar gasto" size={18} style={{ minHeight: 56 }} onPress={save} />
          {editing ? <Button label="Borrar gasto" variant="danger" onPress={confirmDelete} /> : null}
        </>
      ) : null}
    </Screen>
  );
}

function CategoryPicker({ value, onChange }: Readonly<{ value: string; onChange: (category: Category) => void }>) {
  const { categories } = useStore();
  const [all, setAll] = useState(false);
  const options = allCategories(categories);
  // Un gasto puede tener una categoría que ya se borró: se sigue mostrando para no cambiarla sin querer.
  if (!options.some((c) => c.name === value)) options.push({ name: value, short: value, type: 'Deseo' });
  // A la vista: las cuatro más usadas, las propias y la elegida.
  const visible = options.filter((c, i) => all || i < 4 || c.color || c.name === value);
  return (
    <View style={{ gap: 6 }}>
      <T w="500">Categoría</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {visible.map((c) => (
          <Chip key={c.name} label={c.short} dot={c.color} active={c.name === value} onPress={() => onChange(c)} />
        ))}
        <Chip label={all ? 'Menos' : 'Más'} active={false} onPress={() => setAll(!all)} />
        <Chip label="+ Nueva" active={false} onPress={() => router.push('/categorias')} />
      </View>
    </View>
  );
}

function MethodPicker({ value, onChange }: Readonly<{ value: PaymentMethod; onChange: (method: PaymentMethod) => void }>) {
  return (
    <View style={{ gap: 6 }}>
      <T w="500">Pagaste con</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {PAYMENT_METHODS.map((m) => (
          <Chip key={m} label={m.replace('Tarjeta de ', '').replace('Mercado Pago / ', '')} active={m === value} onPress={() => onChange(m)} />
        ))}
      </View>
    </View>
  );
}

function RepeatFields({ inParts, onInParts, installments, onInstallments, recurring, onRecurring }: Readonly<{
  inParts: boolean; onInParts: (value: boolean) => void;
  installments: string; onInstallments: (value: string) => void;
  recurring: boolean; onRecurring: (value: boolean) => void;
}>) {
  const colors = useColors();
  return (
    <>
      <Row>
        <T w="500">Es una compra en cuotas</T>
        <Switch value={inParts} onValueChange={onInParts} trackColor={{ true: colors.accent }} thumbColor={colors.onHeader} />
      </Row>
      {inParts ? (
        <Field label="¿En cuántas cuotas? El monto es el de cada una" value={installments} onChangeText={onInstallments} keyboardType="number-pad" />
      ) : (
        <Row>
          <T w="500">Se repite cada mes</T>
          <Switch value={recurring} onValueChange={onRecurring} trackColor={{ true: colors.accent }} thumbColor={colors.onHeader} />
        </Row>
      )}
    </>
  );
}
