function withThousands(digits: string) {
  let out = digits;
  for (let i = digits.length - 3; i > 0; i -= 3) out = `${out.slice(0, i)},${out.slice(i)}`;
  return out;
}

/** "$1,234.50". No depende de Intl, que varía según el teléfono. */
export function formatMoney(cents: number, symbol = '$'): string {
  const value = Math.round(Math.abs(cents));
  const whole = withThousands(String(Math.floor(value / 100)));
  const rest = value % 100;
  const decimals = rest === 0 ? '' : `.${String(rest).padStart(2, '0')}`;
  return `${cents < 0 && value > 0 ? '-' : ''}${symbol}${whole}${decimals}`;
}

/** Dígitos enteros que admite un monto: hasta 999,999,999.99. */
export const AMOUNT_DIGITS = 9;
const MAX_CENTS = 10 ** AMOUNT_DIGITS * 100 - 1;

/** Un monto guardado, listo para editarlo en un campo. */
export const amountFromCents = (cents: number): string => formatMoney(Math.min(Math.max(cents, 0), MAX_CENTS), '');

const onlyNumber = (text: string) => text.replace(/[^\d.,]/g, '');
const withoutCommas = (text: string) => text.replaceAll(',', '');

/** Corrige lo que el teclado no resuelve solo: la coma como punto decimal y el borrado sobre una coma de miles. */
function meant(before: string, text: string): string {
  const added = text.length - before.length;
  if (added === 1 && text.endsWith(',')) return `${before}.`;
  // Algo pegado como "6,75".
  if (added > 1 && !text.includes('.')) return text.replace(/,(\d{1,2})$/, '.$1');
  if (added === -1 && withoutCommas(before) === withoutCommas(text)) {
    // Se borró una coma, que se volvería a poner sola: se borra también el dígito anterior.
    const comma = [...before].findIndex((char, i) => char !== text[i]);
    return text.slice(0, comma - 1) + text.slice(comma);
  }
  return text;
}

/**
 * Da forma a un número mientras se escribe: comas de miles, punto decimal, 2 decimales
 * y como mucho `digits` dígitos enteros. `previous` es lo que el campo tenía antes.
 */
export function typeAmount(previous: string, next: string, digits = AMOUNT_DIGITS): string {
  const before = onlyNumber(previous);
  const typed = onlyNumber(next);
  const [integer = '', ...decimals] = withoutCommas(meant(before, typed)).split('.');
  let whole = integer.replace(/^0+(?=\d)/, '');
  if (whole.length > digits) {
    if (typed.length - before.length === 1) return before;
    whole = whole.slice(0, digits);
  }
  const grouped = withThousands(whole);
  return decimals.length ? `${grouped || '0'}.${decimals.join('').slice(0, 2)}` : grouped;
}

/** Un número entero con tope, como el día de pago o las cuotas. */
export function typeWhole(previous: string, next: string, max: number): string {
  const digits = next.replace(/\D/g, '');
  return Number(digits) > max && digits.length >= previous.length ? previous : digits;
}

/** Convierte lo que escribe la persona ("1,234.50", "6,75", "$12") a centavos. */
export function parseMoney(input: string): number | null {
  let text = input.replace(/[^\d.,]/g, '');
  if (!/\d/.test(text)) return null;
  // Una coma seguida de 1 o 2 dígitos al final es el separador decimal.
  if (/,\d{1,2}$/.test(text) && !text.includes('.')) text = text.replace(/,(\d{1,2})$/, '.$1');
  const value = Number(text.replace(/,/g, ''));
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

export const toCents = (units: unknown): number => Math.round((Number(units) || 0) * 100);
export const fromCents = (cents: number): number => cents / 100;
