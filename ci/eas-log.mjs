// Imprime la fase de instalación (o la que se indique) de la última compilación de Android en EAS.
import { execFileSync } from 'node:child_process';

const phase = process.argv[2] || 'INSTALL_DEPENDENCIES';
const out = execFileSync(
  'npx',
  ['--yes', 'eas-cli@latest', 'build:list', '--platform', 'android', '--limit', '1', '--json', '--non-interactive'],
  { encoding: 'utf8' },
);
const [build] = JSON.parse(out);
console.log(`Compilación ${build.id}: ${build.status}. ${build.error?.message ?? ''}`);
for (const url of build.logFiles ?? []) {
  const text = await (await fetch(url)).text();
  for (const line of text.split('\n').filter(Boolean)) {
    const entry = JSON.parse(line);
    if (entry.phase === phase && entry.msg) console.log(entry.msg);
  }
}
