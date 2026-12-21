// «Textos e idiomas»: estados, resumen, paquete público y Excel (ida y vuelta, ediciones, archivos
// maliciosos). Usa los catálogos generados reales del español y un catálogo sintético para el idioma,
// así no depende de las traducciones mayas (que cambian mientras se escriben).
import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { huellaTexto } from '../../src/textos-i18n';
import {
  cambioSinEfecto, construirFilas, filtrarFilas, payloadPaqueteTextos, prepararValor, resumenCobertura, textoEditable, totalesDe,
  type CatalogoIdiomaGenerado, type FilaTexto, type SobrescrituraTexto
} from '../../src/admin/traducciones';
import {
  ErrorArchivo, analizarImportacion, escribirExcelTextos, hojasExportacion, informeRechazos, leerExcelTextos,
  type HojaExcel
} from '../../src/admin/traducciones-excel';
import { CATALOGO as ES } from '../../src/admin/i18n/es.generado';

const CLAVE_PLANA = ['comun', 'menu.abrir'] as const; // «Abrir menú»
const CLAVE_ICU = ['comun', 'cinta.irA'] as const; // «Ir al grupo de indicadores {numero}»
const CLAVE_IGUAL = ['comun', 'menu.cerrar'] as const;

function catalogoQuc(): CatalogoIdiomaGenerado {
  return {
    idioma: 'quc',
    estado: { origen: 'automatica', revisado: false, avisoPublico: true },
    textos: {
      comun: {
        'menu.abrir': "Kajaqik ri cholb'al",          // borrador automático
        'menu.cerrar': ES.textos.comun!['menu.cerrar']!, // igual al español: sin traducir
        'cinta.irA': "Uxaq {numero}"
      }
    }
  };
}

function sobrescritura(p: Partial<SobrescrituraTexto> & Pick<SobrescrituraTexto, 'espacio' | 'clave' | 'valor'>): SobrescrituraTexto {
  return { idioma: 'quc', estado: 'revisado', hashEs: p.hashEs ?? huellaTexto(ES.textos[p.espacio]![p.clave]!), actualizadoPor: 'x@y', actualizadoEn: '', version: 'v1', ...p };
}

function filas(idioma: 'es' | 'quc', sob: SobrescrituraTexto[] = [], sobEs: SobrescrituraTexto[] = []): FilaTexto[] {
  const m = (l: SobrescrituraTexto[]) => new Map(l.map((s) => [`${s.espacio}|${s.clave}`, s]));
  return construirFilas({
    idioma, catalogoEs: ES, catalogoIdioma: idioma === 'es' ? ES : catalogoQuc(),
    sobrescrituras: m(idioma === 'es' ? sobEs : sob), sobrescriturasEs: m(sobEs)
  });
}

const fila = (l: FilaTexto[], [e, k]: readonly [string, string]) => l.find((f) => f.espacio === e && f.clave === k)!;

describe('estados por idioma', () => {
  it('borrador, sin traducir (igual al español), siglas, revisado y desactualizado', () => {
    const base = filas('quc');
    expect(fila(base, CLAVE_PLANA).estado).toBe('borrador');
    expect(fila(base, CLAVE_IGUAL).estado).toBe('faltante');
    expect(fila(base, ['comun', 'menu.portada']).estado).toBe('faltante'); // no está en el catálogo
    const t = totalesDe(base);
    expect(t.total).toBe(base.length);
    expect(t.borrador).toBe(2);
    expect(t.traducidos).toBe(t.total - t.faltante);

    const rev = filas('quc', [sobrescritura({ espacio: 'comun', clave: 'menu.abrir', valor: "Kajaqik" })]);
    expect(fila(rev, CLAVE_PLANA).estado).toBe('revisado');
    // El español cambia después: la traducción revisada queda desactualizada.
    const esEdit = [sobrescritura({ idioma: 'es', espacio: 'comun', clave: 'menu.abrir', valor: 'Mostrar el menú' })];
    expect(fila(filas('quc', [sobrescritura({ espacio: 'comun', clave: 'menu.abrir', valor: 'Kajaqik' })], esEdit), CLAVE_PLANA).estado).toBe('desactualizado');
    // Traducción del catálogo de un español editado en el panel: desactualizada también.
    expect(fila(filas('quc', [], esEdit), CLAVE_PLANA).estado).toBe('desactualizado');
    // «No requiere traducción» marcado por el operador.
    expect(fila(filas('quc', [sobrescritura({ espacio: 'comun', clave: 'menu.cerrar', valor: 'x', estado: 'no_traducir' })]), CLAVE_IGUAL).estado).toBe('no_traducir');
  });

  it('filtros por estado, espacio y búsqueda sin tildes', () => {
    const l = filas('quc');
    expect(filtrarFilas(l, { estado: 'borrador' }).every((f) => f.estado === 'borrador')).toBe(true);
    expect(filtrarFilas(l, { espacio: 'inicio' }).every((f) => f.espacio === 'inicio')).toBe(true);
    expect(filtrarFilas(l, { buscar: 'abrir menu' }).map((f) => f.clave)).toContain('menu.abrir');
  });

  it('paquete público: solo sobrescrituras, sin «no requiere traducción», con resumen', () => {
    const sob = [
      sobrescritura({ espacio: 'comun', clave: 'menu.abrir', valor: 'Kajaqik' }),
      sobrescritura({ espacio: 'comun', clave: 'menu.cerrar', valor: 'x', estado: 'no_traducir' }),
      sobrescritura({ idioma: 'en', espacio: 'comun', clave: 'menu.abrir', valor: 'Open' })
    ];
    const l = filas('quc', sob);
    const p = payloadPaqueteTextos('i18n_quc', sob, l);
    expect(p.textos).toEqual({ comun: { 'menu.abrir': 'Kajaqik' } });
    expect(p.resumen).toEqual(resumenCobertura(l));
    expect(payloadPaqueteTextos('i18n_es_portal', [sobrescritura({ idioma: 'es', espacio: 'inicio', clave: 'a', valor: 'b', hashEs: 'h' }), sobrescritura({ idioma: 'es', espacio: 'riesgo', clave: 'a', valor: 'b', hashEs: 'h' })]))
      .toEqual({ textos: { inicio: { a: 'b' } } });
  });
});

describe('edición con saltillos (trampa del apóstrofo de ICU)', () => {
  it('texto llano: el operador escribe Je\' y se guarda Je\'\' (se ve Je\')', () => {
    const f = fila(filas('quc'), CLAVE_PLANA);
    const r = prepararValor(f, "  Je' {pa ri} K'iche'  ");
    expect(r.valor).toBe("Je'' '{'pa ri'}' K''iche''");
    expect(textoEditable({ ...f, propio: r.valor! })).toBe("Je' {pa ri} K'iche'");
  });
  it('texto con marcadores: ICU exigido, mensaje preciso con el saltillo pegado a la llave', () => {
    const f = fila(filas('quc'), CLAVE_ICU);
    expect(prepararValor(f, "Uxaq Je'{numero}").error).toMatch(/Falta el marcador \{numero\}.*dos apóstrofos/s);
    expect(prepararValor(f, "Uxaq Je''{numero}").valor).toBe("Uxaq Je''{numero}");
    expect(prepararValor(f, 'Uxaq {jun}').error).toMatch(/Falta el marcador/);
    expect(prepararValor(f, '<script>').error).toMatch(/texto plano/);
  });
  it('caracteres invisibles u homógrafos: rechazados; tildes, ñ y saltillos mayas, aceptados', () => {
    const f = fila(filas('quc'), CLAVE_PLANA);
    expect(prepararValor(f, 'Ri\u200bk\'iche\'').error).toMatch(/^El texto contiene caracteres invisibles/);
    expect(prepararValor(f, 'Portal de integrid\u0430d').error).toMatch(/otro alfabeto/);
    expect(prepararValor(f, "Ri ajq'ij, Ñuñoa, pingüino, K'iche'").error).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------

async function idaYVuelta(hojas: HojaExcel[]) {
  const blob = await escribirExcelTextos(hojas);
  return leerExcelTextos(new Uint8Array(await blob.arrayBuffer()));
}

function celdaDe(hojas: HojaExcel[], espacio: string, clave: string, columna: string) {
  const h = hojas.find((x) => x.data[1]?.[0]?.value === espacio)!;
  const c = h.data[0]!.findIndex((x) => x.value === columna);
  const r = h.data.find((x) => x[0]?.value === espacio && x[1]?.value === clave)!;
  return r[c]!;
}

const sobConSaltillos = [
  sobrescritura({ espacio: 'comun', clave: 'menu.abrir', valor: "Je'' Ja''" }),
  sobrescritura({ espacio: 'comun', clave: 'cinta.irA', valor: "Uxaq Je'' {numero}" })
];
const ctx = (puede = true) => ({ filas: { es: filas('es'), quc: filas('quc', sobConSaltillos) }, puedeEditar: () => puede });

describe('Excel: exportación', () => {
  it('libro con instrucciones y una hoja por espacio; todo en texto, sin fórmulas', async () => {
    const hojas = hojasExportacion({ es: filas('es'), quc: filas('quc', sobConSaltillos) });
    expect(hojas[0]!.sheet).toBe('Instrucciones');
    expect(hojas.length).toBe(1 + 9);
    expect(hojas.every((h) => h.data.flat().every((c) => c.type === String))).toBe(true);
    expect(hojas[1]!.data[0]!.map((c) => c.value)).toEqual(['Espacio', 'Clave', 'Contexto', 'Español (es)', "K'iche' (quc)", 'Estado (quc)']);
    expect(celdaDe(hojas, 'comun', 'menu.abrir', "K'iche' (quc)").value).toBe("Je' Ja'"); // se ve sin duplicar
    expect(celdaDe(hojas, 'comun', 'cinta.irA', "K'iche' (quc)").value).toBe("Uxaq Je'' {numero}"); // ICU
    expect(celdaDe(hojas, 'comun', 'menu.cerrar', "K'iche' (quc)").value).toBe(''); // sin traducir
    // Un texto que empieza con «=» queda como texto: el XML no tiene ninguna fórmula.
    celdaDe(hojas, 'comun', 'menu.cerrar', "K'iche' (quc)").value = '=HYPERLINK("http://x","y")';
    const blob = await escribirExcelTextos(hojas);
    const { unzipSync, strFromU8 } = await import('fflate');
    const xml = Object.entries(unzipSync(new Uint8Array(await blob.arrayBuffer()))).filter(([n]) => n.endsWith('.xml')).map(([, b]) => strFromU8(b)).join('');
    expect(xml).not.toMatch(/<f>|<f /);
  });
});

describe('Excel: importación', () => {
  it('exportar e importar sin cambios = cero cambios', async () => {
    const hojas = hojasExportacion({ es: filas('es'), quc: filas('quc', sobConSaltillos) });
    const v = analizarImportacion(await idaYVuelta(hojas), ctx());
    expect(v.cambios).toEqual([]);
    expect(v.rechazados).toEqual([]);
    expect(v.espanolIgnorado).toBe(0);
    expect(v.porIdioma.quc?.sinCambio).toBeGreaterThan(0);
  });

  it('con ediciones aplica exactamente esas (y los saltillos naturales se escapan solos)', async () => {
    const hojas = hojasExportacion({ es: filas('es'), quc: filas('quc', sobConSaltillos) });
    celdaDe(hojas, 'comun', 'menu.cerrar', "K'iche' (quc)").value = "Kutz'apik Je'";
    celdaDe(hojas, 'comun', 'menu.abrir', "K'iche' (quc)").value = "Je' Ja' Qa'";
    celdaDe(hojas, 'comun', 'cinta.irA', "K'iche' (quc)").value = "Uxaq Ja'' {numero}";
    // El español es referencia: su cambio se ignora y se cuenta.
    celdaDe(hojas, 'comun', 'sitio.nombre', 'Español (es)').value = 'Otro nombre';
    const v = analizarImportacion(await idaYVuelta(hojas), ctx());
    expect(v.cambios.map((c) => [c.clave, c.tipo, c.valor, c.nuevo])).toEqual([
      ['menu.abrir', 'cambiado', "Je'' Ja'' Qa''", "Je' Ja' Qa'"],
      ['menu.cerrar', 'nuevo', "Kutz''apik Je''", "Kutz'apik Je'"],
      ['cinta.irA', 'cambiado', "Uxaq Ja'' {numero}", "Uxaq Ja'' {numero}"]
    ]);
    expect(v.cambios.every((c) => c.estado === 'revisado' && c.idioma === 'quc')).toBe(true);
    expect(v.cambios[0]!.version).toBe('v1');
    expect(v.espanolIgnorado).toBe(1);
    expect(v.porIdioma.quc).toMatchObject({ nuevos: 1, cambiados: 2, rechazados: 0 });
  });

  it('un borrador automático no pasa a «Revisado» por importarse; sí si la hoja lo marca «Revisado»', async () => {
    // Sin sobrescrituras: «menu.abrir» es el borrador automático del catálogo.
    const sinSob = { filas: { es: filas('es'), quc: filas('quc') }, puedeEditar: () => true };
    const hojas = hojasExportacion({ es: filas('es'), quc: filas('quc') });
    expect(celdaDe(hojas, 'comun', 'menu.abrir', 'Estado (quc)').value).toBe('Borrador automático');
    celdaDe(hojas, 'comun', 'menu.abrir', "K'iche' (quc)").value = 'Kajaqik ri cholbal (corregido)';
    let v = analizarImportacion(await idaYVuelta(hojas), sinSob);
    expect(v.cambios.map((c) => [c.clave, c.estado])).toEqual([['menu.abrir', 'borrador']]);

    // Mismo texto del borrador, Estado «Revisado»: un solo cambio, que lo da por revisado.
    const otra = hojasExportacion({ es: filas('es'), quc: filas('quc') });
    celdaDe(otra, 'comun', 'menu.abrir', 'Estado (quc)').value = 'Revisado';
    v = analizarImportacion(await idaYVuelta(otra), sinSob);
    expect(v.cambios.map((c) => [c.clave, c.estado, c.tipo])).toEqual([['menu.abrir', 'revisado', 'nuevo']]);
  });

  it('archivo malicioso o con errores: se rechaza cada fila con su motivo y nada pasa a cambios', async () => {
    const hojas = hojasExportacion({ es: filas('es'), quc: filas('quc') });
    const h = hojas[1]!;
    const fila0 = (espacio: string, clave: string, quc: string) => [espacio, clave, '', '', quc, ''].map((value) => ({ value, type: String }));
    celdaDe(hojas, 'comun', 'menu.abrir', "K'iche' (quc)").value = '=CMD|"/c calc"!A1';
    celdaDe(hojas, 'comun', 'cinta.irA', "K'iche' (quc)").value = "Uxaq Je'{numero}";
    celdaDe(hojas, 'comun', 'heroe.diapositiva', "K'iche' (quc)").value = '<img src=x onerror=alert(1)>';
    h.data.push(
      fila0('comun', '__proto__', 'x'),
      fila0('comun', 'no.existe', 'x'),
      fila0('admin', 'menu.abrir', 'x'),
      fila0('comun', 'cinta.irA', 'Uxaq {numero} otra vez')
    );
    // Columna de un idioma inexistente: se ignora con aviso.
    h.data[0]!.push({ value: 'Klingon (tlh)', type: String });
    const v = analizarImportacion(await idaYVuelta(hojas), ctx());
    const motivos = v.rechazados.map((r) => `${r.clave}: ${r.motivo}`);
    expect(motivos).toEqual(expect.arrayContaining([
      expect.stringMatching(/^__proto__: Espacio o clave desconocidos/),
      expect.stringMatching(/^no\.existe: Espacio o clave desconocidos/),
      expect.stringMatching(/^menu\.abrir: Empieza con =/),
      expect.stringMatching(/^cinta\.irA: Falta el marcador \{numero\}.*dos apóstrofos/s),
      expect.stringMatching(/^heroe\.diapositiva: Solo se admite texto plano/),
      expect.stringMatching(/^cinta\.irA: Texto duplicado/)
    ]));
    expect(v.rechazados.some((r) => r.espacio === 'admin')).toBe(true);
    expect(v.avisos.join(' ')).toMatch(/Klingon \(tlh\)/);
    expect(v.cambios.find((c) => c.clave === '__proto__' || c.espacio !== 'comun')).toBeUndefined();
    expect(({} as Record<string, unknown>).x).toBeUndefined();
    expect(informeRechazos(v)).toMatch(/^\uFEFF"Hoja","Fila"/);
  });

  it('sin permiso sobre el idioma: todo rechazado', async () => {
    const hojas = hojasExportacion({ es: filas('es'), quc: filas('quc') });
    celdaDe(hojas, 'comun', 'menu.cerrar', "K'iche' (quc)").value = 'Algo';
    const v = analizarImportacion(await idaYVuelta(hojas), ctx(false));
    expect(v.cambios).toEqual([]);
    expect(v.rechazados[0]?.motivo).toMatch(/permiso/);
  });

  it('rechaza lo que no es .xlsx, macros y bombas de descompresión', async () => {
    await expect(leerExcelTextos(strToU8('<html>hola</html>'))).rejects.toBeInstanceOf(ErrorArchivo);
    await expect(leerExcelTextos(new Uint8Array(6 * 1024 * 1024))).rejects.toThrow(/supera/);
    const macro = zipSync({ '[Content_Types].xml': strToU8('<x/>'), 'xl/vbaProject.bin': strToU8('MZ') });
    await expect(leerExcelTextos(macro)).rejects.toThrow(/macros/);
    const bomba = zipSync({ 'xl/worksheets/sheet1.xml': new Uint8Array(70 * 1024 * 1024) }, { level: 9 });
    expect(bomba.byteLength).toBeLessThan(5 * 1024 * 1024);
    await expect(leerExcelTextos(bomba)).rejects.toThrow(/demasiado grande/);
  });
});

describe('guardar sin efecto (6.ª ronda, Carlos): no crea una sobrescritura idéntica', () => {
  const fila = { esCatalogo: 'Buscar placa', esVigente: 'Buscar placa' };
  const sobrescritura = { valor: 'Buscar una placa', estado: 'revisado' } as SobrescrituraTexto;

  it('español igual al catálogo tras ajustar espacios finales: sin efecto', () => {
    const p = prepararValor(fila, 'Buscar placa  ');
    expect(p.valor).toBe('Buscar placa');
    expect(cambioSinEfecto(fila, { idioma: 'es', valor: p.valor ?? null, estado: 'revisado' })).toBe(true);
    expect(cambioSinEfecto(fila, { idioma: 'es', valor: 'Buscar placas', estado: 'revisado' })).toBe(false);
  });

  it('con sobrescritura: mismo texto y estado sin efecto; otro estado o restaurar, sí', () => {
    const f = { ...fila, sobrescritura };
    expect(cambioSinEfecto(f, { idioma: 'en', valor: 'Buscar una placa', estado: 'revisado' })).toBe(true);
    expect(cambioSinEfecto(f, { idioma: 'en', valor: 'Buscar una placa', estado: 'borrador' })).toBe(false);
    expect(cambioSinEfecto(f, { idioma: 'en', valor: null, estado: 'revisado' })).toBe(false);
    expect(cambioSinEfecto(fila, { idioma: 'en', valor: null, estado: 'revisado' })).toBe(true);
  });

  it('otro idioma sin sobrescritura: guardar el texto del catálogo lo marca (sí tiene efecto)', () => {
    expect(cambioSinEfecto(fila, { idioma: 'quc', valor: 'Buscar placa', estado: 'no_traducir' })).toBe(false);
  });
});
