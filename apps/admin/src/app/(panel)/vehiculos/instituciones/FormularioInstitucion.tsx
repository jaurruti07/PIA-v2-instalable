'use client';
// Formulario de institución vehicular: datos básicos, los 7 criterios del lineamiento (estado y
// documento de respaldo) y documentos públicos. La validación real está en validarInstitucion
// (@pia/datos), que corre en el servidor.
import { useState } from 'react';
import { CRITERIOS_VEHICULARES } from '@pia/datos';
import {
  MAX_DOCUMENTOS_PUBLICOS, TITULOS_CRITERIOS, type EntradaInstitucion, type InstitucionAdmin
} from '@pia/datos/admin';
import { Campo, CampoSeleccion } from '@/components/Campo';
import { FormularioDialogo, SeccionFormulario } from '@/components/FormularioDialogo';
import { EnlaceDocumento } from '@/components/EnlaceDocumento';

const ESTADOS: { valor: string; texto: string }[] = [
  { valor: '', texto: 'Sin información' },
  { valor: 'cumple', texto: 'Cumple' },
  { valor: 'proceso', texto: 'En proceso' },
  { valor: 'nocumple', texto: 'No cumple' }
];

export function entradaInstitucion(i: InstitucionAdmin | null): EntradaInstitucion {
  return {
    nombre: i?.nombre ?? '',
    siglas: i?.siglas ?? '',
    sector: i?.sector ?? '',
    criterios: Object.fromEntries(CRITERIOS_VEHICULARES.map((k) => {
      const c = i?.criterios[k];
      return [k, { estado: c?.estado ?? (c?.cumple ? 'cumple' : ''), docUrl: c?.docUrl ?? '', docNombre: c?.docNombre ?? '' }];
    })),
    documentosPublicos: (i?.documentosPublicos ?? []).map((d) => ({ tipo: d.tipo, titulo: d.titulo, url: d.url }))
  };
}

interface Props {
  tituloId: string;
  inicial: EntradaInstitucion;
  editando: boolean;
  error: string;
  campos: Record<string, string>;
  guardando: boolean;
  onGuardar: (e: EntradaInstitucion) => void;
  onCancelar: () => void;
}

export function FormularioInstitucion({ tituloId, inicial, editando, error, campos, guardando, onGuardar, onCancelar }: Props) {
  const [v, setV] = useState<EntradaInstitucion>(inicial);
  const criterio = (k: string, campo: 'estado' | 'docUrl' | 'docNombre', valor: string) =>
    setV((x) => ({ ...x, criterios: { ...x.criterios, [k]: { estado: '', ...x.criterios[k], [campo]: valor } } }));
  const documento = (i: number, campo: 'tipo' | 'titulo' | 'url', valor: string) =>
    setV((x) => ({ ...x, documentosPublicos: x.documentosPublicos.map((d, j) => (j === i ? { ...d, [campo]: valor } : d)) }));

  return (
    <FormularioDialogo tituloId={tituloId} modulo="vehiculos_instituciones" error={error} guardando={guardando} onEnviar={() => onGuardar(v)} onCancelar={onCancelar}
      titulo={editando ? `Editar ${inicial.nombre}` : 'Nueva institución vehicular'}
      aviso="Registre el cumplimiento de cada criterio del lineamiento con su documento de respaldo y los documentos públicos de la institución.">
      <SeccionFormulario icono="edificio" titulo="Datos de la institución" />
      <div className="rejilla-2-1">
        <Campo etiqueta="Nombre" value={v.nombre} onChange={(e) => setV((x) => ({ ...x, nombre: e.target.value }))} obligatorio error={campos.nombre}
          readOnly={editando} maxLength={191} ayuda={editando ? 'El nombre es el identificador de la institución y no se puede cambiar.' : 'Debe coincidir con el nombre que usan los vehículos.'} />
        <Campo etiqueta="Siglas" value={v.siglas} onChange={(e) => setV((x) => ({ ...x, siglas: e.target.value }))} obligatorio error={campos.siglas} maxLength={100} />
      </div>
      <Campo etiqueta="Sector" value={v.sector} onChange={(e) => setV((x) => ({ ...x, sector: e.target.value }))} obligatorio error={campos.sector} maxLength={160} />

      <SeccionFormulario icono="escudo" titulo="Criterios del lineamiento" />
      {CRITERIOS_VEHICULARES.map((k) => {
        const c = v.criterios[k] ?? { estado: '' };
        return (
          <fieldset key={k} className="grupo tarjeta-casillas">
            <legend>{TITULOS_CRITERIOS[k] ?? k}</legend>
            <div className="rejilla">
              <CampoSeleccion etiqueta="Estado" value={c.estado} onChange={(e) => criterio(k, 'estado', e.target.value)} error={campos[`criterio_${k}_estado`]}>
                {ESTADOS.map((s) => <option key={s.valor} value={s.valor}>{s.texto}</option>)}
              </CampoSeleccion>
              <Campo etiqueta="Documento de respaldo (dirección)" type="url" value={c.docUrl ?? ''} onChange={(e) => criterio(k, 'docUrl', e.target.value)}
                error={campos[`criterio_${k}_docUrl`]} maxLength={700} placeholder="https://…" />
              <Campo etiqueta="Nombre del documento" value={c.docNombre ?? ''} onChange={(e) => criterio(k, 'docNombre', e.target.value)} error={campos[`criterio_${k}_docNombre`]} maxLength={350} />
            </div>
            {c.docUrl ? <p className="ayuda">Vista previa: <EnlaceDocumento url={c.docUrl} texto={c.docNombre || 'abrir documento'} /></p> : null}
          </fieldset>
        );
      })}

      <SeccionFormulario icono="documento" titulo="Documentos públicos" />
      {campos.documentosPublicos ? <p className="error-campo">{campos.documentosPublicos}</p> : null}
      {v.documentosPublicos.length === 0 ? <p className="tenue">Sin documentos.</p> : null}
      {v.documentosPublicos.map((d, i) => (
        <fieldset key={i} className="grupo tarjeta-casillas">
          <legend>Documento {i + 1}</legend>
          <div className="rejilla">
            <Campo etiqueta={`Tipo del documento ${i + 1}`} value={d.tipo ?? ''} onChange={(e) => documento(i, 'tipo', e.target.value)} error={campos[`documento_${i}_tipo`]} maxLength={180} />
            <Campo etiqueta={`Nombre del documento ${i + 1}`} value={d.titulo} onChange={(e) => documento(i, 'titulo', e.target.value)} obligatorio error={campos[`documento_${i}_titulo`]} maxLength={350} />
            <Campo etiqueta={`Dirección del documento ${i + 1}`} type="url" value={d.url} onChange={(e) => documento(i, 'url', e.target.value)} obligatorio error={campos[`documento_${i}_url`]} maxLength={700} placeholder="https://…" />
          </div>
          <button type="button" className="boton pequeno peligro" onClick={() => setV((x) => ({ ...x, documentosPublicos: x.documentosPublicos.filter((_, j) => j !== i) }))}>
            Quitar documento {i + 1}
          </button>
        </fieldset>
      ))}
      <button type="button" className="boton secundario" disabled={v.documentosPublicos.length >= MAX_DOCUMENTOS_PUBLICOS}
        onClick={() => setV((x) => ({ ...x, documentosPublicos: [...x.documentosPublicos, { tipo: '', titulo: '', url: '' }] }))}>
        Agregar documento
      </button>
    </FormularioDialogo>
  );
}
