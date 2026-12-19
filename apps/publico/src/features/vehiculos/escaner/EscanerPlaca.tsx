'use client';
// Escáner de placas guatemaltecas: fotografía con la cámara o imagen subida, encuadre con un marco
// guía y lectura en el navegador (Tesseract.js + procesamiento de imagen; nada sale del equipo).
//
// Se carga solo en el cliente (next/dynamic con ssr: false) y Tesseract solo al primer análisis.
// Entrega la placa leída con `onPlaca`; la página se encarga de cerrar y consultar.
import { useCallback, useEffect, useId, useRef, useState, type PointerEvent as EventoPuntero, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
  PUNTAJE_ACIERTO_FUERTE, PUNTAJE_ALTA_CONFIANZA, extraerCandidatosPlaca, formatPlateInput, normalizePlate,
  type CandidatoAcumulado, type LecturaOcr
} from '@pia/datos';
import { useAvisos } from '@/components/Avisos';
import { Dialogo } from '@/components/Dialogo';
import { leerTexto, liberarOcr } from './ocr';
import {
  procesarCanvasPlaca, recortarMarcoDeImagen, recortarMarcoDeVideo, urlMiniatura, type TransformacionImagen
} from './procesamiento-imagen';
import './escaner.css';

export interface PropsEscanerPlaca {
  abierto: boolean;
  modo: 'camera' | 'upload';
  onCerrar: () => void;
  /** Placa elegida (canónica si es válida; si la persona escribió algo inválido, tal cual con guion). */
  onPlaca: (placa: string) => void;
}

type Modo = 'camera' | 'upload';
type Forma = 'auto' | 'moto';
type MotivoSinCamara = 'sinSoporte' | 'bloqueada' | 'noDisponible';

type Estado =
  | { tipo: 'analizando' }
  | { tipo: 'detectada' | 'posible'; placa: string }
  | { tipo: 'noIdentificada' }
  | { tipo: 'error' };

const TRANSFORMACION_INICIAL: TransformacionImagen = { zoom: 1, panX: 0, panY: 0 };
const ESPERA_ENVIO_MS = 320;

export default function EscanerPlaca({ abierto, modo: modoInicial, onCerrar, onPlaca }: PropsEscanerPlaca) {
  const t = useTranslations('escaner');
  const avisar = useAvisos();
  const tituloId = useId();
  const entradaId = useId();
  const zoomId = useId();

  // Modo elegido dentro del escáner; null = el que pidió la página al abrirlo.
  const [modoElegido, setModoElegido] = useState<Modo | null>(null);
  const modo: Modo = modoElegido ?? modoInicial;
  const setModo = setModoElegido;
  const [forma, setForma] = useState<Forma>('auto');
  const [camaraFrontal, setCamaraFrontal] = useState(false);
  const [sinCamara, setSinCamara] = useState<MotivoSinCamara | null>(null);
  const [camaraLista, setCamaraLista] = useState(false);
  const [imagenUrl, setImagenUrl] = useState<string | null>(null);
  const [transformacion, setTransformacion] = useState<TransformacionImagen>(TRANSFORMACION_INICIAL);
  const [ocupado, setOcupado] = useState(false);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [miniatura, setMiniatura] = useState<string | null>(null);
  const [entrada, setEntrada] = useState('');
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const [candidatos, setCandidatos] = useState<CandidatoAcumulado[]>([]);

  const visorRef = useRef<HTMLDivElement>(null);
  const marcoRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imagenRef = useRef<HTMLImageElement>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const flujoRef = useRef<MediaStream | null>(null);
  const analizarAlCargar = useRef(false);
  const ocupadoRef = useRef(false);
  /** Cambia al cerrar: los análisis en curso dejan de actualizar la pantalla. */
  const sesionRef = useRef(0);
  const envioRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const arrastre = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const tipoDe = useCallback((placa: string) => {
    // Clave dinámica (prefijo de la placa): se verifica con t.has antes de usarla.
    const clave = `tipos.${placa.split('-')[0] ?? ''}` as Parameters<typeof t>[0];
    return t.has(clave) ? t(clave) : t('estado.tipoGenerico');
  }, [t]);

  const detenerCamara = useCallback(() => {
    flujoRef.current?.getTracks().forEach((pista) => { try { pista.stop(); } catch { /* ya detenida */ } });
    flujoRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamaraLista(false);
  }, []);

  const elegirArchivo = useCallback(() => { archivoRef.current?.click(); }, []);

  // Al abrir en modo imagen se abre el selector de archivos. Al cerrar se deja el estado limpio para
  // la próxima apertura (y vuelve a usarse el modo que pida la página).
  useEffect(() => {
    if (!abierto) return;
    sesionRef.current += 1;
    if (modoInicial === 'upload') elegirArchivo();
    return () => {
      sesionRef.current += 1;
      setModoElegido(null);
      setEstado(null);
      setMostrarConfirmacion(false);
      setCandidatos([]);
      if (envioRef.current) { clearTimeout(envioRef.current); envioRef.current = null; }
    };
  }, [abierto, modoInicial, elegirArchivo]);

  // Cámara: encendida solo con el escáner abierto en modo cámara.
  useEffect(() => {
    if (!abierto || modo !== 'camera') return;
    let cancelado = false;
    // Los errores se manejan dentro (catch); la limpieza la hace el return del efecto.
    void (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setSinCamara('sinSoporte'); return; }
      try {
        let flujo: MediaStream;
        try {
          flujo = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: camaraFrontal ? 'user' : 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
            audio: false
          });
        } catch {
          flujo = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        if (cancelado) { flujo.getTracks().forEach((p) => p.stop()); return; }
        flujoRef.current = flujo;
        const video = videoRef.current;
        if (video) {
          video.srcObject = flujo;
          await video.play();
        }
        if (!cancelado) setCamaraLista(true);
      } catch (err) {
        if (cancelado) return;
        setSinCamara(err instanceof DOMException && err.name === 'NotAllowedError' ? 'bloqueada' : 'noDisponible');
      }
    })();
    return () => { cancelado = true; detenerCamara(); setSinCamara(null); };
  }, [abierto, modo, camaraFrontal, detenerCamara]);

  // Zoom y desplazamiento de la imagen: se aplican por el DOM (CSSOM), no con el atributo `style`,
  // que la CSP estricta del sitio no admite en el HTML.
  useEffect(() => {
    const img = imagenRef.current;
    if (img) img.style.transform = `translate(${transformacion.panX}px, ${transformacion.panY}px) scale(${transformacion.zoom})`;
  }, [transformacion, imagenUrl]);

  // Al desmontar: liberar imagen y OCR.
  useEffect(() => () => { void liberarOcr(); }, []);
  useEffect(() => () => { if (imagenUrl) URL.revokeObjectURL(imagenUrl); }, [imagenUrl]);
  useEffect(() => () => { if (miniatura) URL.revokeObjectURL(miniatura); }, [miniatura]);

  const finalizar = useCallback((placa: string, lista: CandidatoAcumulado[], automatica: boolean) => {
    setEntrada(placa);
    setMostrarConfirmacion(true);
    setCandidatos(lista);
    if (automatica) {
      setEstado({ tipo: 'detectada', placa });
      avisar(t('estado.identificada', { placa }));
      envioRef.current = setTimeout(() => { envioRef.current = null; onPlaca(placa); }, ESPERA_ENVIO_MS);
    } else {
      setEstado({ tipo: 'posible', placa });
    }
  }, [avisar, onPlaca, t]);

  /** Lectura en varias pasadas calibrada a placas de Guatemala (igual que el sitio heredado). */
  const analizar = useCallback(async (recorte: HTMLCanvasElement, completa: HTMLCanvasElement | null) => {
    if (ocupadoRef.current) return;
    const sesion = sesionRef.current;
    const vigente = () => sesion === sesionRef.current;
    ocupadoRef.current = true;
    setOcupado(true);
    setEstado({ tipo: 'analizando' });
    setMostrarConfirmacion(false);
    setCandidatos([]);
    const mini = await urlMiniatura(recorte);
    if (vigente()) setMiniatura(mini);
    else if (mini) URL.revokeObjectURL(mini);

    try {
      const lecturas: LecturaOcr[] = [];
      const moto = forma === 'moto';
      const arriba = moto ? 0.08 : 0.16;
      const abajo = moto ? 0.92 : 0.84;
      const banda = { cropTop: arriba, cropBottom: abajo, cropLeft: 0.03, cropRight: 0.97, targetWidth: 920 };

      const adaptativa = procesarCanvasPlaca(recorte, { ...banda, mode: 'adaptive' });
      const otsu = procesarCanvasPlaca(recorte, { ...banda, mode: 'otsu' });
      const contraste = procesarCanvasPlaca(recorte, {
        cropTop: Math.max(0.06, arriba - 0.04), cropBottom: Math.min(0.94, abajo + 0.04),
        cropLeft: 0.02, cropRight: 0.98, targetWidth: 920, mode: 'contrast'
      });

      lecturas.push({ text: await leerTexto(adaptativa.canvas, moto ? '6' : '7'), weight: 8 });
      lecturas.push({ text: await leerTexto(otsu.canvas, moto ? '6' : '7'), weight: 8 });
      let lista = extraerCandidatosPlaca(lecturas);
      const aciertoFuerte = (lista[0]?.score ?? 0) >= PUNTAJE_ACIERTO_FUERTE;

      if (!aciertoFuerte) {
        lecturas.push({ text: await leerTexto(contraste.canvas, '6'), weight: 5 });
        const enteraEncuadre = procesarCanvasPlaca(recorte, { targetWidth: 960, mode: 'contrast' });
        lecturas.push({ text: await leerTexto(enteraEncuadre.canvas, '6'), weight: 4 });
        if (contraste.luminosidadMedia < 130 || extraerCandidatosPlaca(lecturas).length === 0) {
          const invertida = procesarCanvasPlaca(recorte, { ...banda, mode: 'inverted' });
          lecturas.push({ text: await leerTexto(invertida.canvas, '6'), weight: 5 });
        }
        lista = extraerCandidatosPlaca(lecturas);
      }

      // Imagen subida sin zoom: si el marco no dio resultado, se analiza la imagen completa.
      if (lista.length === 0 && completa) {
        const c1 = procesarCanvasPlaca(completa, { targetWidth: 1200, mode: 'contrast' });
        lecturas.push({ text: await leerTexto(c1.canvas, '11'), weight: 2 });
        const c2 = procesarCanvasPlaca(completa, { targetWidth: 1200, mode: 'otsu' });
        lecturas.push({ text: await leerTexto(c2.canvas, '3'), weight: 2 });
        lista = extraerCandidatosPlaca(lecturas);
      }

      if (!vigente()) return;
      const mejor = lista[0];
      if (mejor) {
        finalizar(mejor.plate, lista.slice(0, 4), mejor.score >= PUNTAJE_ALTA_CONFIANZA);
      } else {
        setEstado({ tipo: 'noIdentificada' });
        setEntrada('');
        setMostrarConfirmacion(true);
      }
    } catch {
      if (vigente()) setEstado({ tipo: 'error' });
    } finally {
      ocupadoRef.current = false;
      setOcupado(false);
    }
  }, [forma, finalizar]);

  const capturar = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !visorRef.current || !marcoRef.current) {
      avisar(t('camara.iniciando'));
      return;
    }
    void analizar(recortarMarcoDeVideo(visorRef.current, marcoRef.current, video), null);
  };

  const analizarImagen = (conCompleta: boolean) => {
    const img = imagenRef.current;
    if (!img?.naturalWidth || !visorRef.current || !marcoRef.current) return;
    const { recorte, completa } = recortarMarcoDeImagen(visorRef.current, marcoRef.current, img, transformacion);
    void analizar(recorte, conCompleta ? completa : null);
  };

  const alCargarImagen = () => {
    if (!analizarAlCargar.current) return;
    analizarAlCargar.current = false;
    requestAnimationFrame(() => analizarImagen(true));
  };

  const alElegirArchivo = (archivo: File | undefined) => {
    if (!archivo?.type.startsWith('image/')) return;
    setImagenUrl(URL.createObjectURL(archivo));
    setTransformacion(TRANSFORMACION_INICIAL);
    analizarAlCargar.current = true;
    setModo('upload');
  };

  const consultar = (valor: string) => {
    const crudo = valor.trim();
    if (!crudo) { avisar(t('confirmar.vacia'), 'error'); return; }
    if (envioRef.current) { clearTimeout(envioRef.current); envioRef.current = null; }
    onPlaca(normalizePlate(crudo) || formatPlateInput(crudo));
  };

  const iniciarArrastre = (e: EventoPuntero<HTMLImageElement>) => {
    arrastre.current = { x: e.clientX, y: e.clientY, panX: transformacion.panX, panY: transformacion.panY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moverArrastre = (e: EventoPuntero<HTMLImageElement>) => {
    const a = arrastre.current;
    if (!a) return;
    setTransformacion((tr) => ({ ...tr, panX: a.panX + (e.clientX - a.x), panY: a.panY + (e.clientY - a.y) }));
  };
  const terminarArrastre = () => { arrastre.current = null; };

  const conImagen = modo === 'upload' && imagenUrl !== null;

  let titulo: ReactNode = null;
  let detalle = '';
  if (estado) {
    switch (estado.tipo) {
      case 'analizando':
        titulo = <><i className="fas fa-spinner fa-spin" aria-hidden="true" /> {t('estado.analizando')}</>;
        detalle = t('estado.analizandoDetalle');
        break;
      case 'detectada':
        titulo = <><i className="fas fa-check-circle icono-ok" aria-hidden="true" /> {t('estado.detectada', { placa: estado.placa, tipo: tipoDe(estado.placa) })}</>;
        detalle = t('estado.consultando');
        break;
      case 'posible':
        titulo = <><i className="fas fa-search icono-posible" aria-hidden="true" /> {t('estado.posible', { placa: estado.placa, tipo: tipoDe(estado.placa) })}</>;
        detalle = t('estado.posibleDetalle');
        break;
      case 'noIdentificada':
        titulo = <><i className="fas fa-exclamation-triangle icono-aviso" aria-hidden="true" /> {t('estado.noIdentificada')}</>;
        detalle = t('estado.noIdentificadaDetalle');
        break;
      case 'error':
        titulo = <><i className="fas fa-exclamation-triangle icono-error" aria-hidden="true" /> {t('estado.error')}</>;
        detalle = t('estado.errorDetalle');
        break;
    }
  }

  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} tituloId={tituloId} className="dialogo-escaner">
      <div className="plate-scanner-content">
        <div className="plate-scanner-header">
          <div>
            <h2 className="plate-scanner-title" id={tituloId}>
              <i className="fas fa-id-card" aria-hidden="true" /> {t('titulo')}
            </h2>
            <p>{t('descripcion')}</p>
          </div>
          <button type="button" className="plate-scanner-close" aria-label={t('cerrar')} onClick={onCerrar}>
            <i className="fas fa-times" aria-hidden="true" />
          </button>
        </div>

        <input
          ref={archivoRef}
          type="file"
          accept="image/*"
          hidden
          aria-label={t('camara.seleccionarArchivo')}
          onChange={(e) => { alElegirArchivo(e.target.files?.[0]); e.target.value = ''; }}
        />

        <div className="plate-scanner-toolbar">
          <div className="plate-mode-switch" role="group" aria-label={t('modo.grupo')}>
            <button
              type="button"
              className={`plate-switch-btn${modo === 'camera' ? ' active' : ''}`}
              aria-pressed={modo === 'camera'}
              onClick={() => setModo('camera')}
            >
              <i className="fas fa-camera" aria-hidden="true" /> {t('modo.camara')}
            </button>
            <button
              type="button"
              className={`plate-switch-btn${modo === 'upload' ? ' active' : ''}`}
              aria-pressed={modo === 'upload'}
              onClick={() => { if (imagenUrl) setModo('upload'); else elegirArchivo(); }}
            >
              <i className="fas fa-file-image" aria-hidden="true" /> {t('modo.subir')}
            </button>
          </div>
          <div className="plate-shape-switch" role="group" aria-label={t('forma.grupo')}>
            <button
              type="button"
              className={`plate-switch-btn${forma === 'auto' ? ' active' : ''}`}
              aria-pressed={forma === 'auto'}
              title={t('forma.vehiculoTitulo')}
              onClick={() => setForma('auto')}
            >
              {t('forma.vehiculo')}
            </button>
            <button
              type="button"
              className={`plate-switch-btn${forma === 'moto' ? ' active' : ''}`}
              aria-pressed={forma === 'moto'}
              title={t('forma.motoTitulo')}
              onClick={() => setForma('moto')}
            >
              {t('forma.moto')}
            </button>
          </div>
        </div>

        <div className="plate-viewport" ref={visorRef} role="group" aria-label={t('visor.etiqueta')}>
          <video ref={videoRef} autoPlay playsInline muted hidden={modo !== 'camera'} aria-label={t('visor.video')} />
          {imagenUrl ? (
            <img
              ref={imagenRef}
              src={imagenUrl}
              alt={t('visor.vistaPrevia')}
              className="upload-preview-img"
              hidden={!conImagen}
              draggable={false}
              onLoad={alCargarImagen}
              onPointerDown={iniciarArrastre}
              onPointerMove={moverArrastre}
              onPointerUp={terminarArrastre}
              onPointerCancel={terminarArrastre}
            />
          ) : null}
          <div className="plate-reticle-layer" aria-hidden="true">
            <div className={`plate-reticle-box${forma === 'moto' ? ' moto-shape' : ''}`} ref={marcoRef}>
              <span className="plate-reticle-corner tl" />
              <span className="plate-reticle-corner tr" />
              <span className="plate-reticle-corner bl" />
              <span className="plate-reticle-corner br" />
              <div className="plate-reticle-band-top">{t('visor.bandaSuperior')}</div>
              <div className="plate-reticle-band-center">{forma === 'moto' ? t('visor.ejemploMoto') : t('visor.ejemploVehiculo')}</div>
              <div className="plate-reticle-band-bottom">{t('visor.bandaInferior')}</div>
            </div>
          </div>
          {(modo === 'camera' && sinCamara) || (modo === 'upload' && !imagenUrl) ? (
            <div className="plate-cam-fallback active">
              {modo === 'camera' && sinCamara ? (
                <>
                  <i className="fas fa-video-slash cam-off-icon" aria-hidden="true" />
                  <p role="alert">{t(`camara.${sinCamara}`)}</p>
                </>
              ) : (
                <i className="fas fa-file-image cam-off-icon" aria-hidden="true" />
              )}
              <button type="button" className="plate-action-primary" onClick={elegirArchivo}>
                <i className="fas fa-upload" aria-hidden="true" /> {t('camara.subirImagen')}
              </button>
            </div>
          ) : null}
        </div>

        {conImagen ? (
          <div className="plate-upload-adjust active">
            <label htmlFor={zoomId}>
              <i className="fas fa-search-plus" aria-hidden="true" />
              <span>{t('ajuste.zoom')}</span>
            </label>
            <input
              id={zoomId}
              type="range"
              min={1}
              max={3.5}
              step={0.05}
              value={transformacion.zoom}
              onChange={(e) => setTransformacion((tr) => ({ ...tr, zoom: Number(e.target.value) || 1 }))}
            />
            <button type="button" className="plate-action-secondary" onClick={() => setTransformacion(TRANSFORMACION_INICIAL)}>
              <i className="fas fa-compress-arrows-alt" aria-hidden="true" /> {t('ajuste.centrar')}
            </button>
            <button type="button" className="plate-action-secondary" onClick={elegirArchivo}>
              <i className="fas fa-folder-open" aria-hidden="true" /> {t('ajuste.otraFoto')}
            </button>
          </div>
        ) : null}

        <div className="plate-scanner-actions">
          <div className="plate-scanner-buttons">
            {modo === 'camera' ? (
              <>
                <button type="button" className="plate-action-primary" disabled={ocupado || !camaraLista} onClick={capturar}>
                  <i className={`fas ${ocupado ? 'fa-spinner fa-pulse' : 'fa-camera'}`} aria-hidden="true" /> {t('acciones.capturar')}
                </button>
                <button type="button" className="plate-action-secondary" onClick={() => setCamaraFrontal((v) => !v)}>
                  <i className="fas fa-sync-alt" aria-hidden="true" /> {t('acciones.cambiarCamara')}
                </button>
              </>
            ) : conImagen ? (
              <button
                type="button"
                className="plate-action-primary"
                disabled={ocupado}
                onClick={() => analizarImagen(transformacion.zoom <= 1.05)}
              >
                <i className={`fas ${ocupado ? 'fa-spinner fa-pulse' : 'fa-magic'}`} aria-hidden="true" /> {t('acciones.identificar')}
              </button>
            ) : null}
          </div>
          <span className="plate-scanner-tip"><i className="fas fa-lightbulb" aria-hidden="true" /> {t('acciones.consejo')}</span>
        </div>

        <div className={`plate-scan-status${estado ? ' active' : ''}`}>
          <div className="plate-scan-status-top">
            {miniatura && estado ? <img src={miniatura} className="plate-crop-thumb" alt={t('estado.miniatura')} /> : null}
            <div className="plate-scan-status-text" role="status" aria-live="polite" aria-atomic="true">
              <div className="plate-scan-status-title">{titulo}</div>
              <div className="plate-scan-status-detail">{detalle}</div>
            </div>
          </div>
          {mostrarConfirmacion ? (
            <div className="plate-confirm-row">
              <label htmlFor={entradaId} className="sr-only">{t('confirmar.etiqueta')}</label>
              <input
                id={entradaId}
                type="text"
                className="plate-detected-input"
                maxLength={14}
                autoComplete="off"
                spellCheck={false}
                value={entrada}
                onChange={(e) => setEntrada(e.target.value.toUpperCase())}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); consultar(entrada); } }}
              />
              <button type="button" className="plate-action-primary" onClick={() => consultar(entrada)}>
                <i className="fas fa-search" aria-hidden="true" /> {t('confirmar.consultar')}
              </button>
            </div>
          ) : null}
          {candidatos.length > 0 ? (
            <ul className="plate-candidate-chips" aria-label={t('confirmar.candidatos')}>
              {candidatos.map((c) => (
                <li key={c.plate}>
                  <button
                    type="button"
                    className="plate-candidate-chip"
                    aria-label={t('confirmar.usarCandidato', { placa: c.plate })}
                    onClick={() => consultar(c.plate)}
                  >
                    {c.plate}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </Dialogo>
  );
}
