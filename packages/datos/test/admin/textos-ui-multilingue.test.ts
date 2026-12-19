// Paridad del port en TypeScript de textos del sitio, KPIs/imágenes de fondo y guía multilingüe con
// el modelo heredado (resultados congelados en ../oraculo-heredado.ts), equivalencia de los paquetes públicos con los datos
// semilla, catálogos generados al día y validación.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { heredado } from '../oraculo-heredado';
import { conjuntosExportacion } from '../../src/admin/conjuntos';
import {
  COLECCIONES, ErrorDatos, IDIOMAS_CANALES, MODULOS_TEXTOS, catalogoTextos, docsAMultilingue, docsATextos,
  docsAUiConfig, estadoImagen, estadoMultilingue, estadoTextos, estadoUiModulo, guiaPortalEfectiva,
  multilingueADocs, normalizarFondos, normalizarKpis, paqueteADoc, payloadTextos, textosADocs, traduccionVisible,
  uiConfigADocs, validarCambiosDiccionario, validarFondos, validarGuiaPortal, validarImagenSeccion,
  validarKpis, versionTexto
} from '../../src/admin';
import { mezclarGuiaPortal } from '../../src/guia-multilingue';
import { GUIA_PORTAL_PREDETERMINADA } from '../../src/admin/multilingue-predeterminados.generado';
import { coerceBundle } from '../../src/validacion';
import { ARCHIVOS, generar } from '../../../../scripts/admin/generar-catalogos-admin.mjs';

type Obj = Record<string, unknown>;

const semilla = (nombre: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../../../scripts/firebase/datos-iniciales/${nombre}.json`, import.meta.url), 'utf8'));

/** Mismos conjuntos que arma scripts/firebase/seed.mjs. */
const ds = {
  uiConfig: semilla('modules_ui_config'),
  texts: {
    portal: semilla('portal_texts'),
    directorio: semilla('module_texts_directorio'),
    tableros: semilla('module_texts_tableros'),
    canales: semilla('module_texts_canales'),
    riesgo: semilla('module_texts_riesgo')
  },
  multilingual: semilla('multilingual_guide')
};

/** Documentos que deja la semilla (datasetsToDocs del heredado). */
const docsSemilla = heredado('datasetsToDocs', ds) as { collection: string; id: string; data: Obj }[];
const docsDe = (col: string): Obj[] => docsSemilla.filter((d) => d.collection === col).map((d) => d.data);

function errorDe(fn: () => unknown): ErrorDatos {
  try { fn(); } catch (e) { if (e instanceof ErrorDatos) return e; throw e; }
  throw new Error('no lanzó ErrorDatos');
}

describe('catálogos generados', () => {
  it('están al día con apps/publico, la semilla y el optimizador (npm run catalogos:admin)', async () => {
    const generados: Record<string, string> = await generar();
    for (const ruta of [...Object.values<string>(ARCHIVOS), ...Object.keys(generados)]) {
      const enDisco = readFileSync(ruta, 'utf8');
      expect(enDisco, ruta).toBe(generados[ruta]);
    }
  });

  it('cada módulo de textos tiene las claves editables del sitio público y la marca solo en el portal', () => {
    for (const m of MODULOS_TEXTOS) {
      const claves = catalogoTextos(m).entradas.map((e) => e.clave);
      expect(new Set(claves).size).toBe(claves.length);
      expect(claves.includes('header.pia_abbr')).toBe(m === 'portal');
      expect(claves.some((k) => k.startsWith('footer.'))).toBe(true);
      for (const e of catalogoTextos(m).entradas) {
        expect(e.porDefecto.length).toBeGreaterThan(0);
        expect(e.maximo).toBeLessThanOrEqual(4000);
        expect(e.porDefecto.length).toBeLessThanOrEqual(e.maximo);
      }
    }
  });
});

describe('textos: paridad con el modelo heredado', () => {
  it.each(MODULOS_TEXTOS.map((m) => [m]))('textosADocs = siteTextsToDocs (%s)', (m) => {
    const t = (ds.texts as Record<string, unknown>)[m];
    expect(textosADocs(m, t as Obj)).toEqual(heredado('siteTextsToDocs', m, t));
  });

  it('docsATextos = docsToSiteTexts (semilla y casos raros)', () => {
    const docs = docsDe(COLECCIONES.siteTexts);
    expect(docsATextos(docs)).toEqual(heredado('docsToSiteTexts', docs));
    const raros = [
      { module_key: 'portal', text_key: 'b', text_value: 2, updated_at_iso: '2026-01-02', updated_by: 'x' },
      { module_key: 'portal', text_key: 'a', text_value: null, updated_at_iso: '2026-01-01', updated_by: 'y' },
      { module_key: 'otro', text_key: 'z', text_value: 'n' }
    ];
    expect(docsATextos(raros)).toEqual(heredado('docsToSiteTexts', raros));
  });

  it.each(MODULOS_TEXTOS.map((m) => [m]))('paquete texts_%s = buildBundlePayload', (m) => {
    expect(payloadTextos(m, docsDe(COLECCIONES.siteTexts))).toEqual(heredado('buildBundlePayload', `texts_${m}`, ds));
  });

  it('el paquete no lleva quién editó y las claves peligrosas no contaminan', () => {
    const docs = [
      { module_key: 'portal', text_key: '__proto__', text_value: 'x', updated_by: 'a@b.gt' },
      { module_key: 'portal', text_key: 'hero.title', text_value: 'Hola', updated_by: 'a@b.gt', updated_at_iso: '2026' }
    ];
    const t = docsATextos(docs);
    expect(Object.getPrototypeOf(t.portal.overrides)).toBe(Object.prototype);
    expect(Object.keys(t.portal.overrides)).toEqual(['hero.title']);
    const paquete = paqueteADoc('texts_portal', payloadTextos('portal', docs));
    expect(JSON.stringify(paquete.data)).not.toContain('a@b.gt');
    expect(textosADocs('portal', JSON.parse('{"overrides":{"__proto__":"x","k":"v"}}') as Obj).map((d) => d.data.text_key)).toEqual(['k']);
  });
});

describe('textos: estado', () => {
  it('texto actual, modificado y ediciones huérfanas', () => {
    const e = estadoTextos('portal', { overrides: { 'porque.lead_intro': 'Nuevo', 'vieja.clave': 'x' }, updatedAt: '', updatedBy: '' });
    const t = e.textos.find((x) => x.clave === 'porque.lead_intro')!;
    expect(t).toMatchObject({ actual: 'Nuevo', modificado: true, version: versionTexto('Nuevo') });
    expect(e.huerfanos.map((h) => h.clave)).toEqual(['vieja.clave']);
  });
});

describe('KPIs e imágenes: paridad con el modelo heredado', () => {
  it('uiConfigADocs = uiConfigToDocs (semilla y casos raros)', () => {
    expect(uiConfigADocs(ds.uiConfig as Obj)).toEqual(heredado('uiConfigToDocs', ds.uiConfig));
    const raro = {
      kpis: { canales: [{ id: 'x', modo: 'auto', autoKey: 'totalCanales', valor: null, orden: 900, requires_config_flag: 'f' }, null] },
      backgrounds: { riesgo: [{ url: '', activo: false }, {}] },
      sectionImages: { portal: { porqueExiste: { url: '/img/a.png' }, vacia: '' }, canales: '/img/b.png' },
      updatedBy: 'a@b.gt'
    };
    expect(uiConfigADocs(raro as never)).toEqual(heredado('uiConfigToDocs', raro));
  });

  it('paquete ui_config = buildBundlePayload y docsAUiConfig = docsToUiConfig', () => {
    const k = docsDe(COLECCIONES.uiKpis); const b = docsDe(COLECCIONES.uiBackgrounds); const s = docsDe(COLECCIONES.uiSectionImages);
    expect(docsAUiConfig(k, b, s)).toEqual(heredado('docsToUiConfig', k, b, s));
    expect(docsAUiConfig(k, b, s)).toEqual(heredado('buildBundlePayload', 'ui_config', ds));
  });

  it('el paquete no lleva updated_by de las imágenes de sección', () => {
    const docs = uiConfigADocs({ kpis: {}, backgrounds: {}, sectionImages: { portal: { porqueExiste: '/img/x.png' } }, updatedBy: 'a@b.gt' });
    expect(JSON.stringify(docs)).toContain('a@b.gt');
    const payload = docsAUiConfig([], [], docs.map((d) => d.data as Obj));
    expect(JSON.stringify(paqueteADoc('ui_config', payload).data)).not.toContain('a@b.gt');
  });
});

describe('KPIs e imágenes: imágenes y validación', () => {
  it('clasifica las imágenes como las verá el sitio público', () => {
    expect(estadoImagen('/img/riesgo.png')).toBe('publicada');
    expect(estadoImagen('/img/gestion-de-riesgo.png')).toBe('no-publicada');
    expect(estadoImagen('/uploads/backgrounds/a.png')).toBe('no-publicada');
    expect(estadoImagen('https://cnc.gob.gt/fondo.jpg')).toBe('externa');
    for (const mala of ['http://x.gt/a.png', 'javascript:alert(1)', '/img/../x.png', '/img/a b.png', 'https://u:p@x.gt/a.png', '//x.gt/a.png', '/img/a.svg', 'https://localhost/a.png']) {
      expect(estadoImagen(mala), mala).toBe('invalida');
    }
  });

  it('la semilla de Riesgo referencia una imagen no publicada: se conserva sin cambio, se rechaza si es nueva', () => {
    const e = estadoUiModulo('riesgo', docsDe(COLECCIONES.uiKpis).filter((d) => d.module_key === 'riesgo'),
      docsDe(COLECCIONES.uiBackgrounds).filter((d) => d.module_key === 'riesgo'), []);
    expect(e.fondos.map((f) => estadoImagen(f.url))).toContain('no-publicada');
    expect(validarFondos(e.fondos, e.fondos)).toHaveLength(e.fondos.length);
    const nuevo = [...e.fondos, { id: 99, url: '/img/gestion-de-riesgo.png', titulo: 'x', activo: true, orden: 9 }];
    expect(errorDe(() => validarFondos(nuevo, e.fondos)).campos?.['fondo.99.url']).toMatch(/No disponible/);
    expect(errorDe(() => validarFondos([], e.fondos)).message).toMatch(/al menos una/);
    expect(errorDe(() => validarImagenSeccion('portal', 'porqueExiste', '/img/gestion-de-riesgo.png', '/img/riesgo.png')).codigo).toBe('validacion');
    expect(validarImagenSeccion('portal', 'porqueExiste', 'https://cnc.gob.gt/a.jpg')).toBe('https://cnc.gob.gt/a.jpg');
  });

  it('KPIs: límites del panel heredado, autoKey del módulo y portal fuera', () => {
    const base = normalizarKpis('canales', undefined);
    expect(base.length).toBeGreaterThan(0);
    expect(validarKpis('canales', base)).toHaveLength(base.length);
    const malo = [{ ...base[0]!, titulo: 'x', modoValor: 'auto' as const, autoKey: 'totalOficio', icono: 'bad' }];
    const e = errorDe(() => validarKpis('canales', malo));
    const id = base[0]!.id;
    expect(Object.keys(e.campos ?? {}).sort()).toEqual([`kpi.${id}.autoKey`, `kpi.${id}.icono`, `kpi.${id}.titulo`]);
    expect(errorDe(() => validarKpis('portal', base)).message).toMatch(/Métricas/);
    expect(errorDe(() => validarKpis('canales', [{ ...base[0]!, titulo: '<b>x</b>' }])).campos?.[`kpi.${id}.titulo`]).toMatch(/texto plano/);
    expect(normalizarFondos('portal', undefined).length).toBeGreaterThan(0);
  });
});

describe('guía multilingüe: paridad con el modelo heredado', () => {
  it('multilingueADocs = multilingualToDocs y docsAMultilingue = docsToMultilingual', () => {
    expect(multilingueADocs(ds.multilingual as Obj)).toEqual(heredado('multilingualToDocs', ds.multilingual));
    const docs = docsDe(COLECCIONES.multilingualGuide);
    expect(docsAMultilingue(docs)).toEqual(heredado('docsToMultilingual', docs));
    expect(docsAMultilingue(docs)).toEqual(heredado('buildBundlePayload', 'multilingual', ds));
  });

  it('casos raros: claves largas, nulos y claves peligrosas', () => {
    const raro = JSON.parse(`{"i18n":{"en":{"${'x'.repeat(70)}":"y","n":null,"__proto__":"p","ok":"v"},"__proto__":{}},"updatedBy":"a@b.gt","sectionUpdatedAt":{"i18n":"2026"}}`) as Obj;
    // Única diferencia buscada: model.js crea un documento para el «idioma» __proto__; el port lo omite.
    const viejo = (heredado('multilingualToDocs', raro) as { data: Obj }[]).filter((d) => d.data.lang_key !== '__proto__');
    expect(multilingueADocs(raro)).toEqual(viejo);
    const payload = docsAMultilingue(multilingueADocs(raro).map((d) => d.data as unknown as Obj));
    expect(Object.keys(payload.i18n.en ?? {})).toEqual(['x'.repeat(64), 'ok']);
    expect(JSON.stringify(paqueteADoc('multilingual', payload).data)).not.toContain('a@b.gt');
  });

  it('el paquete regenerado pasa la validación del sitio público', () => {
    const payload = docsAMultilingue(docsDe(COLECCIONES.multilingualGuide));
    expect(coerceBundle('multilingual', payload)).not.toBeNull();
  });

  it('la guía de la portada por defecto es la del sitio público (mezclarGuiaPortal)', () => {
    const docs = docsDe(COLECCIONES.multilingualGuide);
    const e = estadoMultilingue(docs);
    const guardado = docsAMultilingue(docs).portal;
    const delSitio = mezclarGuiaPortal(GUIA_PORTAL_PREDETERMINADA as never, guardado);
    for (const [idioma, g] of Object.entries(delSitio)) {
      expect(guiaPortalEfectiva(idioma, null)).toEqual(GUIA_PORTAL_PREDETERMINADA[idioma]);
      expect(e.portal[idioma]?.guia).toEqual(g);
    }
    expect(Object.keys(e.portal)).toEqual(Object.keys(delSitio));
  });
});

describe('guía multilingüe: validación y traducciones visibles', () => {
  it('diccionario: término ≤ 64, sin HTML, traducción ≤ 300; quitar con null', () => {
    expect(validarCambiosDiccionario('en', [{ termino: ' Inicio ', traduccion: 'Home', base: null }])).toEqual([{ termino: 'Inicio', traduccion: 'Home', base: null }]);
    expect(validarCambiosDiccionario('en', [{ termino: 'Inicio', traduccion: null, base: 'Home' }])[0]?.traduccion).toBeNull();
    expect(errorDe(() => validarCambiosDiccionario('en', [{ termino: 'x'.repeat(65), traduccion: 'y', base: null }])).campos?.['x'.repeat(65)]).toMatch(/64/);
    expect(errorDe(() => validarCambiosDiccionario('en', [{ termino: '__proto__', traduccion: 'y', base: null }])).campos?.['(término no permitido)']).toBeTruthy();
    expect(errorDe(() => validarCambiosDiccionario('en', [{ termino: 'a', traduccion: '<i>b</i>', base: null }])).campos?.a).toMatch(/texto plano/);
    expect(errorDe(() => validarCambiosDiccionario('fr', [{ termino: 'a', traduccion: 'b', base: null }])).codigo).toBe('validacion');
    expect(IDIOMAS_CANALES).toContain('poqomchi');
  });

  it('guía de la portada: código de voz y campos obligatorios', () => {
    const g = guiaPortalEfectiva('en', null);
    expect(validarGuiaPortal('en', g)).toEqual(g);
    const e = errorDe(() => validarGuiaPortal('en', { ...g, ttsLang: 'english', modules: { ...g.modules, full: { title: '', text: 'x' } } }));
    expect(Object.keys(e.campos ?? {}).sort()).toEqual(['modules.full.title', 'ttsLang']);
  });

  it('traduccionVisible sigue la regla del sitio (resolverTexto)', () => {
    const entrada = { porDefecto: 'Inicio', traducciones: { en: 'Home' } };
    expect(traduccionVisible(entrada, 'Inicio', 'en', null)).toEqual({ idioma: 'en', fuente: 'catalogo', texto: 'Home' });
    expect(traduccionVisible(entrada, 'Portada', 'en', null)).toEqual({ idioma: 'en', fuente: 'catalogo-desactualizado', texto: 'Home' });
    expect(traduccionVisible(entrada, 'Portada', 'en', { Portada: 'Front page' })).toEqual({ idioma: 'en', fuente: 'diccionario', texto: 'Front page' });
    expect(traduccionVisible({ porDefecto: 'Hola', traducciones: {} }, 'Hola', 'kiche', null)).toEqual({ idioma: 'kiche', fuente: 'falta', texto: 'Hola' });
  });
});

describe('«Exportar todo»', () => {
  it('«Exportar todo» arma texts, uiConfig y multilingual igual que docsToDatasets', () => {
    const porColeccion: Record<string, Obj[]> = {};
    for (const d of docsSemilla) (porColeccion[d.collection] ??= []).push(d.data);
    const nuevo = conjuntosExportacion(porColeccion, ['texts', 'uiConfig', 'multilingual']);
    const viejo = heredado('docsToDatasets', porColeccion) as Obj;
    expect(nuevo).toEqual({ texts: viejo.texts, uiConfig: viejo.uiConfig, multilingual: viejo.multilingual });
  });
});
