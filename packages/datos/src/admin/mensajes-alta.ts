// Mensajes del alta de usuarios, compartidos por el servidor y las pruebas del panel.

/** Acción de la bitácora de un alta (panel o comando; la pantalla Bitácora la agrupa en «Usuarios»). */
export const ACCION_ALTA_USUARIO = 'CREACIÓN DE USUARIO';

/** Altas por administrador en una hora. */
export const MAX_ALTAS_POR_HORA = 10;

export const MENSAJES_ALTA = Object.freeze({
  sinPermiso: 'Solo una cuenta de administración activa puede crear usuarios.',
  reautenticar: 'Por seguridad, escriba de nuevo su contraseña para crear el usuario.',
  limite: `Se alcanzó el límite de ${MAX_ALTAS_POR_HORA} altas por hora para su cuenta. Intente más tarde.`,
  interno: 'No fue posible confirmar el alta. Actualice la lista de usuarios: si la cuenta aparece, se creó; use «Restablecer contraseña» ' +
    'para obtener un enlace nuevo. Si no aparece, intente de nuevo; si se repite, avise a TI.',
  agotado: 'Se agotaron los números de operador del panel y no se creó el usuario. Avise a TI.',
  duplicadoConRol: 'Ese correo ya es usuario del panel: búsquelo en la lista y cambie su rol, módulos o estado.'
});
