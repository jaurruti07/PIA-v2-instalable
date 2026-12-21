// «Verificar publicación» (hallazgo A01-04 de docs/seguridad/owasp-top10.md): compara un paquete
// público publicado con el que dan hoy las colecciones, sin Firebase (se prueba con datos sueltos).

import type { BundleKey } from '../tipos';
import { parseBundleDoc } from '../firebase/modelo';
import type { ConteosVerificacion, VerificacionPaquete } from './admin-data';
import { SEPARADOR_DOCUMENTO, esMapa, etiquetaCampo, identidad, nombreElemento, parVisible } from './auditoria';

type Obj = Record<string, unknown>;

function conteo(data: object | null): number | null {
  const n = (data as { itemCount?: unknown } | null)?.itemCount;
  return typeof n === 'number' ? n : null;
}

/** Igualdad profunda sin importar el orden de las claves de un objeto. */
function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => igual(x, b[i]));
  }
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && igual((a as Obj)[k], (b as Obj)[k]));
}

const NIVEL_MAXIMO = 4;

/** Clase de una diferencia: registro solo publicado, solo en los datos del panel, o un campo distinto. */
type Clase = 'solo-publicado' | 'solo-panel' | 'campo';
interface Diferencia { clase: Clase; texto: string }

function corto(t: string | null): string {
  if (t === null) return '(no existe)';
  if (t === '') return '(vacío)';
  return t.length > 120 ? `«${t.slice(0, 117)}…»` : `«${t}»`;
}

/**
 * Cada diferencia en palabras, hasta el campo: «Canales › «MAGA» (#12) › Correo: publicado «a@x», datos
 * del panel «b@x»». Las listas de registros se comparan elemento por elemento por su id (o posición).
 */
function diferenciasPaquete(ruta: string, pub: unknown, nuevo: unknown, out: Diferencia[], nivel = 0): void {
  if (igual(pub, nuevo)) return;
  const sep = ruta ? SEPARADOR_DOCUMENTO : '';
  if (nivel < NIVEL_MAXIMO && Array.isArray(pub) && Array.isArray(nuevo) && (pub as unknown[]).every(esMapa) && (nuevo as unknown[]).every(esMapa)) {
    const porId = new Map((pub as Obj[]).map((e, i) => [identidad(e, i), { e, i }] as const));
    const vistos = new Set<string>();
    (nuevo as Obj[]).forEach((e, i) => {
      const id = identidad(e, i);
      vistos.add(id);
      const previo = porId.get(id);
      const nombre = `${ruta}${sep}${nombreElemento(e, i)}`;
      if (previo) diferenciasPaquete(nombre, previo.e, e, out, nivel + 1);
      else out.push({ clase: 'solo-panel', texto: `${nombre}: está en los datos del panel y no en lo publicado` });
    });
    for (const [id, { e, i }] of porId) if (!vistos.has(id)) out.push({ clase: 'solo-publicado', texto: `${ruta}${sep}${nombreElemento(e, i)}: está publicado y no en los datos del panel` });
    return;
  }
  if (nivel < NIVEL_MAXIMO && esMapa(pub) && esMapa(nuevo)) {
    for (const k of new Set([...Object.keys(pub), ...Object.keys(nuevo)])) {
      diferenciasPaquete(`${ruta}${sep}${etiquetaCampo(k)}`, pub[k], nuevo[k], out, nivel + 1);
    }
    return;
  }
  const [a, b] = parVisible(pub, nuevo);
  out.push({ clase: 'campo', texto: `${ruta || 'Contenido'}: publicado ${corto(a)}, datos del panel ${corto(b)}` });
}

const ORDEN_CLASE: Readonly<Record<Clase, number>> = { 'solo-publicado': 0, 'solo-panel': 1, campo: 2 };

/**
 * Qué difiere: TODAS las diferencias, primero los registros que están solo en lo publicado (un registro
 * forjado) o solo en los datos del panel, luego los campos; y un resumen con los conteos.
 */
function describir(pub: unknown, nuevo: unknown): { detalle: string; diferencias: string[]; conteos: ConteosVerificacion } {
  const todas: Diferencia[] = [];
  diferenciasPaquete('', pub, nuevo, todas);
  todas.sort((x, y) => ORDEN_CLASE[x.clase] - ORDEN_CLASE[y.clase]);
  const conteos: ConteosVerificacion = {
    soloPublicados: todas.filter((d) => d.clase === 'solo-publicado').length,
    soloPanel: todas.filter((d) => d.clase === 'solo-panel').length,
    campos: todas.filter((d) => d.clase === 'campo').length
  };
  return { detalle: todas.length ? resumenConteos(conteos) : 'El contenido es distinto.', diferencias: todas.map((d) => d.texto), conteos };
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** «3 diferencias: 1 registro solo publicado, 1 solo en los datos del panel, 1 campo distinto.» */
function resumenConteos(c: ConteosVerificacion): string {
  const total = c.soloPublicados + c.soloPanel + c.campos;
  const partes = [
    c.soloPublicados ? plural(c.soloPublicados, 'registro solo publicado (no está en los datos del panel)', 'registros solo publicados (no están en los datos del panel)') : '',
    c.soloPanel ? plural(c.soloPanel, 'registro solo en los datos del panel (sin publicar)', 'registros solo en los datos del panel (sin publicar)') : '',
    c.campos ? plural(c.campos, 'campo distinto', 'campos distintos') : ''
  ].filter(Boolean);
  return `${plural(total, 'diferencia', 'diferencias')}: ${partes.join(', ')}.`;
}

/** Compara el documento publicado (`published_data/{clave}`) con el recalculado (sin escribir). */
export function compararPaquete(clave: BundleKey, publicado: object | null, recalculado: object | null): VerificacionPaquete {
  const base = { clave, publicados: conteo(publicado), recalculados: conteo(recalculado) };
  if (!recalculado) return { ...base, estado: 'error', detalle: 'No se pudo recalcular el paquete.', diferencias: [] };
  if (!publicado) return { ...base, estado: 'sin-publicar', detalle: 'El paquete no existe en el sitio público.', diferencias: [] };
  const a = parseBundleDoc(publicado);
  const b = parseBundleDoc(recalculado);
  if (igual(a, b)) return { ...base, estado: 'igual', detalle: '', diferencias: [] };
  return { ...base, estado: 'distinto', ...describir(a, b) };
}
