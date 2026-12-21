'use client';
// Elegir una imagen sin subir archivos (no hay Cloud Storage en el plan gratuito): una de las
// imágenes que publica el sitio público (lista del optimizador de apps/publico) o una dirección https.
// Las imágenes del sitio se eligen viendo su miniatura (generada al compilar en /miniaturas/, ver
// scripts/miniaturas.mjs): grupo de botones de opción nativos, operable con el teclado (Tab entra al
// grupo, las flechas cambian la elección). Una dirección externa no se puede previsualizar: la CSP del
// panel solo admite imágenes propias; se informa cómo la verá el sitio público con estadoImagen().
import { useId, useState } from 'react';
import { DESCRIPCION_ESTADO_IMAGEN, estadoImagen, imagenesElegibles } from '@pia/datos/admin';
import { InsigniaImagen, MiniaturaImagen } from './InsigniaImagen';

interface Props {
  leyenda: string;
  valor: string;
  error?: string | undefined;
  onCambiar: (url: string) => void;
}

const ELEGIBLES = imagenesElegibles();
const nombreArchivo = (u: string) => u.replace('/img/', '');

export function SelectorImagen({ leyenda, valor, error, onCambiar }: Props) {
  const id = useId();
  const delSitio = ELEGIBLES.includes(valor);
  const [origen, setOrigen] = useState<'sitio' | 'externa'>(delSitio || !valor.startsWith('https://') ? 'sitio' : 'externa');
  const estado = estadoImagen(valor);
  const describe = `${id}-estado${error ? ` ${id}-error` : ''}`;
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
          <p className="etiqueta-galeria" id={`${id}-galeria`}>Imagen ({ELEGIBLES.length} disponibles)</p>
          {valor && !delSitio ? (
            <p className="ayuda">Actual: <span className="url-imagen">{valor}</span> (no está en la lista). Elija una de las imágenes.</p>
          ) : null}
          <div className="galeria-imagenes" role="radiogroup" aria-labelledby={`${id}-galeria`}
            aria-invalid={error ? true : undefined} aria-describedby={describe}>
            {ELEGIBLES.map((u) => (
              <label key={u} className="opcion-imagen">
                <input type="radio" className="solo-lectores" name={`${id}-sitio`} value={u} checked={valor === u}
                  onChange={() => onCambiar(u)} />
                <span className="tarjeta-imagen">
                  <MiniaturaImagen url={u} />
                  <span className="nombre-imagen">{nombreArchivo(u)}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="campo">
          <label htmlFor={`${id}-url`}>Dirección https de la imagen</label>
          <input id={`${id}-url`} type="url" inputMode="url" value={valor} maxLength={500} placeholder="https://"
            onChange={(e) => onCambiar(e.target.value.trim())}
            aria-invalid={error ? true : undefined} aria-describedby={describe} />
          <p className="ayuda">
            El panel no puede mostrar una vista previa de imágenes de otros sitios: su política de seguridad (CSP)
            solo admite imágenes propias. Revise cómo se ve en el sitio público después de guardar.
          </p>
        </div>
      )}
      <div id={`${id}-estado`} className="estado-imagen">
        {valor ? (
          <>
            <MiniaturaImagen url={valor} grande />
            <p className="ayuda">
              <span className="solo-lectores">Imagen elegida: </span>
              <InsigniaImagen url={valor} miniatura={false} /> <span className="url-imagen">{valor}</span> — {DESCRIPCION_ESTADO_IMAGEN[estado]}
            </p>
          </>
        ) : <p className="ayuda">Sin imagen elegida.</p>}
      </div>
      {error ? <p className="error-campo" id={`${id}-error`}>{error}</p> : null}
    </fieldset>
  );
}
