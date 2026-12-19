'use client';
// Guía auditiva del portal en español, inglés y cuatro idiomas mayas. Los textos por defecto son los
// del sitio heredado (guia-portal.json, cargado al abrir el módulo); el panel los reemplaza con
// `multilingual.portal`. La lectura usa la síntesis de voz del navegador (useLecturaVoz).
import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  IDIOMAS_GUIA, mezclarGuiaPortal, type GuiaPortal, type IdiomaGuia, type ModuloGuia, type PageKey
} from '@pia/datos';
import { HerramientasAccesibilidad } from '@/components/HerramientasAccesibilidad';
import { useAvisos } from '@/components/Avisos';
import { useBundle } from '@/lib/useBundle';
import { useLecturaVoz } from '@/lib/useLecturaVoz';
import { useVisibilidadPaginas } from '@/lib/visibilidad';
import { useTextosFijosInicio, useTextosInicio } from './useTextosInicio';

/** Etiqueta `lang` del texto mostrado (para lectores de pantalla y separación silábica). */
const LANG_HTML: Record<IdiomaGuia, string> = { es: 'es', en: 'en', kiche: 'quc', qeqchi: 'kek', kaqchikel: 'cak', mam: 'mam' };
const ICONO_IDIOMA: Record<IdiomaGuia, string> = {
  es: 'fa-globe-americas', en: 'fa-language', kiche: 'fa-headset', qeqchi: 'fa-headset', kaqchikel: 'fa-headset', mam: 'fa-headset'
};

/** Módulos en el orden de la portada heredada; los ligados a una página siguen su visibilidad. */
const MODULOS: readonly { clave: ModuloGuia; icono: string; pagina?: PageKey }[] = [
  { clave: 'full', icono: 'fa-shield-alt' },
  { clave: 'directorio', icono: 'fa-folder-open', pagina: 'directorio' },
  { clave: 'vehiculos', icono: 'fa-car-side', pagina: 'vehiculos' },
  { clave: 'gobierno_numeros', icono: 'fa-chart-line', pagina: 'tableros' },
  { clave: 'transparencia_codede', icono: 'fa-file-alt' },
  { clave: 'canales_denuncias', icono: 'fa-user-shield' },
  { clave: 'canales_integridad', icono: 'fa-bullhorn', pagina: 'canales' },
  { clave: 'riesgo_mira', icono: 'fa-binoculars', pagina: 'riesgo' },
  { clave: 'radiografia_corrupcion', icono: 'fa-magnifying-glass-chart' },
  { clave: 'acadeti', icono: 'fa-graduation-cap' }
];

const VELOCIDADES = [
  { valor: 0.85, etiqueta: '0.8x', titulo: 'lento' },
  { valor: 1, etiqueta: '1.0x', titulo: 'normal' },
  { valor: 1.2, etiqueta: '1.2x', titulo: 'rapido' }
] as const;

let guiaBase: Promise<GuiaPortal> | null = null;
function cargarGuiaBase(): Promise<GuiaPortal> {
  guiaBase ??= import('./guia-portal.json').then((m) => m.default as GuiaPortal);
  return guiaBase;
}

export function GuiaInclusion({ alCerrar }: { alCerrar: () => void }) {
  const te = useTextosInicio();
  const tf = useTextosFijosInicio();
  const t = useTranslations('inicio.ui.guia');
  const tv = useTranslations('comun.voz');
  const avisar = useAvisos();
  const voz = useLecturaVoz();
  const { paginas } = useVisibilidadPaginas();
  const multilingue = useBundle('multilingual');
  const [base, setBase] = useState<GuiaPortal | null>(null);
  const [idioma, setIdioma] = useState<IdiomaGuia>('es');
  const [modulo, setModulo] = useState<ModuloGuia>('full');
  const [velocidad, setVelocidad] = useState(0.95);
  const [enLectura, setEnLectura] = useState<{ idioma: IdiomaGuia; modulo: ModuloGuia } | null>(null);

  useEffect(() => {
    let vigente = true;
    void cargarGuiaBase().then((g) => { if (vigente) setBase(g); });
    return () => { vigente = false; };
  }, []);

  const guia = useMemo(
    () => (base ? mezclarGuiaPortal(base, multilingue.estado === 'listo' ? multilingue.datos?.portal : null) : null),
    [base, multilingue]
  );
  const modulos = MODULOS.filter((m) => !m.pagina || paginas[m.pagina]);
  const moduloVisible = modulos.some((m) => m.clave === modulo) ? modulo : 'full';

  const leer = (i: IdiomaGuia, m: ModuloGuia, v: number) => {
    if (!guia) return;
    if (!voz.soportada) { avisar(tv('noSoportada'), 'error'); return; }
    const datos = guia[i];
    if (voz.leer(datos.modules[m].text, { lang: datos.ttsLang, velocidad: v })) setEnLectura({ idioma: i, modulo: m });
  };

  const detener = () => { voz.detener(); setEnLectura(null); };

  if (!guia) {
    return <section className="a11y-maya-section"><p className="a11y-cargando" role="status">{t('cargando')}</p></section>;
  }

  const datos = guia[idioma];
  const tema = datos.modules[moduloVisible];
  const leyendo = voz.leyendo && enLectura !== null;
  const actual = enLectura ? guia[enLectura.idioma] : datos;

  return (
    <section className="a11y-maya-section" aria-labelledby="inclusion-titulo">
      <button type="button" className="a11y-cerrar" onClick={() => { detener(); alCerrar(); }}>
        <i className="fas fa-chevron-up" aria-hidden="true" /> {t('ocultar')}
      </button>
      <div className="a11y-maya-header">
        <p className="section-tag a11y-maya-tag">
          <i className="fas fa-universal-access" aria-hidden="true" /> {te('inclusion.badge')}
        </p>
        <h2 className="section-title on-dark" id="inclusion-titulo">{te('inclusion.title')}</h2>
        <p className="section-sub a11y-maya-sub">{te('inclusion.subtitle')}</p>
      </div>

      <div className="a11y-lang-tabs" role="group" aria-label={t('idiomas')}>
        {IDIOMAS_GUIA.map((i) => (
          <button
            key={i}
            type="button"
            className={`a11y-tab-btn${i === idioma ? ' active' : ''}`}
            aria-pressed={i === idioma}
            lang={LANG_HTML[i]}
            onClick={() => { detener(); setIdioma(i); }}
          >
            <i className={`fas ${ICONO_IDIOMA[i]} ${i === 'es' || i === 'en' ? 'icono-cian' : 'icono-ambar'}`} aria-hidden="true" /> {t(`nombresIdioma.${i}`)}
          </button>
        ))}
      </div>

      <div className="a11y-card-single">
        <div className="a11y-card-top">
          <div>
            <span className="a11y-badge-lang"><i className="fas fa-check-circle" aria-hidden="true" /> {datos.langName}</span>
            <h3 className="a11y-card-title" lang={LANG_HTML[idioma]}>{tema.title}</h3>
          </div>
          <button type="button" className="a11y-btn-play" onClick={() => leer(idioma, moduloVisible, velocidad)}>
            <i className="fas fa-volume-high" aria-hidden="true" /> {t('escucharEn', { idioma: datos.langName })}
          </button>
        </div>

        <div className="a11y-card-body">
          <p className="a11y-card-desc" lang={LANG_HTML[idioma]}>{tema.text}</p>
          <div className="a11y-modulos">
            <div className="a11y-modulos-cabecera">
              <span className="a11y-modulos-titulo" id="guia-modulos"><i className="fas fa-layer-group" aria-hidden="true" /> {t('modulos')}</span>
              <div className="a11y-velocidad" role="group" aria-label={t('velocidad')}>
                <span aria-hidden="true">{t('velocidad')}</span>
                {VELOCIDADES.map((v) => (
                  <button
                    key={v.valor}
                    type="button"
                    className={`a11y-btn-opt${velocidad === v.valor ? ' active' : ''}`}
                    aria-pressed={velocidad === v.valor}
                    title={t(v.titulo)}
                    onClick={() => {
                      setVelocidad(v.valor);
                      if (leyendo && enLectura) leer(enLectura.idioma, enLectura.modulo, v.valor);
                    }}
                  >
                    {v.etiqueta}<span className="sr-only"> ({t(v.titulo)})</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="a11y-modulos-lista" role="group" aria-labelledby="guia-modulos">
              {modulos.map((m) => (
                <button
                  key={m.clave}
                  type="button"
                  className={`a11y-module-btn${m.clave === moduloVisible ? ' active' : ''}`}
                  aria-pressed={m.clave === moduloVisible}
                  onClick={() => { setModulo(m.clave); leer(idioma, m.clave, velocidad); }}
                >
                  <i className={`fas ${m.icono}`} aria-hidden="true" /> {tf(`guia.modulo.${m.clave}`)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="a11y-player-status" role="status" hidden={!leyendo}>
          {leyendo && enLectura ? (
            <>
              <span className="a11y-player-texto">
                <i className="fas fa-wave-square" aria-hidden="true" /> {t('reproduciendo', { idioma: actual.langName, titulo: actual.modules[enLectura.modulo].title })}
              </span>
              <button type="button" className="a11y-btn-opt a11y-btn-detener" onClick={detener}>
                <i className="fas fa-stop" aria-hidden="true" /> {t('detener')}
              </button>
            </>
          ) : null}
        </div>

        <div className="a11y-card-footer">
          <HerramientasAccesibilidad className="a11y-footer-controls" />
        </div>
      </div>
    </section>
  );
}
