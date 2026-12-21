// Integración de AdminData y de la sesión contra los emuladores de Firebase (reglas reales).
// Solo corre con PIA_PRUEBAS_EMULADOR=1 (npm run test:emulador --workspace @pia/datos) y los
// emuladores en marcha (Firestore 8085, Auth 9099, proyecto demo-pia). Crea cuentas desechables
// con firebase-admin; respalda en beforeAll todo lo que toca (vehículos, visibilidad, TODOS los paquetes
// públicos, que `republicarTodo` regenera) y en afterAll (aunque falle una prueba) lo deja como estaba,
// además de borrar cuentas y bitácora. Ver respaldo-emulador.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { App } from 'firebase-admin/app';
import type { Firestore as AdminFirestore } from 'firebase-admin/firestore';
import type { Auth as AdminAuth } from 'firebase-admin/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore/lite';
import { ErrorDatos } from '../../src/admin';
import { vehiculoInstitucionDocId } from '../../src/firebase/modelo';
import { createFirebaseAdminData, createFirebaseSesion, serviciosFirebase, type ConfigAdminFirebase } from '../../src/admin/firebase';
import { borrarCuentas, crearRespaldo, type RespaldoEmulador } from './respaldo-emulador';

const ACTIVO = process.env.PIA_PRUEBAS_EMULADOR === '1';
const CLAVE = 'Clave-Prueba-2026';
const sufijo = `${Date.now().toString(36)}`;

let adminApp: App;
let adb: AdminFirestore;
let aauth: AdminAuth;
const uids: string[] = [];
let respaldo: RespaldoEmulador | undefined;

function cfg(nombre: string): ConfigAdminFirebase {
  return {
    firebaseConfig: { apiKey: 'demo-api-key-no-es-real', projectId: 'demo-pia', authDomain: 'demo-pia.firebaseapp.com', appId: '1:0:web:0' },
    emulador: { host: '127.0.0.1', puertoFirestore: 8085, puertoAuth: 9099 },
    persistencia: 'memoria',
    nombreApp: `prueba-${nombre}-${sufijo}`
  };
}

async function cuenta(nombre: string, rol: 'admin' | 'data_operator' | null, modulos: string[] = [], estado = 'active'): Promise<string> {
  const email = `${nombre}-${sufijo}@pruebas.invalid`;
  const u = await aauth.createUser({ email, password: CLAVE });
  uids.push(u.uid);
  if (rol) {
    await adb.doc(`pia_users_roles/${u.uid}`).set({
      docId: u.uid, email, display_name: `Prueba ${nombre}`, role: rol, modules: modulos, status: estado,
      operator_index: 900 + uids.length, updated_at_iso: '', updatedAt: new Date()
    });
  }
  return email;
}

async function entrar(nombre: string, email: string) {
  const c = cfg(nombre);
  const sesion = createFirebaseSesion(c);
  await sesion.iniciar(email, CLAVE);
  return { sesion, datos: createFirebaseAdminData(c, sesion), db: serviciosFirebase(c).db };
}

async function placaLibre(): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const n = String(100 + Math.floor(Math.random() * 900));
    const placa = `O-${n}ZZ${String.fromCharCode(65 + i % 26)}`;
    if (!(await adb.doc(`pia_vehiculos/veh_${placa}`).get()).exists) return placa;
  }
  throw new Error('sin placa libre');
}

describe.runIf(ACTIVO)('AdminData contra los emuladores', () => {
  let correoAdmin = '';
  let correoOperador = '';
  let correoSinRol = '';
  let institucion = { docId: '', nombre: '' };

  beforeAll(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8085';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    const { initializeApp } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');
    const { getAuth } = await import('firebase-admin/auth');
    adminApp = initializeApp({ projectId: 'demo-pia' }, `integracion-${sufijo}`);
    adb = getFirestore(adminApp);
    aauth = getAuth(adminApp);
    // Respaldo completo ANTES de escribir nada: `republicarTodo` regenera los 15 paquetes públicos.
    respaldo = crearRespaldo(adb);
    await respaldo.colecciones(['pia_vehiculos', 'pia_pages_visibility', 'published_data']);
    correoAdmin = await cuenta('admin', 'admin');
    correoOperador = await cuenta('operador', 'data_operator', ['page-visibility']);
    correoSinRol = await cuenta('sinrol', null);
    const inst = (await adb.collection('pia_vehiculos_instituciones').limit(1).get()).docs[0];
    institucion = { docId: inst?.id ?? '', nombre: String(inst?.get('nombre') ?? '') };
  }, 30_000);

  afterAll(async () => {
    if (!adb) return;
    await respaldo?.restaurar();
    await borrarCuentas(adb, aauth, uids);
    const { deleteApp } = await import('firebase-admin/app');
    await deleteApp(adminApp);
  }, 60_000);

  it('inicio de sesión: correcto, contraseña errónea (mensaje genérico) y cuenta sin rol', async () => {
    const { sesion } = await entrar('login', correoAdmin);
    expect(sesion.perfil()?.rol).toBe('admin');
    // Cuenta creada con contraseña inicial: debe cambiarla.
    const e = sesion.estado();
    expect(e.tipo === 'activo' && e.debeCambiarContrasena).toBe(true);
    await sesion.cerrar();

    const otra = createFirebaseSesion(cfg('login-mala'));
    await expect(otra.iniciar(correoAdmin, 'incorrecta-123456')).rejects.toThrow('Correo o contraseña incorrectos.');
    await expect(otra.iniciar(`no-existe-${sufijo}@pruebas.invalid`, CLAVE)).rejects.toThrow('Correo o contraseña incorrectos.');
    await expect(otra.iniciar(correoSinRol, CLAVE)).rejects.toThrow(/no tiene acceso activo/);
  }, 30_000);

  it('crear vehículo: actualiza el total público de su institución, la consulta por placa y la bitácora', async () => {
    const { datos, sesion } = await entrar('vehiculo', correoAdmin);
    const antes = JSON.parse(String((await adb.doc('published_data/vehiculos_instituciones').get()).get('payload'))) as { catalogInstituciones: { id: string; nombre: string; totalVehiculos: number }[] };
    const totalAntes = antes.catalogInstituciones.find((i) => i.nombre === institucion.nombre)?.totalVehiculos ?? 0;
    const placa = await placaLibre();
    const r = await datos.crearVehiculo({ plate: placa, department: institucion.nombre, brand: 'PRUEBA', year: '' });
    expect(r.valor.plate).toBe(placa);
    expect(r.valor.institucionDocId).toBe(institucion.docId);
    expect(r.publicacionPendiente).toEqual([]);
    expect(r.bitacoraFallida).toBe(false);

    const despues = (await adb.doc('published_data/vehiculos_instituciones').get()).get('payload') as string;
    expect((JSON.parse(despues) as typeof antes).catalogInstituciones.find((i) => i.nombre === institucion.nombre)?.totalVehiculos).toBe(totalAntes + 1);
    expect(despues).not.toMatch(/updated_?[bB]y/);
    expect((await adb.doc(`pia_vehiculos/veh_${placa}`).get()).get('year')).toBe(0);
    const logs = await adb.collection('pia_audit_logs').where('record_id', '==', `veh_${placa}`).get();
    expect(logs.docs.map((d) => String(d.get('action')))).toContain('CREACIÓN');

    await expect(datos.crearVehiculo({ plate: placa, department: institucion.nombre })).rejects.toMatchObject({ codigo: 'duplicado' });
    await sesion.cerrar();
  }, 60_000);

  it('edición con versión vieja: conflicto', async () => {
    const { datos, sesion } = await entrar('conflicto', correoAdmin);
    const placa = await placaLibre();
    const creado = (await datos.crearVehiculo({ plate: placa, department: 'Institución de prueba sin catálogo' })).valor;
    await adb.doc(`pia_vehiculos/veh_${placa}`).update({ color: 'CAMBIADO POR OTRO', updatedAt: new Date() });
    const err = await datos.actualizarVehiculo(placa, { plate: placa, department: creado.department, color: 'ROJO' }, creado.version).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ErrorDatos);
    expect((err as ErrorDatos).codigo).toBe('conflicto');
    const fresco = await datos.obtenerVehiculo(placa);
    const ok = await datos.actualizarVehiculo(placa, { plate: placa, department: creado.department, color: 'ROJO' }, fresco?.version ?? '');
    expect(ok.valor.color).toBe('ROJO');
    await datos.eliminarVehiculo(placa, ok.valor.version);
    expect(await datos.obtenerVehiculo(placa)).toBeNull();
    await sesion.cerrar();
  }, 60_000);

  it('operador limitado por módulo: el panel y las REGLAS rechazan escribir vehículos', async () => {
    const { datos, db, sesion } = await entrar('operador', correoOperador);
    await expect(datos.crearVehiculo({ plate: 'O-123ABC', department: 'X' })).rejects.toMatchObject({ codigo: 'permiso' });
    // Directo contra Firestore, saltándose la comprobación del panel: las reglas deciden.
    const intento = setDoc(doc(db, 'pia_vehiculos', 'veh_O-999ZZZ'), {
      docId: 'veh_O-999ZZZ', fk_institucion_doc_id: '', plate: 'O-999ZZZ', plate_type: 'O', department: 'X', tipo_inst: '',
      brand: '', model: '', color: '', year: 0, authorized_use: '', last_update: '', updatedAt: serverTimestamp()
    });
    await expect(intento).rejects.toMatchObject({ code: 'permission-denied' });
    await sesion.cerrar();
  }, 30_000);

  it('visibilidad: el operador con el módulo la cambia y el paquete público no lleva su correo', async () => {
    const { datos, sesion } = await entrar('visibilidad', correoOperador);
    const antes = await datos.leerVisibilidad();
    const r = await datos.cambiarVisibilidad('riesgo', !antes.paginas.riesgo);
    expect(r.valor.paginas.riesgo).toBe(!antes.paginas.riesgo);
    const payload = String((await adb.doc('published_data/pages_visibility').get()).get('payload'));
    expect((JSON.parse(payload) as { pages: Record<string, boolean> }).pages.riesgo).toBe(!antes.paginas.riesgo);
    expect(payload).not.toContain('pruebas.invalid');
    expect((await adb.doc('pia_pages_visibility/page_riesgo').get()).get('updated_by')).toBe(correoOperador);
    await sesion.cerrar();
  }, 30_000);

  it('republicar todo (admin): regenera los 15 paquetes sin identidad de editores; exportar todo', async () => {
    const { datos, sesion } = await entrar('republicar', correoAdmin);
    const r = await datos.republicarTodo();
    expect(r.pendientes).toEqual([]);
    expect(r.publicados).toHaveLength(15);
    for (const d of (await adb.collection('published_data').get()).docs) {
      expect(String(d.get('payload'))).not.toMatch(/"updated_?[bB]y"/);
      expect(d.get('schemaVersion')).toBe(2);
    }
    // Los totales recontados coinciden con el conteo real por institución.
    const cat = JSON.parse(String((await adb.doc('published_data/vehiculos_instituciones').get()).get('payload'))) as { catalogInstituciones: { id: string; totalVehiculos: number }[] };
    const muestra = cat.catalogInstituciones.slice(0, 3);
    for (const i of muestra) {
      const id = vehiculoInstitucionDocId(i.id);
      const real = (await adb.collection('pia_vehiculos').where('fk_institucion_doc_id', '==', id).count().get()).data().count;
      if (real > 0) expect(i.totalVehiculos).toBe(real);
    }
    const exportado = await datos.exportarTodo();
    expect(Object.keys(exportado)).toEqual(expect.arrayContaining(['exportedAt', 'exportedBy', 'textosI18n', 'usuarios']));
    expect(Object.keys(exportado).length).toBeGreaterThan(5);
    const usuarios = exportado.usuarios as { email: string; rol: string }[];
    expect(usuarios.some((u) => u.email === correoAdmin && u.rol === 'admin')).toBe(true);
    expect(Array.isArray(exportado.textosI18n)).toBe(true);
    await sesion.cerrar();
  }, 120_000);

  it('exportar todo (operador): lleva los textos e idiomas pero nunca las cuentas', async () => {
    const { datos, sesion } = await entrar('exportar-operador', correoOperador);
    const exportado = await datos.exportarTodo();
    expect(Object.keys(exportado)).toContain('textosI18n');
    expect(Object.keys(exportado)).not.toContain('usuarios');
    expect(JSON.stringify(exportado)).not.toContain(correoAdmin);
    await sesion.cerrar();
  }, 60_000);

  it('búsqueda tolerante: número sin tipo, M <-> MO y forma de SAT, sin corregir placas', async () => {
    const { datos, sesion } = await entrar('busqueda', correoAdmin);
    // Dos números libres: uno como moto (M) y otro como oficial (O).
    const libre = async (tipos: string[]): Promise<string> => {
      for (let i = 0; i < 200; i++) {
        const n = `${String(100 + Math.floor(Math.random() * 900))}QZ${String.fromCharCode(65 + (i % 26))}`;
        const usados = await Promise.all(tipos.map((t) => adb.doc(`pia_vehiculos/veh_${t}-${n}`).get()));
        if (usados.every((d) => !d.exists)) return n;
      }
      throw new Error('sin número libre');
    };
    const tipos = ['O', 'P', 'C', 'A', 'U', 'TC', 'M', 'MO', 'CD', 'CC', 'MI', 'DIS'];
    const nMoto = await libre(tipos);
    const nOficial = await libre(tipos);
    const escribir = (placa: string) => adb.doc(`pia_vehiculos/veh_${placa}`).set({
      docId: `veh_${placa}`, fk_institucion_doc_id: '', plate: placa, plate_type: placa.split('-')[0], department: 'Prueba búsqueda',
      tipo_inst: '', brand: '', model: '', color: '', year: 0, authorized_use: '', last_update: '', updatedAt: new Date()
    });
    await escribir(`M-${nMoto}`);
    await escribir(`O-${nOficial}`);

    const placas = async (texto: string) => (await datos.buscarVehiculos({ prefijoPlaca: texto })).elementos.map((v) => v.plate);
    expect(await placas(nMoto)).toEqual([`M-${nMoto}`]);
    expect(await placas(nMoto.toLowerCase())).toEqual([`M-${nMoto}`]);
    expect(await placas(`MO-${nMoto}`)).toEqual([`M-${nMoto}`]); // MO encuentra la M guardada, sin reescribirla
    expect(await placas(`M-${nMoto}`)).toEqual([`M-${nMoto}`]);
    expect(await placas(nOficial)).toEqual([`O-${nOficial}`]);
    expect(await placas(`O0-${nOficial}`)).toEqual([`O-${nOficial}`]); // forma de SAT
    expect(await placas(`P-${nOficial}`)).toEqual([]);
    // Con filtro de institución que no corresponde: nada.
    expect((await datos.buscarVehiculos({ prefijoPlaca: nOficial, institucionDocId: 'vinst_no_existe' })).elementos).toEqual([]);
    // La placa guardada no cambió.
    expect((await adb.doc(`pia_vehiculos/veh_M-${nMoto}`).get()).get('plate')).toBe(`M-${nMoto}`);
    expect((await adb.doc(`pia_vehiculos/veh_MO-${nMoto}`).get()).exists).toBe(false);
    await sesion.cerrar();
  }, 60_000);

  it('visibilidad publicada: la lee un operador sin el módulo de visibilidad', async () => {
    const correo = await cuenta('solo-directorio', 'data_operator', ['directorio']);
    const { datos, sesion } = await entrar('vis-publicada', correo);
    await expect(datos.leerVisibilidad()).rejects.toMatchObject({ codigo: 'permiso' });
    const v = await datos.visibilidadPublicada();
    const payload = JSON.parse(String((await adb.doc('published_data/pages_visibility').get()).get('payload'))) as { pages: Record<string, boolean> };
    for (const [k, visible] of Object.entries(payload.pages)) expect(v[k as keyof typeof v]).toBe(visible);
    await sesion.cerrar();
  }, 30_000);

  it('tablero: el conteo de vehículos es exacto sin descargar la flota', async () => {
    const { datos, sesion } = await entrar('tablero', correoAdmin);
    const resumen = await datos.resumen();
    const real = (await adb.collection('pia_vehiculos').count().get()).data().count;
    expect(resumen.vehiculos).toBe(real);
    // Riesgo: el ciclo vigente sale de los datos (no un año fijo) y el total es el de ese ciclo.
    const riesgo = JSON.parse(String((await adb.doc('published_data/riesgo').get()).get('payload'))) as { years: Record<string, { instituciones: unknown[] }> };
    const conDatos = Object.keys(riesgo.years).filter((a) => riesgo.years[a]?.instituciones.length).sort();
    expect(resumen.cicloRiesgo).toBe(conDatos.at(-1) ?? null);
    if (resumen.cicloRiesgo) expect(resumen.riesgo).toBe(riesgo.years[resumen.cicloRiesgo]?.instituciones.length);
    await sesion.cerrar();
  }, 60_000);
});
