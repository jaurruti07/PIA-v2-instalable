// Exportaciones del catálogo de instituciones (PDF, Excel, CSV) y de la ficha institucional
// (PDF, Excel). Solo para el navegador: se llama desde manejadores de clic.
//
// Las librerías se cargan bajo demanda con import() (no pesan en la carga inicial de la página):
// jspdf + jspdf-autotable para PDF y write-excel-file (variante de un solo hilo: no crea Web
// Workers desde blob:, compatible con la CSP) para Excel. El CSV se arma a mano (exportar/texto.ts).
//
// El conteo de criterios es el de @pia/datos (resumenCriterios/estadoCriterio): un criterio
// ausente cuenta como "no cumple" y se muestran los tres estados (cumple, en proceso, no cumple)
// igual que en la ficha en pantalla.
import {
  CRITERIOS_VEHICULARES, estadoCriterio, resumenCriterios, safeHref,
  type ClaveCriterio, type EstadoVisible, type FilaCatalogo, type InstitucionVehicular
} from '@pia/datos';
import type { Row } from 'write-excel-file/universal-single-thread';
import { descargarBlob } from '@/lib/exportar/descarga';
import { construirCsv, nombreArchivo, porcentaje, type ValorCelda } from '@/lib/exportar/texto';
import {
  celdaEncabezado, celdaExcel, cargarPdf, ErrorExportacion, generarExcel, NAVY
} from '@/lib/exportar/documentos';

export interface TextosExportar {
  /** t de useTranslations('exportar') */
  t: (clave: string, valores?: Record<string, string | number>) => string;
  /** Título traducido de un criterio (sin número). */
  tituloCriterio: (clave: ClaveCriterio) => string;
  /** Descripción traducida de un criterio. */
  descripcionCriterio: (clave: ClaveCriterio) => string;
  /** Idioma actual (para fechas con Intl). */
  idioma: string;
}

export type FormatoCatalogo = 'pdf' | 'excel' | 'csv';
export type FormatoFicha = 'pdf' | 'excel';

export { ErrorExportacion };

type RGB = [number, number, number];
const CIAN: RGB = [0, 194, 224];
const COLOR_ESTADO: Record<EstadoVisible, { texto: RGB; fondo: RGB }> = {
  cumple: { texto: [22, 163, 74], fondo: [220, 252, 231] },
  proceso: { texto: [217, 119, 6], fondo: [254, 243, 199] },
  nocumple: { texto: [220, 38, 38], fondo: [254, 226, 226] }
};

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

function encabezadosCatalogo(t: TextosExportar['t']): string[] {
  return [
    t('columnas.institucion'), t('columnas.siglas'), t('columnas.sector'), t('columnas.cumplidos'),
    t('columnas.pendientes'), t('columnas.vehiculos'), t('columnas.porcentaje')
  ];
}

/** Filas del catálogo como en el sitio heredado: ordenadas por número de vehículos, de mayor a menor. */
function filasCatalogoExportables(filas: readonly FilaCatalogo[]): ValorCelda[][] {
  return [...filas]
    .sort((a, b) => b.total - a.total)
    .map((f) => [f.nombre, f.siglas, f.sector, `${f.cumplidos}/7`, `${f.pendientes}/7`, f.total, porcentaje(f.porcentaje)]);
}

export async function exportarCatalogo(formato: FormatoCatalogo, filas: readonly FilaCatalogo[], textos: TextosExportar): Promise<void> {
  const { t } = textos;
  if (filas.length === 0) throw new ErrorExportacion(t('sinDatos'));
  const encabezados = encabezadosCatalogo(t);
  const datos = filasCatalogoExportables(filas);
  const base = [t('archivos.catalogo')];

  if (formato === 'csv') {
    const csv = construirCsv(datos, encabezados);
    descargarBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), nombreArchivo(base, 'csv'));
    return;
  }

  if (formato === 'excel') {
    const hoja: Row[] = [encabezados.map(celdaEncabezado), ...datos.map((f) => f.map(celdaExcel))];
    const blob = await generarExcel([{ data: hoja, sheet: t('hojas.catalogo'), columns: [{ width: 55 }, { width: 14 }, { width: 26 }, { width: 18 }, { width: 18 }, { width: 12 }, { width: 16 }] }]);
    descargarBlob(blob, nombreArchivo(base, 'xlsx'));
    return;
  }

  const { jsPDF, autoTable } = await cargarPdf();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  autoTable(doc, {
    head: [encabezados],
    body: datos.map((f) => f.map(String)),
    theme: 'striped',
    headStyles: { fillColor: NAVY, textColor: 255 },
    margin: { top: 10 }
  });
  descargarBlob(doc.output('blob'), nombreArchivo(base, 'pdf'));
}

// ---------------------------------------------------------------------------
// Ficha institucional
// ---------------------------------------------------------------------------

function etiquetaEstado(t: TextosExportar['t'], estado: EstadoVisible): string {
  return t(`estados.${estado}`);
}

export async function exportarFicha(formato: FormatoFicha, inst: InstitucionVehicular, textos: TextosExportar): Promise<void> {
  const { t, tituloCriterio, descripcionCriterio } = textos;
  const resumen = resumenCriterios(inst);
  const totalVehiculos = Number(inst.totalVehiculos) || 0;
  const siglas = inst.siglas || '—';
  const sector = inst.sector || t('ficha.sectorPorDefecto');
  const criterios = CRITERIOS_VEHICULARES.map((clave, i) => ({
    numero: String(i + 1),
    titulo: tituloCriterio(clave),
    descripcion: descripcionCriterio(clave),
    estado: estadoCriterio(inst.criterios[clave])
  }));
  const documentos = inst.documentosPublicos.map((d, i) => ({
    numero: String(i + 1),
    tipo: d.tipo || t('ficha.documentoTipoPorDefecto'),
    titulo: d.titulo || t('ficha.documentoTituloPorDefecto'),
    url: safeHref(d.url)
  }));
  const base = [t('archivos.ficha'), inst.siglas || 'inst'];

  if (formato === 'excel') {
    const fila = (...celdas: ValorCelda[]) => celdas.map(celdaExcel);
    const hoja: Row[] = [
      [t('columnas.institucion'), t('columnas.siglas'), t('columnas.sector'), t('ficha.vehiculosRegistrados'), t('columnas.porcentaje')].map(celdaEncabezado),
      fila(inst.nombre, siglas, sector, totalVehiculos, porcentaje(resumen.porcentaje)),
      [],
      ['#', t('ficha.criterio'), t('ficha.descripcion'), t('ficha.estado')].map(celdaEncabezado),
      ...criterios.map((c) => fila(c.numero, c.titulo, c.descripcion, etiquetaEstado(t, c.estado))),
      [],
      ['#', t('ficha.tipoDocumento'), t('ficha.tituloDocumento'), t('ficha.enlace')].map(celdaEncabezado),
      ...(documentos.length > 0
        ? documentos.map((d) => fila(d.numero, d.tipo, d.titulo, d.url))
        : [fila('', t('ficha.sinDocumentos'))])
    ];
    const blob = await generarExcel([{ data: hoja, sheet: t('hojas.ficha'), columns: [{ width: 8 }, { width: 50 }, { width: 60 }, { width: 22 }, { width: 16 }] }]);
    descargarBlob(blob, nombreArchivo(base, 'xlsx'));
    return;
  }

  const { jsPDF, autoTable } = await cargarPdf();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const fecha = new Intl.DateTimeFormat(textos.idioma, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());

  // Banda de encabezado.
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, ancho, 30, 'F');
  doc.setFillColor(...CIAN);
  doc.rect(0, 28, ancho, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(t('ficha.titulo'), 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(180, 210, 230);
  doc.text(t('ficha.subtitulo'), 14, 20);
  doc.setFontSize(8);
  doc.text(t('ficha.fechaEmision', { fecha }), ancho - 14, 20, { align: 'right' });

  // Recuadro de datos de la institución.
  let y = 38;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(220, 226, 235);
  doc.roundedRect(14, y, ancho - 28, 38, 3, 3, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(inst.nombre.length > 62 ? `${inst.nombre.substring(0, 60)}...` : inst.nombre, 18, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 80, 95);
  doc.text(t('ficha.siglas', { siglas }), 18, y + 16);
  doc.text(t('ficha.tipo', { tipo: sector.length > 34 ? `${sector.substring(0, 32)}...` : sector }), 75, y + 16);
  doc.text(t('ficha.vehiculos', { total: totalVehiculos }), 145, y + 16);
  doc.text(t('ficha.cumplidos', { cumplidos: resumen.cumplidos }), 18, y + 24);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  const etiquetaGlobal = t('ficha.cumplimientoGlobal');
  doc.text(etiquetaGlobal, 75, y + 24);
  doc.setTextColor(...COLOR_ESTADO[resumen.nivel].texto);
  doc.text(`${porcentaje(resumen.porcentaje)} (${t(`ficha.nivel.${resumen.nivel}`)})`, 75 + doc.getTextWidth(etiquetaGlobal) + 1, y + 24);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(t('ficha.evaluacion'), 18, y + 32);
  y += 44;

  // 1. Criterios.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...NAVY);
  doc.text(t('ficha.seccionCriterios'), 14, y);
  autoTable(doc, {
    head: [['#', t('ficha.criterio'), t('ficha.descripcion'), t('ficha.estado')]],
    body: criterios.map((c) => [c.numero, c.titulo, c.descripcion, etiquetaEstado(t, c.estado).toUpperCase()]),
    startY: y + 4,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5, halign: 'left' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 55, fontStyle: 'bold', fontSize: 8 },
      2: { fontStyle: 'normal', fontSize: 7.8, textColor: [70, 80, 95] },
      3: { cellWidth: 26, halign: 'center', fontStyle: 'bold', fontSize: 8 }
    },
    didParseCell(data) {
      if (data.section !== 'body' || data.column.index !== 3) return;
      const estado = criterios[data.row.index]?.estado;
      if (!estado) return;
      data.cell.styles.fillColor = COLOR_ESTADO[estado].fondo;
      data.cell.styles.textColor = COLOR_ESTADO[estado].texto;
    }
  });
  y = finalY(doc, y) + 9;
  if (y > alto - 45) { doc.addPage(); y = 20; }

  // 2. Documentación pública.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...NAVY);
  doc.text(t('ficha.seccionDocumentos'), 14, y);
  if (documentos.length > 0) {
    autoTable(doc, {
      head: [['#', t('ficha.tipoDocumento'), t('ficha.tituloDocumento'), t('ficha.disponibilidad')]],
      body: documentos.map((d) => [d.numero, d.tipo, d.titulo, d.url ? t('ficha.disponible') : t('ficha.sinEnlace')]),
      startY: y + 4,
      margin: { left: 14, right: 14 },
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 40, fontStyle: 'bold', fontSize: 8 },
        2: { fontSize: 8 },
        3: { cellWidth: 30, halign: 'center', fontSize: 8, textColor: [16, 185, 129] }
      },
      // La disponibilidad enlaza al documento publicado (solo URLs http/https validadas).
      didDrawCell(data) {
        if (data.section !== 'body' || data.column.index !== 3) return;
        const url = documentos[data.row.index]?.url;
        if (url && /^https?:\/\//i.test(url)) doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, { url });
      }
    });
    y = finalY(doc, y) + 9;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(100, 116, 139);
    doc.text(t('ficha.sinDocumentosPdf'), 14, y + 6);
    y += 12;
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(doc.splitTextToSize(t('ficha.notaVehiculos', { total: totalVehiculos }), ancho - 28) as string[], 14, y + 2);

  // Pie de cada página.
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, alto - 12, ancho - 14, alto - 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(t('pie.plataforma'), 14, alto - 7);
    doc.text(t('pie.pagina', { pagina: i, total: paginas }), ancho - 14, alto - 7, { align: 'right' });
  }

  descargarBlob(doc.output('blob'), nombreArchivo(base, 'pdf'));
}

// ---------------------------------------------------------------------------
// Utilidades de PDF (la carga diferida de jspdf y write-excel-file está en @/lib/exportar/documentos)
// ---------------------------------------------------------------------------

type DocConTabla = { lastAutoTable?: { finalY?: number } | false };

/** Posición vertical al terminar la última tabla (jspdf-autotable la guarda en el documento). */
function finalY(doc: object, porDefecto: number): number {
  const ultima = (doc as DocConTabla).lastAutoTable;
  return (ultima && ultima.finalY) || porDefecto;
}
