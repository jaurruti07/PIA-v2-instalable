// Registro del servidor: una línea JSON por evento en la salida estándar (systemd, Docker o el Visor de
// eventos la recogen). Nunca contraseñas, tokens, cookies, cuerpos ni placas consultadas: quien llama
// pasa datos sueltos ya elegidos, y de un error solo se toma lo de `describirError`.

type Nivel = 'info' | 'aviso' | 'error';
export type DatosRegistro = Readonly<Record<string, string | number | boolean | null | undefined>>;
export type Registro = (nivel: Nivel, evento: string, datos?: DatosRegistro) => void;

export function crearRegistro(escribir: (linea: string) => void = (l) => { process.stdout.write(l); }): Registro {
  return (nivel, evento, datos = {}) => {
    escribir(`${JSON.stringify({ ts: new Date().toISOString(), nivel, evento, ...datos })}\n`);
  };
}

function campo(err: object, nombre: string): string | undefined {
  const v = (err as Record<string, unknown>)[nombre];
  return typeof v === 'string' ? v : undefined;
}

/**
 * Lo que se registra de un error inesperado. PostgreSQL y JSON.parse citan entre comillas dobles el dato
 * que falló: esas citas se tapan. La tabla y la restricción van en su propio campo.
 */
export function describirError(err: unknown): DatosRegistro {
  if (!(err instanceof Error)) return { error: typeof err };
  const causa = err.cause instanceof Error ? err.cause : err;
  return {
    error: causa.name,
    codigo: campo(causa, 'code'),
    mensaje: causa.message.replace(/"[^"]*"/g, '"…"').slice(0, 300),
    tabla: campo(causa, 'table'),
    columna: campo(causa, 'column'),
    restriccion: campo(causa, 'constraint'),
    pila: (causa.stack ?? '').split('\n').filter((l) => l.startsWith('    at ')).slice(0, 8).map((l) => l.trim()).join(' | ')
  };
}
