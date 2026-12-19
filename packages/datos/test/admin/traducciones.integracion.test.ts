// Integración de «Textos e idiomas» contra los emuladores (reglas reales de firestore.rules).
// Solo corre con PIA_PRUEBAS_EMULADOR=1. Respalda pia_textos_i18n y published_data y los deja como
// estaban; borra sus cuentas desechables y su bitácora (respaldo-emulador.ts).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from 'firebase-admin/app';
import type { Firestore as AdminFirestore } from 'firebase-admin/firestore';
import type { Auth as AdminAuth } from 'firebase-admin/auth';
import { ErrorDatos, analizarImportacion, hojasExportacion, escribirExcelTextos, leerExcelTextos, prepararValor, type CambioTraduccion, type FilaTexto } from '../../src/admin';
import { createFirebaseAdminData, createFirebaseSesion, type ConfigAdminFirebase } from '../../src/admin/firebase';
import { createFirebasePortalData } from '../../src/firebase';
import { borrarCuentas, crearRespaldo, type RespaldoEmulador } from './respaldo-emulador';

const ACTIVO = process.env.PIA_PRUEBAS_EMULADOR === '1';
const CLAVE = 'Clave-Prueba-2026';
const sufijo = `tri${Date.now().toString(36)}`;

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
    operator_index: 980 + uids.length, updated_at_iso: '', updatedAt: new Date()
  });
  return email;
}

async function entrar(nombre: string, email: string) {
  const c = cfg(nombre);
  const sesion = createFirebaseSesion(c);
  await sesion.iniciar(email, CLAVE);
  return createFirebaseAdminData(c, sesion);
}

async function paquete(clave: string): Promise<{ textos: Record<string, Record<string, string>>; resumen?: Record<string, number> } | null> {
  const s = await adb.doc(`published_data/${clave}`).get();
  return s.exists ? (JSON.parse(String(s.get('payload'))) as { textos: Record<string, Record<string, string>>; resumen?: Record<string, number> }) : null;
}

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try { await p; } catch (e) { return e instanceof ErrorDatos ? e.codigo : `otro: ${String(e)}`; }
  return 'sin error';
}

const fila = (l: FilaTexto[], espacio: string, clave: string) => l.find((f) => f.espacio === espacio && f.clave === clave)!;

function cambio(f: FilaTexto, idioma: CambioTraduccion['idioma'], escrito: string | null, estado: CambioTraduccion['estado'] = 'revisado'): CambioTraduccion {
  const r: { valor?: string | null; error?: string } = escrito === null ? { valor: null } : prepararValor(f, escrito);
  if (r.error) throw new Error(r.error);
  return { idioma, espacio: f.espacio, clave: f.clave, valor: r.valor ?? null, estado, esReferencia: f.esVigente, version: f.version };
}

describe.runIf(ACTIVO)('Textos e idiomas contra los emuladores', () => {
  const correos: Record<string, string> = {};

  beforeAll(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    const { initializeApp } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    const { getAuth } = await import('firebase-admin/auth');
    adminApp = initializeApp({ projectId: 'demo-pia' }, `traducciones-${sufijo}`);
    adb = getFirestore(adminApp);
    aauth = getAuth(adminApp);
    respaldo = crearRespaldo(adb);
    await respaldo.colecciones(['pia_textos_i18n', 'published_data']);
    correos.guia = await cuenta('guia', 'data_operator', ['multilingual-guide']);
    correos.directorio = await cuenta('directorio', 'data_operator', ['directorio']);
  }, 30_000);

  afterAll(async () => {
    if (!adb) return;
    await respaldo?.restaurar();
    await borrarCuentas(adb, aauth, uids);
    const { deleteApp } = await import('firebase-admin/app');
    await deleteApp(adminApp);
  }, 60_000);

  it('guardar con saltillos, publicar en la misma transacción, conflicto, restaurar; el sitio lo lee', async () => {
    const a = await entrar('guia-a', correos.guia!);
    const b = await entrar('guia-b', correos.guia!);
    const v = await a.leerTextosIdioma('quc');
    expect(v.editables.length).toBe(9);
    const f = fila(v.filas, 'comun', 'menu.abrir');
    const vb = await b.leerTextosIdioma('quc');

    const r = await a.guardarTexto(cambio(f, 'quc', `Je' Ja' ${sufijo}`));
    expect(r.bitacoraFallida).toBe(false);
    const guardada = fila(r.vista.filas, 'comun', 'menu.abrir');
    expect(guardada.estado).toBe('revisado');
    expect(guardada.propio).toBe(`Je'' Ja'' ${sufijo}`);
    const p = await paquete('i18n_quc');
    expect(p?.textos.comun?.['menu.abrir']).toBe(`Je'' Ja'' ${sufijo}`);
    expect(p?.resumen?.total).toBe(r.vista.totales.total);
    expect(p?.resumen?.borradores).toBe(r.vista.totales.borrador);

    // El sitio público lo lee con su validación (mismo paquete, lectura anónima).
    const portal = createFirebasePortalData({
      firebaseConfig: cfg('publico').firebaseConfig, emulator: { host: '127.0.0.1', firestorePort: 8085 }, appName: `publico-${sufijo}`
    }, { storage: null });
    const leido = await portal.getBundle('i18n_quc');
    expect(leido?.textos.comun?.['menu.abrir']).toBe(`Je'' Ja'' ${sufijo}`);

    // b tenía la versión anterior: conflicto, nada escrito.
    expect(await codigoDe(b.guardarTexto(cambio(fila(vb.filas, 'comun', 'menu.abrir'), 'quc', 'Otro')))).toBe('conflicto');
    expect((await paquete('i18n_quc'))?.textos.comun?.['menu.abrir']).toBe(`Je'' Ja'' ${sufijo}`);

    // ICU roto: rechazado antes de escribir.
    const icu = fila(v.filas, 'comun', 'acciones.pagina');
    expect(await codigoDe(a.guardarTexto({ ...cambio(icu, 'quc', "Uxaq Je''{numero}"), valor: "Uxaq Je'{numero}" }))).toBe('validacion');

    // Restaurar: documento borrado y fuera del paquete.
    const r2 = await a.guardarTexto(cambio(guardada, 'quc', null));
    expect(fila(r2.vista.filas, 'comun', 'menu.abrir').sobrescritura).toBeUndefined();
    expect((await paquete('i18n_quc'))?.textos.comun?.['menu.abrir']).toBeUndefined();
    expect((await adb.doc('pia_textos_i18n/quc.comun.menu.abrir').get()).exists).toBe(false);
  }, 60_000);

  it('permisos: la página solo su español; el traductor no toca el español', async () => {
    const dir = await entrar('dir', correos.directorio!);
    const guia = await entrar('guia-c', correos.guia!);
    const es = await dir.leerTextosIdioma('es');
    expect(es.editables).toEqual(['directorio']);
    const fDir = es.filas.find((f) => f.espacio === 'directorio')!;
    const r = await dir.guardarTexto(cambio(fDir, 'es', `Texto directorio ${sufijo}`));
    expect(fila(r.vista.filas, fDir.espacio, fDir.clave).esVigente).toBe(`Texto directorio ${sufijo}`);
    expect((await paquete('i18n_es_directorio'))?.textos.directorio?.[fDir.clave]).toBe(`Texto directorio ${sufijo}`);
    // Las traducciones de ese texto pasan a «desactualizado» (las del catálogo y las revisadas).
    const quc = await guia.leerTextosIdioma('quc');
    const t = fila(quc.filas, fDir.espacio, fDir.clave);
    if (t.catalogo !== undefined && t.catalogo !== t.esCatalogo) expect(t.estado).toBe('desactualizado');

    expect(await codigoDe(dir.guardarTexto(cambio(fila(es.filas, 'comun', 'menu.abrir'), 'es', 'x')))).toBe('permiso');
    expect(await codigoDe(dir.guardarTexto(cambio(fila(quc.filas, 'directorio', fDir.clave), 'quc', 'x')))).toBe('permiso');
    expect(await codigoDe(guia.guardarTexto(cambio(fila(es.filas, 'comun', 'menu.abrir'), 'es', 'x')))).toBe('permiso');
  }, 60_000);

  it('importación por lotes desde Excel: conflictos excluidos, paquete reconstruido, una sola bitácora', async () => {
    const a = await entrar('guia-d', correos.guia!);
    const [es, kek] = await Promise.all([a.leerTextosIdioma('es'), a.leerTextosIdioma('kek')]);
    const hojas = hojasExportacion({ es: es.filas, kek: kek.filas });
    const editar = (clave: string, valor: string) => {
      const h = hojas.find((x) => x.data[1]?.[0]?.value === 'comun')!;
      const col = h.data[0]!.findIndex((c) => c.value === "Q'eqchi' (kek)");
      h.data.find((x) => x[1]?.value === clave)![col]!.value = valor;
    };
    editar('menu.abrir', `Tz'apb'il ${sufijo}`);
    editar('menu.cerrar', `Xtz'apb'al ${sufijo}`);
    editar('acciones.pagina', "Perel {numero}");
    const leidas = await leerExcelTextos(new Uint8Array(await (await escribirExcelTextos(hojas)).arrayBuffer()));
    const vista = analizarImportacion(leidas, { filas: { es: es.filas, kek: kek.filas }, puedeEditar: () => true });
    expect(vista.rechazados).toEqual([]);
    expect(vista.cambios.map((c) => c.clave)).toEqual(['menu.abrir', 'menu.cerrar', 'acciones.pagina']);

    // Otro operador cambia uno de los tres entre la vista previa y la aplicación.
    const b = await entrar('guia-e', correos.guia!);
    await b.guardarTexto(cambio(fila(kek.filas, 'comun', 'menu.cerrar'), 'kek', 'Ganó otro'));

    let progreso = 0;
    const r = await a.aplicarCambiosTextos(vista.cambios, 'Importación de Excel', (h) => { progreso = h; });
    expect(r).toMatchObject({ aplicados: 2, conflictos: ['kek.comun.menu.cerrar'], fallidos: [], paquetesPendientes: [], bitacoraFallida: false });
    expect(progreso).toBe(3);
    const p = await paquete('i18n_kek');
    expect(p?.textos.comun).toMatchObject({ 'menu.abrir': `Tz''apb''il ${sufijo}`, 'menu.cerrar': 'Ganó otro', 'acciones.pagina': 'Perel {numero}' });
    const logs = await adb.collection('pia_audit_logs').where('user_email', '==', correos.guia).where('action', '==', 'IMPORTACIÓN').get();
    expect(logs.size).toBe(1);
    expect(String(logs.docs[0]!.get('details'))).toMatch(/2 textos aplicados.*1 con conflicto/);

    // Reaplicar (reanudar) no duplica nada: los aplicados ya tienen otra versión -> conflicto, sin escribir.
    const r2 = await a.aplicarCambiosTextos(vista.cambios.slice(0, 1), 'Reintento');
    expect(r2.aplicados).toBe(0);
    expect(await a.republicarTextos('kek')).toEqual([]);
  }, 90_000);
});
