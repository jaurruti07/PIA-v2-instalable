// Errores de la función `crearUsuario` en el panel: cada código del servidor llega como un ErrorDatos con
// su mensaje en español; sin la función (no desplegada, plan sin funciones) se indica el respaldo.
import { describe, expect, it } from 'vitest';
import { ErrorDatos } from '../../src/admin/errores';
import { errorDeFuncion } from '../../src/admin/firebase/alta-usuario';
import { MENSAJES_ALTA } from '../../src/admin/mensajes-alta';

const deFuncion = (code: string, message: string, details?: unknown) => Object.assign(new Error(message), { code: `functions/${code}`, details });

describe('errorDeFuncion', () => {
  it.each([
    ['unauthenticated', 'sesion', MENSAJES_ALTA.sinSesion],
    ['permission-denied', 'permiso', MENSAJES_ALTA.sinPermiso],
    ['failed-precondition', 'reautenticar', MENSAJES_ALTA.reautenticar],
    ['resource-exhausted', 'limite', MENSAJES_ALTA.limite],
    ['out-of-range', 'interno', MENSAJES_ALTA.agotado]
  ])('%s → %s con el mensaje propio, nunca el texto que trae el error', (code, codigo, mensaje) => {
    const e = errorDeFuncion(deFuncion(code, '<b>texto inyectado</b>', { campos: {} }));
    expect(e).toBeInstanceOf(ErrorDatos);
    expect([e.codigo, e.message]).toEqual([codigo, mensaje]);
  });

  it('invalid-argument conserva los errores por campo (solo textos)', () => {
    const e = errorDeFuncion(deFuncion('invalid-argument', 'Revise los campos.', { campos: { email: 'El correo tiene una letra de otro alfabeto.', x: 3 } }));
    expect(e.codigo).toBe('validacion');
    expect(e.campos).toEqual({ email: 'El correo tiene una letra de otro alfabeto.' });
  });

  it('already-exists marca el campo correo y distingue la cuenta sin rol', () => {
    const e = errorDeFuncion(deFuncion('already-exists', 'x', { campos: { email: MENSAJES_ALTA.duplicadoConRol } }));
    expect([e.codigo, e.campos.email]).toEqual(['duplicado', MENSAJES_ALTA.duplicadoConRol]);
    expect(errorDeFuncion(deFuncion('already-exists', 'x', { campos: { email: MENSAJES_ALTA.duplicadoSinRol } })).message).toBe(MENSAJES_ALTA.duplicadoSinRol);
    expect(errorDeFuncion(deFuncion('already-exists', 'x', { campos: { email: 'otro' } })).message).toBe(MENSAJES_ALTA.duplicadoConRol);
  });

  it('internal de la función (con detalles): «interno»; sin detalles (bloqueo, plan): «no-disponible»', () => {
    expect(errorDeFuncion(deFuncion('internal', 'x', { campos: {} })).codigo).toBe('interno');
    expect(errorDeFuncion(deFuncion('internal', 'internal')).codigo).toBe('no-disponible');
  });

  it('función no desplegada o sin plan: «no-disponible» con el procedimiento de respaldo', () => {
    for (const err of [deFuncion('not-found', 'NOT FOUND'), deFuncion('internal', 'internal')]) {
      const e = errorDeFuncion(err);
      expect(e.codigo).toBe('no-disponible');
      expect(e.message).toContain('npm run usuarios:crear');
    }
  });

  it('7.ª ronda (R7-B1): sin respuesta (500 sin detalles) dice cómo comprobar si se creó; «ocupado» y «alta en curso» con su texto', () => {
    expect(errorDeFuncion(deFuncion('internal', 'internal')).message).toMatch(/Actualice la lista de usuarios.*Restablecer contraseña/);
    expect(errorDeFuncion(deFuncion('internal', 'x', { campos: {} })).message).toMatch(/si la cuenta aparece, se creó; use «Restablecer contraseña»/);
    expect(errorDeFuncion(deFuncion('unavailable', 'x', { campos: {} }))).toMatchObject({ codigo: 'ocupado', message: MENSAJES_ALTA.ocupado });
    expect(errorDeFuncion(deFuncion('already-exists', 'x', { campos: { email: MENSAJES_ALTA.enCurso } })).message).toBe(MENSAJES_ALTA.enCurso);
  });

  it('sin red: «sin-conexion»; un error desconocido no filtra su texto', () => {
    expect(errorDeFuncion(deFuncion('unavailable', 'x')).codigo).toBe('sin-conexion');
    const e = errorDeFuncion(new Error('stack interno con /ruta/secreta'));
    expect(e.codigo).toBe('interno');
    expect(e.message).not.toContain('/ruta/secreta');
  });
});
