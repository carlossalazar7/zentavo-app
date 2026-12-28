// Completa app.json. Con la IA apagada no se piden cámara ni fotos: solo las usa la lectura de tickets.
module.exports = ({ config }) => {
  const ai = process.env.EXPO_PUBLIC_ENABLE_AI === 'true';
  return {
    ...config,
    plugins: [
      ...config.plugins,
      ['expo-image-picker', {
        cameraPermission: ai && 'Zentavo usa la cámara para leer tus tickets de compra.',
        photosPermission: ai && 'Zentavo abre tus fotos para leer tickets de compra.',
        microphonePermission: false,
      }],
    ],
  };
};
