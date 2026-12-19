'use client';
// Formularios de un KPI y de una imagen de fondo. Arman la lista completa de la parte editada (la que
// se guarda) con el registro nuevo o cambiado; la validación final está en @pia/datos
// (validarKpis / validarFondos), que devuelve errores por campo `kpi.<id>.<campo>` / `fondo.<id>.<campo>`.
import { useState, type FormEvent } from 'react';
import type { EstadoUiModulo, FondoAdmin, KpiAdmin } from '@pia/datos/admin';
import { Campo, CampoSeleccion, CampoTexto, ErrorFormulario } from '@/components/Campo';
import { SelectorImagen } from './SelectorImagen';

interface Base<T> {
  tituloId: string;
  estado: EstadoUiModulo;
  registro: T | null;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onCancelar: () => void;
}

function siguienteId(lista: readonly { id: number }[]): number {
  return lista.reduce((m, x) => Math.max(m, x.id), 0) + 1;
}

export function FormularioKpi({ tituloId, estado, registro, error, campos, guardando, onCancelar, onGuardar }: Base<KpiAdmin> & { onGuardar: (lista: KpiAdmin[], titulo: string) => void }) {
  const id = registro?.id ?? siguienteId(estado.kpis);
  const [k, setK] = useState<KpiAdmin>(registro ?? {
    id, clave: `custom_${id}`, modoValor: 'manual', autoKey: '', valor: '', sufijo: '', titulo: '', descripcion: '',
    icono: 'fas fa-chart-line', activo: true, orden: estado.kpis.length + 1
  });
  const c = (campo: string) => campos[`kpi.${id}.${campo}`];
  const fijar = <K extends keyof KpiAdmin>(campo: K, v: KpiAdmin[K]) => setK((x) => ({ ...x, [campo]: v }));

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const lista = registro ? estado.kpis.map((x) => (x.id === id ? k : x)) : [...estado.kpis, k];
    onGuardar(lista, k.titulo.trim());
  };

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{registro ? `Editar KPI #${id}` : 'Nuevo KPI'}</h2>
      <ErrorFormulario mensaje={error} />
      <Campo etiqueta="Título" obligatorio value={k.titulo} maxLength={120} error={c('titulo')} onChange={(e) => fijar('titulo', e.target.value)} />
      <CampoSeleccion etiqueta="Origen del valor" value={k.modoValor} error={c('modoValor')}
        onChange={(e) => fijar('modoValor', e.target.value === 'auto' ? 'auto' : 'manual')}>
        <option value="manual">Manual (valor fijo)</option>
        <option value="auto" disabled={!estado.automaticos.length}>Automático (lo calcula la página)</option>
      </CampoSeleccion>
      {k.modoValor === 'auto' ? (
        <CampoSeleccion etiqueta="Fuente automática" obligatorio value={k.autoKey} error={c('autoKey')} onChange={(e) => fijar('autoKey', e.target.value)}>
          <option value="">Elija…</option>
          {estado.automaticos.map((a) => <option key={a.clave} value={a.clave}>{a.etiqueta}</option>)}
        </CampoSeleccion>
      ) : (
        <div className="rejilla">
          <Campo etiqueta="Valor" obligatorio value={k.valor} maxLength={40} error={c('valor')} onChange={(e) => fijar('valor', e.target.value)} />
          <Campo etiqueta="Sufijo" value={k.sufijo} maxLength={12} error={c('sufijo')} ayuda="Por ejemplo «%» o «+»." onChange={(e) => fijar('sufijo', e.target.value)} />
        </div>
      )}
      <CampoTexto etiqueta="Texto debajo del KPI" value={k.descripcion} maxLength={240} error={c('descripcion')} onChange={(e) => fijar('descripcion', e.target.value)} />
      <Campo etiqueta="Ícono (Font Awesome)" value={k.icono} maxLength={60} error={c('icono')}
        ayuda="Clase de Font Awesome, por ejemplo «fas fa-chart-line». La cinta del sitio nuevo todavía no muestra íconos." onChange={(e) => fijar('icono', e.target.value)} />
      <label className="casilla"><input type="checkbox" checked={k.activo} onChange={(e) => fijar('activo', e.target.checked)} /><span>Visible en el sitio público</span></label>
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={onCancelar} disabled={guardando}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  );
}

export function FormularioFondo({ tituloId, estado, registro, error, campos, guardando, onCancelar, onGuardar }: Base<FondoAdmin> & { onGuardar: (lista: FondoAdmin[], titulo: string) => void }) {
  const id = registro?.id ?? siguienteId(estado.fondos);
  const [f, setF] = useState<FondoAdmin>(registro ?? { id, url: '', titulo: '', activo: true, orden: estado.fondos.length + 1 });
  const c = (campo: string) => campos[`fondo.${id}.${campo}`];

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const titulo = f.titulo.trim() || `Fondo ${id}`;
    const nuevo = { ...f, titulo };
    const lista = registro ? estado.fondos.map((x) => (x.id === id ? nuevo : x)) : [...estado.fondos, nuevo];
    onGuardar(lista, titulo);
  };

  return (
    <form className="dialogo-cuerpo" onSubmit={enviar} noValidate>
      <h2 id={tituloId}>{registro ? `Editar imagen de fondo #${id}` : 'Agregar imagen de fondo'}</h2>
      <ErrorFormulario mensaje={error} />
      <SelectorImagen leyenda="Imagen" valor={f.url} error={c('url')} onCambiar={(url) => setF((x) => ({ ...x, url }))} />
      <Campo etiqueta="Título (texto alternativo)" value={f.titulo} maxLength={100} error={c('titulo')} onChange={(e) => setF((x) => ({ ...x, titulo: e.target.value }))} />
      <label className="casilla"><input type="checkbox" checked={f.activo} onChange={(e) => setF((x) => ({ ...x, activo: e.target.checked }))} /><span>Visible en el carrusel</span></label>
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={onCancelar} disabled={guardando}>Cancelar</button>
        <button type="submit" className="boton primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  );
}
