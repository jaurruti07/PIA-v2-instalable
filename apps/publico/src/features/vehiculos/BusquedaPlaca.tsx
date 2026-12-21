'use client';
// Buscador de placas del encabezado: escritura, ejemplos, voz y escáner (cámara / imagen).
//
// Reglas: el texto que no es una placa válida NO genera consulta (se muestra la pista de formato);
// una placa válida genera una sola lectura (dos si M/MO se resuelve con el otro tipo); no se lanza
// otra consulta mientras hay una en curso y una respuesta tardía nunca pisa a una más reciente.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
import { formatPlateInput, normalizePlate, type Vehiculo } from '@pia/datos';
import type { OrigenBusqueda } from '@pia/datos/visitas';
import { useAvisos } from '@/components/Avisos';
import { INFO_IDIOMAS, esIdioma } from '@/i18n/idiomas';
import { datos, visitas } from '@/lib/datos';
import { TarjetaResultado, type Resultado } from './TarjetaResultado';
import { useBusquedaPorVoz } from '@/lib/useBusquedaPorVoz';
import { useCatalogo } from './useCatalogo';

// El escáner (y Tesseract) solo se descargan al abrirlo.
const EscanerPlaca = dynamic(() => import('./escaner/EscanerPlaca'), { ssr: false });

const PLACAS_EJEMPLO = ['O-123ABC', 'P-456DEF', 'TC-901STU', 'A-246VWX', 'M-789GHI'] as const;

export function BusquedaPlaca() {
  const t = useTranslations('vehiculos.busqueda');
  const idioma = useLocale();
  const avisar = useAvisos();
  const { instituciones } = useCatalogo();
  const inputId = useId();
  const pistaId = useId();

  const [texto, setTexto] = useState('');
  const [pista, setPista] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [escaner, setEscaner] = useState<{ abierto: boolean; modo: 'camera' | 'upload' }>({ abierto: false, modo: 'camera' });
  const [escanerCargado, setEscanerCargado] = useState(false);

  const ocupadoRef = useRef(false);
  const secuencia = useRef(0);
  const tarjetaRef = useRef<HTMLDivElement>(null);
  const institucionesRef = useRef(instituciones);
  useEffect(() => { institucionesRef.current = instituciones; }, [instituciones]);

  const buscar = useCallback(async (entrada: string, origen: OrigenBusqueda) => {
    if (!entrada.trim()) { setResultado(null); setPista(false); return; }
    const placa = normalizePlate(entrada);
    if (!placa) { setResultado(null); setPista(true); return; }
    setPista(false);
    if (ocupadoRef.current) return;

    const seq = ++secuencia.current;
    ocupadoRef.current = true;
    setOcupado(true);
    try {
      const v: Vehiculo | null = await datos().getVehicleByPlate(placa, { catalogInstituciones: institucionesRef.current });
      // Auditoría: la placa normalizada y si existe (dato público; decisión del CNC).
      visitas().evento('busqueda', { placa, resultado: v ? 'encontrada' : 'no_encontrada', origen });
      if (seq !== secuencia.current) return;
      setResultado(v ? { tipo: 'encontrado', vehiculo: v, buscada: placa } : { tipo: 'noEncontrado', placa });
    } catch (error) {
      console.error('Error al consultar la placa:', error);
      visitas().evento('busqueda', { placa, resultado: 'error', origen });
      if (seq === secuencia.current) setResultado({ tipo: 'error', placa });
    } finally {
      ocupadoRef.current = false;
      setOcupado(false);
    }
  }, []);

  const buscarTexto = useCallback((valor: string, origen: OrigenBusqueda) => {
    const formateado = formatPlateInput(valor);
    setTexto(formateado);
    void buscar(formateado, origen);
  }, [buscar]);

  const voz = useBusquedaPorVoz({
    lang: esIdioma(idioma) && idioma === 'en' ? INFO_IDIOMAS.en.lang : 'es-ES',
    onTexto: (v: string) => buscarTexto(v, 'voz')
  });

  useEffect(() => {
    if (voz.error) avisar(t('vozError'), 'error');
  }, [voz.error, avisar, t]);

  // Al mostrar un resultado, se lleva a la vista (como el sitio heredado).
  useEffect(() => {
    if (resultado) tarjetaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [resultado]);

  const abrirEscaner = (modo: 'camera' | 'upload') => {
    setEscanerCargado(true);
    setEscaner({ abierto: true, modo });
  };

  return (
    <>
      <form
        className="search-box-main"
        role="search"
        onSubmit={(e) => { e.preventDefault(); buscarTexto(texto, 'texto'); }}
      >
        <label htmlFor={inputId} className="sr-only">{t('etiqueta')}</label>
        <input
          id={inputId}
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          placeholder={t('placeholder')}
          value={texto}
          aria-describedby={pista ? pistaId : undefined}
          aria-invalid={pista || undefined}
          onChange={(e) => {
            const v = e.target.value;
            const limpio = v.trim();
            setTexto(limpio.length >= 4 && !limpio.includes('-') ? formatPlateInput(limpio) : v);
          }}
          onBlur={() => { if (texto.trim()) setTexto(formatPlateInput(texto)); }}
        />
        <button className="btn-primary" type="submit" disabled={ocupado} aria-busy={ocupado}>
          {ocupado
            ? <><i className="fas fa-spinner fa-spin" aria-hidden="true" /> {t('consultando')}</>
            : <><i className="fas fa-search" aria-hidden="true" /> {t('consultar')}</>}
        </button>
        <div className="search-actions">
          <button className="btn-icon" type="button" title={t('tomarFotoTitulo')} aria-label={t('tomarFoto')} onClick={() => abrirEscaner('camera')}>
            <i className="fas fa-camera" aria-hidden="true" />
          </button>
          <button className="btn-icon" type="button" title={t('subirImagenTitulo')} aria-label={t('subirImagen')} onClick={() => abrirEscaner('upload')}>
            <i className="fas fa-file-image" aria-hidden="true" />
          </button>
          <button
            className={`btn-icon${voz.escuchando ? ' escuchando' : ''}`}
            type="button"
            title={voz.escuchando ? t('vozEscuchando') : t('voz')}
            aria-label={t('voz')}
            aria-pressed={voz.escuchando}
            onClick={() => { if (voz.soportado) voz.alternar(); else avisar(t('vozNoSoportada')); }}
          >
            <i className="fas fa-microphone" aria-hidden="true" />
          </button>
        </div>
      </form>

      <p id={pistaId} className="pista-formato" role="alert" hidden={!pista}>
        <i className="fas fa-info-circle" aria-hidden="true" />{' '}
        {t.rich('formatoInvalido', { b: (c) => <strong>{c}</strong> })}
      </p>

      <div className="sample-plates-wrapper">
        <span className="sample-plates-label" id={`${inputId}-ejemplos`}>
          <i className="fas fa-lightbulb" aria-hidden="true" /> {t('ejemplos')}
        </span>
        <ul className="sample-plates" aria-labelledby={`${inputId}-ejemplos`}>
          {PLACAS_EJEMPLO.map((p) => (
            <li key={p}>
              <button type="button" className="sample-plate" aria-label={t('buscarEjemplo', { placa: p })} onClick={() => buscarTexto(p, 'ejemplo')}>
                {p}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div ref={tarjetaRef} className="resultado-region" aria-live="polite">
        {resultado ? <TarjetaResultado resultado={resultado} onCerrar={() => setResultado(null)} /> : null}
      </div>

      {escanerCargado ? (
        <EscanerPlaca
          abierto={escaner.abierto}
          modo={escaner.modo}
          onCerrar={() => setEscaner((s) => ({ ...s, abierto: false }))}
          onPlaca={(placa) => {
            setEscaner((s) => ({ ...s, abierto: false }));
            buscarTexto(placa, 'escaner');
          }}
        />
      ) : null}
    </>
  );
}
