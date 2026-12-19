import { describe, expect, it } from 'vitest';
import { parse, TYPE } from '@formatjs/icu-messageformat-parser';
import {
  aIcuPlano, aValorEditable, aValorGuardado, aplicarSobrescrituras, coercePaqueteI18n, coerceEstadoCatalogo,
  docIdTextoI18n, esClaveTexto, esFuentePlana, huellaTexto, moduloDeTextos, mostrarAvisoBorrador, paqueteDeTextos,
  paquetesDeTextos, pareceNoTraducible, porcentajeCobertura, problemaMarcadores, problemaTextoPlano, resolverMensaje,
  textoVisible, type ArbolMensajes
} from '../src/textos-i18n';

/** Lo que mostraría next-intl de un mensaje sin argumentos (literal + etiquetas como texto). */
function render(mensaje: string): string {
  return parse(mensaje, { ignoreTag: false }).map((el) => (el.type === TYPE.literal ? el.value : '?')).join('');
}

describe('orden de resolución', () => {
  const base = { catalogoEs: 'Buscar' };
  it('español: sobrescritura → catálogo', () => {
    expect(resolverMensaje({ ...base, idioma: 'es' })).toEqual({ texto: 'Buscar', origen: 'catalogo' });
    expect(resolverMensaje({ ...base, idioma: 'es', sobrescritura: 'Consultar' })).toEqual({ texto: 'Consultar', origen: 'sobrescritura' });
    expect(resolverMensaje({ ...base, idioma: 'es', sobrescritura: '  ' }).origen).toBe('catalogo');
  });
  it('otro idioma: sobrescritura → catálogo del idioma → sobrescritura es → catálogo es', () => {
    const todo = { ...base, idioma: 'quc', catalogoIdioma: 'Kanoxik', sobrescritura: 'Tzukuxik', sobrescrituraEs: 'Consultar' };
    expect(resolverMensaje(todo)).toEqual({ texto: 'Tzukuxik', origen: 'sobrescritura' });
    expect(resolverMensaje({ ...todo, sobrescritura: undefined })).toEqual({ texto: 'Kanoxik', origen: 'catalogo' });
    // Catálogo igual al español = cae al español: gana la sobrescritura en español.
    expect(resolverMensaje({ ...todo, sobrescritura: undefined, catalogoIdioma: 'Buscar' })).toEqual({ texto: 'Consultar', origen: 'sobrescritura-es' });
    expect(resolverMensaje({ ...base, idioma: 'quc' })).toEqual({ texto: 'Buscar', origen: 'catalogo-es' });
  });
});

describe('aplicarSobrescrituras sobre el árbol de next-intl', () => {
  const es: ArbolMensajes = { comun: { menu: { abrir: 'Abrir menú', pagina: 'Página {numero}' } }, inicio: { t: 'Hola' } };
  it('español: aplica, ignora claves desconocidas y marcadores rotos, no muta el original', () => {
    const copia = structuredClone(es);
    const out = aplicarSobrescrituras(es, {
      idioma: 'es', espacios: ['comun', 'inicio'],
      sobrescrituras: { comun: { 'menu.abrir': 'Mostrar menú', 'menu.pagina': 'Hoja {n}', 'menu.nada': 'x' }, inicio: { t: 'Buenas' } }
    });
    expect(out).toEqual({ comun: { menu: { abrir: 'Mostrar menú', pagina: 'Página {numero}' } }, inicio: { t: 'Buenas' } });
    expect(es).toEqual(copia);
    expect(aplicarSobrescrituras(es, { idioma: 'es', espacios: ['comun'], sobrescrituras: {} })).toBe(es);
  });
  it('otro idioma: la sobrescritura en español solo donde el idioma cae al español', () => {
    const quc: ArbolMensajes = { comun: { menu: { abrir: 'Jaqa', pagina: 'Página {numero}' } } };
    const out = aplicarSobrescrituras(quc, {
      idioma: 'quc', espacios: ['comun'],
      sobrescriturasEs: { comun: { 'menu.abrir': 'Mostrar menú', 'menu.pagina': 'Hoja {numero}' } },
      catalogoEs: { comun: es.comun as ArbolMensajes }
    });
    expect(out).toEqual({ comun: { menu: { abrir: 'Jaqa', pagina: 'Hoja {numero}' } } });
    // Sin el catálogo español no se sabe qué cae al español: no se aplica el español editado.
    expect(aplicarSobrescrituras(quc, { idioma: 'quc', espacios: ['comun'], sobrescriturasEs: { comun: { 'menu.pagina': 'Hoja {numero}' } } })).toBe(quc);
  });
});

describe('marcadores ICU (se interpreta el mensaje, no una regex)', () => {
  it('acepta marcadores iguales, rechaza los que faltan, sobran, cambian de tipo o se traducen', () => {
    expect(problemaMarcadores('Página {numero}', "Uxaq {numero}")).toBeNull();
    expect(problemaMarcadores('Página {numero}', 'Uxaq')).toMatch(/Falta el marcador \{numero\}/);
    expect(problemaMarcadores('Página {numero}', 'Uxaq {numero} {otro}')).toMatch(/no existe/);
    expect(problemaMarcadores('Página {numero}', 'Uxaq {ajilanik}')).toMatch(/Falta el marcador/);
    expect(problemaMarcadores('{n, number} km', '{n} km')).toMatch(/cambió de tipo/);
    expect(problemaMarcadores('Página {numero}', 'Uxaq {numero')).toMatch(/mal formadas/);
  });
  it('plurales y selecciones: other obligatorio, # conservado, mismas opciones de select', () => {
    const es = '{total, plural, one {# vehículo} other {# vehículos}}';
    // Saltillo justo antes de la llave de cierre: hay que duplicarlo.
    expect(problemaMarcadores(es, '{total, plural, other {# ch\'ich\'}}')).toMatch(/dos apóstrofos/);
    expect(problemaMarcadores(es, '{total, plural, other {# ch\'ich\'\'}}')).toBeNull();
    expect(problemaMarcadores(es, '{total, plural, one {jun}}')).toMatch(/other/);
    expect(problemaMarcadores(es, '{total, plural, other {k\'ïy}}')).toMatch(/Falta el #/);
    const sel = '{estado, select, cumple {Cumple} other {No}}';
    expect(problemaMarcadores(sel, '{estado, select, cumple {Ja} other {Man}}')).toBeNull();
    expect(problemaMarcadores(sel, '{estado, select, kumple {Ja} other {Man}}')).toMatch(/opciones/);
  });
  it('etiquetas: las mismas y la misma cantidad', () => {
    expect(problemaMarcadores('Hola <b>mundo</b>', 'Saqarik <b>uwachulew</b>')).toBeNull();
    expect(problemaMarcadores('Hola <b>mundo</b>', 'Saqarik uwachulew')).toMatch(/Falta la etiqueta <b>/);
    expect(problemaMarcadores('Hola', 'Saqarik <b>x</b>')).toMatch(/no está en el texto original/);
    expect(problemaTextoPlano('<img src=x onerror=alert(1)>')).toMatch(/texto plano/);
    expect(problemaTextoPlano('a\u0000b')).toMatch(/control/);
    expect(problemaTextoPlano('   ')).toMatch(/vacío/);
  });
  it('trampa del apóstrofo: «Je\'» junto a una llave anula el marcador y el error lo explica', () => {
    // K'iche' «Je'» (sí) seguido de un marcador: con un solo apóstrofo ICU lo toma como texto.
    expect(problemaMarcadores('Sí {total}', "Je'{total}")).toMatch(/Falta el marcador \{total\}.*dos apóstrofos/s);
    expect(problemaMarcadores('Sí {total}', "Je''{total}")).toBeNull();
    expect(problemaMarcadores('Sí {total}', "Je' {total}")).toBeNull(); // con espacio no escapa
    expect(problemaMarcadores('{n} sí', "{n} Ja'")).toBeNull(); // Kaqchikel al final
    expect(problemaMarcadores('{n, plural, other {# sí}}', "{n, plural, other {# Ja'}}")).toMatch(/dos apóstrofos/);
    expect(problemaMarcadores('{n, plural, other {# sí}}', "{n, plural, other {# Ja''}}")).toBeNull();
    expect(problemaMarcadores('{n, plural, other {# sí}}', "{n, plural, other {Ja'#}}")).toMatch(/dos apóstrofos/);
    expect(problemaMarcadores('{n, plural, other {# sí}}', "{n, plural, other {sí}}")).toMatch(/Falta el #/);
  });
});

describe('textos sin marcadores: el apóstrofo se escribe natural', () => {
  const ejemplos = ["Je'", "K'iche'", "Ja' {no es marcador}", "Q'eqchi' '' doble", "Tz'utujil {", "a'}b'{c"];
  it('aIcuPlano / textoVisible son inversos y el sitio muestra exactamente lo escrito', () => {
    for (const t of ejemplos) {
      const icu = aIcuPlano(t);
      expect(textoVisible(icu)).toBe(t);
      expect(render(icu)).toBe(t);
      expect(problemaMarcadores('Texto llano', icu)).toBeNull();
    }
  });
  it('aValorGuardado solo escapa si el español es llano', () => {
    expect(esFuentePlana('Sí')).toBe(true);
    expect(esFuentePlana('Sí {n}')).toBe(false);
    expect(esFuentePlana('<b>Sí</b>')).toBe(false);
    expect(aValorGuardado('Sí', "Je'")).toBe("Je''");
    expect(aValorEditable('Sí', "Je''")).toBe("Je'");
    // Un catálogo con un solo apóstrofo final (ICU lo deja tal cual) se muestra igual.
    expect(aValorEditable('Sí', "Je'")).toBe("Je'");
    expect(aValorGuardado('Sí {n}', "Je'' {n}")).toBe("Je'' {n}");
    expect(aValorEditable('Sí {n}', "Je'' {n}")).toBe("Je'' {n}");
  });
});

describe('claves, paquetes, huellas y estado', () => {
  it('claves válidas (incluidas las con tildes y espacios de los catálogos) y prohibidas', () => {
    for (const k of ['menu.abrir', 'niveles.Básico', 'tipos.Gobernaciones Departamentales', 'a_b.c1']) expect(esClaveTexto(k)).toBe(true);
    for (const k of ['__proto__', 'a.__proto__.b', 'constructor', 'a.prototype', '', '.a', 'a..b', 'a/b', 'a.<b>', 'x'.repeat(151)]) expect(esClaveTexto(k)).toBe(false);
  });
  it('paquetes y módulos', () => {
    expect(paqueteDeTextos('quc', 'vehiculos')).toBe('i18n_quc');
    expect(paqueteDeTextos('es', 'comun')).toBe('i18n_es_portal');
    expect(paqueteDeTextos('es', 'escaner')).toBe('i18n_es_vehiculos');
    expect(paquetesDeTextos('en', ['comun', 'vehiculos', 'escaner'])).toEqual(['i18n_en', 'i18n_es_portal', 'i18n_es_vehiculos']);
    expect(moduloDeTextos('es', 'inicio')).toBe('portal');
    expect(moduloDeTextos('mam', 'inicio')).toBe('multilingual-guide');
    expect(docIdTextoI18n('quc', 'comun', 'menu.abrir')).toBe('quc.comun.menu.abrir');
  });
  it('huella estable y distinta ante cualquier cambio (detección de desactualizadas)', () => {
    expect(huellaTexto('Buscar placa')).toBe(huellaTexto('Buscar placa'));
    expect(huellaTexto('Buscar placa')).not.toBe(huellaTexto('Buscar placa.'));
    expect(huellaTexto('x')).toMatch(/^[0-9a-z]{1,16}$/);
  });
  it('coercePaqueteI18n descarta lo que no es texto plano', () => {
    const p = coercePaqueteI18n({ textos: { comun: { 'a.b': 'ok', 'c': '<script>', constructor: 'x' }, otro: { a: 'b' } }, resumen: { total: -3, traducidos: 'x' } });
    expect(p.textos).toEqual({ comun: { 'a.b': 'ok' } });
    expect(p.resumen).toEqual({ total: 0, traducidos: 0, borradores: 0, faltantes: 0 });
    expect(coercePaqueteI18n('basura')).toEqual({ textos: {} });
  });
  it('aviso de borrador y cobertura', () => {
    const maquina = coerceEstadoCatalogo({ origen: 'automatica', revisado: false });
    expect(mostrarAvisoBorrador(maquina, null, 10)).toBe(true);
    expect(mostrarAvisoBorrador(maquina, { total: 10, traducidos: 10, borradores: 0, faltantes: 0 }, 10)).toBe(false);
    expect(mostrarAvisoBorrador({ ...maquina, avisoPublico: false }, null, 10)).toBe(false);
    expect(mostrarAvisoBorrador(coerceEstadoCatalogo(null), null, 0)).toBe(false);
    expect(porcentajeCobertura({ total: 3, traducidos: 2 })).toBe(66);
    expect(porcentajeCobertura({ total: 0, traducidos: 0 })).toBe(100);
  });
  it('pareceNoTraducible: siglas, números, correos y URL sí; frases no', () => {
    for (const t of ['PIA', 'CNC', '2025', 'ACADETI', 'https://vigilando.gt', 'denuncias@cnc.gob.gt', 'IVA']) expect(pareceNoTraducible(t)).toBe(true);
    for (const t of ['Buscar placa', 'Transparencia Vehicular', 'Vigilando']) expect(pareceNoTraducible(t)).toBe(false);
  });
});
