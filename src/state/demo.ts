// Datos de ejemplo, solo para las capturas de pantalla (EXPO_PUBLIC_DEMO=1).
import type { Repository } from '../data/repository';
import { addDays, currentMonth, shiftMonth, todayLocal } from '../domain/dates';
import { DEFAULT_PLAN } from '../domain/categories';

export function seedDemo(repo: Repository) {
  if (repo.setting('demo') === 'yes') return;
  const profileId = 'demo';
  const today = Number(todayLocal().slice(8));
  const day = (n: number) => `${currentMonth()}-${String(Math.min(n, today)).padStart(2, '0')}`;

  repo.saveProfile({
    id: profileId, name: 'Personal', kind: 'Personal', salaryCents: 120000, extraIncomeCents: 8000,
    payFrequency: 'Quincenal', currency: 'USD', currencySymbol: '$', plan: DEFAULT_PLAN,
  });
  repo.setSetting('active_profile', profileId);

  const expenses = [
    ['Alquiler', 30000, 'Vivienda y Alquiler', 'Necesidad', 1, 'Transferencia'],
    ['Súper de la semana', 8650, 'Alimentación y Supermercado', 'Necesidad', 5, 'Tarjeta de Débito'],
    ['Recibo de luz', 2840, 'Servicios Básicos (Luz, Agua, Gas, Net)', 'Necesidad', 9, 'Transferencia'],
    ['Gasolina', 3500, 'Transporte y Movilidad', 'Necesidad', 14, 'Tarjeta de Crédito'],
    ['Netflix', 1299, 'Suscripciones y Apps (Netflix, Spotify)', 'Deseo', 16, 'Tarjeta de Crédito'],
    ['Pupusas con la familia', 1875, 'Restaurantes y Delivery', 'Deseo', 21, 'Efectivo'],
    ['Café', 325, 'Gastos Hormiga (Café, Snacks, Kiosco)', 'Deseo', 27, 'Efectivo'],
  ] as const;
  expenses.forEach(([title, amountCents, category, type, d, paymentMethod], i) =>
    repo.save('expenses', {
      id: `demo-expense-${i}`, profileId, title, amountCents, category, type, date: day(d), paymentMethod,
      isRecurring: title === 'Alquiler' || title === 'Netflix', isLeak: false,
      installmentNumber: null, totalInstallments: null, notes: '',
    }),
  );

  repo.save('debts', {
    id: 'demo-debt-1', profileId, name: 'Tarjeta de crédito', creditor: 'Banco', balanceCents: 84000,
    monthlyPaymentCents: 8500, minimumPaymentCents: 3500, annualRate: 36, dueDay: 30,
    category: 'Tarjeta de Crédito', paidMonth: null, notes: '',
  });
  repo.save('debts', {
    id: 'demo-debt-2', profileId, name: 'Préstamo de la moto', creditor: 'Financiera', balanceCents: 126000,
    monthlyPaymentCents: 7200, minimumPaymentCents: 7200, annualRate: 18, dueDay: 15,
    category: 'Préstamo Personal', paidMonth: currentMonth(), notes: '',
  });
  repo.save('goals', { id: 'demo-goal-1', profileId, name: 'Fondo de emergencia', targetCents: 150000, currentCents: 45000 });
  repo.save('goals', { id: 'demo-goal-2', profileId, name: 'Viaje a la playa', targetCents: 30000, currentCents: 21000 });
  [['Alimentación y Supermercado', 15000], ['Transporte y Movilidad', 4000], ['Restaurantes y Delivery', 2000]].forEach(
    ([category, limitCents], i) =>
      repo.save('budgets', { id: `demo-budget-${i}`, profileId, category: category as string, limitCents: limitCents as number }),
  );
  // Meses anteriores para el resumen, una categoría propia y dos ingresos sueltos.
  [45500, 49800, 47000, 54100, 52030].forEach((amountCents, i) =>
    repo.save('expenses', {
      id: `demo-past-${i}`, profileId, title: `Gastos del mes ${i + 1}`, amountCents, category: 'Otros Imprevistos',
      type: 'Deseo', date: `${shiftMonth(currentMonth(), i - 5)}-10`, paymentMethod: 'Efectivo', isRecurring: false,
      isLeak: false, installmentNumber: null, totalInstallments: null, notes: '',
    }),
  );
  repo.saveCategory({ id: 'demo-category-1', profileId, name: 'Iglesia', type: 'Deseo', color: '#FF8FA3' });
  repo.save('incomes', { id: 'demo-income-1', profileId, title: 'De mi tía', amountCents: 5000, source: 'Remesa', date: day(5) });
  repo.save('incomes', { id: 'demo-income-2', profileId, title: 'Diseño para un amigo', amountCents: 6000, source: 'Trabajo extra', date: day(12) });
  // Gastos repetidos (botones de un toque) y abonos a las metas.
  const ago = (days: number) => addDays(todayLocal(), -days);
  ([['Bus', 50, 'Transporte y Movilidad', 1], ['Bus', 50, 'Transporte y Movilidad', 2], ['Bus', 50, 'Transporte y Movilidad', 3],
    ['Café', 325, 'Gastos Hormiga (Café, Snacks, Kiosco)', 1], ['Pupusas', 500, 'Restaurantes y Delivery', 2],
    ['Pupusas', 500, 'Restaurantes y Delivery', 4]] as const).forEach(([title, amountCents, category, days], i) =>
    repo.save('expenses', {
      id: `demo-quick-${i}`, profileId, title, amountCents, category, type: 'Deseo', date: ago(days),
      paymentMethod: 'Efectivo', isRecurring: false, isLeak: false, installmentNumber: null, totalInstallments: null, notes: '',
    }));
  const goals = repo.list('goals', profileId);
  repo.addDeposit(goals.find((g) => g.id === 'demo-goal-2')!, 2000, ago(2));
  repo.addDeposit(goals.find((g) => g.id === 'demo-goal-1')!, 2500, ago(6));
  repo.setSetting('demo', 'yes');
}
