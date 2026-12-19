// Cobertura de los catálogos estáticos por idioma, calculada AL COMPILAR (componente de servidor):
// porcentaje de textos con traducción propia y número de borradores automáticos sin revisar, más el
// estado declarado en messages/<idioma>/_estado.json. En el navegador, si el panel publicó ediciones
// del idioma, el resumen del paquete i18n_<idioma> reemplaza estos números (ver InfoTraduccion.tsx).
import { aplanarMensajes, coerceEstadoCatalogo, resumenCatalogo, ESTADO_CATALOGO_ES, type EstadoCatalogo, type ResumenCobertura } from '@pia/datos';
import { ESPACIOS, type Espacio, type Mensajes } from './catalogos';
import { IDIOMAS, type Idioma } from './idiomas';

export interface CoberturaIdioma {
  estado: EstadoCatalogo;
  resumen: ResumenCobertura;
}

async function json(idioma: Idioma, archivo: string): Promise<unknown> {
  try {
    return ((await import(`../../messages/${idioma}/${archivo}.json`)) as { default: unknown }).default;
  } catch {
    return null;
  }
}

async function plano(idioma: Idioma): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const e of ESPACIOS as readonly Espacio[]) aplanarMensajes((await json(idioma, e)) as Mensajes | null, e, out);
  return out;
}

let calculada: Promise<Record<Idioma, CoberturaIdioma>> | null = null;

export function coberturaIdiomas(): Promise<Record<Idioma, CoberturaIdioma>> {
  calculada ??= (async () => {
    const es = await plano('es');
    const out = {} as Record<Idioma, CoberturaIdioma>;
    for (const idioma of IDIOMAS) {
      const estado = idioma === 'es' ? ESTADO_CATALOGO_ES : coerceEstadoCatalogo(await json(idioma, '_estado'));
      out[idioma] = { estado, resumen: idioma === 'es' ? resumenCatalogo(es, es, true) : resumenCatalogo(es, await plano(idioma), estado.revisado) };
    }
    return out;
  })();
  return calculada;
}
