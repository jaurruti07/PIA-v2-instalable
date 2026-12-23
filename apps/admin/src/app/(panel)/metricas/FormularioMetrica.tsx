'use client';
// Formulario de una métrica del portal. La validación real está en validarMetrica (@pia/datos/admin),
// que corre en el servidor. El ícono es una clase Font Awesome que dibuja la portada pública (selector
// compartido con los KPI: components/SelectorIcono.tsx).
import { useState, type FormEvent } from 'react';
import { type EntradaMetrica, type MetricaPortal } from '@pia/datos/admin';
import { Campo, ErrorFormulario } from '@/components/Campo';
import { SelectorIcono } from '@/components/SelectorIcono';
import { PieFormulario } from '@/components/FormularioDialogo';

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

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onGuardar(v);
  };

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{registro ? `Editar métrica «${registro.titulo}»` : 'Nueva métrica'}</h2>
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
      <SelectorIcono valor={v.icono} onCambiar={(icono) => setV((x) => ({ ...x, icono }))} obligatorio error={campos.icono} maxLength={100} />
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
      <PieFormulario guardando={guardando} onCancelar={onCancelar} />
    </form>
  );
}
