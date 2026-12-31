import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, type Weight } from './theme';

/** Texto en Fredoka. Con fuentes propias el grosor se elige por familia, no con fontWeight. */
export function T({ w = '400', size = 15, color = colors.ink, style, ...props }:
  Readonly<TextProps & { w?: Weight; size?: number; color?: string }>) {
  return (
    <Text
      {...props}
      style={[{ fontFamily: fonts[w], fontSize: size, color, fontVariant: ['tabular-nums'] }, style as TextStyle]}
    />
  );
}

export function Screen({ header, children, footer }: Readonly<{ header: ReactNode; children: ReactNode; footer?: ReactNode }>) {
  const insets = useSafeAreaInsets();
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
  return <View style={[styles.row, style]}>{children}</View>;
}

export function HeaderTitle({ title, right }: Readonly<{ title: string; right?: ReactNode }>) {
  return (
    <Row>
      <T w="600" size={24} color={colors.white} accessibilityRole="header">{title}</T>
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

const buttonStyles = {
  ink: { bg: colors.ink, fg: colors.lime, border: colors.ink },
  dark: { bg: colors.ink, fg: colors.white, border: colors.ink },
  violet: { bg: colors.violet, fg: colors.white, border: colors.violet },
  lime: { bg: colors.lime, fg: colors.ink, border: colors.lime },
  soft: { bg: colors.lavender, fg: colors.ink, border: colors.lavender },
  outline: { bg: colors.white, fg: colors.violet, border: colors.violet },
  header: { bg: colors.violetTrack, fg: colors.white, border: colors.violetTrack },
  link: { bg: 'transparent', fg: colors.violet, border: 'transparent' },
  danger: { bg: 'transparent', fg: colors.red, border: 'transparent' },
};

function buttonOpacity(disabled: boolean | undefined, pressed: boolean) {
  if (disabled) return 0.5;
  return pressed ? 0.75 : 1;
}

export function Button({ label, onPress, variant = 'ink', disabled, style, size = 15 }: Readonly<{
  label: string;
  onPress: () => void;
  variant?: keyof typeof buttonStyles;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: number;
}>) {
  const v = buttonStyles[variant];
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

export function Chip({ label, active, onPress }: Readonly<{ label: string; active: boolean; onPress: () => void }>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, active && { backgroundColor: colors.lime }]}
    >
      <T w={active ? '600' : '500'} size={14}>{label}</T>
    </Pressable>
  );
}

export function Segmented<V extends string>({ options, value, onChange, light }: Readonly<{
  options: { value: V; label: string }[];
  value: V;
  onChange: (value: NoInfer<V>) => void;
  light?: boolean;
}>) {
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
            style={[styles.segment, active && { backgroundColor: light ? colors.white : colors.violet }]}
          >
            <T w={active ? '600' : '500'} size={14} color={active && !light ? colors.white : colors.ink}>
              {option.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Bar({ pct, color = colors.violet, track = colors.lavender, height = 10 }:
  Readonly<{ pct: number; color?: string; track?: string; height?: number }>) {
  const width = `${Math.max(0, Math.min(100, pct))}%` as const;
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export function Field({ label, style, ...props }: Readonly<TextInputProps & { label?: string }>) {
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

export function Toggle({ label, help, value, onChange }: Readonly<{
  label: string; help: string; value: boolean; onChange: (value: boolean) => void;
}>) {
  return (
    <Row>
      <View style={{ flex: 1 }}>
        <T w="500">{label}</T>
        <T size={13} color={colors.muted}>{help}</T>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.violet }} thumbColor={colors.white} />
    </Row>
  );
}

export function Empty({ text }: Readonly<{ text: string }>) {
  return (
    <View style={{ padding: 16, borderRadius: 20, backgroundColor: colors.lavender }}>
      <T color={colors.muted}>{text}</T>
    </View>
  );
}

export const styles = StyleSheet.create({
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.violet, pointerEvents: 'none' },
  screen: { flex: 1, backgroundColor: colors.white },
  header: {
    backgroundColor: colors.violet, paddingHorizontal: 24, paddingBottom: 24,
    borderBottomLeftRadius: 36, borderBottomRightRadius: 36, gap: 6,
  },
  body: { paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  button: {
    minHeight: 46, paddingHorizontal: 18, borderRadius: 28, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  chip: {
    minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.lavender,
    alignItems: 'center', justifyContent: 'center',
  },
  segmented: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 26, backgroundColor: colors.lavender },
  segment: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  input: {
    minHeight: 48, borderWidth: 2, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 14,
    fontFamily: fonts['400'], fontSize: 16, color: colors.ink,
  },
  card: { padding: 14, borderRadius: 24, backgroundColor: colors.lavender, gap: 8 },
  listRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10,
    paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 2, borderBottomColor: colors.lavender,
  },
});
