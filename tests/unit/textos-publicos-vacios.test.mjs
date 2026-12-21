// Los formularios del panel dicen qué muestra el sitio público con un campo vacío: deben citar el
// texto real del catálogo en español (apps/publico/messages/es/).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CANALES_NO_DISPONIBLE, DIRECTORIO_HORARIO_LISTA, DIRECTORIO_NO_DISPONIBLE
} from '../../apps/admin/src/lib/textosPublicosVacios.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const catalogo = (nombre) => JSON.parse(fs.readFileSync(path.join(RAIZ, 'apps/publico/messages/es', `${nombre}.json`), 'utf8'));
const buscar = (obj, ruta) => ruta.split('.').reduce((o, k) => o?.[k], obj);

test('los textos de campo vacío coinciden con el catálogo público en español', () => {
  const dir = catalogo('directorio');
  const can = catalogo('canales');
  assert.equal(DIRECTORIO_HORARIO_LISTA, buscar(dir, 'lista.horarioNoEspecificado'));
  assert.equal(DIRECTORIO_NO_DISPONIBLE, buscar(dir, 'comun.noDisponible'));
  assert.equal(CANALES_NO_DISPONIBLE, buscar(can, 'comun.noDisponible'));
});
