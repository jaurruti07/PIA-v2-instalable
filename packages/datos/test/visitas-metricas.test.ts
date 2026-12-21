// Cifras de la pantalla «Visitas» con un juego de eventos escrito a mano y los valores esperados
// calculados a mano (ver la tabla del comentario de cada prueba). Cubre lo que la prueba de aceptación
// encontró mal: visitantes que vuelven, vistas frente a sesiones en procedencia y equipos, tiempo en la
// página sin la salida (perdida al navegar) y sin contar dos veces, acciones, placas de ejemplo y CSV.
import { describe, expect, it } from 'vitest';
import { csvEventos, resumirVisitas, tiemposPorVista, type EventoLeido } from '../src/visitas';

const VA = 'AAAAAAAAAAAAAAAAAAAAAA'; // nuevo en S1 y vuelve en S2
const VB = 'BBBBBBBBBBBBBBBBBBBBBB'; // nuevo en S3
const VC = 'CCCCCCCCCCCCCCCCCCCCCC'; // ya había venido antes del rango (S4)
const S1 = 'S1SSSSSSSSSSSSSSSSSSSS';
const S2 = 'S2SSSSSSSSSSSSSSSSSSSS';
const S3 = 'S3SSSSSSSSSSSSSSSSSSSS';
const S4 = 'S4SSSSSSSSSSSSSSSSSSSS';
const T0 = 1_797_793_000_000; // 2026-12-20 en Guatemala (d20807)
const AHORA = T0 + 3_600_000;

const INICIO: Record<string, number> = { [S1]: 0, [S2]: 600_000, [S3]: 1_200_000, [S4]: 1_800_000 };
const DE: Record<string, string> = { [S1]: VA, [S2]: VA, [S3]: VB, [S4]: VC };

function e(sesion: string, n: number, tipo: EventoLeido['tipo'], ruta: string, extra: Partial<EventoLeido> = {}): EventoLeido {
  return {
    id: `-Nclave${sesion.slice(0, 2)}${String(n).padStart(2, '0')}AAAAAAAA`.slice(0, 20), dia: 'd20807',
    ts: T0 + (INICIO[sesion] ?? 0) + n * 1000, tipo, visitante: DE[sesion] ?? VA, sesion, n, ruta,
    idioma: ruta.startsWith('/en/') ? 'en' : 'es', ...extra
  };
}
const escritorio = { dispositivo: 'escritorio', navegador: 'chrome', sistema: 'macos' } as const;

/** El guion: dos visitantes nuevos (uno vuelve), uno que ya había venido; campaña; búsquedas; denuncia → canal; idioma. */
const EVENTOS: EventoLeido[] = [
  // S1 · VA primera visita, viene de Google. La salida de /vehiculos/ (n4) se perdió al navegar.
  e(S1, 1, 'vista', '/es/vehiculos/', { nuevo: true, ...escritorio, referente: 'www.google.com' }),
  e(S1, 2, 'busqueda', '/es/vehiculos/', { placa: 'O-111AAA', resultado: 'encontrada', origen: 'texto' }),
  e(S1, 3, 'busqueda', '/es/vehiculos/', { placa: 'P-222BBB', resultado: 'no_encontrada', origen: 'ejemplo' }),
  e(S1, 5, 'vista', '/es/directorio/', { nuevo: true, ...escritorio, ms_anterior: 10_000 }),
  e(S1, 6, 'salida', '/es/directorio/', { ms: 4000 }),
  e(S1, 7, 'vista', '/es/canales-por-la-integridad/', { nuevo: true, ...escritorio, ms_anterior: 4000 }),
  // S2 · VA vuelve por un enlace de campaña; consulta por voz, pulsa «Reportar» y abre el teléfono.
  e(S2, 1, 'vista', '/es/vehiculos/', { nuevo: false, ...escritorio, utm_fuente: 'uat3', utm_medio: 'email' }),
  e(S2, 2, 'busqueda', '/es/vehiculos/', { placa: 'O-111AAA', resultado: 'no_encontrada', origen: 'voz' }),
  e(S2, 3, 'denuncia', '/es/vehiculos/', { placa: 'O-111AAA', resultado: 'no_encontrada' }),
  e(S2, 4, 'salida', '/es/vehiculos/', { ms: 2000 }),
  e(S2, 5, 'vista', '/es/canales-por-la-integridad/', { nuevo: false, ...escritorio, ms_anterior: 2000 }),
  e(S2, 6, 'canal', '/es/canales-por-la-integridad/', { detalle: 'telefono', placa: 'O-111AAA' }),
  e(S2, 7, 'recorrido', '/es/canales-por-la-integridad/', { detalle: 'automatico' }),
  e(S2, 8, 'recorrido', '/es/canales-por-la-integridad/', { detalle: 'abierto' }),
  // S3 · VB primera visita en el teléfono; cambia a inglés.
  e(S3, 1, 'vista', '/es/vehiculos/', { nuevo: true, dispositivo: 'movil', navegador: 'safari', sistema: 'ios', referente: 'www.google.com' }),
  e(S3, 2, 'idioma', '/es/vehiculos/', { detalle: 'es:en' }),
  e(S3, 3, 'vista', '/en/vehiculos/', { nuevo: true, dispositivo: 'movil', navegador: 'safari', sistema: 'ios', ms_anterior: 6000 }),
  e(S3, 4, 'recorrido', '/en/vehiculos/', { detalle: 'automatico' }),
  // S4 · VC ya conocido; solo la portada, y su salida sí llegó.
  e(S4, 1, 'vista', '/es/', { nuevo: false, dispositivo: 'movil', navegador: 'chrome', sistema: 'android' }),
  e(S4, 2, 'salida', '/es/', { ms: 1000 })
];

const r = resumirVisitas([...EVENTOS].reverse(), AHORA);

describe('cifras de la pantalla Visitas (juego de eventos a mano)', () => {
  it('totales y visitantes nuevos / que volvieron', () => {
    // VA es nuevo (S1) y volvió (S2): cuenta en los dos. VB solo nuevo. VC solo volvió.
    expect(r).toMatchObject({
      eventos: 20, vistas: 8, sesiones: 4, visitantes: 3, nuevos: 2, recurrentes: 2, sesionesNuevas: 2, sesionesRegreso: 2,
      vistasHoy: 8, busquedas: 3, busquedasEjemplo: 1, denuncias: 1
    });
    expect(r.porDia).toEqual([{ dia: 'd20807', vistas: 8, sesiones: 4 }]);
  });

  it('visitantes: cuenta todos los identificadores distintos, también si cambia a mitad de una sesión', () => {
    // En S4 el navegador pierde su identificador (se borró el almacenamiento) y sigue con otro: son 4
    // identificadores en los datos crudos y 4 visitantes en el panel; nuevo/volvió sigue al de inicio.
    const VD = 'DDDDDDDDDDDDDDDDDDDDDD';
    const otro = resumirVisitas([...EVENTOS, e(S4, 3, 'vista', '/es/vehiculos/', { visitante: VD, nuevo: false, ms_anterior: 1000 })], AHORA);
    expect(new Set([...EVENTOS.map((x) => x.visitante), VD]).size).toBe(4);
    expect(otro).toMatchObject({ visitantes: 4, sesiones: 4, nuevos: 2, recurrentes: 2 });
  });

  it('tiempo por vista: la salida, o el ms_anterior de la vista siguiente, sin contar dos veces', () => {
    const t = tiemposPorVista(EVENTOS);
    const de = (s: string, n: number) => t.get(EVENTOS.find((x) => x.sesion === s && x.n === n)?.id ?? '');
    expect(de(S1, 1)).toBe(10_000); // salida perdida: ms_anterior de S1 n5
    expect(de(S1, 5)).toBe(4000); // salida n6 (no 4000 + 4000)
    expect(de(S1, 7)).toBeUndefined(); // última página de la sesión
    expect(de(S2, 1)).toBe(2000);
    expect(de(S3, 1)).toBe(6000); // cambio de idioma: otra vista
    expect(de(S4, 1)).toBe(1000); // solo la salida
    expect(t.size).toBe(5);
  });

  it('páginas más vistas con tiempo promedio de las vistas medidas', () => {
    expect(r.porPagina).toEqual([
      { clave: '/vehiculos/', vistas: 4, sesiones: 3, msPromedio: 6000, conTiempo: 3 }, // (10 000 + 2000 + 6000) / 3
      { clave: '/canales-por-la-integridad/', vistas: 2, sesiones: 2, msPromedio: null, conTiempo: 0 },
      { clave: '/', vistas: 1, sesiones: 1, msPromedio: 1000, conTiempo: 1 },
      { clave: '/directorio/', vistas: 1, sesiones: 1, msPromedio: 4000, conTiempo: 1 }
    ]);
  });

  it('procedencia y equipos: sesiones y vistas de esas sesiones', () => {
    expect(r.porReferente).toEqual([
      { clave: 'www.google.com', vistas: 5, sesiones: 2 }, // S1 (3) + S3 (2)
      { clave: '', vistas: 3, sesiones: 2 } // S2 (2) + S4 (1): sin procedencia
    ]);
    expect(r.porCampana).toEqual([{ clave: 'uat3 / email / —', vistas: 2, sesiones: 1 }]);
    expect(r.porDispositivo).toEqual([{ clave: 'escritorio', vistas: 5, sesiones: 2 }, { clave: 'movil', vistas: 3, sesiones: 2 }]);
    expect(r.porNavegador).toEqual([{ clave: 'chrome', vistas: 6, sesiones: 3 }, { clave: 'safari', vistas: 2, sesiones: 1 }]);
    expect(r.porSistema).toEqual([
      { clave: 'macos', vistas: 5, sesiones: 2 }, { clave: 'ios', vistas: 2, sesiones: 1 }, { clave: 'android', vistas: 1, sesiones: 1 }
    ]);
    expect(r.porIdioma).toEqual([{ clave: 'es', vistas: 7, sesiones: 4 }, { clave: 'en', vistas: 1, sesiones: 1 }]);
  });

  it('otras acciones: veces y sesiones; el recorrido automático aparte del abierto por la persona', () => {
    expect(r.porAccion).toEqual([
      { clave: 'recorrido:automatico', veces: 2, sesiones: 2 },
      { clave: 'canal:telefono', veces: 1, sesiones: 1 },
      { clave: 'denuncia', veces: 1, sesiones: 1 },
      { clave: 'idioma:es:en', veces: 1, sesiones: 1 },
      { clave: 'recorrido:abierto', veces: 1, sesiones: 1 }
    ]);
  });

  it('placas consultadas sin y con las de ejemplo, con su origen', () => {
    expect(r.placas).toEqual([expect.objectContaining({
      placa: 'O-111AAA', consultas: 2, sesiones: 2, encontrada: 1, noEncontrada: 1, error: 0,
      porOrigen: { texto: 1, voz: 1 }, ultimoResultado: 'no_encontrada'
    })]);
    expect(r.placasConEjemplos.map((p) => [p.placa, p.consultas, p.porOrigen])).toEqual([
      ['O-111AAA', 2, { texto: 1, voz: 1 }], ['P-222BBB', 1, { ejemplo: 1 }]
    ]);
    expect(r.placasDenunciadas).toEqual([expect.objectContaining({ placa: 'O-111AAA', clics: 1, sesiones: 1, canales: 1, vigilando: 0, resultado: 'no_encontrada' })]);
  });

  it('lista de sesiones con nuevo, procedencia y campaña', () => {
    expect(r.sesionesLista.map((s) => [s.sesion, s.visitante, s.nuevo, s.paginas, s.eventos, s.dispositivo, s.referente, s.campana, s.placas])).toEqual([
      [S4, VC, false, 1, 2, 'movil', '', '', []],
      [S3, VB, true, 2, 4, 'movil', 'www.google.com', '', []],
      [S2, VA, false, 2, 8, 'escritorio', '', 'uat3 / email / —', ['O-111AAA']],
      [S1, VA, true, 3, 6, 'escritorio', 'www.google.com', '', ['O-111AAA', 'P-222BBB']]
    ]);
  });

  it('CSV: la ruta del evento en lugar de la clave sola, sin apóstrofo; la protección sigue para el texto', () => {
    const csv = csvEventos([EVENTOS[0] as EventoLeido]).replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(csv[0]).toMatch(/^"fecha_guatemala","dia","ruta_evento","tipo"/);
    expect(csv[1]).toContain(`"visitas/eventos/d20807/${EVENTOS[0]?.id ?? ''}"`);
    expect(csv[1]).not.toContain(`"'-N`);
  });
});
