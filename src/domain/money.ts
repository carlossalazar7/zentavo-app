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
