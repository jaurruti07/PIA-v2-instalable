// Implementación de las visitas con Firebase Realtime Database por su API REST (sin SDK: no carga
// firebase/database ni abre websockets). Solo la importan apps/publico/src/lib/datos.ts (registro) y
// apps/admin/src/lib/datos.ts (lectura); ESLint lo exige. La rama autoalojada la reemplaza por su API.
export { crearRegistroVisitas, entornoNavegador } from './registro';
export { crearLectorVisitas } from './lectura';
