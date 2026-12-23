// LecturasPanel sobre el almacén de documentos (ver ../lecturas-panel.ts). Solo lee: paquetes públicos y
// conteos de vehículos partidos en rangos. Corre en el servidor: aquí se comprueba el módulo de la cuenta.
import {
  Timestamp, collection, doc, documentId, endBefore, getCount, getDoc, getDocs, limit, orderBy, query, startAt, where,
  type BaseDocumentos, type QueryConstraint
} from '../almacen';
import { parseBundleDoc } from '../../modelo-publico';
import { esClavePublica } from '../../tipos';
import { busquedaPlaca } from '../busqueda-placa';
import { COLECCIONES, COLECCION_PAQUETES, TAMANO_PAGINA_MAXIMO } from '../constantes';
import { alfabetoVehiculos, contarPorPrefijo } from '../conteo';
import { ErrorDatos, aErrorDatos } from '../errores';
import type { ClavePaquete, LecturasPanel, PaquetePublicado } from '../lecturas-panel';
import { puedeGestionar, type PerfilOperador } from '../permisos';

/** Paquetes por llamada: todos los públicos caben (el tablero pide los suyos de una vez). */
const MAX_PAQUETES = 64;

export function crearLecturasMotor(db: BaseDocumentos, perfil: PerfilOperador): LecturasPanel {
  function exigirVehiculos(): void {
    if (!puedeGestionar(perfil, 'vehiculos')) throw new ErrorDatos('permiso', 'Su cuenta no tiene asignado este módulo.');
  }

  /** Error del motor con el original en `cause` (para el registro del servidor). */
  function fallo(err: unknown): ErrorDatos {
    const e = aErrorDatos(err);
    if (e !== err) e.cause = err;
    return e;
  }

  const unPaquete = async (clave: ClavePaquete): Promise<PaquetePublicado | null | 'error'> => {
    try {
      const snap = await getDoc(doc(db, COLECCION_PAQUETES, clave));
      if (!snap.exists()) return null;
      const data = snap.data();
      const n = Number(data.itemCount);
      const t = data.updatedAt;
      return {
        payload: parseBundleDoc(data),
        itemCount: Number.isFinite(n) ? n : null,
        actualizado: t instanceof Timestamp ? t.toDate().toISOString() : ''
      };
    } catch {
      return 'error';
    }
  };

  return {
    paquetes: async (claves) => {
      if (perfil.estado !== 'active') throw new ErrorDatos('permiso', 'Su cuenta no tiene acceso al panel.');
      if (!Array.isArray(claves) || claves.length > MAX_PAQUETES || !claves.every(esClavePublica)) throw new ErrorDatos('validacion', 'Paquete público no reconocido.');
      const lista = await Promise.all(claves.map(async (c) => [c, await unPaquete(c)] as const));
      return {
        datos: Object.fromEntries(lista.map(([c, p]) => [c, p === 'error' ? null : p])),
        conError: lista.filter(([, p]) => p === 'error').map(([c]) => c)
      };
    },

    institucionesVehicularesSinCambios: async (antesDe) => {
      exigirVehiculos();
      if (Number.isNaN(Date.parse(antesDe))) throw new ErrorDatos('validacion', 'Fecha no válida.');
      try {
        const q = query(collection(db, COLECCIONES.vehiculosInstituciones),
          where('updatedAt', '<', Timestamp.fromDate(new Date(antesDe))), orderBy('updatedAt'), limit(100));
        const snap = await getDocs(q);
        return snap.docs.map((d) => {
          const data = d.data();
          const t = data.updatedAt;
          return { docId: d.id, nombre: typeof data.nombre === 'string' ? data.nombre : d.id, actualizado: t instanceof Timestamp ? t.toDate().toISOString() : '' };
        });
      } catch (e) {
        throw fallo(e);
      }
    },

    contarVehiculos: async ({ prefijoPlaca, institucionDocId }) => {
      exigirVehiculos();
      try {
        const b = busquedaPlaca(prefijoPlaca);
        // Número sin tipo: la búsqueda trae a lo sumo unas pocas placas en una sola página; no se cuenta aquí.
        const prefijo = b.modo === 'prefijo' ? b.prefijo : '';
        const filtros: QueryConstraint[] = institucionDocId ? [where('fk_institucion_doc_id', '==', institucionDocId)] : [];
        const { total } = await contarPorPrefijo(async (desde, hasta) => {
          const q = query(collection(db, COLECCIONES.vehiculos), ...filtros, orderBy(documentId()), startAt(desde), endBefore(hasta), limit(TAMANO_PAGINA_MAXIMO));
          return (await getCount(q)).data().count;
        }, `veh_${prefijo}`, { alfabeto: alfabetoVehiculos });
        return total;
      } catch (e) {
        throw fallo(e);
      }
    }
  };
}
