// Integración de Textos del sitio, KPIs/imágenes de fondo y Guía multilingüe contra los emuladores de
// Firebase (reglas reales de firestore.rules). Solo corre con PIA_PRUEBAS_EMULADOR=1:
//   PIA_PRUEBAS_EMULADOR=1 npx vitest run test/admin/textos-ui-multilingue.integracion.test.ts
// Respalda en beforeAll las colecciones que toca y todos los paquetes públicos, y en afterAll (aunque
// falle una prueba) los deja exactamente como estaban (incluido updatedAt); además borra sus cuentas
// desechables y las entradas de bitácora que generaron. Ver respaldo-emulador.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from 'firebase-admin/app';
import type { Firestore as AdminFirestore } from 'firebase-admin/firestore';
import type { Auth as AdminAuth } from 'firebase-admin/auth';
import { ErrorDatos, estadoImagen, idiomasSitio } from '../../src/admin';
import { createFirebaseAdminData, createFirebaseSesion, type ConfigAdminFirebase } from '../../src/admin/firebase';
import { resolverTexto } from '../../src/textos-editables';
import { borrarCuentas, crearRespaldo, type RespaldoEmulador } from './respaldo-emulador';

const ACTIVO = process.env.PIA_PRUEBAS_EMULADOR === '1';
const CLAVE = 'Clave-Prueba-2026';
const sufijo = `tum${Date.now().toString(36)}`;
const COLECCIONES = ['pia_site_texts', 'pia_modules_ui_kpis', 'pia_modules_ui_backgrounds', 'pia_modules_ui_section_images', 'pia_multilingual_guide'];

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

async function entrar(nombre: string, email: string) {
  const c = cfg(nombre);
  const sesion = createFirebaseSesion(c);
  await sesion.iniciar(email, CLAVE);
  return createFirebaseAdminData(c, sesion);
}

async function paqueteCrudo(clave: string): Promise<string> {
  const s = await adb.doc(`published_data/${clave}`).get();
  return String(s.get('payload') ?? 'null');
}

async function paquete<T>(clave: string): Promise<T> {
  return JSON.parse(await paqueteCrudo(clave)) as T;
}

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return e instanceof ErrorDatos ? e.codigo : `otro: ${String(e)}`;
  }
  return 'sin error';
}

async function bitacoraDe(email: string): Promise<{ action: string; module: string; details: string }[]> {
  const s = await adb.collection('pia_audit_logs').where('user_email', '==', email).get();
  return s.docs.map((d) => ({ action: String(d.get('action')), module: String(d.get('module')), details: String(d.get('details')) }));
}

describe.runIf(ACTIVO)('Textos, KPIs/fondos y guía multilingüe contra los emuladores', () => {
  const correos: Record<string, string> = {};

  beforeAll(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    const { initializeApp } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    const { getAuth } = await import('firebase-admin/auth');
    adminApp = initializeApp({ projectId: 'demo-pia' }, `textos-ui-${sufijo}`);
    adb = getFirestore(adminApp);
    aauth = getAuth(adminApp);
    respaldo = crearRespaldo(adb);
    await respaldo.colecciones([...COLECCIONES, 'pia_ui_media_assets', 'published_data']);
    correos.portal = await cuenta('portal', 'data_operator', ['portal']);
    correos.directorio = await cuenta('directorio', 'data_operator', ['directorio']);
    correos.riesgo = await cuenta('riesgo', 'data_operator', ['riesgo']);
    correos.vehiculos = await cuenta('vehiculos', 'data_operator', ['vehiculos']);
    correos.guia = await cuenta('guia', 'data_operator', ['multilingual-guide']);
  }, 30_000);

  afterAll(async () => {
    if (!adb) return;
    await respaldo?.restaurar();
    await borrarCuentas(adb, aauth, uids);
    const { deleteApp } = await import('firebase-admin/app');
    await deleteApp(adminApp);
  }, 60_000);

  it('textos: editar, conflicto por clave, rechazo de HTML, permisos y restaurar; paquete sin editor', async () => {
    const a = await entrar('dir-a', correos.directorio!);
    const b = await entrar('dir-b', correos.directorio!);
    const resumen = await a.resumenTextos();
    expect(resumen.map((r) => r.modulo)).toEqual(['directorio']);
    const e = await a.leerTextos('directorio');
    const lema = e.textos.find((t) => t.clave === 'hero.lema')!;
    const eyebrow = e.textos.find((t) => t.clave === 'hero.eyebrow')!;
    const nuevo = `Lema de prueba ${sufijo}`;

    // b lee antes de que a guarde: su versión de hero.lema queda vieja, la de hero.eyebrow no.
    const eb = await b.leerTextos('directorio');
    const r = await a.guardarTextos('directorio', [{ clave: 'hero.lema', valor: `  ${nuevo}\n`, version: lema.version }]);
    expect(r.publicacionPendiente).toEqual([]);
    expect(r.bitacoraFallida).toBe(false);
    expect(r.valor.textos.find((t) => t.clave === 'hero.lema')).toMatchObject({ actual: nuevo, modificado: true });
    expect(await paquete<Record<string, string>>('texts_directorio')).toMatchObject({ 'hero.lema': nuevo });
    expect(await paqueteCrudo('texts_directorio')).not.toContain(correos.directorio);

    const vieja = eb.textos.find((t) => t.clave === 'hero.lema')!;
    let conflicto: unknown;
    try { await b.guardarTextos('directorio', [{ clave: 'hero.lema', valor: 'Otro', version: vieja.version }]); } catch (err) { conflicto = err; }
    expect(conflicto).toBeInstanceOf(ErrorDatos);
    expect((conflicto as ErrorDatos).codigo).toBe('conflicto');
    expect(Object.keys((conflicto as ErrorDatos).campos)).toEqual(['hero.lema']);
    // Otra clave con la versión de b sí se guarda (el cambio de a no estorba).
    const r2 = await b.guardarTextos('directorio', [{ clave: 'hero.eyebrow', valor: `Ceja ${sufijo}`, version: eyebrow.version }]);
    expect(r2.valor.textos.filter((t) => t.modificado).map((t) => t.clave).sort()).toEqual(['hero.eyebrow', 'hero.lema']);

    expect(await codigoDe(a.guardarTextos('directorio', [{ clave: 'hero.lema', valor: '<b>x</b>', version: '' }]))).toBe('validacion');
    expect(await codigoDe(a.guardarTextos('portal', [{ clave: 'hero.eyebrow', valor: 'x', version: '' }]))).toBe('permiso');
    expect(await codigoDe(a.leerTextos('portal'))).toBe('permiso');

    // Guardar el texto por defecto quita la edición (como el panel heredado).
    const e3 = await a.leerTextos('directorio');
    const ey = e3.textos.find((t) => t.clave === 'hero.eyebrow')!;
    await a.guardarTextos('directorio', [{ clave: 'hero.eyebrow', valor: ey.porDefecto, version: ey.version }]);
    const sinEyebrow = await paquete<Record<string, string>>('texts_directorio');
    expect(sinEyebrow).not.toHaveProperty('hero.eyebrow');

    const e4 = await a.leerTextos('directorio');
    const versiones = Object.fromEntries(e4.textos.filter((t) => t.modificado).map((t) => [t.clave, t.version]));
    const rest = await a.restaurarTextos('directorio', { tipo: 'todo' }, versiones);
    expect(rest.valor.textos.some((t) => t.modificado)).toBe(false);
    expect(await paquete('texts_directorio')).toEqual({});

    const log = await bitacoraDe(correos.directorio!);
    expect(log.some((l) => l.action === 'ACTUALIZACIÓN' && l.module === 'directorio' && l.details.includes('hero.lema'))).toBe(true);
    expect(log.some((l) => l.action === 'RESTAURACIÓN' && l.module === 'directorio')).toBe(true);
  }, 60_000);

  it('de punta a punta: texto en español y su traducción por diccionario en otro idioma', async () => {
    const portal = await entrar('portal', correos.portal!);
    const e = await portal.leerTextos('portal');
    const t = e.textos.find((x) => x.clave === 'hero.eyebrow')!;
    // (No depende de si el catálogo k'iche' la traduce: los catálogos mayas son borradores que cambian;
    // abajo se pasa el español como «traducido» para probar solo el diccionario.)
    const es = `Transparencia de prueba ${sufijo}`;
    const quc = `Q'alajinik ${sufijo}`;
    await portal.guardarTextos('portal', [{ clave: 'hero.eyebrow', valor: es, version: t.version }]);
    const m = await portal.leerMultilingue();
    expect(m.diccionario.kiche?.terminos[es]).toBeUndefined();
    await portal.guardarDiccionario('kiche', [{ termino: es, traduccion: quc, base: null }]);

    const textos = await paquete<Record<string, string>>('texts_portal');
    const multi = await paquete<{ i18n: Record<string, Record<string, string>> }>('multilingual');
    expect(textos['hero.eyebrow']).toBe(es);
    expect(multi.i18n.kiche?.[es]).toBe(quc);
    expect(await paqueteCrudo('multilingual')).not.toContain(correos.portal);
    // Lo que mostraría el sitio público con esos paquetes (misma función que usa apps/publico).
    const fuentes = { es: t.porDefecto, traducido: t.porDefecto, editadoEs: textos['hero.eyebrow'] };
    expect(resolverTexto({ ...fuentes, idioma: 'es' })).toBe(es);
    expect(resolverTexto({ ...fuentes, idioma: 'quc', diccionario: multi.i18n.kiche })).toBe(quc);
    expect(resolverTexto({ ...fuentes, idioma: 'mam', diccionario: multi.i18n.mam })).toBe(es);
    expect(idiomasSitio().find((i) => i.codigo === 'quc')?.claveHeredada).toBe('kiche');
  }, 60_000);

  it('diccionario: concurrencia por término, límite de 80 por idioma, permisos y restaurar', async () => {
    const a = await entrar('guia-a', correos.guia!);
    const b = await entrar('guia-b', correos.guia!);
    const dir = await entrar('dir-guia', correos.directorio!);
    expect(await codigoDe(dir.leerMultilingue())).toBe('permiso');

    const m = await a.leerMultilingue();
    const n = Object.keys(m.diccionario.en!.terminos).length;
    await a.guardarDiccionario('en', [{ termino: `Término A ${sufijo}`, traduccion: 'Term A', base: null }]);
    await b.guardarDiccionario('en', [{ termino: `Término B ${sufijo}`, traduccion: 'Term B', base: null }]);
    const despues = (await a.leerMultilingue()).diccionario.en!.terminos;
    expect(Object.keys(despues)).toHaveLength(n + 2);
    expect(await codigoDe(b.guardarDiccionario('en', [{ termino: `Término A ${sufijo}`, traduccion: 'Otro', base: null }]))).toBe('conflicto');

    const muchos = Array.from({ length: 81 - (n + 2) }, (_x, i) => ({ termino: `Extra ${i} ${sufijo}`, traduccion: `X${i}`, base: null }));
    expect(await codigoDe(a.guardarDiccionario('en', muchos))).toBe('validacion');

    const guia = (await a.leerMultilingue()).portal.en!;
    const titulo = `Guide ${sufijo}`;
    const g = await a.guardarGuiaPortal('en', { ...guia.guia, modules: { ...guia.guia.modules, full: { ...guia.guia.modules.full!, title: titulo } } }, guia.version);
    expect(g.valor.portal.en?.guia.modules.full?.title).toBe(titulo);
    expect(await codigoDe(a.guardarGuiaPortal('en', guia.guia, guia.version))).toBe('conflicto');
    const multi = await paquete<{ portal: Record<string, { modules: Record<string, { title: string }> }> }>('multilingual');
    expect(multi.portal.en?.modules.full?.title).toBe(titulo);

    const e2 = await a.leerMultilingue();
    await a.restaurarMultilingue('i18n', 'en', { en: e2.diccionario.en!.version });
    await a.restaurarMultilingue('portal', 'en', { en: e2.portal.en!.version });
    const e3 = await a.leerMultilingue();
    expect(Object.keys(e3.diccionario.en!.terminos)).toHaveLength(n);
    expect(e3.portal.en?.guia.modules.full?.title).not.toBe(titulo);
    expect((await bitacoraDe(correos.guia!)).every((l) => l.module === 'multilingual-guide')).toBe(true);
  }, 60_000);

  it('KPIs e imágenes: imagen no publicada, https, conflicto, permisos y restaurar', async () => {
    const r = await entrar('riesgo', correos.riesgo!);
    const v = await entrar('vehiculos', correos.vehiculos!);
    const e = await r.leerUiModulo('riesgo');
    expect(e.fondos.map((f) => estadoImagen(f.url))).toContain('no-publicada');
    expect(await codigoDe(v.leerUiModulo('riesgo'))).toBe('permiso');

    // Conservar la imagen dañada sin cambio está permitido; agregar una no publicada, no.
    const url = `https://cnc.gob.gt/fondo-${sufijo}.jpg`;
    const conHttps = [...e.fondos, { id: 900, url, titulo: 'Fondo externo', activo: true, orden: 99 }];
    const g = await r.guardarFondos('riesgo', conHttps, e.version);
    expect(g.valor.fondos.map((f) => f.url)).toContain(url);
    const ui = await paquete<{ backgrounds: Record<string, { url: string }[]> }>('ui_config');
    expect(ui.backgrounds.riesgo?.map((f) => f.url)).toContain(url);
    expect(await codigoDe(r.guardarFondos('riesgo', conHttps, e.version))).toBe('conflicto');
    const malo = [...g.valor.fondos, { id: 901, url: '/img/gestion-de-riesgo.png', titulo: 'x', activo: true, orden: 100 }];
    expect(await codigoDe(r.guardarFondos('riesgo', malo, g.valor.version))).toBe('validacion');

    const k = g.valor.kpis;
    const kg = await r.guardarKpis('riesgo', k.map((x, i) => (i === 0 ? { ...x, modoValor: 'manual' as const, autoKey: '', valor: '42', titulo: `KPI ${sufijo}` } : x)), g.valor.version);
    expect(kg.valor.kpis[0]).toMatchObject({ valor: '42', titulo: `KPI ${sufijo}` });
    expect(await codigoDe(r.guardarKpis('portal', k, kg.valor.version))).toBe('permiso');

    const rest = await r.restaurarUi('riesgo', 'fondos', kg.valor.version);
    expect(rest.valor.fondos.map((f) => f.url)).not.toContain(url);
    const rest2 = await r.restaurarUi('riesgo', 'kpis', rest.valor.version);
    expect(rest2.valor.kpis[0]?.titulo).not.toBe(`KPI ${sufijo}`);

    const p = await entrar('portal-ui', correos.portal!);
    const ep = await p.leerUiModulo('portal');
    expect(ep.kpis).toEqual([]);
    const s = await p.guardarImagenSeccion('portal', 'porqueExiste', '/img/riesgo.png', ep.version);
    expect(s.valor.imagenesSeccion.porqueExiste).toBe('/img/riesgo.png');
    const ui2 = await paquete<{ sectionImages: { portal: Record<string, string> } }>('ui_config');
    expect(ui2.sectionImages.portal.porqueExiste).toBe('/img/riesgo.png');
    expect(await paqueteCrudo('ui_config')).not.toContain(correos.portal);
    expect((await bitacoraDe(correos.riesgo!)).map((l) => l.action)).toEqual(expect.arrayContaining(['ACTUALIZACIÓN', 'RESTAURACIÓN']));
  }, 60_000);
});
