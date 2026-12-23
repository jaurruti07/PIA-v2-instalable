// Dónde están los archivos que acompañan al programa. Compilado (dist-servidor/*.mjs) los busca SOLO junto a
// él: la carpeta se puede copiar a cualquier parte. Al desarrollar, en su lugar del repositorio.
import { fileURLToPath } from 'node:url';

const EN_EL_REPOSITORIO = {
  migraciones: '../../migraciones/',
  semilla: '../../../../scripts/firebase/datos-iniciales/'
} as const;

const COMPILADO = import.meta.url.endsWith('.mjs');

export function carpetaRecurso(nombre: keyof typeof EN_EL_REPOSITORIO): string {
  return fileURLToPath(new URL(COMPILADO ? `./${nombre}/` : EN_EL_REPOSITORIO[nombre], import.meta.url));
}
