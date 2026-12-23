// Integración de «Textos e idiomas»,
// de punta a punta contra el servidor y PostgreSQL (ver apoyo-integracion.ts). Solo corre con PIA_PRUEBAS_BD=1.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { analizarImportacion, hojasExportacion, escribirExcelTextos, leerExcelTextos, prepararValor, type CambioTraduccion, type FilaTexto } from '../../src/admin';
import { createPortalData } from '../../src';
import { ACTIVO, codigoDe, prepararIntegracion, type AccesoDirecto, type CuentaPrueba, type Integracion } from './apoyo-integracion';

const sufijo = 'tri1';

let i: Integracion | undefined;
let adb: AccesoDirecto;

async function paquete(clave: string): Promise<{ textos: Record<string, Record<string, string>>; resumen?: Record<string, number> } | null> {
  const s = await adb.doc(`published_data/${clave}`).get();
  return s.exists ? (JSON.parse(String(s.get('payload'))) as { textos: Record<string, Record<string, string>>; resumen?: Record<string, number> }) : null;
}

const fila = (l: FilaTexto[], espacio: string, clave: string) => l.find((f) => f.espacio === espacio && f.clave === clave)!;

function cambio(f: FilaTexto, idioma: CambioTraduccion['idioma'], escrito: string | null, estado: CambioTraduccion['estado'] = 'revisado'): CambioTraduccion {
  const r: { valor?: string | null | undefined; error?: string | undefined } = escrito === null ? { valor: null } : prepararValor(f, escrito);
  if (r.error) throw new Error(r.error);
  return { idioma, espacio: f.espacio, clave: f.clave, valor: r.valor ?? null, estado, esReferencia: f.esVigente, version: f.version };
}

describe.runIf(ACTIVO)('Textos e idiomas contra el servidor', () => {
  const cuentas: Record<string, CuentaPrueba> = {};
  const entrar = async (c: CuentaPrueba) => (await i!.entrar(c)).datos;

  beforeAll(async () => {
    i = await prepararIntegracion();
    ({ adb } = i);
    cuentas.guia = await i.cuenta('guia', 'data_operator', ['multilingual-guide']);
    cuentas.directorio = await i.cuenta('directorio', 'data_operator', ['directorio']);
  }, 30_000);

  afterAll(async () => { await i?.cerrar(); });

  it('guardar con saltillos, publicar en la misma transacción, conflicto, restaurar; el sitio lo lee', async () => {
    const a = await entrar(cuentas.guia!);
    const b = await entrar(cuentas.guia!);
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
    const portal = createPortalData(i!.publico, { storage: null });
    const leido = await portal.getBundle('i18n_quc');
    expect(leido?.textos.comun?.['menu.abrir']).toBe(`Je'' Ja'' ${sufijo}`);

    // b tenía la versión anterior: conflicto, nada escrito.
    expect(await codigoDe(b.guardarTexto(cambio(fila(vb.filas, 'comun', 'menu.abrir'), 'quc', 'Otro')))).toBe('conflicto');
    expect((await paquete('i18n_quc'))?.textos.comun?.['menu.abrir']).toBe(`Je'' Ja'' ${sufijo}`);

    // ICU roto: rechazado antes de escribir.
    const icu = fila(v.filas, 'comun', 'cinta.irA');
    expect(await codigoDe(a.guardarTexto({ ...cambio(icu, 'quc', "Uxaq Je''{numero}"), valor: "Uxaq Je'{numero}" }))).toBe('validacion');

    // Restaurar: documento borrado y fuera del paquete.
    const r2 = await a.guardarTexto(cambio(guardada, 'quc', null));
    expect(fila(r2.vista.filas, 'comun', 'menu.abrir').sobrescritura).toBeUndefined();
    expect((await paquete('i18n_quc'))?.textos.comun?.['menu.abrir']).toBeUndefined();
    expect((await adb.doc('pia_textos_i18n/quc.comun.menu.abrir').get()).exists).toBe(false);
  }, 60_000);

  it('permisos: la página solo su español; el traductor no toca el español', async () => {
    const dir = await entrar(cuentas.directorio!);
    const guia = await entrar(cuentas.guia!);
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
    const a = await entrar(cuentas.guia!);
    const [es, kek] = await Promise.all([a.leerTextosIdioma('es'), a.leerTextosIdioma('kek')]);
    const hojas = hojasExportacion({ es: es.filas, kek: kek.filas });
    const editar = (clave: string, valor: string) => {
      const h = hojas.find((x) => x.data[1]?.[0]?.value === 'comun')!;
      const col = h.data[0]!.findIndex((c) => c.value === "Q'eqchi' (kek)");
      h.data.find((x) => x[1]?.value === clave)![col]!.value = valor;
    };
    editar('menu.abrir', `Tz'apb'il ${sufijo}`);
    editar('menu.cerrar', `Xtz'apb'al ${sufijo}`);
    editar('cinta.irA', "Perel {numero}");
    const leidas = await leerExcelTextos(new Uint8Array(await (await escribirExcelTextos(hojas)).arrayBuffer()));
    const vista = analizarImportacion(leidas, { filas: { es: es.filas, kek: kek.filas }, puedeEditar: () => true });
    expect(vista.rechazados).toEqual([]);
    expect(vista.cambios.map((c) => c.clave)).toEqual(['menu.abrir', 'menu.cerrar', 'cinta.irA']);

    // Otro operador cambia uno de los tres entre la vista previa y la aplicación.
    const b = await entrar(cuentas.guia!);
    await b.guardarTexto(cambio(fila(kek.filas, 'comun', 'menu.cerrar'), 'kek', 'Ganó otro'));

    // Todo va en una solicitud: el aviso de progreso por lotes de la rama Firebase no viaja al servidor.
    const r = await a.aplicarCambiosTextos(vista.cambios, 'Importación de Excel');
    expect(r).toMatchObject({ aplicados: 2, conflictos: ['kek.comun.menu.cerrar'], fallidos: [], paquetesPendientes: [], bitacoraFallida: false });
    const p = await paquete('i18n_kek');
    expect(p?.textos.comun).toMatchObject({ 'menu.abrir': `Tz''apb''il ${sufijo}`, 'menu.cerrar': 'Ganó otro', 'cinta.irA': 'Perel {numero}' });
    const logs = await adb.collection('pia_audit_logs').where('user_email', '==', cuentas.guia!.correo).where('action', '==', 'IMPORTACIÓN').get();
    expect(logs.size).toBe(1);
    expect(String(logs.docs[0]!.get('details'))).toMatch(/2 textos aplicados.*1 con conflicto/);

    // Reaplicar (reanudar) no duplica nada: los aplicados ya tienen otra versión -> conflicto, sin escribir.
    const r2 = await a.aplicarCambiosTextos(vista.cambios.slice(0, 1), 'Reintento');
    expect(r2.aplicados).toBe(0);
    expect(await a.republicarTextos('kek')).toEqual([]);
  }, 90_000);
});
