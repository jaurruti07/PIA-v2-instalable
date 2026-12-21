// tests/rules/textos-i18n.test.mjs
// Pruebas adversarias de las reglas de «Textos e idiomas» (pia_textos_i18n y paquetes i18n_*), con la
// misma disciplina que auditoria-seguridad.test.mjs: cada caso es un ataque concreto escrito a mano.
//
//   npm run test:rules        (emuladores nuevos, CI)
//   npm run test:rules:local  (emuladores ya en marcha; proyecto desechable demo-auditoria)

import { before, after, beforeEach, describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, collection, getDocs, query, limit, serverTimestamp
} from 'firebase/firestore';
import { comoAutor, setDoc, deleteDoc } from './apoyo-bitacora.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PROJECT_ID = process.env.PIA_REGLAS_PROYECTO || 'demo-auditoria';
if (PROJECT_ID === 'demo-pia') throw new Error('Use un proyecto desechable, no demo-pia.');
const [HOST, PUERTO] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085').split(':');

let env;

const ADMIN = { uid: 'uid_admin', email: 'admin@pia-auditoria.test' };
const TRAD = { uid: 'uid_trad', email: 'trad@pia-auditoria.test' };
const PORTAL = { uid: 'uid_portal', email: 'portal@pia-auditoria.test' };
const DIR_OP = { uid: 'uid_dir', email: 'dir@pia-auditoria.test' };
const INACTIVO = { uid: 'uid_inactivo', email: 'inactivo@pia-auditoria.test' };
const SIN_ROL = { uid: 'uid_sin_rol', email: 'atacante@pia-auditoria.test' };

const ts = (data) => ({ ...data, updatedAt: serverTimestamp() });
const db = (u) => (u ? comoAutor(env.authenticatedContext(u.uid, { email: u.email, auth_time: Math.floor(Date.now() / 1000) }).firestore(), { ...u, rol: u.uid === 'uid_admin' ? 'admin' : 'data_operator' }) : env.unauthenticatedContext().firestore());

function rol(u, role, modules, status = 'active', idx = 1) {
  return { docId: u.uid, email: u.email, display_name: `Usuario ${idx}`, role, modules, status, operator_index: idx, updated_at_iso: '' };
}

function texto(u, idioma, espacio, clave, valor = 'Texto', extra = {}) {
  return {
    docId: `${idioma}.${espacio}.${clave}`, idioma, espacio, clave, valor, estado: 'revisado', hash_es: 'abc123',
    updated_by: u.email, updated_at_iso: new Date().toISOString(), ...extra
  };
}

const ref = (u, d) => doc(db(u), 'pia_textos_i18n', d.docId);
const paquete = (key, payload = '{"textos":{}}') => ({ docId: key, payload, itemCount: 0, schemaVersion: 2 });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: HOST, port: Number(PUERTO), rules: fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8') }
  });
});

after(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    const roles = [
      rol(ADMIN, 'admin', [], 'active', 1),
      rol(TRAD, 'data_operator', ['multilingual-guide'], 'active', 2),
      rol(PORTAL, 'data_operator', ['portal'], 'active', 3),
      rol(DIR_OP, 'data_operator', ['directorio'], 'active', 4),
      rol(INACTIVO, 'admin', [], 'inactive', 5)
    ];
    for (const r of roles) await setDoc(doc(d, 'pia_users_roles', r.docId), ts(r));
    const t = texto(TRAD, 'quc', 'comun', 'menu.abrir', "Jaqa'");
    await setDoc(doc(d, 'pia_textos_i18n', t.docId), ts(t));
    await setDoc(doc(d, 'published_data', 'i18n_quc'), ts(paquete('i18n_quc')));
  });
});

describe('Textos e idiomas: quién puede escribir', () => {
  it('anónimo, cuenta sin rol e inactivo: no leen, no listan ni escriben', async () => {
    for (const u of [null, SIN_ROL, INACTIVO]) {
      const d = texto(u ?? SIN_ROL, 'quc', 'comun', 'menu.cerrar');
      await assertFails(getDoc(doc(db(u), 'pia_textos_i18n', 'quc.comun.menu.abrir')));
      await assertFails(getDocs(query(collection(db(u), 'pia_textos_i18n'), limit(10))));
      await assertFails(setDoc(ref(u, d), ts(d)));
      await assertFails(deleteDoc(doc(db(u), 'pia_textos_i18n', 'quc.comun.menu.abrir')));
      await assertFails(setDoc(doc(db(u), 'published_data', 'i18n_quc'), ts(paquete('i18n_quc'))));
    }
  });

  it('el público sí lee los paquetes i18n_* (get), pero no los lista', async () => {
    await assertSucceeds(getDoc(doc(db(null), 'published_data', 'i18n_quc')));
    await assertSucceeds(getDoc(doc(db(null), 'published_data', 'i18n_es_portal')));
    await assertFails(getDoc(doc(db(null), 'published_data', 'i18n_xx')));
  });

  it('traductor (multilingual-guide): todos los idiomas salvo el español', async () => {
    for (const idioma of ['en', 'quc', 'kek', 'cak', 'mam', 'tzj', 'poh']) {
      const d = texto(TRAD, idioma, 'vehiculos', 'heroe.insignia');
      await assertSucceeds(setDoc(ref(TRAD, d), ts(d)));
      await assertSucceeds(setDoc(doc(db(TRAD), 'published_data', `i18n_${idioma}`), ts(paquete(`i18n_${idioma}`))));
    }
    const es = texto(TRAD, 'es', 'comun', 'menu.abrir');
    await assertFails(setDoc(ref(TRAD, es), ts(es)));
    await assertFails(setDoc(doc(db(TRAD), 'published_data', 'i18n_es_portal'), ts(paquete('i18n_es_portal'))));
    await assertSucceeds(deleteDoc(doc(db(TRAD), 'pia_textos_i18n', 'quc.comun.menu.abrir')));
  });

  it('operador de una página: solo el español de SU página (sin el módulo de traducciones no traduce)', async () => {
    const propio = texto(DIR_OP, 'es', 'directorio', 'hero.title');
    await assertSucceeds(setDoc(ref(DIR_OP, propio), ts(propio)));
    await assertSucceeds(setDoc(doc(db(DIR_OP), 'published_data', 'i18n_es_directorio'), ts(paquete('i18n_es_directorio'))));
    // Otra página, el encabezado común (portal) o una traducción: negados.
    for (const [idioma, espacio] of [['es', 'inicio'], ['es', 'comun'], ['es', 'vehiculos'], ['quc', 'directorio'], ['en', 'directorio']]) {
      const d = texto(DIR_OP, idioma, espacio, 'hero.title');
      await assertFails(setDoc(ref(DIR_OP, d), ts(d)));
    }
    for (const k of ['i18n_es_portal', 'i18n_quc', 'i18n_en', 'i18n_es_vehiculos']) {
      await assertFails(setDoc(doc(db(DIR_OP), 'published_data', k), ts(paquete(k))));
    }
    await assertFails(deleteDoc(doc(db(DIR_OP), 'pia_textos_i18n', 'quc.comun.menu.abrir')));
    // Portal: comun e inicio en español.
    for (const espacio of ['comun', 'inicio']) {
      const d = texto(PORTAL, 'es', espacio, 'a.b');
      await assertSucceeds(setDoc(ref(PORTAL, d), ts(d)));
    }
  });

  it('operadores leen y listan (máx. 500), el administrador escribe todo', async () => {
    await assertSucceeds(getDoc(doc(db(DIR_OP), 'pia_textos_i18n', 'quc.comun.menu.abrir')));
    await assertSucceeds(getDocs(query(collection(db(DIR_OP), 'pia_textos_i18n'), limit(500))));
    await assertFails(getDocs(query(collection(db(DIR_OP), 'pia_textos_i18n'), limit(501))));
    const d = texto(ADMIN, 'es', 'riesgo', 'x.y');
    await assertSucceeds(setDoc(ref(ADMIN, d), ts(d)));
  });
});

describe('Textos e idiomas: forma, tamaño y contenido', () => {
  const ok = () => texto(TRAD, 'quc', 'comun', 'menu.cerrar');

  it('documento válido, con saltillos, tildes y claves con espacios', async () => {
    await assertSucceeds(setDoc(ref(TRAD, ok()), ts(ok())));
    const d = texto(TRAD, 'kek', 'tableros', 'tipos.Gobernaciones Departamentales', "Xna'leb' <b>li</b> {total}");
    await assertSucceeds(setDoc(ref(TRAD, d), ts(d)));
    const e = texto(TRAD, 'quc', 'riesgo', 'niveles.Básico', 'x'.repeat(4000));
    await assertSucceeds(setDoc(ref(TRAD, e), ts(e)));
  });

  it('campos extra o faltantes, tipos cambiados, updatedAt del cliente', async () => {
    await assertFails(setDoc(ref(TRAD, ok()), ts({ ...ok(), admin: true })));
    const { hash_es: _, ...sinHash } = ok();
    await assertFails(setDoc(ref(TRAD, ok()), ts(sinHash)));
    await assertFails(setDoc(ref(TRAD, ok()), ts({ ...ok(), valor: 5 })));
    await assertFails(setDoc(ref(TRAD, ok()), { ...ok(), updatedAt: new Date(0) }));
    await assertFails(setDoc(ref(TRAD, ok()), ts({ ...ok(), estado: 'publicado' })));
    await assertFails(setDoc(ref(TRAD, ok()), ts({ ...ok(), hash_es: 'ABC!' })));
  });

  it('el id debe ser idioma.espacio.clave; idioma, espacio y clave de las listas', async () => {
    await assertFails(setDoc(doc(db(TRAD), 'pia_textos_i18n', 'quc.comun.otra'), ts(ok())));
    for (const [idioma, espacio, clave] of [['xx', 'comun', 'a'], ['quc', 'admin', 'a'], ['quc', 'comun', '__proto__'],
      ['quc', 'comun', 'a.__proto__.b'], ['quc', 'comun', 'constructor'], ['quc', 'comun', 'a..b'], ['quc', 'comun', '.a'],
      ['quc', 'comun', 'a.<b>'], ['quc', 'comun', `a.${'x'.repeat(149)}`]]) {
      const d = texto(TRAD, idioma, espacio, clave);
      await assertFails(setDoc(doc(db(TRAD), 'pia_textos_i18n', d.docId.slice(0, 1400)), ts(d)));
    }
  });

  it('texto: vacío, demasiado largo, HTML, caracteres de control', async () => {
    for (const valor of ['', '   \n ', 'x'.repeat(4001), '<img src=x onerror=alert(1)>', 'a <script>b</script>',
      '<b onclick="x">a</b>', 'a\u0000b', 'a\u0007b', 'a > b']) {
      await assertFails(setDoc(ref(TRAD, ok()), ts({ ...ok(), valor })));
    }
    // Saltos de línea y etiquetas del catálogo sí.
    await assertSucceeds(setDoc(ref(TRAD, ok()), ts({ ...ok(), valor: 'Línea 1\nLínea 2 <span>x</span> <anio>2025</anio>' })));
  });

  it('autor y fecha: deben ser la cuenta autenticada y el día del servidor', async () => {
    await assertFails(setDoc(ref(TRAD, ok()), ts({ ...ok(), updated_by: ADMIN.email })));
    await assertFails(setDoc(ref(TRAD, ok()), ts({ ...ok(), updated_at_iso: '2020-01-01T00:00:00.000Z' })));
  });

  it('paquete i18n: misma forma que los demás (payload de texto con límite)', async () => {
    await assertFails(setDoc(doc(db(TRAD), 'published_data', 'i18n_quc'), ts({ ...paquete('i18n_quc'), extra: 1 })));
    await assertFails(setDoc(doc(db(TRAD), 'published_data', 'i18n_quc'), ts(paquete('i18n_quc', 'x'.repeat(900001)))));
    await assertFails(setDoc(doc(db(TRAD), 'published_data', 'i18n_quc'), ts(paquete('i18n_en'))));
    await assertFails(deleteDoc(doc(db(ADMIN), 'published_data', 'i18n_quc')));
  });
});
