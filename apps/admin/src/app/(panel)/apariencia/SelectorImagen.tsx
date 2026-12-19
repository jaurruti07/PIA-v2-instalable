'use client';
// Elegir una imagen sin subir archivos (no hay Cloud Storage en el plan gratuito): una de las
// imágenes que publica el sitio público (lista del optimizador de apps/publico) o una dirección https.
// El panel no puede mostrar la imagen (su CSP solo admite imágenes propias): se informa cómo la verá
// el sitio público con estadoImagen().
import { useId, useState } from 'react';
import { DESCRIPCION_ESTADO_IMAGEN, estadoImagen, imagenesElegibles } from '@pia/datos/admin';
import { InsigniaImagen } from './InsigniaImagen';

interface Props {
  leyenda: string;
  valor: string;
  error?: string | undefined;
  onCambiar: (url: string) => void;
}

const ELEGIBLES = imagenesElegibles();

export function SelectorImagen({ leyenda, valor, error, onCambiar }: Props) {
  const id = useId();
  const delSitio = ELEGIBLES.includes(valor);
  const [origen, setOrigen] = useState<'sitio' | 'externa'>(delSitio || !valor.startsWith('https://') ? 'sitio' : 'externa');
  const estado = estadoImagen(valor);
  return (
    <fieldset className="selector-imagen">
      <legend>{leyenda}</legend>
      <div className="opciones-origen" role="radiogroup" aria-label="Origen de la imagen">
        <label className="casilla">
          <input type="radio" name={`${id}-origen`} checked={origen === 'sitio'} onChange={() => setOrigen('sitio')} />
          <span>Imagen del sitio público</span>
        </label>
        <label className="casilla">
          <input type="radio" name={`${id}-origen`} checked={origen === 'externa'} onChange={() => setOrigen('externa')} />
          <span>Dirección externa (https)</span>
        </label>
      </div>
      {origen === 'sitio' ? (
        <div className="campo">
          <label htmlFor={`${id}-sitio`}>Imagen</label>
          <select id={`${id}-sitio`} value={delSitio ? valor : ''} onChange={(e) => onCambiar(e.target.value)}
            aria-invalid={error ? true : undefined} aria-describedby={`${id}-estado${error ? ` ${id}-error` : ''}`}>
            <option value="" disabled>{valor && !delSitio ? `Actual: ${valor} (no está en la lista)` : 'Elija una imagen…'}</option>
            {ELEGIBLES.map((u) => <option key={u} value={u}>{u.replace('/img/', '')}</option>)}
          </select>
        </div>
      ) : (
        <div className="campo">
          <label htmlFor={`${id}-url`}>Dirección https de la imagen</label>
          <input id={`${id}-url`} type="url" inputMode="url" value={valor} maxLength={500} placeholder="https://"
            onChange={(e) => onCambiar(e.target.value.trim())}
            aria-invalid={error ? true : undefined} aria-describedby={`${id}-estado${error ? ` ${id}-error` : ''}`} />
        </div>
      )}
      <p id={`${id}-estado`} className="ayuda">
        {valor ? <><InsigniaImagen url={valor} /> <span className="url-imagen">{valor}</span> — {DESCRIPCION_ESTADO_IMAGEN[estado]}</> : 'Sin imagen elegida.'}
      </p>
      {error ? <p className="error-campo" id={`${id}-error`}>{error}</p> : null}
    </fieldset>
  );
}
