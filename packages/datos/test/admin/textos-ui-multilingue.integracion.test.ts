// Integración de Textos del sitio, KPIs/imágenes de fondo y Guía multilingüe,
// de punta a punta contra el servidor y PostgreSQL (ver apoyo-integracion.ts). Solo corre con PIA_PRUEBAS_BD=1.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { estadoImagen, idiomasSitio } from '../../src/admin';
import { resolverTexto } from '../../src/textos-editables';
import { ACTIVO, codigoDe, prepararIntegracion, type AccesoDirecto, type CuentaPrueba, type Integracion } from './apoyo-integracion';

const sufijo = 'tum1';

let i: Integracion | undefined;
let adb: AccesoDirecto;

async function paqueteCrudo(clave: string): Promise<string> {
  const s = await adb.doc(`published_data/${clave}`).get();
  return s.texto('payload') || 'null';
}

async function paquete<T>(clave: string): Promise<T> {
  return JSON.parse(await paqueteCrudo(clave)) as T;
}

async function bitacoraDe({ correo: email }: CuentaPrueba): Promise<{ action: string; module: string; details: string }[]> {
  const s = await adb.collection('pia_audit_logs').where('user_email', '==', email).get();
  return s.docs.map((d) => ({ action: String(d.get('action')), module: String(d.get('module')), details: String(d.get('details')) }));
}

describe.runIf(ACTIVO)('Textos, KPIs/fondos y guía multilingüe contra el servidor', () => {
  const cuentas: Record<string, CuentaPrueba> = {};
  const entrar = async (c: CuentaPrueba) => (await i!.entrar(c)).datos;

  beforeAll(async () => {
    i = await prepararIntegracion();
    ({ adb } = i);
    for (const m of ['portal', 'directorio', 'riesgo', 'vehiculos']) cuentas[m] = await i.cuenta(m, 'data_operator', [m]);
    cuentas.guia = await i.cuenta('guia', 'data_operator', ['multilingual-guide']);
  }, 30_000);

  afterAll(async () => { await i?.cerrar(); });

  it('textos: lectura con permisos por módulo', async () => {
    const a = await entrar(cuentas.directorio!);
    const e = await a.leerTextos('directorio');
    expect(e.textos.some((t) => t.clave === 'hero.lema')).toBe(true);
    expect(await codigoDe(a.leerTextos('portal'))).toBe('permiso');
  }, 60_000);

  it('de punta a punta: dato en español y su traducción por diccionario en otro idioma', async () => {
    const portal = await entrar(cuentas.portal!);
    const e = await portal.leerTextos('portal');
    const t = e.textos.find((x) => x.clave === 'hero.eyebrow')!;
    // Un dato en español distinto del catálogo (p. ej. el título de una métrica cambiado en el panel):
    // fuera del español se muestra con la traducción del diccionario.
    const es = `Transparencia de prueba ${sufijo}`;
    const quc = `Q'alajinik ${sufijo}`;
    const m = await portal.leerMultilingue();
    expect(m.diccionario.kiche?.terminos[es]).toBeUndefined();
    await portal.guardarDiccionario('kiche', [{ termino: es, traduccion: quc, base: null }]);

    const multi = await paquete<{ i18n: Record<string, Record<string, string>> }>('multilingual');
    expect(multi.i18n.kiche?.[es]).toBe(quc);
    expect(await paqueteCrudo('multilingual')).not.toContain(cuentas.portal!.correo);
    // Lo que mostraría el sitio público con ese paquete (misma función que usa apps/publico).
    const fuentes = { es: t.porDefecto, traducido: t.porDefecto, editadoEs: es };
    expect(resolverTexto({ ...fuentes, idioma: 'es' })).toBe(es);
    expect(resolverTexto({ ...fuentes, idioma: 'quc', diccionario: multi.i18n.kiche })).toBe(quc);
    expect(resolverTexto({ ...fuentes, idioma: 'mam', diccionario: multi.i18n.mam })).toBe(es);
    expect(idiomasSitio().find((i) => i.codigo === 'quc')?.claveHeredada).toBe('kiche');
  }, 60_000);

  it('diccionario: concurrencia por término, límite de 80 por idioma, permisos y restaurar', async () => {
    const a = await entrar(cuentas.guia!);
    const b = await entrar(cuentas.guia!);
    const dir = await entrar(cuentas.directorio!);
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
    // Las entradas de la cuenta son de la guía multilingüe (y sus ingresos al panel, módulo 'sesion').
    expect((await bitacoraDe(cuentas.guia!)).filter((l) => l.module !== 'sesion').every((l) => l.module === 'guia-multilingue')).toBe(true);
  }, 60_000);

  it('KPIs e imágenes: imagen no publicada, https, conflicto, permisos y restaurar', async () => {
    const r = await entrar(cuentas.riesgo!);
    const v = await entrar(cuentas.vehiculos!);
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

    const p = await entrar(cuentas.portal!);
    const ep = await p.leerUiModulo('portal');
    expect(ep.kpis).toEqual([]);
    const s = await p.guardarImagenSeccion('portal', 'porqueExiste', '/img/riesgo.png', ep.version);
    expect(s.valor.imagenesSeccion.porqueExiste).toBe('/img/riesgo.png');
    const ui2 = await paquete<{ sectionImages: { portal: Record<string, string> } }>('ui_config');
    expect(ui2.sectionImages.portal.porqueExiste).toBe('/img/riesgo.png');
    expect(await paqueteCrudo('ui_config')).not.toContain(cuentas.portal!.correo);
    expect((await bitacoraDe(cuentas.riesgo!)).map((l) => l.action)).toEqual(expect.arrayContaining(['ACTUALIZACIÓN', 'RESTAURACIÓN']));
  }, 60_000);
});
