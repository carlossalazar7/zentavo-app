// Genera docs/privacidad.html a partir de src/domain/privacy.ts.
import { writeFileSync } from 'node:fs';
import { privacyHtml } from '../src/domain/privacy';

writeFileSync(new URL('../docs/privacidad.html', import.meta.url), privacyHtml(process.env.EXPO_PUBLIC_ENABLE_AI === 'true'));
