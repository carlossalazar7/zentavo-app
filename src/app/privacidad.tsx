import { Linking, View } from 'react-native';
import { CONTACT_URL, privacyPolicy, TERMS, UPDATED, type Section } from '../domain/privacy';
import { aiEnabled } from '../services/api';
import { Button, HeaderTitle, Screen, SectionTitle, T } from '../ui/components';
import { closeForm } from '../ui/form';
import { useColors } from '../ui/ThemeContext';

// Google Play pide que la política de privacidad también se pueda leer dentro de la app.
export default function Privacy() {
  const colors = useColors();
  return (
    <Screen header={<HeaderTitle title="Políticas y privacidad" right={<Button label="Cerrar" variant="header" onPress={closeForm} />} />}>
      <SectionTitle title="Política de privacidad" />
      <T size={13} color={colors.muted}>Última actualización: {UPDATED}</T>
      <Sections items={privacyPolicy(aiEnabled)} />
      <Button label="Contactar" variant="outline" onPress={() => Linking.openURL(CONTACT_URL)} />
      <SectionTitle title="Condiciones de uso" />
      <Sections items={TERMS} />
    </Screen>
  );
}

function Sections({ items }: { items: Section[] }) {
  return items.map((section) => (
    <View key={section.title} style={{ gap: 4 }}>
      <T w="600" size={17}>{section.title}</T>
      {section.paragraphs.map((p) => <T key={p} style={{ lineHeight: 22 }}>{p}</T>)}
    </View>
  ));
}
