import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { aiEnabled, reportAnswer } from '../services/api';
import { useStore } from '../state/store';
import { Button, Field, HeaderTitle, Screen, T } from '../ui/components';
import { closeForm } from '../ui/form';

// Google Play exige poder reportar respuestas de IA sin salir de la app.
function Report() {
  const { mensaje, origen } = useLocalSearchParams<{ mensaje?: string; origen?: string }>();
  const { messages } = useStore();
  const answer = messages.find((m) => m.id === mensaje)?.content ?? '';
  const [reason, setReason] = useState('');

  async function send() {
    try {
      await reportAnswer(`Origen: ${origen ?? 'chat'}\nMotivo: ${reason}\nRespuesta: ${answer}`);
      Alert.alert('Gracias', 'Recibimos tu reporte.');
      closeForm();
    } catch {
      Alert.alert('No se envió', 'Revisa tu conexión e intenta de nuevo.');
    }
  }

  return (
    <Screen header={<HeaderTitle title="Reportar respuesta" right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      {answer ? <T numberOfLines={6}>{answer}</T> : null}
      <Field label="¿Qué tiene de malo?" value={reason} onChangeText={setReason} multiline />
      <Button label="Enviar reporte" disabled={!reason.trim()} onPress={send} />
    </Screen>
  );
}

export default function ReportRoute() {
  return aiEnabled ? <Report /> : <Redirect href="/" />;
}
