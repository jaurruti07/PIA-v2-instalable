// Configuración del arranque y piezas sin base: contraseñas y registro.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ErrorConfig, leerConfig } from '../src/config';
import { calcularHash, verificarContrasena } from '../src/seguridad/contrasenas';
import { crearRegistro, describirError } from '../src/seguridad/registro';
import { contrasenaNueva } from './apoyo';

const MINIMA = {
  PIA_BD_PUBLICO_URL: 'postgres://pia_publico:clave-a@127.0.0.1/pia', PIA_BD_ADMIN_URL: 'postgres://pia_admin:clave-b@127.0.0.1/pia',
  PIA_ORIGEN_PANEL: 'https://panel.ejemplo.gob.gt'
};
function problemas(env: Record<string, string | undefined>): string[] {
  try {
    leerConfig(env);
  } catch (err) {
    assert.ok(err instanceof ErrorConfig);
    assert.doesNotMatch(err.message, /clave-/, 'el mensaje no repite el valor de una variable');
    return err.problemas.map((p) => p.split(':')[0] ?? '');
  }
  return [];
}

describe('configuración', () => {
  it('con lo mínimo toma los valores del contrato', () => {
    const c = leerConfig(MINIMA);
    assert.deepEqual([c.puertoPublico, c.puertoPanel, c.escuchar, c.proxies, c.guardarIp, c.sinTls], [8080, 8081, '127.0.0.1', 0, false, false]);
    assert.deepEqual(c.limites, { placas: 120, visitas: 240, general: 600, ingresos: 10 });
    assert.deepEqual([c.smtpUrl, c.correoRemitente], [null, null]);
  });

  it('la IP de las visitas solo se guarda con «si»', () => {
    for (const [v, esperado] of [['si', true], ['sí', true], ['SI', true], ['1', true], ['no', false], ['0', false], ['', false]] as const) {
      assert.equal(leerConfig({ ...MINIMA, PIA_VISITAS_GUARDAR_IP: v }).guardarIp, esperado, v);
    }
    assert.deepEqual(problemas({ ...MINIMA, PIA_VISITAS_GUARDAR_IP: 'true' }), ['PIA_VISITAS_GUARDAR_IP']);
  });

  it('junta todos los problemas y no arranca con ninguno', () => {
    assert.deepEqual(problemas({}), ['PIA_BD_PUBLICO_URL', 'PIA_BD_ADMIN_URL', 'PIA_ORIGEN_PANEL']);
    const casos: [Record<string, string>, string][] = [
      [{ PIA_BD_PUBLICO_URL: 'mysql://x' }, 'PIA_BD_PUBLICO_URL'], [{ PIA_BD_PUBLICO_URL: MINIMA.PIA_BD_ADMIN_URL }, 'PIA_BD_PUBLICO_URL'],
      [{ PIA_ORIGEN_PANEL: 'http://panel.ejemplo.gob.gt' }, 'PIA_ORIGEN_PANEL'], [{ PIA_ORIGEN_PANEL: 'https://panel.ejemplo.gob.gt/' }, 'PIA_ORIGEN_PANEL'],
      [{ PIA_ORIGEN_PANEL: '*' }, 'PIA_ORIGEN_PANEL'], [{ PIA_PUERTO_PANEL: '8080' }, 'PIA_PUERTO_PANEL'], [{ PIA_PROXIES: 'true' }, 'PIA_PROXIES'],
      [{ PIA_LIMITE_PLACAS: '0' }, 'PIA_LIMITE_PLACAS'], [{ PIA_LIMITE_INGRESOS: 'x' }, 'PIA_LIMITE_INGRESOS'],
      [{ PIA_SMTP_URL: 'smtps://correo.ejemplo.gob.gt' }, 'PIA_CORREO_REMITENTE'], [{ PIA_COOKIE_INSEGURA: '1', NODE_ENV: 'production' }, 'PIA_COOKIE_INSEGURA']
    ];
    for (const [cambio, esperado] of casos) assert.deepEqual(problemas({ ...MINIMA, ...cambio }), [esperado], JSON.stringify(cambio));
  });
});

describe('contraseñas', () => {
  it('cada cálculo lleva su sal, y solo la correcta coincide', async () => {
    const clave = contrasenaNueva();
    const [a, b] = await Promise.all([calcularHash(clave), calcularHash(clave)]);
    assert.notEqual(a, b);
    assert.match(a, /^scrypt\$\d+\$8\$1\$/);
    assert.ok(!a.includes(clave));
    assert.equal(await verificarContrasena(clave, a), true);
    // La misma letra escrita con tilde combinada es la misma contraseña.
    assert.equal(await verificarContrasena(clave.normalize('NFD'), a), true);
    assert.equal(await verificarContrasena(`${clave} `, a), false);
    assert.equal(await verificarContrasena(clave, null), false);
  });
});

describe('registro', () => {
  it('una línea JSON por evento; de un error se tapa el dato que cita', () => {
    const lineas: string[] = [];
    const registro = crearRegistro((l) => { lineas.push(l); });
    registro('error', 'prueba', describirError(new Error('invalid input syntax for type integer: "O-648BCB"\nsegunda')));
    registro('info', 'otra', { a: 1 });
    assert.equal(lineas.length, 2);
    assert.ok(lineas.every((l) => l.endsWith('\n') && l.indexOf('\n') === l.length - 1));
    assert.ok(!lineas[0]?.includes('648BCB'));
    assert.equal((JSON.parse(lineas[1] ?? '') as { evento: string }).evento, 'otra');
  });
});
