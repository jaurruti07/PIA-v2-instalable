// Exportaciones del directorio: listado filtrado en PDF (oficio horizontal) y Excel, y la ficha de
// una institución en PDF (carta vertical). Mismas columnas y secciones que directorio/index.html.
// Todo texto que va al PDF pasa por textoPdf (Latin-1); las celdas de Excel por protegerCelda.
import { enlacesAcceso, nombreConSiglas, textoPdf, type InstitucionDirectorio } from '@pia/datos';
import {
  cargarImagen, cargarPdf, celdaEncabezado, celdaExcel, descargarBlob, fechaHoraGeneracion, generarExcel, LOGO, NAVY, nombreArchivo
} from '@/lib/exportar/documentos';

export type TraducirDirectorio = (clave: string, valores?: Record<string, string | number>) => string;

type RGB = [number, number, number];
const NAVY_FICHA: RGB = [15, 30, 46];
const CIAN: RGB = [0, 194, 224];

const COLUMNAS = ['institucion', 'siglas', 'tipo', 'correo', 'telefono', 'horario', 'solicitud', 'oficio', 'direccion'] as const;

function filaListado(i: InstitucionDirectorio, t: TraducirDirectorio): string[] {
  return [
    i.nombre, i.siglas, i.sector, i.correo || '-', i.telefono || '-', i.horario || '-',
    i.solicitudEnLinea ? t('exportar.si') : t('exportar.no'),
    i.informacionOficio ? t('exportar.si') : t('exportar.no'),
    i.direccion || '-'
  ];
}

export async function exportarListadoPdf(lista: readonly InstitucionDirectorio[], t: TraducirDirectorio, idioma: string): Promise<void> {
  const { jsPDF, autoTable } = await cargarPdf();
  const logo = await cargarImagen(LOGO);
  const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'legal' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 10;
  const generado = fechaHoraGeneracion(idioma);

  const encabezado = (pagina: number, total: number) => {
    if (logo) doc.addImage(logo, 'PNG', margen, 5, 24, (logo.height * 24) / logo.width);
    doc.setFontSize(13); doc.setFont('helvetica', 'bold'); doc.setTextColor(0, 0, 0);
    doc.text(textoPdf(t('exportar.tituloPdf')), ancho / 2, 12, { align: 'center' });
    doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.text(textoPdf(t('exportar.generado', { fecha: generado })), ancho - margen, 8, { align: 'right' });
    doc.setDrawColor(150); doc.line(margen, 22, ancho - margen, 22);
    if (total > 0) doc.text(textoPdf(t('exportar.pagina', { pagina, total })), ancho - margen, alto - 6, { align: 'right' });
  };

  autoTable(doc, {
    startY: 26,
    head: [COLUMNAS.map((c) => textoPdf(t(`exportar.columnas.${c}`)))],
    body: lista.map((i) => filaListado(i, t).map(textoPdf)),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold', halign: 'center' },
    styles: { fontSize: 7, cellPadding: 1.5, valign: 'middle', overflow: 'linebreak', lineColor: [180, 180, 180] },
    columnStyles: {
      0: { cellWidth: 52 }, 1: { cellWidth: 16 }, 2: { cellWidth: 26 }, 3: { cellWidth: 38 }, 4: { cellWidth: 20 },
      5: { cellWidth: 24 }, 6: { cellWidth: 16, halign: 'center' }, 7: { cellWidth: 18, halign: 'center' }, 8: { cellWidth: 48 }
    },
    margin: { top: 26, bottom: 20, left: margen, right: margen }
  });
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) { doc.setPage(p); encabezado(p, total); }
  descargarBlob(doc.output('blob'), nombreArchivo([t('exportar.archivo')], 'pdf'));
}

export async function exportarListadoExcel(lista: readonly InstitucionDirectorio[], t: TraducirDirectorio): Promise<void> {
  const columnas = [...COLUMNAS, 'actualizacion'] as const;
  const filas = lista.map((i) => [...filaListado(i, t).map((v) => (v === '-' ? '' : v)), i.ultimaActualizacion]);
  const blob = await generarExcel([{
    sheet: t('exportar.hoja').slice(0, 31),
    data: [columnas.map((c) => celdaEncabezado(t(`exportar.columnas.${c}`))), ...filas.map((f) => f.map(celdaExcel))],
    columns: [{ width: 52 }, { width: 12 }, { width: 28 }, { width: 36 }, { width: 24 }, { width: 28 }, { width: 18 }, { width: 20 }, { width: 50 }, { width: 18 }]
  }]);
  descargarBlob(blob, nombreArchivo([t('exportar.archivo')], 'xlsx'));
}

/** Valor del bloque UAIP: los enlaces publicados, "Sí (en portal)" o "No disponible". */
function valorAcceso(enlaces: readonly string[], declarado: boolean, t: TraducirDirectorio): string {
  if (enlaces.length === 1) return enlaces[0] ?? '';
  if (enlaces.length > 1) return enlaces.map((l, n) => `${n + 1}. ${l}`).join('\n');
  return declarado ? t('fichaPdf.siPortal') : t('comun.noDisponible');
}

export async function exportarFichaPdf(i: InstitucionDirectorio, t: TraducirDirectorio, idioma: string): Promise<void> {
  const { jsPDF } = await cargarPdf();
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'letter' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 15;
  const util = ancho - margen * 2;
  const nd = t('comun.noDisponible');
  const lineas = (texto: string, max: number): string[] => doc.splitTextToSize(textoPdf(texto), max) as string[];

  // Encabezado.
  doc.setFillColor(...NAVY_FICHA); doc.rect(margen, 12, util, 24, 'F');
  doc.setTextColor(...CIAN); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(textoPdf(t('fichaPdf.gobierno')), margen + 6, 20);
  doc.setTextColor(255, 255, 255); doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  doc.text(textoPdf(t('fichaPdf.subtitulo')), margen + 6, 27);
  let y = 42;

  // Nombre de la institución.
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5);
  const titulo = lineas(nombreConSiglas(i), util - 12);
  const altoTitulo = Math.max(14, titulo.length * 5 + 6);
  doc.setFillColor(245, 247, 250); doc.setDrawColor(200, 210, 220);
  doc.roundedRect(margen, y, util, altoTitulo, 2, 2, 'FD');
  doc.setTextColor(...NAVY_FICHA); doc.text(titulo, margen + 6, y + 8);
  y += altoTitulo + 5;

  // Resumen en dos columnas.
  doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
  const izq = [
    lineas(t('fichaPdf.tipo', { valor: i.sector }), 80),
    lineas(t('fichaPdf.actualizacion', { valor: i.ultimaActualizacion || t('comun.noEspecificada') }), 80)
  ];
  const der = [
    lineas(t('fichaPdf.telefono', { valor: i.telefono || nd }), util - 95),
    lineas(t('fichaPdf.correo', { valor: i.correo || nd }), util - 95)
  ];
  const horario = lineas(t('fichaPdf.horario', { valor: i.horario || t('fichaPdf.noEspecificado') }), util - 12);
  const altoCol = (c: string[][]) => c.reduce((s, l) => s + l.length * 4.2 + 2, 0);
  const altoGrid = Math.max(altoCol(izq), altoCol(der));
  const altoResumen = 12 + altoGrid + horario.length * 4.2 + 4;
  doc.setFillColor(250, 252, 255); doc.setDrawColor(220, 228, 236);
  doc.roundedRect(margen, y, util, altoResumen, 2, 2, 'FD');
  doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY_FICHA);
  doc.text(textoPdf(t('fichaPdf.resumen')), margen + 6, y + 6.5);
  doc.setFontSize(8.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(60, 70, 80);
  let yi = y + 12;
  for (const l of izq) { doc.text(l, margen + 6, yi); yi += l.length * 4.2 + 2; }
  let yd = y + 12;
  for (const l of der) { doc.text(l, margen + 95, yd); yd += l.length * 4.2 + 2; }
  doc.text(horario, margen + 6, y + 12 + altoGrid + 2);
  y += altoResumen + 6;

  const seccion = (titulo: string) => {
    if (y + 15 > alto - 20) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...NAVY_FICHA);
    doc.text(textoPdf(titulo), margen, y);
    doc.setLineWidth(0.4); doc.setDrawColor(...CIAN); doc.line(margen, y + 2, margen + util, y + 2);
    y += 7;
  };
  const cajas = (items: { etiqueta: string; valor: string }[]) => {
    for (const it of items) {
      doc.setFontSize(8.5);
      const val = lineas(it.valor, util - 65);
      const h = Math.max(9, val.length * 4.2 + 5);
      if (y + h > alto - 20) { doc.addPage(); y = 20; }
      doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margen, y, util, h, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY_FICHA);
      doc.text(textoPdf(`${it.etiqueta}:`), margen + 4, y + 5.5);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(50, 60, 70);
      doc.text(val, margen + 60, y + 5.5);
      y += h + 2.5;
    }
  };

  seccion(t('fichaPdf.contacto'));
  cajas([
    { etiqueta: t('fichaPdf.telefonoDirecto'), valor: i.telefono || nd },
    { etiqueta: t('fichaPdf.correoOficial'), valor: i.correo || nd },
    { etiqueta: t('fichaPdf.sitioWeb'), valor: i.sitioWeb || nd },
    { etiqueta: t('fichaPdf.horarioPresencial'), valor: i.horario || t('fichaPdf.noEspecificado') },
    { etiqueta: t('fichaPdf.direccion'), valor: i.direccion || nd }
  ]);
  y += 3;
  seccion(t('fichaPdf.uaip'));
  cajas([
    { etiqueta: t('fichaPdf.solicitud'), valor: valorAcceso(enlacesAcceso(i.enlacesSolicitud, i.solicitudEnLinea, i.sitioWeb), i.solicitudEnLinea, t) },
    { etiqueta: t('fichaPdf.oficio'), valor: valorAcceso(enlacesAcceso(i.enlacesOficio, i.informacionOficio, i.sitioWeb), i.informacionOficio, t) },
    { etiqueta: t('fichaPdf.ultimaActualizacion'), valor: i.ultimaActualizacion || t('fichaPdf.registroActualizado') }
  ]);

  // Pie en todas las páginas.
  const total = doc.getNumberOfPages();
  const impresion = fechaHoraGeneracion(idioma);
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5); doc.setFont('helvetica', 'italic'); doc.setTextColor(120, 130, 140); doc.setDrawColor(200, 210, 220);
    doc.line(margen, alto - 15, margen + util, alto - 15);
    doc.text(textoPdf(t('fichaPdf.pie')), margen, alto - 10);
    const pag = total > 1 ? t('fichaPdf.paginaDe', { pagina: p, total }) : '';
    doc.text(textoPdf(pag + t('fichaPdf.impresion', { fecha: impresion })), margen + util, alto - 10, { align: 'right' });
  }
  descargarBlob(doc.output('blob'), nombreArchivo([t('fichaPdf.archivo'), i.siglas || i.nombre], 'pdf'));
}
