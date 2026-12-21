// Mensajes del alta de usuarios (función `crearUsuario`), compartidos por el servidor y el panel. El
// panel elige el mensaje por el CÓDIGO de la respuesta y estos textos: nunca muestra el texto que llega
// en el error (regla de errores.ts: los textos de error solo se leen allí).

/** Acción de la bitácora de un alta (función o script; la pantalla Bitácora la agrupa en «Usuarios»). */
export const ACCION_ALTA_USUARIO = 'CREACIÓN DE USUARIO';

/** Altas por administrador en una hora. */
export const MAX_ALTAS_POR_HORA = 10;

export const MENSAJES_ALTA = Object.freeze({
  sinSesion: 'Inicie sesión en el panel para crear usuarios.',
  sinPermiso: 'Solo una cuenta de administración activa puede crear usuarios.',
  reautenticar: 'Por seguridad, escriba de nuevo su contraseña para crear el usuario.',
  limite: `Se alcanzó el límite de ${MAX_ALTAS_POR_HORA} altas por hora para su cuenta. Intente más tarde.`,
  interno: 'No fue posible confirmar el alta. Actualice la lista de usuarios: si la cuenta aparece, se creó; use «Restablecer contraseña» ' +
    'para enviarle un enlace nuevo. Si no aparece, intente de nuevo; si se repite, use el procedimiento de respaldo (docs/alta-de-usuarios.md).',
  ocupado: 'El servicio de altas está ocupado y no se creó el usuario. Intente de nuevo en un momento.',
  agotado: 'Se agotaron los números de operador del panel y no se creó el usuario. Avise a TI (docs/alta-de-usuarios.md, «Números de operador»).',
  enCurso: 'Ya hay un alta en curso para ese correo. Espere un momento y actualice la lista de usuarios antes de intentarlo de nuevo.',
  duplicadoConRol: 'Ese correo ya es usuario del panel: búsquelo en la lista y cambie su rol, módulos o estado.',
  duplicadoSinRol: 'Ya existe una cuenta de acceso con ese correo, sin rol en el panel (quizá se quitó antes). ' +
    'Para devolverle el acceso, la persona de TI usa el procedimiento de respaldo con --cuenta-existente (docs/alta-de-usuarios.md).'
});
