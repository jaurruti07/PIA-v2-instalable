'use client';
// Tarjeta de resultado de la consulta por placa: encontrado, no encontrado o error de conexión.
import { useLocale, useTranslations } from 'next-intl';
import type { Vehiculo } from '@pia/datos';
import { hrefPagina } from '@/lib/rutas';
import { formatearFechaHora } from '@/lib/formato';

export type Resultado =
  | { tipo: 'encontrado'; vehiculo: Vehiculo; buscada: string }
  | { tipo: 'noEncontrado'; placa: string }
  | { tipo: 'error'; placa: string };

function Campo({ icono, etiqueta, valor, completo = false }: { icono: string; etiqueta: string; valor: string; completo?: boolean }) {
  return (
    <div className={`field${completo ? ' field-full' : ''}`}>
      <dt className="label"><i className={`fas ${icono}`} aria-hidden="true" /> {etiqueta}</dt>
      <dd className="value">{valor || '—'}</dd>
    </div>
  );
}

export function TarjetaResultado({ resultado, onCerrar }: { resultado: Resultado; onCerrar: () => void }) {
  const t = useTranslations('vehiculos.resultado');
  const idioma = useLocale();
  const tituloId = `resultado-${resultado.tipo}`;

  let encabezado: { placa: string; sufijo: string; clase: string; icono: string; insignia: string };
  // «Reportar» queda en la auditoría de visitas con la placa y el resultado (RegistroVisitas).
  const auditoria = resultado.tipo === 'encontrado'
    ? { placa: resultado.vehiculo.plate, resultado: 'encontrada' }
    : { placa: resultado.placa, resultado: resultado.tipo === 'noEncontrado' ? 'no_encontrada' : 'error' };
  let cuerpo: React.ReactNode;
  let pie: React.ReactNode = null;

  if (resultado.tipo === 'encontrado') {
    const v = resultado.vehiculo;
    const fecha = formatearFechaHora(v.lastUpdate, idioma);
    encabezado = { placa: v.plate, sufijo: t('placaOficial'), clase: 'cumple', icono: 'fa-car-side', insignia: t('vehiculoOficial') };
    cuerpo = (
      <dl className="result-card-body">
        {resultado.buscada !== v.plate ? (
          <div className="field field-full nota-resuelta">
            <dt className="sr-only">{t('nota')}</dt>
            <dd className="value"><small><i className="fas fa-info-circle" aria-hidden="true" /> {t('resuelta', { buscada: resultado.buscada, registrada: v.plate })}</small></dd>
          </div>
        ) : null}
        <Campo icono="fa-university" etiqueta={t('campos.institucion')} valor={v.department} />
        <Campo icono="fa-building" etiqueta={t('campos.tipoInstitucion')} valor={v.tipoInst} />
        <Campo icono="fa-car" etiqueta={t('campos.marca')} valor={v.brand} />
        <Campo icono="fa-car-side" etiqueta={t('campos.modelo')} valor={v.model} />
        <Campo icono="fa-palette" etiqueta={t('campos.color')} valor={v.color} />
        <Campo icono="fa-calendar" etiqueta={t('campos.anio')} valor={v.year > 0 ? String(v.year) : t('anioNoIndicado')} />
        <Campo icono="fa-flag" etiqueta={t('campos.tipoPlaca')} valor={v.plateType} />
        <Campo icono="fa-tasks" etiqueta={t('campos.usoAutorizado')} valor={v.authorizedUse} />
        {v.vehicleType ? <Campo icono="fa-truck-pickup" etiqueta={t('campos.tipoVehiculo')} valor={v.vehicleType} /> : null}
        {v.unidadEjecutora ? <Campo icono="fa-sitemap" etiqueta={t('campos.unidadEjecutora')} valor={v.unidadEjecutora} /> : null}
        <Campo icono="fa-clock" etiqueta={t('campos.ultimaActualizacion')} valor={fecha} completo />
      </dl>
    );
    pie = (
      <div className="result-card-footer">
        <span><i className="fas fa-id-badge" aria-hidden="true" /> {t('pie.placa', { placa: v.plate, tipo: v.plateType || '—' })}</span>
        <span><i className="fas fa-calendar-alt" aria-hidden="true" /> {t('pie.actualizacion', { fecha })}</span>
      </div>
    );
  } else if (resultado.tipo === 'noEncontrado') {
    encabezado = { placa: resultado.placa, sufijo: t('noEncontrado.sufijo'), clase: 'nocumple', icono: 'fa-question-circle', insignia: t('noEncontrado.insignia') };
    cuerpo = (
      <div className="result-card-body">
        <div className="field field-full aviso-resultado aviso-no-encontrado">
          <p className="aviso-titulo"><i className="fas fa-exclamation-triangle" aria-hidden="true" /> {t('noEncontrado.titulo', { placa: resultado.placa })}</p>
          <p className="aviso-intro">{t('noEncontrado.intro')}</p>
          <ul>
            <li>{t('noEncontrado.razon1')}</li>
            <li>{t('noEncontrado.razon2')}</li>
            <li>{t('noEncontrado.razon3')}</li>
          </ul>
        </div>
      </div>
    );
  } else {
    encabezado = { placa: resultado.placa, sufijo: t('error.sufijo'), clase: 'proceso', icono: 'fa-wifi', insignia: t('error.insignia') };
    cuerpo = (
      <div className="result-card-body">
        <div className="field field-full aviso-resultado aviso-error">
          <p className="aviso-titulo"><i className="fas fa-exclamation-circle" aria-hidden="true" /> {t('error.titulo')}</p>
          <p className="aviso-detalle">{t('error.detalle')}</p>
        </div>
      </div>
    );
  }

  return (
    <article className="result-card-modern visible" aria-labelledby={tituloId} data-resultado={resultado.tipo}>
      <div className="result-card-header">
        <h2 className="plate" id={tituloId}>{encabezado.placa} <small>{encabezado.sufijo}</small></h2>
        <span className={`status-badge ${encabezado.clase}`}><i className={`fas ${encabezado.icono}`} aria-hidden="true" /> {encabezado.insignia}</span>
      </div>
      {cuerpo}
      {pie}
      <div className="result-card-actions">
        <a href={hrefPagina('canales', idioma, '#directorio')} className="btn-report" data-visita="denuncia" data-placa={auditoria.placa} data-resultado={auditoria.resultado}><i className="fas fa-flag" aria-hidden="true" /> {t('reportar')}</a>
        <button type="button" className="btn-close-result" onClick={onCerrar}><i className="fas fa-times" aria-hidden="true" /> {t('cerrar')}</button>
      </div>
    </article>
  );
}
