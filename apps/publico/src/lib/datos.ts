'use client';
// Punto único de acceso a datos de las páginas. Los componentes importan `datos()` de aquí y nunca
// Firebase directamente: la rama autoalojada solo cambia este archivo para usar su API REST.
//
// El SDK de Firebase (firestore/lite, ~100 KB) se carga con import() en la primera lectura, no con
// el JavaScript inicial de la página: la caché, la deduplicación y la validación (createPortalData,
// de @pia/datos) sí están desde el principio, así `peekBundle` responde sin cargar el SDK.
import { createPortalData, type PortalBackend, type PortalData } from '@pia/datos';
import { FIREBASE_CONFIG } from '@/config/firebase';

let instancia: PortalData | null = null;
let motor: Promise<PortalBackend> | null = null;

function cargarMotor(): Promise<PortalBackend> {
  motor ??= import('@pia/datos/firebase')
    .then((m) => m.createFirebaseBackend(FIREBASE_CONFIG))
    .catch((e: unknown) => { motor = null; throw e; });
  return motor;
}

export function datos(): PortalData {
  instancia ??= createPortalData({
    name: 'firebase',
    fetchBundle: async (clave) => (await cargarMotor()).fetchBundle(clave),
    fetchVehicle: async (placa, opciones) => (await cargarMotor()).fetchVehicle(placa, opciones)
  });
  return instancia;
}
