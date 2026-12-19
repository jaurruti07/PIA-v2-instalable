// scripts/firebase/cargar-vehiculos.mjs
// Carga la flota real en `pia_vehiculos` desde la exportación pública de la base de vehículos
// (salida/vehiculos_publicos.json, generada por scripts/exportar_publico.py en el espacio de trabajo),
// y regenera el paquete público `published_data/vehiculos_instituciones` con el total por institución.
//
// SEGURIDAD: igual que seed.mjs, solo corre contra el EMULADOR (FIRESTORE_EMULATOR_HOST), salvo que
// se pase explícitamente `--project <id> --produccion`.
//
// Uso:
//   npm run cargar:vehiculos -- <ruta/vehiculos_publicos.json> [--reemplazar]
//   npx tsx scripts/firebase/cargar-vehiculos.mjs <ruta> --project <id> --produccion [--reemplazar]
//
//   --reemplazar   borra antes TODOS los documentos de pia_vehiculos (p. ej. los de demostración).
//
// Qué se publica: placa, tipo de placa, institución, tipo de institución, marca, línea (model),
// año (si el modelo es un año de 4 dígitos entre 1900 y 2100; si no, 0), color, tipo de vehículo y
// unidad ejecutora. Las banderas de revisión solo se cuentan: no se escriben en Firestore.
// Nada se recorta: un valor más largo de lo que permiten las reglas deja la fila fuera y se cuenta.
// Es idempotente: volver a correrlo sobrescribe los mismos documentos (ID = veh_{PLACA}).

import fs from 'node:fs';
import path from 'node:path';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { normalizePlate } from '@pia/datos';
import {
  COLECCIONES, contarVehiculosPorInstitucion, docsACatalogo, paqueteADoc, vehiculoADoc
} from '@pia/datos/admin';

// ----------------------------------------------------------------------------
// Argumentos y modo de ejecución
// ----------------------------------------------------------------------------
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
};

function fail(msg) {
  console.error(`\n[cargar-vehiculos] ERROR: ${msg}\n`);
  process.exit(1);
}

const firestoreEmu = process.env.FIRESTORE_EMULATOR_HOST || '';
const produccion = flag('--produccion');
const projectArg = option('--project');
const reemplazar = flag('--reemplazar');
const archivo = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--project');

if (!archivo) fail('Falta la ruta del archivo exportado (vehiculos_publicos.json).');

let mode;
let projectId;
if (produccion) {
  if (!projectArg) fail('--produccion exige también --project <id>.');
  if (firestoreEmu) fail('--produccion no se puede combinar con FIRESTORE_EMULATOR_HOST.');
  mode = 'produccion';
  projectId = projectArg;
} else {
  if (!firestoreEmu) fail('FIRESTORE_EMULATOR_HOST no está definida. Este script solo escribe en el emulador (use `npm run cargar:vehiculos`), o pase `--project <id> --produccion` a propósito.');
  mode = 'emulador';
  projectId = projectArg || process.env.GCLOUD_PROJECT || 'demo-pia';
  if (!projectId.startsWith('demo-')) console.warn(`[cargar-vehiculos] Aviso: el proyecto del emulador "${projectId}" no empieza con "demo-".`);
}

const exportacion = JSON.parse(fs.readFileSync(path.resolve(archivo), 'utf8'));
if (!Array.isArray(exportacion?.vehiculos) || !Array.isArray(exportacion?.instituciones) || !exportacion?.generado) {
  fail('El archivo no tiene la forma esperada { generado, instituciones, vehiculos }.');
}

// ----------------------------------------------------------------------------
// Límites de las reglas (firestore.rules, isValidPiaVehiculos). Mantener iguales.
// ----------------------------------------------------------------------------
const MAX = {
  plate_type: 40, department: 300, tipo_inst: 160, brand: 120, model: 120, color: 80,
  authorized_use: 300, vehicle_type: 120, unidad_ejecutora: 300, last_update: 60, fk_institucion_doc_id: 128
};
const CAMPOS = ['docId', 'fk_institucion_doc_id', 'plate', 'plate_type', 'department', 'tipo_inst', 'brand', 'model',
  'color', 'year', 'authorized_use', 'vehicle_type', 'unidad_ejecutora', 'last_update'];
const PLACA_REGLAS = /^[A-Z]{1,3}-(?:[0-9]{3}[A-Z]{3}|[0-9]{3,6})$/;
const ID_REGLAS = /^[a-zA-Z0-9_-]{1,128}$/;

/** Lista de incumplimientos del documento frente al validador de las reglas ([] si cumple). */
function incumplimientosReglas(d) {
  const out = [];
  const keys = Object.keys(d);
  if (keys.length !== CAMPOS.length || !CAMPOS.every(k => keys.includes(k))) out.push('campos');
  if (!ID_REGLAS.test(d.docId)) out.push('docId');
  if (typeof d.plate !== 'string' || !PLACA_REGLAS.test(d.plate) || d.docId !== `veh_${d.plate}`) out.push('plate');
  if (d.fk_institucion_doc_id !== '' && !ID_REGLAS.test(d.fk_institucion_doc_id)) out.push('fk_institucion_doc_id');
  if (typeof d.department !== 'string' || d.department.length < 1) out.push('department');
  for (const [k, max] of Object.entries(MAX)) {
    if (typeof d[k] !== 'string' || d[k].length > max) out.push(k);
  }
  if (!Number.isInteger(d.year) || !(d.year === 0 || (d.year >= 1900 && d.year <= 2100))) out.push('year');
  return out;
}

// ----------------------------------------------------------------------------
// Emparejamiento de instituciones: sigla normalizada, luego nombre normalizado. Sin adivinar.
// ----------------------------------------------------------------------------
const plano = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
  .replace(/[^A-Z0-9]+/g, ' ').trim();
const siglaNorm = (s) => plano(s).replace(/ /g, '');

/** Nombre normalizado y, si termina con su propia sigla («... -MAGA-»), también sin ella. */
function variantesNombre(nombre, sigla) {
  const n = plano(nombre);
  const s = plano(sigla);
  const out = [n];
  if (s && n.endsWith(` ${s}`)) out.push(n.slice(0, -s.length - 1).trim());
  return out;
}

function emparejar(instExport, catalogo) {
  const porSigla = new Map();
  const porNombre = new Map();
  for (const c of catalogo) {
    const s = siglaNorm(c.siglas);
    if (s) porSigla.set(s, porSigla.has(s) ? null : c); // null = sigla repetida en el catálogo: no se usa
    for (const v of variantesNombre(c.nombre, c.siglas)) porNombre.set(v, porNombre.has(v) && porNombre.get(v) !== c ? null : c);
  }
  const res = new Map();
  for (const i of instExport) {
    let c = porSigla.get(siglaNorm(i.sigla));
    let criterio = c ? 'sigla' : '';
    if (!c) {
      c = variantesNombre(i.nombre, i.sigla).map(v => porNombre.get(v)).find(Boolean) || null;
      criterio = c ? 'nombre' : '';
    }
    res.set(i.sigla, { inst: i, cat: c || null, criterio });
  }
  return res;
}

// ----------------------------------------------------------------------------
// Conexión y lectura del catálogo del portal
// ----------------------------------------------------------------------------
const app = initializeApp({ projectId });
const db = getFirestore(app);
const COL = COLECCIONES.vehiculos;

const catSnap = await db.collection(COLECCIONES.vehiculosInstituciones).get();
const catalogo = catSnap.docs.map(d => ({ ...d.data(), docId: d.id }));
if (!catalogo.length) fail(`${COLECCIONES.vehiculosInstituciones} está vacía: cargue primero el catálogo (npm run seed).`);

const match = emparejar(exportacion.instituciones, catalogo);

// ----------------------------------------------------------------------------
// Construcción de los documentos
// ----------------------------------------------------------------------------
const omitidos = {};
const omitir = (motivo) => { omitidos[motivo] = (omitidos[motivo] || 0) + 1; };
const porTipo = {};
const banderas = {};
const porInstitucion = {}; // sigla -> vehículos cargados
let vinculados = 0;
let sinVincular = 0;
const docs = new Map();
const lastUpdate = String(exportacion.generado);

for (const v of exportacion.vehiculos) {
  for (const b of v.banderas || []) banderas[b] = (banderas[b] || 0) + 1;
  const plate = String(v.placa ?? '');
  if (!plate || normalizePlate(plate) !== plate) { omitir('placa_no_canonica_en_portal'); continue; }
  if (docs.has(plate)) { omitir('placa_repetida_en_exportacion'); continue; }
  const m = match.get(v.institucion_sigla);
  if (!m) { omitir('institucion_no_esta_en_la_exportacion'); continue; }
  const anio = /^\d{4}$/.test(String(v.modelo ?? '').trim()) ? Number(String(v.modelo).trim()) : 0;
  const crudo = {
    fk_institucion_doc_id: m.cat ? m.cat.docId : '',
    plate,
    plate_type: v.tipo_placa ?? '',
    department: m.cat ? m.cat.nombre : (v.institucion_nombre ?? ''),
    tipo_inst: v.institucion_tipo ?? '',
    brand: v.marca ?? '',
    model: v.linea ?? '',
    color: v.color ?? '',
    year: anio >= 1900 && anio <= 2100 ? anio : 0,
    authorized_use: '', // sin fuente todavía
    vehicle_type: v.tipo_vehiculo ?? '',
    unidad_ejecutora: v.unidad_ejecutora ?? '',
    last_update: lastUpdate
  };
  // Sin recortes: si algo excede el límite de las reglas, la fila queda fuera.
  const largo = Object.entries(MAX).find(([k, max]) => typeof crudo[k] === 'string' && crudo[k].length > max);
  if (largo) { omitir(`excede_longitud_${largo[0]}`); continue; }
  if (!crudo.department) { omitir('sin_institucion'); continue; }

  const d = vehiculoADoc({
    plate: crudo.plate, plateType: crudo.plate_type, department: crudo.department, tipoInst: crudo.tipo_inst,
    brand: crudo.brand, model: crudo.model, color: crudo.color, year: crudo.year, authorizedUse: crudo.authorized_use,
    vehicleType: crudo.vehicle_type, unidadEjecutora: crudo.unidad_ejecutora, lastUpdate: crudo.last_update,
    fk_institucion_doc_id: crudo.fk_institucion_doc_id
  });
  // vehiculoADoc no debe haber cambiado nada (ni recortado ni normalizado distinto).
  const distinto = d && Object.keys(crudo).find(k => d.data[k] !== crudo[k]);
  if (!d || distinto) { omitir(`modelo_cambio_${distinto || 'placa'}`); continue; }
  const malos = incumplimientosReglas(d.data);
  if (malos.length) { omitir(`no_cumple_reglas_${malos.join('+')}`); continue; }

  docs.set(plate, d);
  porTipo[crudo.plate_type || '(sin tipo)'] = (porTipo[crudo.plate_type || '(sin tipo)'] || 0) + 1;
  porInstitucion[v.institucion_sigla] = (porInstitucion[v.institucion_sigla] || 0) + 1;
  if (crudo.fk_institucion_doc_id) vinculados++; else sinVincular++;
}

// ----------------------------------------------------------------------------
// Resumen previo y tabla de emparejamiento
// ----------------------------------------------------------------------------
console.log('\n=== Carga de la flota real en pia_vehiculos ===');
console.log(`Modo:       ${mode === 'emulador' ? `EMULADOR (Firestore ${firestoreEmu})` : 'PRODUCCIÓN (proyecto real)'}`);
console.log(`Proyecto:   ${projectId}   Base de datos: (default)`);
console.log(`Archivo:    ${archivo} (generado ${exportacion.generado})`);
if (reemplazar) console.log('Reemplazo:  se BORRARÁN antes todos los documentos de pia_vehiculos.');

console.log('\nEmparejamiento de instituciones (base de vehículos -> catálogo del portal):');
console.log(`  ${'sigla'.padEnd(16)} ${'criterio'.padEnd(8)} ${'veh.'.padStart(5)}  institución en el portal`);
const filas = [...match.values()].sort((a, b) => a.inst.sigla.localeCompare(b.inst.sigla, 'es'));
for (const f of filas) {
  const n = porInstitucion[f.inst.sigla] || 0;
  console.log(`  ${f.inst.sigla.padEnd(16)} ${(f.criterio || '—').padEnd(8)} ${String(n).padStart(5)}  ${f.cat ? f.cat.nombre : '(SIN PAREJA) ' + f.inst.nombre}`);
}
const sinPareja = filas.filter(f => !f.cat);
console.log(`\nInstituciones sin pareja en el catálogo: ${sinPareja.length}` +
  (sinPareja.length ? ' (sus vehículos se cargan con fk_institucion_doc_id vacío; corregir el catálogo):' : '.'));
for (const f of sinPareja) console.log(`  - ${f.inst.sigla}: ${f.inst.nombre} (${porInstitucion[f.inst.sigla] || 0} vehículos)`);
const usadas = new Set(filas.filter(f => f.cat).map(f => f.cat.docId));
const repetidas = filas.filter(f => f.cat).map(f => f.cat.docId).filter((id, i, a) => a.indexOf(id) !== i);
if (repetidas.length) console.log(`AVISO: varias instituciones de la base apuntan a la misma del catálogo: ${[...new Set(repetidas)].join(', ')}`);
const catalogoSinFlota = catalogo.filter(c => !usadas.has(c.docId));
console.log(`Instituciones del catálogo sin vehículos en la exportación: ${catalogoSinFlota.length}` +
  (catalogoSinFlota.length ? ` (${catalogoSinFlota.map(c => c.siglas || c.nombre).join(', ')})` : ''));

// ----------------------------------------------------------------------------
// Escritura
// ----------------------------------------------------------------------------
async function borrarColeccion(nombre) {
  const snap = await db.collection(nombre).select().get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    for (const d of snap.docs.slice(i, i + 400)) batch.delete(d.ref);
    await batch.commit();
  }
  return snap.size;
}

async function escribir(lista) {
  for (let i = 0; i < lista.length; i += 400) {
    const batch = db.batch();
    for (const d of lista.slice(i, i + 400)) {
      batch.set(db.collection(d.collection).doc(d.id), { ...d.data, updatedAt: FieldValue.serverTimestamp() });
    }
    await batch.commit();
  }
}

/** Regenera published_data/vehiculos_instituciones con el total actual por institución (sin la flota). */
async function regenerarPaquete() {
  const [insts, crits, docsPub, flota] = await Promise.all([
    db.collection(COLECCIONES.vehiculosInstituciones).get(),
    db.collection(COLECCIONES.vehiculosCriterios).get(),
    db.collection(COLECCIONES.vehiculosDocumentos).get(),
    db.collection(COL).select('fk_institucion_doc_id').get()
  ]);
  const data = (s) => s.docs.map(d => d.data());
  const counts = contarVehiculosPorInstitucion(data(flota));
  const payload = { catalogInstituciones: docsACatalogo(data(insts), data(crits), data(docsPub), counts) };
  await escribir([paqueteADoc('vehiculos_instituciones', payload)]);
  return { totalFlota: flota.size, sumaTotales: payload.catalogInstituciones.reduce((n, i) => n + (i.totalVehiculos || 0), 0) };
}

try {
  let borrados = 0;
  if (reemplazar) borrados = await borrarColeccion(COL);
  await escribir([...docs.values()]);
  const paquete = await regenerarPaquete();

  const totalOmitidos = Object.values(omitidos).reduce((a, b) => a + b, 0);
  console.log('\n=== Totales ===');
  console.log(`Leídos del archivo:          ${exportacion.vehiculos.length}`);
  if (reemplazar) console.log(`Borrados antes de cargar:    ${borrados}`);
  console.log(`Cargados:                    ${docs.size}`);
  console.log(`Omitidos:                    ${totalOmitidos}`);
  for (const [k, n] of Object.entries(omitidos).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(40)} ${n}`);
  console.log(`Vinculados a institución:    ${vinculados}`);
  console.log(`Sin vincular (fk vacío):     ${sinVincular}`);
  console.log('Por tipo de placa:           ' + Object.entries(porTipo).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '));
  console.log('Banderas de aviso (no se publican): ' + (Object.entries(banderas).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') || 'ninguna'));
  console.log(`Documentos en pia_vehiculos: ${paquete.totalFlota}`);
  console.log(`Paquete vehiculos_instituciones regenerado; suma de totalVehiculos: ${paquete.sumaTotales}` +
    (paquete.totalFlota - paquete.sumaTotales ? ` (${paquete.totalFlota - paquete.sumaTotales} vehículos sin institución vinculada no se cuentan)` : ''));
  console.log('\n[cargar-vehiculos] Listo.\n');
  process.exit(0);
} catch (err) {
  fail(err?.stack || String(err));
}
