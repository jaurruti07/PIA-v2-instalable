// Los dos servidores HTTP (público y panel) en un proceso, cada uno con su puerto y su pool, y la limpieza
// de cada hora.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { crearAppPanel } from './admin/app';
import { crearPool } from './bd/conexion';
import { cuentasConPermisosDeMas } from './bd/permisos';
import { borrarVencidos } from './bd/vencidos';
import { ErrorConfig, type Config } from './config';
import { crearAppPublica } from './publico/app';
import { crearEnvioCorreo } from './seguridad/correo';
import { comprobarCarpeta } from './seguridad/estaticos';
import { describirError, type Registro } from './seguridad/registro';

const HORA_MS = 3_600_000;
/** Al detener el servidor, lo que se espera a que terminen las solicitudes en curso. */
const ESPERA_CIERRE_MS = 10_000;

function escuchar(app: Express, puerto: number, direccion: string): Promise<Server> {
  const s = createServer({
    // Un cliente que manda la solicitud a cuentagotas no debe ocupar la conexión para siempre.
    headersTimeout: 20_000, requestTimeout: 120_000,
    // Más que la espera habitual de un proxy (60 s), para que nunca reutilice una conexión que aquí se cierra.
    keepAliveTimeout: 65_000
  }, app);
  return new Promise((listo, falla) => {
    s.once('error', falla);
    s.listen(puerto, direccion, () => { s.off('error', falla); listo(s); });
  });
}

/** Deja de aceptar conexiones y espera a las solicitudes en curso; pasado el plazo, las corta. */
async function cerrar(s: Server): Promise<void> {
  const plazo = setTimeout(() => { s.closeAllConnections(); }, ESPERA_CIERRE_MS);
  // La conexión de una solicitud que termina ahora queda abierta para la siguiente: hay que volver a mirar.
  const ociosas = setInterval(() => { s.closeIdleConnections(); }, 50);
  await new Promise<void>((listo) => { s.close(() => { listo(); }); });
  clearInterval(ociosas);
  clearTimeout(plazo);
}

const puertoDe = (s: Server) => (s.address() as AddressInfo).port;

export interface Servidor {
  puertos: { publico: number; panel: number };
  detener(): Promise<void>;
}

export async function iniciarServidor(config: Config, registro: Registro): Promise<Servidor> {
  comprobarCarpeta(config.carpetaPublico, 'PIA_CARPETA_PUBLICO');
  comprobarCarpeta(config.carpetaPanel, 'PIA_CARPETA_PANEL');
  const poolPublico = crearPool(config.bdPublicoUrl);
  const poolPanel = crearPool(config.bdAdminUrl);
  const { app, terminarTareas } = crearAppPanel({ pool: poolPanel, config, registro, enviarCorreo: crearEnvioCorreo(config) });
  const servidores: Server[] = [];

  const detener = async () => {
    clearInterval(limpieza);
    await Promise.all(servidores.map(cerrar));
    await terminarTareas();
    await Promise.all([poolPublico.end(), poolPanel.end()]);
  };
  /** Variables cuya cuenta de base puede más de lo que le toca; null si todavía no se pudo saber. */
  const revisarCuentas = async (): Promise<string[] | null> => {
    try {
      const deMas = await cuentasConPermisosDeMas({ PIA_BD_PUBLICO_URL: poolPublico, PIA_BD_ADMIN_URL: poolPanel });
      if (deMas.length) registro(config.sinTls ? 'aviso' : 'error', 'cuentas-con-permisos-de-mas', { variables: deMas.join(', ') });
      return deMas;
    } catch (err) {
      // La base puede tardar más que este servidor en arrancar: el sitio no se queda abajo por eso.
      registro('aviso', 'permisos-sin-comprobar', describirError(err));
      return null;
    }
  };
  let deMas: string[] | null = null;
  const limpiar = () => {
    if (!deMas) void revisarCuentas().then((r) => { deMas = r; });
    borrarVencidos(poolPanel).catch((err: unknown) => { registro('error', 'limpieza-fallida', describirError(err)); });
  };
  const limpieza = setInterval(limpiar, HORA_MS);
  limpieza.unref();

  try {
    deMas = await revisarCuentas();
    // Con el dueño de la base todo funcionaría igual, pero la bitácora se podría borrar y el sitio público leería cuentas.
    if (deMas?.length && !config.sinTls) {
      throw new ErrorConfig(deMas.map((v) => `${v}: esa cuenta de la base tiene permisos de más. Use la que crea instalacion/crear-base.sh.`));
    }
    const publico = await escuchar(crearAppPublica({ pool: poolPublico, config, registro }), config.puertoPublico, config.escuchar);
    servidores.push(publico);
    const panel = await escuchar(app, config.puertoPanel, config.escuchar);
    servidores.push(panel);
    limpiar();
    return { puertos: { publico: puertoDe(publico), panel: puertoDe(panel) }, detener };
  } catch (err) {
    await detener();
    throw err;
  }
}
