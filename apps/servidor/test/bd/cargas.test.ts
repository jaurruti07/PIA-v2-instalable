// Cargas completas: contenido inicial, flota y respaldo.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  COLECCIONES as C, COLECCION_CONTADORES, COLECCION_PAQUETES, COLECCION_PUBLICACION_PENDIENTE, COLECCION_TEXTOS_I18N, CONJUNTOS_EXPORTACION,
  CONJUNTO_FLOTA, conjuntosExportacion, usuarioADoc
} from '@pia/datos/admin';
import type { DocumentData } from '@pia/datos/admin/almacen';
import type pg from 'pg';
import { COLECCIONES_CONTENIDO, ErrorComando, contarContenido, escribirDocumentos } from '../../src/bd/contenido';
import { leerColeccion, transaccionConSql } from '../../src/bd/documentos';
import { cargarFlota, leerExportacionFlota } from '../../src/bd/flota';
import { importarRespaldo, leerRespaldo } from '../../src/bd/respaldo';
import { cargarSemilla } from '../../src/bd/semilla';
import { baseMigrada } from './base-pruebas';

let bd: pg.Pool;
let carpeta: string;
before(async () => { carpeta = await mkdtemp(join(tmpdir(), 'pia-cargas-')); });
beforeEach(async () => {
  await (bd as pg.Pool | undefined)?.end();
  bd = await baseMigrada();
});
after(async () => { await bd.end(); await rm(carpeta, { recursive: true }); });

const comando = (mensaje: RegExp) => (err: unknown) => err instanceof ErrorComando && mensaje.test(err.message);
/** Todo el contenido, sin la hora de escritura de cada documento. */
async function contenido(): Promise<Record<string, DocumentData[]>> {
  return Object.fromEntries(await Promise.all([...COLECCIONES_CONTENIDO, C.usersRoles].map(async (c) =>
    [c, (await leerColeccion(bd, c)).map(({ updatedAt: _, ...d }) => d)] as const)));
}
/** Compara documento por documento, para que un fallo diga cuál y no imprima la base entera. */
function mismoContenido(a: Record<string, DocumentData[]>, b: Record<string, DocumentData[]>): void {
  const plano = (c: Record<string, DocumentData[]>) => new Map(Object.entries(c).flatMap(([col, docs]) => docs.map((d) => [
    // El paquete es JSON en texto: el orden de sus claves depende de si se armó desde los archivos o desde la base.
    `${col}/${String(d.docId)}`, col === COLECCION_PAQUETES ? { ...d, payload: JSON.parse(String(d.payload)) as unknown } : d
  ] as const)));
  const [x, y] = [plano(a), plano(b)];
  assert.deepEqual([...x.keys()].sort(), [...y.keys()].sort());
  for (const [ruta, d] of x) assert.deepStrictEqual(d, y.get(ruta), ruta);
}
const paqueteInstituciones = async () => {
  const p = (await leerColeccion(bd, COLECCION_PAQUETES)).find((d) => d.docId === 'vehiculos_instituciones');
  return (JSON.parse(p?.payload as string) as { catalogInstituciones: { nombre: string; totalVehiculos: number }[] }).catalogInstituciones;
};

describe('cargar-semilla', () => {
  it('carga todo una vez; con contenido se niega, y con --reemplazar vuelve al inicial sin tocar usuarios ni bitácora', async () => {
    const cargado = await cargarSemilla(bd);
    assert.equal(cargado.get(COLECCION_PAQUETES), 15);
    const inicial = await contenido();
    await assert.rejects(cargarSemilla(bd), comando(/ya tiene contenido .*--reemplazar/));
    await bd.query("UPDATE pia_canales_integridad SET horario = 'cambiado'; DELETE FROM pia_vehiculos");
    await bd.query("INSERT INTO pia_contadores (doc_id, siguiente_operador, updated_at) VALUES ('usuarios', 9, now())");
    await cargarSemilla(bd, { reemplazar: true });
    mismoContenido(await contenido(), inicial);
    assert.equal((await leerColeccion(bd, COLECCION_CONTADORES))[0]?.siguiente_operador, 9);
  });
});

// ---------------------------------------------------------------------------

const fila = (placa: string, otros: object = {}) => ({
  placa, tipo_placa: placa.split('-')[0], numero_placa: placa.split('-')[1], institucion_sigla: 'MINFIN', institucion_nombre: 'Ministerio de Finanzas Públicas',
  institucion_tipo: 'Ministerio', unidad_ejecutora: null, tipo_vehiculo: 'Pick up', marca: 'Toyota', linea: 'Hilux', modelo: '2020', color: 'Blanco', banderas: [], ...otros
});
const exportacion = (vehiculos: object[], instituciones: object[] = []) => leerExportacionFlota({
  generado: '2026-12-16T10:00:00', vehiculos,
  instituciones: [{ sigla: 'MINFIN', nombre: 'Ministerio de Finanzas Públicas' }, { sigla: 'NOEXISTE', nombre: 'Dirección Inventada' }, ...instituciones]
});

describe('cargar-vehiculos', () => {
  beforeEach(() => cargarSemilla(bd));
  const cargar = (e: ReturnType<typeof exportacion>, reemplazar = true) => cargarFlota(bd, e, { reemplazar, carpetaRespaldo: carpeta });

  it('la flota real queda igual al archivo, campo por campo', async (t) => {
    const archivo = fileURLToPath(new URL('../../../../../../salida/vehiculos_publicos.json', import.meta.url));
    if (!existsSync(archivo)) { t.skip('no está salida/vehiculos_publicos.json (no se reparte con el código)'); return; }
    const origen = JSON.parse(await readFile(archivo, 'utf8')) as { generado: string; vehiculos: Record<string, string | null>[] };
    const r = await cargar(leerExportacionFlota(origen));
    assert.deepEqual([r.total, r.preparada.omitidos.size, r.preparada.sinVincular, r.sumaPaquete], [origen.vehiculos.length, 0, 0, origen.vehiculos.length]);
    const leidos = new Map((await leerColeccion(bd, C.vehiculos)).map((d) => [d.plate, d]));
    assert.equal(leidos.size, origen.vehiculos.length);
    const nombres = new Map((await leerColeccion(bd, C.vehiculosInstituciones)).map((i) => [i.docId, i.nombre]));
    for (const v of origen.vehiculos) {
      const { updatedAt: _, fk_institucion_doc_id: fk, department, ...d } = leidos.get(v.placa) ?? {};
      assert.equal(nombres.get(fk), department);
      assert.deepStrictEqual(d, {
        docId: `veh_${v.placa}`, plate: v.placa, plate_type: v.tipo_placa, tipo_inst: v.institucion_tipo ?? '', brand: v.marca ?? '', model: v.linea ?? '',
        color: v.color ?? '', year: /^(19|20)\d\d$/.test(v.modelo ?? '') ? Number(v.modelo) : 0, authorized_use: '', vehicle_type: v.tipo_vehiculo ?? '',
        unidad_ejecutora: v.unidad_ejecutora ?? '', last_update: origen.generado
      });
    }
  });

  it('deja fuera y cuenta lo que no se puede publicar tal cual, sin corregirlo', async () => {
    const r = await cargar(exportacion([
      fila('O-001BBB', { marca: '  Toyota\u00a0 ' }), fila('O-002BBB', { marca: ' Mazda' }), fila('O-001BBB'), fila('o-003BBB'), fila('X'), fila('O-004BBB', { institucion_sigla: 'OTRA' }),
      fila('O-005BBB', { color: 'x'.repeat(81) }), fila('O-006BBB', { linea: 'Hi\u200blux' }), fila('O-007BBB', { modelo: '20' }), fila('O-008BBB', { marca: 5 }),
      fila('O-009BBB', { institucion_sigla: 'NOEXISTE', institucion_nombre: 'Dirección Inventada', banderas: ['tipo_MO_o_M0'] })
    ]));
    assert.deepEqual(Object.fromEntries(r.preparada.omitidos), {
      placa_repetida_en_exportacion: 1, placa_no_canonica_en_portal: 2, institucion_no_esta_en_la_exportacion: 1, excede_longitud_color: 1, no_es_texto_brand: 1, caracteres_invisibles: 1
    });
    const leidos = await leerColeccion(bd, C.vehiculos);
    // Los espacios raros se publican como llegaron; un año de dos cifras no se adivina.
    assert.deepEqual(leidos.map((d) => [d.plate, d.brand, d.year, d.fk_institucion_doc_id === '']), [
      ['O-001BBB', '  Toyota\u00a0 ', 2020, false], ['O-002BBB', ' Mazda', 2020, false], ['O-007BBB', 'Toyota', 0, false], ['O-009BBB', 'Toyota', 2020, true]
    ]);
    assert.deepEqual([r.preparada.sinVincular, r.total, r.sumaPaquete], [1, 4, 3]);
    assert.deepEqual((await paqueteInstituciones()).filter((i) => i.totalVehiculos).map((i) => [i.nombre, i.totalVehiculos]), [['Ministerio de Finanzas Públicas', 3]]);
  });

  it('sin --reemplazar agrega y actualiza, y conserva lo demás', async () => {
    await cargar(exportacion([fila('O-001BBB'), fila('O-002BBB')]));
    await bd.query("INSERT INTO pia_publicacion_pendiente (doc_id, marcado_por, updated_at) VALUES ('vehiculos_instituciones', 'x', now())");
    const r = await cargar(exportacion([fila('O-002BBB', { color: 'Rojo' }), fila('O-003BBB')]), false);
    assert.deepEqual([r.anteriores, r.total, r.sumaPaquete], [2, 3, 3]);
    assert.deepEqual((await leerColeccion(bd, C.vehiculos)).map((d) => [d.plate, d.color]), [['O-001BBB', 'Blanco'], ['O-002BBB', 'Rojo'], ['O-003BBB', 'Blanco']]);
    assert.deepEqual(await leerColeccion(bd, COLECCION_PUBLICACION_PENDIENTE), []);
  });

  it('una sigla repetida en el catálogo no decide: se usa el nombre', async () => {
    await bd.query("UPDATE pia_vehiculos_instituciones SET siglas = 'REP' WHERE nombre IN ('Ministerio de Finanzas Públicas', 'Ministerio de Educación')");
    const r = await cargar(exportacion([fila('O-001BBB', { institucion_sigla: 'REP' })], [{ sigla: 'REP', nombre: 'MINISTERIO DE EDUCACION' }]));
    assert.deepEqual([r.preparada.parejas.get('REP')?.catalogada?.nombre, r.preparada.parejas.get('REP')?.criterio], ['Ministerio de Educación', 'nombre']);
  });

  it('el respaldo de lo anterior restaura la flota exacta con importar-respaldo', async () => {
    const antes = await contenido();
    const r = await cargar(exportacion([fila('O-001BBB')]));
    assert.ok(r.respaldo);
    const respaldo = leerRespaldo([JSON.parse(await readFile(r.respaldo, 'utf8'))]);
    await assert.rejects(importarRespaldo(bd, respaldo), comando(/ya tiene contenido \(pia_vehiculos: 1\)/));
    const { distintos } = await importarRespaldo(bd, respaldo, { reemplazar: true });
    assert.deepEqual(distintos, []);
    mismoContenido(await contenido(), antes);
    // Que una institución haya cambiado de sector desde el respaldo no es una pérdida de datos de la flota.
    await bd.query("UPDATE pia_vehiculos_instituciones SET sector = 'Secretarías' WHERE sector = 'Ministerios'");
    assert.deepEqual((await importarRespaldo(bd, respaldo, { reemplazar: true })).distintos, []);
    // Un dato que de verdad no se conserva sí se avisa.
    const [primero, ...resto] = respaldo.flota as object[];
    assert.deepEqual((await importarRespaldo(bd, { flota: [{ ...primero, color: 'x'.repeat(81) }, ...resto] }, { reemplazar: true })).distintos, ['flota']);
  });

  it('si algo falla no cambia nada: ni sin catálogo, ni sin filas útiles, ni sin poder escribir el respaldo', async () => {
    const antes = await contenido();
    const archivos = await readdir(carpeta);
    await assert.rejects(cargar(exportacion([fila('X')])), comando(/Ninguna fila/));
    await assert.rejects(cargarFlota(bd, exportacion([fila('O-001BBB')]), { reemplazar: true, carpetaRespaldo: join(carpeta, 'no-existe') }), { code: 'ENOENT' });
    mismoContenido(await contenido(), antes);
    assert.deepEqual(await readdir(carpeta), archivos);
    await bd.query('TRUNCATE pia_vehiculos_instituciones CASCADE');
    await assert.rejects(cargar(exportacion([fila('O-001BBB')])), comando(/catálogo de instituciones vehiculares está vacío/));
  });

  it('rechaza un archivo con otra forma', () => {
    for (const malo of [null, [], {}, { generado: 'x', instituciones: [], vehiculos: {} }, { generado: 'x', instituciones: [{ sigla: 1 }], vehiculos: [{}] }, { generado: 'x', instituciones: [], vehiculos: [] }]) {
      assert.throws(() => leerExportacionFlota(malo), ErrorComando);
    }
  });
});

// ---------------------------------------------------------------------------

describe('importar-respaldo', () => {
  const TODO = Object.keys(CONJUNTOS_EXPORTACION).filter((n) => n !== CONJUNTO_FLOTA);
  /** Lo mismo que descargan «Exportar todo» y «Exportar flota». */
  async function exportar(nombres: readonly string[]): Promise<Record<string, unknown>> {
    const colecciones = new Set(nombres.flatMap((n) => CONJUNTOS_EXPORTACION[n]?.[0] ?? []));
    const porColeccion = Object.fromEntries(await Promise.all([...colecciones].map(async (c) => [c, await leerColeccion(bd, c)] as const)));
    return JSON.parse(JSON.stringify({ exportedAt: '2026-12-22T00:00:00.000Z', exportedBy: 'ana@pia.test', ...conjuntosExportacion(porColeccion, nombres) })) as Record<string, unknown>;
  }
  const usuario = (uid: string, email: string, operatorIndex: number) => usuarioADoc(uid, { email, displayName: `Usuario ${uid}`, role: 'admin', modules: [], status: 'active', operatorIndex });
  const texto = (idioma: string, clave: string, valor: string, estado: string) => ({
    docId: `${idioma}.comun.${clave}`, idioma, espacio: 'comun', clave, valor, estado, hash_es: '1a2b3c', updated_by: 'ana@pia.test', updated_at_iso: '2026-12-22T10:00:00.000Z'
  });
  /** Contenido inicial más lo que solo crea el panel: usuarios, textos editados y espacios raros. */
  async function preparar() {
    await cargarSemilla(bd);
    const clave = Object.keys((JSON.parse(await readFile(new URL('../../../publico/messages/es/comun.json', import.meta.url), 'utf8')) as { pie: Record<string, string> }).pie)[0];
    await transaccionConSql(bd, async (t, sql) => {
      await sql.query("UPDATE pia_canales_integridad SET horario = ' de\u00a08 a 16 ' WHERE doc_id = 'canal_1'");
      await sql.query("INSERT INTO pia_cuentas (uid, correo, hash) VALUES ('u1', 'ana@pia.test', 'h1'), ('u2', 'beto@pia.test', NULL)");
      escribirDocumentos(t, [
        usuario('u1', 'ana@pia.test', 1), usuario('u2', 'beto@pia.test', 7),
        ...[texto('es', `pie.${clave}`, 'Texto editado', 'revisado'), texto('quc', `pie.${clave}`, 'Uk\u02bcux', 'borrador')].map((data) => ({ collection: COLECCION_TEXTOS_I18N, id: data.docId, data }))
      ]);
    });
  }
  /** Lo único que el archivo del panel no trae: quién y cuándo editó por última vez estos documentos. */
  const NO_VIENE: Record<string, string[]> = {
    [C.uiSectionImages]: ['updated_by'], [C.multilingualGuide]: ['updated_by', 'updated_at_iso'], [C.usersRoles]: ['updated_at_iso']
  };
  /** Contenido comparable: sin eso y sin los paquetes que `preparar` dejó sin publicar (se comprueban aparte). */
  const comparable = (c: Record<string, DocumentData[]>) => Object.fromEntries(Object.entries(c).map(([col, docs]) => [col, docs
    .filter((d) => col !== COLECCION_PAQUETES || !/^(canales$|i18n_)/.test(String(d.docId)))
    .map((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !NO_VIENE[col]?.includes(k))))]));

  it('a una base vacía: queda todo igual que en el origen, con cuentas sin contraseña y textos publicados', async () => {
    await preparar();
    const origen = await contenido();
    const archivos = [await exportar(TODO), await exportar([CONJUNTO_FLOTA])];
    await bd.end();
    bd = await baseMigrada();
    const r = await importarRespaldo(bd, leerRespaldo(archivos));
    assert.deepEqual([r.distintos, r.cuentas], [[], { nuevas: ['ana@pia.test', 'beto@pia.test'], omitidas: [] }]);
    const destino = await contenido();
    mismoContenido(comparable(destino), comparable(origen));
    assert.deepEqual((await bd.query('SELECT uid, correo, hash FROM pia_cuentas ORDER BY uid')).rows, [
      { uid: 'u1', correo: 'ana@pia.test', hash: null }, { uid: 'u2', correo: 'beto@pia.test', hash: null }
    ]);
    assert.equal((await leerColeccion(bd, COLECCION_CONTADORES))[0]?.siguiente_operador, 8);
    const publicado = (clave: string) => String(destino[COLECCION_PAQUETES]?.find((d) => d.docId === clave)?.payload);
    assert.match(publicado('canales'), /"horario":" de\u00a08 a 16 "/);
    assert.match(publicado('i18n_quc'), /Uk\u02bcux/);
    assert.match(publicado('i18n_es_portal'), /Texto editado/);
  });

  it('con --reemplazar cambia el contenido, y no toca las cuentas que ya existen', async () => {
    await preparar();
    const archivo = await exportar(TODO);
    await bd.query("UPDATE pia_users_roles SET display_name = 'Otro nombre' WHERE doc_id = 'u1'; UPDATE pia_canales_integridad SET horario = 'x'; DELETE FROM pia_users_roles WHERE doc_id = 'u2'");
    // Mismo correo con otra identidad: gana la cuenta de aquí.
    await transaccionConSql(bd, async (t, sql) => {
      await sql.query("INSERT INTO pia_cuentas (uid, correo, hash) VALUES ('u9', 'beto@pia.test', 'h9')");
      escribirDocumentos(t, [usuario('u9', 'beto@pia.test', 12)]);
    });
    await assert.rejects(importarRespaldo(bd, leerRespaldo([archivo])), comando(/--reemplazar/));
    const r = await importarRespaldo(bd, leerRespaldo([archivo]), { reemplazar: true });
    assert.deepEqual(r.cuentas, { nuevas: [], omitidas: ['ana@pia.test', 'beto@pia.test'] });
    assert.deepEqual((await leerColeccion(bd, C.usersRoles)).map((d) => [d.docId, d.display_name]), [['u1', 'Otro nombre'], ['u9', 'Usuario u9']]);
    assert.equal((await bd.query("SELECT 1 FROM pia_cuentas WHERE hash IN ('h1', 'h9')")).rowCount, 2);
    assert.equal((await leerColeccion(bd, C.canales)).find((d) => d.docId === 'canal_1')?.horario, ' de\u00a08 a 16 ');
    // La flota no venía: se conserva y los totales del paquete la cuentan.
    assert.equal((await contarContenido(bd, [C.vehiculos])).get(C.vehiculos), 30);
    assert.equal((await paqueteInstituciones()).reduce((n, i) => n + i.totalVehiculos, 0), 23);
  });

  it('no deja vehículos huérfanos', async () => {
    await cargarSemilla(bd);
    const archivo = await exportar(TODO) as { vehiculos: { catalogInstituciones: unknown[] } };
    archivo.vehiculos.catalogInstituciones = [];
    const antes = await contenido();
    await assert.rejects(importarRespaldo(bd, leerRespaldo([archivo]), { reemplazar: true }), comando(/dependen de instituciones/));
    mismoContenido(await contenido(), antes);
  });

  it('rechaza lo que no es un respaldo completo', async () => {
    await cargarSemilla(bd);
    const general = await exportar(TODO);
    const { canales: _, ...parcial } = general;
    assert.throws(() => leerRespaldo([{ generado: 'x', vehiculos: [] }]), comando(/no es un respaldo/));
    assert.throws(() => leerRespaldo([parcial]), comando(/faltan canales\./));
    assert.throws(() => leerRespaldo([general, general]), comando(/mismo conjunto/));
    assert.throws(() => leerRespaldo([{ ...general, chatbot: {} }]), comando(/no conoce: «chatbot»/));
    assert.throws(() => leerRespaldo([{ exportedAt: 'x' }]), comando(/ningún conjunto/));
  });
});
