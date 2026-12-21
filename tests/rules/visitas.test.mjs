// tests/rules/visitas.test.mjs
// Pruebas adversarias de database.rules.json (auditoría de visitas en Realtime Database). Hablan con
// el emulador por la API REST, igual que el sitio público (POST con cuerpo text/plain) y el panel
// (`?auth=<token>`). Cada caso es un ataque concreto o el uso legítimo que debe seguir funcionando.
//
//   npm run test:rules        (emuladores nuevos, CI)
//   npm run test:rules:local  (emuladores ya en marcha; espacio de nombres desechable por corrida)
//
// El emulador acepta tokens sin firmar (alg "none"); en producción el token lo firma Firebase Auth.

import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HOST = process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9000';
const NS = `visitas-reglas-${randomBytes(4).toString('hex')}`;
const BASE = `http://${HOST}`;
const DIA_MS = 86_400_000;
const GT_MS = 6 * 3_600_000;

const diaHoy = () => Math.floor((Date.now() - GT_MS) / DIA_MS);
const id = () => randomBytes(16).toString('base64url').slice(0, 22);
const clave = () => `-${randomBytes(15).toString('base64url').slice(0, 19)}`;

function token(uid) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const ahora = Math.floor(Date.now() / 1000);
  return `${b({ alg: 'none', typ: 'JWT' })}.${b({
    iss: `https://securetoken.google.com/${NS}`, aud: NS, iat: ahora, exp: ahora + 3600, auth_time: ahora,
    sub: uid, user_id: uid, firebase: { sign_in_provider: 'password', identities: {} }
  })}.`;
}

/** Petición REST. `quien`: undefined = anónimo, 'owner' = sin reglas (preparar datos), o un uid. */
async function rest(metodo, ruta, { cuerpo, quien, params = {}, tipo = 'application/json' } = {}) {
  const q = new URLSearchParams({ ns: NS, ...params });
  const headers = {};
  if (quien === 'owner') headers.Authorization = 'Bearer owner';
  else if (quien) q.set('auth', token(quien));
  if (cuerpo !== undefined) headers['Content-Type'] = tipo;
  const r = await fetch(`${BASE}/${ruta}.json?${q}`, { method: metodo, headers, body: cuerpo === undefined ? undefined : (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)) });
  const texto = await r.text();
  return { ok: r.ok, status: r.status, datos: texto ? JSON.parse(texto) : null };
}

const permitido = (r) => assert.ok(r.ok, `debió permitirse (HTTP ${r.status}: ${JSON.stringify(r.datos)})`);
const negado = (r) => assert.ok(!r.ok && (r.status === 401 || r.status === 403), `debió negarse (HTTP ${r.status}: ${JSON.stringify(r.datos)})`);

const SV = { '.sv': 'timestamp' };
function vista(extra = {}) {
  return {
    tipo: 'vista', ts: SV, visitante: id(), sesion: id(), n: 1, ruta: '/es/vehiculos/', idioma: 'es',
    nuevo: true, dispositivo: 'movil', navegador: 'chrome', sistema: 'android', pantalla: '390x844', ventana: '390x700',
    zona_horaria: 'America/Guatemala', lengua: 'es-GT', referente: 'www.google.com', utm_fuente: 'facebook', ...extra
  };
}
const busqueda = (extra = {}) => ({ ...vista(), tipo: 'busqueda', n: 2, placa: 'O-123ABC', resultado: 'no_encontrada', origen: 'texto', ...extra });
const hoy = () => `visitas/eventos/d${diaHoy()}`;
const escribir = (evento, dia = hoy(), opciones = {}) => rest('POST', dia, { cuerpo: evento, tipo: 'text/plain;charset=UTF-8', ...opciones });

const ADMIN = 'uidAdmin';
const LECTOR = 'uidLector';
const OPERADOR = 'uidOperador'; // operador del panel sin el módulo «visits»: sin entrada
const OTRO_ADMIN = 'uidAdmin2';

// Lista de lectores de partida. Se restaura antes de cada prueba que la lee o la cambia: ninguna prueba
// depende de lo que otra haya dejado (antes, un permiso concedido por error en una se arrastraba a la
// siguiente y la hacía fallar en otro lugar).
const ACCESO_BASE = {
  [ADMIN]: { rol: 'admin', por: 'script', ts: 1 },
  [OTRO_ADMIN]: { rol: 'admin', por: 'script', ts: 1 },
  [LECTOR]: { rol: 'lector', por: 'script', ts: 1 }
};
async function restaurarAcceso() {
  const r = await rest('PUT', 'visitas_acceso', { quien: 'owner', cuerpo: ACCESO_BASE });
  assert.ok(r.ok, `no se pudo restaurar la lista de lectores: ${JSON.stringify(r.datos)}`);
}

// Horas inventadas por el cliente. La regla exige `ts === now` (igualdad exacta con la hora del
// servidor al evaluar la escritura, en milisegundos). Un valor del cliente solo pasa si es EXACTAMENTE
// esa hora del servidor, es decir, si no es falso; por eso las pruebas usan valores que no pueden
// coincidir con `now` (antes se probaba con Date.now(), que en el mismo equipo coincide a veces con el
// reloj del emulador y hacía que la prueba fallara al azar sin que la regla tuviera un hueco).
const HORAS_FALSAS = () => [Date.now() - 60_000, Date.now() + 60_000, Date.now() - DIA_MS, 0, 1];

before(async () => {
  const reglas = fs.readFileSync(path.join(ROOT, 'database.rules.json'), 'utf8');
  const r = await fetch(`${BASE}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: reglas });
  assert.ok(r.ok, `no se pudieron cargar las reglas: ${await r.text()}`);
  await restaurarAcceso();
  // Días viejos y recientes para las pruebas de depuración.
  const ev = { tipo: 'vista', ts: 1, visitante: id(), sesion: id(), n: 1, ruta: '/', idioma: 'es' };
  await rest('PATCH', 'visitas/eventos', {
    quien: 'owner',
    cuerpo: { [`d${diaHoy() - 400}`]: { [clave()]: ev }, [`d${diaHoy() - 31}`]: { [clave()]: ev }, [`d${diaHoy() - 5}`]: { [clave()]: ev } }
  });
});

after(async () => {
  // El emulador queda limpio: se borra todo el espacio de nombres de esta corrida.
  await rest('DELETE', '', { quien: 'owner' });
});

describe('Escritura anónima de eventos (sitio público)', () => {
  it('acepta el recorrido guiado automático y el abierto por la persona', async () => {
    for (const detalle of ['automatico', 'abierto', 'terminado']) permitido(await escribir(vista({ tipo: 'recorrido', detalle })));
  });

  it('permite agregar una vista válida hoy (POST text/plain, hora del servidor)', async () => {
    const r = await escribir(vista());
    permitido(r);
    const leido = await rest('GET', `${hoy()}/${r.datos.name}`, { quien: 'owner' });
    assert.ok(Math.abs(leido.datos.ts - Date.now()) < 60_000, 'ts debe ser la hora del servidor');
  });

  it('permite una búsqueda con placa y resultado, y una denuncia', async () => {
    permitido(await escribir(busqueda()));
    permitido(await escribir({ ...busqueda(), tipo: 'denuncia', origen: undefined }));
  });

  it('rechaza una búsqueda sin placa o sin resultado', async () => {
    const { placa: _p, ...sinPlaca } = busqueda();
    negado(await escribir(sinPlaca));
    const { resultado: _r, ...sinResultado } = busqueda();
    negado(await escribir(sinResultado));
  });

  it('rechaza un evento con un campo de más', async () => {
    negado(await escribir(vista({ ip: '190.0.0.1' })));
    negado(await escribir(vista({ texto: 'hola' })));
  });

  it('rechaza la hora inventada por el cliente', async () => {
    for (const ts of HORAS_FALSAS()) negado(await escribir(vista({ ts })));
    negado(await escribir(vista({ ts: 'ahora' })));
  });

  it('rechaza escribir en otro día que no sea hoy (hora de Guatemala)', async () => {
    negado(await escribir(vista(), `visitas/eventos/d${diaHoy() - 1}`));
    negado(await escribir(vista(), `visitas/eventos/d${diaHoy() + 1}`));
    negado(await escribir(vista(), 'visitas/eventos/hoy'));
  });

  it('rechaza valores demasiado largos o fuera de la lista', async () => {
    negado(await escribir(vista({ ruta: `/${'a'.repeat(200)}` })));
    negado(await escribir(vista({ referente: 'x'.repeat(101) })));
    negado(await escribir(vista({ utm_campana: 'X'.repeat(81) })));
    negado(await escribir(busqueda({ placa: 'O-123ABC<script>' })));
    negado(await escribir(vista({ tipo: 'compra' })));
    negado(await escribir(vista({ idioma: 'fr' })));
    negado(await escribir(vista({ n: 0 })));
    negado(await escribir(vista({ n: 1.5 })));
    negado(await escribir(vista({ ms_anterior: 86_400_001 })));
    negado(await escribir(vista({ visitante: 'corto' })));
    negado(await escribir(vista({ detalle: 'Con Mayúsculas' })));
  });

  it('rechaza una carga enorme (cuerpo de 1 MB)', async () => {
    negado(await escribir(vista({ detalle: 'a'.repeat(1_000_000) })));
  });

  it('rechaza sobrescribir o borrar un evento existente', async () => {
    const r = await escribir(vista());
    permitido(r);
    negado(await rest('PUT', `${hoy()}/${r.datos.name}`, { cuerpo: vista() }));
    negado(await rest('PATCH', `${hoy()}/${r.datos.name}`, { cuerpo: { ruta: '/es/' } }));
    negado(await rest('DELETE', `${hoy()}/${r.datos.name}`));
    negado(await rest('DELETE', hoy()));
    negado(await rest('DELETE', 'visitas'));
  });

  it('rechaza claves que no son de push', async () => {
    negado(await rest('PUT', `${hoy()}/mi-clave`, { cuerpo: vista() }));
  });

  it('rechaza escribir fuera de /visitas/eventos', async () => {
    negado(await rest('POST', 'visitas', { cuerpo: vista() }));
    negado(await rest('PUT', `visitas_acceso/${'atacante'}`, { cuerpo: { rol: 'admin', por: 'atacante', ts: SV } }));
    negado(await rest('PUT', 'cualquier/cosa', { cuerpo: { a: 1 } }));
  });
});

describe('Lectura', () => {
  beforeEach(restaurarAcceso);
  it('niega leer al anónimo (eventos, un día, lista de días, lista de lectores)', async () => {
    negado(await rest('GET', 'visitas/eventos'));
    negado(await rest('GET', hoy()));
    negado(await rest('GET', 'visitas/eventos', { params: { shallow: 'true' } }));
    negado(await rest('GET', 'visitas_acceso'));
    negado(await rest('GET', ''));
  });

  it('niega leer a un operador con sesión pero sin entrada en la lista de lectores', async () => {
    negado(await rest('GET', hoy(), { quien: OPERADOR }));
    negado(await rest('GET', 'visitas/eventos', { quien: OPERADOR, params: { shallow: 'true' } }));
    negado(await rest('GET', 'visitas_acceso', { quien: OPERADOR }));
  });

  it('el lector lee los días y su propia entrada, pero no la lista completa', async () => {
    permitido(await rest('GET', hoy(), { quien: LECTOR }));
    permitido(await rest('GET', 'visitas/eventos', { quien: LECTOR, params: { shallow: 'true' } }));
    const propia = await rest('GET', `visitas_acceso/${LECTOR}`, { quien: LECTOR });
    permitido(propia);
    assert.equal(propia.datos.rol, 'lector');
    negado(await rest('GET', 'visitas_acceso', { quien: LECTOR }));
    negado(await rest('GET', `visitas_acceso/${ADMIN}`, { quien: LECTOR }));
  });

  it('el administrador lee la lista de lectores', async () => {
    permitido(await rest('GET', 'visitas_acceso', { quien: ADMIN }));
  });
});

describe('Depuración de días viejos', () => {
  it('el lector no puede borrar días', async () => {
    negado(await rest('DELETE', `visitas/eventos/d${diaHoy() - 400}`, { quien: LECTOR }));
  });

  it('nadie borra los últimos 30 días, ni el administrador', async () => {
    negado(await rest('DELETE', `visitas/eventos/d${diaHoy() - 5}`, { quien: ADMIN }));
    negado(await rest('PATCH', 'visitas/eventos', { quien: ADMIN, cuerpo: { [`d${diaHoy() - 5}`]: null } }));
    negado(await rest('PATCH', 'visitas', { quien: ADMIN, cuerpo: { [`eventos/d${diaHoy() - 5}`]: null, [`depuraciones/d${diaHoy() - 5}`]: { por: ADMIN, ts: SV } } }));
    negado(await rest('DELETE', hoy(), { quien: ADMIN }));
    negado(await rest('DELETE', 'visitas/eventos', { quien: ADMIN }));
  });

  it('el administrador no puede modificar un día viejo, solo borrarlo entero', async () => {
    negado(await rest('PUT', `visitas/eventos/d${diaHoy() - 400}`, { quien: ADMIN, cuerpo: { [clave()]: vista() } }));
  });

  it('borrar un día viejo sin su marca de depuración se rechaza (también por la API, a mano)', async () => {
    negado(await rest('DELETE', `visitas/eventos/d${diaHoy() - 400}`, { quien: ADMIN }));
    negado(await rest('PATCH', 'visitas/eventos', { quien: ADMIN, cuerpo: { [`d${diaHoy() - 400}`]: null } }));
    // Marca de otra cuenta, sin hora del servidor o con campos de más: rechazada.
    const dia = `d${diaHoy() - 400}`;
    negado(await rest('PATCH', 'visitas', { quien: ADMIN, cuerpo: { [`eventos/${dia}`]: null, [`depuraciones/${dia}`]: { por: OPERADOR, ts: SV } } }));
    for (const ts of HORAS_FALSAS()) {
      negado(await rest('PATCH', 'visitas', { quien: ADMIN, cuerpo: { [`eventos/${dia}`]: null, [`depuraciones/${dia}`]: { por: ADMIN, ts } } }));
    }
    negado(await rest('PATCH', 'visitas', { quien: ADMIN, cuerpo: { [`eventos/${dia}`]: null, [`depuraciones/${dia}`]: { por: ADMIN, ts: SV, nota: 'x' } } }));
    const dias = await rest('GET', 'visitas/eventos', { quien: ADMIN, params: { shallow: 'true' } });
    assert.equal(dias.datos[dia], true);
  });

  it('una marca sola (sin borrar el día, o de un día que no existe) se rechaza', async () => {
    negado(await rest('PUT', `visitas/depuraciones/d${diaHoy() - 400}`, { quien: ADMIN, cuerpo: { por: ADMIN, ts: SV } }));
    negado(await rest('PUT', `visitas/depuraciones/d${diaHoy() - 900}`, { quien: ADMIN, cuerpo: { por: ADMIN, ts: SV } }));
    negado(await rest('PUT', `visitas/depuraciones/d${diaHoy() - 400}`, { quien: LECTOR, cuerpo: { por: LECTOR, ts: SV } }));
  });

  it('el administrador borra días de más de 30 días con su marca, en una escritura de varias rutas', async () => {
    const viejos = [`d${diaHoy() - 400}`, `d${diaHoy() - 31}`];
    const cuerpo = {};
    for (const d of viejos) { cuerpo[`eventos/${d}`] = null; cuerpo[`depuraciones/${d}`] = { por: ADMIN, ts: SV }; }
    permitido(await rest('PATCH', 'visitas', { quien: ADMIN, cuerpo }));
    const dias = await rest('GET', 'visitas/eventos', { quien: ADMIN, params: { shallow: 'true' } });
    assert.equal(dias.datos[viejos[0]], undefined);
    assert.equal(dias.datos[`d${diaHoy() - 5}`], true);
    const marcas = await rest('GET', 'visitas/depuraciones', { quien: ADMIN });
    permitido(marcas);
    for (const d of viejos) {
      assert.equal(marcas.datos[d].por, ADMIN);
      assert.ok(Math.abs(marcas.datos[d].ts - Date.now()) < 60_000, 'la marca lleva la hora del servidor');
    }
  });

  it('las marcas no se pueden borrar ni cambiar, y solo las lee la administración', async () => {
    const d = `d${diaHoy() - 400}`;
    negado(await rest('DELETE', `visitas/depuraciones/${d}`, { quien: ADMIN }));
    negado(await rest('PUT', `visitas/depuraciones/${d}`, { quien: ADMIN, cuerpo: { por: ADMIN, ts: SV } }));
    negado(await rest('DELETE', 'visitas/depuraciones', { quien: ADMIN }));
    negado(await rest('GET', 'visitas/depuraciones', { quien: LECTOR }));
    negado(await rest('GET', 'visitas/depuraciones'));
  });
});

describe('Lista de lectores (/visitas_acceso)', () => {
  beforeEach(restaurarAcceso);
  const entrada = (rol, por) => ({ rol, por, ts: SV });

  it('un lector no puede darse ni dar acceso', async () => {
    negado(await rest('PUT', `visitas_acceso/${OPERADOR}`, { quien: LECTOR, cuerpo: entrada('lector', LECTOR) }));
    negado(await rest('PUT', `visitas_acceso/${LECTOR}`, { quien: LECTOR, cuerpo: entrada('admin', LECTOR) }));
  });

  it('un operador sin entrada no puede darse acceso', async () => {
    negado(await rest('PUT', `visitas_acceso/${OPERADOR}`, { quien: OPERADOR, cuerpo: entrada('admin', OPERADOR) }));
  });

  it('el administrador no puede cambiar su propia entrada (ni borrarse)', async () => {
    negado(await rest('PUT', `visitas_acceso/${ADMIN}`, { quien: ADMIN, cuerpo: entrada('lector', ADMIN) }));
    negado(await rest('DELETE', `visitas_acceso/${ADMIN}`, { quien: ADMIN }));
  });

  it('rechaza entradas mal formadas: otro autor, hora inventada, rol desconocido, campo de más', async () => {
    negado(await rest('PUT', `visitas_acceso/${OPERADOR}`, { quien: ADMIN, cuerpo: entrada('lector', OTRO_ADMIN) }));
    for (const ts of HORAS_FALSAS()) negado(await rest('PUT', `visitas_acceso/${OPERADOR}`, { quien: ADMIN, cuerpo: { rol: 'lector', por: ADMIN, ts } }));
    negado(await rest('PUT', `visitas_acceso/${OPERADOR}`, { quien: ADMIN, cuerpo: entrada('dueño', ADMIN) }));
    negado(await rest('PUT', `visitas_acceso/${OPERADOR}`, { quien: ADMIN, cuerpo: { ...entrada('lector', ADMIN), modulos: 'todos' } }));
    negado(await rest('PUT', 'visitas_acceso/uid-con-guion', { quien: ADMIN, cuerpo: entrada('lector', ADMIN) }));
    // Nada de lo anterior quedó escrito.
    assert.equal((await rest('GET', `visitas_acceso/${OPERADOR}`, { quien: 'owner' })).datos, null);
  });

  it('el administrador da acceso; al quitarlo (usuario desactivado) la lectura se niega de inmediato', async () => {
    assert.equal((await rest('GET', `visitas_acceso/${OPERADOR}`, { quien: 'owner' })).datos, null, 'el operador empieza sin entrada');
    negado(await rest('GET', hoy(), { quien: OPERADOR }));
    permitido(await rest('PUT', `visitas_acceso/${OPERADOR}`, { quien: ADMIN, cuerpo: entrada('lector', ADMIN) }));
    permitido(await rest('GET', hoy(), { quien: OPERADOR }));
    permitido(await rest('PATCH', 'visitas_acceso', { quien: ADMIN, cuerpo: { [OPERADOR]: null } }));
    negado(await rest('GET', hoy(), { quien: OPERADOR }));
  });

  it('un administrador puede quitar a otro administrador (desactivado en el panel)', async () => {
    permitido(await rest('DELETE', `visitas_acceso/${OTRO_ADMIN}`, { quien: ADMIN }));
    negado(await rest('GET', hoy(), { quien: OTRO_ADMIN }));
  });
});
