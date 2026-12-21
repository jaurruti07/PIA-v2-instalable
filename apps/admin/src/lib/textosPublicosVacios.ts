// Qué muestra el sitio público cuando un campo opcional queda vacío, para que la ayuda de los
// formularios diga exactamente lo mismo. Son los textos en español de apps/publico/messages/es/
// (tests/unit/textos-publicos-vacios.test.mjs falla si el catálogo cambia y esto no).

/** Directorio, vista de lista (`directorio.json` → `lista.horarioNoEspecificado`). */
export const DIRECTORIO_HORARIO_LISTA = 'Horario no especificado';
/** Directorio, ficha de detalle (`directorio.json` → `noDisponible`). */
export const DIRECTORIO_NO_DISPONIBLE = 'No disponible';
/** Canales, tarjeta y ficha (`canales.json` → `noDisponible`). */
export const CANALES_NO_DISPONIBLE = 'No disponible';
