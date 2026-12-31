// Los colores de la app en claro y en oscuro. Las pantallas los piden con useColors().
export interface Palette {
  bg: string;
  /** Tarjetas, campos agrupados y pistas de las barras. */
  surface: string;
  text: string;
  muted: string;
  border: string;
  header: string;
  /** Botones y barras dentro del encabezado. */
  headerTrack: string;
  onHeader: string;
  accent: string;
  onAccent: string;
  lime: string;
  onLime: string;
  pink: string;
  dangerSoft: string;
  danger: string;
  /** Barras de los meses anteriores en el resumen. */
  pastBar: string;
}

const shared = { onHeader: '#FFFFFF', lime: '#D4F56A', onLime: '#231A45', pink: '#FF8FA3' };

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    ...shared, bg: '#FFFFFF', surface: '#F1EEFD', text: '#231A45', muted: '#5A5378', border: '#E4DEFA',
    header: '#5B3FD6', headerTrack: '#7C65DF', accent: '#5B3FD6', onAccent: '#FFFFFF',
    dangerSoft: '#FFE1E7', danger: '#B4234A', pastBar: '#C9BEF2',
  },
  dark: {
    ...shared, bg: '#120D24', surface: '#231A45', text: '#F4F1FF', muted: '#BDB5DC', border: '#3A2F66',
    header: '#35247F', headerTrack: '#4C38A0', accent: '#8F76FF', onAccent: '#120D24',
    dangerSoft: '#45213A', danger: '#FFC2CF', pastBar: '#4C38A0',
  },
};

export type ThemePreference = 'light' | 'dark' | 'system';

export const themePreference = (value: string | null): ThemePreference =>
  value === 'light' || value === 'dark' ? value : 'system';

export const fonts = {
  '400': 'Fredoka_400Regular',
  '500': 'Fredoka_500Medium',
  '600': 'Fredoka_600SemiBold',
  '700': 'Fredoka_700Bold',
} as const;

export type Weight = keyof typeof fonts;
