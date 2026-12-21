// Alta de usuarios en el servidor (función `crearUsuario` y script), con dobles de Auth y Firestore:
// matriz de autorización, validación (con correos de apariencia engañosa), duplicados, límite por
// autor, escritura atómica con bitácora y sello, deshacer la cuenta si falla, y que el enlace nunca
// se registre.
import { describe, expect, it } from 'vitest';
import {
  ACCION_ALTA_USUARIO, CODIGO_HTTPS, ErrorAlta, MAX_ALTAS_POR_HORA, atenderAlta, entradaDeSolicitud,
  MAX_ALTAS_EN_CURSO, MAX_INDICE_OPERADOR, PLAZO_ALTA_MS, RUTA_CONTADOR_OPERADORES, VIGENCIA_EN_CURSO_MS, altaDeUsuario, rutaAltaEnCurso, rutaVentanaAltas,
  type AuthAdminAlta, type BaseAlta, type DocumentoAlta, type MotivoAlta, type SolicitudAlta, type TransaccionAlta
} from '../../src/admin/servidor';
import { MENSAJES_ALTA } from '../../src/admin/mensajes-alta';

const AHORA = Date.UTC(2026, 11, 21, 15, 0, 0);
const ADMIN = 'uid-admin';
const ENLACE = 'https://demo-pia.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=CODIGO-SECRETO&apiKey=x&lang=en';

interface OpcionesDobles {
  roles?: Record<string, Record<string, unknown>>; cuentas?: Record<string, string>; altas?: number;
  /** Falla toda escritura (la reserva incluida). */
  fallaEscritura?: boolean;
  /** Falla solo la confirmación (la transacción que escribe el rol). */
  fallaConfirmacion?: boolean;
  fallaEnlace?: boolean;
  /** Simula que la plataforma corta la ejecución al habilitar la cuenta: la promesa no termina nunca. */
  colgarAlHabilitar?: boolean;
  /** Milisegundos que «tarda» crear la cuenta (avanza el reloj de la prueba). */
  demoraCrear?: number;
}

/**
 * Dobles de Auth y de Firestore. La transacción falsa se comporta como la del Admin SDK en lo que
 * importa: se serializa con las demás (bloqueo), las escrituras se aplican solo al confirmar y una
 * excepción en `fn` no escribe nada. El reloj (`reloj.ms`) lo mueve la prueba.
 */
function dobles({ roles = {}, cuentas = {}, altas = 0, fallaEscritura = false, fallaConfirmacion = false, fallaEnlace = false, colgarAlHabilitar = false, demoraCrear = 0 }: OpcionesDobles = {}) {
  const escritos: DocumentoAlta[][] = [];
  const borradas: string[] = [];
  const creadas: string[] = [];
  const deshabilitadas = new Set<string>();
  const reloj = { ms: AHORA };
  const almacen = new Map<string, Record<string, unknown>>(Object.entries(roles).map(([uid, r]) => [`pia_users_roles/${uid}`, r]));
  if (altas) almacen.set(rutaVentanaAltas(ADMIN), { marcas: Array.from({ length: altas }, (_, k) => AHORA - 60_000 - k) });
  let cola: Promise<unknown> = Promise.resolve();
  const turnos = new Map<number, { id: string; ms: number }>();
  let nTurno = 0;
  const auth: AuthAdminAlta = {
    getUserByEmail: (email) => cuentas[email] ? Promise.resolve({ uid: cuentas[email] }) : Promise.reject(Object.assign(new Error('x'), { code: 'auth/user-not-found' })),
    createUser: (p) => {
      if (cuentas[p.email]) return Promise.reject(Object.assign(new Error('x'), { code: 'auth/email-already-exists' }));
      cuentas[p.email] = p.uid; creadas.push(p.email);
      if (p.disabled) deshabilitadas.add(p.uid);
      reloj.ms += demoraCrear;
      return Promise.resolve({ uid: p.uid });
    },
    updateUser: (uid, p) => {
      if (!p.disabled && colgarAlHabilitar) return new Promise<never>(() => undefined);
      if (p.disabled) deshabilitadas.add(uid); else deshabilitadas.delete(uid);
      return Promise.resolve({ uid });
    },
    revokeRefreshTokens: () => Promise.resolve(),
    deleteUser: (uid) => {
      borradas.push(uid);
      deshabilitadas.delete(uid);
      for (const [c, u] of Object.entries(cuentas)) if (u === uid) delete cuentas[c];
      return Promise.resolve();
    },
    generatePasswordResetLink: () => fallaEnlace ? Promise.reject(new Error('sin enlace')) : Promise.resolve(ENLACE)
  };
  const base: BaseAlta = {
    rol: (uid) => Promise.resolve(almacen.get(`pia_users_roles/${uid}`) ?? null),
    uidConCorreo: (email) => Promise.resolve([...almacen].find(([r, d]) => r.startsWith('pia_users_roles/') && d.email === email)?.[0].split('/')[1] ?? null),
    leer: (ruta) => Promise.resolve(almacen.get(ruta) ?? null),
    transaccion<T>(fn: (tx: TransaccionAlta) => Promise<T>): Promise<T> {
      const corrida = cola.then(async () => {
        const pendientes: { ruta: string; datos: Record<string, unknown> | null }[] = [];
        // Un tick entre lecturas: si no hubiera bloqueo, otras altas se intercalarían aquí.
        const tick = () => new Promise((r) => setTimeout(r, 0));
        const r = await fn({
          async leer(ruta) { await tick(); return almacen.get(ruta) ?? null; },
          async indicesDeOperador() {
            await tick();
            return [...almacen].filter(([r]) => r.startsWith('pia_users_roles/')).map(([, d]) => Number(d.operator_index) || 0);
          },
          escribir(ruta, datos) { pendientes.push({ ruta, datos }); },
          borrar(ruta) { pendientes.push({ ruta, datos: null }); }
        });
        if (pendientes.length) {
          if (fallaEscritura) throw new Error('Firestore no disponible');
          if (fallaConfirmacion && pendientes.some((d) => d.ruta.startsWith('pia_users_roles/'))) throw new Error('Firestore no disponible');
          for (const d of pendientes) if (d.datos === null) almacen.delete(d.ruta); else almacen.set(d.ruta, d.datos);
          escritos.push(pendientes.filter((d): d is DocumentoAlta => d.datos !== null));
        }
        return r;
      });
      cola = corrida.catch(() => undefined);
      return corrida;
    },
    // Turnos: escrituras condicionadas, sin fila (como create() / update con lastUpdateTime).
    tomarTurno(ahoraMs) {
      for (let k = 0; k < MAX_ALTAS_EN_CURSO; k++) {
        const t = turnos.get(k);
        if (!t || ahoraMs - t.ms >= VIGENCIA_EN_CURSO_MS) {
          const id = `t${++nTurno}`;
          turnos.set(k, { id, ms: ahoraMs });
          return Promise.resolve(`${k}:${id}`);
        }
      }
      return Promise.resolve(null);
    },
    soltarTurno(turno) {
      const [k, id] = turno.split(':');
      if (turnos.get(Number(k))?.id === id) turnos.delete(Number(k));
      return Promise.resolve();
    }
  };
  /** Cuentas de acceso sin documento de rol (las «huérfanas»), con su estado y si tienen marca de alta en curso. */
  const sinRol = () => Object.entries(cuentas).filter(([, uid]) => !almacen.has(`pia_users_roles/${uid}`))
    .map(([email, uid]) => ({ email, uid, deshabilitada: deshabilitadas.has(uid), marcada: almacen.get(rutaAltaEnCurso(email))?.uid === uid }));
  return { auth, base, escritos, borradas, creadas, almacen, reloj, deshabilitadas, sinRol, turnos };
}

/** La escritura que confirmó un alta (la que trae el documento de rol). */
const confirmaciones = (escritos: DocumentoAlta[][]) => escritos.filter((w) => w.some((d) => d.ruta.startsWith('pia_users_roles/')));

const ROLES = {
  [ADMIN]: { email: 'jefa@cnc.gob.gt', role: 'admin', status: 'active', operator_index: 1 },
  'uid-op': { email: 'op@cnc.gob.gt', role: 'data_operator', status: 'active', operator_index: 2 },
  'uid-inactiva': { email: 'ex@cnc.gob.gt', role: 'admin', status: 'inactive', operator_index: 3 }
};

const DATOS = { email: 'nueva@cnc.gob.gt', nombre: 'Unidad de Transparencia', rol: 'data_operator', modulos: ['vehiculos', 'audit'] };
const solicitud = (uid: string | null, data: unknown = DATOS, authTime = AHORA / 1000 - 60): SolicitudAlta => ({
  auth: uid ? { uid, token: { auth_time: authTime, email: uid === ADMIN ? 'jefa@cnc.gob.gt' : 'x@cnc.gob.gt' } } : null, data
});

async function motivo(p: Promise<unknown>): Promise<MotivoAlta | 'sin-error'> {
  try { await p; return 'sin-error'; } catch (e) { if (e instanceof ErrorAlta) return e.motivo; throw e; }
}

describe('autorización (la función no pasa por las reglas: lo exige el código)', () => {
  it.each([
    ['anónimo', solicitud(null), 'sin-sesion'],
    ['operador de datos', solicitud('uid-op'), 'sin-permiso'],
    ['administración inactiva', solicitud('uid-inactiva'), 'sin-permiso'],
    ['cuenta sin rol', solicitud('uid-desconocido'), 'sin-permiso'],
    ['administración con contraseña de hace 10 min', solicitud(ADMIN, DATOS, AHORA / 1000 - 600), 'reautenticar'],
    ['administración sin auth_time', { auth: { uid: ADMIN, token: {} }, data: DATOS }, 'reautenticar'],
    ['administración con contraseña reciente', solicitud(ADMIN), 'sin-error']
  ] as const)('%s → %s', async (_n, s, esperado) => {
    const d = dobles({ roles: { ...ROLES } });
    expect(await motivo(atenderAlta(s, { auth: d.auth, base: d.base, ahora: () => AHORA }))).toBe(esperado);
    if (esperado !== 'sin-error') expect(d.creadas).toEqual([]);
  });

  it('cada motivo tiene su código de HttpsError', () => {
    expect(CODIGO_HTTPS).toEqual({
      'sin-sesion': 'unauthenticated', 'sin-permiso': 'permission-denied', reautenticar: 'failed-precondition', validacion: 'invalid-argument',
      duplicado: 'already-exists', 'en-curso': 'already-exists', limite: 'resource-exhausted', ocupado: 'unavailable', agotado: 'out-of-range', interno: 'internal'
    });
  });

  it(`límite: ${MAX_ALTAS_POR_HORA} altas por hora por administración`, async () => {
    const d = dobles({ roles: { ...ROLES }, altas: MAX_ALTAS_POR_HORA });
    expect(await motivo(atenderAlta(solicitud(ADMIN), { auth: d.auth, base: d.base, ahora: () => AHORA }))).toBe('limite');
    expect(d.creadas).toEqual([]);
  });
});

describe('validación (la misma de @pia/datos que usa el panel)', () => {
  const casos: [string, unknown, string][] = [
    ['correo con «е» cirílica', { ...DATOS, email: 'nu\u0435va@cnc.gob.gt' }, 'email'],
    ['correo con espacio de ancho cero', { ...DATOS, email: 'nueva\u200B@cnc.gob.gt' }, 'email'],
    ['correo de ancho completo', { ...DATOS, email: 'ｎueva@cnc.gob.gt' }, 'email'],
    ['correo sin arroba', { ...DATOS, email: 'nueva.cnc.gob.gt' }, 'email'],
    ['nombre con letras mezcladas', { ...DATOS, nombre: 'Unid\u0430d' }, 'nombre'],
    ['rol inventado', { ...DATOS, rol: 'root' }, 'rol'],
    ['módulo inexistente', { ...DATOS, modulos: ['todo'] }, 'modulos'],
    ['operador sin módulos ni «todos»', { ...DATOS, modulos: [] }, 'modulos']
  ];
  it.each(casos)('%s: rechazado en el campo %s, sin crear nada', async (_n, data, campo) => {
    const d = dobles({ roles: { ...ROLES } });
    const p = atenderAlta(solicitud(ADMIN, data), { auth: d.auth, base: d.base, ahora: () => AHORA });
    await expect(p).rejects.toMatchObject({ motivo: 'validacion' });
    await p.catch((e: unknown) => expect(Object.keys((e as ErrorAlta).campos)).toContain(campo));
    expect(d.creadas).toEqual([]);
    expect(d.escritos).toEqual([]);
  });

  it('forma de la solicitud: tipos y claves exactas', () => {
    for (const malo of [null, [], 'x', { ...DATOS, modulos: 'vehiculos' }, { ...DATOS, extra: 1 }, { ...DATOS, todosLosModulos: 'sí' }, { ...DATOS, modulos: Array(31).fill('audit') }]) {
      expect(() => entradaDeSolicitud(malo)).toThrow(ErrorAlta);
    }
    expect(entradaDeSolicitud({ ...DATOS, todosLosModulos: true }).todosLosModulos).toBe(true);
  });
});

describe('alta', () => {
  it('correo ya usado: con rol en el panel o con cuenta sin rol; no crea nada', async () => {
    const conRol = dobles({ roles: { ...ROLES } });
    await expect(atenderAlta(solicitud(ADMIN, { ...DATOS, email: 'op@cnc.gob.gt' }), { auth: conRol.auth, base: conRol.base, ahora: () => AHORA }))
      .rejects.toMatchObject({ motivo: 'duplicado', message: expect.stringMatching(/ya es usuario del panel/) as unknown });
    const sinRol = dobles({ roles: { ...ROLES }, cuentas: { 'nueva@cnc.gob.gt': 'uid-huerfana' } });
    await expect(atenderAlta(solicitud(ADMIN), { auth: sinRol.auth, base: sinRol.base, ahora: () => AHORA }))
      .rejects.toMatchObject({ motivo: 'duplicado', message: expect.not.stringContaining('uid-huerfana') as unknown });
    expect([...conRol.creadas, ...sinRol.creadas]).toEqual([]);
  });

  it('una sola escritura: rol, entrada de bitácora (autor = la administración, valores.despues) y sello', async () => {
    const d = dobles({ roles: { ...ROLES } });
    const r = await atenderAlta(solicitud(ADMIN), { auth: d.auth, base: d.base, ahora: () => AHORA });
    expect(r).toMatchObject({ email: 'nueva@cnc.gob.gt', indice: 4 });
    expect(r.uid).toMatch(/^[A-Za-z0-9_-]{28}$/);
    expect(new URL(r.enlace ?? '').searchParams.get('lang')).toBe('es');
    // Dos escrituras: la reserva (antes de crear la cuenta) y la confirmación.
    expect(d.escritos).toHaveLength(2);
    expect(confirmaciones(d.escritos)).toHaveLength(1);
    const [rol, log, sello, contador, ventana] = confirmaciones(d.escritos)[0] ?? [];
    expect(contador).toEqual({ ruta: RUTA_CONTADOR_OPERADORES, datos: { docId: 'usuarios', siguiente_operador: 5 } });
    expect(ventana).toEqual({ ruta: rutaVentanaAltas(ADMIN), datos: { docId: `altas_${ADMIN}`, marcas: [AHORA], reservas: [] } });
    expect(d.turnos.size).toBe(0);
    // La marca de alta en curso se borró en la misma confirmación; la cuenta quedó habilitada.
    expect(d.almacen.has(rutaAltaEnCurso('nueva@cnc.gob.gt'))).toBe(false);
    expect(d.deshabilitadas.size).toBe(0);
    expect(rol?.ruta).toBe(`pia_users_roles/${r.uid}`);
    expect(rol?.datos).toMatchObject({ email: 'nueva@cnc.gob.gt', role: 'data_operator', modules: ['vehiculos', 'audit'], status: 'active', operator_index: 4 });
    expect(log?.ruta).toMatch(/^pia_audit_logs\//);
    expect(log?.datos).toMatchObject({
      action: ACCION_ALTA_USUARIO, module: 'usuarios', user_oid: ADMIN, user_email: 'jefa@cnc.gob.gt', user_role: 'admin',
      target: 'nueva@cnc.gob.gt', record_id: r.uid, rutas: [`pia_users_roles/${r.uid}`]
    });
    expect((log?.datos.valores as { despues: Record<string, unknown> }).despues).toMatchObject({ email: 'nueva@cnc.gob.gt', role: 'data_operator' });
    expect(sello).toEqual({ ruta: `pia_audit_sellos/${ADMIN}`, datos: { docId: ADMIN, bitacora_doc_id: log?.ruta.split('/')[1] } });
  });

  it('si la confirmación falla, la cuenta creada se borra, la reserva se suelta y se informa un error interno', async () => {
    const d = dobles({ roles: { ...ROLES }, fallaConfirmacion: true });
    await expect(atenderAlta(solicitud(ADMIN), { auth: d.auth, base: d.base, ahora: () => AHORA })).rejects.toMatchObject({ motivo: 'interno' });
    expect(d.creadas).toEqual(['nueva@cnc.gob.gt']);
    expect(d.borradas).toHaveLength(1);
    expect(d.sinRol()).toEqual([]);
    expect(d.almacen.has(rutaAltaEnCurso('nueva@cnc.gob.gt'))).toBe(false);
    expect(d.almacen.get(rutaVentanaAltas(ADMIN))?.reservas).toEqual([]);
    expect(d.turnos.size).toBe(0);
  });

  it('si no se puede reservar (Firestore no responde), no se crea nada y se responde «ocupado»', async () => {
    const d = dobles({ roles: { ...ROLES }, fallaEscritura: true });
    expect(await motivo(atenderAlta(solicitud(ADMIN), { auth: d.auth, base: d.base, ahora: () => AHORA }))).toBe('ocupado');
    expect(d.creadas).toEqual([]);
  });

  it('sin enlace (falla al generarlo): el alta queda y la respuesta lo dice con null', async () => {
    const d = dobles({ roles: { ...ROLES }, fallaEnlace: true });
    expect((await atenderAlta(solicitud(ADMIN), { auth: d.auth, base: d.base, ahora: () => AHORA })).enlace).toBeNull();
  });

  it('el enlace, su código y el token nunca llegan al registro ni a la bitácora', async () => {
    const registros: string[] = [];
    const d = dobles({ roles: { ...ROLES } });
    const r = await atenderAlta(solicitud(ADMIN), { auth: d.auth, base: d.base, ahora: () => AHORA, registrar: (ev, datos) => registros.push(JSON.stringify([ev, datos])) });
    expect(r.enlace).toContain('CODIGO-SECRETO');
    expect(registros.length).toBeGreaterThan(0);
    const todo = registros.join('\n') + JSON.stringify(d.escritos);
    expect(todo).not.toContain('CODIGO-SECRETO');
    expect(todo).not.toContain('oobCode');
  });
});

describe('N.º de operador y límite por hora con altas simultáneas (6.ª ronda, R6-B1)', () => {
  it('20 altas a la vez con 4 ya hechas en la hora: a lo sumo 6 pasan, el resto «límite» u «ocupado», números únicos, sin cuentas huérfanas', async () => {
    const d = dobles({ roles: { ...ROLES }, altas: 4 });
    const resultados = await Promise.allSettled(Array.from({ length: 20 }, (_, k) =>
      atenderAlta(solicitud(ADMIN, { ...DATOS, email: `par${k}@cnc.gob.gt` }), { auth: d.auth, base: d.base, ahora: () => AHORA })));
    const bien = resultados.filter((r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof atenderAlta>>> => r.status === 'fulfilled');
    // A la vez caben MAX_ALTAS_EN_CURSO en todo el panel: las demás reciben «ocupado» sin crear nada.
    expect(bien.length).toBeGreaterThan(0);
    expect(bien.length).toBeLessThanOrEqual(Math.min(MAX_ALTAS_POR_HORA - 4, MAX_ALTAS_EN_CURSO));
    for (const r of resultados) if (r.status === 'rejected') expect(['limite', 'ocupado']).toContain((r.reason as ErrorAlta).motivo);
    expect(d.sinRol()).toEqual([]);
    expect(d.turnos.size).toBe(0);
    const indices = bien.map((r) => r.value.indice);
    expect(new Set(indices).size).toBe(indices.length);
    const enDatos = [...d.almacen].filter(([r]) => r.startsWith('pia_users_roles/')).map(([, x]) => x.operator_index);
    expect(new Set(enDatos).size).toBe(enDatos.length);
    // Toda cuenta creada y no confirmada se borró.
    expect(d.creadas.length - d.borradas.length).toBe(bien.length);
    const entradas = [...d.almacen].filter(([r, x]) => r.startsWith('pia_audit_logs/') && x.action === ACCION_ALTA_USUARIO);
    expect(entradas).toHaveLength(bien.length);
    expect((d.almacen.get(rutaVentanaAltas(ADMIN))?.marcas as number[]).length).toBe(4 + bien.length);
  });

  it('una tras otra con 4 ya hechas: pasan exactamente 6 y la 7.ª recibe «límite»', async () => {
    const d = dobles({ roles: { ...ROLES }, altas: 4 });
    const motivos: string[] = [];
    for (let k = 0; k < 7; k++) motivos.push(await motivo(atenderAlta(solicitud(ADMIN, { ...DATOS, email: `seg${k}@cnc.gob.gt` }), { auth: d.auth, base: d.base, ahora: () => AHORA })));
    expect(motivos).toEqual([...Array(6).fill('sin-error'), 'limite']);
  });

  it('sin contador: siembra con el máximo + 1; con contador atrasado, manda el máximo; informa números ya repetidos', async () => {
    const roles = { ...ROLES, 'uid-x': { email: 'x@cnc.gob.gt', role: 'data_operator', status: 'active', operator_index: 7 }, 'uid-y': { email: 'y@cnc.gob.gt', role: 'data_operator', status: 'active', operator_index: 7 } };
    const d = dobles({ roles });
    const eventos: string[] = [];
    const r = await atenderAlta(solicitud(ADMIN), { auth: d.auth, base: d.base, ahora: () => AHORA, registrar: (ev, x) => eventos.push(`${ev}:${JSON.stringify(x)}`) });
    expect(r.indice).toBe(8);
    expect(eventos.some((e) => e.startsWith('indices-duplicados:') && e.includes('"7"'))).toBe(true);
    d.almacen.set(RUTA_CONTADOR_OPERADORES, { siguiente_operador: 3 });
    expect((await atenderAlta(solicitud(ADMIN, { ...DATOS, email: 'otra@cnc.gob.gt' }), { auth: d.auth, base: d.base, ahora: () => AHORA })).indice).toBe(9);
    d.almacen.set(RUTA_CONTADOR_OPERADORES, { siguiente_operador: 40 });
    expect((await atenderAlta(solicitud(ADMIN, { ...DATOS, email: 'tercera@cnc.gob.gt' }), { auth: d.auth, base: d.base, ahora: () => AHORA })).indice).toBe(40);
  });

  it('las marcas de hace más de una hora no cuentan', async () => {
    const d = dobles({ roles: { ...ROLES } });
    d.almacen.set(rutaVentanaAltas(ADMIN), { marcas: Array.from({ length: 10 }, () => AHORA - 3_600_001) });
    expect(await motivo(atenderAlta(solicitud(ADMIN), { auth: d.auth, base: d.base, ahora: () => AHORA }))).toBe('sin-error');
    expect(d.almacen.get(rutaVentanaAltas(ADMIN))?.marcas).toEqual([AHORA]);
  });
});

describe('ninguna ejecución cortada deja una cuenta que bloquee el correo (7.ª ronda, R7-B1)', () => {
  const opciones = (d: ReturnType<typeof dobles>) => ({ auth: d.auth, base: d.base, ahora: () => d.reloj.ms });

  it('cortada entre crear la cuenta y confirmar: queda deshabilitada y marcada; mientras la marca es reciente, «alta en curso»; vencida, la siguiente alta la reemplaza', async () => {
    const d = dobles({ roles: { ...ROLES }, colgarAlHabilitar: true });
    // La ejecución queda colgada (la plataforma la cortaría): no se espera.
    void atenderAlta(solicitud(ADMIN), opciones(d));
    await new Promise((r) => setTimeout(r, 20));
    const [huerfana] = d.sinRol();
    expect(d.sinRol()).toEqual([{ email: 'nueva@cnc.gob.gt', uid: huerfana?.uid, deshabilitada: true, marcada: true }]);

    const e = dobles({ roles: { ...ROLES }, cuentas: { 'nueva@cnc.gob.gt': huerfana?.uid ?? '' } });
    // El mismo estado en una base sana (la marca y la reserva que dejó la ejecución cortada).
    for (const [ruta, datos] of d.almacen) e.almacen.set(ruta, datos);
    e.deshabilitadas.add(huerfana?.uid ?? '');
    e.reloj.ms = AHORA + 30_000;
    await expect(atenderAlta(solicitud(ADMIN, DATOS, e.reloj.ms / 1000 - 60), opciones(e))).rejects.toMatchObject({ motivo: 'en-curso' });
    expect(e.creadas).toEqual([]);

    e.reloj.ms = AHORA + VIGENCIA_EN_CURSO_MS + 1;
    const r = await atenderAlta(solicitud(ADMIN, DATOS, e.reloj.ms / 1000 - 60), opciones(e));
    expect(e.borradas).toEqual([huerfana?.uid]);
    expect(r.uid).not.toBe(huerfana?.uid);
    expect(e.sinRol()).toEqual([]);
    // La reserva de la ejecución cortada venció: no cuenta para el cupo.
    expect(e.almacen.get(rutaVentanaAltas(ADMIN))?.reservas).toEqual([]);
  });

  it('una cuenta sin rol SIN marca (creada por otro camino) conserva el mensaje «cuenta sin rol»; con marca de otro uid, también', async () => {
    const d = dobles({ roles: { ...ROLES }, cuentas: { 'nueva@cnc.gob.gt': 'uid-consola' } });
    await expect(atenderAlta(solicitud(ADMIN), opciones(d))).rejects.toMatchObject({ motivo: 'duplicado', campos: { email: expect.stringMatching(/sin rol/) as unknown } });
    d.almacen.set(rutaAltaEnCurso('nueva@cnc.gob.gt'), { uid: 'otro-uid', inicio_ms: AHORA - VIGENCIA_EN_CURSO_MS - 1 });
    expect(await motivo(atenderAlta(solicitud(ADMIN), opciones(d)))).toBe('duplicado');
    expect(d.borradas).toEqual([]);
  });

  it(`plazo: si el alta pasa de ${PLAZO_ALTA_MS / 1000} s, se deshace (cuenta, reserva y marca) y responde «ocupado»`, async () => {
    const d = dobles({ roles: { ...ROLES }, demoraCrear: PLAZO_ALTA_MS + 1 });
    expect(await motivo(atenderAlta(solicitud(ADMIN), opciones(d)))).toBe('ocupado');
    expect(d.creadas).toEqual(['nueva@cnc.gob.gt']);
    expect(d.borradas).toHaveLength(1);
    expect(d.sinRol()).toEqual([]);
    expect(d.almacen.has(rutaAltaEnCurso('nueva@cnc.gob.gt'))).toBe(false);
    expect(d.almacen.get(rutaVentanaAltas(ADMIN))?.reservas).toEqual([]);
  });

  it('rechazo temprano: con el cupo lleno (marcas + reservas en curso) o sin turno libre, responde sin transacción ni cuenta', async () => {
    const d = dobles({ roles: { ...ROLES } });
    d.almacen.set(rutaVentanaAltas(ADMIN), { marcas: [AHORA - 1000], reservas: Array.from({ length: MAX_ALTAS_POR_HORA - 1 }, (_, k) => ({ id: `r${k}`, ms: AHORA - 1000 })) });
    expect(await motivo(atenderAlta(solicitud(ADMIN), opciones(d)))).toBe('limite');
    d.almacen.set(rutaVentanaAltas(ADMIN), {});
    for (let k = 0; k < MAX_ALTAS_EN_CURSO; k++) d.turnos.set(k, { id: `g${k}`, ms: AHORA - 1000 });
    expect(await motivo(atenderAlta(solicitud(ADMIN), opciones(d)))).toBe('ocupado');
    expect(d.escritos).toEqual([]);
    expect(d.creadas).toEqual([]);
    // Un turno vencido (ejecución cortada) se vuelve a usar.
    d.turnos.set(0, { id: 'viejo', ms: AHORA - VIGENCIA_EN_CURSO_MS });
    expect(await motivo(atenderAlta(solicitud(ADMIN), opciones(d)))).toBe('sin-error');
  });

  it('el script (sin límite ni plazo) usa la misma regla: reemplaza una cuenta inconclusa con marca vencida', async () => {
    const d = dobles({ roles: { ...ROLES }, cuentas: { 'nueva@cnc.gob.gt': 'uid-inconclusa' } });
    d.almacen.set(rutaAltaEnCurso('nueva@cnc.gob.gt'), { uid: 'uid-inconclusa', inicio_ms: AHORA - VIGENCIA_EN_CURSO_MS - 1, reserva: 'vieja' });
    const r = await altaDeUsuario({ auth: d.auth, base: d.base, entrada: { ...DATOS, todosLosModulos: false }, autor: { uid: 'script', email: 'script', role: 'admin' }, ahora: () => AHORA });
    expect(r.adoptada).toBe(true);
    expect(d.borradas).toEqual(['uid-inconclusa']);
    expect(d.sinRol()).toEqual([]);
  });
});

describe('8.ª ronda: mismo correo a la vez (R8-B1), números agotados y rechazos antes del turno', () => {
  const opciones = (d: ReturnType<typeof dobles>) => ({ auth: d.auth, base: d.base, ahora: () => d.reloj.ms });

  it('3 llamadas simultáneas con el mismo correo, 10 veces: exactamente un 200; las demás «en curso» o «ya es usuario», nunca «sin rol»', async () => {
    for (let vez = 0; vez < 10; vez++) {
      const d = dobles({ roles: { ...ROLES } });
      const email = `mismo${vez}@cnc.gob.gt`;
      const r = await Promise.allSettled([0, 1, 2].map(() => atenderAlta(solicitud(ADMIN, { ...DATOS, email }), opciones(d))));
      expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
      for (const x of r) {
        if (x.status === 'rejected') {
          const e = x.reason as ErrorAlta;
          expect(['en-curso', 'duplicado']).toContain(e.motivo);
          expect(e.message).not.toBe(MENSAJES_ALTA.duplicadoSinRol);
        }
      }
      expect(d.sinRol()).toEqual([]);
    }
  });

  it('la otra alta se confirmó (y borró su marca) entre la consulta y la reserva: «ya es usuario», no «sin rol»', async () => {
    const d = dobles({ roles: { ...ROLES } });
    // A crea la cuenta del correo y, justo después de que B la ve sin rol, A confirma.
    const getUser = d.auth.getUserByEmail.bind(d.auth);
    let primera = true;
    d.auth.getUserByEmail = async (email) => {
      const u = await getUser(email);
      if (primera) { primera = false; d.almacen.set(`pia_users_roles/${u.uid}`, { email, role: 'data_operator', operator_index: 50 }); }
      return u;
    };
    await d.auth.createUser({ uid: 'uid-de-a', email: 'nueva@cnc.gob.gt', password: 'x', displayName: 'A', emailVerified: false, disabled: false });
    const { estadoDelCorreo } = await import('../../src/admin/servidor');
    await expect(estadoDelCorreo(d.auth, d.base, 'nueva@cnc.gob.gt', AHORA)).rejects.toMatchObject({ message: MENSAJES_ALTA.duplicadoConRol });
    expect(await motivo(altaDeUsuario({ auth: d.auth, base: d.base, entrada: { ...DATOS, todosLosModulos: false }, autor: { uid: ADMIN, email: 'a@x', role: 'admin' }, ahora: () => AHORA })))
      .toBe('duplicado');
  });

  it(`N.º de operador agotado (> ${MAX_INDICE_OPERADOR}): «agotado» con su mensaje, sin cuenta suelta`, async () => {
    const d = dobles({ roles: { ...ROLES } });
    d.almacen.set(RUTA_CONTADOR_OPERADORES, { siguiente_operador: MAX_INDICE_OPERADOR + 1 });
    await expect(atenderAlta(solicitud(ADMIN), opciones(d))).rejects.toMatchObject({ motivo: 'agotado', message: MENSAJES_ALTA.agotado });
    expect(d.sinRol()).toEqual([]);
    d.almacen.set(RUTA_CONTADOR_OPERADORES, { siguiente_operador: MAX_INDICE_OPERADOR });
    expect(await motivo(atenderAlta(solicitud(ADMIN), opciones(d)))).toBe('sin-error');
  });

  it('formulario inválido, correo que ya es usuario y correo sin rol se rechazan SIN tomar turno', async () => {
    const d = dobles({ roles: { ...ROLES }, cuentas: { 'sinrol@cnc.gob.gt': 'uid-consola' } });
    let turnos = 0;
    const tomar = d.base.tomarTurno.bind(d.base);
    d.base.tomarTurno = (ms) => { turnos += 1; return tomar(ms); };
    expect(await motivo(atenderAlta(solicitud(ADMIN, { ...DATOS, email: 'no-es-correo' }), opciones(d)))).toBe('validacion');
    expect(await motivo(atenderAlta(solicitud(ADMIN, { ...DATOS, email: 'op@cnc.gob.gt' }), opciones(d)))).toBe('duplicado');
    expect(await motivo(atenderAlta(solicitud(ADMIN, { ...DATOS, email: 'sinrol@cnc.gob.gt' }), opciones(d)))).toBe('duplicado');
    expect(turnos).toBe(0);
  });
});
