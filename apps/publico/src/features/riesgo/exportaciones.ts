// Exportaciones de Riesgo en la Mira: catálogo filtrado en Excel y en PDF (A4 horizontal, con el
// resumen de filtros en el encabezado) y ficha de cumplimiento de una institución en PDF (A4
// vertical). Mismo contenido que el sitio heredado; las librerías se cargan bajo demanda.
// `t` traduce claves del espacio `riesgo` completo (p. ej. 'exportar.columnas.institucion').
import { estadoCgc, estadoVisibleRiesgo, nivelVisibleRiesgo, siglasVisibles, type InstitucionRiesgo } from '@pia/datos';
import type { Row } from 'write-excel-file/universal-single-thread';
import { descargarBlob } from '@/lib/exportar/descarga';
import { nombreArchivo, protegerCelda } from '@/lib/exportar/texto';
import { cargarImagen, cargarPdf, ErrorExportacion, fechaHoraGeneracion as fechaHora, LOGO, NAVY, type Traductor } from '@/lib/exportar/documentos';

type Rgb = [number, number, number];
const COLOR_ESTADO: Record<string, { texto: Rgb; fondo: Rgb }> = {
  cumple: { texto: [22, 101, 52], fondo: [220, 252, 231] },
  parcial: { texto: [133, 77, 14], fondo: [254, 249, 195] },
  no_cumple: { texto: [153, 27, 27], fondo: [254, 226, 226] }
};

const estadoTexto = (i: InstitucionRiesgo, t: Traductor) => t(`estados.${estadoVisibleRiesgo(i)}`);
const nivelTexto = (i: InstitucionRiesgo, t: Traductor) => t(`niveles.${nivelVisibleRiesgo(i)}`);
const cgcTexto = (i: InstitucionRiesgo, t: Traductor) => t(`cgc.${estadoCgc(i.verificacionCGC)}`);

export async function exportarCatalogoExcel(lista: readonly InstitucionRiesgo[], anio: string, t: Traductor): Promise<void> {
  if (lista.length === 0) throw new ErrorExportacion(t('exportar.sinDatos'));
  const c = (k: string) => t(`exportar.columnas.${k}`);
  const encabezados = [c('institucion'), c('siglas'), c('estado'), c('nivel'), c('sector'), c('buenas'), c('cgc'), c('fecha')];
  const hoja: Row[] = [
    encabezados.map((e) => ({ value: protegerCelda(e), fontWeight: 'bold' as const })),
    ...lista.map((i) => [
      i.nombre, siglasVisibles(i), estadoTexto(i, t), nivelTexto(i, t), i.sector,
      t(i.buenasPracticas ? 'catalogo.adoptada' : 'catalogo.noAdoptada'), cgcTexto(i, t), i.fechaActualizacion
    ].map((v) => ({ value: protegerCelda(v), type: String })))
  ];
  const { default: writeXlsxFile } = await import('write-excel-file/universal-single-thread');
  const blob = await writeXlsxFile([{
    data: hoja, sheet: t('exportar.hoja', { anio }),
    columns: [{ width: 30 }, { width: 12 }, { width: 12 }, { width: 12 }, { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }]
  }]).toBlob();
  descargarBlob(blob, nombreArchivo([t('exportar.archivoExcel', { anio })], 'xlsx'));
}

export interface ResumenFiltrosPdf { sector: string; estado: string; busqueda: string }

export async function exportarCatalogoPdf(
  lista: readonly InstitucionRiesgo[], anio: string, filtros: ResumenFiltrosPdf, t: Traductor, idioma: string
): Promise<void> {
  if (lista.length === 0) throw new ErrorExportacion(t('exportar.sinDatos'));
  const { jsPDF, autoTable } = await cargarPdf();
  const logo = await cargarImagen(LOGO);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 10;
  const p = (k: string, v?: Record<string, string | number>) => t(`exportar.pdf.${k}`, v);
  const anchos = [60, 35, 22, 20, 65, 26, 27, 22];
  const columnas = ['institucion', 'sector', 'estado', 'nivel', 'pasos', 'buenas', 'cgc', 'actualizacion'].map((k) => p(`columnas.${k}`));
  const paso = (nombre: string, valor: boolean) => p('paso', { paso: p(nombre), valor: valor ? 'si' : 'no' });
  const filas = lista.map((i) => {
    const siglas = siglasVisibles(i);
    return [
      i.nombre + (siglas ? ` (${siglas})` : ''),
      i.sector || '--',
      estadoTexto(i, t),
      nivelTexto(i, t),
      [paso('identificacion', i.checks.identificacion), paso('analisis', i.checks.analisis), paso('presentacion', i.checks.presentacion)].join(' | '),
      p(i.buenasPracticas ? 'adoptadas' : 'noAdoptadas'),
      cgcTexto(i, t),
      i.fechaActualizacion || '--'
    ];
  });
  autoTable(doc, {
    startY: 21,
    head: [columnas],
    body: filas,
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center', fontSize: 8, cellPadding: 2.5 },
    styles: { fontSize: 7.2, cellPadding: 2, valign: 'middle', overflow: 'linebreak', lineColor: [210, 220, 230] },
    columnStyles: Object.fromEntries(anchos.map((w, i) => [i, {
      cellWidth: w, ...(i === 0 ? { fontStyle: 'bold' as const } : {}), ...([2, 3, 5, 6, 7].includes(i) ? { halign: 'center' as const } : {})
    }])),
    margin: { top: 21, bottom: 12, left: margen, right: margen },
    didParseCell: (d) => {
      if (d.section !== 'body' || d.column.index !== 2) return;
      const inst = lista[d.row.index];
      const color = inst ? COLOR_ESTADO[estadoVisibleRiesgo(inst)] : undefined;
      if (!color) return;
      d.cell.styles.textColor = color.texto;
      d.cell.styles.fillColor = color.fondo;
      d.cell.styles.fontStyle = 'bold';
    }
  });
  const resumen = p('filtros', { anio, sector: filtros.sector, estado: filtros.estado, busqueda: filtros.busqueda, total: lista.length });
  const emitido = p('emitido', { fecha: fechaHora(idioma) });
  const paginas = doc.getNumberOfPages();
  for (let n = 1; n <= paginas; n++) {
    doc.setPage(n);
    if (logo) doc.addImage(logo, 'PNG', margen, 4, 28, (logo.height * 28) / logo.width);
    doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY);
    doc.text(p('titulo'), ancho / 2, 9, { align: 'center' });
    doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(90, 110, 125);
    doc.text(resumen, ancho / 2, 14, { align: 'center' });
    doc.setFontSize(7.5); doc.setTextColor(100, 100, 100);
    doc.text(emitido, ancho - margen, 8, { align: 'right' });
    doc.setDrawColor(26, 92, 143); doc.setLineWidth(0.4); doc.line(margen, 18, ancho - margen, 18);
    doc.setTextColor(110, 120, 130);
    doc.text(p('pie'), margen, alto - 5);
    doc.text(p('pagina', { pagina: n, total: paginas }), ancho - margen, alto - 5, { align: 'right' });
  }
  descargarBlob(doc.output('blob'), nombreArchivo([t('exportar.archivoPdf', { anio })], 'pdf'));
}

export async function exportarFichaRiesgoPdf(inst: InstitucionRiesgo, anio: string, t: Traductor, idioma: string): Promise<void> {
  const { jsPDF, autoTable } = await cargarPdf();
  const logo = await cargarImagen(LOGO);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ancho = doc.internal.pageSize.getWidth();
  const margen = 15;
  const f = (k: string, v?: Record<string, string | number>) => t(`exportar.ficha.${k}`, v);
  const siglas = siglasVisibles(inst);

  if (logo) doc.addImage(logo, 'PNG', margen, 12, 28, (logo.height * 28) / logo.width);
  doc.setFontSize(13); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY);
  doc.text(f('titulo'), ancho - margen, 18, { align: 'right' });
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 100, 100);
  doc.text(f('subtitulo'), ancho - margen, 24, { align: 'right' });
  doc.setDrawColor(26, 92, 143); doc.setLineWidth(0.5); doc.line(margen, 30, ancho - margen, 30);

  doc.setFontSize(15); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY);
  const titulo = doc.splitTextToSize(inst.nombre + (siglas ? ` (${siglas})` : ''), ancho - margen * 2) as string[];
  doc.text(titulo[0] ?? '', margen, 42);
  doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.setTextColor(90, 110, 125);
  doc.text(f('periodo', { anio }), margen, 48);

  doc.setFillColor(240, 245, 251);
  doc.roundedRect(margen, 54, ancho - margen * 2, 36, 3, 3, 'F');
  doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY);
  doc.text(f('general'), margen + 5, 62);
  const e = estadoVisibleRiesgo(inst);
  const estado = f(e === 'cumple' ? 'estadoCumple' : e === 'parcial' ? 'estadoParcial' : 'estadoProceso');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text(f('estado', { valor: estado }), margen + 5, 70);
  doc.text(f('nivel', { valor: nivelTexto(inst, t) }), margen + 5, 76);
  doc.text(f('sector', { valor: inst.sector || f('noEspecificado') }), margen + 5, 82);
  const col2 = ancho / 2 + 5;
  doc.text(f('buenas', { valor: t(inst.buenasPracticas ? 'exportar.pdf.adoptadas' : 'exportar.pdf.noAdoptadas') }), col2, 70);
  doc.text(f('cgc', { valor: cgcTexto(inst, t) }), col2, 76);
  doc.text(f('actualizacion', { valor: inst.fechaActualizacion || '--' }), col2, 82);

  doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY);
  doc.text(f('pasos'), margen, 102);
  const cumplido = (v: boolean) => f(v ? 'cumplido' : 'noCumplido');
  const pasos: [string, boolean, string][] = [
    [f('paso1'), inst.checks.identificacion, f('paso1Desc')],
    [f('paso2'), inst.checks.analisis, f('paso2Desc')],
    [f('paso3'), inst.checks.presentacion, f('paso3Desc')]
  ];
  autoTable(doc, {
    startY: 106,
    head: [[f('columnas.paso'), f('columnas.verificacion'), f('columnas.descripcion')]],
    body: pasos.map(([paso, ok, desc]) => [paso, cumplido(ok), desc]),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 8.5, cellPadding: 3 },
    columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' }, 1: { cellWidth: 30, halign: 'center', fontStyle: 'bold' }, 2: { cellWidth: 95 } },
    margin: { left: margen, right: margen },
    didParseCell: (d) => {
      if (d.section !== 'body' || d.column.index !== 1) return;
      const ok = pasos[d.row.index]?.[1] ?? false;
      d.cell.styles.textColor = ok ? [22, 101, 52] : [153, 27, 27];
      d.cell.styles.fillColor = ok ? [220, 252, 231] : [254, 226, 226];
    }
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140) + 12;
  doc.setFontSize(8); doc.setFont('helvetica', 'italic'); doc.setTextColor(120, 120, 120);
  doc.text(f('nota'), margen, finalY);
  const ahora = new Date();
  const loc = idioma === 'en' ? 'en' : 'es-GT';
  doc.text(f('generado', { fecha: ahora.toLocaleDateString(loc), hora: ahora.toLocaleTimeString(loc) }), margen, finalY + 6);
  doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 100, 100);
  doc.text(t('exportar.pdf.pie'), margen, 285);
  descargarBlob(doc.output('blob'), nombreArchivo([t('exportar.archivoFicha', { siglas: siglas || `Inst_${inst.id}`, anio })], 'pdf'));
}
