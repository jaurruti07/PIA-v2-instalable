'use client';
// Selector de ícono Font Awesome: galería de íconos sugeridos (radios), campo para escribir la clase y
// vista previa. Lo usan las métricas de la portada y los KPI de las cabeceras de los módulos, que el
// sitio público dibuja con la misma hoja de Font Awesome Free 6. El panel la carga empaquetada y servida
// desde sí mismo (CSP font-src/style-src 'self'), solo en las rutas que usan este selector.
import '@fortawesome/fontawesome-free/css/all.min.css';
import '@/styles/miniaturas.css';
import { useId } from 'react';
import { sanitizeIconClass } from '@pia/datos';
import { GALERIA_ICONOS_METRICAS } from '@pia/datos/admin';
import { Campo } from './Campo';

interface Props {
  valor: string;
  onCambiar: (clase: string) => void;
  error?: string | undefined;
  obligatorio?: boolean;
  maxLength: number;
}

export function SelectorIcono({ valor, onCambiar, error, obligatorio = false, maxLength }: Props) {
  const id = useId();
  // Clase saneada igual que al guardar ('' si no es válida): es la que se previsualiza.
  const limpio = sanitizeIconClass(valor, '');
  const enGaleria = GALERIA_ICONOS_METRICAS.some((g) => g.clase === limpio);
  return (
    <fieldset className="selector-icono">
      <legend>Ícono</legend>
      <p className="ayuda" id={`${id}-galeria`}>
        Elija uno de la galería ({GALERIA_ICONOS_METRICAS.length} sugeridos){enGaleria || !valor.trim() ? '' : '; la clase actual no está en la galería'} o escriba la clase abajo.
      </p>
      <div className="galeria-iconos" role="radiogroup" aria-labelledby={`${id}-galeria`}>
        {GALERIA_ICONOS_METRICAS.map((g) => (
          <label key={g.clase} className="opcion-icono" title={g.clase}>
            <input type="radio" className="solo-lectores" name={`${id}-icono`} value={g.clase} checked={limpio === g.clase}
              onChange={() => onCambiar(g.clase)} />
            <span className="opcion-icono-tarjeta"><i className={g.clase} aria-hidden="true" />{g.etiqueta}</span>
          </label>
        ))}
      </div>
      <div className="campo-icono">
        <Campo etiqueta="Clase del ícono (Font Awesome)" value={valor} onChange={(e) => onCambiar(e.target.value)} obligatorio={obligatorio} error={error}
          maxLength={maxLength} ayuda="Ej. fas fa-shield-alt. Cualquier ícono gratuito de Font Awesome 6 (fas, far, fab)." />
        <div className="campo">
          <span className="etiqueta-galeria" aria-hidden="true">Vista previa</span>
          {limpio ? (
            <span className="vista-icono" role="img" aria-label={`Vista previa del ícono ${limpio}`}>
              <i className={limpio} aria-hidden="true" />
            </span>
          ) : (
            <span className="vista-icono invalido">{valor.trim() ? 'Clase no válida' : 'Sin ícono'}</span>
          )}
        </div>
      </div>
    </fieldset>
  );
}
