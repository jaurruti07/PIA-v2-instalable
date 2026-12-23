// Cada operación de la lista cerrada × quién la pide, por HTTP. Los argumentos son de la clase que pide cada
// una, pero vacíos: el permiso se comprueba antes que el contenido.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { MODULOS_ASIGNABLES, OPERACIONES_ADMIN, OPERACIONES_LECTURAS, type ClaveModulo } from '@pia/datos/admin';
import { FORMAS, type Forma, type Operacion } from '../src/admin/argumentos';
import { errorDe, prepararEntorno, type Entorno } from './apoyo';

interface Regla {
  /** Módulos que la permiten (cualquiera de ellos); `[]` = solo la administración; null = toda cuenta activa. */
  modulos: readonly ClaveModulo[] | null;
  /** Solo si el permiso depende de lo que se pide. */
  args?: readonly unknown[];
}

const de = (...modulos: ClaveModulo[]): Regla => ({ modulos });
const ADMINISTRACION: Regla = { modulos: [] };
/** Devuelve u opera solo sobre lo que la cuenta puede: se comprueba una por una más abajo. */
const CUALQUIERA: Regla = { modulos: null };
const VEHICULOS = de('vehiculos');
const PAGINAS = de('page-visibility', 'portal');
const BITACORA = de('audit');
const DIRECTORIO = de('directorio');
const CANALES = de('canales');
const TABLEROS = de('tableros');
const RIESGO = de('riesgo');
const METRICAS = de('portal');
const GUIA = de('multilingual-guide', 'guide', 'portal', 'canales');
const TEXTO_RIESGO = { idioma: 'es', espacio: 'riesgo', clave: 'a', valor: 'b', estado: 'revisado', esReferencia: 'c', version: '' };

/** El tipo obliga a decidir quién puede cada operación que se agregue. */
const REGLAS: Readonly<Record<Operacion, Regla>> = {
  buscarVehiculos: VEHICULOS, obtenerVehiculo: VEHICULOS, crearVehiculo: VEHICULOS, actualizarVehiculo: VEHICULOS, eliminarVehiculo: VEHICULOS,
  listarInstituciones: VEHICULOS, crearInstitucion: VEHICULOS, actualizarInstitucion: VEHICULOS, eliminarInstitucion: VEHICULOS,
  contarVehiculos: VEHICULOS, institucionesVehicularesSinCambios: VEHICULOS,
  leerVisibilidad: PAGINAS, cambiarVisibilidad: PAGINAS,
  listarUsuarios: ADMINISTRACION, actualizarUsuario: ADMINISTRACION, enviarRestablecimiento: ADMINISTRACION,
  crearUsuario: ADMINISTRACION, eliminarUsuario: ADMINISTRACION,
  listarBitacora: BITACORA, contarBitacora: BITACORA, exportarBitacora: BITACORA,
  listarDirectorio: DIRECTORIO, crearRegistroDirectorio: DIRECTORIO, actualizarRegistroDirectorio: DIRECTORIO, eliminarRegistroDirectorio: DIRECTORIO,
  listarCanales: CANALES, crearCanal: CANALES, actualizarCanal: CANALES, eliminarCanal: CANALES, leerConfigCanales: CANALES, cambiarConfigCanales: CANALES,
  listarTableros: TABLEROS, crearTablero: TABLEROS, actualizarTablero: TABLEROS, eliminarTablero: TABLEROS,
  listarCiclosRiesgo: RIESGO, crearCicloRiesgo: RIESGO, actualizarCicloRiesgo: RIESGO, listarInstitucionesRiesgo: RIESGO,
  crearInstitucionRiesgo: RIESGO, actualizarInstitucionRiesgo: RIESGO, eliminarInstitucionRiesgo: RIESGO, listarRiesgosFrecuentes: RIESGO,
  leerMetricasPortal: METRICAS, crearMetricaPortal: METRICAS, actualizarMetricaPortal: METRICAS, cambiarVisibilidadMetricaPortal: METRICAS,
  reordenarMetricasPortal: METRICAS, eliminarMetricaPortal: METRICAS,
  leerMultilingue: GUIA, guardarGuiaPortal: GUIA, guardarGuiaCanales: GUIA, guardarDiccionario: GUIA, restaurarMultilingue: GUIA,
  republicarTodo: ADMINISTRACION, verificarPublicacion: ADMINISTRACION, exportarFlota: ADMINISTRACION,
  leerTextos: { ...RIESGO, args: ['riesgo'] },
  leerUiModulo: { ...RIESGO, args: ['riesgo'] },
  guardarKpis: { ...RIESGO, args: ['riesgo', [], ''] },
  guardarFondos: { ...RIESGO, args: ['riesgo', [], ''] },
  guardarImagenSeccion: { ...RIESGO, args: ['riesgo', 'x', '', ''] },
  restaurarUi: { ...RIESGO, args: ['riesgo', 'kpis', ''] },
  guardarTexto: { ...RIESGO, args: [TEXTO_RIESGO] },
  aplicarCambiosTextos: { ...RIESGO, args: [[TEXTO_RIESGO], 'prueba'] },
  republicarTextos: { ...de('multilingual-guide'), args: ['quc'] },
  registrarExportacion: { ...RIESGO, args: ['riesgo', 'Lista descargada.'] },
  resumen: CUALQUIERA, visibilidadPublicada: CUALQUIERA, paquetes: CUALQUIERA, publicar: CUALQUIERA, exportarTodo: CUALQUIERA, leerTextosIdioma: CUALQUIERA
};
const VACIOS: Readonly<Record<string, unknown>> = { texto: 'x', numero: 1, booleano: true, lista: [], objeto: {} };
function argumentosDe(m: Operacion): unknown[] {
  const formas: readonly Forma[] = FORMAS[m];
  return [...(REGLAS[m].args ?? formas.filter((f) => !f.endsWith('?')).map((f) => VACIOS[f.replace('|null', '')]))];
}
const TODAS: readonly Operacion[] = [...OPERACIONES_ADMIN, ...OPERACIONES_LECTURAS];
const MODULOS = MODULOS_ASIGNABLES.map((m) => m.clave);

describe('permisos de cada operación', () => {
  let e: Entorno;
  let ajeno = '';
  let inactivo = '';
  let administracion = '';
  const sesiones = new Map<string, string>();
  const conModulos = async (modulos: ClaveModulo[]): Promise<string> => {
    const clave = modulos.join();
    const token = sesiones.get(clave) ?? await e.entrar(await e.usuario({ modulos }));
    sesiones.set(clave, token);
    return token;
  };

  before(async () => {
    e = await prepararEntorno({ semilla: true });
    // «visits» no abre ninguna operación: es un operador activo sin ningún módulo de contenido.
    ajeno = await conModulos(['visits']);
    const quitado = await e.usuario({ rol: 'admin' });
    inactivo = await e.entrar(quitado);
    await e.bd.query("UPDATE pia_users_roles SET status = 'inactive' WHERE doc_id = $1", [quitado.uid]);
    administracion = await e.entrar(await e.usuario({ rol: 'admin' }));
  });
  after(async () => { await e.cerrar(); });

  /** Lo que una solicitud rechazada no debe cambiar. */
  const huella = async (): Promise<unknown> => (await e.bd.query(
    `SELECT (SELECT count(*) FROM pia_audit_logs) AS bitacora, (SELECT count(*) FROM pia_users_roles) AS usuarios,
       (SELECT max(updated_at) FROM pia_paquetes_publicados) AS publicado, (SELECT count(*) FROM pia_vehiculos) AS vehiculos`)).rows[0];

  for (const m of TODAS) {
    const { modulos } = REGLAS[m];
    it(`${m}: sin sesión, con la cuenta desactivada${modulos ? ' y sin el módulo' : ''}`, async () => {
      const antes = await huella();
      for (const token of [undefined, inactivo]) {
        const r = await e.operar(m, argumentosDe(m), token);
        assert.equal(r.estado, 401, r.texto);
        assert.equal(errorDe(r).codigo, 'sesion');
      }
      if (modulos) {
        const r = await e.operar(m, argumentosDe(m), ajeno);
        assert.equal(r.estado, 403, r.texto);
        assert.equal(errorDe(r).codigo, 'permiso');
      }
      assert.deepEqual(await huella(), antes);
    });
  }

  it('con todos los demás módulos tampoco se puede; con el suyo no la detiene el permiso', async () => {
    for (const m of TODAS) {
      const { modulos } = REGLAS[m];
      if (!modulos) continue;
      const r = await e.operar(m, argumentosDe(m), await conModulos(MODULOS.filter((x) => !modulos.includes(x))));
      assert.equal(r.estado, 403, `${m} con los demás módulos: ${r.texto}`);
      for (const suyo of modulos) {
        const p = await e.operar(m, argumentosDe(m), await conModulos([suyo]));
        assert.ok(p.estado !== 401 && p.estado !== 403, `${m} con «${suyo}»: ${p.texto}`);
      }
    }
  });

  it('argumentos vacíos o de otro tipo nunca terminan en un error interno', async () => {
    const lotes = [[], [null], [{}], [[]], [0, 0, 0], ['x', 'x', 'x'], [{ a: { b: [1] } }, {}, []], ['riesgo', {}, null]];
    // Estas recorren todo el sitio sin mirar los argumentos.
    const sinArgumentos = new Set<Operacion>(['republicarTodo', 'verificarPublicacion', 'exportarFlota', 'exportarTodo']);
    const internos: string[] = [];
    for (const m of TODAS) {
      if (sinArgumentos.has(m)) continue;
      for (const args of lotes) {
        const r = await e.operar(m, args, administracion);
        if (r.estado === 500) internos.push(`${m}(${JSON.stringify(args)}): ${JSON.stringify(e.registro.findLast((l) => l.evento === 'error-interno'))}`);
      }
    }
    assert.deepEqual(internos, []);
    // Un nivel más adentro, donde el motor espera otra cosa.
    const adentro: [Operacion, unknown[]][] = [
      ['listarBitacora', [{ antesDe: 5 }]], ['listarBitacora', [{ filtro: null }]], ['listarBitacora', [{ filtro: { usuario: 5 } }]],
      ['contarBitacora', [{}, { a: 5 }]], ['contarBitacora', [{ usuario: [] }, { a: ['x'] }]], ['exportarBitacora', [{ usuario: {} }, 'csv']],
      ['aplicarCambiosTextos', [[null], 'x']]
    ];
    for (const [m, args] of adentro) assert.equal((await e.operar(m, args, administracion)).estado, 422, `${m}(${JSON.stringify(args)})`);
  });
});
