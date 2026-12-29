import { isFromEarlierMonth, repeats, retireOlder, seriesKey } from './dates';
import type { Expense } from './types';

/** Un pago repetido que se está viendo en un mes posterior al que se anotó. */
export const startedEarlier = (source: Expense, viewMonth: string) =>
  repeats(source) && isFromEarlierMonth(source, viewMonth);

/** Lo que hay que guardar al crear o editar un gasto, sin cambiar los meses anteriores. */
export function changesForSave(expenses: Expense[], source: Expense | undefined, viewMonth: string, next: Expense): Expense[] {
  if (!source) return [next];
  if (startedEarlier(source, viewMonth)) return [{ ...source, endMonth: viewMonth }, next];
  if (seriesKey(source) === seriesKey(next)) return [next];
  return [...retireOlder(expenses, source, source.date.slice(0, 7)), next];
}

/** Lo que hay que guardar y borrar para quitar un gasto desde el mes que se está viendo. */
export function changesForDelete(expenses: Expense[], source: Expense, viewMonth: string) {
  if (startedEarlier(source, viewMonth)) return { save: [{ ...source, endMonth: viewMonth }], removeId: null };
  const older = repeats(source) ? retireOlder(expenses, source, source.date.slice(0, 7)) : [];
  return { save: older, removeId: source.id };
}
