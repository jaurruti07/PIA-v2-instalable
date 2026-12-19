import { describe, expect, it } from 'vitest';
import {
  ErrorDatos, MAX_CARACTERES_PAQUETE, aErrorDatos, alfabetoVehiculos, construirCsv, contarPorPrefijo, huella, jsonEstable,
  nombreArchivo, normalizarCorreo, paqueteADoc, placaDeEntrada, problemaContrasena, puedeVerPantalla, validarCambiosUsuario,
  validarInstitucion, validarUsuarioNuevo, validarVehiculo, versionDe, type EntradaInstitucion, type PerfilOperador
} from '../../src/admin';
import { CRITERIOS_VEHICULARES } from '../../src/vehiculos';

function errorDe(fn: () => unknown): ErrorDatos {
  try {
    fn();
  } catch (e) {
    if (e instanceof ErrorDatos) return e;
    throw e;
  }
  throw new Error('no lanzó');
}

describe('paquetes públicos: nunca llevan la identidad de quien editó', () => {
  it('quita updatedBy y updated_by a cualquier profundidad', () => {
    const d = paqueteADoc('pages_visibility', {
      pages: { vehiculos: true }, updatedAt: '2026-12-18', updatedBy: 'operador@cnc.gob.gt',
      anidado: [{ updated_by: 'otro@cnc.gob.gt', valor: 1 }]
    });
    expect(d.data.payload).not.toContain('cnc.gob.gt');
    expect(JSON.parse(d.data.payload)).toEqual({ pages: { vehiculos: true }, updatedAt: '2026-12-18', anidado: [{ valor: 1 }] });
    expect(d.data).toEqual({ docId: 'pages_visibility', payload: d.data.payload, itemCount: 4, schemaVersion: 2 });
  });

  it('rechaza claves desconocidas y paquetes demasiado grandes', () => {
    // @ts-expect-error clave inválida a propósito
    expect(() => paqueteADoc('pia_users_roles', {})).toThrow();
    expect(() => paqueteADoc('canales', ['x'.repeat(MAX_CARACTERES_PAQUETE)])).toThrow(/excede/);
  });
});

describe('validarVehiculo', () => {
  const base = { plate: 'o123abc', plateType: '', department: 'Ministerio de Educación' };

  it('normaliza la placa (incluida la forma de SAT y la placa sin tipo)', () => {
    expect(validarVehiculo(base).plate).toBe('O-123ABC');
    expect(validarVehiculo({ ...base, plate: 'O0-648BCB' }).plate).toBe('O-648BCB');
    expect(validarVehiculo({ ...base, plate: '123ABC', plateType: 'P' })).toMatchObject({ plate: 'P-123ABC', plateType: 'P' });
    expect(placaDeEntrada('xx')).toBe('');
  });

  it('año vacío = 0 (no se inventa); fuera de rango es error', () => {
    expect(validarVehiculo({ ...base, year: '' }).year).toBe(0);
    expect(validarVehiculo({ ...base, year: '2019' }).year).toBe(2019);
    expect(errorDe(() => validarVehiculo({ ...base, year: '1850' })).campos.year).toBeTruthy();
    expect(errorDe(() => validarVehiculo({ ...base, year: '2030' }, { anioActual: 2026 })).campos.year).toBeTruthy();
  });

  it('errores por campo: placa inválida, tipo que no coincide, textos largos (sin recortar)', () => {
    const e = errorDe(() => validarVehiculo({ plate: 'ABC', plateType: '', department: 'x', brand: 'b'.repeat(121) }));
    expect(e.codigo).toBe('validacion');
    expect(Object.keys(e.campos).sort()).toEqual(['brand', 'department', 'plate']);
    expect(errorDe(() => validarVehiculo({ ...base, plateType: 'P' })).campos.plateType).toMatch(/no coincide/);
  });

  it('quita caracteres de control y colapsa espacios', () => {
    expect(validarVehiculo({ ...base, brand: ' TOYOTA\u0000\n  HILUX ' }).brand).toBe('TOYOTA HILUX');
  });
});

describe('validarInstitucion', () => {
  const entrada = (): EntradaInstitucion => ({
    nombre: 'Ministerio de Prueba', siglas: 'MP', sector: 'Ministerios',
    criterios: Object.fromEntries(CRITERIOS_VEHICULARES.map((k) => [k, { estado: 'cumple', docUrl: '', docNombre: '' }])),
    documentosPublicos: []
  });

  it('cumple se deriva del estado', () => {
    const e = entrada();
    e.criterios.registro_interno = { estado: 'proceso' };
    const v = validarInstitucion(e);
    expect(v.criterios.procedimiento_asignacion?.cumple).toBe(true);
    expect(v.criterios.registro_interno?.cumple).toBe(false);
  });

  it('solo URLs http(s) en documentos (sin javascript: ni data:)', () => {
    const e = entrada();
    e.criterios.canal_auditoria = { estado: 'cumple', docUrl: 'javascript:alert(1)' };
    e.documentosPublicos = [{ titulo: 'Doc', url: 'data:text/html,x' }, { titulo: '', url: 'https://ok.gob.gt/a.pdf' }];
    const err = errorDe(() => validarInstitucion(e));
    expect(Object.keys(err.campos).sort()).toEqual(['criterio_canal_auditoria_docUrl', 'documento_0_url', 'documento_1_titulo']);
  });

  it('nombre obligatorio y máximo 191 (es el id)', () => {
    expect(errorDe(() => validarInstitucion({ ...entrada(), nombre: 'x'.repeat(192) })).campos.nombre).toBeTruthy();
  });
});

describe('usuarios y contraseñas', () => {
  it('correo', () => {
    expect(normalizarCorreo(' Ana@CNC.gob.GT ')).toBe('ana@cnc.gob.gt');
    expect(normalizarCorreo('sin arroba')).toBe('');
  });

  it('política de contraseñas', () => {
    expect(problemaContrasena('corta1')).toMatch(/12/);
    expect(problemaContrasena('solamenteletras')).toMatch(/letras y números/);
    expect(problemaContrasena('operador2026abc', { correo: 'operador@cnc.gob.gt' })).toMatch(/usuario/);
    expect(problemaContrasena('Clave-Segura-2026')).toBe('');
  });

  it('usuario nuevo: módulos desconocidos, confirmación', () => {
    const e = errorDe(() => validarUsuarioNuevo({ email: 'a@b.gt', nombre: 'Ana', rol: 'admin', modulos: ['vehiculos', 'root'], contrasena: 'Clave-Segura-2026', confirmacion: 'otra' }));
    expect(Object.keys(e.campos).sort()).toEqual(['confirmacion', 'modulos']);
    expect(validarCambiosUsuario({ modulos: ['vehiculos', 'vehiculos'] }).modulos).toEqual(['vehiculos']);
  });
});

describe('pantallas por rol', () => {
  const op = (modulos: string[], rol: PerfilOperador['rol'] = 'data_operator', estado: PerfilOperador['estado'] = 'active'): PerfilOperador =>
    ({ uid: 'u', email: 'u@x.gt', nombre: 'U', rol, modulos, estado, indiceOperador: 1 });

  it('usuarios solo administradores; lista vacía = todos los módulos; inactivos nada', () => {
    expect(puedeVerPantalla(op([]), 'usuarios')).toBe(false);
    expect(puedeVerPantalla(op([], 'admin'), 'usuarios')).toBe(true);
    expect(puedeVerPantalla(op([]), 'vehiculos')).toBe(true);
    expect(puedeVerPantalla(op(['page-visibility']), 'vehiculos')).toBe(false);
    expect(puedeVerPantalla(op(['portal']), 'paginas')).toBe(true);
    expect(puedeVerPantalla(op([], 'admin', 'inactive'), 'tablero')).toBe(false);
  });
});

describe('conteo por rangos (sin descargar documentos)', () => {
  function fake(ids: string[]) {
    const ordenados = [...ids].sort();
    let llamadas = 0;
    const contar = (desde: string, hasta: string) => {
      llamadas += 1;
      return Promise.resolve(Math.min(500, ordenados.filter((id) => id >= desde && id < hasta).length));
    };
    return { contar, llamadas: () => llamadas };
  }

  it('cuenta exacto más allá del tope de 500', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 1800; i++) ids.push(`veh_O-${String(100 + (i % 900)).padStart(3, '0')}${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + Math.floor(i / 26) % 26)}A`);
    for (let i = 0; i < 300; i++) ids.push(`veh_P-${String(100 + i)}ABC`);
    ids.push('veh_MO-1234');
    const unicos = [...new Set(ids)];
    const f = fake(unicos);
    const r = await contarPorPrefijo(f.contar, 'veh_', { alfabeto: alfabetoVehiculos });
    expect(r.total).toBe(unicos.length);
    expect(r.consultas).toBe(f.llamadas());
    expect(r.consultas).toBeLessThan(200);
  });

  it('menos del tope: una sola consulta', async () => {
    const f = fake(['veh_O-123ABC', 'veh_P-123ABC']);
    expect(await contarPorPrefijo(f.contar, 'veh_', { alfabeto: alfabetoVehiculos })).toEqual({ total: 2, consultas: 1 });
  });

  it('alfabeto de placas', () => {
    expect(alfabetoVehiculos('veh_')).toHaveLength(26);
    expect(alfabetoVehiculos('veh_O')).toContain('-');
    expect(alfabetoVehiculos('veh_O-12')).toEqual([...'0123456789']);
  });
});

describe('utilidades', () => {
  it('versión estable ignorando updatedAt y el orden de las claves', () => {
    expect(jsonEstable({ b: 1, a: [1, { d: 2, c: 3 }], updatedAt: 'x' })).toBe('{"a":[1,{"c":3,"d":2}],"b":1}');
    expect(versionDe({ a: 1, b: 2 }, '5')).toBe(versionDe({ b: 2, a: 1 }, '5'));
    expect(versionDe({ a: 1 }, '5')).not.toBe(versionDe({ a: 2 }, '5'));
    expect(huella('a')).not.toBe(huella('b'));
  });

  it('CSV protegido contra fórmulas', () => {
    const csv = construirCsv([['=HYPERLINK("x")', 2, '-1+1']], ['a', 'b', 'c']);
    expect(csv).toBe('\uFEFF"a","b","c"\r\n"\'=HYPERLINK(""x"")","2","\'-1+1"\r\n');
    expect(nombreArchivo(['Bitácora', '../x'], 'csv', new Date('2026-12-18T00:00:00Z'))).toBe('bitacora_x_2026-12-18.csv');
  });

  it('errores de Firestore a mensajes propios (sin detalles internos)', () => {
    const e = aErrorDatos({ code: 'permission-denied', message: 'Missing or insufficient permissions: /databases/…' });
    expect(e.codigo).toBe('permiso');
    expect(e.message).not.toContain('/databases');
    expect(aErrorDatos(new Error('x')).codigo).toBe('interno');
  });
});
