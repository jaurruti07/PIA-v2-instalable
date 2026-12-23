// Visitas del sitio público para la pantalla «Visitas» (`/api/admin/visitas/…`). El servidor decide quién
// lee y quién depura; todo lo leído pasa por coerceEvento: lo que no tenga la forma se descarta.
import { ErrorDatos, MENSAJES } from '../admin/errores';
import type { EventoLeido } from '../visitas/agregacion';
import { coerceEvento, numeroDeClave } from '../visitas/esquema';
import { DIAS_MAXIMOS_CONSULTA, EVENTOS_MAXIMOS_CONSULTA, type DatosVisitas, type Depuracion } from '../visitas/lectura';
import { esObjetoJson, type ClientePanel } from './http';

/** Días por bloque: un avance que se ve moverse. El servidor parte en páginas los bloques con muchas visitas. */
const DIAS_POR_BLOQUE = 7;
/** Pocas: el mismo servidor atiende el sitio público. */
const BLOQUES_A_LA_VEZ = 2;

function aEvento(v: unknown): EventoLeido | null {
  if (!esObjetoJson(v)) return null;
  const { id, dia, ip, ...campos } = v;
  const e = coerceEvento(campos);
  if (!e || typeof id !== 'string' || typeof dia !== 'string' || numeroDeClave(dia) === null) return null;
  return { ...e, id, dia, ...(typeof ip === 'string' && ip ? { ip } : {}) };
}

function aDepuracion(v: unknown): Depuracion | null {
  if (!esObjetoJson(v) || typeof v.dia !== 'string' || numeroDeClave(v.dia) === null) return null;
  return typeof v.por === 'string' && typeof v.ts === 'number' ? { dia: v.dia, por: v.por, ts: v.ts } : null;
}

/** La lista `campo` de la respuesta, con lo que tenga la forma. */
function lista<T>(respuesta: unknown, campo: string, leer: (v: unknown) => T | null): T[] {
  const l = esObjetoJson(respuesta) ? respuesta[campo] : undefined;
  if (!Array.isArray(l)) throw new ErrorDatos('interno', MENSAJES.interno);
  return (l as unknown[]).flatMap((x) => {
    const leido = leer(x);
    return leido === null ? [] : [leido];
  });
}

/** `siguiente` de la respuesta: dónde sigue el bloque, o null si ya se leyó entero. */
function cursor(respuesta: unknown): string | null {
  const s = esObjetoJson(respuesta) ? respuesta.siguiente ?? null : null;
  if (s !== null && typeof s !== 'string') throw new ErrorDatos('interno', MENSAJES.interno);
  return s;
}

const clave = (v: unknown): string | null => (typeof v === 'string' && numeroDeClave(v) !== null ? v : null);

export function crearLectorVisitasRest(cliente: ClientePanel): DatosVisitas {
  return {
    async leerDias(desde, hasta, { alAvanzar, senal } = {}) {
      if (!Number.isInteger(desde) || !Number.isInteger(hasta) || hasta < desde) throw new ErrorDatos('validacion', 'El rango de fechas no es válido.');
      const total = hasta - desde + 1;
      if (total > DIAS_MAXIMOS_CONSULTA) throw new ErrorDatos('validacion', `El rango no puede pasar de ${DIAS_MAXIMOS_CONSULTA} días.`);
      const eventos: EventoLeido[] = [];
      let siguiente = desde;
      let hechos = 0;
      let completa = true;
      const lleno = () => eventos.length >= EVENTOS_MAXIMOS_CONSULTA;
      const trabajador = async () => {
        while (siguiente <= hasta) {
          const a = siguiente;
          const b = Math.min(hasta, a + DIAS_POR_BLOQUE - 1);
          siguiente = b + 1;
          let tras: string | null = null;
          do {
            if (lleno()) {
              completa = false;
              return;
            }
            senal?.throwIfAborted();
            const r = await cliente.pedir('GET', `visitas/eventos?desde=${a}&hasta=${b}${tras === null ? '' : `&tras=${encodeURIComponent(tras)}`}`, { senal });
            for (const e of lista(r, 'eventos', aEvento)) eventos.push(e);
            const sigue = cursor(r);
            // Una página que no avanza se pediría sin fin.
            if (sigue !== null && sigue === tras) throw new ErrorDatos('interno', MENSAJES.interno);
            tras = sigue;
          } while (tras !== null);
          hechos += b - a + 1;
          alAvanzar?.({ hechos, total });
        }
      };
      await Promise.all(Array.from({ length: BLOQUES_A_LA_VEZ }, trabajador));
      return { eventos, completa };
    },

    diasGuardados: async () => lista(await cliente.pedir('GET', 'visitas/dias'), 'dias', clave).sort(),

    purgarAntesDe: async (dia) => lista(
      await cliente.pedir('POST', 'visitas/depurar', { cuerpo: { antesDe: dia }, sinRespuesta: MENSAJES.sinRespuesta }), 'dias', clave
    ).sort(),

    // Por el día borrado (la clave dNNNNN tiene ancho fijo), no por cuándo se borró.
    depuraciones: async () => lista(await cliente.pedir('GET', 'visitas/depuraciones'), 'depuraciones', aDepuracion)
      .sort((a, b) => b.dia.localeCompare(a.dia))
  };
}
