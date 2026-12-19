// Catálogos de mensajes: un archivo JSON por idioma y espacio de nombres
// (messages/<idioma>/<espacio>.json). Un archivo por espacio evita que varias páginas migradas en
// paralelo editen el mismo JSON.
//
// Para agregar un espacio de nombres (p. ej. al migrar una página): crear messages/es/<espacio>.json
// y añadir el nombre aquí.
import type { Idioma } from './idiomas';
import { IDIOMA_POR_DEFECTO } from './idiomas';

export const ESPACIOS = ['comun', 'vehiculos', 'escaner', 'exportar', 'tableros', 'riesgo', 'directorio', 'canales', 'inicio'] as const;
export type Espacio = (typeof ESPACIOS)[number];

export type Mensajes = { [clave: string]: string | Mensajes };

async function cargar(idioma: Idioma, espacio: Espacio): Promise<Mensajes> {
  try {
    const mod = (await import(`../../messages/${idioma}/${espacio}.json`)) as { default: Mensajes };
    return mod.default;
  } catch {
    // El idioma aún no tiene ese archivo: se usa el español.
    return {};
  }
}

function esObjeto(v: unknown): v is Mensajes {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Mezcla profunda: lo traducido reemplaza al español clave por clave; lo vacío no reemplaza. */
export function mezclarMensajes(base: Mensajes, encima: Mensajes): Mensajes {
  const out: Mensajes = { ...base };
  for (const [k, v] of Object.entries(encima)) {
    const previo = out[k];
    if (esObjeto(v) && esObjeto(previo)) out[k] = mezclarMensajes(previo, v);
    else if (typeof v === 'string' && v.trim() !== '') out[k] = v;
  }
  return out;
}

/** Mensajes completos de un idioma, con el español de respaldo para lo que falte. */
export async function mensajesDe(idioma: Idioma): Promise<Mensajes> {
  const out: Mensajes = {};
  for (const espacio of ESPACIOS) {
    const base = await cargar(IDIOMA_POR_DEFECTO, espacio);
    const traducido = idioma === IDIOMA_POR_DEFECTO ? {} : await cargar(idioma, espacio);
    out[espacio] = mezclarMensajes(base, traducido);
  }
  return out;
}
