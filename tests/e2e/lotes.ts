// Lotes de las pruebas e2e. Cada lote es un proyecto de Playwright con SU servidor del PIA (los dos
// puertos) y SU base de datos: las pruebas cambian datos compartidos (visibilidad de páginas, paquetes,
// catálogos), así que dentro de un lote corren de una en una, y los lotes corren a la vez sin estorbarse. La
// excepción es «recorridos», que es lo más largo y no cambia nada: ahí corren varias a la vez.

export interface Lote {
  /** Nombre del proyecto de Playwright. */
  nombre: string;
  base: string;
  puertoPublico: number;
  puertoPanel: number;
  /** Compilación del sitio público que entrega (tests/e2e/compilar.mjs). */
  carpetaPublico: string;
  /** Puerto SMTP al que manda correos; sin él, el servidor no envía correos (admin/correo.spec.ts). */
  puertoCorreo?: number;
}

/** Sin Google Analytics, como queda si la CNC no define un ID de medición. */
const SITIO = 'dist/publico';
/** El mismo sitio compilado con un ID de medición de prueba. */
const SITIO_CON_ANALITICA = 'dist/publico-analitica';

const lote = (nombre: string, n: number, carpetaPublico = SITIO): Lote => ({
  nombre, carpetaPublico,
  base: `pia_e2e_${nombre.replace('-', '')}`,
  puertoPublico: 3200 + n,
  puertoPanel: 3400 + n
});

export const LOTES = Object.freeze({
  publico: lote('publico', 0),
  analitica: lote('analitica', 1, SITIO_CON_ANALITICA),
  panel1: lote('panel-1', 2),
  recorridos: lote('recorridos', 3),
  panel2: { ...lote('panel-2', 4), puertoCorreo: 3604 }
});

/** Quien firma los correos del panel. */
export const REMITENTE = 'portal@pruebas.invalid';

/** Base modelo: la prepara servidores.ts, las de los lotes son copias suyas y ninguna prueba la toca. */
export const BASE_MODELO = 'pia_e2e';

/**
 * PostgreSQL desechable de este equipo (docker), con la cuenta dueña de las bases de prueba. La dirección y
 * los nombres son fijos a propósito: servidores.ts borra estas bases completas, así que ninguna variable de
 * entorno puede apuntarlo a otra.
 */
export const urlBase = (base: string): string => `postgres://pia:pia_pruebas_local@127.0.0.1:55432/${base}`;

export const origenPublico = (l: Lote): string => `http://127.0.0.1:${l.puertoPublico}`;
export const origenPanel = (l: Lote): string => `http://127.0.0.1:${l.puertoPanel}`;
