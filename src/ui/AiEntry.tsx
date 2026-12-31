import { launchCameraAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';
import { matchCategory, PAYMENT_METHODS } from '../domain/categories';
import { isValidDate, todayLocal } from '../domain/dates';
import { formatMoney, toCents } from '../domain/money';
import type { Expense, ExpenseType, PaymentMethod } from '../domain/types';
import { askAi } from '../services/api';
import { useStore } from '../state/store';
import { Button, Field, T } from './components';
import { useColors } from './ThemeContext';

interface ParsedExpense {
  title?: string; merchant?: string; amount?: number; totalAmount?: number; category?: string;
  type?: string; paymentMethod?: string; date?: string; notes?: string;
}

/** Lo que la IA entendió, ya limpio, para rellenar el formulario. */
export interface Draft {
  amount: string;
  title: string;
  category: string;
  type: ExpenseType;
  method: PaymentMethod;
  date: string | null;
  notes: string;
}

const typeOf = (value: string | undefined, fallback: ExpenseType): ExpenseType =>
  value === 'Necesidad' || value === 'Deseo' || value === 'Deuda' ? value : fallback;

function toDraft(parsed: ParsedExpense): Draft {
  const found = matchCategory(parsed.category);
  return {
    amount: String(parsed.amount ?? parsed.totalAmount ?? ''),
    title: parsed.title ?? parsed.merchant ?? '',
    category: found.name,
    type: typeOf(parsed.type, found.type),
    method: PAYMENT_METHODS.find((m) => m === parsed.paymentMethod) ?? 'Efectivo',
    date: parsed.date && isValidDate(parsed.date) ? parsed.date : null,
    notes: parsed.notes ?? '',
  };
}

/** Anotar con una frase o con la foto del ticket. Solo aparece cuando la IA está encendida. */
export function AiEntry({ mode, onDraft, onSaved }: Readonly<{
  mode: 'ia' | 'ticket';
  onDraft: (draft: Draft) => void;
  onSaved: () => void;
}>) {
  const { profile, repo, change } = useStore();
  const colors = useColors();
  const [sentence, setSentence] = useState('');
  const [busy, setBusy] = useState(false);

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

  function saveAll(rows: Expense[]) {
    change((r) => {
      rows.forEach((row) => r.save('expenses', row));
      r.setSetting('last_entry', todayLocal());
    });
    onSaved();
  }

  function toExpense(item: ParsedExpense): Expense {
    const draft = toDraft(item);
    return {
      id: repo.newId(), profileId: profile.id, title: draft.title || 'Gasto', amountCents: toCents(item.amount),
      category: draft.category, type: draft.type, date: draft.date ?? todayLocal(), paymentMethod: draft.method,
      isRecurring: false, isLeak: false, installmentNumber: null, totalInstallments: null, notes: draft.notes,
    };
  }

  async function readSentence() {
    const data = await askAi<{ expenses: ParsedExpense[] }>(repo, 'parse-expense', {
      text: sentence, currency: profile.currency, today: todayLocal(),
    });
    const items = data.expenses?.filter((e) => toCents(e.amount) > 0) ?? [];
    if (items.length === 0) throw new Error('No encontré un gasto en la frase. Incluye el monto.');
    if (items.length === 1) return onDraft(toDraft(items[0]!));
    const rows = items.map(toExpense);
    const detail = rows.map((r) => `${r.title}: ${formatMoney(r.amountCents, profile.currencySymbol)}`).join('\n');
    Alert.alert(`¿Guardar ${rows.length} gastos?`, detail, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Guardar', onPress: () => saveAll(rows) },
    ]);
  }

  async function scan() {
    const permission = await requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Permite el uso de la cámara en los ajustes del teléfono.');
    const result = await launchCameraAsync({ base64: true, quality: 0.5 });
    const photo = result.canceled ? null : result.assets[0];
    if (!photo?.base64) return;
    const data = await askAi<{ result: ParsedExpense }>(repo, 'scan-receipt', {
      imageBase64: photo.base64, mimeType: photo.mimeType ?? 'image/jpeg',
      currency: profile.currency, profileType: profile.kind,
    });
    onDraft(toDraft(data.result));
  }

  return (
    <>
      {busy ? <ActivityIndicator size="large" color={colors.accent} /> : null}
      {mode === 'ia' ? (
        <>
          <Field label="Cuéntalo como hablas" placeholder="Ayer gasté 12 en el almuerzo" value={sentence} onChangeText={setSentence} multiline />
          <Button label="Anotar con IA" variant="violet" disabled={busy || !sentence.trim()} onPress={() => withAi(readSentence)} />
        </>
      ) : (
        <>
          <T color={colors.muted}>Toma una foto del ticket completo, con buena luz. Podrás revisar los datos antes de guardar.</T>
          <Button label="Abrir cámara" variant="violet" disabled={busy} onPress={() => withAi(scan)} />
        </>
      )}
    </>
  );
}
