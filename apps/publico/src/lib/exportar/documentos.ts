// Piezas comunes de las exportaciones PDF/Excel de todas las páginas (directorio, canales, tableros,
// riesgo; vehículos usa además texto.ts/descarga.ts).
// Las librerías se cargan bajo demanda con import() (no pesan en la carga inicial de la página).
// Excel con write-excel-file (variante de un solo hilo, compatible con la CSP); las celdas de texto
// pasan por protegerCelda (inyección de fórmulas). PDF con jspdf + jspdf-autotable y textos en
// Latin-1 (textoPdf de @pia/datos).
import type { Row } from 'write-excel-file/universal-single-thread';
import { protegerCelda, type ValorCelda } from '@/lib/exportar/texto';

export { descargarBlob } from '@/lib/exportar/descarga';
export { nombreArchivo } from '@/lib/exportar/texto';

/** Traductor de textos de una exportación (claves relativas a su espacio). */
export type Traductor = (clave: string, valores?: Record<string, string | number>) => string;

/** Error con mensaje ya traducido, para mostrarlo tal cual en un aviso. */
export class ErrorExportacion extends Error {
  override name = 'ErrorExportacion';
}

/** Azul institucional (encabezados de tablas PDF). */
export const NAVY: [number, number, number] = [5, 17, 31];
/** Logo de los PDF (PNG: jsPDF no lee WebP; se publica sin convertir). */
export const LOGO = '/img/logo-gobierno-pdf.png';

export async function cargarPdf() {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  return { jsPDF, autoTable };
}

export type HojaExcel = { data: Row[]; sheet: string; columns: { width: number }[] };

export async function generarExcel(hojas: HojaExcel[]): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file/universal-single-thread');
  return writeXlsxFile(hojas).toBlob();
}

export function celdaEncabezado(texto: string) {
  return { value: protegerCelda(texto), fontWeight: 'bold' as const, textColor: '#FFFFFF', backgroundColor: '#05111F' };
}

export function celdaExcel(valor: ValorCelda) {
  return typeof valor === 'number' ? { value: valor, type: Number } : { value: protegerCelda(valor), type: String };
}

/** Logotipo del propio sitio para el encabezado del PDF (null si no carga). */
export function cargarImagen(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Fecha y hora de generación en el formato de Guatemala (o inglés). */
export function fechaHoraGeneracion(idioma: string, d: Date = new Date()): string {
  const loc = idioma === 'en' ? 'en' : 'es-GT';
  return `${d.toLocaleDateString(loc)} ${d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })}`;
}
