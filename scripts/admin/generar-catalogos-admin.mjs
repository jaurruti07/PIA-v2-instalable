// Genera los catálogos que el panel nuevo (apps/admin) necesita del sitio público, SIN importar
// código entre aplicaciones: el panel lee archivos TypeScript generados en packages/datos/src/admin/.
//
//   node scripts/admin/generar-catalogos-admin.mjs           escribe los tres archivos
//   node scripts/admin/generar-catalogos-admin.mjs --revisar  falla si alguno está desactualizado
//
// Fuentes (la verdad es siempre el sitio público nuevo):
// - Claves y textos por defecto: `editables` de apps/publico/messages/es/<espacio>.json (los mismos
//   que lee useTextosEditables / useTextosSitio). Traducciones del catálogo: messages/<idioma>/.
// - Idiomas y su clave heredada: INFO_IDIOMAS de apps/publico/src/i18n/idiomas.ts.
// - Imágenes publicadas: IMAGENES de apps/publico/scripts/optimizar-imagenes.mjs (lista permitida
//   del optimizador; lo que no está ahí no existe en el sitio publicado).
// - Guía por voz de la portada por defecto: apps/publico/src/features/inicio/guia-portal.json.
// - Guía de Canales, diccionario e interfaz (KPIs/fondos) por defecto: la semilla
//   scripts/firebase/datos-iniciales/ (idéntica a los valores por defecto del panel heredado).
// - Solo metadatos para el operador (etiqueta, descripción, sección, largo máximo, multilínea): se
//   conservan los del archivo generado anterior (salieron de los catálogos del panel heredado, ya
//   borrado); una clave sin metadatos recibe valores neutros.
//
// test/admin/catalogos-generados.test.ts (en @pia/datos) vuelve a generar en memoria y falla si los
// archivos del repositorio no coinciden: así un cambio en un catálogo público no pasa sin regenerar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PUBLICO = path.join(RAIZ, 'apps', 'publico');
const DESTINO = path.join(RAIZ, 'packages', 'datos', 'src', 'admin');

export const ARCHIVOS = Object.freeze({
  textos: path.join(DESTINO, 'textos-catalogo.generado.ts'),
  ui: path.join(DESTINO, 'ui-config-predeterminados.generado.ts'),
  multilingue: path.join(DESTINO, 'multilingue-predeterminados.generado.ts')
});

/** Catálogos completos por idioma para «Textos e idiomas» (se cargan bajo demanda en el panel). */
export const DIR_I18N = path.join(DESTINO, 'i18n');
/** Espacios de los catálogos (ESPACIOS de apps/publico/src/i18n/catalogos.ts). */
const ESPACIOS_I18N = ['comun', 'vehiculos', 'escaner', 'exportar', 'tableros', 'riesgo', 'directorio', 'canales', 'inicio'];
/** Página de cada espacio, para la columna «Contexto». */
const PAGINA_DE_ESPACIO = {
  comun: 'Todas las páginas (encabezado, pie, menú, avisos)',
  inicio: 'Portada',
  vehiculos: 'Transparencia Vehicular',
  escaner: 'Transparencia Vehicular · escáner de placas',
  exportar: 'Exportaciones (PDF, Excel, CSV) de todas las páginas',
  directorio: 'Directorio Acceso al Ejecutivo',
  tableros: 'Tu Gobierno en Números',
  canales: 'Canales por la Integridad',
  riesgo: 'Riesgo en la Mira'
};
const MODULO_DE_ESPACIO_TEXTOS = { inicio: 'portal', comun: 'portal', directorio: 'directorio', tableros: 'tableros', canales: 'canales', riesgo: 'riesgo' };

/** Módulo de textos -> espacio del catálogo público con sus `editables`. */
const ESPACIO_DE_MODULO = { portal: 'inicio', directorio: 'directorio', tableros: 'tableros', canales: 'canales', riesgo: 'riesgo' };
/** Claves de `comun.editables` que solo se editan en el paquete del portal (marca del sitio). */
const SOLO_PORTAL = new Set(['header.pia_abbr', 'header.pia_name']);
/** Límite de las reglas de Firestore para text_value (isValidPiaSiteTexts). */
const MAX_REGLAS = 4000;

const MODULOS_TEXTOS = {
  portal: { titulo: 'Portal principal', ruta: '/' },
  directorio: { titulo: 'Directorio Acceso al Ejecutivo', ruta: '/directorio/' },
  tableros: { titulo: 'Tu Gobierno en Números', ruta: '/gobierno_en_numeros/' },
  canales: { titulo: 'Canales por la Integridad', ruta: '/canales-por-la-integridad/' },
  riesgo: { titulo: 'Riesgo en la Mira', ruta: '/riesgo/' }
};

function leerJson(ruta) {
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

function aplanar(obj, prefijo = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj ?? {})) {
    if (typeof v === 'string') out.push([`${prefijo}${k}`, v]);
    else if (v && typeof v === 'object') out.push(...aplanar(v, `${prefijo}${k}.`));
  }
  return out;
}

/** INFO_IDIOMAS de idiomas.ts: [{ codigo, nombre, claveHeredada }] en el orden de IDIOMAS. */
export function leerIdiomas() {
  const fuente = fs.readFileSync(path.join(PUBLICO, 'src', 'i18n', 'idiomas.ts'), 'utf8');
  const lista = [...fuente.matchAll(/^\s*([a-z]{2,3}): \{ nombre: (['"])(.*?)\2, claveHeredada: '([a-z]+)'/gm)]
    .map((m) => ({ codigo: m[1], nombre: m[3], claveHeredada: m[4] }));
  if (lista.length < 2 || lista[0].codigo !== 'es') throw new Error('No se pudo leer INFO_IDIOMAS de apps/publico/src/i18n/idiomas.ts');
  return lista;
}

function editables(idioma, espacio) {
  const ruta = path.join(PUBLICO, 'messages', idioma, `${espacio}.json`);
  if (!fs.existsSync(ruta)) return new Map();
  return new Map(aplanar(leerJson(ruta).editables ?? {}));
}

async function metadatosAnteriores() {
  if (!fs.existsSync(ARCHIVOS.textos)) return null;
  const fuente = fs.readFileSync(ARCHIVOS.textos, 'utf8');
  const m = /\/\* DATOS \*\/ (\{[\s\S]*\}) \/\* FIN \*\//.exec(fuente);
  if (!m) return null;
  const previo = JSON.parse(m[1]);
  const out = {};
  for (const [mod, def] of Object.entries(previo.modulos ?? {})) {
    out[mod] = {
      secciones: def.secciones.map((s) => ({ id: s.id, label: s.etiqueta, description: s.descripcion })),
      entradas: def.entradas.map((e) => ({ key: e.clave, section: e.seccion, label: e.etiqueta, description: e.descripcion, maxLength: e.maximo, multiline: e.multilinea }))
    };
  }
  return out;
}

function seccionDeClave(clave) {
  return clave.split('.')[0] ?? 'otros';
}

async function generarTextos(idiomas) {
  const meta = (await metadatosAnteriores()) ?? {};
  const comunEs = editables('es', 'comun');
  const otros = idiomas.filter((i) => i.codigo !== 'es');
  const comunOtros = Object.fromEntries(otros.map((i) => [i.codigo, editables(i.codigo, 'comun')]));
  const modulos = {};
  for (const [mod, espacio] of Object.entries(ESPACIO_DE_MODULO)) {
    const propiosEs = editables('es', espacio);
    const propiosOtros = Object.fromEntries(otros.map((i) => [i.codigo, editables(i.codigo, espacio)]));
    // Claves que el sitio público aplica desde este paquete: las de la página y las del encabezado y
    // pie (useTextosSitio), salvo la marca, que solo vive en texts_portal.
    const claves = new Map();
    for (const [k, v] of propiosEs) claves.set(k, { es: v, espacio });
    for (const [k, v] of comunEs) {
      if (mod !== 'portal' && SOLO_PORTAL.has(k)) continue;
      if (claves.has(k)) throw new Error(`La clave ${k} está en ${espacio}.editables y en comun.editables`);
      claves.set(k, { es: v, espacio: 'comun' });
    }
    const m = meta[mod] ?? { secciones: [], entradas: [] };
    const metaPorClave = new Map(m.entradas.map((e) => [e.key, e]));
    const orden = [...m.entradas.map((e) => e.key).filter((k) => claves.has(k)), ...[...claves.keys()].filter((k) => !metaPorClave.has(k)).sort()];
    const entradas = orden.map((clave) => {
      const { es, espacio: esp } = claves.get(clave);
      const e = metaPorClave.get(clave);
      const traducciones = {};
      for (const i of otros) {
        const fuente = esp === 'comun' ? comunOtros[i.codigo] : propiosOtros[i.codigo];
        const t = fuente.get(clave);
        if (typeof t === 'string' && t.trim() && t !== es) traducciones[i.claveHeredada] = t;
      }
      const maximo = Math.min(MAX_REGLAS, Math.max(Number(e?.maxLength) || 0, es.length, e ? 0 : Math.max(80, es.length * 2)));
      return {
        clave,
        seccion: e?.section || seccionDeClave(clave),
        etiqueta: e?.label || clave,
        descripcion: e?.description || '',
        porDefecto: es,
        maximo,
        multilinea: e ? Boolean(e.multiline) : es.length > 120,
        espacio: esp,
        traducciones
      };
    });
    const usadas = new Set(entradas.map((e) => e.seccion));
    const secciones = [
      ...m.secciones.filter((s) => usadas.has(s.id)).map((s) => ({ id: s.id, etiqueta: s.label, descripcion: s.description || '' })),
      ...[...usadas].filter((id) => !m.secciones.some((s) => s.id === id)).sort().map((id) => ({ id, etiqueta: id, descripcion: '' }))
    ];
    modulos[mod] = { ...MODULOS_TEXTOS[mod], secciones, entradas };
  }
  const datos = { idiomas, modulos };
  return [
    '// ARCHIVO GENERADO por scripts/admin/generar-catalogos-admin.mjs: no editar a mano.',
    '// Catálogo de textos editables del sitio público (apps/publico/messages/*/<espacio>.json, objeto',
    '// `editables`) por paquete texts_<módulo>, con los metadatos para el operador.',
    "import type { CatalogoTextosGenerado } from './textos';",
    '',
    `export const CATALOGO_TEXTOS: CatalogoTextosGenerado = /* DATOS */ ${JSON.stringify(datos, null, 1)} /* FIN */;`,
    ''
  ].join('\n');
}

async function generarUi() {
  const { IMAGENES } = await import(pathToFileURL(path.join(PUBLICO, 'scripts', 'optimizar-imagenes.mjs')).href);
  const publicadas = Object.keys(IMAGENES).sort().map((n) => `/img/${n}`);
  const semilla = leerJson(path.join(RAIZ, 'scripts', 'firebase', 'datos-iniciales', 'modules_ui_config.json'));
  const predeterminada = { backgrounds: semilla.backgrounds ?? {}, sectionImages: semilla.sectionImages ?? {}, kpis: semilla.kpis ?? {} };
  return [
    '// ARCHIVO GENERADO por scripts/admin/generar-catalogos-admin.mjs: no editar a mano.',
    '// IMAGENES_PUBLICADAS: rutas que el sitio público publica (lista IMAGENES de',
    '// apps/publico/scripts/optimizar-imagenes.mjs). UI_PREDETERMINADA: KPIs, fondos e imagen de sección',
    '// por defecto (scripts/firebase/datos-iniciales/modules_ui_config.json, igual que el panel heredado).',
    "import type { UiConfigJson } from './ui-config';",
    '',
    `export const IMAGENES_PUBLICADAS: readonly string[] = ${JSON.stringify(publicadas, null, 1)};`,
    '',
    `export const UI_PREDETERMINADA: UiConfigJson = ${JSON.stringify(predeterminada, null, 1)};`,
    ''
  ].join('\n');
}

async function generarMultilingue() {
  const portal = leerJson(path.join(PUBLICO, 'src', 'features', 'inicio', 'guia-portal.json'));
  const semilla = leerJson(path.join(RAIZ, 'scripts', 'firebase', 'datos-iniciales', 'multilingual_guide.json'));
  return [
    '// ARCHIVO GENERADO por scripts/admin/generar-catalogos-admin.mjs: no editar a mano.',
    '// Valores por defecto de la guía multilingüe: la guía por voz de la portada es la del sitio público',
    '// (apps/publico/src/features/inicio/guia-portal.json); la guía de Canales y el diccionario son los',
    '// de la semilla (scripts/firebase/datos-iniciales/multilingual_guide.json).',
    "import type { DiccionarioPorIdioma, GuiaCanalesPorIdioma, GuiaPortalPorIdioma } from './multilingue';",
    '',
    `export const GUIA_PORTAL_PREDETERMINADA: GuiaPortalPorIdioma = ${JSON.stringify(portal, null, 1)};`,
    '',
    `export const GUIA_CANALES_PREDETERMINADA: GuiaCanalesPorIdioma = ${JSON.stringify(semilla.canales ?? {}, null, 1)};`,
    '',
    `export const DICCIONARIO_PREDETERMINADO: DiccionarioPorIdioma = ${JSON.stringify(semilla.i18n ?? {}, null, 1)};`,
    ''
  ].join('\n');
}

function catalogoPlano(idioma) {
  const out = {};
  for (const e of ESPACIOS_I18N) {
    const ruta = path.join(PUBLICO, 'messages', idioma, `${e}.json`);
    out[e] = fs.existsSync(ruta) ? Object.fromEntries(aplanar(leerJson(ruta))) : {};
  }
  return out;
}

function estadoCatalogo(idioma) {
  const ruta = path.join(PUBLICO, 'messages', idioma, '_estado.json');
  return fs.existsSync(ruta) ? leerJson(ruta) : { origen: 'automatica', revisado: false, avisoPublico: true };
}

/**
 * Nombre legible de las partes de una clave (la pantalla Textos no muestra «ficha» ni «pwa › guia»).
 * Lo que no está aquí se escribe separando palabras («riesgosFrecuentes» → «Riesgos frecuentes»).
 */
const PARTES_LEGIBLES = {
  accesibilidad: 'Menú de accesibilidad', acciones: 'Botones de acción', ajuste: 'Ajustes', archivos: 'Archivos',
  auditoria: 'Auditoría', avisoTraduccion: 'Aviso de traducción preliminar', busqueda: 'Búsqueda', camara: 'Escáner de placas',
  catalogo: 'Catálogo (lista completa)', cerrar: 'Cerrar', cgc: 'Contraloría (CGC)', cinta: 'Cinta de indicadores',
  columnas: 'Columnas', compartir: 'Compartir', comun: 'Textos comunes de la página', confirmar: 'Confirmación',
  contadores: 'Contadores', criterios: 'Criterios', cumplimiento: 'Cumplimiento', datos: 'Datos',
  definiciones: 'Definiciones', denuncia: 'Denuncia', descripcion: 'Descripción', detalle: 'Detalle', error: 'Error',
  errores: 'Errores', estado: 'Estado', estados: 'Estados', exportar: 'Descargas (Excel, PDF)', faq: 'Preguntas frecuentes',
  ficha: 'Ficha de la institución (ventana de detalle)', fichaPdf: 'Ficha en PDF', filtros: 'Filtros', forma: 'Formulario',
  glosario: 'Glosario', grafica: 'Gráfica', heroe: 'Cabecera de la página', hojas: 'Hojas', idioma: 'Idioma',
  imagenes: 'Imágenes', indicadores: 'Indicadores', kpi: 'Cifra', legal: 'Aviso legal', leyenda: 'Leyenda', lista: 'Vista de lista',
  listado: 'Listado', menu: 'Menú', modo: 'Modo', niveles: 'Niveles', nivel: 'Nivel', paginacion: 'Paginación', paginas: 'Páginas',
  pasos: 'Pasos', pie: 'Pie de página', privacidad: 'Aviso de privacidad', pwa: 'Aplicación instalable',
  recoleccion: 'Recolección de datos', recorrido: 'Recorrido guiado', resultado: 'Resultado de la búsqueda',
  resultados: 'Resultados', riesgosFrecuentes: 'Riesgos frecuentes', sinConexion: 'Sin conexión', sinDatos: 'Sin datos',
  sitio: 'Todo el sitio', sobre: 'Acerca de', tablero: 'Tablero', tarjeta: 'Tarjetas', tema: 'Tema de colores',
  tipos: 'Tipos', titulo: 'Título', ui: 'Pantalla principal', vigilando: 'Vigilancia', visor: 'Visor', vista: 'Vista', voz: 'Guía por voz'
};
const parteLegible = (p) => PARTES_LEGIBLES[p]
  ?? (p.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase()));

/** Contexto legible de cada clave: página + etiqueta del panel (textos editables) o parte de la página. */
async function contextos(catEs) {
  const meta = (await metadatosAnteriores()) ?? {};
  const etiquetas = new Map();
  for (const [mod, def] of Object.entries(meta)) {
    for (const e of def.entradas ?? []) etiquetas.set(`${mod}:${e.key}`, [e.label, e.description].filter(Boolean).join(': '));
  }
  const out = {};
  for (const [espacio, textos] of Object.entries(catEs)) {
    out[espacio] = {};
    for (const clave of Object.keys(textos)) {
      const partes = clave.split('.');
      let detalle = '';
      if (partes[0] === 'editables') {
        const k = partes.slice(1).join('.');
        detalle = etiquetas.get(`${MODULO_DE_ESPACIO_TEXTOS[espacio] ?? ''}:${k}`) ?? etiquetas.get(`portal:${k}`) ?? '';
      }
      if (partes[0] === 'meta') detalle = 'Título o descripción de la página (pestaña del navegador y buscadores)';
      const seccion = (partes.length > 1 ? partes.slice(0, -1) : partes).map(parteLegible).join(' › ');
      out[espacio][clave] = `${PAGINA_DE_ESPACIO[espacio] ?? espacio} · ${detalle || seccion}`;
    }
  }
  return out;
}

async function generarI18n(idiomas) {
  const archivos = {};
  const catEs = catalogoPlano('es');
  const ctx = await contextos(catEs);
  for (const { codigo } of idiomas) {
    const cat = codigo === 'es' ? catEs : catalogoPlano(codigo);
    const lineas = [
      '// ARCHIVO GENERADO por scripts/admin/generar-catalogos-admin.mjs: no editar a mano.',
      `// Catálogo estático completo del idioma «${codigo}» (apps/publico/messages/${codigo}/*.json, claves con puntos)`,
      `// y su estado (_estado.json). El panel lo carga bajo demanda (cargarCatalogoTextos).`,
      "import type { CatalogoIdiomaGenerado } from '../traducciones';",
      '',
      `export const CATALOGO: CatalogoIdiomaGenerado = ${JSON.stringify({ idioma: codigo, estado: estadoCatalogo(codigo), textos: cat, ...(codigo === 'es' ? { contextos: ctx } : {}) }, null, 1)};`,
      ''
    ];
    archivos[path.join(DIR_I18N, `${codigo}.generado.ts`)] = lineas.join('\n');
  }
  return archivos;
}

/** Contenido de los archivos generados (sin escribir). */
export async function generar() {
  const idiomas = leerIdiomas();
  return {
    [ARCHIVOS.textos]: await generarTextos(idiomas),
    [ARCHIVOS.ui]: await generarUi(),
    [ARCHIVOS.multilingue]: await generarMultilingue(),
    ...(await generarI18n(idiomas))
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const archivos = await generar();
  const revisar = process.argv.includes('--revisar');
  let desactualizados = 0;
  fs.mkdirSync(DIR_I18N, { recursive: true });
  for (const [ruta, contenido] of Object.entries(archivos)) {
    const actual = fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : '';
    if (actual === contenido) continue;
    if (revisar) {
      desactualizados += 1;
      console.error(`Desactualizado: ${path.relative(RAIZ, ruta)}`);
    } else {
      fs.writeFileSync(ruta, contenido);
      console.log(`Escrito: ${path.relative(RAIZ, ruta)}`);
    }
  }
  if (desactualizados) {
    console.error('Ejecute: node scripts/admin/generar-catalogos-admin.mjs');
    process.exit(1);
  }
}
