// Ningún mensaje interno de la base llega a la interfaz desde el motor del panel.
//
// 1. Conducta: con una base que falla en todo («permission denied for table …»), las funciones públicas de
//    «Textos e idiomas» devuelven o lanzan solo mensajes de ErrorDatos (MENSAJES), también en
//    `fallidos[].motivo` de la importación por lotes.
// 2. Guardia estática: el código de src/admin no lee `.message` de un error ni lo convierte a texto,
//    salvo errores.ts (el traductor). Así un atajo nuevo como `err.message` hace fallar la prueba.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ErrorDatos, MENSAJES, aErrorDatos } from '../../src/admin';
import type { BaseDocumentos } from '../../src/admin/almacen';
import type { ContextoEscritura } from '../../src/admin/motor/textos-contexto';
import { crearTraduccionesMotor } from '../../src/admin/motor/traducciones';
import type { PerfilOperador } from '../../src/admin';

const MENSAJE_INTERNO = 'permission denied for table pia_textos_i18n';
const rechazo = () => Promise.reject(Object.assign(new Error(MENSAJE_INTERNO), { code: '42501' }));
const db: BaseDocumentos = { leer: rechazo, consultar: rechazo, contar: rechazo, escribir: rechazo, transaccion: rechazo };

const PERFIL: PerfilOperador = { uid: 'u', email: 'u@x.test', nombre: 'U', rol: 'admin', modulos: [], estado: 'active', indiceOperador: 1 };

function contexto(): ContextoEscritura {
  return {
    db,
    perfil: () => PERFIL,
    exigirModulo: () => PERFIL,
    correo: () => PERFIL.email,
    firma: () => 'Operador 1 (U)',
    protegido: async (fn) => { try { return await fn(); } catch (e) { throw aErrorDatos(e); } },
    listarTodo: () => rechazo(),
    escribirDoc: () => rechazo(),
    regenerar: () => Promise.resolve([]),
    terminar: (valor) => Promise.resolve({ valor, publicacionPendiente: [], bitacoraFallida: false }),
    transaccion: () => rechazo(),
    bitacora: () => Promise.resolve(true)
  };
}

const CAMBIO = {
  idioma: 'quc', espacio: 'comun', clave: 'menu.abrir', valor: 'Kajaqik', estado: 'borrador', esReferencia: 'Abrir menú', version: ''
} as const;

function sinMensajeInterno(texto: string): void {
  expect(texto).not.toMatch(/permission|denied|pia_textos|42501/);
}

describe('motor del panel: errores de la base traducidos', () => {
  it('aplicarCambiosTextos: el motivo de un lote fallido es el mensaje traducido', async () => {
    const t = crearTraduccionesMotor(contexto());
    const r = await t.aplicarCambiosTextos([CAMBIO], 'Prueba');
    expect(r.fallidos).toHaveLength(1);
    expect(r.fallidos[0]?.motivo).toBe(MENSAJES.interno);
    for (const f of r.fallidos) sinMensajeInterno(f.motivo);
  });

  it('guardarTexto, leerTextosIdioma y republicarTextos lanzan ErrorDatos con mensaje propio', async () => {
    const t = crearTraduccionesMotor(contexto());
    for (const llamada of [() => t.guardarTexto(CAMBIO), () => t.leerTextosIdioma('quc')]) {
      const err = await llamada().then(() => null, (e: unknown) => e);
      expect(err).toBeInstanceOf(ErrorDatos);
      sinMensajeInterno((err as Error).message);
    }
    // republicarTextos informa las claves fallidas, sin mensajes.
    expect(await t.republicarTextos('quc')).toEqual(['i18n_quc']);
  });
});

describe('guardia estática: src/admin no copia mensajes de error a la interfaz', () => {
  const RAIZ = fileURLToPath(new URL('../../src/admin', import.meta.url));
  const archivos = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : p.endsWith('.ts') && !p.includes('.generado.') ? [p] : [];
  });

  it('nadie fuera de errores.ts lee err.message ni hace String(err)', () => {
    const hallazgos: string[] = [];
    for (const f of archivos(RAIZ)) {
      if (path.basename(f) === 'errores.ts') continue;
      readFileSync(f, 'utf8').split('\n').forEach((linea, i) => {
        if (/\b(err|error|e|ex|causa)\.message\b|String\((err|error|e|ex)\)/.test(linea)) hallazgos.push(`${path.relative(RAIZ, f)}:${i + 1}`);
      });
    }
    expect(hallazgos).toEqual([]);
  });
});
