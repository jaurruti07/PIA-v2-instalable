// «Guardar sin cambios» sobre TODOS los registros de la semilla (Directorio y Canales), como lo hace el
// formulario del panel: abrir y guardar tal cual nunca escribe ni anota en la bitácora (6.ª ronda,
// María: 10 entradas aparecieron al guardar 133 registros sin cambios).
// Solo corre con PIA_PRUEBAS_EMULADOR=1 (npm run test:emulador). Respalda y restaura lo que toca.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from 'firebase-admin/app';
import type { Firestore as AdminFirestore } from 'firebase-admin/firestore';
import type { Auth as AdminAuth } from 'firebase-admin/auth';
import { ErrorDatos, MAX_ENLACES_DIRECTORIO, type EntradaCanal, type EntradaDirectorio, type RegistroCanalAdmin, type RegistroDirectorioAdmin } from '../../src/admin';
import { createFirebaseAdminData, createFirebaseSesion, type ConfigAdminFirebase } from '../../src/admin/firebase';
import { borrarCuentas, crearRespaldo, type RespaldoEmulador } from './respaldo-emulador';

const ACTIVO = process.env.PIA_PRUEBAS_EMULADOR === '1';
const CLAVE = 'Clave-Prueba-2026';
const sufijo = `sc${Date.now().toString(36)}`;
const COLECCIONES = ['pia_directorio_acceso', 'pia_directorio_enlaces', 'pia_canales_integridad', 'pia_publicacion_pendiente', 'published_data'];

let adminApp: App;
let adb: AdminFirestore;
let aauth: AdminAuth;
const uids: string[] = [];
let respaldo: RespaldoEmulador | undefined;
let correo = '';

// Las mismas conversiones que los formularios (FormularioDirectorio / FormularioCanal).
function entradaDirectorio(r: RegistroDirectorioAdmin): EntradaDirectorio {
  const casillas = (l: readonly string[]) => Array.from({ length: MAX_ENLACES_DIRECTORIO }, (_, i) => l[i] ?? '');
  const solicitud = casillas(r.enlaces_solicitud).filter((u) => u.trim());
  const oficio = casillas(r.enlaces_oficio).filter((u) => u.trim());
  return {
    nombre_institucion: r.nombre_institucion, siglas: r.siglas, sector: r.sector, correo: r.correo, telefono: r.telefono,
    direccion: r.direccion, horario_atencion: r.horario_atencion, sitio_web: r.sitio_web,
    enlaces_solicitud: solicitud, enlaces_oficio: oficio,
    solicitud_en_linea: r.solicitud_en_linea || solicitud.length > 0,
    informacion_publica_oficio: r.informacion_publica_oficio || oficio.length > 0
  };
}

function entradaCanal(r: RegistroCanalAdmin): EntradaCanal {
  return {
    institucion: r.institucion, tipo: r.tipo, correo: r.correo, telefono: r.telefono, formulario: r.formulario, tipocom: r.tipocom,
    otro: r.otro, direccion: r.direccion, ubicacion: r.ubicacion, horario: r.horario, protocolo: r['Protocolo de actuación']
  };
}

describe.skipIf(!ACTIVO)('guardar sin cambios cada registro de la semilla', () => {
  beforeAll(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    const { initializeApp } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    const { getAuth } = await import('firebase-admin/auth');
    adminApp = initializeApp({ projectId: 'demo-pia' }, `sin-cambios-${sufijo}`);
    adb = getFirestore(adminApp);
    aauth = getAuth(adminApp);
    respaldo = crearRespaldo(adb);
    await respaldo.colecciones(COLECCIONES);
    correo = `op-${sufijo}@pruebas.invalid`;
    const u = await aauth.createUser({ email: correo, password: CLAVE });
    uids.push(u.uid);
    await adb.doc(`pia_users_roles/${u.uid}`).set({
      docId: u.uid, email: correo, display_name: 'Prueba sin cambios', role: 'data_operator', modules: ['directorio', 'canales'],
      status: 'active', operator_index: 990, updated_at_iso: '', updatedAt: new Date()
    });
  }, 60_000);

  afterAll(async () => {
    if (!adb) return;
    await respaldo?.restaurar();
    await borrarCuentas(adb, aauth, uids);
    const { deleteApp } = await import('firebase-admin/app');
    await deleteApp(adminApp);
  }, 120_000);

  it('Directorio y Canales: ningún registro se escribe ni se anota', async () => {
    const c: ConfigAdminFirebase = {
      firebaseConfig: { apiKey: 'demo-api-key-no-es-real', projectId: 'demo-pia', authDomain: 'demo-pia.firebaseapp.com', appId: '1:0:web:0' },
      emulador: { host: '127.0.0.1', puertoFirestore: 8085, puertoAuth: 9099 },
      persistencia: 'memoria',
      nombreApp: `prueba-sc-${sufijo}`
    };
    const sesion = createFirebaseSesion(c);
    await sesion.iniciar(correo, CLAVE);
    const datos = createFirebaseAdminData(c, sesion);
    const escritos: string[] = [];
    // Registros de la semilla que no pasan la validación actual: no se pueden guardar tal cual (se
    // informan al CNC; no se corrigen solos).
    const invalidos: string[] = [];
    const intentar = async (nombre: string, f: () => Promise<unknown>) => {
      try {
        await f();
        escritos.push(nombre);
      } catch (e) {
        if (e instanceof ErrorDatos && e.codigo === 'validacion') invalidos.push(`${nombre}: ${Object.keys(e.campos).join(', ')}`);
        else if (!(e instanceof ErrorDatos && e.codigo === 'sin-cambios')) escritos.push(`${nombre}: ${e instanceof ErrorDatos ? e.codigo : String(e)}`);
      }
    };
    const directorio = await datos.listarDirectorio();
    for (const r of directorio) await intentar(`directorio ${r.id}`, () => datos.actualizarRegistroDirectorio(r.id, entradaDirectorio(r), r.version));
    const canales = await datos.listarCanales();
    for (const r of canales) await intentar(`canal ${r.id}`, () => datos.actualizarCanal(r.id, entradaCanal(r), r.version));
    const entradas = (await adb.collection('pia_audit_logs').where('user_email', '==', correo).get()).docs
      .map((d) => d.data()).filter((l) => !String(l.action).includes('SESIÓN'))
      .map((l) => `${String(l.module)} ${String(l.record_id)} ${JSON.stringify(l.cambios)}`);
    for (const d of (await adb.collection('pia_audit_logs').where('user_email', '==', correo).get()).docs) await d.ref.delete();
    expect(directorio.length + canales.length).toBeGreaterThan(100);
    expect({ escritos, entradas }).toEqual({ escritos: [], entradas: [] });
    // Canal 27: dos direcciones en «Formulario web» (dato de la semilla, pendiente del CNC).
    expect(invalidos).toEqual(['canal 27: formulario']);
  }, 300_000);
});
