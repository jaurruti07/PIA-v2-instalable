// Creación de cuentas de acceso desde el navegador (sin servidor ni Admin SDK).
//
// Se usa una instancia SECUNDARIA de Firebase (con persistencia en memoria) para que crear la cuenta
// no cambie la sesión del administrador. Requiere que el proyecto tenga habilitado el registro con
// correo y contraseña (sign-up). Compromiso documentado en docs/admin-next.md: con el registro
// habilitado, cualquiera con la configuración web podría crear una cuenta por la API REST; esa
// cuenta no tiene documento en pia_users_roles y las reglas le niegan todo. La alternativa es
// deshabilitar el registro y crear las cuentas con firebase-admin (script local o función).

import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, inMemoryPersistence, initializeAuth, signOut } from 'firebase/auth';
import { ErrorDatos } from '../errores';
import type { ServiciosFirebase } from './app';
import { mensajeAuth } from './sesion';

let contador = 0;

export async function crearCuentaAcceso(s: ServiciosFirebase, correo: string, contrasena: string): Promise<string> {
  contador += 1;
  const secundaria = initializeApp(s.config.firebaseConfig, `pia-admin-alta-${Date.now()}-${contador}`);
  try {
    const auth = initializeAuth(secundaria, { persistence: inMemoryPersistence });
    if (s.emulador) connectAuthEmulator(auth, `http://${s.emulador.host}:${s.emulador.puertoAuth}`, { disableWarnings: true });
    try {
      const cred = await createUserWithEmailAndPassword(auth, correo, contrasena);
      await signOut(auth).catch(() => undefined);
      return cred.user.uid;
    } catch (err) {
      const c = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      if (c === 'auth/email-already-in-use') {
        throw new ErrorDatos('duplicado',
          `Ya existe una cuenta de acceso con ${correo} en Firebase Authentication (quizás se quitó antes del panel). ` +
          'Bórrela en la consola de Firebase y vuelva a crearla, o pida a soporte que restaure su documento de roles.',
          { email: 'Ya existe una cuenta de acceso con este correo.' });
      }
      if (c === 'auth/operation-not-allowed' || c === 'auth/admin-restricted-operation') {
        throw new ErrorDatos('permiso', 'El proyecto no permite crear cuentas desde el navegador (registro deshabilitado). Cree la cuenta con la consola de Firebase o el script de administración.');
      }
      if (c === 'auth/weak-password' || c === 'auth/password-does-not-meet-requirements') {
        throw new ErrorDatos('validacion', mensajeAuth(err), { contrasena: mensajeAuth(err) });
      }
      if (c === 'auth/too-many-requests' || c === 'auth/network-request-failed') throw new ErrorDatos('sin-conexion', mensajeAuth(err));
      throw new ErrorDatos('interno', 'No fue posible crear la cuenta de acceso.');
    }
  } finally {
    await deleteApp(secundaria).catch(() => undefined);
  }
}
