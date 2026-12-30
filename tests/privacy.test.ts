import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { privacyHtml } from '../src/domain/privacy';

test('la página pública de privacidad está al día con la app', () => {
  assert.equal(readFileSync(new URL('../docs/privacidad.html', import.meta.url), 'utf8'), privacyHtml(false));
});

test('la política nombra a la app, al responsable y cómo borrar los datos', () => {
  const html = privacyHtml(false);
  for (const text of ['Política de privacidad de Zentavo', 'Carlos Salazar', 'Borrar todo', 'mailto:carlossalazar2228@gmail.com']) {
    assert.ok(html.includes(text), text);
  }
});
