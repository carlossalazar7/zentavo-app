import { TextInput, View, type TextInputProps } from 'react-native';
import { AMOUNT_DIGITS, typeAmount } from '../domain/money';
import { useStore } from '../state/store';
import { T, useStyles } from './components';
import { fonts } from './theme';
import { useColors } from './ThemeContext';

type Props = Readonly<Omit<TextInputProps, 'value' | 'onChangeText' | 'style'> & {
  value: string;
  onChangeText: (value: string) => void;
  label: string;
  /** Símbolo de la moneda; por defecto, el del perfil. */
  symbol?: string;
  /** El monto grande y centrado de las pantallas para anotar. */
  large?: boolean;
  hint?: string;
}>;

const isFull = (value: string) => value.split('.')[0]!.replaceAll(',', '').length >= AMOUNT_DIGITS;

/** El número grande se achica al crecer, para que siempre se vea completo. */
function largeSize(length: number) {
  if (length > 12) return 40;
  return length > 9 ? 48 : 56;
}

/** Campo para escribir dinero: pone las comas solo y no deja pasar del máximo. */
export function MoneyField({ value, onChangeText, label, symbol, large, hint, ...props }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const { profile } = useStore();
  const sign = symbol ?? profile.currencySymbol;
  const full = isFull(value);
  const notice = full ? `Máximo: ${sign}999,999,999.99` : hint;
  const shown = large && value ? `${sign}${value}` : value;
  const input = (
    <TextInput
      accessibilityLabel={label}
      placeholder="0.00"
      placeholderTextColor={colors.muted}
      keyboardType="decimal-pad"
      {...props}
      value={shown}
      onChangeText={(text) => onChangeText(typeAmount(value, text))}
      style={large
        ? { height: 84, textAlign: 'center', fontSize: largeSize(shown.length), fontFamily: fonts['700'], color: colors.text }
        : { flex: 1, paddingVertical: 8, fontSize: 18, fontFamily: fonts['600'], color: colors.text }}
    />
  );

  return (
    <View style={{ gap: 6 }}>
      <T w="500">{label}</T>
      {large ? input : (
        <View style={[styles.input, { flexDirection: 'row', alignItems: 'center', gap: 6 }, full && { borderColor: colors.accent }]}>
          <T w="600" size={18} color={colors.muted}>{sign}</T>
          {input}
        </View>
      )}
      {notice ? (
        <T size={14} color={full ? colors.accent : colors.muted} style={large ? { textAlign: 'center' } : undefined}>{notice}</T>
      ) : null}
    </View>
  );
}
