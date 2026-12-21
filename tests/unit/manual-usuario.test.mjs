// Manual de usuario y ayuda del panel: docs/manual-de-usuario.md debe ser exactamente lo que genera
// scripts/admin/generar-manual.mjs desde apps/admin/src/lib/ayuda.ts (la misma fuente que los
// recorridos guiados y la página Ayuda), y la ayuda debe nombrar pantallas reales con pasos razonables.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DESTINO, generarManual } from '../../scripts/admin/generar-manual.mjs';
import {
  AYUDA_PANTALLAS, CUANDO_SE_VE_PAQUETES, GUIAS_TAREAS, PREFIJO_SOLO_ADMIN, REAUTENTICACION, esAvanzado, quienVisible, guiaVisible, recorridoVisible, textosVisibles
} from '../../apps/admin/src/lib/ayuda.ts';
import { NOMBRES_PANTALLA } from '@pia/datos/admin';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('docs/manual-de-usuario.md está al día con apps/admin/src/lib/ayuda.ts', () => {
  const actual = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, 'utf8') : '';
  assert.equal(actual, generarManual(), 'Manual desactualizado: corra `npm run manual:generar`.');
});

// El recorrido guiado explica toda la configuración de la pantalla: más pasos que el antiguo bloque
// «¿Cómo se hace?», pero con un tope para que siga siendo corto.
test('la ayuda solo usa pantallas que existen; cada recorrido tiene de 2 a 20 pasos con título único', () => {
  for (const [pantalla, a] of Object.entries(AYUDA_PANTALLAS)) {
    assert.ok(pantalla in NOMBRES_PANTALLA, `pantalla desconocida: ${pantalla}`);
    assert.ok(a.pasos.length >= 2 && a.recorrido.length <= 20, `${pantalla}: ${a.pasos.length} pasos, ${a.recorrido.length} en el recorrido`);
    const titulos = a.recorrido.map((p) => p.titulo);
    assert.equal(new Set(titulos).size, titulos.length, `${pantalla}: títulos de paso repetidos`);
    for (const p of a.recorrido) assert.ok(p.titulo.trim() && p.texto.trim(), `${pantalla}: paso sin título o texto`);
    assert.ok(a.cuandoLoVe.trim() && a.tarea.trim() && a.quien.trim(), `${pantalla}: faltan textos`);
  }
});

test('las guías de tareas tienen identificadores únicos (anclas de la página Ayuda)', () => {
  const ids = GUIAS_TAREAS.map((g) => g.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['ingresar', 'buscar', 'crear', 'corregir', 'traducir', 'ocultar-pagina', 'bitacora', 'pedir-cuenta', 'exportar']) {
    assert.ok(ids.includes(id), `falta la guía ${id}`);
  }
});

test('«Cuándo lo ve el público» dice lo mismo que el aviso del panel (CUANDO_SE_VE)', () => {
  const fuente = fs.readFileSync(path.join(RAIZ, 'apps', 'admin', 'src', 'lib', 'sitioPublico.ts'), 'utf8');
  const m = /export const CUANDO_SE_VE = '([^']*)'/.exec(fuente);
  assert.ok(m, 'no se encontró CUANDO_SE_VE en sitioPublico.ts');
  assert.equal(CUANDO_SE_VE_PAQUETES, m[1]);
});

const perfil = (rol, modulos = []) => ({ uid: 'u', email: 'x@pruebas.invalid', nombre: 'X', rol, modulos, estado: 'active', indiceOperador: 1 });

test('cada cuenta ve solo las guías y los pasos que puede hacer', () => {
  const operador = perfil('data_operator', ['vehiculos']);
  const admin = perfil('admin');
  const visibles = (p) => GUIAS_TAREAS.filter((g) => guiaVisible(g, p)).map((g) => g.id);
  assert.ok(!visibles(operador).includes('ocultar-pagina'), 'un operador de vehículos no oculta páginas');
  assert.ok(!visibles(operador).includes('bitacora'), 'sin el módulo de bitácora no ve su guía');
  assert.ok(!visibles(operador).includes('traducir'), 'sin la Guía multilingüe no traduce');
  assert.ok(visibles(operador).includes('crear') && visibles(operador).includes('exportar'));
  assert.equal(visibles(admin).length, GUIAS_TAREAS.length);
  for (const g of GUIAS_TAREAS) assert.ok(g.quien.trim(), `${g.id}: falta «quien»`);
  const pasos = AYUDA_PANTALLAS.tablero.pasos;
  assert.ok(pasos.some((p) => p.startsWith(PREFIJO_SOLO_ADMIN)));
  assert.ok(textosVisibles(pasos, operador).every((p) => !p.startsWith(PREFIJO_SOLO_ADMIN)));
  assert.equal(textosVisibles(pasos, admin).length, pasos.length);
});

test('las pantallas de administración van marcadas (manual: «Solo administración»)', () => {
  for (const p of ['usuarios', 'bitacora', 'visitas', 'guia-tecnica']) assert.equal(AYUDA_PANTALLAS[p].administracion, true, p);
  assert.match(fs.readFileSync(DESTINO, 'utf8'), /^## Solo administración$/m);
});

// Recorridos: el esencial (el que se abre solo) es corto y «Todas las opciones» trae el resto, de modo
// que toda la configuración queda explicada en algún recorrido; sin frases repetidas.
const PERFILES = [
  { uid: 'a', email: 'a@x', nombre: 'a', rol: 'admin', modulos: [], estado: 'active', indiceOperador: 1 },
  { uid: 'o', email: 'o@x', nombre: 'o', rol: 'data_operator', modulos: ['vehiculos', 'directorio', 'canales', 'tableros', 'riesgo', 'portal', 'multilingual-guide'], estado: 'active', indiceOperador: 2 }
];

test('el recorrido que se abre solo tiene como máximo 8 pasos; «Todas las opciones» cubre el resto', () => {
  for (const [pantalla, a] of Object.entries(AYUDA_PANTALLAS)) {
    for (const perfil of PERFILES) {
      const esencial = recorridoVisible(a, perfil, 'esencial');
      const completo = recorridoVisible(a, perfil, 'completo');
      assert.ok(esencial.length <= 8, `${pantalla} (${perfil.rol}): ${esencial.length} pasos en el esencial`);
      const titulos = new Set([...esencial, ...completo].map((p) => p.titulo));
      for (const p of a.recorrido) {
        const [visible] = textosVisibles([p.texto], perfil);
        if (visible) assert.ok(titulos.has(p.titulo), `${pantalla} (${perfil.rol}): «${p.titulo}» no está en ningún recorrido`);
      }
      // El esencial nunca trae pasos avanzados (salvo el que señala «Todas las opciones»).
      assert.ok(esencial.slice(1).every((p) => !esAvanzado(p)), `${pantalla}: paso avanzado en el esencial`);
    }
  }
});

test('ningún paso repite una frase (6 palabras seguidas) ni dos pasos del mismo recorrido dicen lo mismo', () => {
  const tramos = (t) => {
    const w = t.toLocaleLowerCase('es').replace(/[«»().,;:]/g, ' ').split(/\s+/).filter(Boolean);
    return w.slice(0, Math.max(0, w.length - 5)).map((_, i) => w.slice(i, i + 6).join(' '));
  };
  for (const [pantalla, a] of Object.entries(AYUDA_PANTALLAS)) {
    for (const modo of ['esencial', 'completo']) {
      const pasos = recorridoVisible(a, PERFILES[0], modo);
      for (const p of pasos) {
        const t = tramos(p.texto);
        const repetido = t.find((x, i) => t.indexOf(x) !== i);
        assert.equal(repetido, undefined, `${pantalla} · «${p.titulo}» repite «${repetido}»`);
      }
      const frases = pasos.flatMap((p) => p.texto.split(/(?<=[.!?])\s+/)).map((f) => f.trim()).filter((f) => f.length > 30);
      const doble = frases.find((f, i) => frases.indexOf(f) !== i);
      assert.equal(doble, undefined, `${pantalla} (${modo}): frase repetida «${doble}»`);
    }
  }
});

// Ubicaciones: la posición de un control cambia con el ancho de la ventana (el botón del recorrido
// está a la izquierda bajo el título a 1366 y a 390), así que la ayuda nombra el control y el
// recorrido lo resalta; no dice «arriba a la derecha». Una frase con una palabra de ubicación solo se
// admite si está en la lista y una prueba e2e comprueba esa geometría a 390 y a 1366 px.
const UBICACION = /\b(arriba|abajo|debajo|encima|bajo (el|la|los|las)|sobre (el|la|los|las)|a la (derecha|izquierda)|al lado|junto a|esquina|al pie)\b/i;
/** Frase (fragmento) → prueba e2e que comprueba su geometría. Vacía: ninguna hace falta hoy. */
const UBICACIONES_COMPROBADAS = new Map([]);

test('la ayuda, los recorridos y el manual no describen posiciones que cambian con el ancho', () => {
  const perfiles = [...PERFILES, null];
  const textos = [generarManual()];
  for (const a of Object.values(AYUDA_PANTALLAS)) {
    for (const perfil of perfiles) for (const modo of ['esencial', 'completo']) textos.push(...recorridoVisible(a, perfil, modo).map((p) => p.texto));
  }
  const lineas = textos.flatMap((t) => t.split(/\n|(?<=[.!?])\s+/));
  const malas = lineas.filter((l) => UBICACION.test(l) && ![...UBICACIONES_COMPROBADAS.keys()].some((k) => l.includes(k)));
  assert.deepEqual([...new Set(malas)], []);
});

// Afirmaciones absolutas («nadie puede», «siempre», «nunca»…): solo si una regla o el código las
// garantiza. Cada frase admitida va en la lista con DÓNDE se hace cumplir; cualquier otra falla.
const ABSOLUTA = /\b(nadie|nunca|siempre|jam[aá]s|imposible|garantiza\w*|en ning[uú]n caso)\b/i;
/** Fragmento de la frase → dónde se hace cumplir (regla, código o configuración). */
const ABSOLUTAS_COMPROBADAS = new Map([
  ['Desde el panel nadie puede borrar ni cambiar una entrada de la bitácora', 'firestore.rules, pia_audit_logs: allow update, delete: if false (la consola queda fuera y la frase lo dice)'],
  ['nunca muestra la flota completa', 'firestore.rules, pia_vehiculos: list solo con el módulo de vehículos (anónimo: get de una placa)'],
]);

test('la ayuda, los recorridos y el manual no hacen afirmaciones absolutas sin respaldo', () => {
  const perfiles = [...PERFILES, null];
  const textos = [generarManual()];
  for (const a of Object.values(AYUDA_PANTALLAS)) {
    for (const perfil of perfiles) for (const modo of ['esencial', 'completo']) textos.push(...recorridoVisible(a, perfil, modo).map((p) => p.texto));
  }
  const lineas = textos.flatMap((t) => t.split(/\n|(?<=[.!?])\s+/));
  const malas = lineas.filter((l) => ABSOLUTA.test(l) && ![...ABSOLUTAS_COMPROBADAS.keys()].some((k) => l.includes(k)));
  assert.deepEqual([...new Set(malas)], []);
  // La lista no guarda frases que ya no existen (cada excepción apunta a un texto real).
  const sobrantes = [...ABSOLUTAS_COMPROBADAS.keys()].filter((k) => !lineas.some((l) => l.includes(k)));
  assert.deepEqual(sobrantes, []);
});

// Reautenticación (R6-B2): toda frase que diga que el panel pide o confirma la contraseña lleva la
// condición, con la frase única REAUTENTICACION de ayuda.ts. Excepciones: frases sobre otra
// contraseña (la nueva, la inicial), no sobre la confirmación antes de guardar.
const PIDE_CONTRASENA = /contraseña/i;
const PIDE = /\b(pide|pedirá|pedir|confirm\w*)\b/i;
const OTRAS_CONTRASENAS = ['Confirmar nueva contraseña', 'el panel le pide elegir una propia'];

test('cada mención de que el panel pide la contraseña dice cuándo (frase única REAUTENTICACION)', () => {
  const perfiles = [...PERFILES, null];
  const textos = [generarManual()];
  for (const a of Object.values(AYUDA_PANTALLAS)) {
    for (const perfil of perfiles) for (const modo of ['esencial', 'completo']) textos.push(...recorridoVisible(a, perfil, modo).map((p) => `${p.titulo}. ${p.texto}`));
  }
  // Por párrafo/paso: la condición puede ir en la frase de al lado, dentro del mismo paso.
  const bloques = textos.flatMap((t) => t.split(/\n+/));
  const malas = bloques.filter((b) => b.split(/(?<=[.!?])\s+/).some((f) => PIDE_CONTRASENA.test(f) && PIDE.test(f) && !OTRAS_CONTRASENAS.some((o) => f.includes(o)))
    && !b.includes(REAUTENTICACION));
  assert.deepEqual([...new Set(malas)], []);
  assert.ok(textos.some((t) => t.includes(REAUTENTICACION)), 'la frase única aparece en la ayuda');
});

test('«Quién la ve» no nombra a un operador módulos que su cuenta no tiene (ronda 7)', () => {
  const operador = { uid: 'u', email: 'o@x', nombre: 'O', rol: 'data_operator', modulos: ['multilingual-guide'], estado: 'active', indiceOperador: 1 };
  const linea = quienVisible(AYUDA_PANTALLAS['guia-multilingue'].quien, operador);
  assert.match(linea, /«Guía Multilingüe»/);
  for (const ajeno of ['Guía Técnica del Sistema', 'Métricas y Textos del Portal Principal', 'Canales por la Integridad']) assert.ok(!linea.includes(ajeno), ajeno);
  // La administración ve la línea completa.
  const admin = { ...operador, rol: 'admin', modulos: [] };
  assert.equal(quienVisible(AYUDA_PANTALLAS['guia-multilingue'].quien, admin), AYUDA_PANTALLAS['guia-multilingue'].quien);
});
