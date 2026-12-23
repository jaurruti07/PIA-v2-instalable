// La base migrada dice lo mismo que el catálogo, que las listas de @pia/datos y que el reparto de permisos.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { BUNDLE_KEYS, CLAVES_I18N } from '@pia/datos';
import { COLECCIONES } from '@pia/datos/admin';
import { CAMPOS_EVENTO } from '@pia/datos/visitas';
import type pg from 'pg';
import { CATALOGO, type TipoCampo } from '../../src/bd/catalogo';
import { baseMigrada } from './base-pruebas';

let bd: pg.Pool;
before(async () => { bd = await baseMigrada(); });
after(() => bd.end());

const TIPOS_SQL: Record<TipoCampo, string> = {
  texto: 'text', entero: 'integer', decimal: 'double precision', booleano: 'boolean', json: 'jsonb', momento: 'timestamp with time zone'
};
/** Tablas del servidor que no son documentos del motor. */
const TABLAS_PROPIAS = ['pia_cuentas', 'pia_enlaces_contrasena', 'pia_migraciones', 'pia_sesiones', 'pia_visitas', 'pia_visitas_depuraciones'];
/** Columnas calculadas por la base que no son campos del documento. */
const COLUMNAS_INTERNAS = ['pia_vehiculos.institucion_ref'];

interface Columna { tabla: string; columna: string; tipo: string; opcional: boolean }
async function columnas(): Promise<Columna[]> {
  const { rows } = await bd.query<Columna>(`SELECT table_name AS tabla, column_name AS columna, data_type AS tipo, is_nullable = 'YES' AS opcional
    FROM information_schema.columns WHERE table_schema = 'public'`);
  return rows;
}

describe('esquema', () => {
  it('cada tabla tiene exactamente las columnas del catálogo, con su tipo y si es opcional', async () => {
    const todas = await columnas();
    const declaradas = [...CATALOGO.values()].flatMap((t) => Object.values(t.campos).map((c) => `${t.tabla}.${c.columna} ${TIPOS_SQL[c.tipo]}${c.opcional ? '?' : ''}`));
    const reales = todas
      .filter((c) => !TABLAS_PROPIAS.includes(c.tabla) && !COLUMNAS_INTERNAS.includes(`${c.tabla}.${c.columna}`))
      .map((c) => `${c.tabla}.${c.columna} ${c.tipo}${c.opcional ? '?' : ''}`);
    assert.deepEqual(reales.sort(), declaradas.sort());
    assert.deepEqual([...new Set(todas.map((c) => c.tabla))].filter((t) => ![...CATALOGO.values()].some((x) => x.tabla === t)).sort(), TABLAS_PROPIAS);
  });

  it('pia_visitas tiene una columna por campo del evento', async () => {
    const reales = (await columnas()).filter((c) => c.tabla === 'pia_visitas').map((c) => c.columna);
    assert.deepEqual(reales.sort(), [...CAMPOS_EVENTO, 'dia', 'id', 'ip'].sort());
  });

  it('nunca guarda chasis, motor ni personas de un vehículo', async () => {
    const nombres = (await columnas()).filter((c) => c.tabla.startsWith('pia_vehiculos')).map((c) => c.columna);
    for (const n of nombres) assert.doesNotMatch(n, /chasis|motor|engine|vin|piloto|responsable|conductor|driver/);
  });

  it('las llaves foráneas entre documentos se comprueban al confirmar', async () => {
    const { rows } = await bd.query<{ tabla: string; destino: string; diferida: boolean }>(
      `SELECT conrelid::regclass::text AS tabla, confrelid::regclass::text AS destino, condeferrable AND condeferred AS diferida
       FROM pg_constraint WHERE contype = 'f' ORDER BY 1`);
    assert.deepEqual(rows.filter((r) => r.diferida).map((r) => `${r.tabla} -> ${r.destino}`), [
      'pia_cuentas -> pia_users_roles',
      'pia_directorio_enlaces -> pia_directorio_acceso',
      'pia_riesgo_instituciones -> pia_riesgo_ciclos',
      'pia_vehiculos -> pia_vehiculos_instituciones',
      'pia_vehiculos_institucion_criterios -> pia_vehiculos_instituciones',
      'pia_vehiculos_institucion_documentos -> pia_vehiculos_instituciones'
    ]);
    assert.deepEqual(rows.filter((r) => !r.diferida).map((r) => r.tabla), ['pia_enlaces_contrasena', 'pia_sesiones']);
  });

  it('admite exactamente las claves de paquete de @pia/datos', async () => {
    for (const clave of [...BUNDLE_KEYS, ...CLAVES_I18N]) {
      await bd.query("INSERT INTO pia_paquetes_publicados VALUES ($1, '{}', 0, 2, now())", [clave]);
    }
    await assert.rejects(bd.query("INSERT INTO pia_paquetes_publicados VALUES ('otra', '{}', 0, 2, now())"), { code: '23514' });
    await bd.query('DELETE FROM pia_paquetes_publicados');
  });

  it('pia_sin_invisibles rechaza los mismos caracteres que la regla en JavaScript, uno por uno', async () => {
    const { rows } = await bd.query<{ c: number }>(
      `SELECT c FROM generate_series(1, 1114111) AS c WHERE c NOT BETWEEN 55296 AND 57343 AND NOT pia_sin_invisibles('a' || chr(c) || 'b') ORDER BY c`);
    // Controles (menos tabulador y saltos de línea) y todo lo que Unicode clasifica como formato (Cf).
    const esperados: number[] = [];
    for (let c = 1; c <= 0x10ffff; c += 1) {
      if (c >= 0xd800 && c <= 0xdfff) continue;
      const control = (c < 0x20 && c !== 9 && c !== 10 && c !== 13) || c === 0x7f;
      // U+2065 no está asignado, pero el rango U+2060–206F de las reglas lo incluye.
      if (control || c === 0x2065 || /\p{Cf}/u.test(String.fromCodePoint(c))) esperados.push(c);
    }
    assert.deepEqual(rows.map((r) => r.c), esperados);
  });
});

describe('permisos', () => {
  const OPERACIONES = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] as const;
  /** Operaciones de cada tabla que el grupo tiene, en toda la tabla o en alguna columna. */
  async function permisos(grupo: string): Promise<Record<string, string>> {
    const { rows } = await bd.query<{ tabla: string; op: string }>(
      `SELECT t.tablename AS tabla, op FROM pg_tables t, unnest($2::text[]) AS op
       WHERE t.schemaname = 'public' AND (has_table_privilege($1, format('public.%I', t.tablename), op)
         OR (op <> 'DELETE' AND has_any_column_privilege($1, format('public.%I', t.tablename), op)))`, [grupo, OPERACIONES]);
    const out: Record<string, string> = {};
    for (const t of [...new Set(rows.map((r) => r.tabla))].sort()) {
      out[t] = OPERACIONES.filter((op) => rows.some((r) => r.tabla === t && r.op === op)).join(' ');
    }
    return out;
  }

  it('el sitio público solo lee paquetes y vehículos, y solo agrega visitas', async () => {
    assert.deepEqual(await permisos('pia_lectura_publica'), {
      pia_paquetes_publicados: 'SELECT', pia_vehiculos: 'SELECT', pia_visitas: 'INSERT'
    });
  });

  it('el sitio público lee de un vehículo los campos del modelo, no las columnas internas', async () => {
    const { rows } = await bd.query<{ columna: string }>(
      `SELECT column_name AS columna FROM information_schema.columns
       WHERE table_name = 'pia_vehiculos' AND has_column_privilege('pia_lectura_publica', 'pia_vehiculos', column_name, 'SELECT')`);
    const modelo = Object.values(CATALOGO.get(COLECCIONES.vehiculos)?.campos ?? {}).map((c) => c.columna);
    assert.deepEqual(rows.map((r) => r.columna).sort(), modelo.sort());
  });

  it('el panel tiene todo sobre el contenido, y no puede cambiar ni borrar la bitácora', async () => {
    const TODO = 'SELECT INSERT UPDATE DELETE';
    const especiales: Record<string, string> = {
      pia_audit_logs: 'SELECT INSERT', pia_visitas_depuraciones: 'SELECT INSERT', pia_visitas: 'SELECT DELETE', pia_site_texts: 'SELECT',
      pia_paquetes_publicados: 'SELECT INSERT UPDATE', pia_canales_config: 'SELECT INSERT UPDATE', pia_pages_visibility: 'SELECT INSERT UPDATE'
    };
    const tablas = [...CATALOGO.values()].map((t) => t.tabla).concat(TABLAS_PROPIAS.filter((t) => t !== 'pia_migraciones')).sort();
    assert.deepEqual(await permisos('pia_panel'), Object.fromEntries(tablas.map((t) => [t, especiales[t] ?? TODO])));
  });

  it('ningún grupo puede crear tablas ni tiene privilegios de administración', async () => {
    const { rows } = await bd.query<{ rolname: string; crea: boolean; especial: boolean }>(
      `SELECT rolname, has_schema_privilege(rolname, 'public', 'CREATE') AS crea, rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls OR rolcanlogin AS especial
       FROM pg_roles WHERE rolname IN ('pia_panel', 'pia_lectura_publica')`);
    assert.equal(rows.length, 2);
    for (const r of rows) assert.deepEqual([r.crea, r.especial], [false, false], r.rolname);
  });
});
