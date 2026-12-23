// Integración de punta a punta: el cliente del panel (@pia/datos/autoalojado) por HTTP contra el servidor
// real (apps/servidor), sobre PostgreSQL con el contenido inicial. Son las mismas pruebas que en la rama
// Firebase corrían contra los emuladores; aquí cambia de dónde salen los datos, no lo que se comprueba.
//
// Solo corren con PIA_PRUEBAS_BD=1 (npm run test:integracion). Cada archivo vuelve a crear el esquema de una
// base DESECHABLE (PIA_BD_PRUEBAS_URL; por omisión, la de pruebas del servidor), así que van en serie.
import type { AdminData } from '../../src/admin';
import {
  Timestamp, collection, doc, getCount, getDoc, getDocs, limit, query, runTransaction, setDoc, where,
  type BaseDocumentos, type Consulta, type DocumentData
} from '../../src/admin/almacen';
import { ErrorDatos } from '../../src/admin';
import { crearAdminDataRest, crearClientePanel, crearSesionRest, createRestBackend } from '../../src/autoalojado';
import { crearBaseDocumentos } from '../../../../apps/servidor/src/bd/documentos';
import { ORIGEN, prepararEntorno, type Entorno, type UsuarioPrueba } from '../../../../apps/servidor/test/apoyo';

export const ACTIVO = process.env.PIA_PRUEBAS_BD === '1';

/** Documento leído, con la forma que usan estas pruebas. */
class Leido {
  constructor(readonly id: string, private readonly datos: DocumentData | undefined) {}
  get exists(): boolean { return this.datos !== undefined; }
  get(campo: string): unknown { return this.datos?.[campo]; }
  /** Un campo de texto; '' si no está. */
  texto(campo: string): string {
    const v = this.datos?.[campo];
    return typeof v === 'string' ? v : '';
  }
  data(): DocumentData { return this.datos ?? {}; }
}

/** Lectura y escritura directas en la base, sin pasar por el servidor: para preparar y comprobar. */
export interface AccesoDirecto {
  doc(ruta: string): {
    get(): Promise<Leido>;
    set(datos: DocumentData): Promise<void>;
    update(cambios: DocumentData): Promise<void>;
  };
  collection(nombre: string): ColeccionDirecta;
}
interface ColeccionDirecta {
  where(campo: string, operador: '==', valor: unknown): ColeccionDirecta;
  limit(n: number): ColeccionDirecta;
  get(): Promise<{ docs: Leido[]; size: number }>;
  contar(): Promise<number>;
}

const conMarcas = (d: DocumentData): DocumentData =>
  Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v instanceof Date ? Timestamp.fromDate(v) : v]));

function accesoDirecto(db: BaseDocumentos): AccesoDirecto {
  const deConsulta = (c: Consulta): ColeccionDirecta => ({
    where: (campo, operador, valor) => deConsulta(query(c, where(campo, operador, valor))),
    limit: (n) => deConsulta(query(c, limit(n))),
    async get() {
      const { docs } = await getDocs(c);
      return { docs: docs.map((d) => new Leido(d.id, d.data())), size: docs.length };
    },
    contar: async () => (await getCount(c)).data().count
  });
  return {
    collection: (nombre) => deConsulta(collection(db, nombre)),
    doc(ruta) {
      const [coleccion = '', id = ''] = ruta.split('/');
      const ref = doc(db, coleccion, id);
      return {
        async get() { return new Leido(id, (await getDoc(ref)).data()); },
        set: (datos) => setDoc(ref, conMarcas(datos)),
        update: (cambios) => runTransaction(db, async (t) => { t.set(ref, { ...(await t.get(ref)).data(), ...conMarcas(cambios) }); })
      };
    }
  };
}

export interface CuentaPrueba extends UsuarioPrueba { indice: number }
export interface Integracion {
  servidor: Entorno;
  adb: AccesoDirecto;
  /** Cuenta nueva; el N.º de operador es consecutivo desde 951. */
  cuenta: (nombre: string, rol: 'admin' | 'data_operator', modulos?: string[]) => Promise<CuentaPrueba>;
  /** Un navegador nuevo con la sesión abierta. */
  entrar: (c: UsuarioPrueba) => Promise<{ sesion: ReturnType<typeof crearSesionRest>; datos: AdminData }>;
  /** Un navegador nuevo en la pantalla de ingreso. */
  navegador: () => { sesion: ReturnType<typeof crearSesionRest>; datos: AdminData };
  /** Lo que lee el sitio público. */
  publico: ReturnType<typeof createRestBackend>;
  cerrar: () => Promise<void>;
}

export async function prepararIntegracion(): Promise<Integracion> {
  const servidor = await prepararEntorno({ semilla: true });
  let indice = 950;

  function navegador() {
    let galleta = '';
    const cliente = crearClientePanel({
      async fetch(ruta, init) {
        const encabezados = new Headers(init.headers);
        encabezados.set('origin', ORIGEN);
        if (galleta) encabezados.set('cookie', galleta);
        const r = await fetch(servidor.panel + ruta, { ...init, headers: encabezados });
        const [puesta] = r.headers.getSetCookie();
        if (puesta) galleta = puesta.split(';')[0] ?? '';
        return r;
      }
    });
    const sesion = crearSesionRest(cliente, { almacen: null });
    return { sesion, datos: crearAdminDataRest(cliente, sesion).datos };
  }

  return {
    servidor,
    adb: accesoDirecto(crearBaseDocumentos(servidor.bd)),
    navegador,
    async cuenta(nombre, rol, modulos = []) {
      indice += 1;
      return { ...await servidor.usuario({ rol, modulos, nombre: `Prueba ${nombre}`, indice }), indice };
    },
    async entrar({ correo, contrasena }) {
      const n = navegador();
      await n.sesion.iniciar(correo, contrasena);
      return n;
    },
    publico: createRestBackend({ fetch: (ruta, init) => fetch(servidor.publico + ruta, init) }),
    cerrar: () => servidor.cerrar()
  };
}

export async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return e instanceof ErrorDatos ? e.codigo : `otro: ${String(e)}`;
  }
  return 'sin error';
}
