// Configuración del servidor: se lee UNA vez, al arrancar, y se valida completa. Con una variable mal
// puesta el servidor no arranca y dice cuáles son todas las que hay que corregir. Los mensajes nombran la
// variable, nunca su valor: las direcciones de la base y del correo llevan contraseña.

export interface Config {
  bdPublicoUrl: string;
  bdAdminUrl: string;
  puertoPublico: number;
  puertoPanel: number;
  /** Dirección donde escuchan los dos puertos (por omisión solo este equipo: el proxy va delante). */
  escuchar: string;
  /** Cuántos proxies de confianza hay delante (0 = no se cree en `X-Forwarded-*`). */
  proxies: number;
  /** Origen exacto del panel (`https://panel.dominio.gob.gt`): protección CSRF y enlaces de contraseña. */
  origenPanel: string;
  smtpUrl: string | null;
  correoRemitente: string | null;
  /** Guardar la IP de cada visita del sitio público (por omisión no). */
  guardarIp: boolean;
  /** Pruebas en un equipo sin TLS: cookie sin `Secure`, y sin HSTS ni `upgrade-insecure-requests`. */
  sinTls: boolean;
  carpetaPublico: string;
  carpetaPanel: string;
  /** Solicitudes por IP y minuto. */
  limites: { placas: number; visitas: number; general: number; ingresos: number };
}

export class ErrorConfig extends Error {
  readonly problemas: readonly string[];
  constructor(problemas: readonly string[]) {
    super(`Configuración incompleta o no válida:\n${problemas.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ErrorConfig';
    this.problemas = problemas;
  }
}

type Entorno = Readonly<Record<string, string | undefined>>;

/** Lector que junta los problemas en lugar de detenerse en el primero. */
function crearLector(env: Entorno, problemas: string[]) {
  const texto = (nombre: string) => (env[nombre] ?? '').trim();
  return {
    texto,
    obligatorio(nombre: string): string {
      const v = texto(nombre);
      if (!v) problemas.push(`${nombre}: falta.`);
      return v;
    },
    entero(nombre: string, omision: number, min: number, max: number): number {
      const v = texto(nombre);
      if (!v) return omision;
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max) {
        problemas.push(`${nombre}: debe ser un número entero entre ${min} y ${max}.`);
        return omision;
      }
      return n;
    },
    siNo(nombre: string): boolean {
      const v = texto(nombre).toLowerCase();
      if (v === 'si' || v === 'sí' || v === '1') return true;
      if (v && v !== 'no' && v !== '0') problemas.push(`${nombre}: debe ser «si» o «no».`);
      return false;
    }
  };
}

type Lector = ReturnType<typeof crearLector>;

function esUrlDe(v: string, protocolos: readonly string[]): boolean {
  return URL.canParse(v) && protocolos.includes(new URL(v).protocol);
}

function base(l: Lector, problemas: string[], nombre: string): string {
  const v = l.obligatorio(nombre);
  if (v && !esUrlDe(v, ['postgres:', 'postgresql:'])) problemas.push(`${nombre}: debe empezar con postgres://`);
  return v;
}

function origen(l: Lector, problemas: string[], sinTls: boolean): string {
  const v = l.obligatorio('PIA_ORIGEN_PANEL');
  if (!v) return v;
  const u = URL.canParse(v) ? new URL(v) : null;
  if (u?.origin !== v || !['http:', 'https:'].includes(u.protocol)) {
    problemas.push('PIA_ORIGEN_PANEL: debe ser solo el origen, sin barra final (por ejemplo https://panel.ejemplo.gob.gt).');
  } else if (u.protocol !== 'https:' && !sinTls) {
    problemas.push('PIA_ORIGEN_PANEL: debe usar https:// (sin TLS solo en pruebas locales, con PIA_COOKIE_INSEGURA=1).');
  }
  return v;
}

/** Lo que necesita el comando crear-usuario: la base del panel y dónde está el panel (para el enlace). */
export function leerConfigCuentas(env: Entorno): Pick<Config, 'bdAdminUrl' | 'origenPanel'> {
  const problemas: string[] = [];
  const l = crearLector(env, problemas);
  const c = { bdAdminUrl: base(l, problemas, 'PIA_BD_ADMIN_URL'), origenPanel: origen(l, problemas, l.siNo('PIA_COOKIE_INSEGURA')) };
  if (problemas.length) throw new ErrorConfig(problemas);
  return c;
}

export function leerConfig(env: Entorno): Config {
  const problemas: string[] = [];
  const l = crearLector(env, problemas);

  const sinTls = l.siNo('PIA_COOKIE_INSEGURA');
  if (sinTls && env.NODE_ENV === 'production') problemas.push('PIA_COOKIE_INSEGURA: no se permite con NODE_ENV=production.');

  const bdPublicoUrl = base(l, problemas, 'PIA_BD_PUBLICO_URL');
  const bdAdminUrl = base(l, problemas, 'PIA_BD_ADMIN_URL');
  // El puerto público no debe poder leer cuentas ni bitácora aunque tuviera un fallo.
  if (bdPublicoUrl && bdPublicoUrl === bdAdminUrl && !sinTls) {
    problemas.push('PIA_BD_PUBLICO_URL: debe usar un usuario de base distinto del de PIA_BD_ADMIN_URL.');
  }

  const puertoPublico = l.entero('PIA_PUERTO_PUBLICO', 8080, 1, 65_535);
  const puertoPanel = l.entero('PIA_PUERTO_PANEL', 8081, 1, 65_535);
  if (puertoPublico === puertoPanel) problemas.push('PIA_PUERTO_PANEL: debe ser distinto de PIA_PUERTO_PUBLICO.');

  const smtpUrl = l.texto('PIA_SMTP_URL') || null;
  const correoRemitente = l.texto('PIA_CORREO_REMITENTE') || null;
  if (smtpUrl && !esUrlDe(smtpUrl, ['smtp:', 'smtps:'])) problemas.push('PIA_SMTP_URL: debe empezar con smtp:// o smtps://');
  if (smtpUrl && !correoRemitente) problemas.push('PIA_CORREO_REMITENTE: hace falta para enviar correo con PIA_SMTP_URL.');

  const config: Config = {
    bdPublicoUrl, bdAdminUrl, puertoPublico, puertoPanel,
    escuchar: l.texto('PIA_ESCUCHAR') || '127.0.0.1',
    proxies: l.entero('PIA_PROXIES', 0, 0, 10),
    origenPanel: origen(l, problemas, sinTls),
    smtpUrl, correoRemitente,
    guardarIp: l.siNo('PIA_VISITAS_GUARDAR_IP'),
    sinTls,
    carpetaPublico: l.texto('PIA_CARPETA_PUBLICO') || 'dist/publico',
    carpetaPanel: l.texto('PIA_CARPETA_PANEL') || 'dist-admin',
    limites: {
      placas: l.entero('PIA_LIMITE_PLACAS', 120, 1, 1_000_000),
      visitas: l.entero('PIA_LIMITE_VISITAS', 240, 1, 1_000_000),
      general: l.entero('PIA_LIMITE_GENERAL', 600, 1, 1_000_000),
      ingresos: l.entero('PIA_LIMITE_INGRESOS', 10, 1, 1_000_000)
    }
  };
  if (problemas.length) throw new ErrorConfig(problemas);
  return config;
}
