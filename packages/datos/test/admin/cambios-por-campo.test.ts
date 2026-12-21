// Segunda ronda de pruebas de usuarios (N2, N3, valores): para CADA colección que escribe el panel
// (sus documentos reales de la semilla, los que arman los mismos conversores que usan los métodos de
// escritura de AdminData), cambiar UN campo —o un elemento dentro de una lista o un mapa— debe dejar en
// `cambios` una clave que lo nombre con antes ≠ después, y en `valores` exactamente ese campo con sus
// valores crudos (lo que comprueban las reglas).
import { apariencia } from '../../src/caracteres';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  calcularCambios, valoresCambiados, cambiosVerificados, cambiosEnTexto, etiquetaCampo, parVisible, valorCambioVisible,
  CLAVE_CAMPOS_OMITIDOS, ETIQUETAS_CAMPO, MAX_CAMPOS_CAMBIOS
} from '../../src/admin/auditoria';
import { conjuntosADocs, type ConjuntosJson } from '../../src/admin/conjuntos';
import { usuarioADoc } from '../../src/admin/modelo';
import { sobrescrituraADoc } from '../../src/admin/traducciones';

type Obj = Record<string, unknown>;

const semilla = (nombre: string, porDefecto: unknown): unknown => {
  try {
    return JSON.parse(readFileSync(new URL(`../../../../scripts/firebase/datos-iniciales/${nombre}`, import.meta.url), 'utf8'));
  } catch {
    return porDefecto;
  }
};

const ds = {
  canales: semilla('canales.json', []),
  directorio: semilla('directorio.json', []),
  tableros: semilla('tableros.json', []),
  riesgo: semilla('riesgo.json', { years: {}, riesgosFrecuentes: [] }),
  vehiculos: semilla('vehiculos-demo.json', { catalogInstituciones: [], vehicles: [] }),
  portal: semilla('portal.json', {}),
  pagesVisibility: semilla('pages_visibility.json', {}),
  canalesSettings: semilla('canales_settings.json', {}),
  uiConfig: semilla('modules_ui_config.json', {}),
  texts: {
    portal: semilla('portal_texts.json', {}), directorio: semilla('module_texts_directorio.json', {}),
    tableros: semilla('module_texts_tableros.json', {}), canales: semilla('module_texts_canales.json', {}),
    riesgo: semilla('module_texts_riesgo.json', {})
  },
  multilingual: semilla('multilingual_guide.json', {}),
  chatbotKnowledge: [],
  chatbotSettings: { enabled: false }
} as ConjuntosJson;

const IGNORADOS = new Set(['updatedAt', 'docId', 'updated_at_iso', 'updated_by', 'last_update', 'ultima_actualizacion', 'hash_es']);

// Un documento de muestra por colección (las que el panel escribe con bitácora).
const muestras = new Map<string, Obj>();
for (const d of conjuntosADocs(ds)) if (!muestras.has(d.collection) && d.collection !== 'published_data') muestras.set(d.collection, d.data);
muestras.set('pia_users_roles', usuarioADoc('uid_x', { email: 'a@b.test', displayName: 'Unidad A', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 3 }).data as unknown as Obj);
muestras.set('pia_textos_i18n', sobrescrituraADoc({ idioma: 'quc', espacio: 'comun', clave: 'hola', valor: 'Saqarik', estado: 'borrador', hashEs: 'abc' } as never, 'a@b.test', '2026-12-20T00:00:00.000Z'));

/** Cambia un valor «hoja»: el texto, el número o el booleano; en un contenedor, su primer escalar. */
function mutar(v: unknown): unknown {
  if (typeof v === 'string') return `${v}X`;
  if (typeof v === 'number') return v + 1;
  if (typeof v === 'boolean') return !v;
  if (v === null || v === undefined) return 'nuevo';
  if (Array.isArray(v)) {
    if (!v.length) return ['nuevo'];
    const [primero, ...resto] = v;
    return [mutar(primero), ...resto];
  }
  const o = v as Obj;
  const k = Object.keys(o)[0];
  return k === undefined ? { nuevo: 1 } : { ...o, [k]: mutar(o[k]) };
}

/** Quita las notas de diferencia («⟦posición …⟧») para comparar solo los valores. */
const sinNotas = (c: Record<string, [string | null, string | null]>) => Object.fromEntries(Object.entries(c).map(([k, [a, b]]) => [k, [a?.replace(/ ⟦[^⟧]*⟧/g, '') ?? null, b?.replace(/ ⟦[^⟧]*⟧/g, '') ?? null]]));

describe('cambios y valores de un solo campo, en cada colección del panel', () => {
  it('hay muestra de todas las colecciones con bitácora', () => {
    expect([...muestras.keys()].sort()).toEqual(expect.arrayContaining([
      'pia_canales_integridad', 'pia_canales_config', 'pia_directorio_acceso', 'pia_directorio_enlaces', 'pia_tableros_gobierno',
      'pia_riesgo_ciclos', 'pia_riesgo_instituciones', 'pia_riesgo_frecuentes', 'pia_vehiculos_instituciones',
      'pia_portal_metricas', 'pia_pages_visibility', 'pia_modules_ui_kpis', 'pia_multilingual_guide', 'pia_users_roles', 'pia_textos_i18n'
    ]));
  });

  for (const [coleccion, antes] of muestras) {
    for (const campo of Object.keys(antes).filter((k) => !IGNORADOS.has(k))) {
      it(`${coleccion} · ${campo}`, () => {
        const despues = { ...antes, [campo]: mutar(antes[campo]) };
        const cambios = calcularCambios([{ ruta: `${coleccion}/x`, antes, despues }]);
        const propias = Object.entries(cambios).filter(([k]) => k === campo || k.startsWith(`${campo}.`) || k.startsWith(`${campo} `));
        expect(propias.length, JSON.stringify(cambios)).toBeGreaterThan(0);
        expect(propias.every(([, [a, b]]) => a !== b), JSON.stringify(propias)).toBe(true);
        // Valores crudos: exactamente ese campo, como lo comparan las reglas.
        expect(valoresCambiados(antes, despues)).toEqual({ antes: { [campo]: antes[campo] }, despues: { [campo]: despues[campo] } });
      });
    }
  }
});

describe('contenedores: elemento por elemento (N2)', () => {
  const metricas = {
    metricas: [
      { id: 'm1', titulo: 'Denuncias', valor: 7, icono: 'fas fa-bell' },
      { id: 'm2', titulo: 'LUIS-Métrica prueba', valor: 7, icono: 'fas fa-car' }
    ]
  };

  it('7 → 8 de una métrica se ve con su nombre, no como un JSON recortado igual antes y después', () => {
    const despues = { metricas: [metricas.metricas[0], { ...metricas.metricas[1], valor: 8 }] };
    const c = calcularCambios([{ ruta: 'pia_portal_metricas/portal', antes: metricas, despues }]);
    expect(c['metricas «LUIS-Métrica prueba» (#m2) › valor']).toEqual(['7', '8']);
    expect(c.metricas?.[0]).not.toBe(c.metricas?.[1]);
    expect(Object.keys(c)).toHaveLength(2);
  });

  it('un elemento agregado o quitado se anota completo', () => {
    const nueva = { id: 'm3', titulo: 'Nueva', valor: 1 };
    const agregado = calcularCambios([{ ruta: 'c/x', antes: metricas, despues: { metricas: [...metricas.metricas, nueva] } }]);
    expect(agregado['metricas «Nueva» (#m3)']).toEqual([null, JSON.stringify(nueva)]);
    expect(agregado.metricas).toEqual(['2 elementos', '3 elementos']);
    const quitado = calcularCambios([{ ruta: 'c/x', antes: metricas, despues: { metricas: [metricas.metricas[0]] } }]);
    expect(quitado['metricas «LUIS-Métrica prueba» (#m2)']?.[1]).toBeNull();
  });

  it('un mapa (guía multilingüe, configuración) campo por campo, con su contenedor', () => {
    const c = calcularCambios([{ ruta: 'c/x', antes: { payload: { titulo: 'A', texto: 'B' } }, despues: { payload: { titulo: 'A', texto: 'C' } } }]);
    expect(sinNotas(c)['payload.texto']).toEqual(['B', 'C']);
    expect(c.payload).toEqual(['2 campos', '2 campos (con cambios, ver abajo)']);
  });

  it('el tope deja 60 campos + «(más campos)» = 61 (las reglas solo aceptan la marca así)', () => {
    const antes = Object.fromEntries(Array.from({ length: 70 }, (_, i) => [`c${i}`, 'a']));
    const despues = Object.fromEntries(Array.from({ length: 70 }, (_, i) => [`c${i}`, 'b']));
    const c = calcularCambios([{ ruta: 'c/x', antes, despues }]);
    expect(Object.keys(c)).toHaveLength(MAX_CAMPOS_CAMBIOS + 1);
    expect(c[CLAVE_CAMPOS_OMITIDOS]?.[0]).toMatch(/^10 campos más/);
  });
});

describe('cambiosVerificados: la bitácora muestra los valores comprobados, no los declarados', () => {
  it('un `cambios` que miente sobre el documento principal se reemplaza por `valores`', () => {
    const declarados = { correo: ['viejo@x.test', 'viejo@x.test'] as [string, string], 'crit_1 › cumple': ['true', 'false'] as [string, string] };
    const valores = { antes: { correo: 'viejo@x.test' }, despues: { correo: 'nuevo@x.test' } };
    const r = cambiosVerificados(declarados, valores, 'pia_canales_integridad/x');
    expect({ ...r, comprobados: sinNotas(r.comprobados) }).toEqual({
      comprobados: { correo: ['viejo@x.test', 'nuevo@x.test'] }, declarados: { 'crit_1 › cumple': ['true', 'false'] }
    });
  });

  it('m3: con la marca y 59 campos inventados, solo lo respaldado por `valores` sale como comprobado', () => {
    const inventados = Object.fromEntries(Array.from({ length: 59 }, (_, i) => [`campo_falso_${i}`, ['a', 'a'] as [string, string]]));
    const declarados = { correo: ['x', 'y'] as [string, string], ...inventados, [CLAVE_CAMPOS_OMITIDOS]: ['5 campos más', null] as [string, null] };
    const r = cambiosVerificados(declarados, { antes: { correo: 'x' }, despues: { correo: 'y' } }, 'pia_directorio_acceso/d');
    expect(Object.keys(r.comprobados)).toEqual(['correo']);
    expect(Object.keys(r.declarados)).toHaveLength(60);
    // Sin `valores` nada está comprobado.
    expect(cambiosVerificados(declarados, null, 'x/y').comprobados).toEqual({});
  });

  it('cuentas: nombre o dependencia y correo con antes/después (N3)', () => {
    const antes = usuarioADoc('u', { email: 'a@b.test', displayName: 'Unidad A', role: 'data_operator', modules: ['riesgo'], status: 'active', operatorIndex: 3 }, () => 't').data as unknown as Obj;
    const despues = { ...antes, display_name: 'Unidad B', email: 'c@b.test' };
    const c = calcularCambios([{ ruta: 'pia_users_roles/u', antes, despues }]);
    expect(sinNotas(c).display_name).toEqual(['Unidad A', 'Unidad B']);
    expect(sinNotas(c).email).toEqual(['a@b.test', 'c@b.test']);
  });
});

/** Nombres de campo de un documento, también dentro de mapas y listas de registros (hasta 3 niveles). */
function camposDe(v: unknown, out: Set<string>, nivel = 0): Set<string> {
  if (nivel > 3 || v === null || typeof v !== 'object') return out;
  if (Array.isArray(v)) { for (const e of v) camposDe(e, out, nivel + 1); return out; }
  for (const [k, x] of Object.entries(v as Obj)) {
    if (IGNORADOS.has(k)) continue;
    out.add(k);
    camposDe(x, out, nivel + 1);
  }
  return out;
}

describe('etiquetas: ningún campo conocido sale con su nombre interno (m4)', () => {
  // Contenidos libres: claves que son datos (textos por clave, idiomas, años), no campos.
  const LIBRES = new Set(['payload']);
  const campos = new Set<string>();
  for (const [coleccion, doc] of muestras) {
    for (const [k, v] of Object.entries(doc)) {
      if (IGNORADOS.has(k)) continue;
      campos.add(k);
      if (!LIBRES.has(k) && !(coleccion === 'pia_textos_i18n')) camposDe(v, campos);
    }
  }
  it.each([...campos].sort())('%s tiene nombre en palabras', (campo) => {
    expect(ETIQUETAS_CAMPO[campo], campo).toBeTruthy();
    expect(etiquetaCampo(campo)).not.toBe(campo);
  });

  it('elementos de una lista y subcampos: «Métricas de portada «…» (#id) › Valor», «Contenido › Título»', () => {
    expect(etiquetaCampo('metricas «Denuncias» (#3) › valor')).toBe('Métricas de portada «Denuncias» (#3) › Valor');
    expect(etiquetaCampo('payload.titulo')).toBe('Contenido › Título');
    expect(etiquetaCampo('display_name')).toBe('Nombre o dependencia');
    // Un id de documento queda igual (no es un campo).
    expect(etiquetaCampo('enlace_5_sol_1 › url')).toBe('enlace_5_sol_1 › Enlace');
    expect(etiquetaCampo('es.inicio.titulo › valor')).toBe('es.inicio.titulo › Valor');
  });
});

describe('antes y después nunca se ven iguales en un cambio real (R3-B1)', () => {
  const base = 'E'.repeat(288) + ' Calle principal, zona 1, frente al parque central. ' + 'F'.repeat(200);
  const casos: [string, unknown, unknown][] = [];
  // Texto largo: un carácter distinto en cada posición relevante, inserciones y borrados.
  for (const i of [0, 1, 150, 259, 287, 288, 289, 299, 300, 301, 400, base.length - 1]) {
    casos.push([`reemplazo en ${i}`, base, `${base.slice(0, i)}#${base.slice(i + 1)}`]);
    casos.push([`inserción en ${i}`, base, `${base.slice(0, i)}##${base.slice(i)}`]);
    casos.push([`borrado en ${i}`, base, `${base.slice(0, i)}${base.slice(i + 1)}`]);
  }
  casos.push(['solo cambia el largo', 'A'.repeat(700), 'A'.repeat(701)]);
  casos.push(['tramo distinto muy largo', 'A'.repeat(400) + 'B'.repeat(600), 'A'.repeat(400) + 'C'.repeat(600)]);
  casos.push(['lista larga', Array.from({ length: 80 }, (_, i) => `https://e.test/${i}`), [...Array.from({ length: 79 }, (_, i) => `https://e.test/${i}`), 'https://e.test/x']]);
  // Mismo texto, otro tipo.
  // R4-B1: letras de otro alfabeto que se ven iguales, invisibles y espacios, en textos cortos y largos.
  const ENGANOSOS = ['\u043E', '\u0430', '\u0435', '\u03BF', '\u200B', '\u200D', '\uFEFF', '\u00AD', '\u202E', '\u00A0', '\u202F', ' '];
  for (const [n, texto] of [['corto', 'Zona 1, Guatemala'], ['largo', base]] as const) {
    for (const ch of ENGANOSOS) {
      for (const i of [0, 5, Math.floor(texto.length / 2), texto.length]) {
        casos.push([`${n}: U+${ch.codePointAt(0)?.toString(16)} en ${i}`, texto, `${texto.slice(0, i)}${ch}${texto.slice(i)}`]);
      }
    }
    casos.push([`${n}: «o» latina → «о» cirílica`, texto.replace('o', 'x'), texto.replace('o', 'x').replace('a', '\u0430')]);
  }
  casos.push(['«Zona 1» → «Zona 1 »', 'Zona 1', 'Zona 1 '], ['NFC → NFD', 'Petén', 'Pete\u0301n']);
  casos.push(['número y texto', 1, '1'], ['sí/no y texto', true, 'true'], ['lista y texto', ['a'], '["a"]'], ['vacío y nada', '', null]);
  // Aleatorios (semilla fija).
  let semillaAzar = 7;
  const azar = (n: number) => { semillaAzar = (semillaAzar * 1103515245 + 12345) % 2147483648; return semillaAzar % n; };
  for (let k = 0; k < 300; k++) {
    const largo = 1 + azar(900);
    const a = Array.from({ length: largo }, () => 'abcAB '[azar(6)]).join('');
    const i = azar(largo);
    const b = azar(3) === 0 ? `${a.slice(0, i)}${ENGANOSOS[azar(ENGANOSOS.length)] ?? ''}${a.slice(i + azar(2))}`
      : azar(2) ? `${a.slice(0, i)}${'xyz'[azar(3)]}${a.slice(i + azar(3))}` : `${a.slice(0, i)}${a.slice(i + 1 + azar(5))}`;
    if (a !== b) casos.push([`azar ${k}`, a, b]);
  }

  it.each(casos)('%s', (_n, a, b) => {
    const [x, y] = parVisible(a, b);
    // Oráculo: lo que se VE (sin invisibles, letras parecidas leídas como latinas) es distinto.
    expect(apariencia(valorCambioVisible(x, 'antes'))).not.toBe(apariencia(valorCambioVisible(y, 'despues')));
    for (const t of [x, y]) if (t !== null) expect(t.length).toBeLessThanOrEqual(700);
    // También en la bitácora y en el CSV, por campo.
    const cambios = calcularCambios([{ ruta: 'pia_directorio_acceso/d', antes: { direccion: a }, despues: { direccion: b } }]);
    const filas = Object.values(cambios);
    expect(filas.some(([p, q]) => apariencia(valorCambioVisible(p, 'antes')) !== apariencia(valorCambioVisible(q, 'despues')))).toBe(true);
    const [linea] = cambiosEnTexto(cambios).split('; ');
    const [izq, der] = (linea ?? '').replace(/^[^:]+: /, '').split(' → ');
    expect(apariencia(izq ?? '')).not.toBe(apariencia(der ?? ''));
  });

  it('el extracto muestra el tramo distinto con contexto y el largo', () => {
    const [x, y] = parVisible(base, `${base.slice(0, 300)}ZONA 2${base.slice(306)}`);
    expect(x).toContain('caracteres iguales]…');
    expect(y).toContain('ZONA 2');
    expect(y).toMatch(/\(\d+ caracteres en total\) ⟦posición 301: /);
  });
});
