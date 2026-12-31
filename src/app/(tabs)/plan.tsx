import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { PLANS } from '../../domain/categories';
import { currentMonth, expensesForMonth, todayLocal } from '../../domain/dates';
import { detectLeaks, planAllocation } from '../../domain/finance';
import { formatMoney, fromCents } from '../../domain/money';
import { activeReminder, savedTimeLabel } from '../../domain/reminders';
import { aiEnabled, askAi } from '../../services/api';
import { useStore } from '../../state/store';
import { Bar, Button, Chip, Empty, HeaderTitle, Row, Screen, SectionTitle, Segmented, T, useStyles } from '../../ui/components';
import { useColors } from '../../ui/ThemeContext';

interface Diagnosis {
  overallAssessment?: string;
  immediateActionPlan?: string[];
}

type Allocation = ReturnType<typeof planAllocation>;
type Leaks = ReturnType<typeof detectLeaks>;

export default function PlanScreen() {
  const { profile, expenses, debts, incomes } = useStore();
  const [view, setView] = useState<'repartir' | 'recortar'>('repartir');
  const ai = useDiagnosis();
  const colors = useColors();

  const allocation = planAllocation(profile, expenses, debts, profile.plan, new Date(), incomes);
  const leaks = detectLeaks(expensesForMonth(expenses, currentMonth()));
  const saving = leaks.reduce((sum, l) => sum + l.saving, 0);

  return (
    <Screen
      header={
        <>
          <HeaderTitle title="Tu plan" />
          <T w="700" size={56} color={colors.onHeader} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(view === 'repartir' ? allocation.income : saving, profile.currencySymbol)}
          </T>
          <T color={colors.onHeader}>{view === 'repartir' ? 'Ingreso de este mes' : 'Puedes liberar cada mes'}</T>
        </>
      }
    >
      <Segmented value={view} onChange={setView} options={[{ value: 'repartir', label: 'Repartir sueldo' }, { value: 'recortar', label: 'Recortar gastos' }]} />
      {view === 'repartir' ? <Split allocation={allocation} /> : <Cuts leaks={leaks} saving={saving} ai={ai} />}
    </Screen>
  );
}

function useMoney() {
  const { profile } = useStore();
  return (cents: number) => formatMoney(cents, profile.currencySymbol);
}

function usedPercent(used: number, limit: number) {
  if (limit) return (used / limit) * 100;
  return used ? 100 : 0;
}

function PlanPicker() {
  const { profile, change } = useStore();
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <Button label={`Plan ${profile.plan.name}. Cambiar`} variant="outline" onPress={() => setChoosing(!choosing)} />
      {choosing ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PLANS.map((plan) => (
            <Chip
              key={plan.id} label={plan.name} active={plan.id === profile.plan.id}
              onPress={() => { change((r) => r.saveProfile({ ...profile, plan })); setChoosing(false); }}
            />
          ))}
        </View>
      ) : null}
    </>
  );
}

function BudgetCard({ label, used, limit }: Readonly<{ label: string; used: number; limit: number }>) {
  const money = useMoney();
  const colors = useColors();
  const styles = useStyles();
  const over = used > limit;
  return (
    <View style={styles.card}>
      <Row>
        <T w="600" size={17}>{label}</T>
        <T w="600" size={17} color={over ? colors.danger : colors.text}>
          {over ? `Te pasaste ${money(used - limit)}` : `Quedan ${money(limit - used)}`}
        </T>
      </Row>
      <Bar pct={usedPercent(used, limit)} track={colors.bg} color={over ? colors.pink : colors.accent} />
      <T size={13} color={colors.muted}>{money(used)} de {money(limit)}</T>
    </View>
  );
}

function SavingsCard({ allocation }: Readonly<{ allocation: Allocation }>) {
  const { profile } = useStore();
  const money = useMoney();
  const colors = useColors();
  const styles = useStyles();
  const short = allocation.savings < 0;
  const ink = short ? colors.text : colors.onLime;
  const base = `${profile.plan.savings}% de tu ingreso`;
  return (
    <View style={[styles.card, { backgroundColor: short ? colors.dangerSoft : colors.lime }]}>
      <Row>
        <T w="600" size={17} color={ink}>{allocation.debtsFromSavings ? 'Ahorro y deudas' : 'Ahorro'}</T>
        <T w="600" size={17} color={ink}>{short ? `Te pasaste ${money(-allocation.savings)}` : `Aparta ${money(allocation.savings)}`}</T>
      </Row>
      <T size={13} color={ink}>{allocation.debtsFromSavings ? `${base}, menos ${money(allocation.debts.used)} en cuotas` : base}</T>
    </View>
  );
}

function GoalNotice({ time }: Readonly<{ time: string | null }>) {
  const colors = useColors();
  return time ? <T size={13} color={colors.muted}>Aviso diario: {savedTimeLabel(time)}</T> : null;
}

function Goals() {
  const { goals } = useStore();
  const money = useMoney();
  return (
    <>
      <SectionTitle title="Metas de ahorro" right={<Button label="+ Meta" size={14} onPress={() => router.push('/meta')} />} />
      {goals.length === 0 ? <Empty text="Empieza por un fondo de emergencia." /> : null}
      {goals.map((goal) => (
        <Pressable key={goal.id} accessibilityRole="button" onPress={() => router.push(`/meta?id=${goal.id}`)} style={{ gap: 6 }}>
          <Row>
            <T w="600">{goal.name}</T>
            <T w="600">{money(goal.currentCents)} de {money(goal.targetCents)}</T>
          </Row>
          <Bar pct={goal.targetCents ? (goal.currentCents / goal.targetCents) * 100 : 0} height={12} />
          <GoalNotice time={activeReminder(goal)} />
        </Pressable>
      ))}
    </>
  );
}

function Split({ allocation }: Readonly<{ allocation: Allocation }>) {
  const { profile } = useStore();
  return (
    <>
      <PlanPicker />
      <BudgetCard label="Necesidades" {...allocation.needs} />
      <BudgetCard label="Gustos" {...allocation.wants} />
      {profile.plan.debts > 0 ? <BudgetCard label="Deudas" {...allocation.debts} /> : null}
      <SavingsCard allocation={allocation} />
      <Goals />
    </>
  );
}

function Cuts({ leaks, saving, ai }: Readonly<{ leaks: Leaks; saving: number; ai: ReturnType<typeof useDiagnosis> }>) {
  const colors = useColors();
  const money = useMoney();
  const styles = useStyles();
  return (
    <>
      <SectionTitle title="Fugas en tus gastos" />
      {leaks.length === 0 ? <Empty text="Este mes no veo fugas. Anota tus gastos para revisarlos." /> : null}
      {leaks.map((leak) => (
        <Row key={leak.title} style={{ padding: 14, borderRadius: 20, backgroundColor: colors.dangerSoft }}>
          <View style={{ flex: 1 }}>
            <T w="600">{leak.title}</T>
            <T size={13}>{money(leak.total)} este mes, recorta {leak.cutPct}%</T>
          </View>
          <T w="700" size={20}>{money(leak.saving)}</T>
        </Row>
      ))}
      {saving > 0 ? (
        <View style={[styles.card, { backgroundColor: colors.lime }]}>
          <T w="600" size={17} color={colors.onLime}>En un año serían</T>
          <T w="700" size={30} color={colors.onLime}>{money(saving * 12)}</T>
        </View>
      ) : null}
      {aiEnabled ? <AiDiagnosis {...ai} /> : null}
    </>
  );
}

function useDiagnosis() {
  const { profile, expenses, debts, repo } = useStore();
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [busy, setBusy] = useState(false);

  async function diagnose() {
    setBusy(true);
    try {
      const month = expensesForMonth(expenses, currentMonth());
      setDiagnosis(
        await askAi<Diagnosis>(repo, 'diagnose', {
          profileType: profile.kind, profileName: profile.name, currency: profile.currency, period: todayLocal(),
          salary: fromCents(profile.salaryCents), extraIncome: fromCents(profile.extraIncomeCents),
          expenses: month.map((e) => ({ title: e.title, amount: fromCents(e.amountCents), category: e.category, type: e.type })),
          debts: debts.map((d) => ({
            name: d.name, totalBalance: fromCents(d.balanceCents), monthlyPayment: fromCents(d.monthlyPaymentCents), interestRate: d.annualRate,
          })),
        }),
      );
    } catch (error) {
      Alert.alert('No se pudo usar la IA', error instanceof Error ? error.message : 'Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return { diagnosis, busy, diagnose };
}

function AiDiagnosis({ diagnosis, busy, diagnose }: Readonly<ReturnType<typeof useDiagnosis>>) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <>
      {busy ? <ActivityIndicator size="large" color={colors.accent} /> : null}
      <Button label="Pedir diagnóstico a la IA" disabled={busy} onPress={diagnose} />
      {diagnosis ? (
        <View style={styles.card}>
          <T w="600" size={17}>Diagnóstico</T>
          <T>{diagnosis.overallAssessment}</T>
          {diagnosis.immediateActionPlan?.map((step, i) => <T key={step}>{i + 1}. {step}</T>)}
          <T size={13} color={colors.muted}>Respuesta generada por IA. Revísala antes de decidir.</T>
          <Button label="Reportar respuesta" variant="link" onPress={() => router.push('/reportar?origen=diagnostico')} />
        </View>
      ) : null}
    </>
  );
}
