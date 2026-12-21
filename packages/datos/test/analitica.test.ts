// Google Analytics (docs/google-analytics.md): qué sale hacia Google. La regla del dueño del sistema:
// nunca la placa, ni los identificadores propios, ni texto libre.
import { describe, expect, it } from 'vitest';
import {
  CLAVE_CONSENTIMIENTO, OTRO, TIPOS_EVENTO, esIdMedicion, eventoAnalitica, guardarConsentimiento, leerConsentimiento,
  referenteAnalitica, tituloAnalitica, ubicacionAnalitica, valorCampana, type DatosEvento
} from '../src/visitas';

const PLACA = 'P-123ABC';
const ID_VISITANTE = 'AbCdEfGhIjKlMnOpQrStUv';
const TEXTO_LIBRE = 'mi nombre es Juan y vivo en la zona 1';

/** Datos hostiles: la placa, ids y texto libre en todos los campos que acepta un evento. */
const HOSTILES: DatosEvento[] = [
  { placa: PLACA, resultado: 'encontrada', origen: 'texto', detalle: PLACA },
  { placa: PLACA, detalle: ID_VISITANTE },
  { detalle: TEXTO_LIBRE },
  { detalle: `es:${PLACA}` },
  { detalle: `${ID_VISITANTE}:en` },
  // @ts-expect-error valores fuera del tipo: el mapeo no debe dejarlos pasar
  { resultado: PLACA, origen: TEXTO_LIBRE }
];

describe('eventoAnalitica', () => {
  it('nunca incluye la placa, identificadores ni texto libre, con ningún tipo ni dato', () => {
    for (const tipo of TIPOS_EVENTO) {
      for (const datos of HOSTILES) {
        const e = eventoAnalitica(tipo, datos);
        const json = JSON.stringify(e);
        expect(json).not.toContain('123ABC');
        expect(json).not.toContain(ID_VISITANTE);
        expect(json).not.toContain('Juan');
        for (const k of Object.keys(e?.parametros ?? {})) expect(k).not.toMatch(/placa|visitante|sesion|search_term/);
      }
    }
  });

  it('traduce cada evento de la auditoría con parámetros de catálogo', () => {
    expect(eventoAnalitica('busqueda', { placa: PLACA, resultado: 'no_encontrada', origen: 'ejemplo' }))
      .toEqual({ nombre: 'buscar_placa', parametros: { resultado: 'no_encontrada', origen: 'ejemplo' } });
    expect(eventoAnalitica('denuncia', { placa: PLACA, resultado: 'encontrada' }))
      .toEqual({ nombre: 'reportar_placa', parametros: { resultado: 'encontrada' } });
    expect(eventoAnalitica('canal', { detalle: 'correo', placa: PLACA }))
      .toEqual({ nombre: 'contactar_canal', parametros: { tipo: 'correo' } });
    expect(eventoAnalitica('enlace_denuncia', { detalle: 'vigilando', placa: PLACA }))
      .toEqual({ nombre: 'abrir_vigilando', parametros: {} });
    expect(eventoAnalitica('recorrido', { detalle: 'automatico' }))
      .toEqual({ nombre: 'recorrido_guiado', parametros: { accion: 'automatico' } });
    expect(eventoAnalitica('instalar', { detalle: 'guia' }))
      .toEqual({ nombre: 'instalar_aplicacion', parametros: { resultado: 'guia' } });
    expect(eventoAnalitica('descarga', { detalle: 'xlsx' }))
      .toEqual({ nombre: 'file_download', parametros: { file_extension: 'xlsx' } });
    expect(eventoAnalitica('idioma', { detalle: 'es:kek' }))
      .toEqual({ nombre: 'cambiar_idioma', parametros: { idioma_origen: 'es', idioma_destino: 'kek' } });
  });

  it('vista y salida no se traducen (page_view lo envía el cargador)', () => {
    expect(eventoAnalitica('vista')).toBeNull();
    expect(eventoAnalitica('salida')).toBeNull();
  });

  it('un valor fuera de catálogo se descarta, no se envía', () => {
    expect(eventoAnalitica('canal', { detalle: 'whatsapp' })).toEqual({ nombre: 'contactar_canal', parametros: {} });
    expect(eventoAnalitica('descarga', { detalle: 'exe' })).toEqual({ nombre: 'file_download', parametros: {} });
    expect(eventoAnalitica('idioma', { detalle: 'es:fr' })).toEqual({ nombre: 'cambiar_idioma', parametros: { idioma_origen: 'es' } });
  });
});

const RUTAS = ['/', '/vehiculos/', '/directorio/', '/gobierno_en_numeros/', '/riesgo/', '/canales-por-la-integridad/'];
const SITIO = 'https://pia.gob.gt';

describe('ubicacionAnalitica / referenteAnalitica / tituloAnalitica', () => {
  it('solo rutas conocidas; utm_* solo como slug sin aspecto de placa; nada más', () => {
    expect(ubicacionAnalitica(`${SITIO}/es/vehiculos/?placa=P-123ABC&actualizar=1#x`, RUTAS)).toBe(`${SITIO}/es/vehiculos/`);
    expect(ubicacionAnalitica(`${SITIO}/es/?utm_source=Facebook&utm_medium=social&utm_campaign=Mi%20nombre&gclid=abc`, RUTAS))
      .toBe(`${SITIO}/es/?utm_source=facebook&utm_medium=social&utm_campaign=%28otro%29`);
    // La URL exacta de Luis (ronda 5).
    expect(ubicacionAnalitica(`${SITIO}/es/vehiculos/?utm_source=prueba&utm_medium=P-999ZZZ&utm_campaign=C-145BJN`, RUTAS))
      .toBe(`${SITIO}/es/vehiculos/?utm_source=prueba&utm_medium=%28otro%29&utm_campaign=%28otro%29`);
    expect(ubicacionAnalitica(`${SITIO}/en/vehiculos/C-145BJN/`, RUTAS)).toBe(`${SITIO}/en/(otro)/`);
    expect(ubicacionAnalitica(`${SITIO}/xx/vehiculos/`, RUTAS)).toBe(`${SITIO}/(otro)/`);
    expect(ubicacionAnalitica('javascript:alert(1)', RUTAS)).toBe('');
    expect(valorCampana('x'.repeat(41))).toBe(OTRO);
    expect(valorCampana('navidad2026')).toBe(OTRO);
    expect(valorCampana(null)).toBeUndefined();
  });

  it('procedencia: de otro sitio solo el origen; del propio, la ruta saneada', () => {
    expect(referenteAnalitica('https://www.facebook.com/l.php?u=x', SITIO, RUTAS)).toBe('https://www.facebook.com/');
    expect(referenteAnalitica(`${SITIO}/es/?q=1`, SITIO, RUTAS)).toBe(`${SITIO}/es/`);
    expect(referenteAnalitica(`${SITIO}/es/vehiculos/O-648BCB/`, SITIO, RUTAS)).toBe(`${SITIO}/es/(otro)/`);
    expect(referenteAnalitica('https://p-123abc.ejemplo.com/', SITIO, RUTAS)).toBe(OTRO);
    expect(referenteAnalitica('', SITIO, RUTAS)).toBeUndefined();
  });

  it('título: el del catálogo; vacío o con aspecto de placa → (otro)', () => {
    expect(tituloAnalitica('Transparencia Vehicular | Portal de Integridad Activa')).toBe('Transparencia Vehicular | Portal de Integridad Activa');
    expect(tituloAnalitica('')).toBe(OTRO);
    expect(tituloAnalitica(undefined)).toBe(OTRO);
    expect(tituloAnalitica('Placa P-123ABC')).toBe(OTRO);
  });
});

// Propiedad (ronda 5, Luis): con una placa en CUALQUIER parte de la dirección, la procedencia o el
// título, y en cualquier grafía aceptada, nada de lo que va hacia Google la contiene.
describe('propiedad: la placa nunca llega a Google', () => {
  const BASES = ['P-123ABC', 'O-648BCB', 'C-145BJN', 'MO-777QXW', 'E-602904', 'PO-495677', 'TC-901STU'];
  /** Grafías de una placa canónica: canónica, SAT (tipo + 0), sin guion, con separadores, minúsculas, codificada. */
  function grafias(p: string): string[] {
    const [tipo = '', num = ''] = p.split('-');
    const estandar = /^\d{3}[A-Z]{3}$/.test(num);
    const formas = [p, `${tipo}${num}`, `${tipo} ${num}`, `${tipo}.${num}`, `${tipo}_${num}`, `${tipo}-${num.slice(0, 3)} ${num.slice(3)}`, num];
    if (estandar) formas.push(`${tipo}0-${num}`, `${tipo}0${num}`);
    return formas.flatMap((f) => [f, f.toLowerCase(), encodeURIComponent(f), encodeURIComponent(encodeURIComponent(f))]);
  }
  /** Huella buscada en la salida: el número de la placa (sin tipo ni separadores). */
  const huella = (p: string) => p.split('-')[1] ?? '';
  const salida = (texto: string) => {
    let t = texto;
    for (let i = 0; i < 3; i++) { try { t = decodeURIComponent(t); } catch { break; } }
    return t.toUpperCase().replace(/[^A-Z0-9]/g, '');
  };

  it('en la ruta, cada utm, otros parámetros, el fragmento, la procedencia y el título', () => {
    let casos = 0;
    for (const base of BASES) {
      for (const g of grafias(base)) {
        const urls = [
          `${SITIO}/es/vehiculos/${g}/`,
          `${SITIO}/es/${g}`,
          `${SITIO}/${g}/vehiculos/`,
          `${SITIO}/es/vehiculos/?utm_source=${g}`,
          `${SITIO}/es/vehiculos/?utm_medium=${g}`,
          `${SITIO}/es/vehiculos/?utm_campaign=${g}`,
          `${SITIO}/es/vehiculos/?placa=${g}&q=${g}`,
          `${SITIO}/es/vehiculos/#${g}`
        ];
        for (const u of urls) {
          const enviado = [ubicacionAnalitica(u, RUTAS), referenteAnalitica(u, SITIO, RUTAS) ?? '',
            referenteAnalitica(`https://${g.replace(/[^A-Za-z0-9-]/g, '')}.ejemplo.com/x?${g}`, SITIO, RUTAS) ?? '',
            tituloAnalitica(`Vehículo ${g}`)].join(' ');
          expect(salida(enviado), u).not.toContain(huella(base));
          casos++;
        }
      }
    }
    expect(casos).toBeGreaterThan(1500);
  });
});

describe('consentimiento', () => {
  function almacen(inicial: Record<string, string> = {}) {
    const m = new Map(Object.entries(inicial));
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m };
  }

  it('sin decisión → null; se guarda y se lee aceptado / rechazado', () => {
    const a = almacen();
    expect(leerConsentimiento(a)).toBeNull();
    guardarConsentimiento(a, 'aceptado');
    expect(a.m.get(CLAVE_CONSENTIMIENTO)).toBe('aceptado');
    expect(leerConsentimiento(a)).toBe('aceptado');
    guardarConsentimiento(a, 'rechazado');
    expect(leerConsentimiento(a)).toBe('rechazado');
  });

  it('un valor desconocido o un almacenamiento que falla cuentan como «sin decidir»', () => {
    expect(leerConsentimiento(almacen({ [CLAVE_CONSENTIMIENTO]: 'si' }))).toBeNull();
    expect(leerConsentimiento(null)).toBeNull();
    const roto = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); } };
    expect(leerConsentimiento(roto)).toBeNull();
    expect(() => guardarConsentimiento(roto, 'aceptado')).not.toThrow();
  });

  it('ID de medición: solo G- seguido de mayúsculas o dígitos', () => {
    expect(esIdMedicion('G-FN8KXVPJLK')).toBe(true);
    expect(esIdMedicion('UA-12345-1')).toBe(false);
    expect(esIdMedicion('G-abc"><script>')).toBe(false);
    expect(esIdMedicion('')).toBe(false);
  });
});
