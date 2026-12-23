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

  it('M0 de SAT nunca se decide en silencio: error en Placa con las dos lecturas', () => {
    for (const plate of ['M0-777QXW', 'm0777qxw', 'M0 777QXW']) {
      const e = errorDe(() => validarVehiculo({ ...base, plate }));
      expect(Object.keys(e.campos)).toEqual(['plate']);
      expect(e.campos.plate).toMatch(/M-777QXW o MO-777QXW/);
    }
    // Aunque se haya elegido un tipo en la lista, la placa escrita sigue siendo ambigua.
    expect(errorDe(() => validarVehiculo({ ...base, plate: 'M0-777QXW', plateType: 'MO' })).campos.plate).toMatch(/elija/);
    // Las placas ya elegidas se aceptan tal cual.
    expect(validarVehiculo({ ...base, plate: 'MO-777QXW' })).toMatchObject({ plate: 'MO-777QXW', plateType: 'MO' });
    expect(validarVehiculo({ ...base, plate: 'M-777QXW' })).toMatchObject({ plate: 'M-777QXW', plateType: 'M' });
    // El formato numérico antiguo no es la forma de SAT: no cambia.
    expect(validarVehiculo({ ...base, plate: 'M0-80296' }).plate).toBe('M-080296');
  });

  it('saltos de línea, tabuladores y espacios de no separación: un espacio; colapsa espacios', () => {
    expect(validarVehiculo({ ...base, brand: ' TOYOTA\n\t \u00a0 HILUX ' }).brand).toBe('TOYOTA HILUX');
  });
  it('rechaza los demás caracteres de control (NUL, campana) como los invisibles, sin quitarlos en silencio', () => {
    expect(() => validarVehiculo({ ...base, brand: 'TOYOTA\u0000HILUX' })).toThrow(/invisibles o de control/);
    expect(() => validarVehiculo({ ...base, brand: 'TOYOTA\u0007HILUX' })).toThrow(/invisibles o de control/);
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

  it('usuario nuevo: correo, rol y módulos desconocidos; sin contraseña', () => {
    const e = errorDe(() => validarUsuarioNuevo({ email: 'sin arroba', nombre: 'A', rol: 'root', modulos: ['vehiculos', 'root'] }));
    expect(Object.keys(e.campos).sort()).toEqual(['email', 'modulos', 'nombre', 'rol']);
    expect(validarUsuarioNuevo({ email: ' Op@CNC.gob.GT ', nombre: 'Unidad de prueba', rol: 'data_operator', modulos: ['vehiculos', 'vehiculos'] }))
      .toEqual({ email: 'op@cnc.gob.gt', nombre: 'Unidad de prueba', rol: 'data_operator', modulos: ['vehiculos'] });
    // La administración tiene todos los módulos: la lista se ignora.
    expect(validarUsuarioNuevo({ email: 'a@b.gt', nombre: 'Administración', rol: 'admin', modulos: ['vehiculos'] }).modulos).toEqual([]);
    expect(validarCambiosUsuario({ modulos: ['vehiculos', 'vehiculos'] }).modulos).toEqual(['vehiculos']);
    // «Todos los módulos» nunca por descuido: lista vacía sin la marca explícita es un error del campo.
    expect(errorDe(() => validarCambiosUsuario({ modulos: [] })).campos.modulos).toBe('Marque al menos un módulo o elija «Todos los módulos».');
    expect(validarCambiosUsuario({ modulos: [], todosLosModulos: true }).modulos).toEqual([]);
    expect(validarCambiosUsuario({ modulos: ['vehiculos'], todosLosModulos: true }).modulos).toEqual([]);
    expect(errorDe(() => validarUsuarioNuevo({ email: 'a@b.gt', nombre: 'Unidad', rol: 'data_operator', modulos: [] })).campos).toHaveProperty('modulos');
    expect(validarUsuarioNuevo({ email: 'a@b.gt', nombre: 'Unidad', rol: 'data_operator', modulos: [], todosLosModulos: true }).modulos).toEqual([]);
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

  it('Ayuda para toda cuenta activa; Guía técnica solo administración (el módulo guide ya no la abre)', () => {
    expect(puedeVerPantalla(op(['vehiculos']), 'ayuda')).toBe(true);
    expect(puedeVerPantalla(op([], 'admin'), 'ayuda')).toBe(true);
    expect(puedeVerPantalla(op(['vehiculos'], 'data_operator', 'inactive'), 'ayuda')).toBe(false);
    expect(puedeVerPantalla(op([], 'admin'), 'guia-tecnica')).toBe(true);
    expect(puedeVerPantalla(op(['guide']), 'guia-tecnica')).toBe(false);
    expect(puedeVerPantalla(op([]), 'guia-tecnica')).toBe(false);
    expect(puedeVerPantalla(op([], 'admin', 'inactive'), 'guia-tecnica')).toBe(false);
    // 'guide' sigue dando acceso a la Guía multilingüe.
    expect(puedeVerPantalla(op(['guide']), 'guia-multilingue')).toBe(true);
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

  it('un error interno no llega a la pantalla con su texto; un ErrorDatos pasa tal cual', () => {
    const e = aErrorDatos(new Error('duplicate key value violates unique constraint "pia_vehiculos_pkey"'));
    expect(e.codigo).toBe('interno');
    expect(e.message).not.toContain('pia_vehiculos');
    const propio = new ErrorDatos('conflicto', 'x');
    expect(aErrorDatos(propio)).toBe(propio);
  });
});
