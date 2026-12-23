// Documentos sobre PostgreSQL: lo leído es igual a lo escrito, las consultas dan lo mismo que Firestore y las
// transacciones se repiten, se deshacen y traducen sus errores.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  COLECCIONES as C, COLECCION_CONTADORES, COLECCION_PUBLICACION_PENDIENTE, COLECCION_TEXTOS_I18N, ErrorDatos, MENSAJES,
  bitacoraADoc, type CodigoError
} from '@pia/datos/admin';
import {
  Timestamp, collection, doc, documentId, endBefore, getCount, getDoc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp,
  setDoc, startAfter, startAt, where,
  type BaseDocumentos, type DocumentData, type QueryConstraint
} from '@pia/datos/admin/almacen';
import type pg from 'pg';
import { crearPool } from '../../src/bd/conexion';
import { crearBaseDocumentos, leerColeccion, transaccionConSql } from '../../src/bd/documentos';
import { documentosDeSemilla, leerSemilla } from '../../src/bd/semilla';
import { baseMigrada, poolDeGrupo } from './base-pruebas';

let bd: pg.Pool;
let db: BaseDocumentos;
let panel: pg.Pool;

before(async () => {
  bd = await baseMigrada();
  // Como el servidor: con los permisos del grupo del panel, no con los del dueño.
  panel = poolDeGrupo('pia_panel');
  db = crearBaseDocumentos(panel);
});
after(async () => { await panel.end(); await bd.end(); });

const conCodigo = (codigo: CodigoError) => (err: unknown) => err instanceof ErrorDatos && err.codigo === codigo;

const canal = (id: number, otros: DocumentData = {}): DocumentData => ({
  docId: `canal_${id}`, id, institucion: 'Ministerio de Prueba', tipo: 'Ministerios', canales: 1, correo: '', telefono: '', formulario: '',
  tipocom: '', otro: '', direccion: '', ubicacion: '', horario: '', protocolo_actuacion: false, updatedAt: serverTimestamp(), ...otros
});
const institucion = (docId: string): DocumentData => ({ docId, id: docId, nombre: `Institución ${docId}`, siglas: '', sector: '', updatedAt: serverTimestamp() });
const vehiculo = (plate: string, otros: DocumentData = {}): DocumentData => ({
  docId: `veh_${plate}`, fk_institucion_doc_id: '', plate, plate_type: 'O', department: 'Prueba', tipo_inst: '', brand: '', model: '', color: '',
  year: 2020, authorized_use: '', last_update: '', updatedAt: serverTimestamp(), ...otros
});
let n = 0;
const entrada = (otros: DocumentData = {}): DocumentData => {
  n += 1;
  const { data } = bitacoraADoc({ uid: 'u1', email: 'ana@pia.test', role: 'admin', action: 'EDICIÓN', module: 'canales', logId: `log-${n}` });
  return { ...data, docId: `audit_${String(n).padStart(3, '0')}`, updatedAt: serverTimestamp(), ...otros };
};
const guardar = (coleccion: string, d: DocumentData) => setDoc(doc(db, coleccion, String(d.docId)), d);
const leer = async (coleccion: string, id: string) => (await getDoc(doc(db, coleccion, id))).data();
/** El documento leído sin su hora, que se comprueba aparte. */
const sinHora = (d: DocumentData | undefined) => { assert.ok(d?.updatedAt instanceof Timestamp); const { updatedAt: _, ...resto } = d; return resto; };

describe('ida y vuelta', () => {
  it('toda la semilla se lee igual a como se escribió', async () => {
    const documentos = documentosDeSemilla(await leerSemilla());
    await transaccionConSql(bd, (t) => {
      for (const d of documentos) t.escribir(d.collection, d.id, { ...d.data, updatedAt: serverTimestamp() });
      return Promise.resolve();
    });
    const porColeccion = Map.groupBy(documentos, (d) => d.collection);
    assert.ok(documentos.length > 1400 && porColeccion.size === 20, `${documentos.length} documentos de ${porColeccion.size} colecciones`);
    for (const [coleccion, esperados] of porColeccion) {
      const leidos = new Map((await leerColeccion(bd, coleccion)).map((d) => [d.docId, sinHora(d)]));
      assert.equal(leidos.size, esperados.length, coleccion);
      for (const e of esperados) assert.deepStrictEqual(leidos.get(e.id), { ...e.data }, `${coleccion}/${e.id}`);
    }
    // El contenido trae espacios al borde: se conservan, no se recortan.
    assert.ok(documentos.some((d) => Object.values(d.data).some((v) => typeof v === 'string' && v !== v.trim())));
  });

  it('conserva espacios especiales, tildes combinadas, emoji, vacíos, ceros y decimales', async () => {
    const texto = '  Ch\u2019ab\u02bcäl\u00a0\u202f K\u0301 n\u0303 \u{1F1EC}\u{1F1F9} ⚠\uFE0F\ttab\nlínea  ';
    await guardar(C.canales, canal(900, { institucion: texto, direccion: ' ', canales: 0 }));
    assert.deepEqual(sinHora(await leer(C.canales, 'canal_900')), (({ updatedAt: _, ...d }) => d)(canal(900, { institucion: texto, direccion: ' ', canales: 0 })));
    const dir = {
      docId: 'dir_900', id: 900, nombre_institucion: 'x', siglas: '', sector: 'Secretarías', correo: '', telefono: 'extensión 5 – 7', direccion: '',
      horario_atencion: '', solicitud_en_linea: true, informacion_publica_oficio: false, sitio_web: '', latitud: 14.634915, longitud: -90.506882,
      ultima_actualizacion: ''
    };
    await guardar(C.directorio, { ...dir, updatedAt: serverTimestamp() });
    assert.deepEqual(sinHora(await leer(C.directorio, 'dir_900')), dir);
  });

  it('las listas y los mapas vuelven iguales, con las claves en orden', async () => {
    const payload = { zeta: [1, 2.5, null, true, 'á'], b: { d: {}, c: [] }, aa: 'texto "con" comillas \\ y \n', a: -3 };
    await guardar(C.multilingualGuide, { docId: 'mg_prueba', section_key: 'portal', lang_key: 'quc', payload, updated_by: '', updated_at_iso: '', updatedAt: serverTimestamp() });
    const leido = (await leer(C.multilingualGuide, 'mg_prueba'))?.payload as object;
    assert.deepStrictEqual(leido, payload);
    assert.deepEqual(Object.keys(leido), ['a', 'aa', 'b', 'zeta']);
  });

  it('distingue un campo ausente de uno vacío, y `set` reemplaza el documento completo', async () => {
    await guardar(C.vehiculos, vehiculo('O-901AAA', { vehicle_type: '', unidad_ejecutora: 'Dirección' }));
    const completo = await leer(C.vehiculos, 'veh_O-901AAA');
    assert.equal(completo?.vehicle_type, '');
    await guardar(C.vehiculos, vehiculo('O-901AAA'));
    const reemplazado = await leer(C.vehiculos, 'veh_O-901AAA');
    assert.ok(reemplazado && !('vehicle_type' in reemplazado) && !('unidad_ejecutora' in reemplazado));
  });

  it('un documento que no existe es undefined', async () => {
    const s = await getDoc(doc(db, C.canales, 'canal_no'));
    assert.deepEqual([s.exists(), s.data()], [false, undefined]);
  });

  it('serverTimestamp es la misma hora en toda la transacción, en milisegundos', async () => {
    const antes = Date.now();
    await runTransaction(db, async (t) => {
      await t.get(doc(db, C.canales, 'canal_910'));
      t.set(doc(db, C.canales, 'canal_910'), canal(910)).set(doc(db, C.canales, 'canal_911'), canal(911));
    });
    const [a, b] = await Promise.all([leer(C.canales, 'canal_910'), leer(C.canales, 'canal_911')]);
    const ms = (a?.updatedAt as Timestamp).toMillis();
    assert.equal(ms, (b?.updatedAt as Timestamp).toMillis());
    assert.ok(Math.abs(ms - antes) < 5000);
    const { rows } = await bd.query<{ us: number }>("SELECT (extract(microseconds FROM updated_at)::integer % 1000) AS us FROM pia_canales_integridad WHERE doc_id = 'canal_910'");
    assert.equal(rows[0]?.us, 0);
  });
});

describe('lo que no se puede guardar tal cual se rechaza', () => {
  const casos: [string, string, DocumentData][] = [
    ['un campo desconocido', C.canales, canal(920, { chasis: 'X' })],
    ['un campo obligatorio ausente', C.canales, (({ correo: _, ...d }) => d)(canal(920))],
    ['null', C.canales, canal(920, { correo: null })],
    ['null en un campo opcional', C.vehiculos, vehiculo('O-920AAA', { vehicle_type: null })],
    ['undefined', C.vehiculos, vehiculo('O-920AAA', { vehicle_type: undefined })],
    ['un número donde va texto', C.canales, canal(920, { telefono: 22305000 })],
    ['un texto donde va un número', C.canales, canal(920, { canales: '1' })],
    ['un decimal donde va un entero', C.canales, canal(920, { canales: 1.5 })],
    ['un entero fuera del tipo de la columna', C.canales, canal(920, { canales: 5_000_000_000 })],
    ['medio par sustituto', C.canales, canal(920, { institucion: 'abc\ud83d' })],
    ['el carácter nulo', C.canales, canal(920, { institucion: 'abc\0' })],
    ['undefined dentro de una lista', C.riesgoCiclos, { docId: 'ciclo_9', anio: '9', estado_recoleccion: 'x', fecha_actualizacion: '', ribbon_stats: [undefined], updatedAt: serverTimestamp() }],
    ['una fecha dentro de una lista', C.riesgoCiclos, { docId: 'ciclo_9', anio: '9', estado_recoleccion: 'x', fecha_actualizacion: '', ribbon_stats: [new Date()], updatedAt: serverTimestamp() }],
    ['un docId distinto del identificador', C.canales, canal(920, { docId: 'canal_921' })]
  ];
  for (const [nombre, coleccion, datos] of casos) {
    it(nombre, async () => {
      const id = coleccion === C.vehiculos ? 'veh_O-920AAA' : coleccion === C.riesgoCiclos ? 'ciclo_9' : 'canal_920';
      await assert.rejects(setDoc(doc(db, coleccion, id), datos), conCodigo('validacion'));
      assert.equal(await leer(coleccion, id), undefined);
    });
  }

  it('una colección o un campo de consulta fuera del catálogo', async () => {
    await assert.rejects(getDoc(doc(db, 'pia_cuentas', 'x')), /no está en el catálogo/);
    await assert.rejects(getDocs(query(collection(db, C.canales), where('correo"; --', '==', 'x'))), /no está en el catálogo/);
    await assert.rejects(getDocs(query(collection(db, C.canales), where('constructor', '==', 'x'))), /no está en el catálogo/);
  });
});

describe('restricciones de la base -> ErrorDatos', () => {
  const rechaza = (coleccion: string, d: DocumentData, codigo: CodigoError = 'validacion') => assert.rejects(guardar(coleccion, d), (err) => {
    assert.ok(conCodigo(codigo)(err), String(err));
    // El mensaje es para el operador: sin nombres de tablas, restricciones ni valores.
    assert.doesNotMatch((err as Error).message, /pia_|constraint|_check|violates/);
    assert.ok((err as Error).cause instanceof Error);
    return true;
  });
  it('largo, valores permitidos, rango y formato', async () => {
    await rechaza(C.canales, canal(930, { institucion: '' }));
    await rechaza(C.canales, canal(930, { institucion: 'x'.repeat(301) }));
    await rechaza(C.canales, canal(930, { tipo: 'Otro' }));
    await rechaza(C.canales, canal(930, { canales: 501 }));
    await rechaza(C.canales, canal(930, { formulario: 'https://www.minfin.g\u043eb.gt' })); // «о» cirílica
    await rechaza(C.canales, canal(930, { direccion: 'zona\u200b 1' }));
    await rechaza(C.vehiculos, vehiculo('O-12', {}));
    await rechaza(C.vehiculos, vehiculo('O-930AAA', { year: 1800 }));
    await rechaza(C.riesgoFrecuentes, { docId: 'rfrec_9', orden: 0, icono: '', texto: '', descripcion_breve: '', detalle_completo: '', fuente: '', categoria: '', updatedAt: serverTimestamp() });
  });
  it('en el límite exacto sí se guarda, contando caracteres y no bytes', async () => {
    await guardar(C.canales, canal(931, { institucion: 'ñ'.repeat(300), canales: 500, telefono: '2230-5000 extensión 1–5' }));
  });
  it('los textos traducidos: etiquetas permitidas, marcadores y claves', async () => {
    const texto = (clave: string, valor: string): DocumentData => ({
      docId: `quc.comun.${clave}`, idioma: 'quc', espacio: 'comun', clave, valor, estado: 'borrador', hash_es: '1a2b', updated_by: 'ana@pia.test',
      updated_at_iso: '2026-12-22T10:00:00.000Z', updatedAt: serverTimestamp()
    });
    await guardar(COLECCION_TEXTOS_I18N, texto('menu.abrir año', '<b>Uk\u02bcux</b> {total, plural, one {#} other {#}}'));
    await rechaza(COLECCION_TEXTOS_I18N, texto('menu.a', '<script>x</script>'));
    await rechaza(COLECCION_TEXTOS_I18N, texto('menu.a', ' \n '));
    await rechaza(COLECCION_TEXTOS_I18N, texto('menu.__proto__', 'x'));
    await rechaza(COLECCION_TEXTOS_I18N, { ...texto('menu.a', 'x'), docId: 'quc.comun.menu.b' });
  });
  it('un vehículo sin institución se guarda; con una que no existe, no', async () => {
    await guardar(C.vehiculos, vehiculo('O-932AAA'));
    await rechaza(C.vehiculos, vehiculo('O-933AAA', { fk_institucion_doc_id: 'vinst_no_existe' }));
  });
  it('dos entradas de bitácora con el mismo identificador: duplicado', async () => {
    const e = entrada();
    await guardar(C.auditLogs, e);
    await rechaza(C.auditLogs, e, 'duplicado');
  });
  it('los contadores admiten sus dos formas, no una mezcla', async () => {
    await guardar(COLECCION_CONTADORES, { docId: 'usuarios', siguiente_operador: 3, updatedAt: serverTimestamp() });
    await guardar(COLECCION_CONTADORES, { docId: 'altas_u1', marcas: [Date.now()], updatedAt: serverTimestamp() });
    await rechaza(COLECCION_CONTADORES, { docId: 'x', updatedAt: serverTimestamp() });
  });
  it('sin base: sin-conexion', async () => {
    const cerrada = crearPool('postgres://pia@127.0.0.1:1/nada');
    const sinBase = (err: unknown) => conCodigo('sin-conexion')(err) && (err as Error).message === MENSAJES.sinBase;
    await assert.rejects(getDoc(doc(crearBaseDocumentos(cerrada), C.canales, 'x')), sinBase);
    await assert.rejects(runTransaction(crearBaseDocumentos(cerrada), () => Promise.resolve(1)), sinBase);
    await cerrada.end();
  });
});

// ---------------------------------------------------------------------------
// Consultas: se comparan con esta versión en memoria de la semántica de Firestore
// ---------------------------------------------------------------------------

type Fila = { id: string; datos: DocumentData };
function comparar(a: unknown, b: unknown): number {
  if (a instanceof Timestamp && b instanceof Timestamp) return a.toMillis() - b.toMillis();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  assert.ok(typeof a === 'string' && typeof b === 'string');
  return Buffer.compare(Buffer.from(a), Buffer.from(b)); // por bytes UTF-8, como Firestore
}

function enMemoria(filas: readonly Fila[], restricciones: readonly QueryConstraint[]): string[] {
  const valor = (f: Fila, campo: string) => (campo === documentId() ? f.id : f.datos[campo]);
  const orden: { campo: string; signo: number }[] = [];
  for (const r of restricciones) if (r.tipo === 'orderBy') orden.push({ campo: r.campo, signo: r.direccion === 'desc' ? -1 : 1 });
  for (const r of restricciones) {
    if (r.tipo === 'where' && (r.operador === '<' || r.operador === '>=') && !orden.length) orden.push({ campo: r.campo, signo: 1 });
  }
  if (!orden.some((o) => o.campo === documentId())) orden.push({ campo: documentId(), signo: orden.at(-1)?.signo ?? 1 });
  const contraCursor = (f: Fila, valores: readonly unknown[]) => {
    for (const [i, v] of valores.entries()) {
      const o = orden[i];
      assert.ok(o);
      const c = comparar(valor(f, o.campo), v) * o.signo;
      if (c) return c;
    }
    return 0;
  };
  let salida = filas.filter((f) => restricciones.every((r) => {
    switch (r.tipo) {
      case 'where': {
        const v = valor(f, r.campo);
        if (v === undefined) return false;
        if (r.operador === 'in') return (r.valor as unknown[]).some((x) => comparar(v, x) === 0);
        const c = comparar(v, r.valor);
        return r.operador === '==' ? c === 0 : r.operador === '<' ? c < 0 : c >= 0;
      }
      case 'startAt': return contraCursor(f, r.valores) >= 0;
      case 'startAfter': return contraCursor(f, r.valores) > 0;
      case 'endBefore': return contraCursor(f, r.valores) < 0;
      case 'orderBy': case 'limit': return true;
    }
  }));
  salida = salida.sort((a, b) => {
    for (const o of orden) {
      const c = comparar(valor(a, o.campo), valor(b, o.campo)) * o.signo;
      if (c) return c;
    }
    return 0;
  });
  for (const r of restricciones) if (r.tipo === 'limit') salida = salida.slice(0, r.n);
  return salida.map((f) => f.id);
}

describe('consultas (todas las formas que usa el motor)', () => {
  const HORAS = [1000, 2000, 2000, 2000, 3000, 3000, 4000, 5000].map((s) => Timestamp.fromMillis(1_790_000_000_000 + s * 1000));
  const hora = (i: number) => HORAS[i % HORAS.length] ?? HORAS[0];
  const conjuntos = new Map<string, Fila[]>();

  before(async () => {
    await bd.query('TRUNCATE pia_vehiculos, pia_vehiculos_instituciones, pia_audit_logs, pia_users_roles, pia_textos_i18n CASCADE');
    const instituciones = ['vinst_1', 'vinst_10', 'vinst_2', 'vinst_A', 'vinst_a', 'vinst__', 'vinst_-'].map(institucion);
    const placas = ['O-001BBB', 'O-010BBB', 'O-100BBB', 'O-1001', 'O-100', 'MO-001BBB', 'M-001BBB', 'P-999ZZZ', 'O-001BBC', 'O-0011', 'MI-123', 'C-500ABC'];
    const datos: [string, DocumentData[]][] = [
      [C.vehiculosInstituciones, instituciones],
      [C.vehiculos, placas.map((p, i) => vehiculo(p, { fk_institucion_doc_id: ['vinst_1', 'vinst_10', ''][i % 3] }))],
      [C.auditLogs, Array.from({ length: 24 }, (_, i) => entrada({
        module: ['canales', 'usuarios', 'sesion'][i % 3], action: ['CREACIÓN', 'EDICIÓN'][i % 2], user_email: ['ana@pia.test', 'Beto@pia.test'][i % 4 === 0 ? 1 : 0], updatedAt: hora(i)
      }))],
      [C.usersRoles, ['b', 'a', 'Z', '_x', '-y'].map((uid, i) => ({
        docId: uid, email: `${uid}@pia.test`, display_name: uid, role: 'admin', modules: [], status: 'active', operator_index: i + 1, updated_at_iso: '', updatedAt: serverTimestamp()
      }))],
      [COLECCION_TEXTOS_I18N, ['ñu', 'nu', 'zeta', 'Ab', 'a_b', 'ab', 'ä'].map((clave) => ({
        docId: `quc.comun.${clave}`, idioma: 'quc', espacio: 'comun', clave, valor: 'x', estado: 'borrador', hash_es: '1', updated_by: '', updated_at_iso: '2026-12-22T10:00:00Z', updatedAt: serverTimestamp()
      }))]
    ];
    await transaccionConSql(bd, (t) => {
      for (const [coleccion, docs] of datos) for (const d of docs) t.escribir(coleccion, String(d.docId), d);
      return Promise.resolve();
    });
    for (const [coleccion] of datos) conjuntos.set(coleccion, (await leerColeccion(bd, coleccion)).map((d) => ({ id: String(d.docId), datos: d })));
  });

  const id = documentId();
  const T = (i: number) => hora(i);
  const casos: [string, string, QueryConstraint[]][] = [
    ['listado completo por identificador', C.vehiculosInstituciones, [orderBy(id), limit(500)]],
    ['identificadores con acentos y mayúsculas: por bytes', COLECCION_TEXTOS_I18N, [orderBy(id), limit(500)]],
    ['página siguiente (startAfter)', C.vehiculos, [orderBy(id), limit(4), startAfter('veh_MO-001BBB')]],
    ['startAfter de un identificador que ya no existe', C.vehiculos, [orderBy(id), limit(4), startAfter('veh_N')]],
    ['filtro por igualdad y página', C.vehiculos, [where('fk_institucion_doc_id', '==', 'vinst_1'), orderBy(id), limit(2), startAfter('veh_C-500ABC')]],
    ['filtro por valor vacío', C.vehiculos, [where('fk_institucion_doc_id', '==', ''), orderBy(id), limit(500)]],
    ['rango de identificadores (conteo por letra)', C.vehiculos, [orderBy(id), startAt('veh_O-'), endBefore('veh_O-\uf8ff'), limit(500)]],
    ['rango con filtro', C.vehiculos, [where('fk_institucion_doc_id', '==', 'vinst_10'), orderBy(id), startAt('veh_O-0'), endBefore('veh_O-1'), limit(500)]],
    ['rango vacío', C.vehiculos, [orderBy(id), startAt('veh_X-'), endBefore('veh_X-\uf8ff'), limit(500)]],
    ['búsqueda por prefijo, página siguiente', C.vehiculos, [orderBy(id), startAfter('veh_O-001BBB'), endBefore('veh_O-\uf8ff'), limit(3)]],
    ['identificadores en una lista', C.vehiculos, [where(id, 'in', ['veh_O-100', 'veh_M-001BBB', 'veh_NO']), limit(30)]],
    ['bitácora: más nuevas primero', C.auditLogs, [orderBy('updatedAt', 'desc'), orderBy(id, 'desc'), limit(10)]],
    ['bitácora: rango de fechas', C.auditLogs, [where('updatedAt', '>=', T(1)), where('updatedAt', '<', T(6)), orderBy('updatedAt', 'desc'), orderBy(id, 'desc'), limit(50)]],
    ['bitácora: página siguiente con dos cursores en un empate', C.auditLogs, [orderBy('updatedAt', 'desc'), orderBy(id, 'desc'), startAfter(T(1), 'audit_020'), limit(5)]],
    ['bitácora: por módulo', C.auditLogs, [where('module', '==', 'canales'), orderBy('updatedAt', 'desc'), orderBy(id, 'desc'), limit(50)]],
    ['bitácora: módulos, acciones y cuenta', C.auditLogs, [
      where('module', 'in', ['canales', 'sesion']), where('action', 'in', ['EDICIÓN', 'NADA']), where('user_email', '==', 'ana@pia.test'),
      where('updatedAt', '>=', T(0)), where('updatedAt', '<', T(7)), orderBy('updatedAt', 'desc'), orderBy(id, 'desc'), limit(500)
    ]],
    ['anteriores a una fecha, la más vieja primero', C.auditLogs, [where('updatedAt', '<', T(4)), orderBy('updatedAt'), limit(7)]],
    ['desigualdad sin orden: ordena por ese campo', C.auditLogs, [where('updatedAt', '>=', T(4))]],
    ['un solo orden descendente: el identificador desempata igual', C.auditLogs, [orderBy('updatedAt', 'desc'), limit(6)]],
    ['sin orden: por identificador', C.usersRoles, [limit(100)]],
    ['endBefore descendente', C.auditLogs, [orderBy('updatedAt', 'desc'), endBefore(T(4))]],
    ['límite cero', C.usersRoles, [limit(0)]]
  ];
  for (const [nombre, coleccion, restricciones] of casos) {
    it(nombre, async () => {
      const esperado = enMemoria(conjuntos.get(coleccion) ?? [], restricciones);
      const q = query(collection(db, coleccion), ...restricciones);
      const { docs } = await getDocs(q);
      assert.deepEqual(docs.map((d) => d.id), esperado);
      assert.equal((await getCount(q)).data().count, esperado.length);
      for (const d of docs) assert.deepStrictEqual(d.data(), conjuntos.get(coleccion)?.find((f) => f.id === d.id)?.datos);
    });
  }

  it('los casos no son triviales', () => {
    const vacios = casos.filter(([, c, r]) => !enMemoria(conjuntos.get(c) ?? [], r).length).map(([nombre]) => nombre);
    assert.deepEqual(vacios, ['rango vacío', 'límite cero']);
  });

  it('un campo opcional ausente no cumple filtros ni sale al ordenar por él', async () => {
    await guardar(C.vehiculos, vehiculo('O-777AAA', { vehicle_type: 'Moto' }));
    const de = async (...r: QueryConstraint[]) => (await getDocs(query(collection(db, C.vehiculos), ...r))).docs.map((d) => d.id);
    assert.deepEqual(await de(where('vehicle_type', '==', 'Moto')), ['veh_O-777AAA']);
    assert.deepEqual(await de(orderBy('vehicle_type')), ['veh_O-777AAA']);
  });

  it('rechaza límites y valores de otro tipo (pueden venir del navegador)', async () => {
    const q = (...r: QueryConstraint[]) => getDocs(query(collection(db, C.vehiculos), ...r));
    for (const malo of [-1, 1.5, NaN, Infinity, '5', null, undefined]) await assert.rejects(q(limit(malo as number)), conCodigo('validacion'));
    for (const malo of [null, undefined, 5, {}, ['a']]) await assert.rejects(q(where('plate', '==', malo)), conCodigo('validacion'));
    await assert.rejects(q(where('plate', 'in', 'O-001BBB')), conCodigo('validacion'));
    await assert.rejects(q(where('updatedAt', '<', '2026-01-01')), conCodigo('validacion'));
    await assert.rejects(q(orderBy(documentId()), startAfter({ '$gt': '' })), conCodigo('validacion'));
  });

  it('usa los índices: la placa, el rango y la página no recorren la tabla', async () => {
    // Con pocas filas PostgreSQL prefiere recorrerla: se le pide el plan que usaría con muchas.
    const cliente = await bd.connect();
    try {
      await cliente.query('SET enable_seqscan = off');
      const plan = async (sql: string) => (await cliente.query<{ 'QUERY PLAN': string }>(`EXPLAIN ${sql}`)).rows.map((r) => r['QUERY PLAN']).join('\n');
      const rango = await plan(`SELECT 1 FROM pia_vehiculos WHERE fk_institucion_doc_id = 'vinst_1' AND ("doc_id" COLLATE "C") >= ('veh_O-') ORDER BY "doc_id" COLLATE "C" LIMIT 9`);
      assert.match(rango, /Index.*pia_vehiculos_fk_institucion_doc_id_doc_id_idx/);
      assert.doesNotMatch(rango, /Sort/);
      const pagina = await plan(`SELECT 1 FROM pia_audit_logs WHERE module = 'canales' AND ("updated_at", "doc_id" COLLATE "C") < (now(), 'x') ORDER BY "updated_at" DESC, "doc_id" COLLATE "C" DESC LIMIT 9`);
      assert.match(pagina, /Index.*pia_audit_logs_module/);
      assert.doesNotMatch(pagina, /Sort/);
    } finally {
      cliente.release(true);
    }
  });
});

describe('transacciones', () => {
  const ref = (id: number) => doc(db, C.canales, `canal_${id}`);

  it('si otra transacción se cruza, se repite con los datos nuevos', async () => {
    await guardar(C.canales, canal(950, { canales: 1 }));
    let vueltas = 0;
    await runTransaction(db, async (t) => {
      vueltas += 1;
      const leido = (await t.get(ref(950))).data();
      if (vueltas === 1) await guardar(C.canales, canal(950, { canales: 10 })); // otro operador guarda en medio
      t.set(ref(950), canal(950, { canales: Number(leido?.canales) + 1 }));
    });
    assert.equal(vueltas, 2);
    assert.equal((await leer(C.canales, 'canal_950'))?.canales, 11);
  });

  it('veinte incrementos simultáneos no pierden ninguno que se haya confirmado', async () => {
    await guardar(C.canales, canal(951, { canales: 0 }));
    const r = await Promise.allSettled(Array.from({ length: 20 }, () => runTransaction(db, async (t) => {
      const leido = (await t.get(ref(951))).data();
      t.set(ref(951), canal(951, { canales: Number(leido?.canales) + 1 }));
    })));
    const hechos = r.filter((x) => x.status === 'fulfilled').length;
    assert.equal((await leer(C.canales, 'canal_951'))?.canales, hechos);
    assert.ok(hechos >= 5, `solo ${hechos} se confirmaron`);
    for (const x of r) if (x.status === 'rejected') assert.ok(conCodigo('conflicto')(x.reason), String(x.reason));
  });

  it('dos transacciones que leen lo mismo y escriben cosas distintas no se contradicen (SERIALIZABLE)', async () => {
    // Regla de ejemplo: al menos uno de los dos debe quedar con protocolo.
    await guardar(C.canales, canal(952, { protocolo_actuacion: true }));
    await guardar(C.canales, canal(953, { protocolo_actuacion: true }));
    const quitar = (propio: number, otro: number) => runTransaction(db, async (t) => {
      const [, b] = await Promise.all([t.get(ref(propio)), t.get(ref(otro))]);
      if (b.data()?.protocolo_actuacion !== true) return;
      t.set(ref(propio), canal(propio, { protocolo_actuacion: false }));
    });
    await Promise.all([quitar(952, 953), quitar(953, 952)]);
    const quedan = [await leer(C.canales, 'canal_952'), await leer(C.canales, 'canal_953')].filter((d) => d?.protocolo_actuacion === true);
    assert.equal(quedan.length, 1);
  });

  it('se rinde al quinto intento con «conflicto» y no guarda nada', async () => {
    await guardar(C.canales, canal(954, { canales: 0 }));
    let vueltas = 0;
    await assert.rejects(runTransaction(db, async (t) => {
      vueltas += 1;
      await t.get(ref(954));
      await guardar(C.canales, canal(954, { canales: vueltas }));
      t.set(ref(954), canal(954, { canales: 400 }));
    }), conCodigo('conflicto'));
    assert.equal(vueltas, 5);
    assert.equal((await leer(C.canales, 'canal_954'))?.canales, 5);
  });

  it('un error de la función deshace todo, no se reintenta y llega sin cambios', async () => {
    let vueltas = 0;
    const propio = new Error('propio');
    await assert.rejects(transaccionConSql(panel, async (t, sql) => {
      vueltas += 1;
      await sql.query("DELETE FROM pia_canales_integridad WHERE doc_id = 'canal_954'");
      t.escribir(C.canales, 'canal_955', canal(955));
      throw propio;
    }), (err) => err === propio);
    assert.equal(vueltas, 1);
    assert.equal(await leer(C.canales, 'canal_955'), undefined);
    assert.ok(await leer(C.canales, 'canal_954'));
  });

  it('si una escritura no cumple, ninguna se guarda', async () => {
    await assert.rejects(runTransaction(db, (t) => {
      t.set(ref(956), canal(956)).set(ref(957), canal(957, { tipo: 'x' }));
      return Promise.resolve();
    }), conCodigo('validacion'));
    assert.equal(await leer(C.canales, 'canal_956'), undefined);
  });

  it('un error de la base que la función se tragó no pasa por guardado', async () => {
    await assert.rejects(transaccionConSql(panel, async (t, sql) => {
      await sql.query('SELECT 1/0').catch(() => undefined);
      t.escribir(C.canales, 'canal_958', canal(958));
    }));
    await assert.rejects(transaccionConSql(panel, async (_t, sql) => { await sql.query('SELECT 1/0').catch(() => undefined); }), /deshizo la transacción/);
    assert.equal(await leer(C.canales, 'canal_958'), undefined);
  });

  it('padres e hijos en cualquier orden; borrar un padre con hijos falla, con todos juntos no', async () => {
    const enlace = (dir: string): DocumentData => ({ docId: 'enlace_960', fk_directorio_doc_id: dir, directorio_id: 960, tipo_enlace: 'oficio', url: 'https://x.gob.gt', orden: 0, updatedAt: serverTimestamp() });
    const base = (await leer(C.directorio, 'dir_900')) ?? {};
    const refEnlace = doc(db, C.directorioEnlaces, 'enlace_960');
    const refDir = doc(db, C.directorio, 'dir_960');
    await runTransaction(db, (t) => { t.set(refEnlace, enlace('dir_960')).set(refDir, { ...base, docId: 'dir_960', id: 960 }); return Promise.resolve(); });
    await assert.rejects(runTransaction(db, (t) => { t.delete(refDir); return Promise.resolve(); }), conCodigo('validacion'));
    await runTransaction(db, (t) => { t.delete(refDir).delete(refEnlace); return Promise.resolve(); });
    assert.equal(await leer(C.directorio, 'dir_960'), undefined);
  });

  it('las escrituras se aplican en el orden en que se pidieron', async () => {
    const pendiente = doc(db, COLECCION_PUBLICACION_PENDIENTE, 'canales');
    const marca = (por: string): DocumentData => ({ docId: 'canales', marcado_por: por, updatedAt: serverTimestamp() });
    await runTransaction(db, (t) => { t.set(pendiente, marca('a')).delete(pendiente).set(pendiente, marca('b')); return Promise.resolve(); });
    assert.equal((await getDoc(pendiente)).data()?.marcado_por, 'b');
  });

  it('actualizar un usuario no borra su cuenta de acceso; borrarlo, sí', async () => {
    const usuario: DocumentData = { docId: 'uid970', email: 'e@pia.test', display_name: 'E', role: 'admin', modules: [], status: 'active', operator_index: 7, updated_at_iso: '', updatedAt: serverTimestamp() };
    const cuentas = async () => (await bd.query("SELECT 1 FROM pia_cuentas WHERE uid = 'uid970'")).rowCount;
    await transaccionConSql(panel, async (t, sql) => {
      // La cuenta se inserta antes que el rol: la llave foránea espera al final.
      await sql.query("INSERT INTO pia_cuentas (uid, correo) VALUES ('uid970', 'e@pia.test')");
      await sql.query("INSERT INTO pia_sesiones (token_hash, uid, vence) VALUES (sha256('x'), 'uid970', now())");
      t.escribir(C.usersRoles, 'uid970', usuario);
    });
    await guardar(C.usersRoles, { ...usuario, status: 'inactive' });
    assert.equal(await cuentas(), 1);
    await runTransaction(db, (t) => { t.delete(doc(db, C.usersRoles, 'uid970')); return Promise.resolve(); });
    assert.equal(await cuentas(), 0);
    assert.equal((await bd.query('SELECT 1 FROM pia_sesiones')).rowCount, 0);
  });

  it('si la conexión se corta a la mitad: sin-conexion, y el pool sigue sirviendo', async () => {
    await assert.rejects(transaccionConSql(panel, async (t, sql) => {
      const { rows } = await sql.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      await bd.query('SELECT pg_terminate_backend($1)', [rows[0]?.pid]);
      t.escribir(C.canales, 'canal_980', canal(980));
    }), conCodigo('sin-conexion'));
    assert.equal(await leer(C.canales, 'canal_980'), undefined);
  });
});

describe('permisos con el usuario real de cada servidor', () => {
  const denegado = { code: '42501' };
  it('el panel no puede cambiar ni borrar la bitácora ni las marcas de depuración', async () => {
    await guardar(C.auditLogs, entrada());
    for (const sql of ["UPDATE pia_audit_logs SET details = 'x'", 'DELETE FROM pia_audit_logs', 'TRUNCATE pia_audit_logs', 'DELETE FROM pia_visitas_depuraciones', "UPDATE pia_visitas_depuraciones SET por = 'x'", 'ALTER TABLE pia_audit_logs DISABLE TRIGGER ALL']) {
      await assert.rejects(panel.query(sql), denegado, sql);
    }
  });
  it('el sitio público consulta una placa y un paquete, y nada más', async () => {
    const publico = poolDeGrupo('pia_lectura_publica');
    try {
      const lectura = crearBaseDocumentos(publico);
      await guardar(C.vehiculos, vehiculo('O-990AAA'));
      assert.equal((await getDoc(doc(lectura, C.vehiculos, 'veh_O-990AAA'))).data()?.plate, 'O-990AAA');
      assert.equal((await getDoc(doc(lectura, 'published_data', 'canales'))).exists(), true);
      for (const tabla of ['pia_cuentas', 'pia_sesiones', 'pia_enlaces_contrasena', 'pia_audit_logs', 'pia_users_roles', 'pia_visitas', 'pia_contadores', 'pia_canales_integridad', 'pia_vehiculos_instituciones', 'pia_migraciones']) {
        await assert.rejects(publico.query(`SELECT 1 FROM ${tabla}`), denegado, tabla);
      }
      await assert.rejects(publico.query('SELECT institucion_ref FROM pia_vehiculos'), denegado);
      for (const sql of ["UPDATE pia_vehiculos SET color = 'x'", 'DELETE FROM pia_vehiculos', 'DELETE FROM pia_paquetes_publicados']) await assert.rejects(publico.query(sql), denegado, sql);
      await assert.rejects(setDoc(doc(lectura, C.vehiculos, 'veh_O-991AAA'), vehiculo('O-991AAA')), denegado);
    } finally {
      await publico.end();
    }
  });
});
