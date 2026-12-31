import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, palettes, type Palette, type Weight } from './theme';
import { useColors } from './ThemeContext';

/** Texto en Fredoka. Con fuentes propias el grosor se elige por familia, no con fontWeight. */
export function T({ w = '400', size = 15, color, style, ...props }:
  Readonly<TextProps & { w?: Weight; size?: number; color?: string }>) {
  const colors = useColors();
  return (
    <Text
      {...props}
      style={[{ fontFamily: fonts[w], fontSize: size, color: color ?? colors.text, fontVariant: ['tabular-nums'] }, style as TextStyle]}
    />
  );
}

export function Screen({ header, children, footer }: Readonly<{ header: ReactNode; children: ReactNode; footer?: ReactNode }>) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>{header}</View>
        <View style={styles.body}>{children}</View>
      </ScrollView>
      <View style={[styles.statusBar, { height: insets.top }]} />
      {footer}
    </KeyboardAvoidingView>
  );
}

export function Row({ children, style }: Readonly<{ children: ReactNode; style?: StyleProp<ViewStyle> }>) {
  const styles = useStyles();
  return <View style={[styles.row, style]}>{children}</View>;
}

export function HeaderTitle({ title, right }: Readonly<{ title: string; right?: ReactNode }>) {
  const colors = useColors();
  return (
    <Row>
      <T w="600" size={24} color={colors.onHeader} accessibilityRole="header">{title}</T>
      {right}
    </Row>
  );
}

export function SectionTitle({ title, right }: Readonly<{ title: string; right?: ReactNode }>) {
  return (
    <Row>
      <T w="600" size={19} accessibilityRole="header">{title}</T>
      {right}
    </Row>
  );
}

const buttonStyles = (c: Palette) => {
  // En oscuro el botón principal es lima, para que no desaparezca contra el fondo.
  const dark = c.bg === palettes.dark.bg;
  const solid = (bg: string, fg: string) => ({ bg, fg, border: bg });
  return {
    ink: dark ? solid(c.lime, c.onLime) : solid(c.text, c.lime),
    dark: dark ? solid(c.headerTrack, c.onHeader) : solid(c.text, c.onHeader),
    violet: solid(c.accent, c.onAccent),
    lime: solid(c.lime, c.onLime),
    soft: solid(c.surface, c.text),
    outline: { bg: c.bg, fg: c.accent, border: c.accent },
    header: solid(c.headerTrack, c.onHeader),
    link: { bg: 'transparent', fg: c.accent, border: 'transparent' },
    danger: { bg: 'transparent', fg: c.danger, border: 'transparent' },
  };
};

export type ButtonVariant = keyof ReturnType<typeof buttonStyles>;

function buttonOpacity(disabled: boolean | undefined, pressed: boolean) {
  if (disabled) return 0.5;
  return pressed ? 0.75 : 1;
}

export function Button({ label, onPress, variant = 'ink', disabled, style, size = 15 }: Readonly<{
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: number;
}>) {
  const v = buttonStyles(useColors())[variant];
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border, opacity: buttonOpacity(disabled, pressed) },
        style,
      ]}
    >
      <T w="600" size={size} color={v.fg}>{label}</T>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, dot }: Readonly<{
  label: string; active: boolean; onPress: () => void; dot?: string;
}>) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: colors.lime }]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <T w={active ? '600' : '500'} size={14} color={active ? colors.onLime : colors.text}>{label}</T>
    </Pressable>
  );
}

export function Segmented<V extends string>({ options, value, onChange, light }: Readonly<{
  options: { value: V; label: string }[];
  value: V;
  onChange: (value: NoInfer<V>) => void;
  light?: boolean;
}>) {
  const colors = useColors();
  const styles = useStyles();
  const activeText = light ? colors.text : colors.onAccent;
  return (
    <View style={styles.segmented}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active && { backgroundColor: light ? colors.bg : colors.accent }]}
          >
            <T w={active ? '600' : '500'} size={14} color={active ? activeText : colors.text}>
              {option.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Bar({ pct, color, track, height = 10 }:
  Readonly<{ pct: number; color?: string; track?: string; height?: number }>) {
  const colors = useColors();
  const width = `${Math.max(0, Math.min(100, pct))}%` as const;
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track ?? colors.surface, overflow: 'hidden' }}>
      <View style={{ width, height, borderRadius: height / 2, backgroundColor: color ?? colors.accent }} />
    </View>
  );
}

export function Field({ label, style, ...props }: Readonly<TextInputProps & { label?: string }>) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={{ gap: 6 }}>
      {label ? <T w="500">{label}</T> : null}
      <TextInput
        accessibilityLabel={label ?? props.placeholder}
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, style]}
      />
    </View>
  );
}

export function Empty({ text }: Readonly<{ text: string }>) {
  const colors = useColors();
  return (
    <View style={{ padding: 16, borderRadius: 20, backgroundColor: colors.surface }}>
      <T color={colors.muted}>{text}</T>
    </View>
  );
}

const makeStyles = (colors: Palette) => StyleSheet.create({
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.header, pointerEvents: 'none' },
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.header, paddingHorizontal: 24, paddingBottom: 24,
    borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 6,
  },
  body: { paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  button: {
    minHeight: 46, paddingHorizontal: 18, borderRadius: 28, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  chip: {
    minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.surface,
    flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
  },
  segmented: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 26, backgroundColor: colors.surface },
  dot: { width: 12, height: 12, borderRadius: 6 },
  segment: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  input: {
    minHeight: 48, borderWidth: 2, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 14,
    fontFamily: fonts['400'], fontSize: 16, color: colors.text,
  },
  card: { padding: 14, borderRadius: 24, backgroundColor: colors.surface, gap: 8 },
  listRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10,
    paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 2, borderBottomColor: colors.surface,
  },
});

const sheets = { light: makeStyles(palettes.light), dark: makeStyles(palettes.dark) };

export const useStyles = () => (useColors() === palettes.dark ? sheets.dark : sheets.light);
