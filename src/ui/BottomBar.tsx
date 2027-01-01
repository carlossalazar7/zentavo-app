import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { advisorEnabled } from '../services/api';
import { T } from './components';
import { useColors } from './ThemeContext';

const TABS = [
  { route: 'index', href: '/', label: 'Inicio' },
  { route: 'gastos', href: '/gastos', label: 'Gastos' },
  { route: 'deudas', href: '/deudas', label: 'Deudas' },
  { route: 'ahorro', href: '/ahorro', label: 'Ahorro' },
  { route: 'agenda', href: '/agenda', label: 'Agenda' },
  { route: 'plan', href: '/plan', label: 'Plan' },
  { route: 'asesor', href: '/asesor', label: 'Asesor' },
] as const;

export function BottomBar({ state }: Readonly<BottomTabBarProps>) {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const current = state.routes[state.index]?.name;
  return (
    <View
      style={{
        flexDirection: 'row', backgroundColor: colors.bg, borderTopWidth: 2, borderTopColor: colors.surface,
        paddingHorizontal: 6, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 10),
      }}
    >
      {TABS.filter((tab) => advisorEnabled || tab.route !== 'asesor').map((tab) => {
        const active = tab.route === current;
        return (
          <Pressable
            key={tab.route}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => router.navigate(tab.href)}
            style={{
              flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
              backgroundColor: active ? colors.accent : 'transparent',
            }}
          >
            <T w={active ? '600' : '400'} size={13} numberOfLines={1} adjustsFontSizeToFit color={active ? colors.onAccent : colors.muted}>{tab.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}
