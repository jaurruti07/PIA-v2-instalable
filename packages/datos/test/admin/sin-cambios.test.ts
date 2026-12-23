// Guardar sin cambiar nada (5.ª ronda, María): la capa de datos no escribe y lo dice con un código
// propio ('sin-cambios'), con el MISMO criterio que la bitácora y las reglas (difiereDelGuardado).
import { describe, expect, it } from 'vitest';
import { doc, type BaseDocumentos } from '../../src/admin/almacen';
import { difiereDelGuardado } from '../../src/admin/auditoria';
import { ErrorDatos } from '../../src/admin/errores';
import { crearAuditoria } from '../../src/admin/motor/auditoria';

const escrituras: string[] = [];

const GUARDADO: Record<string, Record<string, unknown>> = {
  'pia_canales_integridad/canal_1': { docId: 'canal_1', institucion: 'MAGA', correo: 'a@maga.gob.gt', updatedAt: { seconds: 1 }, updated_at_iso: '2026-12-01' }
};

/** Base con lo de GUARDADO; anota lo que se escribiría, solo si la función no lanzó. */
const db = {
  async transaccion(fn) {
    const pendientes: string[] = [];
    const r = await fn({
      leer: (coleccion, id) => Promise.resolve(GUARDADO[`${coleccion}/${id}`] ?? null),
      escribir(coleccion, id) { pendientes.push(`set ${coleccion}/${id}`); },
      borrar(coleccion, id) { pendientes.push(`delete ${coleccion}/${id}`); }
    });
    escrituras.push(...pendientes);
    return r;
  }
} as Partial<BaseDocumentos> as BaseDocumentos;

const auditoria = crearAuditoria(db, () => ({ uid: 'u1', email: 'op@cnc.gob.gt', role: 'data_operator_2' }));
const ref = doc(db, 'pia_canales_integridad', 'canal_1');
const entrada = { action: 'ACTUALIZACIÓN', module: 'canales' };

describe('difiereDelGuardado: mismo criterio que la bitácora', () => {
  it('las marcas técnicas no cuentan; un campo sí; crear y borrar siempre difieren', () => {
    const g = GUARDADO['pia_canales_integridad/canal_1'] ?? {};
    expect(difiereDelGuardado(g, { ...g, updatedAt: { otra: 1 }, updated_at_iso: '2026-12-21' })).toBe(false);
    expect(difiereDelGuardado(g, { ...g, correo: 'b@maga.gob.gt' })).toBe(true);
    expect(difiereDelGuardado(g, { docId: 'canal_1', institucion: 'MAGA' })).toBe(true);
    expect(difiereDelGuardado(null, { a: 1 })).toBe(true);
    expect(difiereDelGuardado(g, null)).toBe(true);
    expect(difiereDelGuardado(null, null)).toBe(false);
  });
});

describe('auditoria.transaccion no escribe un cambio vacío', () => {
  it('igual a lo guardado: ErrorDatos «sin-cambios» y ninguna escritura (ni entrada de bitácora)', async () => {
    escrituras.length = 0;
    const g = GUARDADO['pia_canales_integridad/canal_1'] ?? {};
    const p = auditoria.transaccion(async (tx) => {
      await tx.get(ref);
      tx.set(ref, { ...g, updatedAt: { marca: 'servidor' }, updated_at_iso: '2026-12-21' });
    }, entrada);
    await expect(p).rejects.toBeInstanceOf(ErrorDatos);
    await expect(p).rejects.toMatchObject({ codigo: 'sin-cambios' });
    expect(escrituras).toEqual([]);
  });

  it('con un cambio real: se escriben el documento y la entrada, y nada más', async () => {
    escrituras.length = 0;
    const g = GUARDADO['pia_canales_integridad/canal_1'] ?? {};
    await auditoria.transaccion(async (tx) => {
      await tx.get(ref);
      tx.set(ref, { ...g, correo: 'nuevo@maga.gob.gt' });
    }, entrada);
    expect(escrituras[0]).toBe('set pia_canales_integridad/canal_1');
    expect(escrituras[1]).toMatch(/^set pia_audit_logs\//);
    expect(escrituras).toHaveLength(2);
  });
});

describe('lo que el formulario solo normalizó se escribe como estaba guardado (R5-B4)', () => {
  it('U+202F y espacio final sin tocar: se conservan; un cambio real se escribe', async () => {
    const { conservarSinTocar } = await import('../../src/admin/motor/auditoria');
    const guardado = { direccion: 'Zona\u202f1', formulario: 'https://x.gob.gt/a ', correo: 'a@x.gt' };
    expect(conservarSinTocar(guardado, { direccion: 'Zona 1', formulario: 'https://x.gob.gt/a', correo: 'a@x.gt' }))
      .toEqual(guardado);
    expect(conservarSinTocar(guardado, { direccion: 'Zona 2', formulario: 'https://x.gob.gt/a', correo: 'b@x.gt' }))
      .toEqual({ direccion: 'Zona 2', formulario: 'https://x.gob.gt/a ', correo: 'b@x.gt' });
  });

  it('re-guardar un registro de la semilla con U+202F sin tocarlo: «sin cambios», nada escrito', async () => {
    escrituras.length = 0;
    GUARDADO['pia_canales_integridad/canal_2'] = { docId: 'canal_2', direccion: 'Zona\u202f13', horario: '08:00\u202f-\u202f16:00' };
    const ref2 = doc(db, 'pia_canales_integridad', 'canal_2');
    const p = auditoria.transaccion(async (tx) => {
      await tx.get(ref2);
      tx.set(ref2, { docId: 'canal_2', direccion: 'Zona 13', horario: '08:00 - 16:00' });
    }, entrada);
    await expect(p).rejects.toMatchObject({ codigo: 'sin-cambios' });
    expect(escrituras).toEqual([]);
  });
});

describe('la normalización de espacios especiales en un campo EDITADO se dice (7.ª ronda, María y Luis)', () => {
  it('editar «horario» con U+202F: se escribe normalizado y el resultado dice cuántos y en qué campo; «direccion» sin tocar queda igual', async () => {
    escrituras.length = 0;
    GUARDADO['pia_canales_integridad/canal_3'] = { docId: 'canal_3', direccion: 'Zona\u202f13', horario: '08:00\u202f-\u202f16:00' };
    const ref3 = doc(db, 'pia_canales_integridad', 'canal_3');
    await auditoria.transaccion(async (tx) => {
      await tx.get(ref3);
      tx.set(ref3, { docId: 'canal_3', direccion: 'Zona 13', horario: '08:00 - 17:00' });
    }, entrada);
    expect(escrituras).toContain('set pia_canales_integridad/canal_3');
    const lista = auditoria.tomarNormalizados();
    expect(lista).toEqual([{ campo: 'horario', n: 2 }]);
    expect(auditoria.tomarNormalizados()).toEqual([]);
    const { avisoEspaciosNormalizados } = await import('../../src/admin/auditoria');
    expect(avisoEspaciosNormalizados(lista)).toMatch(/^Se normalizaron 2 espacios especiales en «[^»]+»/);
    expect(avisoEspaciosNormalizados([{ campo: 'direccion', n: 1 }])).toMatch(/^Se normalizó 1 espacio especial en «/);
    expect(avisoEspaciosNormalizados([])).toBe('');
  });

  it('espaciosNormalizados: solo campos editados con espacios especiales en lo guardado', async () => {
    const { espaciosNormalizados } = await import('../../src/admin/limpiar-texto');
    const g = { a: 'x\u00a0y\u2002z', b: 'p\u2009q', c: 'sin raros' };
    expect(espaciosNormalizados(g, { a: 'x y w', b: 'p\u2009q', c: 'otro' })).toEqual([{ campo: 'a', n: 2 }]);
    expect(espaciosNormalizados(null, { a: 'x y' })).toEqual([]);
  });
});

describe('8.ª ronda (María): se cuentan los espacios especiales ESCRITOS o PEGADOS, no solo los guardados', () => {
  const ESPECIALES: readonly [string, string][] = [
    ['U+00A0 de no separación', '\u00a0'], ['U+2009 fino', '\u2009'], ['U+202F fino de no separación', '\u202f'],
    ['U+3000 ideográfico', '\u3000'], ['U+2003 cuadratín', '\u2003'], ['U+2002 medio cuadratín', '\u2002'],
    ['U+1680 ogham', '\u1680'], ['U+205F matemático', '\u205f'], ['U+200A ultrafino', '\u200a'], ['tabulador', '\t']
  ];

  it.each(ESPECIALES)('%s pegado o escrito (lo guardado no lo tenía): se cuenta', async (_n, ch) => {
    const { espaciosNormalizados, limpiarTexto } = await import('../../src/admin/limpiar-texto');
    const crudo = `Lun a vie,${ch}8:00${ch}-${ch}16:00`;
    const escrito = limpiarTexto(crudo);
    expect(escrito).toBe('Lun a vie, 8:00 - 16:00');
    expect(espaciosNormalizados({ horario: '8:00 - 16:00' }, { horario: escrito }, [{ clave: 'horario', valor: crudo }])).toEqual([{ campo: 'horario', n: 3 }]);
    // Registro nuevo (sin guardado): también.
    expect(espaciosNormalizados(null, { horario: escrito }, [{ clave: 'horario', valor: crudo }])).toEqual([{ campo: 'horario', n: 3 }]);
  });

  it.each(ESPECIALES)('%s ya guardado y el campo editado en otra parte: se cuenta (el formulario lo trae)', async (_n, ch) => {
    const { espaciosNormalizados, limpiarTexto } = await import('../../src/admin/limpiar-texto');
    const guardado = `8:00${ch}-${ch}16:00`;
    const crudo = `${guardado}, sáb`;
    expect(espaciosNormalizados({ horario: guardado }, { horario: limpiarTexto(crudo) }, [{ clave: 'horario', valor: crudo }])).toEqual([{ campo: 'horario', n: 2 }]);
    // Sin la entrada del formulario (otro camino), la diferencia con lo guardado.
    expect(espaciosNormalizados({ horario: guardado }, { horario: limpiarTexto(crudo) })).toEqual([{ campo: 'horario', n: 2 }]);
  });

  it('el caso de María: NBSP + 2 × U+202F pegados con 2 × U+202F ya guardados → 3, no 2; NBSP×2 y NBSP+U+3000 → 2', async () => {
    const { espaciosNormalizados, limpiarTexto } = await import('../../src/admin/limpiar-texto');
    const guardado = { horario_atencion: '8:00\u202f-\u202f16:00' };
    const casos: [string, number][] = [['Lun a vie,\u00a08:00\u202f-\u202f16:00', 3], ['Lun\u00a0a\u00a0vie', 2], ['Lun\u00a0a\u3000vie', 2], ['Lun\u2009a\u2009vie', 2]];
    for (const [crudo, n] of casos) {
      expect(espaciosNormalizados(guardado, { horario_atencion: limpiarTexto(crudo) }, [{ clave: 'horario_atencion', valor: crudo }])).toEqual([{ campo: 'horario_atencion', n }]);
    }
  });

  it('un campo sin tocar con especiales guardados (se escribe igual) no cuenta; un campo con otro nombre en el documento se reconoce por su valor', async () => {
    const { espaciosNormalizados, limpiarTexto } = await import('../../src/admin/limpiar-texto');
    expect(espaciosNormalizados({ a: 'x\u00a0y' }, { a: 'x\u00a0y' }, [{ clave: 'a', valor: 'x\u00a0y' }])).toEqual([]);
    expect(espaciosNormalizados(null, { nombre_doc: limpiarTexto('A\u00a0B') }, [{ clave: 'nombreFormulario', valor: 'A\u00a0B' }])).toEqual([{ campo: 'nombre_doc', n: 1 }]);
  });

  it('la misma lista sirve para limpiar y para contar', async () => {
    const { contarEspaciosEspeciales, limpiarTexto } = await import('../../src/admin/limpiar-texto');
    for (const [, ch] of ESPECIALES) {
      expect(contarEspaciosEspeciales(`a${ch}b`)).toBe(1);
      expect(limpiarTexto(`a${ch}b`)).toBe('a b');
    }
    // No son espacios normalizables: el espacio común, U+FEFF y U+200B (la validación los rechaza).
    expect(contarEspaciosEspeciales('a b\ufeff\u200b')).toBe(0);
  });

  it('la transacción usa la entrada anotada: NBSP pegado en un campo cuyo guardado no tenía ninguno', async () => {
    escrituras.length = 0;
    GUARDADO['pia_directorio_acceso/dir_1'] = { docId: 'dir_1', horario_atencion: '8:00 - 16:00' };
    const ref1 = doc(db, 'pia_directorio_acceso', 'dir_1');
    const crudo = 'Lun a vie,\u00a08:00\u202f-\u202f16:00';
    auditoria.anotarEntrada([{ horario_atencion: crudo }, 3]);
    await auditoria.transaccion(async (tx) => {
      await tx.get(ref1);
      tx.set(ref1, { docId: 'dir_1', horario_atencion: 'Lun a vie, 8:00 - 16:00' });
    }, entrada);
    expect(auditoria.tomarNormalizados()).toEqual([{ campo: 'horario_atencion', n: 3 }]);
  });

  it('aviso: una sola frase; con varios campos, la lista de campos', async () => {
    const { avisoEspaciosNormalizados } = await import('../../src/admin/auditoria');
    expect(avisoEspaciosNormalizados([{ campo: 'horario_atencion', n: 3 }])).toMatch(/^Se normalizaron 3 espacios especiales en «[^»]+» \(ahora son espacios comunes\)\.$/);
    expect(avisoEspaciosNormalizados([{ campo: 'linea', n: 1 }])).toMatch(/^Se normalizó 1 espacio especial en «[^»]+» \(ahora es un espacio común\)\.$/);
    const dos = avisoEspaciosNormalizados([{ campo: 'linea', n: 1 }, { campo: 'color', n: 1 }]);
    expect(dos).toMatch(/^Se normalizaron 2 espacios especiales: 1 en «[^»]+» y 1 en «[^»]+» \(ahora son espacios comunes\)\.$/);
    expect(dos.split('Se normalizaron')).toHaveLength(2);
    expect(avisoEspaciosNormalizados([{ campo: 'a', n: 1 }, { campo: 'b', n: 2 }, { campo: 'c', n: 1 }])).toMatch(/: 1 en «a», 2 en «b» y 1 en «c»/);
  });
});

describe('8.ª ronda (María): el N.º de canales derivado que cambia al guardar de verdad queda en la entrada', () => {
  it('canales 3 → 2 aparece como «Número de canales» en los cambios', async () => {
    const { calcularCambios, etiquetaCampo } = await import('../../src/admin/auditoria');
    const ruta = 'pia_canales_integridad/canal_9';
    const cambios = calcularCambios([{ ruta, antes: { docId: 'canal_9', correo: 'a@x.gt', canales: 3 }, despues: { docId: 'canal_9', correo: '', canales: 2 } }]);
    expect(Object.keys(cambios)).toContain('canales');
    expect(etiquetaCampo('canales')).toBe('Número de canales');
  });
});

describe('8.ª ronda (Luis): el conteo vale en todos los módulos (claves distintas, listas anidadas)', () => {
  it('Tableros «Dependencia» con U+2009, U+202F y U+2003 escritos → 3', async () => {
    const { espaciosNormalizados, limpiarTexto, textosCrudos } = await import('../../src/admin/limpiar-texto');
    const entrada = { nombre_institucion: 'MINFIN', dependencia: 'Dirección\u2009de\u202fFinanzas\u2003Públicas', estado: 'activo' };
    const crudos = textosCrudos([7, entrada, 'v1']);
    expect(espaciosNormalizados({ dependencia: 'Dirección' }, { nombre_institucion: 'MINFIN', dependencia: limpiarTexto(entrada.dependencia) }, crudos))
      .toEqual([{ campo: 'dependencia', n: 3 }]);
  });

  it('métricas y KPIs (listas de objetos): se cuenta en el elemento que cambió, por su clave', async () => {
    const { espaciosNormalizados, limpiarTexto, textosCrudos } = await import('../../src/admin/limpiar-texto');
    const kpis = [{ titulo: 'Total\u00a0de vehículos', valor: '4\u202f612' }, { titulo: 'Instituciones', valor: '69' }];
    const crudos = textosCrudos(['vehiculos', kpis, 'v3']);
    const escrito = { metricas: kpis.map((k) => ({ titulo: limpiarTexto(k.titulo), valor: limpiarTexto(k.valor) })) };
    const guardado = { metricas: [{ titulo: 'Total', valor: '1' }, { titulo: 'Instituciones', valor: '69' }] };
    expect(espaciosNormalizados(guardado, escrito, crudos)).toEqual([{ campo: 'titulo', n: 1 }, { campo: 'valor', n: 1 }]);
  });

  it('Riesgo (anio, id, entrada) y Usuarios (uid, entrada): los argumentos que no son objetos no estorban', async () => {
    const { textosCrudos } = await import('../../src/admin/limpiar-texto');
    expect(textosCrudos(['2026', 3, { institucion: 'A\u00a0B', nota: 'sin raros' }, 'v'])).toEqual([{ clave: 'institucion', valor: 'A\u00a0B' }]);
  });
});

describe('8.ª ronda: Textos (traducciones) también normaliza y cuenta', () => {
  it('reemplaza uno por uno NBSP, U+2009, U+202F, U+3000; deja saltos de línea, espacios dobles y bordes', async () => {
    const { normalizarEspaciosEnLinea } = await import('../../src/admin/limpiar-texto');
    expect(normalizarEspaciosEnLinea(' Hola\u00a0{nombre},\n8:00\u202f-\u200916:00\u3000fin  ')).toEqual({ valor: ' Hola {nombre},\n8:00 - 16:00 fin  ', n: 4 });
    expect(normalizarEspaciosEnLinea('sin raros')).toEqual({ valor: 'sin raros', n: 0 });
  });
});
