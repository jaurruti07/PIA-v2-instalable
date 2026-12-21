// Cada prefijo de placa de la flota cargada se puede consultar, en el sitio público y en el panel.
//
// La lista de prefijos sale de ./fixtures/prefijos-flota.json (resumen de salida/vehiculos_publicos.json;
// la prueba no lee el archivo de la flota). Para cada placa de ejemplo se recorre el camino real:
// 1. el cargador (scripts/firebase/cargar-vehiculos.mjs) solo acepta placas con normalizePlate(p) === p
//    y les da el id de vehiculoADoc (`veh_<placa>`);
// 2. el sitio público (BusquedaPlaca.tsx: formatPlateInput -> normalizePlate -> getVehicleByPlate) lee
//    con el motor Firebase real (createFirebasePortalData), con Firestore simulado en memoria;
// 3. el panel (busquedaPlaca) arma la consulta con tipo (rango de ids) o sin tipo (`in` sobre ids).
import type * as FirestoreLite from 'firebase/firestore/lite';
import { describe, expect, it, vi } from 'vitest';
import prefijosFlota from './fixtures/prefijos-flota.json';

const memoria = vi.hoisted(() => ({ docs: new Map<string, unknown>(), lecturas: [] as string[] }));

vi.mock('firebase/firestore/lite', async (original) => {
  const real = await original<typeof FirestoreLite>();
  return {
    ...real,
    getFirestore: () => ({}),
    connectFirestoreEmulator: () => undefined,
    doc: (_db: unknown, ...partes: string[]) => ({ path: partes.join('/') }),
    getDoc: (ref: { path: string }) => {
      memoria.lecturas.push(ref.path);
      const data = memoria.docs.get(ref.path);
      return Promise.resolve({ exists: () => data !== undefined, data: () => data });
    }
  };
});

const { formatPlateInput, normalizePlate, plateCandidates, TIPOS_PLACA_CATALOGADOS, TIPOS_PLACA_CONOCIDOS, TIPOS_PLACA_NO_CATALOGADOS } =
  await import('../src/placa');
const { createFirebasePortalData } = await import('../src/firebase');
const { COLECCIONES, MAX_PLACAS_SIN_TIPO, TIPOS_PLACA, busquedaPlaca, vehiculoADoc } = await import('../src/admin');

const PREFIJOS: Record<string, { cantidad: number; ejemplos: string[] }> = prefijosFlota.prefijos;
const EJEMPLOS = Object.entries(PREFIJOS).flatMap(([tipo, p]) => p.ejemplos.map((placa) => [tipo, placa] as const));

/** Documento que escribiría el cargador para esa placa (sin institución vinculada). */
function docDelCargador(placa: string) {
  const d = vehiculoADoc({ plate: placa, plateType: placa.split('-')[0], department: 'Institución de prueba', fk_institucion_doc_id: '' });
  if (!d) throw new Error(`vehiculoADoc rechazó ${placa}`);
  return d;
}

/** Lo que hace la página pública con lo que escribe la persona (BusquedaPlaca.tsx). */
async function consultaPublica(entrada: string) {
  memoria.lecturas.length = 0;
  const datos = createFirebasePortalData(
    { firebaseConfig: { projectId: 'demo-pia', apiKey: 'demo' }, emulator: false, appName: `prueba-${Math.random()}` },
    { storage: null }
  );
  const placa = normalizePlate(formatPlateInput(entrada));
  const vehiculo = placa ? await datos.getVehicleByPlate(placa) : null;
  return { vehiculo, lecturas: [...memoria.lecturas] };
}

/** Formas en que una persona puede escribir la placa: tal cual, sin guion, en minúsculas, con espacios. */
function formasDeEscribir(placa: string): string[] {
  const [tipo = '', numero = ''] = placa.split('-');
  return [placa, `${tipo}${numero}`, placa.toLowerCase(), `${tipo.toLowerCase()} ${numero.toLowerCase()}`];
}

describe('prefijos de la flota cargada', () => {
  it('la muestra cubre la flota y los 8 prefijos conocidos hoy', () => {
    expect(Object.values(PREFIJOS).reduce((n, p) => n + p.cantidad, 0)).toBe(prefijosFlota.total);
    expect(Object.keys(PREFIJOS).sort()).toEqual(['C', 'E', 'M', 'MI', 'MO', 'O', 'P', 'PO']);
  });

  it('cada prefijo de la flota está en TIPOS_PLACA_CONOCIDOS (si no, la búsqueda del panel sin tipo no lo encuentra)', () => {
    const faltan = Object.keys(PREFIJOS).filter((t) => !TIPOS_PLACA_CONOCIDOS.includes(t));
    expect(faltan).toEqual([]);
  });

  it('los no catalogados son solo prefijos que existen en la flota, y no repiten a los catalogados', () => {
    for (const t of TIPOS_PLACA_NO_CATALOGADOS) {
      expect(PREFIJOS[t]?.cantidad ?? 0).toBeGreaterThan(0);
      expect((TIPOS_PLACA_CATALOGADOS as readonly string[]).includes(t)).toBe(false);
    }
    expect(new Set(TIPOS_PLACA_CONOCIDOS).size).toBe(TIPOS_PLACA_CONOCIDOS.length);
  });

  it('el formulario del panel ofrece los mismos tipos; los no catalogados se rotulan sin inventar significado', () => {
    expect(TIPOS_PLACA.map((t) => t.codigo)).toEqual([...TIPOS_PLACA_CONOCIDOS]);
    expect(TIPOS_PLACA.find((t) => t.codigo === 'E')?.etiqueta).toBe('E (tipo no catalogado)');
    expect(TIPOS_PLACA.find((t) => t.codigo === 'PO')?.etiqueta).toBe('PO (tipo no catalogado)');
    expect(TIPOS_PLACA.find((t) => t.codigo === 'O')?.etiqueta).toBe('Oficial (O)');
    for (const t of TIPOS_PLACA) expect(t.etiqueta).toMatch(new RegExp(`\\(${t.codigo}\\)|^${t.codigo} \\(tipo no catalogado\\)$`));
  });
});

describe.each(EJEMPLOS)('placa %s: %s', (_tipo, placa) => {
  it('el cargador la acepta tal cual y le da el id veh_<placa>', () => {
    expect(normalizePlate(placa)).toBe(placa);
    const d = docDelCargador(placa);
    expect(d.collection).toBe(COLECCIONES.vehiculos);
    expect(d.id).toBe(`veh_${placa}`);
    expect(d.data.plate).toBe(placa);
  });

  it('el sitio público la encuentra escrita con o sin guion, en una sola lectura (dos para M/MO no encontradas a la primera)', async () => {
    memoria.docs.clear();
    const d = docDelCargador(placa);
    memoria.docs.set(`${d.collection}/${d.id}`, d.data);
    for (const entrada of formasDeEscribir(placa)) {
      const { vehiculo, lecturas } = await consultaPublica(entrada);
      expect(vehiculo?.plate, entrada).toBe(placa);
      // La primera lectura es siempre la placa escrita: la placa cargada se encuentra en 1 lectura.
      expect(lecturas, entrada).toEqual([`${COLECCIONES.vehiculos}/veh_${placa}`]);
    }
  });

  it('el panel la encuentra con su tipo (rango de ids) y por número sin tipo (`in` sobre ids)', () => {
    for (const entrada of formasDeEscribir(placa)) {
      const b = busquedaPlaca(entrada);
      expect(b.modo === 'prefijo' && b.prefijo, entrada).toBe(placa);
    }
    const numero = placa.slice(placa.indexOf('-') + 1);
    const sinTipo = busquedaPlaca(numero);
    expect(sinTipo.modo).toBe('sin-tipo');
    if (sinTipo.modo !== 'sin-tipo') return;
    expect(sinTipo.placas).toContain(placa);
    expect(sinTipo.placas.length).toBeLessThanOrEqual(MAX_PLACAS_SIN_TIPO);
  });
});

describe('límites', () => {
  it('la búsqueda sin tipo cabe en un `in` de Firestore (30 valores) aun con M <-> MO', () => {
    const ids = new Set(TIPOS_PLACA_CONOCIDOS.flatMap((t) => plateCandidates(`${t}-123ABC`)));
    expect(ids.size).toBe(TIPOS_PLACA_CONOCIDOS.length);
    expect(ids.size).toBeLessThanOrEqual(MAX_PLACAS_SIN_TIPO);
  });

  it('M y MO se siguen resolviendo entre sí en el sitio público (2 lecturas como máximo)', async () => {
    memoria.docs.clear();
    const d = docDelCargador('MO-001JWG');
    memoria.docs.set(`${d.collection}/${d.id}`, d.data);
    const { vehiculo, lecturas } = await consultaPublica('M-001JWG');
    expect(vehiculo?.plate).toBe('MO-001JWG');
    expect(lecturas).toEqual([`${COLECCIONES.vehiculos}/veh_M-001JWG`, `${COLECCIONES.vehiculos}/veh_MO-001JWG`]);
  });

  it('PO no se reinterpreta como P (sin correcciones silenciosas)', () => {
    expect(normalizePlate('PO-495677')).toBe('PO-495677');
    expect(plateCandidates('PO-495677')).toEqual(['PO-495677']);
  });
});
