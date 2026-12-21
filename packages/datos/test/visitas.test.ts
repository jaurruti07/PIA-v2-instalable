// Auditoría de visitas: esquema, contexto del navegador, registro (con un navegador simulado),
// resúmenes del panel, CSV, lista de lectores y lector REST (con fetch simulado).
import { describe, expect, it } from 'vitest';
import {
  CAMPOS_EVENTO, claveDia, coerceEvento, csvEventos, diaDeFecha, diferenciaAcceso, esEventoValido, fechaDeDia,
  fechaHoraGuatemala, numeroDeClave, numeroDia, puedeVerVisitas, recorridoSesion, resumirVisitas, rolVisitasEsperado,
  rutaSinIdioma, type EventoLeido
} from '../src/visitas';
import {
  campana, claseDispositivo, familiaNavegador, familiaSistema, hostReferente, limpiarCampana, medida, rutaLimpia
} from '../src/visitas/contexto';
import { crearLectorVisitas, crearRegistroVisitas } from '../src/visitas/firebase';
import { urlDia, type EntornoRegistro } from '../src/visitas/registro';

const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const UA_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0';
const UA_FIREFOX_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.1; rv:133.0) Gecko/20100101 Firefox/133.0';

const ID = 'AAAAAAAAAAAAAAAAAAAAAA';
const base = { tipo: 'vista', ts: 1_797_793_733_791, visitante: ID, sesion: ID, n: 1, ruta: '/es/vehiculos/', idioma: 'es' };

describe('esquema', () => {
  it('acepta un evento mínimo y rechaza campos de más o fuera de la lista', () => {
    expect(esEventoValido(base)).toBe(true);
    expect(esEventoValido({ ...base, ip: '1.2.3.4' })).toBe(false);
    expect(esEventoValido({ ...base, tipo: 'compra' })).toBe(false);
    expect(esEventoValido({ ...base, idioma: 'fr' })).toBe(false);
    expect(esEventoValido({ ...base, n: 0 })).toBe(false);
    expect(esEventoValido({ ...base, ruta: `/${'a'.repeat(130)}` })).toBe(false);
    expect(esEventoValido({ ...base, nuevo: 'sí' })).toBe(false);
    expect(esEventoValido(null)).toBe(false);
    expect(esEventoValido([])).toBe(false);
  });

  it('búsqueda y denuncia exigen placa y resultado', () => {
    expect(esEventoValido({ ...base, tipo: 'busqueda' })).toBe(false);
    expect(esEventoValido({ ...base, tipo: 'busqueda', placa: 'O-123ABC', resultado: 'encontrada' })).toBe(true);
    expect(esEventoValido({ ...base, tipo: 'denuncia', placa: 'o-123abc', resultado: 'encontrada' })).toBe(false);
  });

  it('sin ts para lo que envía el navegador', () => {
    const { ts: _ts, ...sin } = base;
    expect(esEventoValido(sin, { sinTs: true })).toBe(true);
    expect(esEventoValido(base, { sinTs: true })).toBe(false);
    expect(coerceEvento(sin)).toBeNull();
  });

  it('día en hora de Guatemala (UTC−6) y conversiones', () => {
    const medianocheUtc = Date.UTC(2026, 11, 21, 0, 0, 0); // 18:00 del 20 en Guatemala
    expect(fechaDeDia(numeroDia(medianocheUtc))).toBe('2026-12-20');
    expect(fechaDeDia(numeroDia(Date.UTC(2026, 11, 21, 6, 0, 0)))).toBe('2026-12-21');
    expect(claveDia(medianocheUtc)).toBe(`d${numeroDia(medianocheUtc)}`);
    expect(numeroDeClave('d20807')).toBe(20807);
    expect(numeroDeClave('20807')).toBeNull();
    expect(diaDeFecha('2026-12-20')).toBe(numeroDia(medianocheUtc));
    expect(diaDeFecha('20/12/2026')).toBeNull();
    expect(fechaHoraGuatemala(Date.UTC(2026, 11, 21, 0, 5, 9))).toBe('2026-12-20 18:05:09');
  });
});

describe('contexto del navegador (sin huella digital)', () => {
  it('familias de navegador y sistema, sin versión', () => {
    expect(familiaNavegador(UA_ANDROID)).toBe('chrome');
    expect(familiaNavegador(UA_IPHONE)).toBe('safari');
    expect(familiaNavegador(UA_EDGE)).toBe('edge');
    expect(familiaNavegador(UA_FIREFOX_MAC)).toBe('firefox');
    expect(familiaNavegador('curl/8')).toBe('otro');
    expect(familiaSistema(UA_ANDROID)).toBe('android');
    expect(familiaSistema(UA_IPHONE)).toBe('ios');
    expect(familiaSistema(UA_EDGE)).toBe('windows');
    expect(familiaSistema(UA_FIREFOX_MAC)).toBe('macos');
  });

  it('clase de dispositivo', () => {
    expect(claseDispositivo(UA_ANDROID, 412, true)).toBe('movil');
    expect(claseDispositivo(UA_IPHONE, 390, true)).toBe('movil');
    expect(claseDispositivo(UA_FIREFOX_MAC, 1440, false)).toBe('escritorio');
    expect(claseDispositivo('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605', 1024, true)).toBe('tableta');
    expect(claseDispositivo('x', 0, false)).toBe('desconocido');
  });

  it('procedencia: solo el nombre del servidor y nada si es el propio sitio', () => {
    expect(hostReferente('https://www.google.com/search?q=placa+O-123ABC', 'pia.gob.gt')).toBe('www.google.com');
    expect(hostReferente('https://pia.gob.gt/es/', 'pia.gob.gt')).toBeUndefined();
    expect(hostReferente('android-app://com.facebook', 'pia.gob.gt')).toBeUndefined();
    expect(hostReferente('', 'pia.gob.gt')).toBeUndefined();
  });

  it('campaña utm limpia y recortada', () => {
    expect(campana('?utm_source=Facebook&utm_medium=Social Pagado&utm_campaign=Placas%20Dic&x=1')).toEqual({ utm_fuente: 'facebook', utm_medio: 'social_pagado', utm_campana: 'placas_dic' });
    expect(limpiarCampana('Navidad Ñandú')).toBe('navidad_nandu');
    expect(limpiarCampana('<script>')).toBe('script');
    expect(limpiarCampana('a'.repeat(200))?.length).toBe(80);
    expect(campana('')).toEqual({});
  });

  it('medidas y ruta', () => {
    expect(medida(390.4, 844)).toBe('390x844');
    expect(medida(0, 10)).toBeUndefined();
    expect(rutaLimpia('/es/vehiculos/')).toBe('/es/vehiculos/');
    expect(rutaLimpia('/es/<x>/')).toBe('/es/_x_/');
  });
});

/** Navegador simulado: guarda lo enviado; `rechazar(dia)` decide qué días niega el «servidor». */
function navegador(o: Partial<EntornoRegistro> & { rechazar?: (url: string) => boolean } = {}) {
  const enviados: { url: string; cuerpo: Record<string, unknown> }[] = [];
  const balizas: { url: string; cuerpo: Record<string, unknown> }[] = [];
  const local = new Map<string, string>();
  const sesion = new Map<string, string>();
  let salir: () => void = () => undefined;
  let reloj = 0;
  let semilla = 0;
  const e: EntornoRegistro = {
    ahora: () => Date.UTC(2026, 11, 20, 18, 0, 0),
    reloj: () => reloj,
    aleatorio: (n) => new Uint8Array(n).fill(++semilla),
    local: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => { local.set(k, v); } },
    sesion: { getItem: (k) => sesion.get(k) ?? null, setItem: (k, v) => { sesion.set(k, v); } },
    enviar: (url, cuerpo) => {
      enviados.push({ url, cuerpo: JSON.parse(cuerpo) as Record<string, unknown> });
      return Promise.resolve(!(o.rechazar?.(url) ?? false));
    },
    baliza: (url, cuerpo) => { balizas.push({ url, cuerpo: JSON.parse(cuerpo) as Record<string, unknown> }); return true; },
    ua: UA_ANDROID,
    pantalla: { ancho: 412, alto: 915 },
    ventana: { ancho: 412, alto: 800 },
    tactil: true,
    zona: 'America/Guatemala',
    lengua: 'es-419',
    referente: 'https://www.facebook.com/',
    host: 'pia.gob.gt',
    busqueda: '?utm_source=facebook&utm_campaign=placas',
    alSalir: (f) => { salir = f; },
    alVolver: () => undefined,
    ...o
  };
  return { e, enviados, balizas, local, sesion, avanzar: (ms: number) => { reloj += ms; }, salir: () => salir() };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));
const CFG = { url: 'http://127.0.0.1:9000/', ns: 'demo-pia-default-rtdb' };

describe('registro (navegador simulado)', () => {
  it('sin base configurada o fuera del navegador no hace nada', () => {
    const n = navegador();
    crearRegistroVisitas(null, n.e).vista('/es/', 'es');
    crearRegistroVisitas(CFG, null).vista('/es/', 'es');
    expect(n.enviados).toEqual([]);
  });

  it('URL del día con espacio de nombres del emulador', () => {
    expect(urlDia(CFG, 'd20807')).toBe('http://127.0.0.1:9000/visitas/eventos/d20807.json?ns=demo-pia-default-rtdb');
    expect(urlDia({ url: 'https://x-default-rtdb.firebaseio.com' }, 'd1')).toBe('https://x-default-rtdb.firebaseio.com/visitas/eventos/d1.json');
  });

  it('vista con contexto, hora del servidor y procedencia solo en la primera página', async () => {
    const n = navegador();
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/', 'es');
    n.avanzar(5000);
    r.vista('/es/vehiculos/', 'es');
    await esperar();
    const [v1, s1, v2] = n.enviados.map((x) => x.cuerpo);
    expect(n.enviados[0]?.url).toContain(`/visitas/eventos/${claveDia(n.e.ahora())}.json`);
    expect(v1).toMatchObject({
      tipo: 'vista', n: 1, ruta: '/es/', idioma: 'es', nuevo: true, ts: { '.sv': 'timestamp' }, dispositivo: 'movil',
      navegador: 'chrome', sistema: 'android', pantalla: '412x915', ventana: '412x800', zona_horaria: 'America/Guatemala',
      lengua: 'es-419', referente: 'www.facebook.com', utm_fuente: 'facebook', utm_campana: 'placas'
    });
    expect(s1).toMatchObject({ tipo: 'salida', n: 2, ruta: '/es/', ms: 5000 });
    expect(v2).toMatchObject({ tipo: 'vista', n: 3, ruta: '/es/vehiculos/', ms_anterior: 5000 });
    expect(v2?.referente).toBeUndefined();
    expect(v2?.utm_fuente).toBeUndefined();
    expect(v1?.sesion).toBe(v2?.sesion);
    for (const x of n.enviados) {
      const { ts: _t, ...resto } = x.cuerpo;
      expect(esEventoValido(resto, { sinTs: true })).toBe(true);
      for (const k of Object.keys(x.cuerpo)) expect(CAMPOS_EVENTO).toContain(k);
    }
  });

  it('la misma página otra vez (efecto repetido) no cuenta otra vista', async () => {
    const n = navegador();
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/', 'es');
    r.vista('/es/', 'es');
    await esperar();
    expect(n.enviados).toHaveLength(1);
  });

  it('visitante recurrente: mismo visitante, otra sesión, nuevo = false', async () => {
    const n = navegador();
    crearRegistroVisitas(CFG, n.e).vista('/es/', 'es');
    const n2 = navegador();
    for (const [k, v] of n.local) n2.local.set(k, v);
    crearRegistroVisitas(CFG, n2.e).vista('/es/', 'es');
    await esperar();
    expect(n2.enviados[0]?.cuerpo).toMatchObject({ visitante: n.enviados[0]?.cuerpo.visitante, nuevo: false });
    expect(n2.enviados[0]?.cuerpo.sesion).not.toBe(n.enviados[0]?.cuerpo.sesion);
  });

  it('búsqueda, «Reportar» y canal: el canal lleva la placa en seguimiento', async () => {
    const n = navegador();
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/vehiculos/', 'es');
    r.evento('busqueda', { placa: 'O-999ZZZ', resultado: 'no_encontrada', origen: 'texto' });
    r.evento('denuncia', { placa: 'O-999ZZZ', resultado: 'no_encontrada' });
    expect(r.placaEnSeguimiento()).toBe('O-999ZZZ');
    r.evento('canal', { detalle: 'telefono', placa: r.placaEnSeguimiento() });
    await esperar();
    expect(n.enviados.map((x) => x.cuerpo.tipo)).toEqual(['vista', 'busqueda', 'denuncia', 'canal']);
    expect(n.enviados[3]?.cuerpo).toMatchObject({ detalle: 'telefono', placa: 'O-999ZZZ' });
  });

  it('no envía lo que las reglas rechazarían (texto libre como placa)', async () => {
    const n = navegador();
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/vehiculos/', 'es');
    r.evento('busqueda', { placa: 'mi nombre es Ana', resultado: 'encontrada' });
    await esperar();
    expect(n.enviados.map((x) => x.cuerpo.tipo)).toEqual(['vista']);
  });

  it('al salir de la página usa sendBeacon con el tiempo en la página', () => {
    const n = navegador();
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/', 'es');
    n.avanzar(42_000);
    n.salir();
    expect(n.balizas).toHaveLength(1);
    expect(n.balizas[0]?.cuerpo).toMatchObject({ tipo: 'salida', ms: 42_000, ruta: '/es/' });
  });

  it('clic que recarga la página: la salida sale en el clic (fetch), una sola vez, y la vista siguiente lleva ms_anterior', async () => {
    const n = navegador();
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/vehiculos/', 'es');
    n.avanzar(7000);
    r.salirAntesDeNavegar();
    r.salirAntesDeNavegar(); // dos oyentes o doble clic: no repite
    n.salir(); // pagehide de la navegación: ya no envía baliza
    await esperar();
    expect(n.balizas).toEqual([]);
    expect(n.enviados.map((x) => x.cuerpo)).toEqual([
      expect.objectContaining({ tipo: 'vista', n: 1 }),
      expect.objectContaining({ tipo: 'salida', n: 2, ruta: '/es/vehiculos/', ms: 7000 })
    ]);
    // La página nueva (otra instancia del registro en la misma pestaña) lleva el tiempo de la anterior.
    const r2 = crearRegistroVisitas(CFG, n.e);
    r2.vista('/es/canales-por-la-integridad/', 'es');
    await esperar();
    expect(n.enviados.at(-1)?.cuerpo).toMatchObject({ tipo: 'vista', n: 3, ms_anterior: 7000 });
  });

  it('si la navegación no ocurre, la página sigue registrando eventos', async () => {
    const n = navegador();
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/vehiculos/', 'es');
    r.salirAntesDeNavegar();
    r.evento('descarga', { detalle: 'pdf' });
    await esperar();
    expect(n.enviados.map((x) => x.cuerpo.tipo)).toEqual(['vista', 'salida', 'descarga']);
  });

  it('reloj del equipo corrido: reintenta con el día anterior y luego con el siguiente', async () => {
    const hoy = claveDia(Date.UTC(2026, 11, 20, 18, 0, 0));
    const ayer = `d${Number(hoy.slice(1)) - 1}`;
    const manana = `d${Number(hoy.slice(1)) + 1}`;
    const n = navegador({ rechazar: (url) => !url.includes(`/${manana}.json`) });
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/', 'es');
    await esperar(); await esperar(); await esperar();
    expect(n.enviados.map((x) => /\/(d\d+)\.json/.exec(x.url)?.[1])).toEqual([hoy, ayer, manana]);
    // La corrección que funcionó se usa primero en el siguiente evento.
    r.evento('idioma', { detalle: 'es:en' });
    await esperar();
    expect(n.enviados.at(-1)?.url).toContain(`/${manana}.json`);
  });

  it('base inalcanzable: un intento por evento, sin lanzar, y deja de enviar tras 3 fallos', async () => {
    const n = navegador();
    let intentos = 0;
    n.e.enviar = () => { intentos += 1; return Promise.reject(new TypeError('Failed to fetch')); };
    const r = crearRegistroVisitas(CFG, n.e);
    r.vista('/es/', 'es');
    await esperar();
    r.evento('idioma', { detalle: 'es:en' });
    await esperar();
    r.evento('descarga', { detalle: 'pdf' });
    await esperar();
    r.evento('descarga', { detalle: 'csv' });
    await esperar();
    expect(intentos).toBe(3);
  });

  it('almacenamiento bloqueado: sigue funcionando sin él', async () => {
    const n = navegador({ local: null, sesion: null });
    crearRegistroVisitas(CFG, n.e).vista('/es/', 'es');
    await esperar();
    expect(n.enviados).toHaveLength(1);
  });
});

function ev(p: Partial<EventoLeido> & Pick<EventoLeido, 'tipo' | 'sesion' | 'n'>): EventoLeido {
  // Clave única por sesión y número (como en la base: cada evento tiene la suya).
  return { id: `-${p.sesion.slice(0, 1)}${'A'.repeat(17)}${p.n}`, dia: 'd20807', ts: 1_797_793_000_000 + p.n * 1000, visitante: ID, ruta: '/es/', idioma: 'es', ...p };
}
const S1 = 'BBBBBBBBBBBBBBBBBBBBBB';
const S2 = 'CCCCCCCCCCCCCCCCCCCCCC';
const V2 = 'DDDDDDDDDDDDDDDDDDDDDD';

describe('resúmenes del panel', () => {
  const eventos: EventoLeido[] = [
    ev({ tipo: 'vista', sesion: S1, n: 1, nuevo: true, dispositivo: 'movil', navegador: 'chrome', sistema: 'android', referente: 'www.facebook.com', utm_fuente: 'facebook' }),
    ev({ tipo: 'salida', sesion: S1, n: 2, ms: 3000 }),
    ev({ tipo: 'vista', sesion: S1, n: 3, ruta: '/es/vehiculos/', nuevo: true, dispositivo: 'movil', navegador: 'chrome', sistema: 'android' }),
    ev({ tipo: 'busqueda', sesion: S1, n: 4, ruta: '/es/vehiculos/', placa: 'O-999ZZZ', resultado: 'no_encontrada', origen: 'texto' }),
    ev({ tipo: 'denuncia', sesion: S1, n: 5, ruta: '/es/vehiculos/', placa: 'O-999ZZZ', resultado: 'no_encontrada' }),
    ev({ tipo: 'canal', sesion: S1, n: 6, ruta: '/es/canales-por-la-integridad/', detalle: 'correo', placa: 'O-999ZZZ' }),
    ev({ tipo: 'vista', sesion: S2, visitante: V2, n: 1, ruta: '/en/vehiculos/', idioma: 'en', nuevo: false, dispositivo: 'escritorio', navegador: 'edge', sistema: 'windows' }),
    ev({ tipo: 'busqueda', sesion: S2, visitante: V2, n: 2, ruta: '/en/vehiculos/', placa: 'O-999ZZZ', resultado: 'no_encontrada', origen: 'escaner' }),
    ev({ tipo: 'busqueda', sesion: S2, visitante: V2, n: 3, ruta: '/en/vehiculos/', placa: 'P-123ABC', resultado: 'encontrada', origen: 'texto' }),
    ev({ tipo: 'descarga', sesion: S2, visitante: V2, n: 4, ruta: '/en/vehiculos/', detalle: 'pdf' })
  ];
  const r = resumirVisitas(eventos, 1_797_793_733_791);

  it('totales: vistas, sesiones, visitantes nuevos y recurrentes, hoy', () => {
    expect(r).toMatchObject({ eventos: 10, vistas: 3, sesiones: 2, visitantes: 2, nuevos: 1, recurrentes: 1, vistasHoy: 3, busquedas: 3, denuncias: 1 });
  });

  it('por página (sin idioma), con tiempo promedio', () => {
    expect(rutaSinIdioma('/es/vehiculos/')).toBe('/vehiculos/');
    expect(rutaSinIdioma('/es/')).toBe('/');
    expect(r.porPagina[0]).toMatchObject({ clave: '/vehiculos/', vistas: 2, sesiones: 2, msPromedio: null });
    expect(r.porPagina[1]).toMatchObject({ clave: '/', vistas: 1, msPromedio: 3000 });
  });

  it('procedencia, campaña, dispositivo e idioma', () => {
    // S1 (2 vistas) viene de Facebook; S2 (1 vista) no trae procedencia.
    expect(r.porReferente).toEqual([{ clave: 'www.facebook.com', vistas: 2, sesiones: 1 }, { clave: '', vistas: 1, sesiones: 1 }]);
    expect(r.porCampana[0]?.clave).toBe('facebook / — / —');
    expect(r.porDispositivo.map((c) => c.clave).sort()).toEqual(['escritorio', 'movil']);
    expect(r.porIdioma.map((c) => c.clave).sort()).toEqual(['en', 'es']);
  });

  it('placas más consultadas, con no encontradas', () => {
    expect(r.placas[0]).toMatchObject({ placa: 'O-999ZZZ', consultas: 2, sesiones: 2, noEncontrada: 2, encontrada: 0, ultimoResultado: 'no_encontrada' });
    expect(r.placas[1]).toMatchObject({ placa: 'P-123ABC', consultas: 1, encontrada: 1 });
  });

  it('placas con intención de denuncia y los canales abiertos después', () => {
    expect(r.placasDenunciadas).toEqual([expect.objectContaining({ placa: 'O-999ZZZ', clics: 1, sesiones: 1, canales: 1, vigilando: 0, resultado: 'no_encontrada' })]);
  });

  it('recorrido de una sesión, en orden', () => {
    expect(recorridoSesion([...eventos].reverse(), S1).map((e) => e.tipo)).toEqual(['vista', 'salida', 'vista', 'busqueda', 'denuncia', 'canal']);
    expect(r.sesionesLista.find((s) => s.sesion === S1)).toMatchObject({ eventos: 6, paginas: 2, nuevo: true, referente: 'www.facebook.com', placas: ['O-999ZZZ'] });
  });

  it('CSV con fecha de Guatemala, todas las columnas y protegido contra fórmulas', () => {
    const csv = csvEventos([eventos[0] as EventoLeido, { ...(eventos[9] as EventoLeido), detalle: '=cmd' }]);
    const lineas = csv.replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(lineas[0]).toContain('"fecha_guatemala","dia","ruta_evento","tipo"');
    expect(lineas).toHaveLength(3);
    expect(lineas[1]).toContain('"sí"');
    expect(lineas[2]).toContain(`"'=cmd"`);
  });

  it('sin eventos: ceros y listas vacías', () => {
    expect(resumirVisitas([], 0)).toMatchObject({ eventos: 0, vistas: 0, sesiones: 0, placas: [], porDia: [] });
  });
});

describe('lista de lectores', () => {
  const p = (uid: string, rol: string, modulos: string[] = [], estado = 'active') => ({ uid, rol, estado, modulos });

  it('administrador activo → admin; operador con «visits» → lector; «todos los módulos» NO incluye visitas', () => {
    expect(rolVisitasEsperado(p('a', 'admin'))).toBe('admin');
    expect(rolVisitasEsperado(p('b', 'data_operator', ['visits', 'vehiculos']))).toBe('lector');
    expect(rolVisitasEsperado(p('c', 'data_operator', []))).toBeNull();
    expect(rolVisitasEsperado(p('d', 'admin', [], 'inactive'))).toBeNull();
    expect(puedeVerVisitas(p('e', 'data_operator', ['vehiculos']))).toBe(false);
  });

  it('diferencia: pone, cambia y quita; nunca toca la entrada propia', () => {
    const actual = { a: 'admin', viejo: 'lector', yo: 'admin', b: 'admin' } as const;
    const d = diferenciaAcceso(actual, [p('a', 'admin'), p('b', 'data_operator', ['visits']), p('c', 'admin'), p('yo', 'admin', [], 'inactive')], 'yo');
    expect(d.poner).toEqual({ b: 'lector', c: 'admin' });
    expect(d.quitar).toEqual(['viejo']);
  });
});

describe('lector REST del panel (fetch simulado)', () => {
  function servidor(respuestas: Record<string, unknown>) {
    const pedidos: { url: string; metodo: string; cuerpo?: unknown }[] = [];
    const f = ((url: string, init?: RequestInit) => {
      const u = new URL(url);
      pedidos.push({ url, metodo: init?.method ?? 'GET', cuerpo: typeof init?.body === 'string' ? JSON.parse(init.body) as unknown : undefined });
      const datos = respuestas[u.pathname] ?? null;
      if (datos === 'negado') return Promise.resolve(new Response('{"error":"Permission denied"}', { status: 401 }));
      return Promise.resolve(new Response(JSON.stringify(datos), { status: 200 }));
    }) as typeof fetch;
    return { f, pedidos };
  }
  const opciones = (f: typeof fetch) => ({ rtdb: CFG, token: () => Promise.resolve('TOKEN'), uid: () => 'uidAdmin', fetch: f });

  it('sin base configurada lo dice', async () => {
    const l = crearLectorVisitas({ rtdb: null, token: () => Promise.resolve('t'), uid: () => 'u' });
    expect(l.configurada).toBe(false);
    await expect(l.miAcceso()).rejects.toMatchObject({ codigo: 'sin-configurar' });
  });

  it('lee los días con el token y el espacio de nombres, y descarta lo que no tiene la forma', async () => {
    const valido = { ...base };
    const s = servidor({ '/visitas/eventos/d20807.json': { '-AAAAAAAAAAAAAAAAAAA': valido, '-BBBBBBBBBBBBBBBBBBB': { ...valido, ip: 'x' }, malo: valido } });
    const avance: number[] = [];
    const r = await crearLectorVisitas(opciones(s.f)).leerDias(20806, 20807, { alAvanzar: (a) => avance.push(a.hechos) });
    expect(r.eventos).toEqual([{ ...valido, id: '-AAAAAAAAAAAAAAAAAAA', dia: 'd20807' }]);
    expect(r.bytes).toBeGreaterThan(0);
    expect(avance.sort()).toEqual([1, 2]);
    expect(s.pedidos[0]?.url).toMatch(/auth=TOKEN/);
    expect(s.pedidos[0]?.url).toMatch(/ns=demo-pia-default-rtdb/);
  });

  it('limita el rango a 92 días y traduce el 401 a «sin permiso»', async () => {
    const s = servidor({ '/visitas_acceso/uidAdmin.json': 'negado' });
    const l = crearLectorVisitas(opciones(s.f));
    await expect(l.leerDias(1, 100)).rejects.toMatchObject({ codigo: 'validacion' });
    await expect(l.miAcceso()).rejects.toMatchObject({ codigo: 'sin-permiso' });
  });

  it('depura solo los días anteriores al corte, en una escritura', async () => {
    const s = servidor({ '/visitas/eventos.json': { d20000: true, d20700: true, d20800: true, basura: true } });
    const borrados = await crearLectorVisitas(opciones(s.f)).purgarAntesDe(20777);
    expect(borrados).toEqual(['d20000', 'd20700']);
    // Cada día se borra junto con su marca de depuración (las reglas la exigen).
    expect(s.pedidos.at(-1)).toMatchObject({
      metodo: 'PATCH',
      cuerpo: {
        'eventos/d20000': null, 'eventos/d20700': null,
        'depuraciones/d20000': { por: 'uidAdmin', ts: { '.sv': 'timestamp' } }, 'depuraciones/d20700': { por: 'uidAdmin', ts: { '.sv': 'timestamp' } }
      }
    });
    expect(s.pedidos.at(-1)?.url).toContain('/visitas.json?');
  });

  it('lista las depuraciones registradas, la más reciente primero, y descarta lo que no tiene la forma', async () => {
    const s = servidor({ '/visitas/depuraciones.json': { d20000: { por: 'uidA', ts: 10 }, d20001: { por: 'uidB', ts: 20 }, basura: { por: 'x', ts: 1 }, d20002: { por: 3 } } });
    expect(await crearLectorVisitas(opciones(s.f)).depuraciones()).toEqual([{ dia: 'd20001', por: 'uidB', ts: 20 }, { dia: 'd20000', por: 'uidA', ts: 10 }]);
  });

  it('reconcilia la lista de lectores con los roles (sin tocar la propia)', async () => {
    const s = servidor({ '/visitas_acceso.json': { uidAdmin: { rol: 'admin' }, viejo: { rol: 'lector' } } });
    const r = await crearLectorVisitas(opciones(s.f)).reconciliarAcceso([
      { uid: 'uidAdmin', rol: 'admin', estado: 'active', modulos: [] },
      { uid: 'nuevo', rol: 'data_operator', estado: 'active', modulos: ['visits'] }
    ], 'uidAdmin');
    expect(r).toEqual({ puestos: 1, quitados: 1 });
    expect(s.pedidos.at(-1)).toMatchObject({ metodo: 'PATCH', cuerpo: { nuevo: { rol: 'lector', por: 'uidAdmin', ts: { '.sv': 'timestamp' } }, viejo: null } });
  });
});
