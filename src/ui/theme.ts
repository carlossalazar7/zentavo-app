export const colors = {
  violet: '#5B3FD6',
  violetTrack: '#7C65DF',
  lime: '#D4F56A',
  pink: '#FF8FA3',
  pinkSoft: '#FFE1E7',
  red: '#B4234A',
  lavender: '#F1EEFD',
  border: '#E4DEFA',
  ink: '#231A45',
  muted: '#5A5378',
  white: '#FFFFFF',
};

export const fonts = {
  '400': 'Fredoka_400Regular',
  '500': 'Fredoka_500Medium',
  '600': 'Fredoka_600SemiBold',
  '700': 'Fredoka_700Bold',
} as const;

export type Weight = keyof typeof fonts;
