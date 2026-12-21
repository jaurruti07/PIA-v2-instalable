// Textos del panel en palabras (tanda 1 de correcciones): concordancia de los mensajes por campo,
// búsqueda sin tildes ni mayúsculas, nombres de archivo de exportación, bitácora legible y lista de
// lo que contiene «Exportar todo».
import { describe, expect, it } from 'vitest';
import {
  coincideBusqueda, concordanciaDe, conjuntosExportables, detalleBitacoraVisible, filaBitacora, mensajeMaximo, mensajeMinimo,
  mensajeObligatorio, moduloBitacoraVisible, nombreArchivoPantalla, nombreConSiglas, registroBitacoraVisible, rolBitacoraVisible,
  textoAcotado, type EntradaBitacora, type PerfilOperador
} from '../../src/admin';

describe('mensajes por campo con concordancia', () => {
  it('toma género y número del artículo', () => {
    expect(concordanciaDe('Las siglas')).toEqual({ femenino: true, plural: true });
    expect(concordanciaDe('La institución')).toEqual({ femenino: true, plural: false });
    expect(concordanciaDe('El nombre')).toEqual({ femenino: false, plural: false });
    expect(concordanciaDe('Otros canales')).toEqual({ femenino: false, plural: true });
  });

  it('obligatorio, mínimo y máximo concuerdan', () => {
    expect(mensajeObligatorio('Las siglas')).toBe('Las siglas son obligatorias.');
    expect(mensajeObligatorio('La institución')).toBe('La institución es obligatoria.');
    expect(mensajeObligatorio('El nombre')).toBe('El nombre es obligatorio.');
    expect(mensajeMinimo('Las siglas', 2)).toBe('Las siglas deben tener al menos 2 caracteres.');
    expect(mensajeMaximo('Las siglas', 20, 25)).toBe('Las siglas admiten como máximo 20 caracteres (tienen 25).');
    expect(mensajeMaximo('El nombre', 200)).toBe('El nombre admite como máximo 200 caracteres.');
  });

  it('un campo vacío con mínimo dice «obligatorio», no «al menos N caracteres»', () => {
    const campos: Record<string, string> = {};
    textoAcotado(campos, 'nombre', '   ', 'El nombre', { min: 3, max: 10 });
    expect(campos.nombre).toBe('El nombre es obligatorio.');
    textoAcotado(campos, 'nombre', 'ab', 'El nombre', { min: 3, max: 10 });
    expect(campos.nombre).toBe('El nombre debe tener al menos 3 caracteres.');
  });
});

describe('búsqueda de las listas', () => {
  it('no distingue tildes ni mayúsculas y acepta varias palabras en cualquier orden', () => {
    const campos = ['Ministerio de Educación', 'MINEDUC'];
    expect(coincideBusqueda('educacion', campos)).toBe(true);
    expect(coincideBusqueda('EDUCACIÓN', campos)).toBe(true);
    expect(coincideBusqueda('mineduc ministerio', campos)).toBe(true);
    expect(coincideBusqueda('ministerio salud', campos)).toBe(false);
    expect(coincideBusqueda('   ', campos)).toBe(true);
  });
});

describe('nombres de archivo de exportación', () => {
  it('llevan el nombre del menú y la fecha', () => {
    const fecha = new Date(Date.UTC(2026, 11, 20, 12));
    const nombre = nombreArchivoPantalla('riesgo', 'csv', ['2025'], fecha);
    expect(nombre).toMatch(/\.csv$/);
    expect(nombre).toMatch(/riesgo/i);
    expect(nombre).toMatch(/2025/);
    expect(nombre).toMatch(/2026-12-20/);
    expect(nombreArchivoPantalla('bitacora', 'csv', [], fecha)).toMatch(/bit[aá]cora/i);
  });
});

describe('bitácora en palabras', () => {
  const entrada = (e: Partial<EntradaBitacora>): EntradaBitacora => ({
    id: 'x', timestamp: '2026-12-20 10:00', user: 'Ana (N.º 3)', userRole: 'data_operator_3', action: 'EDICIÓN',
    module: 'directorio', target: 'Ministerio de Salud', recordId: '12', details: 'Registro #12 actualizado.', cambios: {}, cambiosDeclarados: {}, valores: null, rutas: [], ...e
  } as EntradaBitacora);

  it('pantalla con el nombre del menú, también para entradas anteriores', () => {
    expect(moduloBitacoraVisible(entrada({}))).toBe('Directorio');
    expect(moduloBitacoraVisible(entrada({ module: 'metricas' }))).toBe('Métricas de portada');
    expect(moduloBitacoraVisible(entrada({ module: 'sistema', target: 'pages_visibility' }))).toBe('Visibilidad de páginas');
    expect(moduloBitacoraVisible(entrada({ module: 'users' }))).toBe('Usuarios');
  });

  it('rol sin sufijos internos', () => {
    expect(rolBitacoraVisible('admin')).toBe('Administrador(a)');
    expect(rolBitacoraVisible('script')).toBe('Script de administración');
    expect(rolBitacoraVisible('data_operator_871')).toBe('Operador(a) de datos N.º 871');
  });

  it('registro por nombre; destinos técnicos caen al identificador', () => {
    expect(registroBitacoraVisible(entrada({}))).toBe('Ministerio de Salud');
    expect(registroBitacoraVisible(entrada({ target: 'pia_directorio (FIREBASE)', recordId: '12' }))).toBe('12');
    expect(registroBitacoraVisible(entrada({ target: '', recordId: '' }))).toBe('—');
  });

  it('detalle sin «en FIREBASE»', () => {
    expect(detalleBitacoraVisible('Vehículo O-123ABC actualizado en FIREBASE. Actualizado por Ana.')).toBe('Vehículo O-123ABC actualizado. Por Ana.');
    const fila = filaBitacora(entrada({ details: 'Algo en FIREBASE.' }));
    expect(fila).toHaveLength(12);
    expect(fila.join(' ')).not.toMatch(/FIREBASE|data_operator/);
  });

  it('nombre con siglas sin repetir ni N/A', () => {
    expect(nombreConSiglas('Ministerio de Finanzas Públicas', 'MINFIN')).toBe('Ministerio de Finanzas Públicas (MINFIN)');
    expect(nombreConSiglas('CNC', 'CNC')).toBe('CNC');
    expect(nombreConSiglas('X', 'N/A')).toBe('X');
  });
});

describe('contenido de «Exportar todo»', () => {
  const perfil = (p: Partial<PerfilOperador>): PerfilOperador => ({
    uid: 'u', email: 'u@x.test', nombre: 'U', rol: 'data_operator', modulos: ['directorio'], estado: 'active', indiceOperador: 1, ...p
  });

  it('el administrador ve todos los conjuntos con nombre en español; el operador solo los suyos', () => {
    const todos = conjuntosExportables(perfil({ rol: 'admin', modulos: [] }));
    const propios = conjuntosExportables(perfil({}));
    expect(todos.length).toBeGreaterThan(propios.length);
    expect(propios.length).toBeGreaterThan(0);
    for (const c of todos) expect(c.nombre).not.toBe(c.clave);
    expect(propios.map((c) => c.clave)).not.toContain('usuarios');
  });
});
