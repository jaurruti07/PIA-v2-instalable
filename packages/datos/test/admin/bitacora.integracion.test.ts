// Bitácora contra los emuladores (reglas reales de firestore.rules): antes/después y rutas en la
// misma transacción que el cambio, altas atómicas, sesiones, filtros/conteos/exportación, publicación
// pendiente guardada en Firestore, reautenticación y «Exportar todo» sin la flota.
// Solo corre con PIA_PRUEBAS_EMULADOR=1 (npm run test:emulador). Respalda y restaura lo que toca y
// borra sus cuentas desechables, sus entradas de bitácora y sus sellos (respaldo-emulador.ts).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from 'firebase-admin/app';
import type { Firestore as AdminFirestore } from 'firebase-admin/firestore';
import type { Auth as AdminAuth } from 'firebase-admin/auth';
import { ErrorDatos, GRUPOS_ACCION_BITACORA, type EntradaDirectorio } from '../../src/admin';
import { INICIO_NOTA } from '../../src/admin/auditoria';
import { createFirebaseAdminData, createFirebaseSesion, type ConfigAdminFirebase, type SesionAdmin } from '../../src/admin/firebase';
import { borrarCuentas, crearRespaldo, type RespaldoEmulador } from './respaldo-emulador';

const ACTIVO = process.env.PIA_PRUEBAS_EMULADOR === '1';
const CLAVE = 'Clave-Prueba-2026';
const sufijo = `bi${Date.now().toString(36)}`;
const COLECCIONES = ['pia_directorio_acceso', 'pia_directorio_enlaces', 'pia_publicacion_pendiente'];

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
    operator_index: 960 + uids.length, updated_at_iso: '', updatedAt: new Date()
  });
  return email;
}

async function entrar(nombre: string, email: string): Promise<{ sesion: SesionAdmin; datos: ReturnType<typeof createFirebaseAdminData> }> {
  const c = cfg(nombre);
  const sesion = createFirebaseSesion(c);
  await sesion.iniciar(email, CLAVE);
  return { sesion, datos: createFirebaseAdminData(c, sesion) };
}

async function logsDe(email: string) {
  return (await adb.collection('pia_audit_logs').where('user_email', '==', email).get()).docs.map((d) => d.data());
}

const directorioNuevo: EntradaDirectorio = {
  nombre_institucion: `Institución bitácora ${sufijo}`, siglas: 'IBP', sector: 'Secretarías', correo: 'uip@prueba.invalid',
  telefono: '2222-0000', direccion: 'Zona 1', horario_atencion: 'Lunes a viernes', sitio_web: 'https://prueba.invalid',
  enlaces_solicitud: ['https://prueba.invalid/solicitud'], enlaces_oficio: ['https://prueba.invalid/of1']
};

describe.runIf(ACTIVO)('Bitácora contra los emuladores', () => {
  let correoAdmin = '';
  let correoDir = '';

  beforeAll(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    const { initializeApp } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    const { getAuth } = await import('firebase-admin/auth');
    adminApp = initializeApp({ projectId: 'demo-pia' }, `bitacora-${sufijo}`);
    adb = getFirestore(adminApp);
    aauth = getAuth(adminApp);
    respaldo = crearRespaldo(adb);
    await respaldo.colecciones([...COLECCIONES, 'published_data']);
    correoAdmin = await cuenta('admin', 'admin');
    correoDir = await cuenta('directorio', 'data_operator', ['directorio']);
  }, 30_000);

  afterAll(async () => {
    if (!adb) return;
    await respaldo?.restaurar();
    await borrarCuentas(adb, aauth, uids);
    const { deleteApp } = await import('firebase-admin/app');
    await deleteApp(adminApp);
  }, 60_000);

  it('alta atómica del directorio: una entrada con rutas de padre y enlaces y el antes/después de cada campo', async () => {
    const { datos } = await entrar('dir-alta', correoDir);
    const r = (await datos.crearRegistroDirectorio(directorioNuevo)).valor;
    const enlaces = await adb.collection('pia_directorio_enlaces').where('fk_directorio_doc_id', '==', r.docId).get();
    expect(enlaces.size).toBe(2);
    const alta = (await logsDe(correoDir)).find((l) => l.action === 'CREACIÓN' && l.record_id === r.docId);
    expect(alta).toBeDefined();
    const rutas = alta?.rutas as string[];
    expect(rutas).toContain(`pia_directorio_acceso/${r.docId}`);
    for (const e of enlaces.docs) expect(rutas).toContain(`pia_directorio_enlaces/${e.id}`);
    const cambios = alta?.cambios as Record<string, [string | null, string | null]>;
    expect(cambios.nombre_institucion).toEqual([null, directorioNuevo.nombre_institucion]);
    // El sello de la cuenta apunta a su última entrada.
    const sello = await adb.doc(`pia_audit_sellos/${uids[1] ?? ''}`).get();
    expect(sello.exists).toBe(true);

    // Edición: solo los campos que cambiaron, con el valor anterior.
    const ed = await datos.actualizarRegistroDirectorio(r.id, { ...directorioNuevo, siglas: 'IBP2' }, r.version);
    const edicion = (await logsDe(correoDir)).find((l) => l.action === 'ACTUALIZACIÓN' && l.record_id === r.docId);
    // `cambios` guarda el texto que se muestra: el valor y, si es texto que cambió, su nota de diferencia
    // (5.ª ronda: antes y después nunca se leen iguales). El valor exacto va en `valores`.
    const siglas = (edicion?.cambios as Record<string, [string, string]>).siglas ?? ['', ''];
    expect(siglas.map((v) => v.split(INICIO_NOTA)[0])).toEqual(['IBP', 'IBP2']);
    expect(siglas[1]).toContain('U+0032');
    expect(Object.keys(edicion?.cambios as object)).not.toContain('correo');

    // Borrado: el registro completo queda en la entrada.
    await datos.eliminarRegistroDirectorio(r.id, ed.valor.version);
    const baja = (await logsDe(correoDir)).find((l) => l.action === 'ELIMINACIÓN' && l.record_id === r.docId);
    expect((baja?.cambios as Record<string, unknown>).nombre_institucion).toEqual([directorioNuevo.nombre_institucion, null]);
    expect((await adb.collection('pia_directorio_enlaces').where('fk_directorio_doc_id', '==', r.docId).get()).size).toBe(0);
  }, 60_000);

  it('sesiones: ingreso y cierre por inactividad quedan en la bitácora', async () => {
    const { sesion } = await entrar('dir-sesion', correoDir);
    await sesion.cerrar('Prueba de inactividad', 'inactividad');
    const acciones = (await logsDe(correoDir)).map((l) => l.action);
    expect(acciones).toContain('INICIO DE SESIÓN');
    expect(acciones).toContain('CIERRE POR INACTIVIDAD');
  }, 30_000);

  it('filtros, conteo y exportación del rango (la exportación queda anotada)', async () => {
    const { datos } = await entrar('admin-bitacora', correoAdmin);
    const hoy = new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10);
    const filtro = { usuario: correoDir, modulos: ['sesion'], desde: hoy, hasta: hoy };
    const p = await datos.listarBitacora({ tamano: 50, filtro });
    expect(p.elementos.length).toBeGreaterThanOrEqual(2);
    expect(p.elementos.every((e) => e.user === correoDir && e.module === 'sesion')).toBe(true);
    const fechas = p.elementos.map((e) => e.timestamp);
    expect([...fechas].sort().reverse()).toEqual(fechas);
    // Paginación con cursor.
    const p1 = await datos.listarBitacora({ tamano: 1, filtro });
    expect(p1.siguiente).not.toBeNull();
    const p2 = await datos.listarBitacora({ tamano: 1, antesDe: p1.siguiente, filtro });
    expect(p2.elementos[0]?.id).not.toBe(p1.elementos[0]?.id);

    const conteo = await datos.contarBitacora({ usuario: correoDir, desde: hoy, hasta: hoy }, GRUPOS_ACCION_BITACORA);
    expect(conteo.Sesiones).toBeGreaterThanOrEqual(3);
    expect(conteo.Creaciones).toBeGreaterThanOrEqual(1);
    expect(conteo.Eliminaciones).toBeGreaterThanOrEqual(1);

    const exp = await datos.exportarBitacora({ usuario: correoDir }, 'csv');
    expect(exp.truncada).toBe(false);
    expect(exp.anotada).toBe(true);
    expect(exp.entradas.length).toBe((await logsDe(correoDir)).length);
    expect((await logsDe(correoAdmin)).some((l) => l.action === 'EXPORTACIÓN' && l.module === 'bitacora')).toBe(true);

    // Un operador sin el módulo de bitácora no la lee.
    const { datos: op } = await entrar('dir-sin-bitacora', correoDir);
    await expect(op.listarBitacora({ filtro })).rejects.toBeInstanceOf(ErrorDatos);
  }, 60_000);

  it('publicación pendiente guardada: la ve el panel y se borra al publicar', async () => {
    await adb.doc('pia_publicacion_pendiente/directorio').set({ docId: 'directorio', marcado_por: 'otra@pruebas.invalid', updatedAt: new Date() });
    const { datos } = await entrar('dir-pendiente', correoDir);
    await datos.actualizarPendientes();
    expect(datos.pendientes()).toContain('directorio');
    expect(datos.publicacionesPendientes().find((p) => p.clave === 'directorio')?.por).toBe('otra@pruebas.invalid');
    const r = await datos.publicar(['directorio']);
    expect(r.pendientes).not.toContain('directorio');
    expect((await adb.doc('pia_publicacion_pendiente/directorio').get()).exists).toBe(false);
    expect(datos.pendientes()).not.toContain('directorio');
  }, 30_000);

  it('reautenticación: contraseña incorrecta se rechaza; la correcta renueva el momento de autenticación', async () => {
    const { sesion } = await entrar('admin-reaut', correoAdmin);
    await expect(sesion.reautenticar('no-es-la-clave')).rejects.toMatchObject({ codigo: 'validacion' });
    await sesion.reautenticar(CLAVE);
    const hace = await sesion.autenticadoHace();
    expect(hace).not.toBeNull();
    expect(hace ?? Infinity).toBeLessThan(60_000);
  }, 30_000);

  it('«Exportar todo» no lleva la flota; la flota es solo para administradores', async () => {
    const { datos: op } = await entrar('dir-flota', correoDir);
    await expect(op.exportarFlota()).rejects.toBeInstanceOf(ErrorDatos);
    const { datos } = await entrar('admin-flota', correoAdmin);
    const todo = await datos.exportarTodo();
    expect(todo).not.toHaveProperty('flota');
    const vehiculos = todo.vehiculos as { vehicles?: unknown[] } | undefined;
    if (vehiculos) expect(vehiculos.vehicles ?? []).toEqual([]);
  }, 60_000);
});
