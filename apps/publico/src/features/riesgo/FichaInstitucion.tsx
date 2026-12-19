'use client';
// Ficha de una institución del catálogo (diálogo): estado, nivel, pasos verificados, indicadores
// adicionales, favorita para seguimiento y exportación a PDF.
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { estadoVisibleRiesgo, siglasVisibles, type InstitucionRiesgo } from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { Dialogo } from '@/components/Dialogo';
import type { Traductor } from '@/lib/exportar/documentos';
import { useRiesgo } from './ContextoRiesgo';
import { exportarFichaRiesgoPdf } from './exportaciones';
import { InsigniaCgc, TextoNivel } from './Insignias';

interface Props {
  institucion: InstitucionRiesgo | null;
  anio: string;
  onCerrar: () => void;
}

export function FichaInstitucion({ institucion: inst, anio, onCerrar }: Props) {
  const t = useTranslations('riesgo');
  const idioma = useLocale();
  const avisar = useAvisos();
  const { favoritas, alternarFavorita } = useRiesgo();
  const [exportando, setExportando] = useState(false);
  const tr: Traductor = (clave, valores) => t(clave as Parameters<typeof t>[0], valores);

  const sigue = inst ? favoritas.has(inst.id) : false;
  const siglas = inst ? siglasVisibles(inst) : '';
  const e = inst ? estadoVisibleRiesgo(inst) : 'no_cumple';

  const exportar = async () => {
    if (!inst || exportando) return;
    setExportando(true);
    avisar(t('exportar.generando', { nombre: inst.nombre }));
    try {
      await exportarFichaRiesgoPdf(inst, anio, tr, idioma);
      avisar(t('exportar.listo'));
    } catch (err) {
      avisar(t('exportar.error'), 'error');
      console.error(err);
    } finally {
      setExportando(false);
    }
  };

  const alternar = () => {
    if (!inst) return;
    const ahora = alternarFavorita(inst.id);
    avisar(t(ahora ? 'detalle.favoritaAgregada' : 'detalle.favoritaQuitada', { nombre: inst.nombre }));
  };

  const paso = (ok: boolean, texto: string) => (
    <li className="checklist-item">
      <span aria-hidden="true">{ok ? '✅' : '❌'}</span> {texto} <span className="sr-only">({t(ok ? 'detalle.cumplido' : 'detalle.noCumplido')})</span>
    </li>
  );

  return (
    <Dialogo abierto={inst !== null} onCerrar={onCerrar} tituloId="riesgo-ficha-titulo" className="modal-content">
      {inst ? (
        <>
          <button type="button" className="close-modal" aria-label={t('detalle.cerrar')} onClick={onCerrar}>&times;</button>
          <h3 className="modal-title" id="riesgo-ficha-titulo">
            {t('detalle.titulo', { nombre: inst.nombre + (siglas ? ` (${siglas})` : ''), anio })}
          </h3>
          <button type="button" className={`btn-favorita${sigue ? ' activa' : ''}`} aria-pressed={sigue} onClick={alternar}>
            <i className={`${sigue ? 'fas' : 'far'} fa-star`} aria-hidden="true" /> {t(sigue ? 'detalle.siguiendo' : 'detalle.seguir')}
          </button>
          <p className="modal-field"><strong>{t('detalle.estado')}</strong> {e === 'parcial' ? t('estados.parcialLargo') : t(`estados.${e}`)}</p>
          <p className="modal-field"><strong>{t('detalle.nivel')}</strong> <TextoNivel inst={inst} conNota /></p>
          <p className="modal-field"><strong>{t('detalle.actualizacion')}</strong> {inst.fechaActualizacion || '--'}</p>
          <h4 className="checklist-titulo">{t('detalle.pasos')}</h4>
          <ul className="checklist">
            {paso(inst.checks.identificacion, t('detalle.paso1'))}
            {paso(inst.checks.analisis, t('detalle.paso2'))}
            {paso(inst.checks.presentacion, t('detalle.paso3'))}
          </ul>
          <p className="modal-field modal-field-separado">
            <strong>{t('detalle.buenas')}</strong>{' '}
            <span className={inst.buenasPracticas ? 'texto-adoptadas' : 'texto-no-adoptadas'}>{t(inst.buenasPracticas ? 'detalle.adoptadas' : 'detalle.noAdoptadas')}</span>
          </p>
          <p className="modal-field"><strong>{t('detalle.cgc')}</strong> <InsigniaCgc valor={inst.verificacionCGC} conIcono={false} /></p>
          <button type="button" className="btn-pdf btn-ancho" disabled={exportando} aria-busy={exportando} onClick={() => void exportar()}>
            <i className={`fas ${exportando ? 'fa-spinner fa-spin' : 'fa-file-pdf'}`} aria-hidden="true" /> {t('detalle.exportarPdf')}
          </button>
          <div className="method-note nota-ficha">{t('detalle.nota')}</div>
        </>
      ) : null}
    </Dialogo>
  );
}
