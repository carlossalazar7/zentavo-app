import { setBackgroundColorAsync } from 'expo-system-ui';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useStore } from '../state/store';
import { palettes, themePreference, type Palette } from './theme';

const ThemeContext = createContext<Palette>(palettes.light);

/** Elige claro u oscuro según lo guardado en ajustes o, si no, según el teléfono. */
export function ThemeProvider({ children }: Readonly<{ children: ReactNode }>) {
  const { repo } = useStore();
  const system = useColorScheme();
  const preference = themePreference(repo.setting('theme'));
  const scheme = preference === 'system' ? system : preference;
  const colors = palettes[scheme === 'dark' ? 'dark' : 'light'];

  // Fondo de la ventana: evita un destello blanco al cambiar de pantalla en modo oscuro.
  useEffect(() => {
    setBackgroundColorAsync(colors.bg).catch((error) => console.warn('No se pudo cambiar el fondo', error));
  }, [colors.bg]);

  return <ThemeContext.Provider value={colors}>{children}</ThemeContext.Provider>;
}

export const useColors = () => useContext(ThemeContext);
