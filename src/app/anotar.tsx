import { launchCameraAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Switch, View } from 'react-native';
import { CATEGORIES, matchCategory, PAYMENT_METHODS } from '../domain/categories';
import {
  currentMonth, isFromEarlierMonth, isValidDate, monthName, occurrence, repeats, retireOlder, seriesKey, todayLocal,
} from '../domain/dates';
import { formatMoney, parseMoney, toCents } from '../domain/money';
import type { Expense, ExpenseType, PaymentMethod } from '../domain/types';
import { aiEnabled, askAi } from '../services/api';
import { useStore } from '../state/store';
import { Button, Chip, Field, HeaderTitle, Row, Screen, Segmented, T } from '../ui/components';
import { DateField } from '../ui/DateField';
import { colors } from '../ui/theme';

type Mode = 'mano' | 'ia' | 'ticket';
interface ParsedExpense {
  title?: string; merchant?: string; amount?: number; totalAmount?: number; category?: string;
  type?: string; paymentMethod?: string; date?: string; notes?: string;
}

const methodOf = (value?: string): PaymentMethod =>
  PAYMENT_METHODS.find((m) => m === value) ?? 'Efectivo';
const typeOf = (value: string | undefined, fallback: ExpenseType): ExpenseType =>
  value === 'Necesidad' || value === 'Deseo' || value === 'Deuda' ? value : fallback;

export default function AddExpense() {
  const params = useLocalSearchParams<{ id?: string; mes?: string; modo?: Mode }>();
  const { profile, expenses, repo, change } = useStore();
  const source = expenses.find((e) => e.id === params.id);
  const viewMonth = params.mes ?? currentMonth();
  // Un pago que viene de un mes anterior: los cambios valen desde el mes que se está viendo.
  const fromEarlier = source && repeats(source) && isFromEarlierMonth(source, viewMonth) ? source : null;
  const editing = fromEarlier ? occurrence(fromEarlier, viewMonth) : source;

  const [mode, setMode] = useState<Mode>(aiEnabled ? params.modo ?? 'mano' : 'mano');
  const [amount, setAmount] = useState(editing ? String(editing.amountCents / 100) : '');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [category, setCategory] = useState(editing?.category ?? CATEGORIES[0]!.name);
  const [type, setType] = useState<ExpenseType>(editing?.type ?? CATEGORIES[0]!.type);
  const [date, setDate] = useState(editing?.date ?? todayLocal());
  const [method, setMethod] = useState<PaymentMethod>(editing?.paymentMethod ?? 'Efectivo');
  const [recurring, setRecurring] = useState(editing?.isRecurring ?? false);
  const [installments, setInstallments] = useState(editing?.totalInstallments ? String(editing.totalInstallments) : '');
  const [inParts, setInParts] = useState(Boolean(editing?.totalInstallments));
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [allCategories, setAllCategories] = useState(false);
  const [sentence, setSentence] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/gastos'));

  function fill(parsed: ParsedExpense) {
    const found = matchCategory(parsed.category);
    setAmount(String(parsed.amount ?? parsed.totalAmount ?? ''));
    setTitle(parsed.title ?? parsed.merchant ?? '');
    setCategory(found.name);
    setType(typeOf(parsed.type, found.type));
    setMethod(methodOf(parsed.paymentMethod));
    if (parsed.date && isValidDate(parsed.date)) setDate(parsed.date);
    setNotes(parsed.notes ?? '');
    setMode('mano'); // la persona revisa antes de guardar
  }

  async function withAi(task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      Alert.alert('No se pudo usar la IA', error instanceof Error ? error.message : 'Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  const readSentence = () =>
    withAi(async () => {
      const data = await askAi<{ expenses: ParsedExpense[] }>(repo, 'parse-expense', {
        text: sentence, currency: profile.currency, today: todayLocal(),
      });
      const items = data.expenses?.filter((e) => toCents(e.amount) > 0) ?? [];
      if (items.length === 0) throw new Error('No encontré un gasto en la frase. Incluye el monto.');
      if (items.length === 1) return fill(items[0]!);
      const rows: Expense[] = items.map((item) => {
        const found = matchCategory(item.category);
        return {
          id: repo.newId(), profileId: profile.id, title: item.title || 'Gasto', amountCents: toCents(item.amount),
          category: found.name, type: typeOf(item.type, found.type),
          date: item.date && isValidDate(item.date) ? item.date : todayLocal(),
          paymentMethod: methodOf(item.paymentMethod), isRecurring: false, isLeak: false,
          installmentNumber: null, totalInstallments: null, notes: item.notes ?? '',
        };
      });
      const detail = rows.map((r) => `${r.title}: ${formatMoney(r.amountCents, profile.currencySymbol)}`).join('\n');
      Alert.alert(`¿Guardar ${rows.length} gastos?`, detail, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Guardar', onPress: () => { change((r) => rows.forEach((row) => r.save('expenses', row))); close(); } },
      ]);
    });

  const scan = () =>
    withAi(async () => {
      const permission = await requestCameraPermissionsAsync();
      if (!permission.granted) throw new Error('Permite el uso de la cámara en los ajustes del teléfono.');
      const result = await launchCameraAsync({ base64: true, quality: 0.5 });
      const photo = result.canceled ? null : result.assets[0];
      if (!photo?.base64) return;
      const data = await askAi<{ result: ParsedExpense }>(repo, 'scan-receipt', {
        imageBase64: photo.base64, mimeType: photo.mimeType ?? 'image/jpeg',
        currency: profile.currency, profileType: profile.kind,
      });
      fill(data.result);
    });

  function save() {
    const cents = parseMoney(amount);
    const total = inParts ? Math.floor(Number(installments)) : null;
    if (!cents) return Alert.alert('Falta el monto', 'Escribe cuánto gastaste.');
    if (inParts && !(total! >= 2)) return Alert.alert('Revisa las cuotas', 'Escribe en cuántas cuotas es (2 o más).');
    change((r) => {
      const next: Expense = {
        id: fromEarlier || !source ? r.newId() : source.id, profileId: profile.id,
        title: title.trim() || CATEGORIES.find((c) => c.name === category)!.short,
        amountCents: cents, category, type, date, paymentMethod: method,
        isRecurring: !inParts && recurring, isLeak: editing?.isLeak ?? false,
        installmentNumber: inParts ? editing?.installmentNumber ?? 1 : null,
        totalInstallments: total, notes: notes.trim(), endMonth: source?.endMonth ?? null,
      };
      if (fromEarlier) {
        r.save('expenses', { ...fromEarlier, endMonth: viewMonth });
      } else if (source && seriesKey(source) !== seriesKey(next)) {
        retireOlder(expenses, source, source.date.slice(0, 7)).forEach((e) => r.save('expenses', e));
      }
      r.save('expenses', next);
    });
    close();
  }

  function confirmDelete() {
    const message = editing && repeats(editing)
      ? `Deja de contar desde ${monthName(editing.date.slice(0, 7)).toLowerCase()}. Los meses anteriores no cambian.`
      : editing!.title;
    Alert.alert('¿Borrar este gasto?', message, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar', style: 'destructive',
        onPress: () => {
          change((r) => {
            if (fromEarlier) return r.save('expenses', { ...fromEarlier, endMonth: viewMonth });
            if (repeats(source!)) {
              retireOlder(expenses, source!, source!.date.slice(0, 7)).forEach((e) => r.save('expenses', e));
            }
            r.remove('expenses', source!.id);
          });
          close();
        },
      },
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
      {busy ? <ActivityIndicator size="large" color={colors.violet} /> : null}

      {mode === 'ia' ? (
        <>
          <Field label="Cuéntalo como hablas" placeholder="Ayer gasté 12 en el almuerzo" value={sentence} onChangeText={setSentence} multiline />
          <Button label="Anotar con IA" variant="violet" disabled={busy || !sentence.trim()} onPress={readSentence} />
        </>
      ) : null}

      {mode === 'ticket' ? (
        <>
          <T color={colors.muted}>Toma una foto del ticket completo, con buena luz. Podrás revisar los datos antes de guardar.</T>
          <Button label="Abrir cámara" variant="violet" disabled={busy} onPress={scan} />
        </>
      ) : null}

      {mode === 'mano' ? (
        <>
          <Field
            label="Monto" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00"
            style={{ height: 84, borderWidth: 0, textAlign: 'center', fontSize: 56, fontFamily: 'Fredoka_700Bold' }}
          />
          <Field label="¿En qué gastaste?" value={title} onChangeText={setTitle} />

          <View style={{ gap: 6 }}>
            <T w="500">Categoría</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CATEGORIES.filter((c, i) => allCategories || i < 4 || c.name === category).map((c) => (
                <Chip key={c.name} label={c.short} active={c.name === category} onPress={() => { setCategory(c.name); setType(c.type); }} />
              ))}
              <Chip label={allCategories ? 'Menos' : 'Más'} active={false} onPress={() => setAllCategories(!allCategories)} />
            </View>
          </View>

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

          <View style={{ gap: 6 }}>
            <T w="500">Pagaste con</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PAYMENT_METHODS.map((m) => (
                <Chip key={m} label={m.replace('Tarjeta de ', '').replace('Mercado Pago / ', '')} active={m === method} onPress={() => setMethod(m)} />
              ))}
            </View>
          </View>

          <Row>
            <T w="500">Es una compra en cuotas</T>
            <Switch value={inParts} onValueChange={setInParts} trackColor={{ true: colors.violet }} />
          </Row>
          {inParts ? (
            <Field label="¿En cuántas cuotas? El monto es el de cada una" value={installments} onChangeText={setInstallments} keyboardType="number-pad" />
          ) : (
            <Row>
              <T w="500">Se repite cada mes</T>
              <Switch value={recurring} onValueChange={setRecurring} trackColor={{ true: colors.violet }} />
            </Row>
          )}

          <Field placeholder="Nota (opcional)" value={notes} onChangeText={setNotes} />
          <Button label="Guardar gasto" size={18} style={{ minHeight: 56 }} onPress={save} />
          {editing ? <Button label="Borrar gasto" variant="danger" onPress={confirmDelete} /> : null}
        </>
      ) : null}
    </Screen>
  );
}
