// Punto de entrada: `node --env-file=/etc/pia/pia.env dist-servidor/servidor.mjs`.
import { ErrorConfig, leerConfig } from './config';
import { crearRegistro, describirError } from './seguridad/registro';
import { iniciarServidor } from './servidor';

const registro = crearRegistro();

try {
  const config = leerConfig(process.env);
  if (config.sinTls) registro('aviso', 'sin-tls', { mensaje: 'PIA_COOKIE_INSEGURA=1: solo para pruebas en este equipo.' });
  const servidor = await iniciarServidor(config, registro);
  registro('info', 'servidor-listo', { ...servidor.puertos, direccion: config.escuchar, correo: config.smtpUrl !== null, proxies: config.proxies });

  let deteniendo = false;
  const detener = (senal: string) => {
    if (deteniendo) return;
    deteniendo = true;
    registro('info', 'deteniendo', { senal });
    servidor.detener().then(
      () => { registro('info', 'detenido'); },
      (err: unknown) => { registro('error', 'cierre-fallido', describirError(err)); process.exitCode = 1; }
    );
  };
  process.on('SIGTERM', () => { detener('SIGTERM'); });
  process.on('SIGINT', () => { detener('SIGINT'); });
} catch (err) {
  if (err instanceof ErrorConfig) process.stderr.write(`${err.message}\n`);
  else registro('error', 'no-arranca', describirError(err));
  process.exitCode = 1;
}
