// Integración de Tableros, Riesgo en la Mira y Métricas del portal (AdminData),
// de punta a punta contra el servidor y PostgreSQL (ver apoyo-integracion.ts). Solo corre con PIA_PRUEBAS_BD=1.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ErrorDatos, payloadPortal, payloadRiesgo, payloadTableros,
  type EntradaInstitucionRiesgo, type EntradaMetrica, type EntradaTablero
} from '../../src/admin';
import { ACTIVO, codigoDe, prepararIntegracion, type AccesoDirecto, type CuentaPrueba, type Integracion } from './apoyo-integracion';

const ANIO = '2099';

let i: Integracion | undefined;
let adb: AccesoDirecto;

async function paquete(clave: string): Promise<{ texto: string; valor: unknown }> {
  const s = await adb.doc(`published_data/${clave}`).get();
  const texto = s.texto('payload');
  return { texto, valor: JSON.parse(texto) as unknown };
}

async function coleccion(nombre: string) {
  return (await adb.collection(nombre).get()).docs.map((d) => d.data());
}

describe.runIf(ACTIVO)('Tableros, Riesgo y Métricas contra el servidor', () => {
  let cuentaTableros: CuentaPrueba;
  let cuentaRiesgo: CuentaPrueba;
  let cuentaPortal: CuentaPrueba;
  const entrar = async (c: CuentaPrueba) => (await i!.entrar(c)).datos;

  beforeAll(async () => {
    i = await prepararIntegracion();
    ({ adb } = i);
    cuentaTableros = await i.cuenta('tableros', 'data_operator', ['tableros']);
    cuentaRiesgo = await i.cuenta('riesgo', 'data_operator', ['riesgo']);
    cuentaPortal = await i.cuenta('portal', 'data_operator', ['portal']);
  }, 30_000);

  afterAll(async () => { await i?.cerrar(); });

  it('tableros: crear, conflicto, actualizar, paquete público y eliminar', async () => {
    const datos = await entrar(cuentaTableros);
    const antes = await datos.listarTableros();
    expect(antes.length).toBeGreaterThanOrEqual(82);
    const entrada: EntradaTablero = {
      nombre_institucion: 'Institución de prueba nueva', siglas: 'PRB', tipo_dependencia: 'Secretarías', dependencia: '',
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

    const log = await adb.collection('pia_audit_logs').where('user_oid', '==', cuentaTableros.uid).get();
    const detalles = log.docs.map((d) => d.get('details') as string);
    expect(detalles.some((d) => d.startsWith(`Tablero #${creado.valor.id} «`) && d.endsWith('por Prueba tableros (N.º 951).'))).toBe(true);
    expect(detalles.join(' ')).not.toMatch(/FIREBASE/);
    expect(log.docs.map((d) => d.get('target') as string)).toContain(`${actualizado.valor.nombre_institucion}${actualizado.valor.siglas ? ` (${actualizado.valor.siglas})` : ''}${actualizado.valor.dependencia ? ` · ${actualizado.valor.dependencia}` : ''}`);

    await datos.eliminarTablero(creado.valor.id, actualizado.valor.version);
    expect((await datos.listarTableros()).length).toBe(antes.length);
    expect(((await paquete('tableros')).valor as unknown[]).length).toBe(antes.length);
  }, 60_000);

  it('permisos: un operador de tableros no lee riesgo ni métricas', async () => {
    const datos = await entrar(cuentaTableros);
    expect(await codigoDe(datos.listarCiclosRiesgo())).toBe('permiso');
    expect(await codigoDe(datos.leerMetricasPortal())).toBe('permiso');
  }, 30_000);

  it('riesgo: ciclo nuevo, instituciones, cinta de cifras, conflicto y paquete', async () => {
    const datos = await entrar(cuentaRiesgo);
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
    const datos = await entrar(cuentaPortal);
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
    const logs = await adb.collection('pia_audit_logs').where('user_oid', '==', cuentaPortal.uid).get();
    const detalles = logs.docs.map((d) => `${d.get('module') as string}|${d.get('details') as string}`);
    // Pantalla «Métricas de portada» (module `metricas`), nombre de la métrica en el detalle y quién lo hizo.
    expect(detalles.some((d) => d.startsWith('metricas|Métrica #5 «Métrica de prueba» (42%) creada en la portada. Por '))).toBe(true);
    expect(detalles.some((d) => d.startsWith('metricas|Métrica #5 «Métrica de prueba» eliminada de la portada. Por '))).toBe(true);
    expect(logs.docs.find((d) => String(d.get('details')).includes('eliminada'))?.get('target')).toBe('Métrica de prueba');
  }, 60_000);
});
