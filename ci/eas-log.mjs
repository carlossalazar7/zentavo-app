// Imprime la fase de instalación (o la que se indique) de la última compilación de Android en EAS.
import { execFileSync } from 'node:child_process';

const phase = process.argv[2] || 'INSTALL_DEPENDENCIES';
const eas = (...args) =>
  JSON.parse(execFileSync('npx', ['--yes', 'eas-cli@latest', ...args, '--json', '--non-interactive'], { encoding: 'utf8' }));
const [latest] = eas('build:list', '--platform', 'android', '--limit', '1');

// `eas build:list` no trae los archivos de registro; se piden a la API de Expo.
const response = await fetch('https://api.expo.dev/graphql', {
  method: 'POST',
  headers: { authorization: `Bearer ${process.env.EXPO_TOKEN}`, 'content-type': 'application/json' },
  body: JSON.stringify({
    query: 'query Registro($id: ID!) { builds { byId(buildId: $id) { status logFiles } } }',
    variables: { id: latest.id },
  }),
});
const { data, errors } = await response.json();
if (errors) throw new Error(errors.map((error) => error.message).join('; '));
const { status, logFiles } = data.builds.byId;
console.log(`Compilación ${latest.id}: ${status}. Archivos de registro: ${logFiles.length}`);

for (const url of logFiles) {
  const text = await (await fetch(url)).text();
  const entries = text.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  console.log(`Fases: ${[...new Set(entries.map((entry) => entry.phase))].join(', ')}`);
  for (const entry of entries) if (entry.phase === phase && entry.msg) console.log(entry.msg);
}
