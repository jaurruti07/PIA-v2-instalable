// Exportaciones de Canales por la Integridad, como en el sitio heredado: el listado COMPLETO (no el
// filtrado) en PDF (oficio horizontal) y Excel, con la columna de protocolo solo si el panel la
// muestra; y la ficha de una institución en PDF (carta vertical).
import { textoPdf, type CanalInstitucion, type CanalesSettings } from '@pia/datos';
import {
  cargarImagen, cargarPdf, celdaEncabezado, celdaExcel, descargarBlob, fechaHoraGeneracion, generarExcel, LOGO, NAVY, nombreArchivo
} from '@/lib/exportar/documentos';

export type TraducirCanales = (clave: string, valores?: Record<string, string | number>) => string;

type RGB = [number, number, number];
const NAVY_FICHA: RGB = [15, 30, 46];
const CIAN: RGB = [0, 194, 224];

type Columna = 'institucion' | 'tipo' | 'canales' | 'protocolo' | 'telefono' | 'correo' | 'formulario' | 'otro' | 'tipocom' | 'direccion' | 'horario';

function columnas(ajustes: CanalesSettings): Columna[] {
  return ['institucion', 'tipo', 'canales', ...(ajustes.showProtocolos ? ['protocolo' as const] : []), 'telefono', 'correo', 'formulario', 'otro', 'tipocom', 'direccion', 'horario'];
}

function valor(i: CanalInstitucion, c: Columna, t: TraducirCanales): string | number {
  switch (c) {
    case 'canales': return i.canales;
    case 'protocolo': return i.protocolo ? t('comun.si') : t('comun.no');
    case 'institucion': return i.institucion;
    default: return i[c];
  }
}

const ANCHO_PDF: Record<Columna, number> = {
  institucion: 40, tipo: 22, canales: 10, protocolo: 14, telefono: 18, correo: 38, formulario: 28, otro: 18, tipocom: 22, direccion: 48, horario: 24
};
const ANCHO_EXCEL: Record<Columna, number> = {
  institucion: 45, tipo: 22, canales: 10, protocolo: 15, telefono: 20, correo: 38, formulario: 40, otro: 20, tipocom: 22, direccion: 45, horario: 25
};

export async function exportarListadoPdf(lista: readonly CanalInstitucion[], ajustes: CanalesSettings, t: TraducirCanales, idioma: string): Promise<void> {
  const { jsPDF, autoTable } = await cargarPdf();
  const logo = await cargarImagen(LOGO);
  const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'legal' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 10;
  const cols = columnas(ajustes);
  const generado = fechaHoraGeneracion(idioma);

  autoTable(doc, {
    startY: 26,
    head: [cols.map((c) => textoPdf(t(c === 'protocolo' ? 'exportar.columnas.protocoloCorto' : `exportar.columnas.${c}`)))],
    body: lista.map((i) => cols.map((c) => {
      const v = valor(i, c, t);
      if (typeof v === 'number') return String(v);
      const s = textoPdf(v);
      if (c === 'formulario' && s.length > 35) return `${s.slice(0, 32)}...`;
      return s || (c === 'tipo' ? '' : '-');
    })),
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold', halign: 'center' },
    styles: { fontSize: 7, cellPadding: 1.5, valign: 'middle', overflow: 'linebreak', lineColor: [180, 180, 180] },
    columnStyles: Object.fromEntries(cols.map((c, n) => [n, { cellWidth: ANCHO_PDF[c], ...(c === 'canales' || c === 'protocolo' ? { halign: 'center' as const } : {}) }])),
    margin: { top: 26, bottom: 20, left: margen, right: margen }
  });
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    if (logo) doc.addImage(logo, 'PNG', margen, 5, 24, (logo.height * 24) / logo.width);
    doc.setFontSize(13); doc.setFont('helvetica', 'bold'); doc.setTextColor(0, 0, 0);
    doc.text(textoPdf(t('exportar.tituloPdf')), ancho / 2, 12, { align: 'center' });
    doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.text(textoPdf(t('exportar.generado', { fecha: generado })), ancho - margen, 8, { align: 'right' });
    doc.setDrawColor(150); doc.line(margen, 22, ancho - margen, 22);
    doc.text(textoPdf(t('exportar.pagina', { pagina: p, total })), ancho - margen, alto - 6, { align: 'right' });
  }
  descargarBlob(doc.output('blob'), nombreArchivo([t('exportar.archivo')], 'pdf'));
}

export async function exportarListadoExcel(lista: readonly CanalInstitucion[], ajustes: CanalesSettings, t: TraducirCanales): Promise<void> {
  const cols = columnas(ajustes);
  const blob = await generarExcel([{
    sheet: t('exportar.hoja').slice(0, 31),
    data: [
      cols.map((c) => celdaEncabezado(t(`exportar.columnas.${c}`))),
      ...lista.map((i) => cols.map((c) => celdaExcel(valor(i, c, t))))
    ],
    columns: cols.map((c) => ({ width: ANCHO_EXCEL[c] }))
  }]);
  descargarBlob(blob, nombreArchivo([t('exportar.archivo')], 'xlsx'));
}

export async function exportarFichaPdf(i: CanalInstitucion, ajustes: CanalesSettings, t: TraducirCanales, idioma: string): Promise<void> {
  const { jsPDF } = await cargarPdf();
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'letter' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 15;
  const util = ancho - margen * 2;
  const nd = t('comun.noDisponible');
  const lineas = (texto: string, max: number): string[] => doc.splitTextToSize(textoPdf(texto), max) as string[];

  doc.setFillColor(...NAVY_FICHA); doc.rect(margen, 12, util, 24, 'F');
  doc.setTextColor(...CIAN); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(textoPdf(t('fichaPdf.gobierno')), margen + 6, 20);
  doc.setTextColor(255, 255, 255); doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  doc.text(textoPdf(t('fichaPdf.subtitulo')), margen + 6, 27);
  let y = 42;

  doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5);
  const titulo = lineas(i.institucion, util - 12);
  const altoTitulo = Math.max(14, titulo.length * 5 + 6);
  doc.setFillColor(245, 247, 250); doc.setDrawColor(200, 210, 220);
  doc.roundedRect(margen, y, util, altoTitulo, 2, 2, 'FD');
  doc.setTextColor(...NAVY_FICHA); doc.text(titulo, margen + 6, y + 6.5);
  y += altoTitulo + 5;

  // Resumen (con protocolo solo si el panel lo muestra).
  doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
  const tipo = lineas(t('fichaPdf.tipo', { valor: i.tipo || t('comun.noEspecificada') }), 82);
  const canales = lineas(t('fichaPdf.canales', { valor: i.canales || 1 }), 82);
  const prot = ajustes.showProtocolos ? lineas(t('fichaPdf.protocolo', { valor: i.protocolo ? t('fichaPdf.protocoloSi') : t('fichaPdf.protocoloNo') }), 82) : [];
  const horario = lineas(t('fichaPdf.horario', { valor: i.horario || t('fichaPdf.noEspecificado') }), util - 12);
  const altoGrid = Math.max(tipo.length * 4.2 + canales.length * 4.2 + 2, prot.length * 4.2);
  const altoResumen = 11 + altoGrid + horario.length * 4.2 + 6;
  doc.setFillColor(255, 255, 255); doc.setDrawColor(...CIAN);
  doc.roundedRect(margen, y, util, altoResumen, 2, 2, 'D');
  doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY_FICHA);
  doc.text(textoPdf(t(ajustes.showProtocolos ? 'fichaPdf.resumenProtocolo' : 'fichaPdf.resumen')), margen + 6, y + 6.5);
  doc.setFontSize(8.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(60, 70, 80);
  doc.text(tipo, margen + 6, y + 12);
  doc.text(canales, margen + 6, y + 12 + tipo.length * 4.2 + 2);
  if (prot.length) doc.text(prot, margen + 95, y + 12);
  doc.text(horario, margen + 6, y + 12 + altoGrid + 2);
  y += altoResumen + 6;

  const seccion = (texto: string) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...NAVY_FICHA);
    doc.text(textoPdf(texto), margen, y);
    doc.setLineWidth(0.4); doc.setDrawColor(...CIAN); doc.line(margen, y + 2, margen + util, y + 2);
    y += 7;
  };

  seccion(t('fichaPdf.canalesTitulo'));
  const items = [
    { etiqueta: t('fichaPdf.telefono'), valor: i.telefono || nd },
    { etiqueta: t('fichaPdf.correo'), valor: i.correo || nd },
    { etiqueta: t('fichaPdf.formulario'), valor: i.formulario || nd },
    { etiqueta: t('fichaPdf.presencial'), valor: i.tipocom || t('fichaPdf.presencialPorDefecto') },
    { etiqueta: t('fichaPdf.otros'), valor: i.otro || t('fichaPdf.noEspecificado') }
  ];
  for (const it of items) {
    doc.setFontSize(8.5);
    const val = lineas(it.valor, util - 60);
    const h = Math.max(9, val.length * 4.2 + 5);
    if (y + h > alto - 25) { doc.addPage(); y = 20; }
    doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margen, y, util, h, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY_FICHA);
    doc.text(textoPdf(`${it.etiqueta}:`), margen + 4, y + 5.5);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(50, 60, 70);
    doc.text(val, margen + 55, y + 5.5);
    y += h + 2.5;
  }
  y += 3;
  if (y + 25 > alto - 25) { doc.addPage(); y = 20; }
  seccion(t('fichaPdf.ubicacion'));
  doc.setFontSize(8.5);
  const dir = lineas(i.direccion || t('comun.noEspecificada'), util - 10);
  const altoDir = Math.max(10, dir.length * 4.2 + 5);
  doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margen, y, util, altoDir, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'normal'); doc.setTextColor(50, 60, 70);
  doc.text(dir, margen + 5, y + 5.5);

  const fecha = new Date().toLocaleDateString(idioma === 'en' ? 'en' : 'es-GT', { year: 'numeric', month: 'long', day: 'numeric' });
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setDrawColor(200, 210, 220); doc.line(margen, alto - 18, margen + util, alto - 18);
    doc.setFontSize(7.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(120, 130, 140);
    doc.text(textoPdf(t('fichaPdf.pie', { fecha })), margen, alto - 12);
    doc.text(textoPdf(t('fichaPdf.pagina', { pagina: p, total })), ancho - margen, alto - 12, { align: 'right' });
  }
  descargarBlob(doc.output('blob'), nombreArchivo([t('fichaPdf.archivo'), i.institucion.slice(0, 35)], 'pdf'));
}
