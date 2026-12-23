// Aplicación del puerto público: el sitio y su API de lectura (docs/arquitectura-autoalojada.md §4). Usa el
// pool de `pia_lectura_publica`; aquí no se monta ninguna ruta del panel ni existe una que liste vehículos.
import { createHash } from 'node:crypto';
import express, { type Express } from 'express';
import { COLECCIONES, COLECCION_PAQUETES, ErrorDatos } from '@pia/datos/admin';
import {
  coerceBundle, esClavePublica, parseBundleDoc, plateCandidates, sectorMapFromInstitutions, vehicleDocId, vehicleDocToJson,
  type ClavePublica
} from '@pia/datos';
import { esEventoValido, type EventoNuevo } from '@pia/datos/visitas';
import type pg from 'pg';
import { errorDeBase } from '../bd/conexion';
import { crearBaseDocumentos } from '../bd/documentos';
import { insertarVisita } from '../bd/visitas';
import type { Config } from '../config';
import { encabezados, encabezadosApi } from '../seguridad/encabezados';
import { ErrorPeticion, manejadorErrores, rutaDesconocida } from '../seguridad/errores';
import { estaticos } from '../seguridad/estaticos';
import { ipDe, limitePorMinuto } from '../seguridad/limites';
import { crearExpress, leerCuerpo, registroPeticiones, salud } from '../seguridad/peticiones';
import type { Registro } from '../seguridad/registro';

interface Paquete { marca: number; contenido: unknown; cuerpo: string; etag: string }

const SIN_PUBLICAR = { cuerpo: 'null', etag: '"sin-publicar"' };

/** Una placa escrita de cualquier forma cabe de sobra. */
const LARGO_MAXIMO_PLACA = 40;

export interface OpcionesPublico { pool: pg.Pool; config: Config; registro: Registro }

export function crearAppPublica({ pool, config, registro }: OpcionesPublico): Express {
  const db = crearBaseDocumentos(pool);
  const guardados = new Map<ClavePublica, Paquete>();

  async function marcaDePaquete(clave: ClavePublica): Promise<number | undefined> {
    try {
      const { rows } = await pool.query<{ updated_at: Date }>('SELECT updated_at FROM pia_paquetes_publicados WHERE doc_id = $1', [clave]);
      return rows[0]?.updated_at.getTime();
    } catch (err) {
      throw errorDeBase(err);
    }
  }

  /** El paquete publicado. Queda en memoria y solo se vuelve a leer si cambió su fecha. */
  async function leerPaquete(clave: ClavePublica): Promise<Paquete | null> {
    const marca = await marcaDePaquete(clave);
    if (marca === undefined) return null;
    const previo = guardados.get(clave);
    if (previo?.marca === marca) return previo;
    const contenido = parseBundleDoc(await db.leer(COLECCION_PAQUETES, clave));
    if (contenido === null) return null;
    const cuerpo = JSON.stringify(contenido);
    const p = { marca, contenido, cuerpo, etag: `"${createHash('sha256').update(cuerpo).digest('base64url').slice(0, 27)}"` };
    guardados.set(clave, p);
    return p;
  }

  async function sectores(): Promise<Map<string, string>> {
    const catalogo = coerceBundle('vehiculos_instituciones', (await leerPaquete('vehiculos_instituciones'))?.contenido);
    return sectorMapFromInstitutions(catalogo?.catalogInstituciones);
  }

  const app = crearExpress(config);
  app.use(encabezados('publico', config.sinTls));
  app.use('/api', encabezadosApi, registroPeticiones(registro));

  const { placas, visitas, general } = config.limites;
  const limiteGeneral = limitePorMinuto('general', general, registro);

  app.get('/api/salud', limiteGeneral, salud(pool));

  app.get('/api/publico/paquetes/:clave', limiteGeneral, async (req, res) => {
    const { clave } = req.params;
    if (!esClavePublica(clave)) throw new ErrorDatos('no-encontrado', 'Este contenido no existe.');
    // Sin publicar es un estado normal (textos que nadie ha editado): un 404 ensuciaría la consola de cada visita.
    const p = await leerPaquete(clave) ?? SIN_PUBLICAR;
    // `send` responde 304 si el navegador ya tiene esta versión.
    res.set({ 'Cache-Control': 'no-cache', ETag: p.etag }).type('application/json').send(p.cuerpo);
  });

  app.get('/api/publico/vehiculos/:placa', limitePorMinuto('placas', placas, registro), async (req, res) => {
    const { placa = '' } = req.params;
    for (const candidata of placa.length <= LARGO_MAXIMO_PLACA ? plateCandidates(placa) : []) {
      const d = await db.leer(COLECCIONES.vehiculos, vehicleDocId(candidata));
      if (d) {
        res.json(vehicleDocToJson(d, await sectores()));
        return;
      }
    }
    throw new ErrorDatos('no-encontrado', 'No hay un vehículo registrado con esa placa.');
  });

  const lectorVisita = express.text({ type: ['text/plain', 'application/json'], limit: '8kb' });
  app.post('/api/publico/visitas', limitePorMinuto('visitas', visitas, registro), async (req, res) => {
    // Otra página no debe poder inventar visitas desde el navegador de quien la abre.
    if (req.get('sec-fetch-site') === 'cross-site') throw new ErrorDatos('permiso', 'La solicitud viene de otro sitio.');
    const texto = await leerCuerpo(lectorVisita, req, res);
    if (typeof texto !== 'string') throw new ErrorPeticion(415, 'validacion', 'La solicitud no tiene el formato esperado.');
    const evento = leerEvento(texto);
    if (!evento) throw new ErrorDatos('validacion', 'El evento no es válido.');
    await insertarVisita(pool, evento, { ip: config.guardarIp ? ipDe(req) || null : null });
    res.status(204).end();
  });

  app.use('/api', limiteGeneral, rutaDesconocida);
  app.use(...estaticos(config.carpetaPublico, 'publico'));
  app.use(manejadorErrores(registro));
  return app;
}

function leerEvento(texto: string): EventoNuevo | null {
  try {
    const v: unknown = JSON.parse(texto);
    return esEventoValido(v, { sinTs: true }) ? (v as EventoNuevo) : null;
  } catch {
    return null;
  }
}
