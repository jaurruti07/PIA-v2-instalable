// Ningún mensaje interno de Firebase llega a la interfaz desde la capa de datos del panel.
//
// 1. Conducta: con Firestore simulado que rechaza todo con un FirebaseError («Missing or insufficient
//    permissions.»), las funciones públicas de «Textos e idiomas» devuelven o lanzan solo mensajes de
//    ErrorDatos (MENSAJES), también en `fallidos[].motivo` de la importación por lotes.
// 2. Guardia estática: el código de src/admin no lee `.message` de un error ni lo convierte a texto,
//    salvo errores.ts (el traductor). Así un atajo nuevo como `err.message` hace fallar la prueba.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FirebaseError } from 'firebase/app';
import type * as FirestoreLite from 'firebase/firestore/lite';
import { describe, expect, it, vi } from 'vitest';

const MENSAJE_INTERNO = 'Missing or insufficient permissions.';
const rechazo = () => Promise.reject(new FirebaseError('permission-denied', MENSAJE_INTERNO));

vi.mock('firebase/firestore/lite', async (original) => {
  const real = await original<typeof FirestoreLite>();
  return {
    ...real,
    doc: (..._a: unknown[]) => ({ id: 'x', path: 'x/x' }),
    collection: (..._a: unknown[]) => ({ id: 'x', path: 'x' }),
    where: (..._a: unknown[]) => ({}),
    runTransaction: rechazo,
    setDoc: rechazo,
    getDoc: rechazo
  };
});

const { ErrorDatos, MENSAJES, aErrorDatos } = await import('../../src/admin');
const { crearTraduccionesFirebase } = await import('../../src/admin/firebase/traducciones');
import type { ContextoEscritura } from '../../src/admin/firebase/textos-contexto';
import type { PerfilOperador } from '../../src/admin';

const PERFIL: PerfilOperador = { uid: 'u', email: 'u@x.test', nombre: 'U', rol: 'admin', modulos: [], estado: 'active', indiceOperador: 1 };

function contexto(): ContextoEscritura {
  return {
    db: {} as ContextoEscritura['db'],
    perfil: () => PERFIL,
    exigirModulo: () => PERFIL,
    correo: () => PERFIL.email,
    firma: () => 'Operador 1 (U)',
    protegido: async (fn) => { try { return await fn(); } catch (e) { throw aErrorDatos(e); } },
    listarTodo: () => rechazo(),
    escribirDoc: () => rechazo(),
    regenerar: () => Promise.resolve([]),
    terminar: (valor) => Promise.resolve({ valor, publicacionPendiente: [], bitacoraFallida: false }),
    // La transacción con bitácora rechaza igual que Firestore (runTransaction simulado).
    transaccion: () => rechazo(),
    bitacora: () => Promise.resolve(true)
  };
}

const CAMBIO = {
  idioma: 'quc', espacio: 'comun', clave: 'menu.abrir', valor: 'Kajaqik', estado: 'borrador', esReferencia: 'Abrir menú', version: ''
} as const;

function sinMensajeInterno(texto: string): void {
  expect(texto).not.toContain('Missing');
  expect(texto).not.toContain('permission-denied');
  expect(texto).not.toMatch(/FirebaseError|firestore\//);
}

describe('capa de datos del panel: errores de Firebase traducidos', () => {
  it('aplicarCambiosTextos: el motivo de un lote fallido es el mensaje traducido', async () => {
    const t = crearTraduccionesFirebase(contexto());
    const r = await t.aplicarCambiosTextos([CAMBIO], 'Prueba');
    expect(r.fallidos).toHaveLength(1);
    expect(r.fallidos[0]?.motivo).toBe(MENSAJES.permiso);
    for (const f of r.fallidos) sinMensajeInterno(f.motivo);
  });

  it('guardarTexto, leerTextosIdioma y republicarTextos lanzan ErrorDatos con mensaje propio', async () => {
    const t = crearTraduccionesFirebase(contexto());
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
