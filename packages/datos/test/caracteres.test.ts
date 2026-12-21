// Homógrafos y caracteres invisibles (R4-B1 de la 4.ª ronda de pruebas de usuarios): se rechazan al
// validar y, si llegan por otra vía, la bitácora nunca muestra un cambio real como igual.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { apariencia, avisoTelefono, palabrasMezcladas, problemaAscii, problemaCaracteres, problemaTelefono } from '../src/caracteres';
import { AVISO_APARIENCIA } from '../src/caracteres';
import { calcularCambios, cambiosEnTexto, parVisible, valorCambioVisible } from '../src/admin/auditoria';
import { validarCanal, type EntradaCanal } from '../src/admin/canales';
import { validarDirectorio, type EntradaDirectorio } from '../src/admin/directorio';
import { limpiarTexto } from '../src/admin/limpiar-texto';
import { ErrorDatos } from '../src/admin/errores';

const CIR_O = '\u043E';
const CIR_E = '\u0435';
const ZWSP = '\u200B';

function errores(f: () => unknown): Record<string, string> {
  try { f(); } catch (e) { if (e instanceof ErrorDatos) return e.campos ?? {}; throw e; }
  return {};
}

const canal: EntradaCanal = {
  institucion: 'Ministerio de Finanzas Públicas', tipo: 'Ministerios', correo: 'denuncias@minfin.gob.gt', telefono: '2374-3000 ext. 100',
  formulario: 'https://www.minfin.gob.gt/denuncias', tipocom: 'Digital', otro: '', direccion: '8a Avenida 20-59, Zona 1', ubicacion: '',
  horario: 'Lunes a viernes, 8:00 a 16:00', protocolo: false
};

describe('validación: URL, correos y teléfonos solo con lo que su formato necesita', () => {
  it('la «о» cirílica en el formulario se rechaza con el mensaje de suplantación', () => {
    const c = errores(() => validarCanal({ ...canal, formulario: `https://www.minfin.g${CIR_O}b.gt/denuncias` }));
    expect(c.formulario).toMatch(/no son letras latinas simples \(posible suplantación\): «о» \(U\+043E cirílica\)/);
  });

  it('la «е» cirílica en un correo se rechaza', () => {
    expect(errores(() => validarCanal({ ...canal, correo: `d${CIR_E}nuncias@minfin.gob.gt` })).correo).toMatch(/U\+0435 cirílica/);
  });

  it('teléfonos: invisibles, otros alfabetos y caracteres de ancho completo se rechazan', () => {
    expect(problemaTelefono(`2374${ZWSP}-3000`)).toMatch(/U\+200B espacio de ancho cero/);
    expect(problemaTelefono(`2374-3000 ext. 1${CIR_O}`)).toMatch(/U\+043E cirílica/);
    expect(problemaTelefono('２３７４-3000')).toMatch(/U\+FF12 de ancho completo/);
    expect(problemaTelefono('2374-3000\u0007')).toMatch(/invisibles o de control/);
  });

  it('teléfonos: un texto corto como lo escriben las instituciones pasa (4.ª y 5.ª ronda)', () => {
    for (const t of ['2374-3000', '+502 2374-3000', '(502) 2374 3000', 'PBX: 1504', '2422-2500 Ext 4010, 4011 y 4015', '2495-0600 Extensión: 281',
      '7766 1366 o 7766 7187, extensión 111', '2321 – 4800 ext. 1202', '4010-3099, 2327-6000 ext.. 1045 y 1044', 'PBX: 2374-3000 Extensiones: 12140 y 12141',
      // María (5.ª ronda): rechazados por la lista de palabras anterior.
      '2230-5000 ext. 123 al 125', '2411 1111 al 15', 'Tel. 2411-1111', '5555-1234 WhatsApp', '1-801-000-0000 (gratuito)', '2411-1111 ó 2411-1112',
      // Dato de la CNC con una «v» de más: no se corrige ni se rechaza.
      '2207-9400v ext. 1005']) {
      expect(problemaTelefono(limpiarTexto(t)), t).toBe('');
    }
  });

  it('teléfonos: los 98 de la semilla (canales y directorio) pasan', () => {
    const leer = (f: string) => JSON.parse(readFileSync(new URL(`../../../scripts/firebase/datos-iniciales/${f}`, import.meta.url), 'utf8')) as { telefono?: unknown }[];
    const telefonos = [...leer('canales.json'), ...leer('directorio.json')].map((r) => r.telefono).filter((t): t is string => typeof t === 'string' && t.trim() !== '');
    expect(telefonos.length).toBeGreaterThanOrEqual(90);
    expect(telefonos.filter((t) => problemaTelefono(limpiarTexto(t)) !== '')).toEqual([]);
  });

  it('teléfono sin ningún número: sugerencia, no error', () => {
    expect(problemaTelefono('Sin teléfono')).toBe('');
    expect(avisoTelefono('Sin teléfono')).toMatch(/ningún número/);
    expect(avisoTelefono('2411-1111')).toBe('');
  });

  it('URL y correos válidos de .gob.gt siguen pasando', () => {
    expect(problemaAscii('https://www.minfin.gob.gt/denuncias?x=1#a')).toBe('');
    expect(errores(() => validarCanal(canal))).toEqual({});
  });

  it('un enlace del directorio con homógrafo se rechaza', () => {
    const e: EntradaDirectorio = {
      nombre_institucion: 'Ministerio de Prueba', siglas: 'MP', sector: 'Ministerios', correo: 'uip@prueba.gob.gt', telefono: '2222-3333',
      direccion: 'Zona 1', horario_atencion: 'Lunes a viernes', sitio_web: 'https://prueba.gob.gt', enlaces_solicitud: [`https://prueba.g${CIR_O}b.gt/s`], enlaces_oficio: []
    };
    expect(errores(() => validarDirectorio(e)).enlaces_solicitud_0).toMatch(/posible suplantación/);
  });
});

describe('texto libre: sin invisibles, NFC, sin palabras de alfabetos mezclados; español e idiomas mayas intactos', () => {
  it('invisibles y controles de dirección se rechazan', () => {
    for (const ch of ['\u200B', '\u200C', '\u200D', '\u2060', '\uFEFF', '\u00AD', '\u202E', '\u2066', '\u200E']) {
      expect(problemaCaracteres(`Zona${ch} 1`), `U+${ch.codePointAt(0)?.toString(16)}`).toMatch(/invisibles o de control/);
    }
    expect(errores(() => validarCanal({ ...canal, direccion: `8a Avenida${ZWSP} 20-59` })).direccion).toMatch(/U\+200B espacio de ancho cero/);
  });

  it('letras de ancho completo o de estilo matemático se rechazan; un control como BEL también (no se vuelve espacio)', () => {
    expect(problemaCaracteres('Ｍinisterio')).toMatch(/imitan letras o números latinos.*U\+FF2D de ancho completo/);
    expect(problemaCaracteres('Zona １')).toMatch(/U\+FF11/);
    expect(problemaCaracteres('\u{1D40C}inisterio')).toMatch(/estilo matemático/);
    for (const ch of ['\u0007', '\u000B', '\u000C', '\uFEFF']) {
      const t = limpiarTexto(`Zona${ch}1`);
      expect(t, `U+${ch.codePointAt(0)?.toString(16)}`).toContain(ch);
      expect(problemaCaracteres(t)).toMatch(/invisibles o de control/);
    }
    expect(errores(() => validarCanal({ ...canal, direccion: 'Zona\u00071' })).direccion).toMatch(/invisibles o de control/);
  });

  it('espacios de no separación se vuelven espacios y el texto queda en NFC', () => {
    expect(limpiarTexto('Zona\u00A01,\u202FCiudad\u3000de Guatemala')).toBe('Zona 1, Ciudad de Guatemala');
    expect(limpiarTexto('Pete\u0301n')).toBe('Petén');
  });

  it('palabras que mezclan latín con cirílico o griego se rechazan; palabras enteras en otro alfabeto, no', () => {
    expect(palabrasMezcladas(`Minist${CIR_E}rio de Finanzas`)).toEqual([`Minist${CIR_E}rio`]);
    expect(palabrasMezcladas('Zona \u03BF1')).toEqual([]);
    expect(palabrasMezcladas('Unidad \u03B1lfa')).toEqual(['\u03B1lfa'].filter((p) => /[a-z]/.test(p)));
    expect(problemaCaracteres(`Minist${CIR_E}rio`)).toMatch(/otro alfabeto.*U\+0435 cirílica/);
  });

  it('corpus de español y de idiomas mayas: nada se marca', () => {
    for (const t of [
      'Ministerio de Comunicaciones, Infraestructura y Vivienda (CIV)', 'Señoría, pingüino, acción, Petén, ÁÉÍÓÚ ÑÜ', '8ª Avenida 10-43, 3er. nivel',
      "K'iche', Q'eqchi', Kaqchikel, Tz'utujil, Poqomchi', Mam", 'Utz awach. Jas ab\u02BC? Saqarik', "Ri ajch'ojinel xub'ij: «¿Jas ri'?»",
      'Sab’ab’ ri’, Ix’ik’ — rajawal', '6ª Avenida “A” 4-18, Callejón del Manchén', 'Teléfono: 1504 / 2374-3000'
    ]) expect(problemaCaracteres(t), t).toBe('');
  });

  it('los catálogos de traducción (es, en y los idiomas mayas) no tienen nada que marcar', () => {
    const dir = new URL('../../../apps/publico/messages/', import.meta.url);
    const malos: string[] = [];
    const rec = (v: unknown, ruta: string) => {
      if (typeof v === 'string') { if (problemaCaracteres(limpiarTexto(v))) malos.push(`${ruta}: ${problemaCaracteres(limpiarTexto(v))}`); }
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) rec(x, `${ruta}.${k}`);
    };
    const idiomas = readdirSync(dir);
    expect(idiomas.length).toBeGreaterThanOrEqual(8);
    let n = 0;
    for (const idioma of idiomas) {
      for (const f of readdirSync(new URL(`${idioma}/`, dir)).filter((x) => x.endsWith('.json'))) {
        rec(JSON.parse(readFileSync(new URL(`${idioma}/${f}`, dir), 'utf8')), `${idioma}/${f}`);
        n += 1;
      }
    }
    expect(n).toBeGreaterThanOrEqual(8);
    expect(malos).toEqual([]);
  });
});

describe('bitácora: un cambio de apariencia idéntica nunca se ve igual (R4-B1 c)', () => {
  const visual = (t: string | null) => apariencia(valorCambioVisible(t, 'antes'));
  const casos: [string, string, string][] = [
    ['o cirílica en una URL', 'https://www.minfin.gob.gt/denuncias', `https://www.minfin.g${CIR_O}b.gt/denuncias`],
    ['e cirílica en un correo', 'denuncias@minfin.gob.gt', `d${CIR_E}nuncias@minfin.gob.gt`],
    ['espacio de ancho cero en un teléfono', '2374-3000', `2374${ZWSP}-3000`],
    ['espacio al final', 'Zona 1', 'Zona 1 '],
    ['espacio al principio', 'Zona 1', ' Zona 1'],
    ['dos espacios', 'Zona 1', 'Zona  1'],
    ['espacio de no separación', 'Zona 1', 'Zona\u00A01'],
    ['tilde combinada', 'Petén', 'Pete\u0301n'],
    ['marca de dirección', 'Zona 1', `Zona 1\u200F`],
    ['BOM al principio', 'Zona 1', '\uFEFFZona 1'],
    ['guion suave', 'Guatemala', 'Guate\u00ADmala'],
    ['griega ómicron', 'Zona 10', 'Z\u03BFna 10'],
    // Largos: la diferencia después del recorte.
    ['largo: o cirílica en la posición 400', 'o'.repeat(600), `${'o'.repeat(400)}${CIR_O}${'o'.repeat(199)}`],
    ['largo: espacio de ancho cero en la 350', 'a'.repeat(700), `${'a'.repeat(350)}${ZWSP}${'a'.repeat(350)}`],
    ['largo: espacio final', `${'b'.repeat(500)}`, `${'b'.repeat(500)} `]
  ];

  it.each(casos)('%s', (_n, a, b) => {
    const [x, y] = parVisible(a, b);
    // Después de quitar lo invisible y de leer las letras parecidas como latinas, siguen distintos.
    expect(visual(x)).not.toBe(visual(y));
    expect(y).toContain(AVISO_APARIENCIA);
    const cambios = calcularCambios([{ ruta: 'pia_canales_integridad/c', antes: { formulario: a }, despues: { formulario: b } }]);
    const linea = cambiosEnTexto(cambios);
    expect(linea).toContain(AVISO_APARIENCIA);
    const [izq, der] = linea.replace(/^[^:]+: /, '').split(' → ');
    expect(apariencia(izq ?? '')).not.toBe(apariencia(der ?? ''));
  });

  it('se ve qué carácter es: «о [U+043E cirílica]», «[U+200B espacio de ancho cero]», «␠»', () => {
    expect(parVisible('https://minfin.gob.gt', `https://minfin.g${CIR_O}b.gt`)[1]).toContain('о [U+043E cirílica]');
    expect(parVisible('2374-3000', `2374${ZWSP}-3000`)[1]).toContain('[U+200B espacio de ancho cero]');
    expect(parVisible('Zona 1', 'Zona 1 ')[1]).toMatch(/^Zona 1␠ ⟦posición 7: U\+0020 espacio /);
  });
});

describe('5.ª ronda (Luis c): palabras enteras de otro alfabeto y direcciones web dentro del texto', () => {
  it('«ЅАТ» (cirílica) se rechaza; «Qʼeqchiʼ», «8ª», «ᵃ» y el español con tildes pasan', () => {
    expect(problemaCaracteres('Superintendencia ЅАТ')).toMatch(/«ЅАТ» escrita con letras cirílicas/);
    expect(problemaCaracteres('Ministerio Ελλάδα')).toMatch(/letras griegas/);
    for (const bien of ['Qʼeqchiʼ y Kaqchikel', '8ª Avenida 10‑43, Zona 1', '2ᵃ calle', 'Dirección de Atención al Usuario']) {
      expect(problemaCaracteres(bien)).toBe('');
    }
  });

  it('una dirección web en un texto libre (Ubicación) solo con caracteres del teclado', () => {
    expect(problemaCaracteres('https://maps.gоogle.com/?q=MAGA')).not.toBe('');
    expect(problemaCaracteres('Ver mapa: https://maps.google.com/?q=Gobernación')).toMatch(/dirección web/);
    expect(problemaCaracteres('www.minféin.gob.gt')).toMatch(/dirección web/);
    expect(problemaCaracteres('Ver https://maps.app.goo.gl/AbC123 o 7a Avenida 12‑90, Zona 13')).toBe('');
  });
});
