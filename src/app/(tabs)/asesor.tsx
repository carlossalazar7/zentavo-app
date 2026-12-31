import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { currentMonth, expensesForMonth, MONTHS } from '../../domain/dates';
import { debtMetrics, monthSummary } from '../../domain/finance';
import { formatMoney, fromCents } from '../../domain/money';
import { advisorEnabled, askAi } from '../../services/api';
import { useStore } from '../../state/store';
import { Button, Field, HeaderTitle, Row, Screen, T } from '../../ui/components';
import { useColors } from '../../ui/ThemeContext';

const SUGGESTIONS = ['¿Qué deuda pago primero?', '¿Dónde puedo recortar?', 'Armar mi fondo de emergencia'];

function Advisor() {
  const { profile, expenses, debts, messages, repo, change } = useStore();
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const colors = useColors();
  const summary = monthSummary(profile, expenses, debts);
  const money = (cents: number) => formatMoney(cents, profile.currencySymbol);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      const data = await askAi<{ reply: string }>(repo, 'chat', {
        messages: [...messages.slice(-10), { role: 'user', content }].map((m) => ({ role: m.role, content: m.content })),
        financialContext: {
          profileName: profile.name, profileType: profile.kind, currency: profile.currency,
          salary: fromCents(profile.salaryCents), extraIncome: fromCents(profile.extraIncomeCents),
          availableThisMonth: fromCents(summary.available),
          expenses: expensesForMonth(expenses, currentMonth()).map((e) => ({
            title: e.title, amount: fromCents(e.amountCents), category: e.category, type: e.type,
          })),
          debts: debts.map((d) => ({
            name: d.name, totalBalance: fromCents(d.balanceCents), monthlyPayment: fromCents(d.monthlyPaymentCents), interestRate: d.annualRate,
          })),
        },
      });
      change((r) => {
        const at = Date.now();
        r.save('messages', { id: r.newId(), profileId: profile.id, role: 'user', content, createdAt: new Date(at).toISOString() });
        r.save('messages', { id: r.newId(), profileId: profile.id, role: 'model', content: data.reply, createdAt: new Date(at + 1).toISOString() });
      });
      setQuestion('');
    } catch (error) {
      Alert.alert('No se pudo usar la IA', error instanceof Error ? error.message : 'Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  const clear = () =>
    Alert.alert('¿Borrar el chat?', 'Se borran los mensajes de este perfil.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => change((r) => messages.forEach((m) => r.remove('messages', m.id))) },
    ]);

  const bubble = { maxWidth: '85%' as const, padding: 14, borderRadius: 22 };

  return (
    <Screen
      header={
        <>
          <HeaderTitle title="Tu asesor" right={messages.length ? <Button label="Borrar chat" variant="header" size={14} onPress={clear} /> : null} />
          <T size={14} color={colors.onHeader}>Conoce tus números de {MONTHS[new Date().getMonth()]}</T>
        </>
      }
      footer={
        <Row style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <View style={{ flex: 1 }}>
            <Field placeholder="Escribe tu pregunta" value={question} onChangeText={setQuestion} />
          </View>
          <Button label="Enviar" disabled={busy || !question.trim()} onPress={() => send(question)} />
        </Row>
      }
    >
      <View style={[bubble, { backgroundColor: colors.surface, alignSelf: 'flex-start' }]}>
        <T>
          Hola. Este mes te quedan {money(summary.available)} y tus deudas están en nivel {debtMetrics(debts, summary.income).level.toLowerCase()}. ¿Qué quieres revisar?
        </T>
      </View>

      {messages.map((m) =>
        m.role === 'user' ? (
          <View key={m.id} style={[bubble, { backgroundColor: colors.accent, alignSelf: 'flex-end' }]}>
            <T color={colors.onAccent}>{m.content}</T>
          </View>
        ) : (
          <View key={m.id} style={[bubble, { backgroundColor: colors.surface, alignSelf: 'flex-start' }]}>
            <T selectable>{m.content.replace(/\*\*/g, '')}</T>
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.push(`/reportar?mensaje=${m.id}`)}>
              <T size={13} color={colors.accent} style={{ marginTop: 8 }}>Reportar respuesta</T>
            </Pressable>
          </View>
        ),
      )}
      {busy ? <ActivityIndicator color={colors.accent} /> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {SUGGESTIONS.map((s) => (
          <Button key={s} label={s} variant="soft" size={14} disabled={busy} onPress={() => send(s)} />
        ))}
      </View>
      <T size={13} color={colors.muted}>Las respuestas las genera una IA y pueden tener errores. No sustituyen a un asesor profesional.</T>
    </Screen>
  );
}

export default function AdvisorRoute() {
  return advisorEnabled ? <Advisor /> : <Redirect href="/" />;
}
