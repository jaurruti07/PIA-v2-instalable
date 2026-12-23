// «Mi trabajo» (inicio del panel): tarjetas por módulo y lista de pendientes, calculadas SOLO con lo
// que ya se leyó (paquetes públicos, una consulta de instituciones sin cambios, usuarios y bitácora
// para administración). Lógica pura, sin React ni red: la pantalla (Tablero.tsx) lee y guarda en
// caché; aquí solo se arma lo que se muestra.
import {
  PAGINAS_PORTAL, auditarCanales, directorioSinEnlace, esAdmin, puedeGestionar, resumenCicloRiesgo, visibilidadDePaquete,
  NOMBRES_PAQUETE, type ClaveModulo, type ClavePaquete, type PublicacionPendiente, type EntradaBitacora, type InstitucionCatalogo, type PaquetePublicado, type PerfilOperador,
  type RegistroCanal, type RegistroDirectorio, type UsuarioAdmin
} from '@pia/datos/admin';
import { IDIOMAS_TEXTOS, type ClaveI18n, type PageKey } from '@pia/datos';
import { plural } from './formato';

export type ClaveTarjeta = 'vehiculos' | 'directorio' | 'canales' | 'tableros' | 'riesgo' | 'metricas';

interface DefinicionTarjeta {
  clave: ClaveTarjeta;
  modulo: ClaveModulo;
  titulo: string;
  ruta: string;
  /** Texto del botón «Nuevo…» (abre el formulario con `?nuevo=1`). */
  nuevo: string;
  /** Página pública sin idioma ('' = portada). */
  publica: string;
  paquete: ClavePaquete;
  pagina?: PageKey;
}

const TARJETAS: readonly DefinicionTarjeta[] = [
  { clave: 'vehiculos', modulo: 'vehiculos', titulo: 'Vehículos', ruta: '/vehiculos/', nuevo: 'Nuevo vehículo', publica: 'vehiculos/', paquete: 'vehiculos_instituciones', pagina: 'vehiculos' },
  { clave: 'directorio', modulo: 'directorio', titulo: 'Directorio de Acceso', ruta: '/directorio/', nuevo: 'Nuevo registro', publica: 'directorio/', paquete: 'directorio', pagina: 'directorio' },
  { clave: 'canales', modulo: 'canales', titulo: 'Canales por la Integridad', ruta: '/canales/', nuevo: 'Nuevo registro', publica: 'canales-por-la-integridad/', paquete: 'canales', pagina: 'canales' },
  { clave: 'tableros', modulo: 'tableros', titulo: 'Tu Gobierno en Números', ruta: '/tableros/', nuevo: 'Nuevo tablero', publica: 'gobierno_en_numeros/', paquete: 'tableros', pagina: 'tableros' },
  { clave: 'riesgo', modulo: 'riesgo', titulo: 'Riesgo en la Mira', ruta: '/riesgo/', nuevo: 'Nueva institución', publica: 'riesgo/', paquete: 'riesgo', pagina: 'riesgo' },
  { clave: 'metricas', modulo: 'portal', titulo: 'Métricas de portada', ruta: '/metricas/', nuevo: 'Nueva métrica', publica: '', paquete: 'portal' }
];

/** Idiomas de traducción (sin español): sus paquetes traen el resumen de borradores. */
const CLAVES_TRADUCCION = IDIOMAS_TEXTOS.filter((i) => i !== 'es').map((i) => `i18n_${i}` as ClaveI18n);

/** Meses sin cambios para señalar una institución vehicular. */
export const MESES_SIN_CAMBIOS = 6;

interface Tarjeta {
  clave: ClaveTarjeta;
  titulo: string;
  ruta: string;
  nuevo: string;
  publica: string;
  /** Cantidad publicada (null = sin datos publicados o no se pudo leer; ver `error`). */
  total: number | null;
  /** No se pudo leer el paquete del módulo (null no significa «vacío»). */
  error: boolean;
  unidad: string;
  /** Última publicación del módulo (ISO; '' desconocida). */
  actualizado: string;
  /** Página pública oculta (null si el módulo no tiene página propia). */
  oculta: boolean | null;
}

type TonoPendiente = 'ambar' | 'rojo' | 'azul';

export interface Pendiente {
  id: string;
  tono: TonoPendiente;
  texto: string;
  /** Detalle corto (p. ej. los primeros nombres). */
  detalle?: string | undefined;
  enlace?: { ruta: string; texto: string } | undefined;
  /** Acción en la pantalla en lugar de un enlace. */
  accion?: 'reintentar-publicacion' | undefined;
}

interface EstadoPortal {
  paginasOcultas: string[];
  /** Fecha (ISO) del último «Exportar todo» visto en la actividad reciente; '' si no aparece. */
  ultimoRespaldo: string;
}

/** Lo que se lee para armar el inicio (se guarda tal cual en la caché de la sesión). */
export interface LecturaMiTrabajo {
  paquetes: Partial<Record<ClavePaquete, PaquetePublicado | null>>;
  /** Paquetes que no se pudieron leer (distinto de «sin datos publicados»). */
  paquetesConError: ClavePaquete[];
  /** Instituciones vehiculares sin cambios desde hace MESES_SIN_CAMBIOS (null = no se consultó o falló). */
  sinCambios: { docId: string; nombre: string; actualizado: string }[] | null;
  /** Solo administración. */
  usuarios: Pick<UsuarioAdmin, 'nombre' | 'email' | 'estado'>[] | null;
  /** Solo con el módulo de bitácora. */
  actividad: EntradaBitacora[];
  /** Motivo si la bitácora no se pudo leer ('' = se leyó; vacía = sin actividad). */
  actividadError: string;
}

export interface MiTrabajo {
  tarjetas: Tarjeta[];
  pendientes: Pendiente[];
  portal: EstadoPortal | null;
  /** Algún dato no se pudo leer: «Nada pendiente» no sería cierto. */
  incompleto: boolean;
}

/** Paquetes que necesita el inicio de esta cuenta (solo los de sus módulos). */
export function paquetesNecesarios(perfil: PerfilOperador | null): ClavePaquete[] {
  const claves = new Set<ClavePaquete>(['pages_visibility']);
  for (const t of TARJETAS) if (puedeGestionar(perfil, t.modulo)) claves.add(t.paquete);
  if (esAdmin(perfil) || puedeGestionar(perfil, 'multilingual-guide')) for (const c of CLAVES_TRADUCCION) claves.add(c);
  return [...claves];
}

function catalogoVehicular(p: PaquetePublicado | null | undefined): InstitucionCatalogo[] | null {
  const c = (p?.payload as { catalogInstituciones?: unknown } | null | undefined)?.catalogInstituciones;
  return Array.isArray(c) ? (c as InstitucionCatalogo[]) : null;
}

function listaDe(p: PaquetePublicado | null | undefined): unknown[] | null {
  return Array.isArray(p?.payload) ? (p.payload as unknown[]) : null;
}

function primeros(nombres: readonly string[], n = 3): string {
  const v = nombres.slice(0, n).join(', ');
  return nombres.length > n ? `${v} y ${nombres.length - n} más` : v;
}


/** Días completos entre `iso` y `ahora` (null si no hay fecha). */
function diasDesde(iso: string, ahora: Date): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.max(0, Math.floor((ahora.getTime() - t) / 86_400_000)) : null;
}

/** «hoy», «ayer», «hace 5 días»… para las tarjetas. */
export function haceDias(iso: string, ahora: Date): string {
  const d = diasDesde(iso, ahora);
  if (d === null) return 'sin fecha de publicación';
  if (d === 0) return 'sitio público actualizado hoy';
  if (d === 1) return 'sitio público actualizado ayer';
  return `sitio público actualizado hace ${d} días`;
}

/** Arma tarjetas, pendientes y estado del portal con lo leído. */
export function armarMiTrabajo(perfil: PerfilOperador | null, l: LecturaMiTrabajo, publicacionPendiente: readonly PublicacionPendiente[]): MiTrabajo {
  const vis = l.paquetes.pages_visibility ? visibilidadDePaquete(l.paquetes.pages_visibility.payload) : null;

  const tarjetas: Tarjeta[] = TARJETAS.filter((t) => puedeGestionar(perfil, t.modulo)).map((t) => {
    const p = l.paquetes[t.paquete] ?? null;
    let total: number | null = p?.itemCount ?? null;
    let unidad = 'registros';
    if (t.clave === 'vehiculos') {
      // Vehículos con institución vinculada según el paquete público (el conteo exacto de toda la
      // colección está en la pantalla Vehículos; contarla aquí en cada visita no aporta).
      const cat = catalogoVehicular(p);
      total = cat ? cat.reduce((n, i) => n + (i.totalVehiculos ?? 0), 0) : null;
      unidad = 'vehículos publicados';
    } else if (t.clave === 'riesgo') {
      const r = resumenCicloRiesgo(p?.payload ?? null, p?.itemCount ?? null);
      total = r.total;
      unidad = r.ciclo ? `instituciones (ciclo ${r.ciclo})` : 'instituciones';
    } else if (t.clave === 'directorio') unidad = 'instituciones';
    else if (t.clave === 'tableros') unidad = 'tableros';
    else if (t.clave === 'metricas') unidad = 'métricas';
    return {
      clave: t.clave, titulo: t.titulo, ruta: t.ruta, nuevo: t.nuevo, publica: t.publica, total, unidad,
      error: l.paquetesConError.includes(t.paquete),
      actualizado: p?.actualizado ?? '', oculta: t.pagina && vis ? !vis[t.pagina] : null
    };
  });

  const pendientes: Pendiente[] = [];

  // Publicación pendiente (los datos se guardaron pero el sitio público aún no los muestra).
  if (publicacionPendiente.length) {
    pendientes.push({
      id: 'publicacion', tono: 'rojo', accion: 'reintentar-publicacion',
      texto: `${plural(publicacionPendiente.length, 'parte del sitio público quedó', 'partes del sitio público quedaron')} sin actualizar después de guardar.`,
      detalle: `Los datos están guardados; el público todavía ve la versión anterior de: ${publicacionPendiente
        .map((p) => [NOMBRES_PAQUETE[p.clave], [p.desde ? `desde ${new Date(p.desde).toLocaleString('es-GT', { dateStyle: 'short', timeStyle: 'short' })}` : '', p.por].filter(Boolean).join(', ')]
          .filter(Boolean).join(' (') + (p.desde || p.por ? ')' : ''))
        .join('; ')}.`
    });
  }

  // Páginas de sus módulos ocultas al público.
  if (vis) {
    for (const pg of PAGINAS_PORTAL) {
      if (vis[pg.clave] || !puedeGestionar(perfil, pg.modulo)) continue;
      pendientes.push({
        id: `oculta-${pg.clave}`, tono: 'azul', texto: `La página «${pg.titulo}» está oculta: la ciudadanía no la ve.`,
        enlace: puedeGestionar(perfil, ['page-visibility', 'portal']) || esAdmin(perfil)
          ? { ruta: '/paginas/', texto: 'Visibilidad de páginas' } : undefined
      });
    }
  }

  // Canales: observaciones de la auditoría de calidad de datos (la misma regla de la pantalla).
  if (puedeGestionar(perfil, 'canales')) {
    const canales = listaDe(l.paquetes.canales);
    const obs = canales ? auditarCanales(canales as RegistroCanal[]) : [];
    if (obs.length) {
      pendientes.push({
        id: 'canales-calidad', tono: 'ambar',
        texto: `Canales: ${plural(obs.length, 'registro con observaciones', 'registros con observaciones')} de calidad de datos.`,
        detalle: primeros(obs.map((o) => o.nombre)), enlace: { ruta: '/canales/', texto: 'Revisar en Canales' }
      });
    }
  }

  // Directorio: casillas «sí» sin enlace ni sitio web (el sitio público las mostraría activas sin nada que abrir).
  if (puedeGestionar(perfil, 'directorio')) {
    const directorio = listaDe(l.paquetes.directorio);
    const sinEnlace = directorio ? directorioSinEnlace(directorio as RegistroDirectorio[]) : [];
    if (sinEnlace.length) {
      pendientes.push({
        id: 'directorio-sin-enlace', tono: 'ambar',
        texto: `Directorio: ${plural(sinEnlace.length, 'institución marcada', 'instituciones marcadas')} con solicitud en línea o información de oficio sin ningún enlace ni sitio web.`,
        detalle: primeros(sinEnlace), enlace: { ruta: '/directorio/', texto: 'Revisar en Directorio' }
      });
    }
  }

  // Vehículos: instituciones sin vehículos y fichas sin cambios en más de 6 meses.
  if (puedeGestionar(perfil, 'vehiculos')) {
    const cat = catalogoVehicular(l.paquetes.vehiculos_instituciones);
    const sinVehiculos = cat?.filter((i) => !i.totalVehiculos) ?? [];
    if (sinVehiculos.length) {
      pendientes.push({
        id: 'vehiculos-cero', tono: 'ambar',
        texto: `Vehículos: ${plural(sinVehiculos.length, 'institución no tiene', 'instituciones no tienen')} vehículos registrados.`,
        detalle: primeros(sinVehiculos.map((i) => i.siglas || i.nombre)), enlace: { ruta: '/vehiculos/instituciones/', texto: 'Ver instituciones' }
      });
    }
    if (l.sinCambios?.length) {
      pendientes.push({
        id: 'vehiculos-antiguas', tono: 'ambar',
        texto: `Vehículos: ${plural(l.sinCambios.length, 'institución no se actualiza', 'instituciones no se actualizan')} desde hace más de ${MESES_SIN_CAMBIOS} meses.`,
        detalle: primeros(l.sinCambios.map((i) => i.nombre)), enlace: { ruta: '/vehiculos/instituciones/', texto: 'Ver instituciones' }
      });
    }
  }

  // Traducciones en borrador automático (sin revisar por un hablante), por idioma.
  for (const c of CLAVES_TRADUCCION) {
    const r = (l.paquetes[c]?.payload as { resumen?: { borradores?: unknown } } | null | undefined)?.resumen;
    const n = typeof r?.borradores === 'number' ? r.borradores : 0;
    if (!n) continue;
    pendientes.push({
      id: `borradores-${c}`, tono: 'azul',
      texto: `${NOMBRE_IDIOMA[c]}: ${plural(n, 'texto en borrador automático', 'textos en borrador automático')}, sin revisar.`,
      enlace: { ruta: '/textos/', texto: 'Textos e idiomas' }
    });
  }

  // Administración: cuentas desactivadas.
  if (esAdmin(perfil) && l.usuarios) {
    const inactivos = l.usuarios.filter((u) => u.estado !== 'active');
    if (inactivos.length) {
      pendientes.push({
        id: 'usuarios-inactivos', tono: 'azul',
        texto: `${plural(inactivos.length, 'cuenta desactivada', 'cuentas desactivadas')} en el panel.`,
        detalle: primeros(inactivos.map((u) => u.nombre || u.email)), enlace: { ruta: '/usuarios/', texto: 'Usuarios' }
      });
    }
  }

  const portal: EstadoPortal | null = esAdmin(perfil) ? {
    paginasOcultas: vis ? PAGINAS_PORTAL.filter((p) => !vis[p.clave]).map((p) => p.titulo) : [],
    ultimoRespaldo: l.actividad.find((a) => a.action === 'EXPORTACIÓN' && /exportar todo/i.test(`${a.details} ${a.target}`))?.timestamp ?? ''
  } : null;

  // Sin datos de un paquete, de la búsqueda de instituciones sin cambios o de los usuarios, «nada
  // pendiente» no se puede afirmar.
  return { tarjetas, pendientes, portal, incompleto: faltanDatosPendientes(perfil, l) };
}

/** Falta algún dato con el que se calculan los pendientes de esta cuenta. */
function faltanDatosPendientes(perfil: PerfilOperador | null, l: LecturaMiTrabajo): boolean {
  return l.paquetesConError.length > 0
    || (puedeGestionar(perfil, 'vehiculos') && l.sinCambios === null)
    || (esAdmin(perfil) && l.usuarios === null);
}

/** Se pudo leer todo lo que el inicio pide para esta cuenta: solo así se guarda en la caché de la sesión. */
export function lecturaCompleta(perfil: PerfilOperador | null, l: LecturaMiTrabajo): boolean {
  return !l.actividadError && !faltanDatosPendientes(perfil, l);
}

const NOMBRE_IDIOMA: Readonly<Record<ClaveI18n, string>> = {
  i18n_en: 'Inglés', i18n_quc: 'K’iche’', i18n_kek: 'Q’eqchi’', i18n_cak: 'Kaqchikel', i18n_mam: 'Mam', i18n_tzj: 'Tz’utujil', i18n_poh: 'Poqomchi’',
  i18n_es_portal: 'Español (portada)', i18n_es_vehiculos: 'Español (vehículos)', i18n_es_directorio: 'Español (directorio)',
  i18n_es_tableros: 'Español (tableros)', i18n_es_canales: 'Español (canales)', i18n_es_riesgo: 'Español (riesgo)'
};
