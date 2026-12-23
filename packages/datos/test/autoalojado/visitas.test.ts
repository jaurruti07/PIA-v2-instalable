// Lector de visitas del panel: bloques de días, avance, límites y descarte de lo que no tiene la forma.
import { describe, expect, it } from 'vitest';
import { crearClientePanel, crearLectorVisitasRest } from '../../src/autoalojado';
import { EVENTOS_MAXIMOS_CONSULTA } from '../../src/visitas';
import { error, json, servidorSimulado, type Respuesta } from './servidor-simulado';

const ID = 'AAAAAAAAAAAAAAAAAAAAAA';
const evento = { tipo: 'vista', ts: 1_797_793_733_791, visitante: ID, sesion: ID, n: 1, ruta: '/es/', idioma: 'es' };

function lector(rutas: Record<string, Respuesta | Respuesta[]>) {
  const s = servidorSimulado(rutas);
  return { s, l: crearLectorVisitasRest(crearClientePanel({ fetch: s.fetch })) };
}
const eventos = (desde: number, hasta: number, tras = '') => `GET /api/admin/visitas/eventos?desde=${desde}&hasta=${hasta}${tras && `&tras=${tras}`}`;
/** Página de `n` eventos del día `dia`. */
const pagina = (n: number, dia: string, siguiente: string | null) =>
  json({ eventos: Array.from({ length: n }, (_, i) => ({ ...evento, id: `${dia}-${i}`, dia })), siguiente });

describe('crearLectorVisitasRest', () => {
  it('lee por bloques de 7 días sin saltar ni repetir ninguno, con su avance', async () => {
    const { s, l } = lector({
      [eventos(20800, 20806)]: json({ eventos: [{ ...evento, id: '1', dia: 'd20800', ip: '10.0.0.7' }], siguiente: null }),
      [eventos(20807, 20813)]: json({ eventos: [{ ...evento, id: '2', dia: 'd20807', ip: null }], siguiente: null }),
      [eventos(20814, 20815)]: json({ eventos: [], siguiente: null })
    });
    const avance: number[] = [];
    const r = await l.leerDias(20800, 20815, { alAvanzar: (a) => { avance.push(a.hechos); expect(a.total).toBe(16); } });
    expect(s.pedidos).toHaveLength(3);
    expect(avance.at(-1)).toBe(16);
    expect(r.completa).toBe(true);
    expect(r.eventos.sort((a, b) => a.id.localeCompare(b.id))).toEqual([
      { ...evento, id: '1', dia: 'd20800', ip: '10.0.0.7' }, { ...evento, id: '2', dia: 'd20807' }
    ]);
  });

  it('descarta lo que no tiene la forma; sin la lista es un error, no «cero visitas»', async () => {
    const { l } = lector({
      [eventos(20807, 20807)]: [json({ eventos: [{ ...evento, id: '1', dia: 'd20807' }, { ...evento, id: '2', dia: '20807' }, { ...evento, dia: 'd20807' }, { ...evento, id: '3', dia: 'd20807', nombre: 'x' }, 7] }), json({})]
    });
    expect((await l.leerDias(20807, 20807)).eventos.map((e) => e.id)).toEqual(['1']);
    await expect(l.leerDias(20807, 20807)).rejects.toMatchObject({ codigo: 'interno' });
  });

  it('sigue las páginas de cada bloque hasta la última, sin perder ninguna', async () => {
    const { s, l } = lector({
      [eventos(20800, 20806)]: pagina(3, 'd20800', '20800.AAAAAAAAAAAAAAAAAAAA'),
      [eventos(20800, 20806, '20800.AAAAAAAAAAAAAAAAAAAA')]: pagina(2, 'd20803', '20803.BBBBBBBBBBBBBBBBBBBB'),
      [eventos(20800, 20806, '20803.BBBBBBBBBBBBBBBBBBBB')]: pagina(1, 'd20806', null),
      [eventos(20807, 20807)]: pagina(1, 'd20807', null)
    });
    const avance: number[] = [];
    const r = await l.leerDias(20800, 20807, { alAvanzar: (a) => avance.push(a.hechos) });
    expect(r.completa).toBe(true);
    expect(new Set(r.eventos.map((e) => e.id)).size).toBe(7);
    expect(s.pedidos).toHaveLength(4);
    // El bloque cuenta cuando se leyó entero, no con su primera página.
    expect(avance).toEqual([1, 8]);
  });

  it('una respuesta sin `siguiente` es la última; un cursor sin forma o que no avanza es un error', async () => {
    const { l } = lector({
      [eventos(20800, 20800)]: json({ eventos: [] }),
      [eventos(20801, 20801)]: json({ eventos: [], siguiente: 7 }),
      [eventos(20802, 20802)]: pagina(1, 'd20802', '20802.AAAAAAAAAAAAAAAAAAAA'),
      [eventos(20802, 20802, '20802.AAAAAAAAAAAAAAAAAAAA')]: pagina(1, 'd20802', '20802.AAAAAAAAAAAAAAAAAAAA')
    });
    expect(await l.leerDias(20800, 20800)).toEqual({ eventos: [], completa: true });
    await expect(l.leerDias(20801, 20801)).rejects.toMatchObject({ codigo: 'interno' });
    await expect(l.leerDias(20802, 20802)).rejects.toMatchObject({ codigo: 'interno' });
  });

  it('al llegar al máximo de eventos deja de pedir y dice que está incompleta', async () => {
    const mitad = EVENTOS_MAXIMOS_CONSULTA / 2;
    const { s, l } = lector({
      [eventos(20800, 20800)]: pagina(mitad, 'd20800', '20800.AAAAAAAAAAAAAAAAAAAA'),
      [eventos(20800, 20800, '20800.AAAAAAAAAAAAAAAAAAAA')]: [
        pagina(mitad, 'd20800', '20800.BBBBBBBBBBBBBBBBBBBB'), pagina(mitad, 'd20800', null)
      ]
    });
    const r = await l.leerDias(20800, 20800);
    expect([r.eventos.length, r.completa, s.pedidos.length]).toEqual([EVENTOS_MAXIMOS_CONSULTA, false, 2]);
    // Con justo el máximo y nada pendiente, está completa.
    const exacta = await l.leerDias(20800, 20800);
    expect([exacta.eventos.length, exacta.completa]).toEqual([EVENTOS_MAXIMOS_CONSULTA, true]);
  });

  it('también está incompleta si lo que faltó son días enteros', async () => {
    const { s, l } = lector({
      [eventos(1, 7)]: pagina(EVENTOS_MAXIMOS_CONSULTA, 'd20800', null),
      [eventos(8, 14)]: pagina(EVENTOS_MAXIMOS_CONSULTA, 'd20801', null)
    });
    expect((await l.leerDias(1, 21)).completa).toBe(false);
    expect(s.pedidos).toHaveLength(2);
  });

  it('un rango inválido o de más de 92 días no llega al servidor', async () => {
    const { s, l } = lector({});
    for (const [a, b] of [[1, 100], [5, 4], [1.5, 2]] as const) await expect(l.leerDias(a, b)).rejects.toMatchObject({ codigo: 'validacion' });
    expect(s.pedidos).toEqual([]);
  });

  it('cancelar corta la lectura', async () => {
    const corte = new AbortController();
    const { s, l } = lector({ [eventos(1, 7)]: () => { corte.abort(); return json({ eventos: [] }); } });
    s.poner(eventos(8, 14), json({ eventos: [] }));
    await expect(l.leerDias(1, 92, { senal: corte.signal })).rejects.toThrow();
    expect(s.pedidos.length).toBeLessThanOrEqual(2);
  });

  it('sin permiso: el mensaje del servidor', async () => {
    const { l } = lector({ 'GET /api/admin/visitas/dias': error(403, 'permiso', 'Su cuenta no tiene acceso a las visitas.') });
    await expect(l.diasGuardados()).rejects.toMatchObject({ codigo: 'permiso', message: 'Su cuenta no tiene acceso a las visitas.' });
  });

  it('días guardados, depuración y su registro', async () => {
    const { s, l } = lector({
      'GET /api/admin/visitas/dias': json({ dias: ['d20701', 'd20700', 'basura'] }),
      'POST /api/admin/visitas/depurar': json({ dias: ['d20001', 'd20000'] }),
      'GET /api/admin/visitas/depuraciones': json({ depuraciones: [{ dia: 'd20000', por: 'a', ts: 20 }, { dia: 'd20001', por: 'b', ts: 10 }, { dia: 'x', por: 'c', ts: 1 }] })
    });
    expect(await l.diasGuardados()).toEqual(['d20700', 'd20701']);
    expect(await l.purgarAntesDe(20777)).toEqual(['d20000', 'd20001']);
    expect(s.ultimo().cuerpo).toEqual({ antesDe: 20777 });
    expect((await l.depuraciones()).map((d) => d.dia)).toEqual(['d20001', 'd20000']);
  });
});
