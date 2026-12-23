// «Guardar sin cambios» sobre TODOS los registros de la semilla (Directorio y Canales), como lo hace el
// formulario del panel: abrir y guardar tal cual nunca escribe ni anota en la bitácora (6.ª ronda,
// María: 10 entradas aparecieron al guardar 133 registros sin cambios).
// De punta a punta contra el servidor y PostgreSQL (ver apoyo-integracion.ts); solo corre con PIA_PRUEBAS_BD=1.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ErrorDatos, MAX_ENLACES_DIRECTORIO, type EntradaCanal, type EntradaDirectorio, type RegistroCanalAdmin, type RegistroDirectorioAdmin } from '../../src/admin';
import { ACTIVO, prepararIntegracion, type CuentaPrueba, type Integracion } from './apoyo-integracion';

let i: Integracion | undefined;
let cuenta: CuentaPrueba;

// Las mismas conversiones que los formularios (FormularioDirectorio / FormularioCanal).
function entradaDirectorio(r: RegistroDirectorioAdmin): EntradaDirectorio {
  const casillas = (l: readonly string[]) => Array.from({ length: MAX_ENLACES_DIRECTORIO }, (_, i) => l[i] ?? '');
  const solicitud = casillas(r.enlaces_solicitud).filter((u) => u.trim());
  const oficio = casillas(r.enlaces_oficio).filter((u) => u.trim());
  return {
    nombre_institucion: r.nombre_institucion, siglas: r.siglas, sector: r.sector, correo: r.correo, telefono: r.telefono,
    direccion: r.direccion, horario_atencion: r.horario_atencion, sitio_web: r.sitio_web,
    enlaces_solicitud: solicitud, enlaces_oficio: oficio,
    solicitud_en_linea: r.solicitud_en_linea || solicitud.length > 0,
    informacion_publica_oficio: r.informacion_publica_oficio || oficio.length > 0
  };
}

function entradaCanal(r: RegistroCanalAdmin): EntradaCanal {
  return {
    institucion: r.institucion, tipo: r.tipo, correo: r.correo, telefono: r.telefono, formulario: r.formulario, tipocom: r.tipocom,
    otro: r.otro, direccion: r.direccion, ubicacion: r.ubicacion, horario: r.horario, protocolo: r['Protocolo de actuación']
  };
}

describe.skipIf(!ACTIVO)('guardar sin cambios cada registro de la semilla', () => {
  beforeAll(async () => {
    i = await prepararIntegracion();
    cuenta = await i.cuenta('sin cambios', 'data_operator', ['directorio', 'canales']);
  }, 60_000);

  afterAll(async () => { await i?.cerrar(); });

  it('Directorio y Canales: ningún registro se escribe ni se anota', async () => {
    const { adb, entrar } = i!;
    const { datos } = await entrar(cuenta);
    const escritos: string[] = [];
    // Registros de la semilla que no pasan la validación actual: no se pueden guardar tal cual (se
    // informan al CNC; no se corrigen solos).
    const invalidos: string[] = [];
    const intentar = async (nombre: string, f: () => Promise<unknown>) => {
      try {
        await f();
        escritos.push(nombre);
      } catch (e) {
        if (e instanceof ErrorDatos && e.codigo === 'validacion') invalidos.push(`${nombre}: ${Object.keys(e.campos).join(', ')}`);
        else if (!(e instanceof ErrorDatos && e.codigo === 'sin-cambios')) escritos.push(`${nombre}: ${e instanceof ErrorDatos ? e.codigo : String(e)}`);
      }
    };
    const directorio = await datos.listarDirectorio();
    for (const r of directorio) await intentar(`directorio ${r.id}`, () => datos.actualizarRegistroDirectorio(r.id, entradaDirectorio(r), r.version));
    const canales = await datos.listarCanales();
    for (const r of canales) await intentar(`canal ${r.id}`, () => datos.actualizarCanal(r.id, entradaCanal(r), r.version));
    const entradas = (await adb.collection('pia_audit_logs').where('user_email', '==', cuenta.correo).get()).docs
      .map((d) => d.data()).filter((l) => !String(l.action).includes('SESIÓN'))
      .map((l) => `${String(l.module)} ${String(l.record_id)} ${JSON.stringify(l.cambios)}`);
    expect(directorio.length + canales.length).toBeGreaterThan(100);
    expect({ escritos, entradas }).toEqual({ escritos: [], entradas: [] });
    // Canal 27: dos direcciones en «Formulario web» (dato de la semilla, pendiente del CNC).
    expect(invalidos).toEqual(['canal 27: formulario']);
  }, 300_000);
});
