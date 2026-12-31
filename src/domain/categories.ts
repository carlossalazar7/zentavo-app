import type { CustomCategory, ExpenseType, IncomeSource, Plan } from './types';

export interface Category {
  name: string; // mismo nombre que la versión web, para poder importar respaldos
  short: string;
  type: ExpenseType;
  color?: string; // solo las categorías propias
}

export const CATEGORIES: Category[] = [
  { name: 'Alimentación y Supermercado', short: 'Alimentación', type: 'Necesidad' },
  { name: 'Transporte y Movilidad', short: 'Transporte', type: 'Necesidad' },
  { name: 'Servicios Básicos (Luz, Agua, Gas, Net)', short: 'Servicios', type: 'Necesidad' },
  { name: 'Gastos Hormiga (Café, Snacks, Kiosco)', short: 'Gasto hormiga', type: 'Deseo' },
  { name: 'Vivienda y Alquiler', short: 'Vivienda', type: 'Necesidad' },
  { name: 'Salud y Medicamentos', short: 'Salud', type: 'Necesidad' },
  { name: 'Cuotas de Deudas y Tarjetas', short: 'Deudas', type: 'Deuda' },
  { name: 'Suscripciones y Apps (Netflix, Spotify)', short: 'Suscripciones', type: 'Deseo' },
  { name: 'Restaurantes y Delivery', short: 'Restaurantes', type: 'Deseo' },
  { name: 'Entretenimiento, Salidas y Hobbies', short: 'Entretenimiento', type: 'Deseo' },
  { name: 'Ropa y Calzado', short: 'Ropa', type: 'Deseo' },
  { name: 'Educación y Cursos', short: 'Educación', type: 'Necesidad' },
  { name: 'Otros Imprevistos', short: 'Otros', type: 'Deseo' },
];

/** La IA y los respaldos pueden traer nombres abreviados; se busca la categoría más cercana. */
export function matchCategory(name: string | undefined): Category {
  const value = (name ?? '').trim().toLowerCase();
  const found =
    CATEGORIES.find((c) => c.name.toLowerCase() === value || c.short.toLowerCase() === value) ??
    CATEGORIES.find((c) => value.length > 2 && c.name.toLowerCase().includes(value)) ??
    CATEGORIES.find((c) => value.includes(c.short.toLowerCase()));
  return found ?? CATEGORIES[CATEGORIES.length - 1]!;
}

export function shortName(category: string): string {
  return CATEGORIES.find((c) => c.name === category)?.short ?? category;
}

export const CATEGORY_COLORS = ['#5B3FD6', '#D4F56A', '#FF8FA3', '#7CC8F2', '#FFB454', '#4FBF8B'];

export const INCOME_SOURCES: IncomeSource[] = ['Remesa', 'Trabajo extra', 'Venta', 'Regalo', 'Otro'];

/** Las categorías de la app seguidas de las propias. */
export const allCategories = (custom: CustomCategory[]): Category[] => [
  ...CATEGORIES,
  ...custom.map((c) => ({ name: c.name, short: c.name, type: c.type, color: c.color })),
];

/** Por qué no se puede usar un nombre de categoría; `null` si está libre. */
export function categoryNameProblem(name: string, custom: CustomCategory[], editingId?: string): string | null {
  const value = name.trim().toLowerCase();
  if (!value) return 'Escribe un nombre.';
  const taken = [
    ...CATEGORIES.flatMap((c) => [c.name, c.short]),
    ...custom.filter((c) => c.id !== editingId).map((c) => c.name),
  ];
  return taken.some((n) => n.toLowerCase() === value) ? 'Ya tienes una categoría con ese nombre.' : null;
}

export const PLANS: Plan[] = [
  { id: 'standard-50-30-20', name: 'Tradicional 50 / 30 / 20', needs: 50, wants: 30, debts: 0, savings: 20 },
  { id: 'anti-debt-50-15-35', name: 'Anti-deudas', needs: 50, wants: 15, debts: 25, savings: 10 },
  { id: 'crisis-relief-60-10-30', name: 'Supervivencia', needs: 60, wants: 10, debts: 25, savings: 5 },
  { id: 'aggressive-savings-40-20-40', name: 'Ahorro agresivo', needs: 40, wants: 20, debts: 0, savings: 40 },
];

export const DEFAULT_PLAN = PLANS[0]!;

export const PAYMENT_METHODS = [
  'Efectivo',
  'Tarjeta de Débito',
  'Tarjeta de Crédito',
  'Transferencia',
  'Mercado Pago / Billetera Virtual',
] as const;

export const CURRENCIES = [
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GTQ', symbol: 'Q' },
  { code: 'CRC', symbol: '₡' },
  { code: 'MXN', symbol: '$' },
  { code: 'COP', symbol: '$' },
  { code: 'PEN', symbol: 'S/' },
];
