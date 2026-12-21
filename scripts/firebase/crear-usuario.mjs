// scripts/firebase/crear-usuario.mjs
// Alta de un usuario del panel con el Admin SDK, desde una máquina de confianza.
//
// Por qué existe: el registro público de Firebase Authentication está CERRADO (OWASP A02-07,
// `npm run auth:cerrar-registro`), así que el navegador no puede crear cuentas.
// Este script:
//   1. valida correo, nombre o dependencia, rol y módulos (mismas reglas que el panel, @pia/datos);
//   2. rechaza el correo si ya tiene documento de rol (es usuario del panel: se cambia desde el panel);
//      si ya tiene cuenta de acceso SIN rol, la rechaza salvo con --cuenta-existente (ver abajo);
//   3. crea la cuenta SIN que nadie elija la contraseña (una aleatoria que no se muestra ni se guarda);
//   4. escribe, en una sola operación, pia_users_roles/{uid} (siguiente N.º de operador), la entrada
//      «CREACIÓN DE USUARIO» de la bitácora y el sello del autor; si falla, borra la cuenta creada;
//   5. imprime un enlace de un solo uso para que la persona defina su contraseña.
// La lógica es la misma que la de la función `crearUsuario` que usa el panel (Usuarios > Nuevo
// usuario; @pia/datos/admin/servidor). Este script queda para el PRIMER administrador (antes de que
// exista uno que use el panel), para --cuenta-existente y como respaldo si la función no está desplegada.
//
// Uso (emuladores, por defecto; las variables las pone el script de npm):
//   npm run usuarios:crear -- --correo persona@cnc.gob.gt --nombre "Unidad de Transparencia" \
//     --rol data_operator --modulos vehiculos,audit
//   npm run usuarios:crear -- --correo jefa@cnc.gob.gt --nombre "Administración CNC" --rol admin
// Proyecto real (credenciales de Google por ADC: `gcloud auth application-default login`):
//   npx tsx scripts/firebase/crear-usuario.mjs --project <id> --produccion --correo … --nombre … --rol …
// Opciones:
//   --modulos a,b | todos   obligatorio para data_operator («todos» = todos los módulos de datos)
//   --continuar <url>       a dónde vuelve la persona después de definir la contraseña (p. ej. la URL
//                           del panel; su dominio debe estar autorizado en Authentication)
//   --responsable <correo>  quién ejecuta el alta; va en el detalle de la bitácora (opcional)
//   --cuenta-existente      da el rol a una cuenta de acceso que ya existe y no tiene rol (p. ej. alguien
//                           quitado del panel que vuelve). La contraseña anterior deja de servir (se
//                           reemplaza por una aleatoria y se cierran sus sesiones), la cuenta se habilita
//                           y se imprime un enlace nuevo de un solo uso. Si ya tiene rol, se rechaza igual.
//   --ayuda
//
// En la bitácora el autor es el «script de administración» (rol `script`), no una persona: el script
// corre con el Admin SDK y nadie inicia sesión. Quién lo ejecutó (--responsable) va en el detalle.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { ErrorDatos, MODULOS_ASIGNABLES, normalizarCorreo } from '@pia/datos/admin';
import { ErrorAlta, altaDeUsuario, baseAltaAdmin } from '@pia/datos/admin/servidor';
import { leerArgumentos, resolverDestino } from './destino.mjs';

const AYUDA = `
Alta de un usuario del panel (Admin SDK). Opciones:
  --correo <correo>         obligatorio
  --nombre <texto>          obligatorio: nombre o dependencia (2 a 200 caracteres)
  --rol admin|data_operator obligatorio
  --modulos a,b|todos       obligatorio para data_operator. Módulos: ${MODULOS_ASIGNABLES.map((m) => m.clave).join(', ')}
  --continuar <url>         opcional: URL a la que vuelve tras definir la contraseña
  --responsable <correo>    opcional: quién hace el alta (va en el detalle de la bitácora)
  --cuenta-existente        da el rol a una cuenta de acceso que ya existe sin rol (nueva contraseña por enlace)
  --project <id> --produccion   proyecto real (sin ellas, solo emuladores)
`;

/** Convierte los argumentos en la entrada del alta; lanza Error con un mensaje para la consola. */
export function entradaDesdeArgumentos({ opciones, banderas = new Set() }) {
  const rol = opciones.rol ?? '';
  let modulos = [];
  if (rol === 'data_operator') {
    if (!opciones.modulos) {
      throw new Error('Para data_operator indique --modulos (separados por comas) o --modulos todos. ' +
        'Sin módulos el operador puede administrar todos los módulos de datos; por eso hay que pedirlo explícitamente.');
    }
    modulos = opciones.modulos === 'todos' ? [] : opciones.modulos.split(',').map((m) => m.trim()).filter(Boolean);
    if (opciones.modulos !== 'todos' && !modulos.length) throw new Error('--modulos está vacío: indique módulos separados por comas o «todos».');
  } else if (opciones.modulos && rol === 'admin') {
    throw new Error('--modulos no aplica al rol admin (la administración tiene todos los módulos).');
  }
  let continuar = null;
  if (opciones.continuar) {
    let url;
    try {
      url = new URL(opciones.continuar);
    } catch {
      throw new Error(`--continuar no es una URL válida: «${opciones.continuar}».`);
    }
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('--continuar debe ser https (o http solo en localhost).');
    continuar = url.toString();
  }
  let responsable = '';
  if (opciones.responsable) {
    responsable = normalizarCorreo(opciones.responsable);
    if (!responsable) throw new Error(`--responsable no es un correo válido: «${opciones.responsable}».`);
  }
  return {
    entrada: { email: opciones.correo ?? '', nombre: opciones.nombre ?? '', rol, modulos, todosLosModulos: rol === 'data_operator' && opciones.modulos === 'todos' },
    continuar, responsable, cuentaExistente: banderas.has('cuenta-existente')
  };
}

/** Mensaje legible de un error de validación de @pia/datos (con sus campos). */
export function mensajeValidacion(err) {
  if (err instanceof ErrorDatos && Object.keys(err.campos).length) {
    const nombres = { email: '--correo', nombre: '--nombre', rol: '--rol', modulos: '--modulos' };
    return Object.entries(err.campos).map(([c, m]) => `  ${nombres[c] ?? c}: ${m}`).join('\n');
  }
  return err instanceof Error ? err.message : String(err);
}

/** Texto de los módulos para la consola. */
function textoModulos(modulos) {
  return modulos.length ? modulos.map((m) => MODULOS_ASIGNABLES.find((x) => x.clave === m)?.etiqueta ?? m).join(', ') : 'todos los módulos';
}

/** Autor de la bitácora de un alta por script: nadie inició sesión; quién lo corrió va en el detalle. */
const AUTOR_SCRIPT = Object.freeze({ uid: 'script-crear-usuario', email: 'Script de administración (crear-usuario)', role: 'script' });

/**
 * Crea la cuenta (o, con `cuentaExistente`, reutiliza una sin rol), y en UNA escritura el documento de
 * rol, la entrada de bitácora y el sello; devuelve el enlace para definir la contraseña. Es la misma
 * implementación que usa la función `crearUsuario` del panel (@pia/datos/admin/servidor).
 * Lanza ErrorDatos ('validacion' | 'duplicado' | 'interno').
 */
export async function crearUsuario({ auth, db, entrada, continuar = null, responsable = '', cuentaExistente = false }) {
  try {
    const r = await altaDeUsuario({
      auth, base: baseAltaAdmin(db, () => FieldValue.serverTimestamp()), entrada, autor: AUTOR_SCRIPT, continuar, cuentaExistente,
      detalleExtra: `Responsable: ${responsable || 'no indicado (--responsable)'}.`
    });
    // La bitácora va en la misma escritura que el rol: si falla, no hay alta.
    return { ...r, bitacoraFallida: false };
  } catch (err) {
    if (err instanceof ErrorAlta) {
      // «Alta en curso» (otra alta del mismo correo empezó hace menos de 90 s) se informa como duplicado:
      // el mensaje dice que espere. «Ocupado» (plazo vencido, Firestore no responde): interno, con su texto.
      const codigo = err.motivo === 'validacion' || err.motivo === 'duplicado' ? err.motivo : err.motivo === 'en-curso' ? 'duplicado' : 'interno';
      throw new ErrorDatos(codigo, err.message, { ...err.campos });
    }
    throw err;
  }
}

async function principal() {
  const args = leerArgumentos(process.argv.slice(2));
  if (args.banderas.has('ayuda')) {
    console.log(AYUDA);
    return 0;
  }
  const destino = resolverDestino({ produccion: args.banderas.has('produccion'), project: args.opciones.project }, process.env);
  const { entrada, continuar, responsable, cuentaExistente } = entradaDesdeArgumentos(args);

  console.log(`\n[usuarios:crear] Destino: ${destino.modo === 'emulador' ? `EMULADOR (${process.env.FIREBASE_AUTH_EMULATOR_HOST})` : 'PROYECTO REAL'} · proyecto ${destino.projectId}`);
  const app = initializeApp({ projectId: destino.projectId }, `crear-usuario-${Date.now()}`);
  const r = await crearUsuario({ auth: getAuth(app), db: getFirestore(app), entrada, continuar, responsable, cuentaExistente });

  console.log(`[usuarios:crear] ${r.reutilizada ? 'Rol dado a la cuenta existente' : 'Usuario creado'}: ${r.email} · rol ${r.rol}${r.rol === 'admin' ? '' : ` · módulos ${textoModulos(r.modulos)}`} · N.º de operador ${r.indice} · uid ${r.uid}`);
  if (r.reutilizada) console.log('[usuarios:crear] Su contraseña anterior ya no sirve y sus sesiones se cerraron.');
  if (r.adoptada) console.log('[usuarios:crear] Había una cuenta de un alta anterior que no terminó (deshabilitada, sin rol, con marca vencida): se borró y se creó de nuevo.');
  if (r.duplicadosPrevios?.length) console.warn(`[usuarios:crear] Aviso: en pia_users_roles ya había N.º de operador repetidos (${r.duplicadosPrevios.join(', ')}). No se corrigen solos: revíselos (la firma de bitácora data_operator_N debe ser única).`);
  if (r.bitacoraFallida) console.warn('[usuarios:crear] Aviso: no se pudo registrar el alta en la bitácora (el usuario sí quedó creado).');
  if (r.enlace) {
    console.log('\nEnlace para que la persona defina su contraseña (un solo uso, caduca; entréguelo por un canal seguro,');
    console.log('solo a esa persona; quien lo tenga puede fijar la contraseña de la cuenta):\n');
    console.log(r.enlace);
    console.log('');
  } else {
    console.warn('\n[usuarios:crear] No se pudo generar el enlace. Desde el panel (Usuarios > Restablecer contraseña) se le puede enviar por correo.\n');
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().then((c) => process.exit(c), (err) => {
    console.error(`\n[usuarios:crear] ERROR:\n${mensajeValidacion(err)}\n`);
    process.exit(1);
  });
}
