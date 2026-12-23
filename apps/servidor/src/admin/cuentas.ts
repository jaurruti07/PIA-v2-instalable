// Cuentas de acceso sobre PostgreSQL: alta (@pia/datos/admin/servidor), enlaces de contraseña y su correo.
import {
  COLECCIONES, ErrorDatos, MENSAJES, docAPerfil, normalizarCorreo, type EntradaUsuarioNuevo, type PerfilOperador
} from '@pia/datos/admin';
import type { CuentasMotor } from '@pia/datos/admin/motor';
import { MAX_ALTAS_POR_HORA, altaDeUsuario, entradaDeSolicitud, type AutorAlta, type ResultadoAlta } from '@pia/datos/admin/servidor';
import type pg from 'pg';
import { transaccionConSql } from '../bd/documentos';
import { anotar, firma, type Autor } from '../seguridad/bitacora';
import { mensajeEnlace, type EnviarCorreo } from '../seguridad/correo';
import { VIGENCIA_ENLACE_MS, enlaceNuevo, guardarEnlace, type EnlaceNuevo } from '../seguridad/enlaces';
import type { Fila } from '../seguridad/fila';
import { describirError, type Registro } from '../seguridad/registro';

/** Entre dos correos pedidos desde la pantalla de ingreso para la misma cuenta. */
const ESPERA_ENTRE_CORREOS_MS = 5 * 60_000;

export interface OpcionesAltaCuenta {
  pool: pg.Pool;
  entrada: EntradaUsuarioNuevo;
  autor: AutorAlta;
  limite: number | null;
  enlace: EnlaceNuevo;
  ahora: () => number;
  detalleExtra?: string;
}

/** Alta de un usuario con su cuenta (sin contraseña) y su enlace de un solo uso, en una transacción. */
export function crearCuentaConEnlace({ pool, enlace, ahora, ...alta }: OpcionesAltaCuenta): Promise<ResultadoAlta> {
  return altaDeUsuario({
    ...alta,
    ahora,
    transaccion: (fn) => transaccionConSql(pool, (documentos, sql) => fn({
      documentos,
      async existeCorreo(email) {
        const r = await sql.query('SELECT 1 FROM pia_users_roles WHERE lower(email) = $1 UNION ALL SELECT 1 FROM pia_cuentas WHERE correo = $1 LIMIT 1', [email]);
        return r.rows.length > 0;
      },
      async mayorIndice() {
        const r = await sql.query<{ n: number | null }>('SELECT max(operator_index) AS n FROM pia_users_roles');
        return r.rows[0]?.n ?? 0;
      },
      async crearCuenta({ uid, email }) {
        await sql.query('INSERT INTO pia_cuentas (uid, correo, creada) VALUES ($1, $2, $3)', [uid, email, new Date(ahora())]);
        await guardarEnlace(sql, uid, enlace.huella, ahora(), VIGENCIA_ENLACE_MS.alta);
      }
    }))
  });
}

/** Enlace nuevo para una cuenta que ya es usuaria del panel (anula los anteriores). Devuelve su perfil. */
export function crearEnlaceRestablecer(
  pool: pg.Pool, uid: string, { enlace, ahora, autor, detalleExtra = '' }: { enlace: EnlaceNuevo; ahora: number; autor: Autor; detalleExtra?: string }
): Promise<PerfilOperador> {
  return transaccionConSql(pool, async (t, sql) => {
    const d = await t.leer(COLECCIONES.usersRoles, uid);
    if (!d) throw new ErrorDatos('no-encontrado', MENSAJES.noEncontrado);
    const perfil = docAPerfil({ ...d, docId: uid });
    if (perfil.estado !== 'active') {
      throw new ErrorDatos('validacion', 'La cuenta está inactiva: actívela antes de restablecer su contraseña.');
    }
    // Un usuario que llegó con la semilla o con un respaldo tiene rol, pero todavía no cuenta de acceso.
    await sql.query('INSERT INTO pia_cuentas (uid, correo, creada) VALUES ($1, $2, $3) ON CONFLICT (uid) DO NOTHING',
      [uid, normalizarCorreo(perfil.email), new Date(ahora)]);
    await guardarEnlace(sql, uid, enlace.huella, ahora, VIGENCIA_ENLACE_MS.restablecer);
    anotar(t, autor, {
      action: 'RESTABLECIMIENTO DE CONTRASEÑA', module: 'usuarios', target: perfil.email, recordId: perfil.email,
      details: `Se creó un enlace de un solo uso para que ${perfil.email} defina su contraseña. Los enlaces anteriores dejaron de servir.${detalleExtra ? ` ${detalleExtra}` : ''}`
    });
    return perfil;
  });
}

export interface OpcionesCuentas {
  pool: pg.Pool;
  origenPanel: string;
  enviarCorreo: EnviarCorreo | null;
  registro: Registro;
  ahora: () => number;
  enFila: Fila;
}

export interface Cuentas extends CuentasMotor {
  /** Restablecimiento pedido desde la pantalla de ingreso: no dice si la cuenta existe. */
  restablecerDesdeIngreso(correo: string): Promise<void>;
}

export function crearCuentas({ pool, origenPanel, enviarCorreo, registro, ahora, enFila }: OpcionesCuentas): Cuentas {
  /** true si el SMTP aceptó el mensaje. Un fallo no deshace nada: el enlace se entrega a mano. */
  async function enviar(para: string, enlace: string, tipo: 'alta' | 'restablecer'): Promise<boolean> {
    if (!enviarCorreo) return false;
    try {
      await enviarCorreo(mensajeEnlace(para, enlace, tipo));
      return true;
    } catch (err) {
      registro('error', 'correo-no-enviado', describirError(err));
      return false;
    }
  }

  return {
    async crear(autor, entrada) {
      const enlace = enlaceNuevo(origenPanel);
      const alta = await enFila(() => crearCuentaConEnlace({
        pool, enlace, ahora, entrada: entradaDeSolicitud(entrada), limite: MAX_ALTAS_POR_HORA, autor: firma(autor)
      }));
      const correoEnviado = await enviar(alta.email, enlace.direccion, 'alta');
      return { uid: alta.uid, email: alta.email, indice: alta.indice, enlace: enlace.direccion, correoEnviado };
    },

    async restablecer(autor, uid) {
      const enlace = enlaceNuevo(origenPanel);
      const { email } = await enFila(() => crearEnlaceRestablecer(pool, uid, { enlace, ahora: ahora(), autor: firma(autor) }));
      const correoEnviado = await enviar(email, enlace.direccion, 'restablecer');
      return { enlace: correoEnviado ? null : enlace.direccion, correoEnviado };
    },

    async restablecerDesdeIngreso(correo) {
      const limpio = normalizarCorreo(correo);
      if (!enviarCorreo || !limpio) return;
      const enlace = enlaceNuevo(origenPanel);
      const momento = ahora();
      const uid = await enFila(() => transaccionConSql(pool, async (_t, sql) => {
        const { rows: [f] } = await sql.query<{ uid: string }>(
          `SELECT c.uid FROM pia_cuentas c JOIN pia_users_roles r ON r.doc_id = c.uid
           WHERE c.correo = $1 AND r.status = 'active' AND NOT EXISTS (
             SELECT 1 FROM pia_enlaces_contrasena e WHERE e.uid = c.uid AND e.usado IS NULL AND e.creado > $2)`,
          [limpio, new Date(momento - ESPERA_ENTRE_CORREOS_MS)]);
        if (!f) return null;
        await guardarEnlace(sql, f.uid, enlace.huella, momento, VIGENCIA_ENLACE_MS.restablecer);
        return f.uid;
      }));
      if (uid) registro('info', 'restablecimiento-pedido', { uid, enviado: await enviar(limpio, enlace.direccion, 'restablecer') });
    }
  };
}
