'use client';
// Formulario de una métrica del portal. La validación real está en validarMetrica (@pia/datos/admin)
// y en firestore.rules. El ícono es una clase Font Awesome que dibuja la portada pública; este panel
// no carga Font Awesome (CSP sin terceros), así que se elige por nombre en la galería.
import { useState, type FormEvent } from 'react';
import { GALERIA_ICONOS_METRICAS, type EntradaMetrica, type MetricaPortal } from '@pia/datos/admin';
import { Campo, CampoSeleccion, ErrorFormulario } from '@/components/Campo';

const SUFIJOS = ['+', '%', 'N/A'];

interface Props {
  tituloId: string;
  registro: MetricaPortal | null;
  total: number;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (e: EntradaMetrica) => void;
  onCancelar: () => void;
}

export function FormularioMetrica({ tituloId, registro, total, error, campos, guardando, onGuardar, onCancelar }: Props) {
  const [v, setV] = useState(() => ({
    valor: registro ? String(registro.valor) : '',
    sufijo: registro?.sufijo ?? '',
    titulo: registro?.titulo ?? '',
    descripcion: registro?.descripcion ?? '',
    icono: registro?.icono ?? 'fas fa-chart-line',
    activo: registro?.activo ?? true,
    orden: String(registro?.orden ?? total + 1)
  }));
  const texto = (campo: 'valor' | 'sufijo' | 'titulo' | 'descripcion' | 'icono' | 'orden') =>
    (e: { target: { value: string } }) => setV((x) => ({ ...x, [campo]: e.target.value }));
  const enGaleria = GALERIA_ICONOS_METRICAS.some((g) => g.clase === v.icono);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onGuardar(v);
  };

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{registro ? `Editar métrica #${registro.id}` : 'Nueva métrica'}</h2>
      <ErrorFormulario mensaje={error} />
      <div className="rejilla">
        <Campo etiqueta="Valor" inputMode="numeric" value={v.valor} onChange={texto('valor')} obligatorio error={campos.valor} maxLength={8}
          ayuda="Número entero entre 0 y 10,000,000." />
        <Campo etiqueta="Sufijo (opcional)" value={v.sufijo} onChange={texto('sufijo')} error={campos.sufijo} maxLength={12} list="sufijos-metrica"
          ayuda={`Se muestra junto al valor. Sugeridos: ${SUFIJOS.join(', ')}.`} />
        <datalist id="sufijos-metrica">{SUFIJOS.map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      <Campo etiqueta="Título" value={v.titulo} onChange={texto('titulo')} obligatorio error={campos.titulo} maxLength={120} />
      <Campo etiqueta="Texto debajo de la métrica (opcional)" value={v.descripcion} onChange={texto('descripcion')} error={campos.descripcion} maxLength={240} />
      <div className="rejilla">
        <CampoSeleccion etiqueta="Ícono de la galería" value={enGaleria ? v.icono : ''} onChange={(e) => { if (e.target.value) setV((x) => ({ ...x, icono: e.target.value })); }}>
          {enGaleria ? null : <option value="">Otro (clase escrita a mano)</option>}
          {GALERIA_ICONOS_METRICAS.map((g) => <option key={g.clase} value={g.clase}>{g.etiqueta} ({g.clase})</option>)}
        </CampoSeleccion>
        <Campo etiqueta="Clase del ícono (Font Awesome)" value={v.icono} onChange={texto('icono')} obligatorio error={campos.icono} maxLength={100}
          ayuda="Ej. fas fa-shield-alt" />
      </div>
      <div className="rejilla">
        <Campo etiqueta="Posición" inputMode="numeric" value={v.orden} onChange={texto('orden')} error={campos.orden} maxLength={3}
          ayuda={`1 = primera. Hay ${total} métricas.`} />
        <div className="campo">
          <label className="casilla">
            <input type="checkbox" checked={v.activo} onChange={(e) => setV((x) => ({ ...x, activo: e.target.checked }))} />
            <span>Visible en la portada</span>
          </label>
        </div>
      </div>
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  );
}
