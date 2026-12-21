// Integración de Tableros, Riesgo en la Mira y Métricas del portal (AdminData) contra los emuladores
// de Firebase con las reglas reales. Solo corre con PIA_PRUEBAS_EMULADOR=1 y los emuladores en marcha
// (Firestore 8085, Auth 9099, proyecto demo-pia):
//   PIA_PRUEBAS_EMULADOR=1 npx vitest run test/admin/integracion-tableros-riesgo-metricas.test.ts
// Crea cuentas desechables; respalda en beforeAll las colecciones que toca y todos los paquetes públicos
// y en afterAll (aunque falle una prueba) deja el emulador como estaba. Ver respaldo-emulador.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from 'firebase-admin/app';
import type { Firestore as AdminFirestore } from 'firebase-admin/firestore';
import type { Auth as AdminAuth } from 'firebase-admin/auth';
import {
  ErrorDatos, payloadPortal, payloadRiesgo, payloadTableros,
  type EntradaInstitucionRiesgo, type EntradaMetrica, type EntradaTablero
} from '../../src/admin';
import { createFirebaseAdminData, createFirebaseSesion, type ConfigAdminFirebase } from '../../src/admin/firebase';
import { borrarCuentas, crearRespaldo, type RespaldoEmulador } from './respaldo-emulador';

const ACTIVO = process.env.PIA_PRUEBAS_EMULADOR === '1';
const CLAVE = 'Clave-Prueba-2026';
const sufijo = `trm${Date.now().toString(36)}`;
const ANIO = '2099';

let adminApp: App;
let adb: AdminFirestore;
let aauth: AdminAuth;
const uids: string[] = [];
let respaldo: RespaldoEmulador | undefined;
const COLECCIONES = [
  'pia_tableros_gobierno', 'pia_riesgo_ciclos', 'pia_riesgo_instituciones', 'pia_riesgo_frecuentes', 'pia_portal_metricas', 'published_data'
];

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

async function paquete(clave: string): Promise<{ texto: string; valor: unknown }> {
  const s = await adb.doc(`published_data/${clave}`).get();
  const texto = String(s.get('payload') ?? '');
  return { texto, valor: JSON.parse(texto) as unknown };
}

async function coleccion(nombre: string) {
  return (await adb.collection(nombre).get()).docs.map((d) => d.data());
}

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try { await p; } catch (e) { if (e instanceof ErrorDatos) return e.codigo; throw e; }
  return 'sin-error';
}

describe.runIf(ACTIVO)('Tableros, Riesgo y Métricas contra los emuladores', () => {
  let correoTableros = '';
  let correoRiesgo = '';
  let correoPortal = '';

  beforeAll(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    const { initializeApp } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    const { getAuth } = await import('firebase-admin/auth');
    adminApp = initializeApp({ projectId: 'demo-pia' }, `integracion-${sufijo}`);
    adb = getFirestore(adminApp);
    aauth = getAuth(adminApp);
    respaldo = crearRespaldo(adb);
    await respaldo.colecciones(COLECCIONES);
    correoTableros = await cuenta('tableros', 'data_operator', ['tableros']);
    correoRiesgo = await cuenta('riesgo', 'data_operator', ['riesgo']);
    correoPortal = await cuenta('portal', 'data_operator', ['portal']);
  }, 30_000);

  afterAll(async () => {
    if (!adb) return;
    await respaldo?.restaurar();
    await borrarCuentas(adb, aauth, uids);
    const { deleteApp } = await import('firebase-admin/app');
    await deleteApp(adminApp);
  }, 60_000);

  it('tableros: crear, conflicto, actualizar, paquete público y eliminar', async () => {
    const datos = await entrar('tab', correoTableros);
    const antes = await datos.listarTableros();
    expect(antes.length).toBeGreaterThanOrEqual(82);
    const entrada: EntradaTablero = {
      nombre_institucion: `Institución de prueba ${sufijo}`, siglas: 'PRB', tipo_dependencia: 'Secretarías', dependencia: '',
      link_tablero: 'https://prueba.gob.gt/tablero', descripcion: 'Tablero creado por la prueba de integración', estado: 'Disponible'
    };
    const creado = await datos.crearTablero(entrada);
    expect(creado.valor.id).toBe(Math.max(...antes.map((t) => t.id)) + 1);
    expect(creado.publicacionPendiente).toEqual([]);
    expect(creado.bitacoraFallida).toBe(false);

    // Validación por campo antes de escribir.
    const e = await datos.crearTablero({ ...entrada, link_tablero: 'javascript:alert(1)' }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ErrorDatos);
    expect((e as ErrorDatos).campos).toHaveProperty('link_tablero');

    const actualizado = await datos.actualizarTablero(creado.valor.id, { ...entrada, estado: 'En revisión' }, creado.valor.version);
    expect(actualizado.valor.estado).toBe('En revisión');
    // La versión anterior ya no vale.
    expect(await codigoDe(datos.actualizarTablero(creado.valor.id, entrada, creado.valor.version))).toBe('conflicto');

    // Paquete público = payload de las colecciones, sin editor.
    const p = await paquete('tableros');
    expect(p.valor).toEqual(payloadTableros(await coleccion('pia_tableros_gobierno')));
    expect(p.texto).not.toMatch(/updated_?[bB]y|pruebas\.invalid/);

    const log = await adb.collection('pia_audit_logs').where('user_oid', '==', uids[0]).get();
    const detalles = log.docs.map((d) => d.get('details') as string);
    expect(detalles.some((d) => d.startsWith(`Tablero #${creado.valor.id} «`) && d.endsWith('por Prueba tableros (N.º 951).'))).toBe(true);
    expect(detalles.join(' ')).not.toMatch(/FIREBASE/);
    expect(log.docs.map((d) => d.get('target') as string)).toContain(`${actualizado.valor.nombre_institucion}${actualizado.valor.siglas ? ` (${actualizado.valor.siglas})` : ''}${actualizado.valor.dependencia ? ` · ${actualizado.valor.dependencia}` : ''}`);

    await datos.eliminarTablero(creado.valor.id, actualizado.valor.version);
    expect((await datos.listarTableros()).length).toBe(antes.length);
    expect(((await paquete('tableros')).valor as unknown[]).length).toBe(antes.length);
  }, 60_000);

  it('permisos: un operador de tableros no lee riesgo ni métricas', async () => {
    const datos = await entrar('tab-permiso', correoTableros);
    expect(await codigoDe(datos.listarCiclosRiesgo())).toBe('permiso');
    expect(await codigoDe(datos.leerMetricasPortal())).toBe('permiso');
  }, 30_000);

  it('riesgo: ciclo nuevo, instituciones, cinta de cifras, conflicto y paquete', async () => {
    const datos = await entrar('rie', correoRiesgo);
    const ciclos = await datos.listarCiclosRiesgo();
    expect(ciclos.map((c) => c.anio)).toEqual(expect.arrayContaining(['2025', '2026']));
    expect(ciclos.find((c) => c.anio === '2025')?.totalInstituciones).toBe(68);
    expect(await codigoDe(datos.crearCicloRiesgo('2025', 'completado'))).toBe('duplicado');

    const ciclo = await datos.crearCicloRiesgo(ANIO, 'no_iniciado');
    expect(ciclo.valor.ribbonStats.map((s) => s.valor)).toEqual([0, '0%', '0%', '0%', ANIO]);

    const base: EntradaInstitucionRiesgo = {
      siglas: 'PRB', nombre: 'Institución de prueba', sector: 'Secretarías', estado: 'cumple', nivel: 'Intermedio',
      checks: { identificacion: true, analisis: true, presentacion: false }, buenasPracticas: true, verificacionCGC: 'Pendiente'
    };
    const a = await datos.crearInstitucionRiesgo(ANIO, base);
    const b = await datos.crearInstitucionRiesgo(ANIO, { ...base, nombre: 'Otra institución', estado: 'no_cumple', buenasPracticas: false });
    expect([a.valor.id, b.valor.id]).toEqual([1, 2]);
    let c = (await datos.listarCiclosRiesgo()).find((x) => x.anio === ANIO);
    expect(c?.ribbonStats.map((s) => s.valor)).toEqual([2, '50%', '50%', '50%', ANIO]);

    const b2 = await datos.actualizarInstitucionRiesgo(ANIO, b.valor.id, { ...base, nombre: 'Otra institución', estado: 'cumple' }, b.valor.version);
    expect(await codigoDe(datos.actualizarInstitucionRiesgo(ANIO, b.valor.id, base, b.valor.version))).toBe('conflicto');
    c = (await datos.listarCiclosRiesgo()).find((x) => x.anio === ANIO);
    expect(c?.ribbonStats[1]?.valor).toBe('100%');

    const est = await datos.actualizarCicloRiesgo(ANIO, 'en_proceso', c?.version ?? '');
    expect(est.valor.estadoRecoleccion).toBe('en_proceso');
    expect(await codigoDe(datos.actualizarCicloRiesgo(ANIO, 'completado', c?.version ?? ''))).toBe('conflicto');

    const p = await paquete('riesgo');
    expect(p.valor).toEqual(payloadRiesgo(
      await coleccion('pia_riesgo_ciclos'), await coleccion('pia_riesgo_instituciones'), await coleccion('pia_riesgo_frecuentes')
    ));
    expect(p.texto).not.toMatch(/updated_?[bB]y|pruebas\.invalid/);
    expect((p.valor as { years: Record<string, { instituciones: unknown[] }> }).years[ANIO]?.instituciones).toHaveLength(2);

    await datos.eliminarInstitucionRiesgo(ANIO, a.valor.id, a.valor.version);
    await datos.eliminarInstitucionRiesgo(ANIO, b2.valor.id, b2.valor.version);
    expect(await datos.listarInstitucionesRiesgo(ANIO)).toEqual([]);
    expect((await datos.listarRiesgosFrecuentes()).length).toBe(16);
  }, 60_000);

  it('métricas: crear, ocultar, reordenar, conflicto, actualizar y eliminar', async () => {
    const datos = await entrar('por', correoPortal);
    const inicial = await datos.leerMetricasPortal();
    expect(inicial.portal.metricas).toHaveLength(4);
    const entrada: EntradaMetrica = { valor: '42', sufijo: '%', titulo: 'Métrica de prueba', descripcion: 'Prueba', icono: 'fas fa-eye', activo: true };

    const r1 = await datos.crearMetricaPortal(entrada, inicial.version);
    const nueva = r1.valor.portal.metricas.at(-1);
    expect(nueva).toMatchObject({ id: 5, clave: 'custom_5', valor: 42, orden: 5 });
    expect(await codigoDe(datos.crearMetricaPortal(entrada, inicial.version))).toBe('conflicto');

    const r2 = await datos.cambiarVisibilidadMetricaPortal(5, false, r1.valor.version);
    expect(r2.valor.portal.metricas.find((m) => m.id === 5)?.activo).toBe(false);
    const r3 = await datos.reordenarMetricasPortal([5, 1, 2, 3, 4], r2.valor.version);
    expect(r3.valor.portal.metricas.map((m) => m.id)).toEqual([5, 1, 2, 3, 4]);
    const r4 = await datos.actualizarMetricaPortal(1, { ...entrada, titulo: 'Probidad', valor: 70, activo: true }, r3.valor.version);
    expect(r4.valor.portal.oficinasProbidad).toBe(70);

    const p = await paquete('portal');
    expect(p.valor).toEqual(payloadPortal(await coleccion('pia_portal_metricas')));
    expect(p.texto).not.toMatch(/updated_?[bB]y|pruebas\.invalid/);

    const r5 = await datos.eliminarMetricaPortal(5, r4.valor.version);
    expect(r5.valor.portal.metricas.map((m) => m.id)).toEqual([1, 2, 3, 4]);
    const logs = await adb.collection('pia_audit_logs').where('user_oid', '==', uids[2]).get();
    const detalles = logs.docs.map((d) => `${d.get('module') as string}|${d.get('details') as string}`);
    // Pantalla «Métricas de portada» (module `metricas`), nombre de la métrica en el detalle y quién lo hizo.
    expect(detalles.some((d) => d.startsWith('metricas|Métrica #5 «Métrica de prueba» (42%) creada en la portada. Por '))).toBe(true);
    expect(detalles.some((d) => d.startsWith('metricas|Métrica #5 «Métrica de prueba» eliminada de la portada. Por '))).toBe(true);
    expect(logs.docs.find((d) => String(d.get('details')).includes('eliminada'))?.get('target')).toBe('Métrica de prueba');
  }, 60_000);
});
