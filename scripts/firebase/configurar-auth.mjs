// scripts/firebase/configurar-auth.mjs
// Cierra (o revisa) el registro público de cuentas de Firebase Authentication (OWASP A02-07).
//
// Fija `client.permissions.disabledUserSignup` de la configuración del proyecto con la API de
// administración de Identity Toolkit (projects.getConfig / projects.updateConfig). Es el mismo ajuste
// que la consola muestra en Authentication > Configuración > Acciones del usuario > «Habilitar la
// creación (registro)». Con el registro cerrado nadie puede crearse una cuenta desde el navegador o la
// API REST (error auth/admin-restricted-operation); las cuentas las crea un administrador con
// `npm run usuarios:crear` (Admin SDK).
//
// Uso (emulador, por defecto; las variables las pone el script de npm):
//   npm run auth:cerrar-registro                 cierra el registro en el emulador
//   npm run auth:cerrar-registro -- --verificar  solo informa el valor actual
// Proyecto real (credenciales de Google por ADC: `gcloud auth application-default login`; la cuenta
// necesita el permiso firebaseauth.configs.update, p. ej. el rol Firebase Authentication Admin):
//   npx tsx scripts/firebase/configurar-auth.mjs --project <id> --produccion --verificar
//   npx tsx scripts/firebase/configurar-auth.mjs --project <id> --produccion
//   npx tsx scripts/firebase/configurar-auth.mjs --project <id> --produccion --abrir   (deshace el cierre)
//
// AVISO: el emulador de Authentication guarda este ajuste pero NO lo aplica (sigue aceptando
// registros). La prueba de que el registro queda cerrado solo puede hacerse en un proyecto real.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applicationDefault } from 'firebase-admin/app';
import { leerArgumentos, resolverDestino } from './destino.mjs';

const CAMPO = 'client.permissions.disabledUserSignup';

/** URL y credencial de la API de configuración según el destino. */
export function destinoApi({ modo, projectId }, env) {
  const p = encodeURIComponent(projectId);
  if (modo === 'emulador') {
    // El emulador publica la API v2 sin el prefijo /admin y acepta `Bearer owner` como administrador.
    return { url: `http://${env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v2/projects/${p}/config`, token: async () => 'owner', proyectoCuota: null };
  }
  return {
    url: `https://identitytoolkit.googleapis.com/admin/v2/projects/${p}/config`,
    token: async () => (await applicationDefault().getAccessToken()).access_token,
    // Con credenciales de usuario (gcloud), la cuota y la facturación de la API se cargan a este proyecto.
    proyectoCuota: projectId
  };
}

/** true si el registro público está cerrado según la configuración devuelta por la API. */
export function registroCerrado(config) {
  return config?.client?.permissions?.disabledUserSignup === true;
}

async function llamar(fetchFn, api, metodo, cuerpo) {
  const cabeceras = { Authorization: `Bearer ${await api.token()}` };
  if (api.proyectoCuota) cabeceras['x-goog-user-project'] = api.proyectoCuota;
  if (cuerpo) cabeceras['Content-Type'] = 'application/json';
  const url = metodo === 'PATCH' ? `${api.url}?updateMask=${encodeURIComponent(CAMPO)}` : api.url;
  const r = await fetchFn(url, { method: metodo, headers: cabeceras, ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}) });
  const texto = await r.text();
  if (!r.ok) throw new Error(`La API de Identity Toolkit respondió ${r.status} (${metodo}): ${texto.slice(0, 500)}`);
  return texto ? JSON.parse(texto) : {};
}

/** Lee la configuración actual. */
export async function leerConfiguracion(fetchFn, api) {
  return llamar(fetchFn, api, 'GET');
}

/**
 * Fija disabledUserSignup (true = registro cerrado) tocando SOLO ese campo (updateMask) y vuelve a
 * leer la configuración para confirmar. Devuelve { antes, despues }.
 */
export async function fijarRegistroCerrado(fetchFn, api, cerrado) {
  const antes = registroCerrado(await leerConfiguracion(fetchFn, api));
  await llamar(fetchFn, api, 'PATCH', { client: { permissions: { disabledUserSignup: cerrado } } });
  const despues = registroCerrado(await leerConfiguracion(fetchFn, api));
  if (despues !== cerrado) throw new Error(`La API aceptó el cambio pero la configuración sigue con ${CAMPO} = ${despues}.`);
  return { antes, despues };
}

const describir = (cerrado) => (cerrado ? 'CERRADO (disabledUserSignup = true)' : 'ABIERTO (cualquiera puede crearse una cuenta)');

async function principal() {
  const args = leerArgumentos(process.argv.slice(2));
  const destino = resolverDestino({ produccion: args.banderas.has('produccion'), project: args.opciones.project }, process.env, { necesitaFirestore: false });
  const api = destinoApi(destino, process.env);
  console.log(`\n[auth:cerrar-registro] Destino: ${destino.modo === 'emulador' ? 'EMULADOR' : 'PROYECTO REAL'} · proyecto ${destino.projectId}`);

  if (args.banderas.has('verificar')) {
    const cerrado = registroCerrado(await leerConfiguracion(fetch, api));
    console.log(`[auth:cerrar-registro] Registro público: ${describir(cerrado)}`);
    return cerrado ? 0 : 3;
  }
  const cerrar = !args.banderas.has('abrir');
  const { antes, despues } = await fijarRegistroCerrado(fetch, api, cerrar);
  console.log(`[auth:cerrar-registro] Antes: ${describir(antes)}\n[auth:cerrar-registro] Ahora: ${describir(despues)}`);
  if (destino.modo === 'emulador') {
    console.warn('[auth:cerrar-registro] Aviso: el emulador guarda el ajuste pero no lo aplica; en el emulador el registro sigue abierto.');
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().then((c) => process.exit(c), (err) => {
    console.error(`\n[auth:cerrar-registro] ERROR: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
