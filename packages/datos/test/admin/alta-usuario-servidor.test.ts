// Alta de usuarios en el servidor (`crearUsuario` del panel y el comando `crear-usuario`), con una transacción
// de prueba: validación (con correos de apariencia engañosa), duplicados, límite por autor, N.º de operador y
// escritura de todo a la vez con su bitácora. Quién puede pedirla, la contraseña reciente, el enlace y las altas
// simultáneas se prueban por HTTP contra PostgreSQL (apps/servidor/test/{permisos,sesion,cuentas}.test.ts).
import { describe, expect, it } from 'vitest';
import { ErrorDatos } from '../../src/admin';
import type { DocumentData } from '../../src/admin/almacen';
import {
  ACCION_ALTA_USUARIO, DOC_CONTADOR_OPERADORES, MAX_ALTAS_POR_HORA, MAX_INDICE_OPERADOR, MENSAJES_ALTA, altaDeUsuario, docVentanaAltas, entradaDeSolicitud
} from '../../src/admin/servidor';

const AHORA = Date.UTC(2026, 11, 21, 15, 0, 0);
const ADMIN = { uid: 'uid-admin', email: 'jefa@cnc.gob.gt', role: 'admin' };
const CONTADOR = `pia_contadores/${DOC_CONTADOR_OPERADORES}`;
const VENTANA = `pia_contadores/${docVentanaAltas(ADMIN.uid)}`;

const ROLES = {
  'uid-admin': { email: 'jefa@cnc.gob.gt', role: 'admin', status: 'active', operator_index: 1 },
  'uid-op': { email: 'op@cnc.gob.gt', role: 'data_operator', status: 'active', operator_index: 2 },
  'uid-inactiva': { email: 'ex@cnc.gob.gt', role: 'admin', status: 'inactive', operator_index: 3 }
};
const DATOS = { email: 'nueva@cnc.gob.gt', nombre: 'Unidad de Transparencia', rol: 'data_operator', modulos: ['vehiculos', 'audit'], todosLosModulos: false };
type Cambios = Partial<Record<keyof typeof DATOS, unknown>>;

/** Base de prueba: lo escrito y las cuentas valen solo si la función termina. */
function base({ roles = ROLES, altas = 0, fallaCuenta = false }: { roles?: Record<string, DocumentData>; altas?: number; fallaCuenta?: boolean } = {}) {
  const almacen = new Map<string, DocumentData>(Object.entries(roles).map(([uid, r]) => [`pia_users_roles/${uid}`, r]));
  const cuentas = new Map<string, string>();
  const escritos: string[] = [];
  if (altas) almacen.set(VENTANA, { marcas: Array.from({ length: altas }, (_, k) => AHORA - 60_000 - k) });
  const deRoles = () => [...almacen].filter(([r]) => r.startsWith('pia_users_roles/')).map(([, d]) => d);
  const alta = (cambios: Cambios = {}, limite: number | null = MAX_ALTAS_POR_HORA) => altaDeUsuario({
    entrada: { ...DATOS, ...cambios } as typeof DATOS, autor: ADMIN, limite, ahora: () => AHORA,
    async transaccion(fn) {
      const pendientes = new Map<string, DocumentData>();
      const nuevas: [string, string][] = [];
      const r = await fn({
        documentos: {
          leer: (coleccion, id) => Promise.resolve(almacen.get(`${coleccion}/${id}`) ?? null),
          escribir(coleccion, id, datos) { pendientes.set(`${coleccion}/${id}`, datos); },
          borrar() { throw new Error('un alta no borra nada'); }
        },
        existeCorreo: (email) => Promise.resolve(cuentas.has(email) || deRoles().some((d) => d.email === email)),
        mayorIndice: () => Promise.resolve(Math.max(0, ...deRoles().map((d) => Number(d.operator_index)))),
        crearCuenta({ uid, email }) {
          if (fallaCuenta) return Promise.reject(new Error('la base no responde'));
          nuevas.push([email, uid]);
          return Promise.resolve();
        }
      });
      for (const [ruta, d] of pendientes) { almacen.set(ruta, d); escritos.push(ruta); }
      for (const [email, uid] of nuevas) cuentas.set(email, uid);
      return r;
    }
  });
  return { almacen, cuentas, escritos, alta };
}

const codigo = async (p: Promise<unknown>) => p.then(() => 'sin-error', (e: unknown) => (e instanceof ErrorDatos ? e.codigo : String(e)));

describe('validación (la misma de @pia/datos que usa el panel)', () => {
  const casos: [string, Cambios, string][] = [
    ['correo con «е» cirílica', { email: 'nu\u0435va@cnc.gob.gt' }, 'email'],
    ['correo con espacio de ancho cero', { email: 'nueva\u200B@cnc.gob.gt' }, 'email'],
    ['correo de ancho completo', { email: 'ｎueva@cnc.gob.gt' }, 'email'],
    ['correo sin arroba', { email: 'nueva.cnc.gob.gt' }, 'email'],
    ['nombre con letras mezcladas', { nombre: 'Unid\u0430d' }, 'nombre'],
    ['rol inventado', { rol: 'root' }, 'rol'],
    ['módulo inexistente', { modulos: ['todo'] }, 'modulos'],
    ['operador sin módulos ni «todos»', { modulos: [] }, 'modulos']
  ];
  it.each(casos)('%s: rechazado en su campo, sin crear nada', async (_n, cambios, campo) => {
    const d = base();
    const err = await d.alta(cambios).then(() => null, (e: unknown) => e);
    expect(err).toMatchObject({ codigo: 'validacion' });
    expect(Object.keys((err as ErrorDatos).campos)).toContain(campo);
    expect([d.cuentas.size, d.escritos]).toEqual([0, []]);
  });

  it('forma de la solicitud: tipos y claves exactas', () => {
    for (const malo of [null, [], 'x', { ...DATOS, modulos: 'vehiculos' }, { ...DATOS, extra: 1 }, { ...DATOS, todosLosModulos: 'sí' }, { ...DATOS, modulos: Array(31).fill('audit') }]) {
      expect(() => entradaDeSolicitud(malo)).toThrow(ErrorDatos);
    }
    expect(entradaDeSolicitud({ ...DATOS, todosLosModulos: true }).todosLosModulos).toBe(true);
  });
});

describe('alta', () => {
  it('correo ya usado, con o sin rol en el panel: no crea nada', async () => {
    const d = base();
    d.cuentas.set('sinrol@cnc.gob.gt', 'uid-huerfana');
    for (const email of ['op@cnc.gob.gt', 'sinrol@cnc.gob.gt']) {
      await expect(d.alta({ email })).rejects.toMatchObject({ codigo: 'duplicado', message: MENSAJES_ALTA.duplicadoConRol });
    }
    expect([d.cuentas.size, d.escritos]).toEqual([1, []]);
  });

  it('una sola escritura: cuenta, rol, entrada de bitácora (autor = la administración, valores.despues), contador y ventana', async () => {
    const d = base();
    const r = await d.alta();
    expect(r).toMatchObject({ email: 'nueva@cnc.gob.gt', indice: 4 });
    expect(r.uid).toMatch(/^[A-Za-z0-9_-]{28}$/);
    expect(d.cuentas.get('nueva@cnc.gob.gt')).toBe(r.uid);
    expect(d.escritos).toHaveLength(4);
    expect(d.almacen.get(CONTADOR)).toMatchObject({ docId: 'usuarios', siguiente_operador: 5 });
    expect(d.almacen.get(VENTANA)).toMatchObject({ docId: 'altas_uid-admin', marcas: [AHORA] });
    expect(d.almacen.get(`pia_users_roles/${r.uid}`)).toMatchObject({
      email: 'nueva@cnc.gob.gt', role: 'data_operator', modules: ['vehiculos', 'audit'], status: 'active', operator_index: 4
    });
    const log = d.almacen.get(d.escritos.find((x) => x.startsWith('pia_audit_logs/')) ?? '');
    expect(log).toMatchObject({
      action: ACCION_ALTA_USUARIO, module: 'usuarios', user_oid: ADMIN.uid, user_email: 'jefa@cnc.gob.gt', user_role: 'admin',
      target: 'nueva@cnc.gob.gt', record_id: r.uid, rutas: [`pia_users_roles/${r.uid}`]
    });
    expect((log?.valores as { despues: Record<string, unknown> }).despues).toMatchObject({ email: 'nueva@cnc.gob.gt', role: 'data_operator' });
  });

  it('si algo falla a medias, no queda nada escrito', async () => {
    const d = base({ fallaCuenta: true });
    expect(await codigo(d.alta())).toBe('Error: la base no responde');
    expect([d.cuentas.size, d.escritos]).toEqual([0, []]);
  });
});

describe('N.º de operador y límite por hora', () => {
  it('una tras otra con 4 ya hechas: pasan exactamente 6 y la 7.ª recibe «límite»; el comando no tiene límite', async () => {
    const d = base({ altas: 4 });
    const codigos: string[] = [];
    for (let k = 0; k < 7; k++) codigos.push(await codigo(d.alta({ email: `seg${k}@cnc.gob.gt` })));
    expect(codigos).toEqual([...Array<string>(6).fill('sin-error'), 'limite']);
    expect(d.cuentas.size).toBe(6);
    expect(await codigo(d.alta({}, null))).toBe('sin-error');
  });

  it('las marcas de hace más de una hora no cuentan', async () => {
    const d = base();
    d.almacen.set(VENTANA, { marcas: Array.from({ length: MAX_ALTAS_POR_HORA }, () => AHORA - 3_600_001) });
    expect(await codigo(d.alta())).toBe('sin-error');
    expect(d.almacen.get(VENTANA)?.marcas).toEqual([AHORA]);
  });

  it('sin contador: el máximo + 1; con contador atrasado, manda el máximo; adelantado, el contador', async () => {
    const d = base({ roles: { ...ROLES, 'uid-x': { email: 'x@cnc.gob.gt', role: 'data_operator', status: 'active', operator_index: 7 } } });
    expect((await d.alta()).indice).toBe(8);
    d.almacen.set(CONTADOR, { siguiente_operador: 3 });
    expect((await d.alta({ email: 'otra@cnc.gob.gt' })).indice).toBe(9);
    d.almacen.set(CONTADOR, { siguiente_operador: 40 });
    expect((await d.alta({ email: 'tercera@cnc.gob.gt' })).indice).toBe(40);
  });

  it(`N.º agotado (> ${MAX_INDICE_OPERADOR}): su mensaje y nada creado; el último número todavía sirve`, async () => {
    const d = base();
    d.almacen.set(CONTADOR, { siguiente_operador: MAX_INDICE_OPERADOR + 1 });
    await expect(d.alta()).rejects.toMatchObject({ message: MENSAJES_ALTA.agotado });
    expect(d.cuentas.size).toBe(0);
    d.almacen.set(CONTADOR, { siguiente_operador: MAX_INDICE_OPERADOR });
    expect((await d.alta()).indice).toBe(MAX_INDICE_OPERADOR);
  });
});
