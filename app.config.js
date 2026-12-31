// Completa app.json. Con la IA apagada no se piden cámara ni fotos: solo las usa la lectura de tickets.
const fs = require('node:fs');
const path = require('node:path');

/** Fredoka para los widgets: los archivos vienen en el paquete de la fuente. */
function widgetFonts() {
  const base = path.join(__dirname, 'node_modules', '@expo-google-fonts', 'fredoka');
  if (!fs.existsSync(base)) return [];
  const files = fs.readdirSync(base, { recursive: true }).map(String);
  return ['Fredoka_400Regular', 'Fredoka_600SemiBold', 'Fredoka_700Bold']
    .map((name) => files.find((file) => file.endsWith(`${name}.ttf`)))
    .filter(Boolean)
    .map((file) => `./${path.relative(__dirname, path.join(base, file))}`);
}

// updatePeriodMillis: cada hora, para que "hoy puedes" cambie al pasar el día.
const widget = (name, label, description, size) => ({
  name, label, description, updatePeriodMillis: 3600000, resizeMode: 'horizontal|vertical', ...size,
});

const widgets = {
  fonts: widgetFonts(),
  widgets: [
    widget('ZentavoGrande', 'Zentavo: hoy', 'Cuánto puedes gastar hoy y un botón para anotar.', {
      minWidth: '250dp', minHeight: '180dp', targetCellWidth: 4, targetCellHeight: 3,
    }),
    widget('ZentavoChico', 'Zentavo: chico', 'Lo que puedes gastar hoy, en poco espacio.', {
      minWidth: '110dp', minHeight: '110dp', targetCellWidth: 2, targetCellHeight: 2,
    }),
  ],
};

module.exports = ({ config }) => {
  const ai = process.env.EXPO_PUBLIC_ENABLE_AI === 'true';
  return {
    ...config,
    plugins: [
      ...config.plugins,
      ['react-native-android-widget', widgets],
      ['expo-image-picker', {
        cameraPermission: ai && 'Zentavo usa la cámara para leer tus tickets de compra.',
        photosPermission: ai && 'Zentavo abre tus fotos para leer tickets de compra.',
        microphonePermission: false,
      }],
    ],
  };
};
