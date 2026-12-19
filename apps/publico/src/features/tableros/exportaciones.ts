// Exportaciones de Tu Gobierno en Números: lista filtrada en PDF (oficio horizontal) y Excel, y
// ficha de un tablero en PDF (carta vertical). Mismo contenido que el sitio heredado; las librerías
// se cargan bajo demanda (jspdf + jspdf-autotable, write-excel-file de un solo hilo).
// Solo para el navegador: se llama desde manejadores de clic.
import { enlaceTablero, type Tablero } from '@pia/datos';
import type { Row } from 'write-excel-file/universal-single-thread';
import { descargarBlob } from '@/lib/exportar/descarga';
import { nombreArchivo, protegerCelda } from '@/lib/exportar/texto';
import {
  cargarImagen, cargarPdf, ErrorExportacion, fechaHoraGeneracion as fechaHora, LOGO, NAVY, type Traductor
} from '@/lib/exportar/documentos';

export { ErrorExportacion, type Traductor };

function filaDatos(t: Tablero): string[] {
  return [t.nombre_institucion, t.siglas, t.tipo_dependencia, t.dependencia, t.estado, t.fecha_actualizacion, t.descripcion, t.link_tablero];
}

export async function exportarListaPdf(lista: readonly Tablero[], t: Traductor, idioma: string): Promise<void> {
  if (lista.length === 0) throw new ErrorExportacion(t('sinDatos'));
  const { jsPDF, autoTable } = await cargarPdf();
  const logo = await cargarImagen(LOGO);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'legal' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 10;
  const columnas = [
    { titulo: t('columnas.institucion'), ancho: 45 }, { titulo: t('columnas.siglas'), ancho: 12 },
    { titulo: t('columnas.tipo'), ancho: 22 }, { titulo: t('columnas.unidad'), ancho: 32 },
    { titulo: t('columnas.estado'), ancho: 14 }, { titulo: t('columnas.actualizacion'), ancho: 16 },
    { titulo: t('columnas.descripcion'), ancho: 42 }, { titulo: t('columnas.enlace'), ancho: 64 }
  ];
  const generado = t('generado', { fecha: fechaHora(idioma) });
  autoTable(doc, {
    startY: 26,
    head: [columnas.map((c) => c.titulo)],
    body: lista.map(filaDatos),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold', halign: 'center' },
    styles: { fontSize: 7, cellPadding: 1.5, valign: 'middle', overflow: 'linebreak', lineColor: [180, 180, 180] },
    columnStyles: Object.fromEntries(columnas.map((c, i) => [i, { cellWidth: c.ancho }])),
    margin: { top: 26, bottom: 20, left: margen, right: margen }
  });
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    if (logo) doc.addImage(logo, 'PNG', margen, 5, 24, (logo.height * 24) / logo.width);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(13); doc.setFont('helvetica', 'bold');
    doc.text(t('tituloPdf'), ancho / 2, 12, { align: 'center' });
    doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.text(generado, ancho - margen, 8, { align: 'right' });
    doc.setDrawColor(150); doc.line(margen, 22, ancho - margen, 22);
    doc.text(t('pagina', { pagina: i, total: paginas }), ancho - margen, alto - 8, { align: 'right' });
  }
  descargarBlob(doc.output('blob'), nombreArchivo([t('archivo')], 'pdf'));
}

export async function exportarListaExcel(lista: readonly Tablero[], t: Traductor): Promise<void> {
  if (lista.length === 0) throw new ErrorExportacion(t('sinDatos'));
  const encabezados = [
    t('columnas.institucion'), t('columnas.siglas'), t('columnas.tipo'), t('columnas.unidad'), t('columnas.estado'),
    t('columnas.fechaActualizacion'), t('columnas.descripcion'), t('columnas.enlaceTablero')
  ];
  const hoja: Row[] = [
    encabezados.map((e) => ({ value: protegerCelda(e), fontWeight: 'bold' as const, textColor: '#FFFFFF', backgroundColor: '#05111F' })),
    ...lista.map((tab) => filaDatos(tab).map((v) => ({ value: protegerCelda(v), type: String })))
  ];
  const { default: writeXlsxFile } = await import('write-excel-file/universal-single-thread');
  const blob = await writeXlsxFile([{
    data: hoja, sheet: t('hoja'),
    columns: [{ width: 40 }, { width: 12 }, { width: 22 }, { width: 36 }, { width: 14 }, { width: 16 }, { width: 50 }, { width: 70 }]
  }]).toBlob();
  descargarBlob(blob, nombreArchivo([t('archivo')], 'xlsx'));
}

/** Ficha técnica de un tablero (mismo diseño que _exportFichaPdf del sitio heredado). */
export async function exportarFichaPdf(tab: Tablero, t: Traductor, idioma: string): Promise<void> {
  const { jsPDF } = await cargarPdf();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 15;
  const util = ancho - margen * 2;
  const lineas = (texto: string, w: number) => doc.splitTextToSize(texto, w) as string[];

  doc.setFillColor(15, 30, 46);
  doc.rect(margen, 12, util, 24, 'F');
  doc.setTextColor(0, 194, 224); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(t('ficha.gobierno'), margen + 6, 20);
  doc.setTextColor(255, 255, 255); doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  doc.text(t('ficha.subtitulo'), margen + 6, 27);

  let y = 42;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5);
  const titulo = lineas(tab.nombre_institucion + (tab.siglas ? ` (${tab.siglas})` : ''), util - 12);
  const altoTitulo = Math.max(14, titulo.length * 5 + 6);
  doc.setFillColor(245, 247, 250); doc.setDrawColor(200, 210, 220);
  doc.roundedRect(margen, y, util, altoTitulo, 2, 2, 'FD');
  doc.setTextColor(15, 30, 46);
  doc.text(titulo, margen + 6, y + 6.5);
  y += altoTitulo + 5;

  const unidad = tab.dependencia.trim();
  doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
  const tipo = lineas(t('ficha.tipo', { valor: tab.tipo_dependencia || t('ficha.noEspecificado') }), 82);
  const dep = unidad ? lineas(t('ficha.unidad', { valor: unidad }), 82) : [];
  const estado = lineas(t('ficha.estado', { valor: tab.estado || t('ficha.noEspecificado') }), 82);
  const fecha = lineas(t('ficha.fecha', { valor: tab.fecha_actualizacion || t('ficha.noEspecificada') }), 82);
  const altoIzq = tipo.length * 4.2 + (dep.length ? dep.length * 4.2 + 2 : 0);
  const altoDer = estado.length * 4.2 + fecha.length * 4.2 + 2;
  const altoResumen = 11 + Math.max(altoIzq, altoDer) + 6;
  doc.setFillColor(255, 255, 255); doc.setDrawColor(0, 194, 224);
  doc.roundedRect(margen, y, util, altoResumen, 2, 2, 'D');
  doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(15, 30, 46);
  doc.text(t('ficha.resumen'), margen + 6, y + 6.5);
  doc.setFontSize(8.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(60, 70, 80);
  let yi = y + 12;
  doc.text(tipo, margen + 6, yi);
  if (dep.length) { yi += tipo.length * 4.2 + 2; doc.text(dep, margen + 6, yi); }
  let yd = y + 12;
  doc.text(estado, margen + 95, yd);
  yd += estado.length * 4.2 + 2;
  doc.text(fecha, margen + 95, yd);
  y += altoResumen + 6;

  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(15, 30, 46);
  doc.text(t('ficha.detalles'), margen, y);
  doc.setLineWidth(0.4); doc.setDrawColor(0, 194, 224);
  doc.line(margen, y + 2, margen + util, y + 2);
  y += 7;
  const enlace = enlaceTablero(tab);
  const filas = [
    ...(unidad ? [{ etiqueta: t('ficha.unidadEtiqueta'), valor: unidad }] : []),
    { etiqueta: t('ficha.descripcion'), valor: tab.descripcion || t('ficha.noDisponible') },
    { etiqueta: t('ficha.enlace'), valor: enlace || t('ficha.noDisponible') },
    { etiqueta: t('ficha.disponibilidad'), valor: tab.estado || t('ficha.noDisponible') }
  ];
  for (const f of filas) {
    doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240);
    const valor = lineas(f.valor, util - 65);
    const altoCaja = Math.max(9, valor.length * 4.2 + 5);
    doc.roundedRect(margen, y, util, altoCaja, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(15, 30, 46);
    doc.text(`${f.etiqueta}:`, margen + 4, y + 5.5);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(50, 60, 70);
    doc.text(valor, margen + 60, y + 5.5);
    y += altoCaja + 2.5;
  }

  doc.setFontSize(7.5); doc.setFont('helvetica', 'italic'); doc.setTextColor(120, 130, 140); doc.setDrawColor(200, 210, 220);
  doc.line(margen, alto - 15, margen + util, alto - 15);
  doc.text(t('ficha.pie'), margen, alto - 10);
  doc.text(t('ficha.impresion', { fecha: fechaHora(idioma) }), margen + util, alto - 10, { align: 'right' });
  descargarBlob(doc.output('blob'), nombreArchivo([t('archivoFicha'), unidad || tab.nombre_institucion], 'pdf'));
}
