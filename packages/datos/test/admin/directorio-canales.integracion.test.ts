// Integración de Directorio de Acceso, Canales por la Integridad y configuración de Canales contra los
// emuladores de Firebase (reglas reales de firestore.rules). Solo corre con PIA_PRUEBAS_EMULADOR=1:
//   PIA_PRUEBAS_EMULADOR=1 npx vitest run test/admin/directorio-canales.integracion.test.ts
// Respalda en beforeAll las colecciones que toca y todos los paquetes públicos, y en afterAll (aunque
// falle una prueba) los deja exactamente como estaban (incluido updatedAt); además borra sus cuentas
// desechables y las entradas de bitácora que generaron. Ver respaldo-emulador.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from 'firebase-admin/app';
import type { Firestore as AdminFirestore } from 'firebase-admin/firestore';
import type { Auth as AdminAuth } from 'firebase-admin/auth';
import { ErrorDatos, type EntradaCanal, type EntradaDirectorio } from '../../src/admin';
import { createFirebaseAdminData, createFirebaseSesion, type ConfigAdminFirebase } from '../../src/admin/firebase';
import { borrarCuentas, crearRespaldo, type RespaldoEmulador } from './respaldo-emulador';

const ACTIVO = process.env.PIA_PRUEBAS_EMULADOR === '1';
const CLAVE = 'Clave-Prueba-2026';
const sufijo = `dc${Date.now().toString(36)}`;
const COLECCIONES = ['pia_directorio_acceso', 'pia_directorio_enlaces', 'pia_canales_integridad', 'pia_canales_config'];

let adminApp: App;
let adb: AdminFirestore;
let aauth: AdminAuth;
const uids: string[] = [];
let respaldo: RespaldoEmulador | undefined;

function cfg(nombre: string): ConfigAdminFirebase {
  return {
    firebaseConfig: { apiKey: 'demo-api-key-no-es-real', projectId: 'demo-pia', authDomain: 'demo-pia.firebaseapp.com', appId: '1:0:web:0' },
    emulador: { host: '127.0.0.1', puertoFirestore: 8085, puertoAuth: 9099 },
    persistencia: 'memoria',
    nombreApp: `prueba-${nombre}-${sufijo}`
  };
}

async function cuenta(nombre: string, rol: 'admin' | 'data_operator', modulos: string[] = []): Promise<string> {
  const email = `${nombre}-${sufijo}@pruebas.invalid`;
  const u = await aauth.createUser({ email, password: CLAVE });
  uids.push(u.uid);
  await adb.doc(`pia_users_roles/${u.uid}`).set({
    docId: u.uid, email, display_name: `Prueba ${nombre}`, role: rol, modules: modulos, status: 'active',
    operator_index: 950 + uids.length, updated_at_iso: '', updatedAt: new Date()
  });
  return email;
}

async function entrar(nombre: string, email: string) {
  const c = cfg(nombre);
  const sesion = createFirebaseSesion(c);
  await sesion.iniciar(email, CLAVE);
  return createFirebaseAdminData(c, sesion);
}

async function paquete(clave: string): Promise<unknown> {
  const s = await adb.doc(`published_data/${clave}`).get();
  return JSON.parse(String(s.get('payload') ?? 'null'));
}

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return e instanceof ErrorDatos ? e.codigo : `otro: ${String(e)}`;
  }
  return 'sin error';
}

const directorioNuevo: EntradaDirectorio = {
  nombre_institucion: `Institución de prueba ${sufijo}`, siglas: 'IDP', sector: 'Secretarías', correo: 'uip@prueba.invalid',
  telefono: '2222-0000', direccion: 'Zona 1', horario_atencion: 'Lunes a viernes', sitio_web: 'https://prueba.invalid',
  enlaces_solicitud: ['https://prueba.invalid/solicitud'], enlaces_oficio: ['https://prueba.invalid/of1', 'https://prueba.invalid/of2']
};

const canalNuevo: EntradaCanal = {
  institucion: `Institución de prueba ${sufijo}`, tipo: 'Otras dependencias', correo: 'denuncias@prueba.invalid', telefono: '1500',
  formulario: 'No disponible', tipocom: 'Escrita', otro: '', direccion: '', ubicacion: '', horario: 'Lunes a viernes', protocolo: false
};

describe.runIf(ACTIVO)('Directorio y Canales contra los emuladores', () => {
  let correoAdmin = '';
  let correoDirectorio = '';
  let correoOtro = '';

  beforeAll(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    const { initializeApp } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    const { getAuth } = await import('firebase-admin/auth');
    adminApp = initializeApp({ projectId: 'demo-pia' }, `dir-canales-${sufijo}`);
    adb = getFirestore(adminApp);
    aauth = getAuth(adminApp);
    respaldo = crearRespaldo(adb);
    await respaldo.colecciones([...COLECCIONES, 'published_data']);
    correoAdmin = await cuenta('admin', 'admin');
    correoDirectorio = await cuenta('directorio', 'data_operator', ['directorio']);
    correoOtro = await cuenta('otro', 'data_operator', ['page-visibility']);
  }, 30_000);

  afterAll(async () => {
    if (!adb) return;
    await respaldo?.restaurar();
    await borrarCuentas(adb, aauth, uids);
    const { deleteApp } = await import('firebase-admin/app');
    await deleteApp(adminApp);
  }, 60_000);

  it('directorio: crear (padre + enlaces), editar, conflicto y eliminar; paquete y bitácora', async () => {
    const datos = await entrar('directorio', correoDirectorio);
    const antes = await datos.listarDirectorio();
    const creado = await datos.crearRegistroDirectorio(directorioNuevo);
    expect(creado.publicacionPendiente).toEqual([]);
    expect(creado.bitacoraFallida).toBe(false);
    const r = creado.valor;
    expect(r.id).toBe(Math.max(...antes.map((x) => x.id)) + 1);
    expect(r.enlaces_oficio).toEqual(directorioNuevo.enlaces_oficio);
    expect(r.solicitud_en_linea).toBe(true);
    expect(r.latitud).toBe(0);
    expect((await adb.collection('pia_directorio_enlaces').where('fk_directorio_doc_id', '==', r.docId).get()).size).toBe(3);
    const pub = (await paquete('directorio')) as { id: number }[];
    expect(pub.some((x) => x.id === r.id)).toBe(true);

    // Editar: quita un enlace de oficio y cambia otro.
    const editado = await datos.actualizarRegistroDirectorio(r.id, { ...directorioNuevo, siglas: 'IDP2', enlaces_oficio: ['https://prueba.invalid/nuevo'] }, r.version);
    expect(editado.valor.siglas).toBe('IDP2');
    expect(editado.valor.enlaces_oficio).toEqual(['https://prueba.invalid/nuevo']);
    expect((await adb.collection('pia_directorio_enlaces').where('fk_directorio_doc_id', '==', r.docId).get()).size).toBe(2);

    // La versión vieja ya no sirve.
    expect(await codigoDe(datos.actualizarRegistroDirectorio(r.id, directorioNuevo, r.version))).toBe('conflicto');
    expect(await codigoDe(datos.eliminarRegistroDirectorio(r.id, r.version))).toBe('conflicto');
    // Validación por campo antes de escribir.
    expect(await codigoDe(datos.crearRegistroDirectorio({ ...directorioNuevo, sitio_web: 'javascript:alert(1)' }))).toBe('validacion');

    const logs = await adb.collection('pia_audit_logs').where('record_id', '==', r.docId).where('module', '==', 'directorio').get();
    const acciones = logs.docs.map((d) => String(d.get('action'))).sort();
    expect(acciones).toEqual(['ACTUALIZACIÓN', 'CREACIÓN']);
    // La bitácora nombra el registro (los números se reutilizan tras borrar) y no habla del almacenamiento.
    for (const d of logs.docs) {
      expect(String(d.get('target'))).toContain(editado.valor.nombre_institucion);
      expect(String(d.get('details'))).toMatch(/^Registro #\d+ «.+» (creado|actualizado) .*por .+ \(N\.º \d+\)\.$/);
      expect(String(d.get('details'))).not.toMatch(/FIREBASE/i);
    }

    await datos.eliminarRegistroDirectorio(r.id, editado.valor.version);
    expect((await adb.doc(`pia_directorio_acceso/${r.docId}`).get()).exists).toBe(false);
    expect((await adb.collection('pia_directorio_enlaces').where('fk_directorio_doc_id', '==', r.docId).get()).size).toBe(0);
    const pub2 = (await paquete('directorio')) as { id: number }[];
    expect(pub2.some((x) => x.id === r.id)).toBe(false);
    expect(pub2.length).toBe(antes.length);
  }, 60_000);

  it('canales: crear, editar, conflicto y eliminar; el conteo se calcula', async () => {
    const datos = await entrar('admin-canales', correoAdmin);
    const creado = await datos.crearCanal(canalNuevo);
    const r = creado.valor;
    expect(creado.publicacionPendiente).toEqual([]);
    expect(r.canales).toBe(3);
    expect(r['Protocolo de actuación']).toBe(false);
    const editado = await datos.actualizarCanal(r.id, { ...canalNuevo, direccion: 'Zona 4', protocolo: true }, r.version);
    expect(editado.valor.canales).toBe(4);
    expect(await codigoDe(datos.actualizarCanal(r.id, canalNuevo, r.version))).toBe('conflicto');
    const pub = (await paquete('canales')) as { id: number; canales: number }[];
    expect(pub.find((x) => x.id === r.id)?.canales).toBe(4);
    await datos.eliminarCanal(r.id, editado.valor.version);
    expect(((await paquete('canales')) as { id: number }[]).some((x) => x.id === r.id)).toBe(false);
  }, 60_000);

  it('configuración de Canales: cada interruptor cambia solo su bandera; el paquete no lleva el correo', async () => {
    const datos = await entrar('admin-config', correoAdmin);
    const inicial = await datos.leerConfigCanales();
    const r = await datos.cambiarConfigCanales({ showProtocolos: !inicial.showProtocolos });
    expect(r.valor.showProtocolos).toBe(!inicial.showProtocolos);
    expect(r.valor.showDashboardCnc).toBe(inicial.showDashboardCnc);
    const doc = await adb.doc('pia_canales_config/config_1').get();
    expect(doc.get('updated_by')).toBe(correoAdmin);
    const pub = await adb.doc('published_data/canales_settings').get();
    expect(String(pub.get('payload'))).not.toContain(correoAdmin);
    expect(await paquete('canales_settings')).toMatchObject({ showProtocolos: !inicial.showProtocolos });
    // record_id = id del documento escrito (rutas[0]); se busca por pantalla.
    const log = await adb.collection('pia_audit_logs').where('module', '==', 'canales').get();
    expect(log.docs.some((d) => String(d.get('details')).startsWith('Configuración de la página pública de Canales: protocolos '))).toBe(true);
    expect(log.docs.some((d) => d.get('target') === 'Configuración de la página de Canales')).toBe(true);
  }, 60_000);

  it('permisos: un operador sin el módulo recibe «permiso»; el de directorio no ve canales', async () => {
    const otro = await entrar('otro', correoOtro);
    expect(await codigoDe(otro.listarDirectorio())).toBe('permiso');
    expect(await codigoDe(otro.listarCanales())).toBe('permiso');
    expect(await codigoDe(otro.cambiarConfigCanales({ showProtocolos: true }))).toBe('permiso');
    const dir = await entrar('directorio-2', correoDirectorio);
    expect(await codigoDe(dir.crearCanal(canalNuevo))).toBe('permiso');
  }, 60_000);
});
