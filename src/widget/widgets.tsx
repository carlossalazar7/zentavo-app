// Los dos widgets. Se dibujan con las primitivas de react-native-android-widget, no con las de React Native.
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetData } from '../domain/widget';

const VIOLET = '#5B3FD6';
const TRACK = '#7C65DF';
const LIME = '#D4F56A';
const INK = '#231A45';
const MUTED = '#5A5378';
const WHITE = '#FFFFFF';

const ADD = { clickAction: 'OPEN_URI', clickActionData: { uri: 'zentavo://anotar' } } as const;

function AddButton({ label, background, color }: Readonly<{ label: string; background: `#${string}`; color: `#${string}` }>) {
  return (
    <FlexWidget
      {...ADD}
      style={{ width: 'match_parent', height: 44, borderRadius: 22, backgroundColor: background, justifyContent: 'center', alignItems: 'center' }}
    >
      <TextWidget text={label} style={{ fontFamily: 'Fredoka_600SemiBold', fontSize: 15, color }} />
    </FlexWidget>
  );
}

export function LargeWidget({ data }: Readonly<{ data: WidgetData }>) {
  const used = data.usedPct;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: VIOLET, borderRadius: 28, padding: 18, justifyContent: 'space-between' }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}>
        <TextWidget text="Zentavo" style={{ fontFamily: 'Fredoka_700Bold', fontSize: 16, color: WHITE }} />
        <TextWidget text={data.until} style={{ fontFamily: 'Fredoka_400Regular', fontSize: 14, color: WHITE }} />
      </FlexWidget>
      <TextWidget text="Puedes gastar al día" style={{ fontFamily: 'Fredoka_400Regular', fontSize: 15, color: WHITE }} />
      <TextWidget
        text={data.amount} maxLines={1}
        style={{ fontFamily: 'Fredoka_700Bold', fontSize: data.amount.length > 8 ? 34 : 46, color: WHITE }}
      />
      <FlexWidget style={{ width: 'match_parent', height: 10, borderRadius: 5, backgroundColor: TRACK, flexDirection: 'row' }}>
        {used > 0 ? <FlexWidget style={{ flex: used, height: 10, borderRadius: 5, backgroundColor: LIME }} /> : null}
        {used < 100 ? <FlexWidget style={{ flex: 100 - used, height: 10 }} /> : null}
      </FlexWidget>
      <AddButton label="+ Anotar gasto" background={LIME} color={INK} />
    </FlexWidget>
  );
}

export function SmallWidget({ data }: Readonly<{ data: WidgetData }>) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: WHITE, borderRadius: 28, padding: 14, justifyContent: 'space-between' }}
    >
      <TextWidget text="Hoy puedes" style={{ fontFamily: 'Fredoka_400Regular', fontSize: 14, color: MUTED }} />
      <TextWidget
        text={data.amount} maxLines={1}
        style={{ fontFamily: 'Fredoka_700Bold', fontSize: data.amount.length > 7 ? 22 : 30, color: INK }}
      />
      <AddButton label="+ Anotar" background={INK} color={LIME} />
    </FlexWidget>
  );
}
