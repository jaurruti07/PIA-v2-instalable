'use client';
// Qué ve el público en cada idioma para los textos editables: traducido por el diccionario, por el
// catálogo del sitio, con traducción del catálogo DESACTUALIZADA (se editó el español y el idioma sigue
// mostrando la traducción del texto original) o sin traducción (se ve en español). Usa la misma regla
// que el sitio público (traduccionVisible -> resolverTexto).
import { useMemo, useState } from 'react';
import {
  MAX_LARGO_TERMINO, idiomasSitio, traduccionVisible,
  type EntradaTexto, type EstadoMultilingue, type FuenteTraduccion, type ModuloTextos
} from '@pia/datos/admin';
import { plural } from '@/lib/formato';

export interface TextoParaTraducir extends Pick<EntradaTexto, 'clave' | 'etiqueta' | 'porDefecto' | 'traducciones'> {
  modulo: ModuloTextos;
  tituloModulo: string;
  /** Texto en español vigente (editado o el original). */
  actual: string;
}

const ETIQUETA: Readonly<Record<FuenteTraduccion, string>> = {
  diccionario: 'Diccionario',
  catalogo: 'Catálogo del sitio',
  'catalogo-desactualizado': 'Catálogo desactualizado',
  falta: 'Sin traducción'
};

interface Props {
  textos: TextoParaTraducir[];
  estado: EstadoMultilingue;
  aviso: string;
  onProponer: (textoEs: string, idiomaHeredado: string) => void;
}

export function EstadoTraducciones({ textos, estado, aviso, onProponer }: Props) {
  const idiomas = useMemo(() => idiomasSitio().filter((i) => i.codigo !== 'es'), []);
  const [idioma, setIdioma] = useState(idiomas[0]?.claveHeredada ?? 'en');

  const porIdioma = useMemo(() => idiomas.map((i) => {
    const dic = estado.diccionario[i.claveHeredada]?.terminos ?? null;
    const filas = textos.map((t) => ({ t, v: traduccionVisible(t, t.actual, i.claveHeredada, dic) }));
    const cuenta = { diccionario: 0, catalogo: 0, 'catalogo-desactualizado': 0, falta: 0 } as Record<FuenteTraduccion, number>;
    for (const f of filas) cuenta[f.v.fuente] += 1;
    return { idioma: i, filas, cuenta };
  }), [idiomas, textos, estado]);

  const elegido = porIdioma.find((x) => x.idioma.claveHeredada === idioma);
  const faltantes = elegido?.filas.filter((f) => f.v.fuente === 'falta' || f.v.fuente === 'catalogo-desactualizado') ?? [];

  return (
    <section aria-labelledby="titulo-estado-traducciones">
      <h2 id="titulo-estado-traducciones">Estado de las traducciones del sitio</h2>
      <p className="tenue">
        {textos.length} textos editables. Para cada idioma: de dónde sale lo que ve el público. «Sin traducción» y «Catálogo desactualizado»
        se corrigen agregando el texto en español al diccionario del idioma.
      </p>
      {aviso ? <p className="aviso-fijo aviso-info" role="status">{aviso}</p> : null}
      <div className="tabla-contenedor">
        <table className="tabla tabla-compacta tabla-idiomas">
          <caption className="solo-lectores">Textos editables por idioma y fuente de la traducción</caption>
          <thead>
            <tr><th scope="col">Idioma</th>{(Object.keys(ETIQUETA) as FuenteTraduccion[]).map((f) => <th key={f} scope="col">{ETIQUETA[f]}</th>)}</tr>
          </thead>
          <tbody>
            {porIdioma.map((x) => (
              <tr key={x.idioma.codigo}>
                <th scope="row">{x.idioma.nombre}</th>
                {(Object.keys(ETIQUETA) as FuenteTraduccion[]).map((f) => <td key={f}>{x.cuenta[f]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="estado-idioma">Ver lo que falta en</label>
          <select id="estado-idioma" value={idioma} onChange={(e) => setIdioma(e.target.value)}>
            {idiomas.map((i) => <option key={i.codigo} value={i.claveHeredada}>{i.nombre}</option>)}
          </select>
        </div>
      </div>
      <details>
        <summary>{plural(faltantes.length, 'texto', 'textos')} sin traducción o con traducción desactualizada en {elegido?.idioma.nombre}</summary>
        <ul className="lista-pendientes">
          {faltantes.map(({ t, v }) => (
            <li key={`${t.modulo}:${t.clave}`}>
              <strong>{t.actual}</strong> <span className={`insignia ${v.fuente === 'falta' ? 'roja' : 'ambar'}`}>{ETIQUETA[v.fuente]}</span>
              <div className="tenue">{t.tituloModulo} · {t.etiqueta} · <code>{t.clave}</code>{v.fuente === 'catalogo-desactualizado' ? ` · hoy muestra: «${v.texto}»` : ''}</div>
              {t.actual.trim().length <= MAX_LARGO_TERMINO ? (
                <button type="button" className="boton pequeno" onClick={() => onProponer(t.actual.trim(), idioma)}>Agregar al diccionario</button>
              ) : <span className="tenue">Más de {MAX_LARGO_TERMINO} caracteres: no se puede traducir con el diccionario.</span>}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
