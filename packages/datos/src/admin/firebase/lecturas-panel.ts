// LecturasPanel sobre Firestore lite (ver ../lecturas-panel.ts). Solo lee: paquetes públicos con `get`
// y conteos de agregación de vehículos partidos en rangos (las reglas exigen limit <= 500).
import {
  Timestamp, collection, doc, documentId, endBefore, getCount, getDoc, getDocs, limit, orderBy, query, startAt, where,
  type QueryConstraint
} from 'firebase/firestore/lite';
import { parseBundleDoc } from '../../firebase/modelo';
import { busquedaPlaca } from '../busqueda-placa';
import { COLECCIONES, COLECCION_PAQUETES, TAMANO_PAGINA_MAXIMO } from '../constantes';
import { alfabetoVehiculos, contarPorPrefijo } from '../conteo';
import { aErrorDatos } from '../errores';
import type { ClavePaquete, LecturasPanel, PaquetePublicado } from '../lecturas-panel';
import { serviciosFirebase, type ConfigAdminFirebase } from './app';

export function createFirebaseLecturasPanel(cfg: ConfigAdminFirebase): LecturasPanel {
  const { db } = serviciosFirebase(cfg);

  const unPaquete = async (clave: ClavePaquete): Promise<PaquetePublicado | null | 'error'> => {
    try {
      const snap = await getDoc(doc(db, COLECCION_PAQUETES, clave));
      if (!snap.exists()) return null;
      const data = snap.data();
      const n = Number(data.itemCount);
      const t = data.updatedAt as unknown;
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
      const lista = await Promise.all(claves.map(async (c) => [c, await unPaquete(c)] as const));
      return {
        datos: Object.fromEntries(lista.map(([c, p]) => [c, p === 'error' ? null : p])),
        conError: lista.filter(([, p]) => p === 'error').map(([c]) => c)
      };
    },

    institucionesVehicularesSinCambios: async (antesDe) => {
      try {
        const q = query(collection(db, COLECCIONES.vehiculosInstituciones),
          where('updatedAt', '<', Timestamp.fromDate(new Date(antesDe))), orderBy('updatedAt'), limit(100));
        const snap = await getDocs(q);
        return snap.docs.map((d) => {
          const data = d.data();
          const t = data.updatedAt as unknown;
          return { docId: d.id, nombre: typeof data.nombre === 'string' ? data.nombre : d.id, actualizado: t instanceof Timestamp ? t.toDate().toISOString() : '' };
        });
      } catch (e) {
        throw aErrorDatos(e);
      }
    },

    contarVehiculos: async ({ prefijoPlaca, institucionDocId }) => {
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
        throw aErrorDatos(e);
      }
    }
  };
}
