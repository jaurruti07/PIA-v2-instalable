// Integración de AdminData y de la sesión: vehículos, visibilidad, publicación, respaldo y búsqueda,
// de punta a punta contra el servidor y PostgreSQL (ver apoyo-integracion.ts). Solo corre con PIA_PRUEBAS_BD=1.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ErrorDatos } from '../../src/admin';
import { vehiculoInstitucionDocId } from '../../src/modelo-publico';
import { ACTIVO, prepararIntegracion, type AccesoDirecto, type CuentaPrueba, type Integracion } from './apoyo-integracion';

let i: Integracion | undefined;
let adb: AccesoDirecto;
let entrar: Integracion['entrar'];

async function placaLibre(): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const n = String(100 + Math.floor(Math.random() * 900));
    const placa = `O-${n}ZZ${String.fromCharCode(65 + i % 26)}`;
    if (!(await adb.doc(`pia_vehiculos/veh_${placa}`).get()).exists) return placa;
  }
  throw new Error('sin placa libre');
}

describe.runIf(ACTIVO)('AdminData contra el servidor', () => {
  let cuentaAdmin: CuentaPrueba;
  let cuentaOperador: CuentaPrueba;
  let institucion = { docId: '', nombre: '' };

  beforeAll(async () => {
    i = await prepararIntegracion();
    ({ adb, entrar } = i);
    cuentaAdmin = await i.cuenta('admin', 'admin');
    cuentaOperador = await i.cuenta('operador', 'data_operator', ['page-visibility']);
    const inst = (await adb.collection('pia_vehiculos_instituciones').limit(1).get()).docs[0];
    institucion = { docId: inst?.id ?? '', nombre: inst?.texto('nombre') ?? '' };
  }, 30_000);

  afterAll(async () => { await i?.cerrar(); });

  it('inicio de sesión: correcto; contraseña errónea, cuenta inexistente e inactiva con el mismo mensaje', async () => {
    const { sesion } = await entrar(cuentaAdmin);
    expect(sesion.perfil()?.rol).toBe('admin');
    expect(sesion.estado().tipo).toBe('activo');
    await sesion.cerrar();

    const otra = i!.navegador().sesion;
    await expect(otra.iniciar(cuentaAdmin.correo, 'incorrecta-123456')).rejects.toThrow('Correo o contraseña incorrectos.');
    await expect(otra.iniciar('no-existe@pruebas.invalid', cuentaAdmin.contrasena)).rejects.toThrow('Correo o contraseña incorrectos.');
    const inactiva = await i!.servidor.usuario({ rol: 'admin', estado: 'inactive' });
    await expect(otra.iniciar(inactiva.correo, inactiva.contrasena)).rejects.toThrow('Correo o contraseña incorrectos.');
  }, 30_000);

  it('crear vehículo: actualiza el total público de su institución, la consulta por placa y la bitácora', async () => {
    const { datos, sesion } = await entrar(cuentaAdmin);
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
    const { datos, sesion } = await entrar(cuentaAdmin);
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

  it('operador limitado por módulo: el servidor rechaza escribir vehículos', async () => {
    const { datos, sesion } = await entrar(cuentaOperador);
    await expect(datos.crearVehiculo({ plate: 'O-123ABC', department: 'X' })).rejects.toMatchObject({ codigo: 'permiso' });
    expect((await adb.doc('pia_vehiculos/veh_O-123ABC').get()).get('department')).not.toBe('X');
    await sesion.cerrar();
  }, 30_000);

  it('visibilidad: el operador con el módulo la cambia y el paquete público no lleva su correo', async () => {
    const { datos, sesion } = await entrar(cuentaOperador);
    const antes = await datos.leerVisibilidad();
    const r = await datos.cambiarVisibilidad('riesgo', !antes.paginas.riesgo);
    expect(r.valor.paginas.riesgo).toBe(!antes.paginas.riesgo);
    const payload = String((await adb.doc('published_data/pages_visibility').get()).get('payload'));
    expect((JSON.parse(payload) as { pages: Record<string, boolean> }).pages.riesgo).toBe(!antes.paginas.riesgo);
    expect(payload).not.toContain('pruebas.invalid');
    expect((await adb.doc('pia_pages_visibility/page_riesgo').get()).get('updated_by')).toBe(cuentaOperador.correo);
    await sesion.cerrar();
  }, 30_000);

  it('republicar todo (admin): regenera los 15 paquetes sin identidad de editores; exportar todo', async () => {
    const { datos, sesion } = await entrar(cuentaAdmin);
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
      const real = await adb.collection('pia_vehiculos').where('fk_institucion_doc_id', '==', id).contar();
      if (real > 0) expect(i.totalVehiculos).toBe(real);
    }
    const exportado = await datos.exportarTodo();
    expect(Object.keys(exportado)).toEqual(expect.arrayContaining(['exportedAt', 'exportedBy', 'textosI18n', 'usuarios']));
    expect(Object.keys(exportado).length).toBeGreaterThan(5);
    const usuarios = exportado.usuarios as { email: string; rol: string }[];
    expect(usuarios.some((u) => u.email === cuentaAdmin.correo && u.rol === 'admin')).toBe(true);
    expect(Array.isArray(exportado.textosI18n)).toBe(true);
    await sesion.cerrar();
  }, 120_000);

  it('exportar todo (operador): lleva los textos e idiomas pero nunca las cuentas', async () => {
    const { datos, sesion } = await entrar(cuentaOperador);
    const exportado = await datos.exportarTodo();
    expect(Object.keys(exportado)).toContain('textosI18n');
    expect(Object.keys(exportado)).not.toContain('usuarios');
    expect(JSON.stringify(exportado)).not.toContain(cuentaAdmin.correo);
    await sesion.cerrar();
  }, 60_000);

  it('búsqueda tolerante: número sin tipo, M <-> MO y forma de SAT, sin corregir placas', async () => {
    const { datos, sesion } = await entrar(cuentaAdmin);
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
    const { datos, sesion } = await entrar(await i!.cuenta('solo-directorio', 'data_operator', ['directorio']));
    await expect(datos.leerVisibilidad()).rejects.toMatchObject({ codigo: 'permiso' });
    const v = await datos.visibilidadPublicada();
    const payload = JSON.parse(String((await adb.doc('published_data/pages_visibility').get()).get('payload'))) as { pages: Record<string, boolean> };
    for (const [k, visible] of Object.entries(payload.pages)) expect(v[k as keyof typeof v]).toBe(visible);
    await sesion.cerrar();
  }, 30_000);

  it('tablero: el conteo de vehículos es exacto sin descargar la flota', async () => {
    const { datos, sesion } = await entrar(cuentaAdmin);
    const resumen = await datos.resumen();
    const real = await adb.collection('pia_vehiculos').contar();
    expect(resumen.vehiculos).toBe(real);
    // Riesgo: el ciclo vigente sale de los datos (no un año fijo) y el total es el de ese ciclo.
    const riesgo = JSON.parse(String((await adb.doc('published_data/riesgo').get()).get('payload'))) as { years: Record<string, { instituciones: unknown[] }> };
    const conDatos = Object.keys(riesgo.years).filter((a) => riesgo.years[a]?.instituciones.length).sort();
    expect(resumen.cicloRiesgo).toBe(conDatos.at(-1) ?? null);
    if (resumen.cicloRiesgo) expect(resumen.riesgo).toBe(riesgo.years[resumen.cicloRiesgo]?.instituciones.length);
    await sesion.cerrar();
  }, 60_000);
});
