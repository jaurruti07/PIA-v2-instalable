'use client';
// Guía multilingüe (pia_multilingual_guide -> paquete público `multilingual`): diccionario de
// traducciones de los textos editables, guía por voz de la portada y guía de Canales.
import { useCallback, useState } from 'react';
import { useConfirmarDescarte } from '@/components/CambiosPendientes';
import {
  MODULOS_TEXTOS, catalogoTextos, type EstadoMultilingue, type ModuloTextos
} from '@pia/datos/admin';
import { datos } from '@/lib/datos';
import { useCarga } from '@/lib/useCarga';
import { Diccionario } from './Diccionario';
import type { TextoParaTraducir } from './EstadoTraducciones';
import { GuiaCanales, GuiaPortal } from './Guias';
import { EncabezadoPagina } from '@/components/Pagina';
import { Pestanas, idPanel, idPestana } from '@/components/Pestanas';

type Pestana = 'diccionario' | 'portal' | 'canales';
const PESTANAS: readonly [Pestana, string][] = [['diccionario', 'Diccionario y estado de traducciones'], ['portal', 'Guía de la portada'], ['canales', 'Guía de Canales']];

/**
 * Textos editables de todas las páginas con su español vigente. Las páginas cuyos textos la cuenta no
 * puede leer (reglas) se toman con el texto original del catálogo y se avisa.
 */
async function textosParaTraducir(): Promise<{ textos: TextoParaTraducir[]; aviso: string }> {
  const resultados = await Promise.allSettled(MODULOS_TEXTOS.map((m) => datos().leerTextos(m)));
  const sinAcceso: string[] = [];
  const textos = MODULOS_TEXTOS.flatMap((m: ModuloTextos, i) => {
    const r = resultados[i];
    const cat = catalogoTextos(m);
    if (r?.status === 'fulfilled') {
      return r.value.textos.map((t) => ({ modulo: m, tituloModulo: cat.titulo, clave: t.clave, etiqueta: t.etiqueta, porDefecto: t.porDefecto, traducciones: t.traducciones, actual: t.actual }));
    }
    sinAcceso.push(cat.titulo);
    return cat.entradas.map((t) => ({ modulo: m, tituloModulo: cat.titulo, clave: t.clave, etiqueta: t.etiqueta, porDefecto: t.porDefecto, traducciones: t.traducciones, actual: t.porDefecto }));
  });
  const aviso = sinAcceso.length
    ? `Su cuenta no puede leer los textos guardados de: ${sinAcceso.join(', ')}. Para esas páginas se usa el texto original; si alguien lo editó, el estado puede diferir.`
    : '';
  return { textos, aviso };
}

export function GuiaMultilingue() {
  const { valor: estado, error, recargar, fijar } = useCarga<EstadoMultilingue>(useCallback(() => datos().leerMultilingue(), []));
  const { valor: textos } = useCarga(useCallback(() => textosParaTraducir(), []));
  const [pestana, fijarPestana] = useState<Pestana>('diccionario');
  const confirmarDescarte = useConfirmarDescarte();
  // Cambiar de pestaña desmonta el editor: con cambios sin guardar, se pregunta antes.
  const setPestana = (p: Pestana) => { if (p !== pestana) void confirmarDescarte().then((ok) => { if (ok) fijarPestana(p); }); };

  return (
    <section className="seccion">
      <EncabezadoPagina titulo="Guía multilingüe"
        descripcion="Traducciones del sitio público a los idiomas mayas e inglés. El sitio usa primero el diccionario, luego la traducción propia de su catálogo y, si no hay ninguna, muestra el texto en español." />
      <Pestanas pestanas={PESTANAS.map(([id, nombre]) => ({ id, nombre }))} activa={pestana} onCambiar={setPestana} etiqueta="Secciones de la guía" prefijo="guia" />
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!estado ? (error ? null : <p role="status">Cargando…</p>) : (
        <div role="tabpanel" id={idPanel('guia', pestana)} aria-labelledby={idPestana('guia', pestana)}>
          {pestana === 'diccionario' ? (
            textos ? <Diccionario estado={estado} textos={textos.textos} avisoTextos={textos.aviso} fijar={fijar} recargar={recargar} /> : <p role="status">Cargando textos…</p>
          ) : pestana === 'portal' ? (
            <GuiaPortal estado={estado} fijar={fijar} recargar={recargar} />
          ) : (
            <GuiaCanales estado={estado} fijar={fijar} recargar={recargar} />
          )}
        </div>
      )}
    </section>
  );
}
