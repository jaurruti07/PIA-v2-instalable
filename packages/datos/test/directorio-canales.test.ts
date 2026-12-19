import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  canalNoDisponible, coerceCanales, coerceCanalesSettings, coerceDirectorio, conteosCanales, conteosDirectorio,
  correosValidos, enlaceCorto, enlacesAcceso, enlacesMapa, filtrarCanales, filtrarDirectorio, filtrarTablaProtocolo,
  filtrosActivosDirectorio, FILTROS_CANALES_VACIOS, FILTROS_DIRECTORIO_VACIOS, hrefCorreo, hrefTelefono, hrefWeb,
  nombreConSiglas, nombresCanales, nombresDirectorio, normalizarSectorDirectorio, paginasVisibles, resumenProtocolo,
  sectoresDirectorio, telefonoMarcable, textoPdf, tiposCanales
} from '../src/index';

const semilla = (archivo: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../../scripts/firebase/datos-iniciales/${archivo}`, import.meta.url), 'utf8'));

describe('contacto', () => {
  it('correos: separa listas y descarta lo que no es un correo', () => {
    expect(correosValidos('a@x.gob.gt, b@y.com')).toEqual(['a@x.gob.gt', 'b@y.com']);
    expect(correosValidos('javascript:alert(1)')).toEqual([]);
    expect(correosValidos('"><img src=x>@x.com')).toEqual([]);
    expect(hrefCorreo('uip@vice.gob.gt')).toBe('mailto:uip@vice.gob.gt');
    expect(hrefCorreo('No disponible')).toBe('');
    expect(hrefCorreo(null)).toBe('');
  });

  it('teléfono: primer número marcable, sin extensiones ni texto', () => {
    expect(telefonoMarcable('2321-2121 ext. 1004')).toBe('23212121');
    expect(telefonoMarcable('PBX: 2374-3000 Extensiones: 12140 y 12141')).toBe('23743000');
    expect(telefonoMarcable('1557 ext. 7354')).toBe('1557');
    expect(telefonoMarcable('+502 2222-3333')).toBe('+50222223333');
    expect(telefonoMarcable('N/A')).toBe('');
    expect(hrefTelefono('24196464 Ext.1105')).toBe('tel:24196464');
    expect(hrefTelefono('')).toBe('');
  });

  it('web: agrega https:// y rechaza otros esquemas', () => {
    expect(hrefWeb('www.mingob.gob.gt')).toBe('https://www.mingob.gob.gt/');
    expect(hrefWeb('https://a.gob.gt/x')).toBe('https://a.gob.gt/x');
    expect(hrefWeb('javascript:alert(1)')).toBe('');
    expect(hrefWeb('data:text/html,hola')).toBe('');
    expect(hrefWeb('//otro.sitio')).toBe('');
    expect(hrefWeb('/ruta')).toBe('');
    expect(hrefWeb('')).toBe('');
  });

  it('mapas: dirección codificada en servicios fijos', () => {
    expect(enlacesMapa('')).toBeNull();
    const m = enlacesMapa('6a Ave. 4-19 & "zona" 1');
    expect(m?.google).toBe('https://maps.google.com/maps?q=6a%20Ave.%204-19%20%26%20%22zona%22%201');
    expect(m?.waze.startsWith('https://waze.com/ul?q=')).toBe(true);
  });

  it('paginación con elipsis', () => {
    expect(paginasVisibles(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(paginasVisibles(1, 10)).toEqual([1, 2, '…', 10]);
    expect(paginasVisibles(5, 10)).toEqual([1, '…', 4, 5, 6, '…', 10]);
    expect(paginasVisibles(10, 10)).toEqual([1, '…', 9, 10]);
  });

  it('texto para PDF en Latin-1', () => {
    expect(textoPdf('7a Avenida 12‑90 “Monja Blanca” …')).toBe('7a Avenida 12-90 "Monja Blanca" ...');
    expect(textoPdf('Q’eqchi’ ✓')).toBe("Q'eqchi' ?");
    expect(textoPdf(undefined)).toBe('');
  });

  it('enlace corto', () => {
    expect(enlaceCorto('https://a.gt')).toBe('https://a.gt');
    expect(enlaceCorto('https://www.institucion.gob.gt/informacion-publica-de-oficio/articulo-10')).toBe('www.institucion.gob.gt/informacion-publica-d...');
  });
});

describe('directorio', () => {
  const lista = coerceDirectorio(semilla('directorio.json'));

  it('carga las 67 instituciones de la semilla, ordenadas por nombre', () => {
    expect(lista).toHaveLength(67);
    const nombres = lista.map((i) => i.nombre);
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, 'es')));
  });

  it('coerción: descarta registros sin nombre, claves peligrosas y tipos inesperados', () => {
    const out = coerceDirectorio([
      null, 5, { siglas: 'X' },
      JSON.parse('{"nombre_institucion":"Ministerio A","sector":"Ministerio","__proto__":{"x":1},"solicitud_en_linea":"true","enlaces_solicitud":["https://a.gt",{"url":"https://b.gt"},7]}')
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]?.solicitudEnLinea).toBe(false);
    expect(out[0]?.sector).toBe('Ministerios');
    expect(out[0]?.enlacesSolicitud).toEqual(['https://a.gt', 'https://b.gt']);
    expect(coerceDirectorio({ no: 'es arreglo' })).toEqual([]);
  });

  it('homologa el tipo de dependencia', () => {
    expect(normalizarSectorDirectorio('Secretaria General')).toBe('Secretarías');
    expect(normalizarSectorDirectorio('GOBERNACIÓN Departamental')).toBe('Gobernaciones Departamentales');
    expect(normalizarSectorDirectorio('')).toBe('Otras dependencias');
    expect(sectoresDirectorio(lista)).toEqual(['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias']);
  });

  it('filtra por tipo, nombre, disponibilidad y texto sin tildes', () => {
    expect(filtrarDirectorio(lista, FILTROS_DIRECTORIO_VACIOS)).toHaveLength(67);
    const sec = filtrarDirectorio(lista, { ...FILTROS_DIRECTORIO_VACIOS, sector: 'Secretarías' });
    expect(sec).toHaveLength(14);
    expect(sec.every((i) => i.sector === 'Secretarías')).toBe(true);
    const vice = filtrarDirectorio(lista, { ...FILTROS_DIRECTORIO_VACIOS, busqueda: 'VICEPRESIDÉNCIA' });
    expect(vice.map((i) => i.siglas)).toContain('VICE');
    const sol = filtrarDirectorio(lista, { ...FILTROS_DIRECTORIO_VACIOS, solicitud: true, oficio: true });
    expect(sol.every((i) => i.solicitudEnLinea && i.informacionOficio)).toBe(true);
    expect(filtrosActivosDirectorio({ ...FILTROS_DIRECTORIO_VACIOS, sector: 'x', solicitud: true, busqueda: '  ' })).toBe(2);
  });

  it('nombres por tipo y conteos', () => {
    expect(nombresDirectorio(lista, 'Ministerios')).toHaveLength(14);
    const c = conteosDirectorio(lista);
    expect(c.totalInstituciones).toBe(67);
    expect(c.totalSolicitud).toBeLessThanOrEqual(67);
  });

  it('enlaces de acceso: publicados válidos o el sitio web si el servicio está declarado', () => {
    expect(enlacesAcceso(['https://a.gt', 'javascript:x', 'b.gt'], true, '')).toEqual(['https://a.gt/', 'https://b.gt/']);
    expect(enlacesAcceso([], true, 'www.web.gt')).toEqual(['https://www.web.gt/']);
    expect(enlacesAcceso([], false, 'www.web.gt')).toEqual([]);
    expect(enlacesAcceso(Array.from({ length: 8 }, (_, i) => `https://x${i}.gt`), false, '')).toHaveLength(5);
    expect(nombreConSiglas({ nombre: 'Ministerio', siglas: 'M' })).toBe('Ministerio (M)');
  });
});

describe('canales', () => {
  const lista = coerceCanales(semilla('canales.json'));

  it('carga los 66 registros y recalcula los canales', () => {
    expect(lista).toHaveLength(66);
    const maga = lista.find((i) => i.institucion.includes('MAGA'));
    // Teléfono, correo, formulario y presencial (dirección).
    expect(maga?.canales).toBe(4);
    expect(lista.every((i) => i.canales >= 1)).toBe(true);
  });

  it('coerción: nombres alternativos, valores por defecto y protocolo', () => {
    const [a, b] = coerceCanales([
      { nombre_institucion: 'Secretaría X', sector: 'Secretarías', direccion: 'Zona 1', horario_atencion: '8-16', enlaces_solicitud: ['https://f.gt'] },
      { institucion: 'Y', 'Protocolo de actuación': false, telefono: 123 },
      { institucion: '' }
    ]);
    expect(a?.institucion).toBe('Secretaría X');
    expect(a?.tipo).toBe('Secretarías');
    expect(a?.formulario).toBe('https://f.gt');
    expect(a?.tipocom).toContain('Atención presencial');
    expect(a?.horario).toBe('8-16');
    expect(a?.protocolo).toBe(true);
    expect(b?.protocolo).toBe(false);
    expect(b?.telefono).toBe('123');
    expect(coerceCanales('x')).toEqual([]);
  });

  it('valores no disponibles', () => {
    expect(canalNoDisponible('N/A')).toBe(true);
    expect(canalNoDisponible(' no aplica ')).toBe(true);
    expect(canalNoDisponible('—')).toBe(true);
    expect(canalNoDisponible('')).toBe(true);
    expect(canalNoDisponible('Buzón físico')).toBe(false);
  });

  it('settings: falso por defecto', () => {
    expect(coerceCanalesSettings(null)).toEqual({ showProtocolos: false, showDashboardCnc: false });
    expect(coerceCanalesSettings({ showProtocolos: 'true', showDashboardCnc: true })).toEqual({ showProtocolos: false, showDashboardCnc: true });
  });

  it('tipos en el orden del catálogo y filtros', () => {
    expect(tiposCanales(lista).slice(0, 4)).toEqual(['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias']);
    expect(tiposCanales(coerceCanales([{ institucion: 'A', tipo: 'Presidencia' }, { institucion: 'B', tipo: 'Gobernaciones' }]))).toEqual(['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias']);
    const gob = filtrarCanales(lista, { ...FILTROS_CANALES_VACIOS, tipo: 'Gobernaciones Departamentales' });
    expect(gob).toHaveLength(22);
    expect(nombresCanales(lista, 'Ministerios')).toHaveLength(14);
    expect(filtrarCanales(lista, { ...FILTROS_CANALES_VACIOS, busqueda: 'monja blanca' }).map((i) => i.institucion)).toEqual([expect.stringContaining('MAGA')]);
  });

  it('conteos y resumen del protocolo', () => {
    const c = conteosCanales(lista);
    expect(c.totalInstituciones).toBe(66);
    expect(c.totalProtocolos).toBe(35);
    const r = resumenProtocolo(lista);
    expect(r.porcentaje).toBe(Math.round((35 / 66) * 100));
    expect(r.porSector.reduce((s, x) => s + x.total, 0)).toBe(66);
    expect(filtrarTablaProtocolo(lista, 'emitido', '')).toHaveLength(35);
    expect(filtrarTablaProtocolo(lista, 'proceso', '')).toHaveLength(31);
    expect(resumenProtocolo([]).porcentaje).toBe(0);
  });
});
