// Contexto que firebase/datos.ts entrega a las implementaciones de textos, KPIs/imágenes y guía
// multilingüe (./textos.ts, ./ui-config.ts, ./multilingue.ts). Son las mismas utilidades internas que
// usan vehículos y usuarios: así cada escritura sigue la receta de AdminData (validar, escribir con
// control de concurrencia, regenerar el paquete público, registrar en la bitácora).
import type { Firestore, QueryConstraint } from 'firebase/firestore/lite';
import type { BundleKey } from '../../tipos';
import type { ResultadoEscritura } from '../admin-data';
import type { ClaveModulo } from '../constantes';
import type { DocPia } from '../modelo';
import type { PerfilOperador } from '../permisos';
import type { Auditoria } from './auditoria';

export interface EntradaBitacoraContexto { action: string; module: string; recordId?: string; details?: string; target?: string }

export interface ContextoEscritura {
  db: Firestore;
  perfil(): PerfilOperador;
  /** Lanza ErrorDatos('permiso') si el perfil no gestiona ninguno de los módulos. */
  exigirModulo(claves: ClaveModulo | readonly ClaveModulo[]): PerfilOperador;
  /** Correo de la cuenta autenticada (bitácora y `updated_by` de los documentos relacionales). */
  correo(): string;
  /** Firma de la bitácora («Operador N (nombre)»). */
  firma(p: PerfilOperador): string;
  /** Envuelve en ErrorDatos cualquier error. */
  protegido<T>(fn: () => Promise<T>): Promise<T>;
  /** Lee una colección completa en páginas de 500 (con filtros opcionales). */
  listarTodo(nombre: string, ...filtros: QueryConstraint[]): Promise<Record<string, unknown>[]>;
  escribirDoc(d: DocPia): Promise<void>;
  /** Regenera paquetes; devuelve los que quedaron pendientes. */
  regenerar(claves: readonly BundleKey[], regenerador: (k: BundleKey) => Promise<void>): Promise<BundleKey[]>;
  /** Transacción con la bitácora en la misma escritura (./auditoria.ts). */
  transaccion: Auditoria['transaccion'];
  /** Entrada de bitácora sin cambio de datos; false si no se pudo. */
  bitacora(entrada: EntradaBitacoraContexto): Promise<boolean>;
  /** Publica después de guardar y arma el ResultadoEscritura (la bitácora ya se escribió). */
  terminar<T>(valor: T, publicar: () => Promise<BundleKey[]>): Promise<ResultadoEscritura<T>>;
}
