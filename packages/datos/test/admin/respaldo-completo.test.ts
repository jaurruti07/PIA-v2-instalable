// «Exportar todo» debe llevar todo lo que el panel edita. La fuente de «lo que el panel puede escribir» es el
// catálogo de tablas del servidor: cada una tiene que estar en CONJUNTOS_EXPORTACION o, con motivo, en
// COLECCIONES_FUERA_DEL_RESPALDO. Si alguien agrega una tabla y olvida el respaldo, esta prueba falla.
import { describe, expect, it } from 'vitest';
import {
  COLECCIONES, COLECCIONES_FUERA_DEL_RESPALDO, COLECCION_TEXTOS_I18N, CONJUNTOS_EXPORTACION, conjuntosExportacion,
  puedeExportar, type PerfilOperador
} from '../../src/admin';
import { CATALOGO } from '../../../../apps/servidor/src/bd/catalogo';

const enRespaldo = new Set(Object.values(CONJUNTOS_EXPORTACION).flatMap(([cols]) => cols));

const perfil = (p: Partial<PerfilOperador>): PerfilOperador => ({
  uid: 'u', email: 'u@x.test', nombre: 'U', rol: 'data_operator', modulos: [], estado: 'active', indiceOperador: 2, ...p
});

describe('«Exportar todo» respalda todo lo que el panel edita', () => {
  it('toda tabla del panel está en un conjunto del respaldo o excluida con motivo', () => {
    const tablas = [...CATALOGO.keys()];
    expect(tablas).toEqual(expect.arrayContaining(['published_data', COLECCIONES.vehiculos, COLECCIONES.usersRoles, COLECCION_TEXTOS_I18N, COLECCIONES.auditLogs]));
    expect(tablas.filter((c) => !enRespaldo.has(c) && !(c in COLECCIONES_FUERA_DEL_RESPALDO))).toEqual([]);
  });

  it('incluye los textos e idiomas (pia_textos_i18n) y los roles; ninguna exclusión está también en el respaldo', () => {
    expect(enRespaldo.has(COLECCION_TEXTOS_I18N)).toBe(true);
    expect(enRespaldo.has(COLECCIONES.usersRoles)).toBe(true);
    for (const c of Object.keys(COLECCIONES_FUERA_DEL_RESPALDO)) expect(enRespaldo.has(c)).toBe(false);
  });

  it('los roles solo los exporta un administrador; los textos, cualquier operador', () => {
    const [, accesoUsuarios] = CONJUNTOS_EXPORTACION.usuarios ?? [[], null];
    const [, accesoTextos] = CONJUNTOS_EXPORTACION.textosI18n ?? [[], 'admin'];
    expect(puedeExportar(perfil({ rol: 'admin' }), accesoUsuarios)).toBe(true);
    expect(puedeExportar(perfil({ modulos: [] }), accesoUsuarios)).toBe(false); // operador con todos los módulos
    expect(puedeExportar(perfil({ modulos: ['users'] }), accesoUsuarios)).toBe(false);
    expect(puedeExportar(perfil({ modulos: ['directorio'] }), accesoTextos)).toBe(true);
    expect(puedeExportar(perfil({ modulos: ['directorio'], estado: 'inactive' }), ['directorio'])).toBe(false);
  });

  it('arma textosI18n (sobrescrituras ordenadas, descarta documentos inválidos) y usuarios (por índice)', () => {
    const out = conjuntosExportacion({
      [COLECCION_TEXTOS_I18N]: [
        { idioma: 'quc', espacio: 'comun', clave: 'menu.abrir', valor: 'B', estado: 'borrador', hash_es: 'abc', updated_by: 'a@x', updated_at_iso: '' },
        { idioma: 'es', espacio: 'comun', clave: 'menu.abrir', valor: 'A', estado: 'revisado', hash_es: 'abc', updated_by: 'a@x', updated_at_iso: '' },
        { idioma: 'xx', espacio: 'comun', clave: 'menu.abrir', valor: 'C', estado: 'revisado' }
      ],
      [COLECCIONES.usersRoles]: [
        { docId: 'b', email: 'b@x', display_name: 'B', role: 'data_operator', modules: ['canales'], status: 'active', operator_index: 3 },
        { docId: 'a', email: 'a@x', display_name: 'A', role: 'admin', modules: [], status: 'active', operator_index: 1 }
      ]
    }, ['textosI18n', 'usuarios']);
    const textos = out.textosI18n as { idioma: string; valor: string }[];
    expect(textos.map((t) => `${t.idioma}:${t.valor}`)).toEqual(['es:A', 'quc:B']);
    const usuarios = out.usuarios as { uid: string; rol: string }[];
    expect(usuarios.map((u) => `${u.uid}:${u.rol}`)).toEqual(['a:admin', 'b:data_operator']);
  });
});
