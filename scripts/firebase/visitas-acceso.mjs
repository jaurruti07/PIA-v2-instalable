// scripts/firebase/visitas-acceso.mjs
// Iguala la lista de lectores de visitas (Realtime Database, /visitas_acceso) a los roles del panel
// (Firestore, pia_users_roles), con el Admin SDK desde una máquina de confianza.
//
// Por qué existe: las reglas de Realtime Database no pueden leer Firestore, así que la base de
// visitas tiene su propia lista de quién puede leer (ver docs/auditoria-de-visitas.md). El panel la
// mantiene al editar usuarios y al abrir «Visitas» un administrador; este script:
//   - pone la PRIMERA entrada de administrador (nadie más puede escribir la lista al principio);
//   - corrige la lista si alguien cambió roles por fuera del panel (consola, otro script);
//   - con --listar, solo muestra lo que haría.
// La regla es rolVisitasEsperado de @pia/datos/visitas: administrador activo → 'admin'; operador
// activo con el módulo `visits` → 'lector'; nadie más.
//
// Uso:
//   npm run visitas:acceso                 (emuladores; base http://127.0.0.1:9000, ns demo-pia-default-rtdb)
//   npm run visitas:acceso -- --listar
// Proyecto real (credenciales por ADC: `gcloud auth application-default login`):
//   npx tsx scripts/firebase/visitas-acceso.mjs --project <id> --produccion --base https://<instancia>.firebaseio.com

import { initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { getFirestore } from 'firebase-admin/firestore';
import { COLECCIONES } from '@pia/datos/admin';
import { diferenciaAcceso } from '@pia/datos/visitas';
import { leerArgumentos } from './destino.mjs';

const AYUDA = `
Iguala /visitas_acceso (Realtime Database) a los roles de pia_users_roles (Firestore).
  --listar                         muestra los cambios sin escribirlos
  --project <id> --produccion      proyecto real (sin ellas, solo emuladores)
  --base <url>                     URL de la base de visitas del proyecto real (databaseURL)
`;

/** Espacio de nombres de la base de visitas en el emulador (el mismo que usan las compilaciones). */
export const NS_EMULADOR = 'demo-pia-default-rtdb';

/** Destino: emulador por defecto; un proyecto real solo a propósito. Lanza Error con el motivo. */
export function destinoVisitas({ opciones, banderas }, env) {
  const fsEmu = env.FIRESTORE_EMULATOR_HOST || '';
  const dbEmu = env.FIREBASE_DATABASE_EMULATOR_HOST || '';
  if (banderas.has('produccion')) {
    const project = opciones.project;
    if (!project || !/^[a-z][a-z0-9-]{4,29}$/.test(project)) throw new Error('--produccion exige --project <id> válido.');
    if (fsEmu || dbEmu) throw new Error('--produccion no se puede combinar con variables de emulador. Quítelas del entorno.');
    let base;
    try { base = new URL(opciones.base ?? ''); } catch { throw new Error('--produccion exige --base <URL de la base de visitas>.'); }
    if (base.protocol !== 'https:' || !/\.(firebaseio\.com|firebasedatabase\.app)$/.test(base.hostname)) {
      throw new Error('--base debe ser https://<instancia>.firebaseio.com o https://<instancia>.<región>.firebasedatabase.app');
    }
    return { modo: 'produccion', projectId: project, databaseURL: base.origin };
  }
  if (!fsEmu || !dbEmu) throw new Error('Faltan FIRESTORE_EMULATOR_HOST / FIREBASE_DATABASE_EMULATOR_HOST: use `npm run visitas:acceso` o pase --project <id> --produccion.');
  return { modo: 'emulador', projectId: env.GCLOUD_PROJECT || 'demo-pia', databaseURL: `http://${dbEmu}?ns=${NS_EMULADOR}` };
}

async function principal() {
  const args = leerArgumentos(process.argv.slice(2));
  if (args.banderas.has('ayuda')) { console.log(AYUDA); return; }
  const destino = destinoVisitas(args, process.env);
  const app = initializeApp({ projectId: destino.projectId, databaseURL: destino.databaseURL }, 'visitas-acceso');
  const fs = getFirestore(app);
  const rtdb = getDatabase(app);

  const roles = await fs.collection(COLECCIONES.usersRoles).get();
  const perfiles = roles.docs.map((d) => {
    const x = d.data();
    return { uid: d.id, rol: String(x.role ?? ''), estado: String(x.status ?? ''), modulos: Array.isArray(x.modules) ? x.modules.map(String) : [] };
  });
  const actualSnap = (await rtdb.ref('visitas_acceso').get()).val() ?? {};
  const actual = {};
  for (const [uid, v] of Object.entries(actualSnap)) if (v?.rol === 'admin' || v?.rol === 'lector') actual[uid] = v.rol;

  const { poner, quitar } = diferenciaAcceso(actual, perfiles);
  console.log(`[visitas-acceso] ${destino.modo} ${destino.projectId}: ${perfiles.length} usuarios del panel; ${Object.keys(poner).length} por poner, ${quitar.length} por quitar.`);
  for (const [uid, rol] of Object.entries(poner)) console.log(`  + ${uid} → ${rol}`);
  for (const uid of quitar) console.log(`  − ${uid}`);
  if (args.banderas.has('listar') || (!Object.keys(poner).length && !quitar.length)) return;

  const cambios = {};
  for (const [uid, rol] of Object.entries(poner)) cambios[uid] = { rol, por: 'script', ts: Date.now() };
  for (const uid of quitar) cambios[uid] = null;
  await rtdb.ref('visitas_acceso').update(cambios);
  console.log('[visitas-acceso] Lista actualizada.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().then(() => process.exit(0), (e) => {
    console.error(`[visitas-acceso] ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  });
}
