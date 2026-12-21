// tests/rules/apoyo-bitacora.mjs
// Escrituras «como el panel» para las pruebas de reglas: firestore.rules exige que toda escritura en
// una colección de datos pia_* vaya en la MISMA operación que su entrada de bitácora
// (pia_audit_logs, con el documento en `rutas`) y el sello pia_audit_sellos/{uid} (hallazgo A09-01).
//
// setDoc / updateDoc / deleteDoc de este módulo tienen la firma de firebase/firestore: si la ruta es
// de una colección sellada, la escritura sale en un lote con la entrada y el sello; si no, pasa tal
// cual. Así las pruebas de forma siguen probando la forma (un rechazo no es por falta de bitácora).
// Las pruebas de ataque a la bitácora usan las funciones de firebase/firestore directamente.

import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import * as fs from 'firebase/firestore';
import { bitacoraADoc, pantallaDePaquete, valoresCambiados } from '@pia/datos/admin';

/** Colecciones cuyas escrituras exigen bitácora en la misma operación (sellado() en firestore.rules). */
const COLECCIONES_SELLADAS = new Set([
  'pia_canales_integridad', 'pia_directorio_acceso', 'pia_directorio_enlaces', 'pia_tableros_gobierno',
  'pia_riesgo_ciclos', 'pia_riesgo_instituciones', 'pia_riesgo_frecuentes', 'pia_vehiculos_instituciones',
  'pia_vehiculos_institucion_criterios', 'pia_vehiculos_institucion_documentos', 'pia_vehiculos',
  'pia_portal_metricas', 'pia_pages_visibility', 'pia_canales_config', 'pia_modules_ui_kpis',
  'pia_modules_ui_backgrounds', 'pia_modules_ui_section_images', 'pia_multilingual_guide', 'pia_textos_i18n',
  'pia_users_roles', 'published_data'
]);

/** Pantalla dueña de cada colección (pantallasDeColeccion() de firestore.rules). */
const PANTALLA_DE_COLECCION = Object.freeze({
  pia_canales_integridad: 'canales', pia_canales_config: 'canales', pia_directorio_acceso: 'directorio',
  pia_directorio_enlaces: 'directorio', pia_tableros_gobierno: 'tableros', pia_riesgo_ciclos: 'riesgo',
  pia_riesgo_instituciones: 'riesgo', pia_riesgo_frecuentes: 'riesgo', pia_vehiculos_instituciones: 'vehiculos-instituciones',
  pia_vehiculos_institucion_criterios: 'vehiculos-instituciones', pia_vehiculos_institucion_documentos: 'vehiculos-instituciones',
  pia_vehiculos: 'vehiculos', pia_portal_metricas: 'metricas', pia_pages_visibility: 'paginas',
  pia_modules_ui_kpis: 'apariencia', pia_modules_ui_backgrounds: 'apariencia', pia_modules_ui_section_images: 'apariencia',
  pia_multilingual_guide: 'guia-multilingue', pia_textos_i18n: 'textos', pia_users_roles: 'usuarios'
});

/** Pantalla de una ruta (pantallaDeRuta() de firestore.rules): los paquetes, la de cada paquete. */
function pantallaDeRuta(r) {
  const [col, id] = String(r).split('/');
  return col === 'published_data' ? pantallaDePaquete(id) : PANTALLA_DE_COLECCION[col] ?? 'prueba';
}

/** Rol para la bitácora según el documento de roles (rolBitacora: 'admin' o 'data_operator_N'). */
async function rolDe(db, uid) {
  try {
    const s = await fs.getDoc(doc(db, 'pia_users_roles', uid));
    const d = s.data();
    if (!d) return 'data_operator_1';
    return d.role === 'admin' ? 'admin' : `data_operator_${d.operator_index || 1}`;
  } catch {
    return 'data_operator_1';
  }
}

/** Autor de cada instancia de Firestore de prueba: { uid, email, rol }. */
const autores = new WeakMap();

/** Registra quién escribe con `db` (rol 'admin' o 'data_operator'). Devuelve `db`. */
export function comoAutor(db, autor) {
  autores.set(db, autor);
  // rules-unit-testing entrega la API «compat»; doc(db, …) guarda en ref.firestore la instancia modular.
  if (db._delegate) autores.set(db._delegate, autor);
  return db;
}

let secuencia = 0;

/**
 * Entrada de bitácora + sello para `rutas`, escritos en `lote`. Como el panel: el rol es el del
 * documento de roles del autor, la pantalla la de la colección de rutas[0] y `cambios` nombra los
 * campos que cambian (`campos`, si la prueba los da).
 */
async function anotar(lote, db, rutas, entrada = {}) {
  const autor = autores.get(db) ?? autores.get(db._delegate);
  if (!autor) throw new Error('apoyo-bitacora: falta comoAutor(db, …) para esta prueba');
  const role = autor.rol === 'admin' ? 'admin' : await rolDe(db, autor.uid);
  const e = bitacoraADoc({
    logId: `prueba_${Date.now()}_${++secuencia}`, uid: autor.uid, email: autor.email,
    role, action: String(rutas[0]).startsWith('published_data/') ? 'PUBLICACIÓN' : 'ACTUALIZACIÓN',
    module: pantallaDeRuta(rutas[0]), target: 'Prueba',
    recordId: String(rutas[0] ?? '').split('/')[1] ?? '', details: 'Prueba de reglas', rutas, ...entrada
  });
  lote.set(doc(db, e.collection, e.id), { ...e.data, updatedAt: serverTimestamp() });
  lote.set(doc(db, 'pia_audit_sellos', autor.uid), { docId: autor.uid, bitacora_doc_id: e.id, updatedAt: serverTimestamp() });
  return e.id;
}

// Sin autor registrado (siembra con withSecurityRulesDisabled, anónimo) la escritura va tal cual.
const sellada = (ref) => COLECCIONES_SELLADAS.has(ref.parent.id) && autores.has(ref.firestore);
const ruta = (ref) => `${ref.parent.id}/${ref.id}`;

// Valor como lo anota el panel (textoCambio): las reglas comparan los escalares con el documento.
const texto = (v) => v === null || v === undefined ? null
  : typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : 'contenedor';

/** Estado previo del documento (null si no existe o la cuenta no puede leerlo). */
async function antesDe(ref) {
  try { const s = await fs.getDoc(ref); return s.exists() ? s.data() : null; } catch { return null; }
}

// `cambios` como el panel: todo campo escrito (o quitado por un set completo) con [antes, después]
// reales; un campo anidado («payload.x») también anota su contenedor («payload»).
function cambiosDe(antes, data, completo) {
  const out = {};
  for (const [k, v] of Object.entries(data ?? {})) {
    if (k.includes('.')) { out[k.split('.')[0]] = ['contenedor', 'contenedor (cambió)']; out[k] = [null, texto(v)]; continue; }
    out[k] = [texto(antes?.[k]), texto(v)];
  }
  if (completo && antes) for (const k of Object.keys(antes)) if (!(k in (data ?? {}))) out[k] = [texto(antes[k]), null];
  return out;
}

export async function setDoc(ref, data, opciones) {
  if (!sellada(ref)) return opciones ? fs.setDoc(ref, data, opciones) : fs.setDoc(ref, data);
  const lote = writeBatch(ref.firestore);
  const antes = await antesDe(ref);
  if (opciones) lote.set(ref, data, opciones); else lote.set(ref, data);
  const paquete = ref.parent.id === 'published_data';
  await anotar(lote, ref.firestore, [ruta(ref)], {
    cambios: paquete ? {} : cambiosDe(antes, data, !opciones?.merge),
    valores: paquete ? undefined : valoresCambiados(antes, opciones?.merge ? { ...antes, ...data } : data)
  });
  return lote.commit();
}

export async function updateDoc(ref, data) {
  if (!sellada(ref)) return fs.updateDoc(ref, data);
  const lote = writeBatch(ref.firestore);
  const antes = await antesDe(ref);
  lote.update(ref, data);
  const despues = structuredClone(antes ?? {});
  for (const [k, v] of Object.entries(data)) {
    const partes = k.split('.');
    let m = despues;
    for (const p of partes.slice(0, -1)) m = m[p] = typeof m[p] === 'object' && m[p] !== null ? m[p] : {};
    m[partes[partes.length - 1]] = v;
  }
  await anotar(lote, ref.firestore, [ruta(ref)], { cambios: cambiosDe(antes, data, false), valores: valoresCambiados(antes, despues) });
  return lote.commit();
}

export async function deleteDoc(ref) {
  if (!sellada(ref)) return fs.deleteDoc(ref);
  const lote = writeBatch(ref.firestore);
  const antes = await antesDe(ref);
  lote.delete(ref);
  await anotar(lote, ref.firestore, [ruta(ref)], { valores: valoresCambiados(antes, null) });
  return lote.commit();
}

/**
 * Lote «como el panel»: `escribir(lote)` agrega las escrituras de datos y `rutas` las nombra; la
 * entrada de bitácora y el sello van en el mismo lote.
 */
/**
 * Valores crudos del documento principal (rutas[0]) que `escribir(lote)` escribe, como los calcula el
 * panel (valoresCambiados). Devuelve undefined si no lo escribe o es un paquete público.
 */
export async function valoresDeLote(db, lote, ruta0, escribir) {
  let principal;
  const espia = new Proxy(lote, {
    get(t, prop) {
      if (prop === 'set' || prop === 'delete') {
        return (ref, data, ...resto) => {
          if (`${ref.parent.id}/${ref.id}` === ruta0 && !principal) principal = { ref, data: prop === 'set' ? data : null };
          t[prop](ref, data, ...resto);
          return espia;
        };
      }
      const v = t[prop];
      return typeof v === 'function' ? v.bind(t) : v;
    }
  });
  escribir(espia, db);
  if (!principal || String(ruta0).startsWith('published_data/')) return undefined;
  return valoresCambiados(await antesDe(principal.ref), principal.data);
}

export async function loteConBitacora(db, rutas, escribir, entrada) {
  const lote = writeBatch(db);
  const valores = await valoresDeLote(db, lote, rutas[0], escribir);
  await anotar(lote, db, rutas, { valores, ...entrada });
  return lote.commit();
}
