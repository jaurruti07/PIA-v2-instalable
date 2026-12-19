import { describe, expect, it } from 'vitest';
import { distanciaCircular, metricasDelPortal, metricasPorDefecto } from '../src/portal';
import { IDIOMAS_GUIA, MODULOS_GUIA, mezclarGuiaPortal, type GuiaPortal } from '../src/guia-multilingue';
import { diccionarioMultilingue, resolverTexto, valorEnRuta } from '../src/textos-editables';

describe('metricasDelPortal', () => {
  it('sin paquete: las cuatro métricas por defecto', () => {
    expect(metricasDelPortal(null).map((m) => m.clave)).toEqual(['oficinasProbidad', 'canalesDenuncia', 'denunciasPenales', 'plataformasActivas']);
    expect(metricasDelPortal(null)).toEqual(metricasPorDefecto());
  });

  it('usa `metricas` activas en orden y sanea íconos y números', () => {
    const r = metricasDelPortal({
      metricas: [
        { id: 2, clave: 'b', valor: '12', sufijo: '%', titulo: ' B ', icono: 'fas fa-gavel', orden: 2 },
        { id: 1, clave: 'a', valor: 5, titulo: 'A', icono: 'javascript:alert(1)', orden: 1 },
        { id: 3, clave: 'c', valor: 9, titulo: 'C', activo: false, orden: 0 },
        'basura'
      ]
    });
    expect(r.map((m) => m.clave)).toEqual(['a', 'b']);
    expect(r[0]?.icono).toBe('fas fa-chart-line');
    expect(r[1]).toMatchObject({ valor: 12, sufijo: '%', titulo: 'B' });
  });

  it('forma antigua: campos sueltos con descripciones', () => {
    const r = metricasDelPortal({ oficinasProbidad: 70, canalesDenuncia: 'x', metricas: [], descripciones: { oficinasProbidad: 'Desc' } });
    expect(r[0]).toMatchObject({ clave: 'oficinasProbidad', valor: 70, descripcion: 'Desc', titulo: '' });
    expect(r[1]).toMatchObject({ clave: 'canalesDenuncia', valor: 200 });
  });

  it('si todas están inactivas cae a la forma antigua (nunca lista vacía)', () => {
    expect(metricasDelPortal({ metricas: [{ clave: 'x', activo: false }], plataformasActivas: 9 }).at(-1)?.valor).toBe(9);
  });
});

function guiaBase(): GuiaPortal {
  const g = {} as GuiaPortal;
  for (const i of IDIOMAS_GUIA) {
    g[i] = { langName: i, ttsLang: 'es-GT', modules: {} as GuiaPortal['es']['modules'] };
    for (const m of MODULOS_GUIA) g[i].modules[m] = { title: `${i}-${m}`, text: `texto ${i} ${m}` };
  }
  return g;
}

describe('mezclarGuiaPortal', () => {
  it('reemplaza campo por campo solo idiomas y módulos conocidos', () => {
    const base = guiaBase();
    const r = mezclarGuiaPortal(base, {
      kiche: { langName: "K'iche' (Maya)", ttsLang: 'es-GT', modules: { full: { title: 'Nuevo', text: '' }, desconocido: { title: 'x' } } },
      klingon: { langName: 'x' },
      en: { ttsLang: 'javascript:x', modules: { acadeti: { text: 'Text' } } }
    });
    expect(r.kiche.langName).toBe("K'iche' (Maya)");
    expect(r.kiche.modules.full).toEqual({ title: 'Nuevo', text: 'texto kiche full' });
    expect(r.en.ttsLang).toBe('es-GT');
    expect(r.en.modules.acadeti.text).toBe('Text');
    expect((r as Record<string, unknown>).klingon).toBeUndefined();
    // La base no cambia.
    expect(base.kiche.modules.full.title).toBe('kiche-full');
  });

  it('ignora contaminación de prototipos y valores que no son objetos', () => {
    const r = mezclarGuiaPortal(guiaBase(), JSON.parse('{"__proto__":{"langName":"x"},"es":"texto","mam":{"modules":{"__proto__":{"title":"x"}}}}'));
    expect(r.es.langName).toBe('es');
    expect(({} as Record<string, unknown>).langName).toBeUndefined();
    expect(mezclarGuiaPortal(guiaBase(), null).mam.modules.full.title).toBe('mam-full');
  });
});

describe('resolverTexto', () => {
  const dic = { 'Explora': 'Tz\'etonik', 'Texto editado': 'Traducción del editado' };

  it('español: el texto editado reemplaza al del catálogo', () => {
    expect(resolverTexto({ idioma: 'es', es: 'Original', traducido: 'Original', editadoEs: 'Editado' })).toBe('Editado');
    expect(resolverTexto({ idioma: 'es', es: 'Original', traducido: 'Original', editadoEs: '  ' })).toBe('Original');
  });

  it('otro idioma: el diccionario del panel gana sobre el catálogo', () => {
    expect(resolverTexto({ idioma: 'quc', es: 'Explora', traducido: 'Explora', diccionario: dic })).toBe("Tz'etonik");
    expect(resolverTexto({ idioma: 'en', es: 'Explora', traducido: 'Explore', diccionario: dic })).toBe("Tz'etonik");
  });

  it('otro idioma: una edición en español no reemplaza una traducción existente', () => {
    expect(resolverTexto({ idioma: 'en', es: 'Original', traducido: 'Translated', editadoEs: 'Editado' })).toBe('Translated');
  });

  it('otro idioma sin traducción: se ve el español editado (o su traducción del diccionario)', () => {
    expect(resolverTexto({ idioma: 'mam', es: 'Original', traducido: 'Original', editadoEs: 'Editado' })).toBe('Editado');
    expect(resolverTexto({ idioma: 'mam', es: 'Original', traducido: 'Original', editadoEs: 'Texto editado', diccionario: dic })).toBe('Traducción del editado');
    expect(resolverTexto({ idioma: 'mam', es: 'Original', traducido: 'Original' })).toBe('Original');
  });
});

describe('diccionarioMultilingue y valorEnRuta', () => {
  it('extrae el diccionario de un idioma y descarta vacíos y claves peligrosas', () => {
    const paquete = JSON.parse('{"i18n":{"kiche":{"Explora":"Tz\'etonik","Vacío":"","__proto__":"x"},"en":"no"}}');
    expect(diccionarioMultilingue(paquete, 'kiche')).toEqual({ Explora: "Tz'etonik" });
    expect(diccionarioMultilingue(paquete, 'en')).toBeNull();
    expect(diccionarioMultilingue(paquete, 'mam')).toBeNull();
    expect(diccionarioMultilingue(null, 'kiche')).toBeNull();
  });

  it('lee rutas con puntos solo hasta cadenas propias', () => {
    const obj = { hero: { title_prefix: 'Portal de', vacio: {} } };
    expect(valorEnRuta(obj, 'hero.title_prefix')).toBe('Portal de');
    expect(valorEnRuta(obj, 'hero.vacio')).toBeUndefined();
    expect(valorEnRuta(obj, 'hero.toString')).toBeUndefined();
    expect(valorEnRuta(obj, 'x.y')).toBeUndefined();
  });
});

describe('distanciaCircular', () => {
  it('ubica las tarjetas a ambos lados de la activa, con vuelta', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => distanciaCircular(i, 0, 9))).toEqual([0, 1, 2, 3, 4, -4, -3, -2, -1]);
    expect(distanciaCircular(0, 8, 9)).toBe(1);
    expect(distanciaCircular(4, 0, 8)).toBe(4);
    expect(distanciaCircular(3, 3, 1)).toBe(0);
  });
});
