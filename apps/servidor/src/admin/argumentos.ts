// Forma de los argumentos de cada operación. El motor se escribió para que lo llame código con tipos; por
// HTTP puede llegar cualquier JSON, así que aquí se comprueba la clase de cada argumento antes de llamarlo.
// Lo que hay DENTRO de cada objeto o lista lo valida el motor.
//
// La tabla la comprueba el compilador contra la firma de cada método de AdminData y LecturasPanel: si una
// firma cambia, o se agrega una operación, no compila hasta corregirla.
import { ErrorDatos, type AdminData, type LecturasPanel, type OperacionAdmin, type OperacionLecturas } from '@pia/datos/admin';

export type Operacion = OperacionAdmin | OperacionLecturas;
type Clase = 'texto' | 'numero' | 'booleano' | 'lista' | 'objeto' | 'funcion';
/** `?`: se puede omitir. `|null`: admite null. */
export type Forma = Clase | `${Clase}?` | `${Clase}|null`;

type ClaseDe<T> =
  [T] extends [string] ? 'texto' : [T] extends [number] ? 'numero' : [T] extends [boolean] ? 'booleano' :
    [T] extends [(...a: never[]) => unknown] ? 'funcion' : [T] extends [readonly unknown[]] ? 'lista' : 'objeto';
type FormaDe<T> = undefined extends T ? `${ClaseDe<NonNullable<T>>}?` : null extends T ? `${ClaseDe<NonNullable<T>>}|null` : ClaseDe<T>;
type FormasDe<P extends readonly unknown[]> = Required<{ readonly [I in keyof P]: FormaDe<P[I]> }>;
type Firmas = Pick<AdminData, OperacionAdmin> & Pick<LecturasPanel, OperacionLecturas>;

export const FORMAS: { readonly [M in Operacion]: FormasDe<Parameters<Firmas[M]>> } = {
  resumen: [],
  buscarVehiculos: ['objeto?'],
  obtenerVehiculo: ['texto'],
  crearVehiculo: ['objeto'],
  actualizarVehiculo: ['texto', 'objeto', 'texto'],
  eliminarVehiculo: ['texto', 'texto'],
  listarInstituciones: [],
  crearInstitucion: ['objeto'],
  actualizarInstitucion: ['texto', 'objeto', 'texto'],
  eliminarInstitucion: ['texto', 'texto'],
  leerVisibilidad: [],
  visibilidadPublicada: [],
  cambiarVisibilidad: ['texto', 'booleano'],
  listarUsuarios: [],
  actualizarUsuario: ['texto', 'objeto', 'texto'],
  enviarRestablecimiento: ['texto'],
  crearUsuario: ['objeto'],
  eliminarUsuario: ['texto', 'texto'],
  listarBitacora: ['objeto?'],
  contarBitacora: ['objeto', 'objeto'],
  exportarBitacora: ['objeto', 'texto'],
  listarDirectorio: [],
  crearRegistroDirectorio: ['objeto'],
  actualizarRegistroDirectorio: ['numero', 'objeto', 'texto'],
  eliminarRegistroDirectorio: ['numero', 'texto'],
  listarCanales: [],
  crearCanal: ['objeto'],
  actualizarCanal: ['numero', 'objeto', 'texto'],
  eliminarCanal: ['numero', 'texto'],
  leerConfigCanales: [],
  cambiarConfigCanales: ['objeto'],
  listarTableros: [],
  crearTablero: ['objeto'],
  actualizarTablero: ['numero', 'objeto', 'texto'],
  eliminarTablero: ['numero', 'texto'],
  listarCiclosRiesgo: [],
  crearCicloRiesgo: ['texto', 'texto'],
  actualizarCicloRiesgo: ['texto', 'texto', 'texto'],
  listarInstitucionesRiesgo: ['texto'],
  crearInstitucionRiesgo: ['texto', 'objeto'],
  actualizarInstitucionRiesgo: ['texto', 'numero', 'objeto', 'texto'],
  eliminarInstitucionRiesgo: ['texto', 'numero', 'texto'],
  listarRiesgosFrecuentes: [],
  leerMetricasPortal: [],
  crearMetricaPortal: ['objeto', 'texto'],
  actualizarMetricaPortal: ['numero', 'objeto', 'texto'],
  cambiarVisibilidadMetricaPortal: ['numero', 'booleano', 'texto'],
  reordenarMetricasPortal: ['lista', 'texto'],
  eliminarMetricaPortal: ['numero', 'texto'],
  leerTextos: ['texto'],
  leerUiModulo: ['texto'],
  guardarKpis: ['texto', 'lista', 'texto', 'texto?'],
  guardarFondos: ['texto', 'lista', 'texto', 'texto?'],
  guardarImagenSeccion: ['texto', 'texto', 'texto', 'texto'],
  restaurarUi: ['texto', 'texto', 'texto'],
  leerMultilingue: [],
  guardarGuiaPortal: ['texto', 'objeto', 'texto'],
  guardarGuiaCanales: ['texto', 'objeto', 'texto'],
  guardarDiccionario: ['texto', 'lista'],
  restaurarMultilingue: ['texto', 'texto|null', 'objeto'],
  leerTextosIdioma: ['texto'],
  guardarTexto: ['objeto'],
  aplicarCambiosTextos: ['lista', 'texto', 'funcion?'],
  republicarTextos: ['texto'],
  publicar: ['lista'],
  republicarTodo: [],
  verificarPublicacion: ['lista?'],
  exportarTodo: [],
  exportarFlota: [],
  registrarExportacion: ['texto', 'texto'],
  paquetes: ['lista'],
  institucionesVehicularesSinCambios: ['texto'],
  contarVehiculos: ['objeto']
};

function claseDe(v: unknown): Clase {
  if (Array.isArray(v)) return 'lista';
  return typeof v === 'string' ? 'texto' : typeof v === 'number' ? 'numero' : typeof v === 'boolean' ? 'booleano' : 'objeto';
}

function cumple(forma: Forma, v: unknown): boolean {
  if (v === null || v === undefined) return forma.endsWith('?') || forma.endsWith('|null');
  return forma.replace(/\?$|\|null$/, '') === claseDe(v);
}

/** Los argumentos listos para el motor; lanza si falta uno, sobra o es de otra clase. */
export function comprobarArgumentos(metodo: Operacion, args: unknown): unknown[] {
  const formas: readonly Forma[] = FORMAS[metodo];
  if (!Array.isArray(args) || args.length > formas.length || !formas.every((f, i) => cumple(f, args[i]))) {
    throw new ErrorDatos('validacion', 'La solicitud no tiene el formato esperado.');
  }
  // En JSON no hay undefined: un argumento que se omitió en medio llega como null.
  return formas.map((f, i): unknown => args[i] ?? (f.endsWith('|null') ? null : undefined));
}
