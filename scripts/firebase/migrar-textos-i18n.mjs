// scripts/firebase/migrar-textos-i18n.mjs
// Migra las ediciones de textos del sitio heredado a «Textos e idiomas» (ver migracion-textos.mjs y
// docs/traducciones.md). Escribe pia_textos_i18n/<idioma>.<espacio>.<clave> y regenera los paquetes
// published_data/i18n_* afectados. NO borra pia_site_texts ni el diccionario (quedan como respaldo).
// Idempotente: no pisa una sobrescritura que ya exista (la editada en el panel nuevo gana).
//
//   npm run migrar:textos -- --simular                     (emuladores; solo muestra el plan)
//   npm run migrar:textos                                  (emuladores)
//   node scripts/firebase/migrar-textos-i18n.mjs --project pia-dev-6ffaa --proyecto-real --simular
//   node scripts/firebase/migrar-textos-i18n.mjs --project pia-dev-6ffaa --proyecto-real
// Contra un proyecto real usa las credenciales de `gcloud auth application-default login` y exige
// --proyecto-real a propósito. Nunca contra pia-portal-integridad.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { aplanar, huella, paqueteDe, planMigracion } from './migracion-textos.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opcion = (n) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null; };
const fallar = (m) => { console.error(`\n[migrar-textos] ERROR: ${m}\n`); process.exit(1); };

const real = flag('--proyecto-real');
const simular = flag('--simular');
const proyecto = opcion('--project');
if (real) {
  if (!proyecto) fallar('--proyecto-real exige --project <id>.');
  if (process.env.FIRESTORE_EMULATOR_HOST) fallar('--proyecto-real no se combina con FIRESTORE_EMULATOR_HOST.');
  if (proyecto === 'pia-portal-integridad') fallar('El proyecto pia-portal-integridad no se toca.');
} else {
  if (!process.env.FIRESTORE_EMULATOR_HOST) fallar('Sin FIRESTORE_EMULATOR_HOST: use `npm run migrar:textos` (emuladores) o --project <id> --proyecto-real a propósito.');
}
const projectId = proyecto || process.env.GCLOUD_PROJECT || 'demo-pia';
const db = getFirestore(initializeApp({ projectId }, 'migrar-textos'));
const CORREO = 'migracion@sistema.pia';

const IDIOMAS = ['es', 'en', 'quc', 'kek', 'cak', 'mam', 'tzj', 'poh'];
const ESPACIOS = ['comun', 'vehiculos', 'escaner', 'exportar', 'tableros', 'riesgo', 'directorio', 'canales', 'inicio'];
const catalogos = {};
for (const i of IDIOMAS) {
  catalogos[i] = {};
  for (const e of ESPACIOS) {
    const ruta = path.join(ROOT, 'apps', 'publico', 'messages', i, `${e}.json`);
    catalogos[i][e] = fs.existsSync(ruta) ? aplanar(JSON.parse(fs.readFileSync(ruta, 'utf8'))) : {};
  }
}

const sitio = (await db.collection('pia_site_texts').get()).docs.map((d) => d.data());
const multi = await db.doc('published_data/multilingual').get();
let diccionario = null;
try { diccionario = multi.exists ? JSON.parse(String(multi.get('payload')))?.i18n ?? null : null; } catch { diccionario = null; }

const predeterminado = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'firebase', 'datos-iniciales', 'multilingual_guide.json'), 'utf8')).i18n ?? null;
const { sobrescrituras, omitidos } = planMigracion({ sitio, diccionario, catalogos, predeterminado });
console.log(`[migrar-textos] Proyecto ${projectId}${real ? ' (REAL)' : ' (emulador)'}: ${sitio.length} texto(s) heredados, ` +
  `${sobrescrituras.filter((s) => s.idioma === 'es').length} al español, ${sobrescrituras.filter((s) => s.idioma !== 'es').length} traducciones (borrador) del diccionario.`);
for (const o of omitidos) console.log(`  omitido: ${o}`);
for (const s of sobrescrituras) console.log(`  ${s.estado.padEnd(8)} ${s.idioma}.${s.espacio}.${s.clave}`);
if (simular) { console.log('[migrar-textos] --simular: no se escribió nada.'); process.exit(0); }

const ahora = new Date().toISOString();
let escritas = 0;
const paquetes = new Set();
for (const s of sobrescrituras) {
  const id = `${s.idioma}.${s.espacio}.${s.clave}`;
  const ref = db.doc(`pia_textos_i18n/${id}`);
  const creada = await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return false;
    tx.set(ref, {
      docId: id, idioma: s.idioma, espacio: s.espacio, clave: s.clave, valor: s.valor, estado: s.estado,
      hash_es: huella(s.fuenteEs), updated_by: CORREO, updated_at_iso: ahora, updatedAt: FieldValue.serverTimestamp()
    });
    return true;
  });
  if (creada) { escritas += 1; paquetes.add(paqueteDe(s.idioma, s.espacio)); }
}

// Paquetes: se reconstruyen desde TODAS las sobrescrituras del idioma (sin resumen de cobertura: el
// sitio usa el calculado al compilar hasta que el panel vuelva a publicar el idioma).
for (const clave of paquetes) {
  const idioma = clave.startsWith('i18n_es_') ? 'es' : clave.slice(5);
  const docs = (await db.collection('pia_textos_i18n').where('idioma', '==', idioma).get()).docs.map((d) => d.data());
  const textos = {};
  for (const d of docs) {
    if (d.estado === 'no_traducir' || paqueteDe(idioma, d.espacio) !== clave) continue;
    (textos[d.espacio] ??= {})[d.clave] = d.valor;
  }
  const payload = JSON.stringify({ textos });
  await db.doc(`published_data/${clave}`).set({
    docId: clave, payload, itemCount: Object.values(textos).reduce((n, t) => n + Object.keys(t).length, 0), schemaVersion: 2, updatedAt: FieldValue.serverTimestamp()
  });
}
const logId = `${Date.now()}_migracion`;
await db.doc(`pia_audit_logs/audit_${logId}`).set({
  docId: `audit_${logId}`, log_id: logId, user_oid: 'sistema', user_email: CORREO, user_role: 'admin', action: 'MIGRACIÓN',
  module: 'multilingual-guide', target: 'pia_textos_i18n (FIREBASE)', record_id: 'migracion_textos_i18n',
  details: `Migración de textos heredados: ${escritas} sobrescritura(s) nuevas; paquetes ${[...paquetes].join(', ') || 'ninguno'}.`,
  timestamp_iso: ahora, updatedAt: FieldValue.serverTimestamp()
});
console.log(`[migrar-textos] Listo: ${escritas} sobrescritura(s) nuevas (las existentes no se tocaron); paquetes: ${[...paquetes].join(', ') || 'ninguno'}.`);
process.exit(0);
