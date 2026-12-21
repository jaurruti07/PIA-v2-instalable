// Antes y después en la bitácora (src/admin/auditoria.ts), grupos y pantallas del filtro de la
// bitácora (src/admin/bitacora.ts) y la hora de renovación de la cuota de Firestore.
import { describe, expect, it } from 'vitest';
import {
  CLAVE_CAMPOS_OMITIDOS, GRUPOS_ACCION_BITACORA, MARCA_RECORTE, MAX_CAMPOS_CAMBIOS, MAX_VALOR_CAMBIO,
  PANTALLAS_FILTRO_BITACORA, calcularCambios, cambiosDeDoc, etiquetaCampo, horaGuatemala, inicioDiaGuatemala,
  CONTEO_OTRAS_BITACORA, CONTEO_TOTAL_BITACORA, cambiosEnTexto, docABitacora, fechaHoraGuatemala, tarjetasConteoBitacora, filaBitacora, proximaRenovacionCuota, valorCambioVisible
} from '../../src/admin';

/** Quita las notas de diferencia («⟦posición …⟧») para comparar solo los valores. */
const sinNotas = (c: Record<string, [string | null, string | null]>) => Object.fromEntries(Object.entries(c).map(([k, [a, b]]) => [k, [a?.replace(/ ⟦[^⟧]*⟧/g, '') ?? null, b?.replace(/ ⟦[^⟧]*⟧/g, '') ?? null]]));

describe('calcularCambios', () => {
  it('solo los campos que cambiaron, sin marcas técnicas', () => {
    const c = calcularCambios([{
      ruta: 'pia_directorio_acceso/dir_1',
      antes: { nombre_institucion: 'A', siglas: 'X', updatedAt: 1, ultima_actualizacion: 'ayer' },
      despues: { nombre_institucion: 'B', siglas: 'X', updatedAt: 2, ultima_actualizacion: 'hoy' }
    }]);
    expect(sinNotas(c)).toEqual({ nombre_institucion: ['A', 'B'] });
    expect(c.nombre_institucion?.[1]).toContain('⟦posición 1: «B» U+0042 · 1 carácter cambiado⟧');
  });

  it('alta y baja: todo el registro (antes null o después null)', () => {
    expect(calcularCambios([{ ruta: 'pia_vehiculos/veh_O-1', antes: null, despues: { plate: 'O-1', year: 2020 } }]))
      .toEqual({ plate: [null, 'O-1'], year: [null, '2020'] });
    expect(calcularCambios([{ ruta: 'pia_vehiculos/veh_O-1', antes: { plate: 'O-1', activo: true }, despues: null }]))
      .toEqual({ plate: ['O-1', null], activo: ['true', null] });
  });

  it('cuentas del panel: todos sus campos (correo y nombre incluidos: su cambio debe quedar trazado)', () => {
    const c = calcularCambios([{
      ruta: 'pia_users_roles/u1',
      antes: { email: 'a@x.test', display_name: 'Ana', role: 'data_operator', modules: ['riesgo'], status: 'active' },
      despues: null
    }]);
    expect(Object.keys(c).sort()).toEqual(['display_name', 'email', 'modules', 'role', 'status']);
  });

  it('varios documentos: el segundo en adelante lleva su nombre en palabras; los paquetes públicos no se detallan', () => {
    const c = calcularCambios([
      { ruta: 'pia_directorio_acceso/dir_1', antes: null, despues: { id: 1 } },
      { ruta: 'pia_directorio_enlaces/enl_1', antes: null, despues: { url: 'https://x.test', tipo_enlace: 'solicitud', orden: 1 } },
      { ruta: 'pia_directorio_enlaces/enl_2', antes: null, despues: { url: 'https://y.test', tipo_enlace: 'solicitud', orden: 1 } },
      { ruta: 'published_data/directorio', antes: null, despues: { payload: '[]' } }
    ]);
    expect(c).toEqual({
      id: [null, '1'],
      'Enlace de solicitud en línea 1 › url': [null, 'https://x.test'], 'Enlace de solicitud en línea 1 › tipo_enlace': [null, 'solicitud'],
      'Enlace de solicitud en línea 1 › orden': [null, '1'],
      // El mismo nombre dos veces: el segundo lleva su id.
      'Enlace de solicitud en línea 1 (enl_2) › url': [null, 'https://y.test'], 'Enlace de solicitud en línea 1 (enl_2) › tipo_enlace': [null, 'solicitud'],
      'Enlace de solicitud en línea 1 (enl_2) › orden': [null, '1']
    });
  });

  it('valores largos se recortan con marca; muchos campos se acotan con una línea final', () => {
    const largo = 'x'.repeat(MAX_VALOR_CAMBIO + 50);
    const [, despues] = calcularCambios([{ ruta: 'pia_canales_integridad/c1', antes: null, despues: { t: largo } }]).t ?? [];
    expect(despues?.length).toBe(MAX_VALOR_CAMBIO);
    expect(despues).toMatch(/…\[recortado; \d+ caracteres en total\]$/);
    expect(despues?.includes(MARCA_RECORTE)).toBe(true);
    const muchos = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`c${i}`, i]));
    const c = calcularCambios([{ ruta: 'pia_canales_integridad/c1', antes: null, despues: muchos }]);
    expect(Object.keys(c)).toHaveLength(MAX_CAMPOS_CAMBIOS + 1);
    expect(c[CLAVE_CAMPOS_OMITIDOS]?.[0]).toContain('20 campos más');
  });

  it('un cambio después del recorte o de tipo también se anota (las reglas exigen todo campo cambiado)', () => {
    const base = 'y'.repeat(MAX_VALOR_CAMBIO + 10);
    const c = calcularCambios([{ ruta: 'pia_canales_integridad/c1', antes: { t: `${base}a`, n: 1 }, despues: { t: `${base}b`, n: '1' } }]);
    expect(Object.keys(c).sort()).toEqual(['n', 't']);
  });

  it('cambiosDeDoc tolera entradas anteriores y basura', () => {
    expect(cambiosDeDoc(undefined)).toEqual({});
    expect(cambiosDeDoc({ a: ['1', null], b: 'x', c: [3, 'y'] })).toEqual({ a: ['1', null], c: [null, 'y'] });
  });

  it('en palabras', () => {
    expect(etiquetaCampo('nombre_institucion')).not.toBe('nombre_institucion');
    expect(valorCambioVisible(null, 'antes')).toBe('(no existía)');
    expect(valorCambioVisible(null, 'despues')).toBe('(eliminado)');
    expect(valorCambioVisible('true', 'despues')).toBe('Sí');
  });

  it('cuentas en palabras: rol, estado y módulos (nunca las claves internas)', () => {
    expect(valorCambioVisible('data_operator', 'despues', 'role')).toBe('Operador(a) de datos');
    expect(valorCambioVisible('inactive', 'despues', 'status')).toBe('Inactiva');
    const modulos = valorCambioVisible('["canales","audit","visits"]', 'despues', 'modules');
    expect(modulos).not.toMatch(/\[|"|\baudit\b|\bvisits\b/);
    expect(valorCambioVisible('[]', 'antes', 'modules')).toBe('Todos los módulos');
    // Otro campo que se llame igual en otra colección no se traduce si no es un valor conocido.
    expect(valorCambioVisible('Directorio', 'despues', 'role')).toBe('Directorio');
  });

  it('CSV: hora de Guatemala con segundos, ISO UTC y los cambios en una línea', () => {
    expect(fechaHoraGuatemala('2026-12-20T19:53:07.000Z')).toMatch(/20\/12\/2026.*13:53:07/);
    expect(fechaHoraGuatemala('')).toBe('—');
    expect(cambiosEnTexto({ correo: ['', 'a@b.gt'], status: ['active', 'inactive'] })).toBe('Correo: (vacío) → a@b.gt; Estado de la cuenta: Activa → Inactiva');
    const fila = filaBitacora({
      id: 'x', userOid: 'u', user: 'a@b.gt', userRole: 'admin', action: 'ACTUALIZACIÓN', module: 'directorio', target: 'MINFIN',
      recordId: '1', details: 'd', timestamp: '2026-12-20T19:53:07.000Z', cambios: { siglas: ['A', 'B'] }, cambiosDeclarados: { 'enlace_1 › url': ['a', 'b'] }, valores: null, rutas: []
    });
    expect(fila[1]).toBe('2026-12-20T19:53:07.000Z');
    expect(fila.at(-3)).toBe('Siglas: A → B');
    expect(fila.at(-2)).toBe('enlace_1 › Enlace: a → b');
    // 6.ª ronda: quién comprobó los campos (el panel → las reglas).
    expect(fila.at(-1)).toBe('Reglas de la base de datos');
  });
});

describe('valores largos (3): recortados con su largo total en pantalla y CSV; enteros en la entrada (JSON)', () => {
  it('un campo de 640 caracteres', () => {
    const largo = `${'a'.repeat(600)}FIN${'b'.repeat(37)}`;
    const otro = `${'a'.repeat(600)}fin${'b'.repeat(37)}`;
    const e = docABitacora({
      user_email: 'a@b.gt', action: 'ACTUALIZACIÓN', module: 'canales', rutas: ['pia_canales_integridad/canal_1'],
      cambios: { direccion: [otro, largo] }, valores: { antes: { direccion: otro }, despues: { direccion: largo } }
    });
    expect(e.valores?.despues.direccion).toBe(largo);
    expect(JSON.parse(JSON.stringify(e)).valores.despues.direccion).toHaveLength(640);
    const linea = cambiosEnTexto(e.cambios);
    expect(linea).toContain('FIN');
    expect(linea).toContain('640 caracteres en total');
  });
});

describe('filtros de la bitácora caben en una consulta de Firestore', () => {
  it('cada tipo de acción tiene a lo sumo 10 valores (límite de «in») y no se repiten', () => {
    const todas = Object.values(GRUPOS_ACCION_BITACORA).flat();
    for (const g of Object.values(GRUPOS_ACCION_BITACORA)) expect(g.length).toBeLessThanOrEqual(10);
    expect(new Set(todas).size).toBe(todas.length);
  });

  it('cada pantalla tiene a lo sumo 3 claves de módulo', () => {
    for (const p of PANTALLAS_FILTRO_BITACORA) expect(p.modulos.length).toBeLessThanOrEqual(3);
  });
});

describe('tarjetas del conteo por tipo', () => {
  it('«Otras acciones» completa la suma hasta el total; sin total o con un conteo desconocido no se inventa', () => {
    const t = tarjetasConteoBitacora({ Creaciones: 2, Sesiones: 3, [CONTEO_TOTAL_BITACORA]: 7 });
    expect(Object.fromEntries(t)).toEqual({ Creaciones: 2, Sesiones: 3, [CONTEO_OTRAS_BITACORA]: 2, [CONTEO_TOTAL_BITACORA]: 7 });
    expect(Object.fromEntries(tarjetasConteoBitacora({ Creaciones: null, [CONTEO_TOTAL_BITACORA]: 7 }))[CONTEO_OTRAS_BITACORA]).toBeNull();
    expect(tarjetasConteoBitacora({ Creaciones: 2 })).toEqual([['Creaciones', 2]]);
  });

  it('la depuración de visitas tiene su grupo', () => {
    expect(Object.values(GRUPOS_ACCION_BITACORA).flat()).toContain('DEPURACIÓN DE VISITAS');
  });
});

describe('fechas de Guatemala y cuota', () => {
  it('el día empieza a las 06:00 UTC', () => {
    expect(inicioDiaGuatemala('2026-12-20')?.toISOString()).toBe('2026-12-20T06:00:00.000Z');
    expect(inicioDiaGuatemala('20/12/2026')).toBeNull();
  });

  it('la cuota se renueva a medianoche del Pacífico: 02:00 en invierno y 01:00 en verano (hora de Guatemala)', () => {
    const invierno = proximaRenovacionCuota(new Date('2026-12-20T18:00:00Z'));
    expect(invierno.toISOString()).toBe('2026-12-21T08:00:00.000Z');
    expect(horaGuatemala(invierno)).toBe('02:00');
    const verano = proximaRenovacionCuota(new Date('2026-07-10T18:00:00Z'));
    expect(verano.toISOString()).toBe('2026-07-11T07:00:00.000Z');
    expect(horaGuatemala(verano)).toBe('01:00');
  });
});
