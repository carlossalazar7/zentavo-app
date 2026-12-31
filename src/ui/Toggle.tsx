import { Switch, View } from 'react-native';
import { Row, T } from './components';
import { useColors } from './ThemeContext';

/** Interruptor con su explicación. */
export function Toggle({ label, help, value, onChange }: Readonly<{
  label: string; help?: string; value: boolean; onChange: (value: boolean) => void;
}>) {
  const colors = useColors();
  return (
    <Row>
      <View style={{ flex: 1 }}>
        <T w={help ? '600' : '400'}>{label}</T>
        {help ? <T size={13} color={colors.muted}>{help}</T> : null}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.accent }} thumbColor={colors.onHeader} />
    </Row>
  );
}
