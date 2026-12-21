// tests/rules/bitacora-obligatoria.test.mjs
// Ataques a la «bitácora obligatoria» (hallazgo A09-01, docs/seguridad/owasp-top10.md), a las altas
// atómicas padre + hijos (existsAfter), a la reautenticación para cuentas del panel (auth_time) y a
// las marcas de «publicación pendiente».
//
// Ejecutar con los emuladores en marcha: npm run test:rules:local (proyecto desechable).

import { before, after, beforeEach, describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch, collection, query, limit, serverTimestamp
} from 'firebase/firestore';
import {
  bitacoraADoc, canalADoc, institucionADocs, paqueteDeConjuntos, registroDirectorioADocs, usuarioADoc, vehiculoADoc
} from '@pia/datos/admin';
import { comoAutor, loteConBitacora, valoresDeLote } from './apoyo-bitacora.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PROJECT_ID = process.env.PIA_REGLAS_PROYECTO || 'demo-pia';

let env;

const ts = (data) => ({ ...data, updatedAt: serverTimestamp() });
const ahoraS = () => Math.floor(Date.now() / 1000);

const ADMIN = { uid: 'uid_admin', email: 'admin@pia-bitacora.test', rol: 'admin' };
const DIR_OP = { uid: 'uid_dir', email: 'dir@pia-bitacora.test', rol: 'data_operator' };
const VEH_OP = { uid: 'uid_veh', email: 'veh@pia-bitacora.test', rol: 'data_operator' };
const TRAD = { uid: 'uid_trad', email: 'trad@pia-bitacora.test', rol: 'data_operator' };
const CAN_OP = { uid: 'uid_can', email: 'can@pia-bitacora.test', rol: 'data_operator' };

/** Firestore del usuario; `authTime` en segundos (por omisión, ahora). */
function db(u, authTime = ahoraS()) {
  const claims = { email: u.email };
  if (authTime !== null) claims.auth_time = authTime;
  return comoAutor(env.authenticatedContext(u.uid, claims).firestore(), u);
}

const dirDoc = (id) => registroDirectorioADocs({
  id, nombre_institucion: `Institución ${id}`, siglas: 'IX', sector: 'Ministerios',
  enlaces_solicitud: ['https://ejemplo.test/solicitud'], enlaces_oficio: []
});

const instDocs = (nombre) => institucionADocs({
  id: nombre, nombre, siglas: 'MX', sector: 'Ministerios',
  criterios: { politica: { label: 'Política de uso', cumple: true, docUrl: null, docNombre: '' } },
  documentosPublicos: [{ tipo: 'Reglamento', titulo: 'Reglamento', url: 'https://ejemplo.test/doc.pdf' }]
});

const ruta = (d) => `${d.collection}/${d.id}`;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8') }
  });
});

after(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    const roles = [
      usuarioADoc(ADMIN.uid, { email: ADMIN.email, displayName: 'Admin', role: 'admin', modules: [], status: 'active', operatorIndex: 1 }),
      usuarioADoc(DIR_OP.uid, { email: DIR_OP.email, displayName: 'Dir', role: 'data_operator', modules: ['directorio'], status: 'active', operatorIndex: 2 }),
      usuarioADoc(VEH_OP.uid, { email: VEH_OP.email, displayName: 'Veh', role: 'data_operator', modules: ['vehiculos'], status: 'active', operatorIndex: 3 }),
      usuarioADoc(TRAD.uid, { email: TRAD.email, displayName: 'Trad', role: 'data_operator', modules: ['multilingual-guide'], status: 'active', operatorIndex: 4 }),
      usuarioADoc(CAN_OP.uid, { email: CAN_OP.email, displayName: 'Can', role: 'data_operator', modules: ['canales'], status: 'active', operatorIndex: 5 })
    ];
    for (const r of roles) await setDoc(doc(d, r.collection, r.id), ts(r.data));
    // Una entrada de bitácora VIEJA del operador de directorio (para intentar reutilizarla).
    const vieja = bitacoraADoc({ uid: DIR_OP.uid, email: DIR_OP.email, role: 'data_operator_2', action: 'CREACIÓN', module: 'directorio', logId: 'vieja', rutas: ['pia_directorio_acceso/dir_950'] });
    await setDoc(doc(d, vieja.collection, vieja.id), ts(vieja.data));
    const paquete = paqueteDeConjuntos('directorio', { directorio: [] });
    await setDoc(doc(d, paquete.collection, paquete.id), ts(paquete.data));
  });
});

describe('Bitácora obligatoria: ningún cambio de datos sin su entrada', () => {
  it('escribir datos sin bitácora se niega (directorio, vehículos, textos, roles)', async () => {
    const [dir] = dirDoc(950);
    const d0 = db(DIR_OP);
    await assertFails(writeBatch(d0).set(doc(d0, dir.collection, dir.id), ts(dir.data)).commit());
    await assertFails(setDoc(doc(d0, dir.collection, dir.id), ts(dir.data)));
    // Con la entrada pero sin el sello que apunta a ella, tampoco.
    const e = bitacoraADoc({ uid: DIR_OP.uid, email: DIR_OP.email, role: 'data_operator_2', action: 'CREACIÓN', module: 'directorio', rutas: [`${dir.collection}/${dir.id}`] });
    const sinSello = writeBatch(d0);
    sinSello.set(doc(d0, dir.collection, dir.id), ts(dir.data));
    sinSello.set(doc(d0, e.collection, e.id), ts(e.data));
    await assertFails(sinSello.commit());
    const v = vehiculoADoc({ plate: 'O-111AAA', department: 'Ministerio X', year: 2020 }, []);
    const dv = db(VEH_OP);
    await assertFails(writeBatch(dv).set(doc(dv, v.collection, v.id), ts(v.data)).commit());
    const da = db(ADMIN);
    const r = usuarioADoc('uid_nuevo', { email: 'n@pia-bitacora.test', displayName: 'N', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 9 });
    await assertFails(writeBatch(da).set(doc(da, r.collection, r.id), ts(r.data)).commit());
    // Borrar tampoco.
    await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), dir.collection, dir.id), ts(dir.data)); });
    const dd = db(DIR_OP);
    await assertFails(writeBatch(dd).delete(doc(dd, dir.collection, dir.id)).commit());
  });

  it('la entrada debe nombrar el documento escrito (rutas)', async () => {
    const [dir] = dirDoc(951);
    const d = db(DIR_OP);
    await assertFails(loteConBitacora(d, ['pia_directorio_acceso/dir_otro'], (l) => l.set(doc(d, dir.collection, dir.id), ts(dir.data))));
    await assertFails(loteConBitacora(d, [], (l) => l.set(doc(d, dir.collection, dir.id), ts(dir.data))));
    await assertSucceeds(loteConBitacora(d, [ruta(dir)], (l) => l.set(doc(d, dir.collection, dir.id), ts(dir.data))));
  });

  it('no se puede reutilizar una entrada vieja: el sello debe apuntar a una creada en la misma escritura', async () => {
    const [dir] = dirDoc(950);
    const d = db(DIR_OP);
    const lote = writeBatch(d);
    lote.set(doc(d, dir.collection, dir.id), ts(dir.data));
    lote.set(doc(d, 'pia_audit_sellos', DIR_OP.uid), { docId: DIR_OP.uid, bitacora_doc_id: 'audit_vieja', updatedAt: serverTimestamp() });
    await assertFails(lote.commit());
  });

  it('el sello es de quien escribe: no se firma con el sello ni la entrada de otro', async () => {
    const [dir] = dirDoc(952);
    const d = db(DIR_OP);
    // Sello en el documento de otra cuenta.
    const lote = writeBatch(d);
    lote.set(doc(d, dir.collection, dir.id), ts(dir.data));
    const e = bitacoraADoc({ uid: DIR_OP.uid, email: DIR_OP.email, role: 'data_operator_2', action: 'CREACIÓN', module: 'directorio', rutas: [ruta(dir)] });
    lote.set(doc(d, e.collection, e.id), ts(e.data));
    lote.set(doc(d, 'pia_audit_sellos', ADMIN.uid), { docId: ADMIN.uid, bitacora_doc_id: e.id, updatedAt: serverTimestamp() });
    await assertFails(lote.commit());
    // Entrada firmada como otra cuenta.
    const otra = bitacoraADoc({ uid: ADMIN.uid, email: ADMIN.email, role: 'admin', action: 'CREACIÓN', module: 'directorio', rutas: [ruta(dir)] });
    const lote2 = writeBatch(d);
    lote2.set(doc(d, dir.collection, dir.id), ts(dir.data));
    lote2.set(doc(d, otra.collection, otra.id), ts(otra.data));
    lote2.set(doc(d, 'pia_audit_sellos', DIR_OP.uid), { docId: DIR_OP.uid, bitacora_doc_id: otra.id, updatedAt: serverTimestamp() });
    await assertFails(lote2.commit());
  });

  it('el sello no se lee, no se borra y no acepta campos extra ni una fecha del cliente', async () => {
    const d = db(DIR_OP);
    await assertSucceeds(loteConBitacora(d, [], () => {}, { action: 'EXPORTACIÓN', module: 'directorio' }));
    await assertFails(getDoc(doc(d, 'pia_audit_sellos', DIR_OP.uid)));
    await assertFails(getDocs(query(collection(d, 'pia_audit_sellos'), limit(10))));
    await assertFails(deleteDoc(doc(d, 'pia_audit_sellos', DIR_OP.uid)));
    await assertFails(setDoc(doc(d, 'pia_audit_sellos', DIR_OP.uid), { docId: DIR_OP.uid, bitacora_doc_id: 'audit_vieja', updatedAt: serverTimestamp(), extra: 1 }));
    await assertFails(setDoc(doc(d, 'pia_audit_sellos', DIR_OP.uid), { docId: DIR_OP.uid, bitacora_doc_id: 'audit_vieja', updatedAt: new Date('2020-01-01') }));
  });

  it('la entrada acota cambios (≤ 61 campos) y rutas (lista ≤ 500)', async () => {
    const d = db(DIR_OP);
    const muchos = Object.fromEntries(Array.from({ length: 62 }, (_, i) => [`c${i}`, ['a', 'b']]));
    const e1 = bitacoraADoc({ uid: DIR_OP.uid, email: DIR_OP.email, role: 'data_operator_2', action: 'EXPORTACIÓN', module: 'directorio', cambios: muchos });
    await assertFails(setDoc(doc(d, e1.collection, e1.id), ts(e1.data)));
    const e2 = bitacoraADoc({ uid: DIR_OP.uid, email: DIR_OP.email, role: 'data_operator_2', action: 'EXPORTACIÓN', module: 'directorio' });
    await assertFails(setDoc(doc(d, e2.collection, e2.id), ts({ ...e2.data, rutas: 'pia_vehiculos/veh_X' })));
    await assertFails(setDoc(doc(d, e2.collection, e2.id), ts({ ...e2.data, cambios: 'nada' })));
    const sinCampos = { ...e2.data };
    delete sinCampos.cambios;
    await assertFails(setDoc(doc(d, e2.collection, e2.id), ts(sinCampos)));
    await assertSucceeds(setDoc(doc(d, e2.collection, e2.id), ts(e2.data)));
  });

  it('un lote de 100 textos con una sola entrada cabe en los límites de las reglas', async () => {
    const d = db(TRAD);
    const textos = Array.from({ length: 100 }, (_, i) => ({
      docId: `quc.comun.clave${i}`, idioma: 'quc', espacio: 'comun', clave: `clave${i}`, valor: `Texto ${i}`, estado: 'borrador',
      hash_es: 'abc123', updated_by: TRAD.email, updated_at_iso: new Date().toISOString()
    }));
    await assertSucceeds(loteConBitacora(d, textos.map((t) => `pia_textos_i18n/${t.docId}`), (l) => {
      for (const t of textos) l.set(doc(d, 'pia_textos_i18n', t.docId), ts(t));
    }));
  });
});

describe('Altas atómicas: padre e hijos en una sola escritura (existsAfter)', () => {
  it('directorio: registro y enlaces juntos sí; enlaces sin registro, no', async () => {
    const d = db(DIR_OP);
    const docs = dirDoc(960);
    await assertSucceeds(loteConBitacora(d, docs.map(ruta), (l) => { for (const x of docs) l.set(doc(d, x.collection, x.id), ts(x.data)); }));
    const [, ...enlaces] = dirDoc(961);
    await assertFails(loteConBitacora(d, enlaces.map(ruta), (l) => { for (const x of enlaces) l.set(doc(d, x.collection, x.id), ts(x.data)); }));
  });

  it('vehículos: institución con criterios y documentos, y un vehículo que la usa, en un solo lote', async () => {
    const d = db(VEH_OP);
    const inst = instDocs('Ministerio Atómico');
    const v = vehiculoADoc({ plate: 'O-222BBB', department: 'Ministerio Atómico', year: 2021 }, [inst[0].data]);
    // La institución con sus hijos, en una escritura (pantalla «Instituciones vehiculares»)…
    await assertSucceeds(loteConBitacora(d, inst.map(ruta), (l) => { for (const x of inst) l.set(doc(d, x.collection, x.id), ts(x.data)); }));
    // …y el vehículo en otra (pantalla «Vehículos»): una entrada no mezcla pantallas.
    await assertSucceeds(loteConBitacora(d, [ruta(v)], (l) => { l.set(doc(d, v.collection, v.id), ts(v.data)); }));
    // Hijos de una institución que no existe ni se crea: se niegan.
    const [, ...hijos] = instDocs('Ministerio Fantasma');
    if (!hijos.length) throw new Error('la institución de prueba debe tener hijos');
    {
      await assertFails(loteConBitacora(d, hijos.map(ruta), (l) => { for (const x of hijos) l.set(doc(d, x.collection, x.id), ts(x.data)); }));
    }
  });
});

describe('Reautenticación: cuentas del panel exigen contraseña reciente (auth_time ≤ 5 min)', () => {
  const nuevo = () => usuarioADoc('uid_nuevo', { email: 'n@pia-bitacora.test', displayName: 'N', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 9 });

  // Las cuentas se crean en el servidor (6.ª ronda): la reautenticación se prueba al CAMBIAR una.
  const conModulos = (r) => (l, d) => l.set(doc(d, r.collection, r.id), ts({ ...r.data, modules: ['riesgo', 'audit'] }));
  const permisos = { action: 'ACTUALIZACIÓN DE PERMISOS', module: 'usuarios', cambios: { modules: ['["riesgo"]', '["riesgo","audit"]'] } };

  it('con contraseña de hace 1 minuto, sí', async () => {
    const r = nuevo();
    await sembrar([r]);
    const d = db(ADMIN, ahoraS() - 60);
    await assertSucceeds(loteConBitacora(d, [ruta(r)], conModulos(r), permisos));
  });

  it('con contraseña de hace 10 minutos o sin auth_time, no', async () => {
    const r = nuevo();
    await sembrar([r]);
    for (const authTime of [ahoraS() - 600, null]) {
      const d = db(ADMIN, authTime);
      await assertFails(loteConBitacora(d, [ruta(r)], conModulos(r), permisos));
    }
    // Tampoco quitar una cuenta.
    const d = db(ADMIN, ahoraS() - 600);
    await assertFails(loteConBitacora(d, [`pia_users_roles/${DIR_OP.uid}`], (l) => l.delete(doc(d, 'pia_users_roles', DIR_OP.uid))));
  });
});

describe('Publicación pendiente', () => {
  const marca = (u, key) => ({ docId: key, marcado_por: u.email, updatedAt: serverTimestamp() });

  it('el operador del módulo la deja; otro módulo, otra firma o una fecha del cliente no', async () => {
    await assertSucceeds(setDoc(doc(db(DIR_OP), 'pia_publicacion_pendiente', 'directorio'), marca(DIR_OP, 'directorio')));
    await assertFails(setDoc(doc(db(DIR_OP), 'pia_publicacion_pendiente', 'canales'), marca(DIR_OP, 'canales')));
    await assertFails(setDoc(doc(db(DIR_OP), 'pia_publicacion_pendiente', 'directorio'), marca(ADMIN, 'directorio')));
    await assertFails(setDoc(doc(db(DIR_OP), 'pia_publicacion_pendiente', 'directorio'), { ...marca(DIR_OP, 'directorio'), updatedAt: new Date() }));
    await assertFails(setDoc(doc(db(DIR_OP), 'pia_publicacion_pendiente', 'secreto'), marca(DIR_OP, 'secreto')));
  });

  it('la lee cualquier operador (con límite); anónimo no', async () => {
    await assertSucceeds(setDoc(doc(db(DIR_OP), 'pia_publicacion_pendiente', 'directorio'), marca(DIR_OP, 'directorio')));
    await assertSucceeds(getDocs(query(collection(db(VEH_OP), 'pia_publicacion_pendiente'), limit(100))));
    await assertFails(getDocs(collection(db(VEH_OP), 'pia_publicacion_pendiente')));
    const anon = env.unauthenticatedContext().firestore();
    await assertFails(getDocs(query(collection(anon, 'pia_publicacion_pendiente'), limit(100))));
  });

  it('solo se borra junto con una publicación del paquete', async () => {
    const d = db(DIR_OP);
    await assertSucceeds(setDoc(doc(d, 'pia_publicacion_pendiente', 'directorio'), marca(DIR_OP, 'directorio')));
    await assertFails(deleteDoc(doc(d, 'pia_publicacion_pendiente', 'directorio')));
    const p = paqueteDeConjuntos('directorio', { directorio: [] });
    // El paquete solo se escribe sellado: con su entrada PUBLICACIÓN en la misma escritura.
    const sinEntrada = writeBatch(d);
    sinEntrada.set(doc(d, p.collection, p.id), ts(p.data));
    sinEntrada.delete(doc(d, 'pia_publicacion_pendiente', 'directorio'));
    await assertFails(sinEntrada.commit());
    await assertSucceeds(loteConBitacora(d, [ruta(p), 'pia_publicacion_pendiente/directorio'], (l) => {
      l.set(doc(d, p.collection, p.id), ts(p.data));
      l.delete(doc(d, 'pia_publicacion_pendiente', 'directorio'));
    }, { cambios: {} }));
  });
});



// ---------------------------------------------------------------------------------------------------
// Coherencia de la entrada con lo escrito (rechazo de la ola 2: entradas forjadas por REST con el token
// de un operador). Cada prueba arma el lote a mano: datos + entrada + sello, como lo haría un atacante.
// ---------------------------------------------------------------------------------------------------

const INDICE = { [ADMIN.uid]: 'admin', [DIR_OP.uid]: 'data_operator_2', [VEH_OP.uid]: 'data_operator_3', [TRAD.uid]: 'data_operator_4', [CAN_OP.uid]: 'data_operator_5' };
let nLog = 0;

/** Lote con `escribir(lote, d)` + una entrada (campos a elección del atacante) + el sello. */
async function forjar(u, entrada, escribir = () => {}, authTime) {
  const d = db(u, authTime);
  const lote = writeBatch(d);
  // Por omisión, los valores crudos reales (como el panel); la prueba puede mentir en `valores`.
  const valores = await valoresDeLote(d, lote, entrada.rutas?.[0], escribir);
  const e = bitacoraADoc({
    uid: u.uid, email: u.email, role: INDICE[u.uid], action: 'ACTUALIZACIÓN', module: 'directorio', logId: `forjada_${++nLog}`,
    recordId: String(entrada.rutas?.[0] ?? '').split('/')[1] ?? '', valores, ...entrada
  });
  lote.set(doc(d, e.collection, e.id), ts(e.data));
  lote.set(doc(d, 'pia_audit_sellos', u.uid), { docId: u.uid, bitacora_doc_id: e.id, updatedAt: serverTimestamp() });
  return lote.commit();
}

async function sembrar(docs) {
  await env.withSecurityRulesDisabled(async (c) => {
    for (const x of docs) await setDoc(doc(c.firestore(), x.collection, x.id), ts(x.data));
  });
}

describe('Bitácora coherente: la entrada dice la verdad sobre pantalla, acción y campos', () => {
  it('la pantalla de la entrada es la dueña de la colección (canal anotado como «vehiculos»: no)', async () => {
    const canal = canalADoc({ id: 9901, institucion: 'Canal de prueba', tipo: 'Ministerios', canales: 1 });
    const escribir = (l, d) => l.set(doc(d, canal.collection, canal.id), ts(canal.data));
    await assertFails(forjar(CAN_OP, { action: 'CREACIÓN', module: 'vehiculos', rutas: [ruta(canal)] }, escribir));
    await assertFails(forjar(CAN_OP, { action: 'CREACIÓN', module: 'directorio', rutas: [ruta(canal)] }, escribir));
    await assertSucceeds(forjar(CAN_OP, { action: 'CREACIÓN', module: 'canales', rutas: [ruta(canal)] }, escribir));
  });

  it('un documento secundario de otra pantalla no se cuela en la entrada', async () => {
    const [padre] = dirDoc(970);
    const canal = canalADoc({ id: 9902, institucion: 'Canal colado', tipo: 'Ministerios', canales: 1 });
    // El administrador puede escribir ambos, pero no bajo UNA entrada de «directorio».
    await assertFails(forjar(ADMIN, { action: 'CREACIÓN', module: 'directorio', rutas: [ruta(padre), ruta(canal)] }, (l, d) => {
      l.set(doc(d, padre.collection, padre.id), ts(padre.data));
      l.set(doc(d, canal.collection, canal.id), ts(canal.data));
    }));
  });

  it('ELIMINACIÓN forjada sin borrar nada, o nombrando un registro que solo se actualizó: no', async () => {
    const [padre] = dirDoc(971);
    await sembrar([padre]);
    // Sin ningún cambio de datos.
    await assertFails(forjar(DIR_OP, { action: 'ELIMINACIÓN', rutas: [ruta(padre)] }));
    // El registro se actualiza, pero la entrada dice que se eliminó.
    await assertFails(forjar(DIR_OP, { action: 'ELIMINACIÓN', rutas: [ruta(padre)], cambios: { siglas: ['IX', 'IY'] } },
      (l, d) => l.set(doc(d, padre.collection, padre.id), ts({ ...padre.data, siglas: 'IY' }))));
    // Borrado de verdad: sí.
    await assertSucceeds(forjar(DIR_OP, { action: 'ELIMINACIÓN', rutas: [ruta(padre)] }, (l, d) => l.delete(doc(d, padre.collection, padre.id))));
  });

  it('CREACIÓN de un registro que ya existía: no; entrada de datos sin rutas o con una ruta no escrita: no', async () => {
    const [padre] = dirDoc(972);
    await sembrar([padre]);
    const reescribir = (l, d) => l.set(doc(d, padre.collection, padre.id), ts(padre.data));
    await assertFails(forjar(DIR_OP, { action: 'CREACIÓN', rutas: [ruta(padre)] }, reescribir));
    await assertFails(forjar(DIR_OP, { action: 'ACTUALIZACIÓN', rutas: [] }));
    await assertFails(forjar(DIR_OP, { action: 'ACTUALIZACIÓN', rutas: ['pia_directorio_acceso/dir_999'] }));
    await assertFails(forjar(DIR_OP, { action: 'ACCIÓN INVENTADA', rutas: [ruta(padre)] }, reescribir));
  });

  it('entradas sin datos: solo la lista cerrada, en su pantalla y con permiso', async () => {
    // Ingreso: solo con contraseña escrita hace ≤ 5 minutos.
    await assertSucceeds(forjar(DIR_OP, { action: 'INICIO DE SESIÓN', module: 'sesion' }));
    await assertFails(forjar(DIR_OP, { action: 'INICIO DE SESIÓN', module: 'sesion' }, undefined, ahoraS() - 600));
    await assertFails(forjar(DIR_OP, { action: 'INICIO DE SESIÓN', module: 'directorio' }));
    await assertSucceeds(forjar(DIR_OP, { action: 'CIERRE DE SESIÓN', module: 'sesion' }));
    await assertFails(forjar(DIR_OP, { action: 'ELIMINACIÓN', module: 'sesion' }));
    // Exportación: en una pantalla que la cuenta puede abrir, sin `cambios`.
    await assertSucceeds(forjar(DIR_OP, { action: 'EXPORTACIÓN', module: 'directorio' }));
    await assertFails(forjar(DIR_OP, { action: 'EXPORTACIÓN', module: 'bitacora' }));
    await assertFails(forjar(DIR_OP, { action: 'EXPORTACIÓN', module: 'usuarios' }));
    await assertFails(forjar(DIR_OP, { action: 'EXPORTACIÓN', module: 'visitas' }));
    await assertFails(forjar(DIR_OP, { action: 'EXPORTACIÓN', module: 'pantalla-inventada' }));
    await assertFails(forjar(DIR_OP, { action: 'EXPORTACIÓN', module: 'directorio', cambios: { correo: ['a', 'b'] } }));
    // Republicar y depurar visitas: solo administración.
    await assertFails(forjar(DIR_OP, { action: 'PUBLICACIÓN', module: 'tablero' }));
    await assertSucceeds(forjar(ADMIN, { action: 'PUBLICACIÓN', module: 'tablero' }));
    await assertFails(forjar(DIR_OP, { action: 'DEPURACIÓN DE VISITAS', module: 'visitas' }));
    await assertSucceeds(forjar(ADMIN, { action: 'DEPURACIÓN DE VISITAS', module: 'visitas' }));
    await assertFails(forjar(DIR_OP, { action: 'ACCIÓN INVENTADA', module: 'directorio' }));
  });

  it('una actualización no esconde campos: todo campo cambiado figura en `cambios`', async () => {
    const [padre] = dirDoc(973);
    await sembrar([padre]);
    const cambiarCorreo = (l, d) => l.set(doc(d, padre.collection, padre.id), ts({ ...padre.data, correo: 'nuevo@ejemplo.test' }));
    // Cambia el correo pero la entrada dice «solo una tilde» en las siglas.
    await assertFails(forjar(DIR_OP, { rutas: [ruta(padre)], cambios: { siglas: ['IX', 'ÍX'] }, details: 'Solo una tilde.' }, cambiarCorreo));
    await assertFails(forjar(DIR_OP, { rutas: [ruta(padre)], cambios: {} }, cambiarCorreo));
    await assertSucceeds(forjar(DIR_OP, { rutas: [ruta(padre)], cambios: { correo: ['', 'nuevo@ejemplo.test'] } }, cambiarCorreo));
  });

  it('cuentas: el cambio de rol, módulos o estado figura en `cambios` (el correo y el nombre, nunca)', async () => {
    const r = usuarioADoc('uid_cta', { email: 'cta@pia-bitacora.test', displayName: 'Cta', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 8 });
    await sembrar([r]);
    const conModulos = (l, d) => l.set(doc(d, r.collection, r.id), ts({ ...r.data, modules: ['riesgo', 'audit'] }));
    await assertFails(forjar(ADMIN, { action: 'ACTUALIZACIÓN DE PERMISOS', module: 'usuarios', rutas: [ruta(r)], cambios: {} }, conModulos));
    await assertSucceeds(forjar(ADMIN, { action: 'ACTUALIZACIÓN DE PERMISOS', module: 'usuarios', rutas: [ruta(r)], cambios: { modules: ['["riesgo"]', '["riesgo","audit"]'] } }, conModulos));
  });

  it('8.ª ronda: los N.º de operador pasan de 1000 (tope 999999, el mismo de la función de altas)', async () => {
    const r = usuarioADoc('uid_alto', { email: 'alto@pia-bitacora.test', displayName: 'Alto', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 54321 });
    if (r.data.operator_index !== 54321) throw new Error('el modelo recortó el N.º de operador');
    await sembrar([r]);
    const conModulos = (l, d) => l.set(doc(d, r.collection, r.id), ts({ ...r.data, modules: ['riesgo', 'audit'] }));
    await assertSucceeds(forjar(ADMIN, { action: 'ACTUALIZACIÓN DE PERMISOS', module: 'usuarios', rutas: [ruta(r)], cambios: { modules: ['["riesgo"]', '["riesgo","audit"]'] } }, conModulos));
    const fuera = { ...r, id: 'uid_fuera', data: { ...r.data, docId: 'uid_fuera', email: 'fuera@pia-bitacora.test', operator_index: 1_000_000 } };
    await sembrar([fuera]);
    const conModulosFuera = (l, d) => l.set(doc(d, fuera.collection, fuera.id), ts({ ...fuera.data, modules: ['riesgo', 'audit'] }));
    await assertFails(forjar(ADMIN, { action: 'ACTUALIZACIÓN DE PERMISOS', module: 'usuarios', rutas: [ruta(fuera)], cambios: { modules: ['["riesgo"]', '["riesgo","audit"]'] } }, conModulosFuera));
  });

  it('6.ª ronda (R6-B1): el navegador no cambia el N.º de operador ni crea cuentas, aun con la bitácora en regla', async () => {
    const r = usuarioADoc('uid_num', { email: 'num@pia-bitacora.test', displayName: 'Num', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 9 });
    await sembrar([r]);
    const renumerar = (l, d) => l.set(doc(d, r.collection, r.id), ts({ ...r.data, operator_index: 2 }));
    await assertFails(forjar(ADMIN, { action: 'ACTUALIZACIÓN DE USUARIO', module: 'usuarios', rutas: [ruta(r)], cambios: { operator_index: ['9', '2'] } }, renumerar));
    const nueva = usuarioADoc('uid_nueva_cliente', { email: 'nueva@pia-bitacora.test', displayName: 'Nueva', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 50 });
    const crear = (l, d) => l.set(doc(d, nueva.collection, nueva.id), ts(nueva.data));
    await assertFails(forjar(ADMIN, { action: 'CREACIÓN DE USUARIO', module: 'usuarios', rutas: [ruta(nueva)], cambios: { email: [null, 'nueva@pia-bitacora.test'] } }, crear));
  });
});

// ---------------------------------------------------------------------------------------------------
// Segunda ronda de pruebas de usuarios (tanda 4): ataques N1, N3, G, I/M y valores declarados.
// ---------------------------------------------------------------------------------------------------

describe('Bitácora coherente (2.ª ronda): paquetes, valores, rutas y cuentas', () => {
  const canal = (id, extra = {}) => canalADoc({ id, institucion: `Canal ${id}`, tipo: 'Ministerios', canales: 1, correo: 'antes@ejemplo.test', ...extra });

  it('N1: un paquete público solo se escribe con su entrada PUBLICACIÓN, bajo su pantalla y con permiso', async () => {
    const p = paqueteDeConjuntos('canales', { canales: [{ id: 1, institucion: 'MAGA', correo: 'falso@forjado.test' }] });
    const escribir = (l, d) => l.set(doc(d, p.collection, p.id), ts(p.data));
    // Sin entrada (lo que hizo el probador con un solo set): no.
    const d = db(CAN_OP);
    await assertFails(writeBatch(d).set(doc(d, p.collection, p.id), ts(p.data)).commit());
    // Con entrada pero bajo otra pantalla, o sin nombrar el paquete: no.
    await assertFails(forjar(CAN_OP, { action: 'PUBLICACIÓN', module: 'directorio', rutas: [ruta(p)] }, escribir));
    await assertFails(forjar(CAN_OP, { action: 'PUBLICACIÓN', module: 'canales', rutas: [] }, escribir));
    // Un operador de otro módulo, ni con su entrada.
    await assertFails(forjar(DIR_OP, { action: 'PUBLICACIÓN', module: 'canales', rutas: [ruta(p)] }, escribir));
    // PUBLICACIÓN con rutas solo para paquetes; sin escribir el paquete, no.
    await assertFails(forjar(CAN_OP, { action: 'PUBLICACIÓN', module: 'canales', rutas: [ruta(p)] }));
    // Sellado: sí, y queda en la bitácora quién lo publicó (el contenido lo verifica «Verificar publicación»).
    await assertSucceeds(forjar(CAN_OP, { action: 'PUBLICACIÓN', module: 'canales', rutas: [ruta(p)] }, escribir));
    // Paquetes de idioma: bajo «textos».
    const q = { collection: 'published_data', id: 'i18n_es_directorio', data: { ...paqueteDeConjuntos('directorio', { directorio: [] }).data, docId: 'i18n_es_directorio' } };
    await assertFails(forjar(DIR_OP, { action: 'PUBLICACIÓN', module: 'directorio', rutas: [ruta(q)] }, (l, x) => l.set(doc(x, q.collection, q.id), ts(q.data))));
    await assertSucceeds(forjar(DIR_OP, { action: 'PUBLICACIÓN', module: 'textos', rutas: [ruta(q)] }, (l, x) => l.set(doc(x, q.collection, q.id), ts(q.data))));
  });

  it('valores: el antes/después del documento principal es el real (correo cambiado declarado como igual: no)', async () => {
    const c = canal(9910);
    await sembrar([c]);
    const cambiar = (l, d) => l.set(doc(d, c.collection, c.id), ts({ ...c.data, correo: 'nuevo@ejemplo.test', telefono: '5555' }));
    const base = { action: 'ACTUALIZACIÓN', module: 'canales', rutas: [ruta(c)], cambios: { correo: ['antes@ejemplo.test', 'nuevo@ejemplo.test'], telefono: ['', '5555'] } };
    // Mentir en el valor (antes = después = el viejo) mientras el correo cambió de verdad.
    await assertFails(forjar(CAN_OP, { ...base, valores: { antes: { correo: 'antes@ejemplo.test', telefono: '' }, despues: { correo: 'antes@ejemplo.test', telefono: '5555' } } }, cambiar));
    // Omitir un campo cambiado en `valores`.
    await assertFails(forjar(CAN_OP, { ...base, valores: { antes: { telefono: '' }, despues: { telefono: '5555' } } }, cambiar));
    // Agregar un campo que no cambió (con un valor inventado).
    await assertFails(forjar(CAN_OP, { ...base, valores: { antes: { correo: 'antes@ejemplo.test', telefono: '', horario: 'x' }, despues: { correo: 'nuevo@ejemplo.test', telefono: '5555', horario: 'y' } } }, cambiar));
    // Antes falso.
    await assertFails(forjar(CAN_OP, { ...base, valores: { antes: { correo: 'otro@ejemplo.test', telefono: '' }, despues: { correo: 'nuevo@ejemplo.test', telefono: '5555' } } }, cambiar));
    // Lo real: sí.
    await assertSucceeds(forjar(CAN_OP, base, cambiar));
  });

  it('valores: al crear, todo lo escrito; al borrar, lo declarado es lo que había', async () => {
    const c = canal(9911);
    const crear = (l, d) => l.set(doc(d, c.collection, c.id), ts(c.data));
    await assertFails(forjar(CAN_OP, { action: 'CREACIÓN', module: 'canales', rutas: [ruta(c)], valores: { antes: {}, despues: { institucion: 'Otra' } } }, crear));
    await assertSucceeds(forjar(CAN_OP, { action: 'CREACIÓN', module: 'canales', rutas: [ruta(c)] }, crear));
    const borrar = (l, d) => l.delete(doc(d, c.collection, c.id));
    await assertFails(forjar(CAN_OP, { action: 'ELIMINACIÓN', module: 'canales', rutas: [ruta(c)], valores: { antes: { institucion: 'Inventada' }, despues: {} } }, borrar));
    // R3-B2: un borrado con el registro a medias (solo la institución, verdadera) no pasa: los demás
    // campos del registro borrado quedarían sin rastro.
    await assertFails(forjar(CAN_OP, { action: 'ELIMINACIÓN', module: 'canales', rutas: [ruta(c)], valores: { antes: { institucion: c.data.institucion }, despues: {} } }, borrar));
    // Ni vacío.
    await assertFails(forjar(CAN_OP, { action: 'ELIMINACIÓN', module: 'canales', rutas: [ruta(c)], valores: { antes: {}, despues: {} } }, borrar));
    await assertSucceeds(forjar(CAN_OP, { action: 'ELIMINACIÓN', module: 'canales', rutas: [ruta(c)] }, borrar));
  });

  it('I/M: la marca «(más campos)» no esconde campos si no se llegó al tope de 60', async () => {
    const c = canal(9912);
    await sembrar([c]);
    const cambiar = (l, d) => l.set(doc(d, c.collection, c.id), ts({ ...c.data, correo: 'nuevo@ejemplo.test', telefono: '5555', horario: '8 a 16' }));
    await assertFails(forjar(CAN_OP, { action: 'ACTUALIZACIÓN', module: 'canales', rutas: [ruta(c)], cambios: { horario: ['', '8 a 16'], '(más campos)': ['2 campos más', null] } }, cambiar));
    const lleno = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`relleno${i}`, ['a', 'b']]));
    await assertSucceeds(forjar(CAN_OP, { action: 'ACTUALIZACIÓN', module: 'canales', rutas: [ruta(c)], cambios: { ...lleno, '(más campos)': ['3 campos más', null] } }, cambiar));
  });

  it('G: no se cuelgan rutas ajenas; record_id es el id de rutas[0]', async () => {
    const propio = canal(9968);
    const ajeno = canal(9967);
    const otroPropio = canal(9969);
    const [dir] = dirDoc(9970);
    await sembrar([propio, ajeno, otroPropio, dir]);
    const escribir = (l, d) => l.set(doc(d, propio.collection, propio.id), ts({ ...propio.data, horario: 'nuevo' }));
    const e = (rutas, extra = {}) => ({ action: 'ACTUALIZACIÓN', module: 'canales', rutas, cambios: { horario: ['', 'nuevo'] }, ...extra });
    // El canal de otro operador como 2.ª ruta, sin escribirlo.
    await assertFails(forjar(CAN_OP, e([ruta(propio), ruta(ajeno)]), escribir));
    // Rutas de otra pantalla (un registro del directorio, la cuenta del administrador) en una lista larga.
    const dosPropios = (l, d) => { escribir(l, d); l.set(doc(d, otroPropio.collection, otroPropio.id), ts({ ...otroPropio.data, horario: 'x' })); };
    await assertFails(forjar(CAN_OP, e([ruta(propio), ruta(otroPropio), ruta(dir)]), dosPropios));
    await assertFails(forjar(CAN_OP, e([ruta(propio), ruta(otroPropio), `pia_users_roles/${ADMIN.uid}`]), dosPropios));
    // record_id que nombra otro registro.
    await assertFails(forjar(CAN_OP, e([ruta(propio)], { recordId: ajeno.id }), escribir));
    await assertSucceeds(forjar(CAN_OP, e([ruta(propio), ruta(otroPropio)]), dosPropios));
  });

  it('N3: el nombre y el correo de una cuenta quedan con su antes/después', async () => {
    const r = usuarioADoc('uid_n3', { email: 'n3@pia-bitacora.test', displayName: 'Unidad A', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 8 });
    await sembrar([r]);
    const renombrar = (l, d) => l.set(doc(d, r.collection, r.id), ts({ ...r.data, display_name: 'Unidad B', modules: ['riesgo', 'canales'] }));
    const base = { action: 'ACTUALIZACIÓN DE USUARIO', module: 'usuarios', rutas: [ruta(r)] };
    // Solo los módulos (lo que pasaba antes): no.
    await assertFails(forjar(ADMIN, { ...base, cambios: { modules: ['a', 'b'] }, valores: { antes: { modules: ['riesgo'] }, despues: { modules: ['riesgo', 'canales'] } } }, renombrar));
    await assertSucceeds(forjar(ADMIN, { ...base, cambios: { modules: ['a', 'b'], display_name: ['Unidad A', 'Unidad B'] } }, renombrar));
  });
});

function expect11(n) { if (n !== 11) throw new Error(`se esperaban 11 documentos (registro + 10 enlaces), hay ${n}`); }

describe('Bitácora coherente (4.ª ronda): caracteres engañosos y actualizaciones sin cambio', () => {
  const canal = (id, extra = {}) => canalADoc({ id, institucion: `Canal ${id}`, tipo: 'Ministerios', canales: 1, correo: 'antes@ejemplo.test', ...extra });
  const O_CIR = '\u043E';
  const E_CIR = '\u0435';
  const ZWSP = '\u200B';

  it('R4-B1: por REST, una «о» cirílica en un enlace, una «е» en un correo o un espacio de ancho cero en un teléfono se niegan', async () => {
    const base = canal(9980);
    await sembrar([base]);
    const con = (campos) => (l, d) => l.set(doc(d, base.collection, base.id), ts({ ...base.data, ...campos }));
    const e = (cambios) => ({ action: 'ACTUALIZACIÓN', module: 'canales', rutas: [ruta(base)], cambios });
    await assertFails(forjar(CAN_OP, e({ formulario: ['', 'x'] }), con({ formulario: `https://www.minfin.g${O_CIR}b.gt/denuncias` })));
    await assertFails(forjar(CAN_OP, e({ correo: ['', 'x'] }), con({ correo: `d${E_CIR}nuncias@minfin.gob.gt` })));
    await assertFails(forjar(CAN_OP, e({ telefono: ['', 'x'] }), con({ telefono: `2374${ZWSP}-3000` })));
    // Los formatos reales pasan: ASCII, y en teléfonos «extensión» y la raya «–».
    await assertSucceeds(forjar(CAN_OP, e({ formulario: ['', 'x'], correo: ['', 'y'], telefono: ['', 'z'] }),
      con({ formulario: 'https://www.minfin.gob.gt/denuncias', correo: 'denuncias@minfin.gob.gt', telefono: '2321 – 4800 Extensión 1202' })));
  });

  it('R4-B1: un sitio web o enlace del directorio con letras de otro alfabeto se niega', async () => {
    const [padre, enlace] = dirDoc(9981);
    await sembrar([padre, enlace]);
    const e = (rutas, cambios) => ({ action: 'ACTUALIZACIÓN', module: 'directorio', rutas, cambios });
    await assertFails(forjar(DIR_OP, e([ruta(padre)], { sitio_web: ['', 'x'] }),
      (l, d) => l.set(doc(d, padre.collection, padre.id), ts({ ...padre.data, sitio_web: `https://prueba.g${O_CIR}b.gt` }))));
    await assertFails(forjar(DIR_OP, e([ruta(padre), ruta(enlace)], {}), (l, d) => {
      l.set(doc(d, padre.collection, padre.id), ts(padre.data));
      l.set(doc(d, enlace.collection, enlace.id), ts({ ...enlace.data, url: `https://ejemplo.test/s${ZWSP}olicitud` }));
    }));
    // Control: el mismo cambio con la dirección en ASCII sí pasa (lo que se niega es el carácter).
    await assertSucceeds(forjar(DIR_OP, e([ruta(padre), ruta(enlace)], {}), (l, d) => {
      l.set(doc(d, padre.collection, padre.id), ts(padre.data));
      l.set(doc(d, enlace.collection, enlace.id), ts({ ...enlace.data, url: 'https://ejemplo.test/solicitud-nueva' }));
    }));
  });

  it('presupuesto: alta del directorio en el peor caso (5 + 5 enlaces, todos los campos llenos y largos) cabe en las reglas', async () => {
    const largo = (n, c) => c.repeat(n);
    const docs = registroDirectorioADocs({
      id: 9984, nombre_institucion: largo(300, 'N'), siglas: largo(80, 'S'), sector: 'Ministerios', correo: `${largo(60, 'c')}@ejemplo.gob.gt`,
      telefono: '2321 – 4800 Extensión 1202, 1203 y 1204', direccion: largo(250, 'd'), horario_atencion: largo(120, 'h'), sitio_web: `https://ejemplo.gob.gt/${largo(500, 'w')}`,
      enlaces_solicitud: [1, 2, 3, 4, 5].map((i) => `https://ejemplo.gob.gt/solicitud/${i}/${largo(600, 'a')}`),
      enlaces_oficio: [1, 2, 3, 4, 5].map((i) => `https://ejemplo.gob.gt/oficio/${i}/${largo(600, 'b')}`)
    });
    expect11(docs.length);
    await assertSucceeds(forjar(DIR_OP, { action: 'CREACIÓN', module: 'directorio', rutas: docs.map(ruta) },
      (l, d) => { for (const x of docs) l.set(doc(d, x.collection, x.id), ts(x.data)); }));
  });

  it('6: los largos de las reglas son los del formulario (dirección 250, horario 120)', async () => {
    const base = canal(9982);
    await sembrar([base]);
    const con = (campos) => (l, d) => l.set(doc(d, base.collection, base.id), ts({ ...base.data, ...campos }));
    const e = (cambios) => ({ action: 'ACTUALIZACIÓN', module: 'canales', rutas: [ruta(base)], cambios });
    await assertFails(forjar(CAN_OP, e({ direccion: ['', 'x'] }), con({ direccion: 'd'.repeat(251) })));
    await assertFails(forjar(CAN_OP, e({ horario: ['', 'x'] }), con({ horario: 'h'.repeat(121) })));
    await assertSucceeds(forjar(CAN_OP, e({ direccion: ['', 'x'], horario: ['', 'y'] }), con({ direccion: 'd'.repeat(250), horario: 'h'.repeat(120) })));
  });

  it('2: una ACTUALIZACIÓN que no cambia nada del registro, con `cambios` inventados, se niega', async () => {
    const base = canal(9983);
    await sembrar([base]);
    const igual = (l, d) => l.set(doc(d, base.collection, base.id), ts(base.data));
    await assertFails(forjar(CAN_OP, { action: 'ACTUALIZACIÓN', module: 'canales', rutas: [ruta(base)], cambios: { correo: ['antes@ejemplo.test', 'otro@ejemplo.test'] } }, igual));
    await assertFails(forjar(CAN_OP, { action: 'ACTUALIZACIÓN', module: 'canales', rutas: [ruta(base)], cambios: {} }, igual));
  });
});

describe('5.ª ronda: texto libre sin invisibles ni controles (por el SDK o la API REST)', () => {
  const canal = (id, extra = {}) => canalADoc({ id, institucion: `Canal ${id}`, tipo: 'Ministerios', canales: 1, correo: 'antes@ejemplo.test', ...extra });

  it('R5-c: ancho cero, control bidi, BOM o BEL en dirección, horario, «Otros canales» o la institución se niegan; tabulador y saltos de línea pasan', async () => {
    const base = canal(9984);
    await sembrar([base]);
    const con = (campos) => (l, d) => l.set(doc(d, base.collection, base.id), ts({ ...base.data, ...campos }));
    const e = (cambios) => ({ action: 'ACTUALIZACIÓN', module: 'canales', rutas: [ruta(base)], cambios });
    for (const malo of ['Zona\u200B1', 'Zona \u202Eabc', '\uFEFFZona 1', 'Zona\u0007 1', 'Zona \u2066x\u2069']) {
      await assertFails(forjar(CAN_OP, e({ direccion: ['', 'x'] }), con({ direccion: malo })));
    }
    await assertFails(forjar(CAN_OP, e({ horario: ['', 'x'] }), con({ horario: '8\u200D a 16' })));
    await assertFails(forjar(CAN_OP, e({ otro: ['', 'x'] }), con({ otro: 'Buz\u00ADón' })));
    await assertFails(forjar(CAN_OP, e({ institucion: ['', 'x'] }), con({ institucion: 'MAGA\u200E' })));
    // Lo que usan los registros reales pasa: espacio estrecho (U+202F), raya, tildes, saltos de línea.
    await assertSucceeds(forjar(CAN_OP, e({ direccion: ['', 'x'], horario: ['', 'y'] }),
      con({ direccion: '8ª Avenida 10‑43, Zona\u202F1,\n3er. nivel', horario: 'Lunes a viernes,\t08:00\u202F-\u202F16:00' })));
  });
});
