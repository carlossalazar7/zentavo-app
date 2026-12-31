// Imprime la fase de instalación (o la que se indique) de la última compilación de Android en EAS.
import { execFileSync } from 'node:child_process';

const phase = process.argv[2] || 'INSTALL_DEPENDENCIES';
const eas = (...args) =>
  JSON.parse(execFileSync('npx', ['--yes', 'eas-cli@latest', ...args, '--json'], { encoding: 'utf8' }));
const [latest] = eas('build:list', '--platform', 'android', '--limit', '1', '--non-interactive');
const build = eas('build:view', latest.id);
console.log(`Compilación ${build.id}: ${build.status}. ${build.error?.message ?? ''}`);
console.log(`Archivos de registro: ${build.logFiles?.length ?? 0}`);
for (const url of build.logFiles ?? []) {
  const text = await (await fetch(url)).text();
  const entries = text.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  console.log(`Fases: ${[...new Set(entries.map((entry) => entry.phase))].join(', ')}`);
  for (const entry of entries) if (entry.phase === phase && entry.msg) console.log(entry.msg);
}
