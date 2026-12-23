// Catálogo: qué tabla y qué columnas corresponden a cada colección y campo del modelo.
//
// Es la única fuente de nombres de tabla y de columna para armar SQL (documentos.ts): lo que no esté aquí se
// rechaza. test/bd/esquema.test.ts lo compara con la base recién migrada (nombres, tipos y opcionales).
import { COLECCIONES, COLECCION_CONTADORES, COLECCION_PAQUETES, COLECCION_PUBLICACION_PENDIENTE, COLECCION_TEXTOS_I18N } from '@pia/datos/admin';

export type TipoCampo = 'texto' | 'entero' | 'decimal' | 'booleano' | 'json' | 'momento';

export interface Campo {
  readonly columna: string;
  readonly tipo: TipoCampo;
  /** El documento puede no tenerlo (columna NULL). */
  readonly opcional: boolean;
}

export interface Tabla {
  readonly tabla: string;
  readonly campos: Readonly<Record<string, Campo>>;
  /** Solo se agregan documentos (la bitácora): el usuario del panel no tiene permiso de UPDATE. */
  readonly soloAgregar: boolean;
}

/** Campos cuyo nombre no es el de la columna; el resto coincide. */
const COLUMNAS: Readonly<Record<string, string>> = {
  docId: 'doc_id', updatedAt: 'updated_at', itemCount: 'item_count', schemaVersion: 'schema_version'
};

/** `'entero'`, o `'entero?'` si el campo es opcional. */
type Declaracion = Readonly<Record<string, TipoCampo | `${TipoCampo}?`>>;

function tabla(nombre: string, declaracion: Declaracion, { soloAgregar = false } = {}): Tabla {
  const campos: Record<string, Campo> = {};
  for (const [campo, d] of Object.entries({ docId: 'texto', ...declaracion, updatedAt: 'momento' })) {
    const opcional = d.endsWith('?');
    campos[campo] = { columna: COLUMNAS[campo] ?? campo, tipo: (opcional ? d.slice(0, -1) : d) as TipoCampo, opcional };
  }
  return { tabla: nombre, campos, soloAgregar };
}

const C = COLECCIONES;

export const CATALOGO: ReadonlyMap<string, Tabla> = new Map<string, Tabla>([
  [COLECCION_PAQUETES, tabla('pia_paquetes_publicados', { payload: 'texto', itemCount: 'entero', schemaVersion: 'entero' })],
  ...Object.entries<Declaracion>({
    [COLECCION_PUBLICACION_PENDIENTE]: { marcado_por: 'texto' },
    [C.canales]: {
      id: 'entero', institucion: 'texto', tipo: 'texto', canales: 'entero', correo: 'texto', telefono: 'texto',
      formulario: 'texto', tipocom: 'texto', otro: 'texto', direccion: 'texto', ubicacion: 'texto', horario: 'texto',
      protocolo_actuacion: 'booleano'
    },
    [C.canalesConfig]: {
      id: 'entero', show_protocolos: 'booleano', show_dashboard_cnc: 'booleano', updated_at_iso: 'texto', updated_by: 'texto'
    },
    [C.directorio]: {
      id: 'entero', nombre_institucion: 'texto', siglas: 'texto', sector: 'texto', correo: 'texto', telefono: 'texto',
      direccion: 'texto', horario_atencion: 'texto', solicitud_en_linea: 'booleano', informacion_publica_oficio: 'booleano',
      sitio_web: 'texto', latitud: 'decimal', longitud: 'decimal', ultima_actualizacion: 'texto'
    },
    [C.directorioEnlaces]: {
      fk_directorio_doc_id: 'texto', directorio_id: 'entero', tipo_enlace: 'texto', url: 'texto', orden: 'entero'
    },
    [C.tableros]: {
      id: 'entero', nombre_institucion: 'texto', siglas: 'texto', tipo_dependencia: 'texto', dependencia: 'texto',
      link_tablero: 'texto', descripcion: 'texto', fecha_actualizacion: 'texto', estado: 'texto'
    },
    [C.riesgoCiclos]: { anio: 'texto', estado_recoleccion: 'texto', fecha_actualizacion: 'texto', ribbon_stats: 'json' },
    [C.riesgoInstituciones]: {
      fk_ciclo_doc_id: 'texto', id: 'entero', anio: 'texto', siglas: 'texto', nombre: 'texto', sector: 'texto', estado: 'texto',
      nivel: 'texto', check_identificacion: 'booleano', check_analisis: 'booleano', check_presentacion: 'booleano',
      buenas_practicas: 'booleano', verificacion_cgc: 'texto', fecha_actualizacion: 'texto'
    },
    [C.riesgoFrecuentes]: {
      orden: 'entero', icono: 'texto', texto: 'texto', descripcion_breve: 'texto', detalle_completo: 'texto', fuente: 'texto',
      categoria: 'texto'
    },
    [C.vehiculosInstituciones]: { id: 'texto', nombre: 'texto', siglas: 'texto', sector: 'texto' },
    [C.vehiculosCriterios]: {
      fk_institucion_doc_id: 'texto', institucion_id: 'texto', clave_criterio: 'texto', label: 'texto', cumple: 'booleano',
      estado: 'texto', doc_url: 'texto', doc_nombre: 'texto'
    },
    [C.vehiculosDocumentos]: {
      fk_institucion_doc_id: 'texto', institucion_id: 'texto', tipo: 'texto', titulo: 'texto', url: 'texto', orden: 'entero'
    },
    // Solo los campos públicos: nunca chasis, motor ni nombres de personas.
    [C.vehiculos]: {
      fk_institucion_doc_id: 'texto', plate: 'texto', plate_type: 'texto', department: 'texto', tipo_inst: 'texto',
      brand: 'texto', model: 'texto', color: 'texto', year: 'entero', authorized_use: 'texto', vehicle_type: 'texto?',
      unidad_ejecutora: 'texto?', last_update: 'texto'
    },
    [C.portalMetricas]: {
      id: 'entero', oficinas_probidad: 'entero', canales_denuncia: 'entero', denuncias_penales: 'entero',
      plataformas_activas: 'entero', metricas: 'json'
    },
    [C.pagesVisibility]: { page_key: 'texto', visible: 'booleano', updated_at_iso: 'texto', updated_by: 'texto' },
    [C.uiKpis]: {
      module_key: 'texto', kpi_id: 'entero', clave: 'texto', modo_valor: 'texto', auto_key: 'texto', valor: 'texto',
      sufijo: 'texto', titulo: 'texto', descripcion: 'texto', icono: 'texto', requires_config_flag: 'texto',
      activo: 'booleano', orden: 'entero'
    },
    [C.uiBackgrounds]: { module_key: 'texto', bg_id: 'entero', url: 'texto', titulo: 'texto', activo: 'booleano', orden: 'entero' },
    [C.uiSectionImages]: { module_key: 'texto', section_key: 'texto', image_url: 'texto', updated_by: 'texto' },
    [C.siteTexts]: { module_key: 'texto', text_key: 'texto', text_value: 'texto', updated_by: 'texto', updated_at_iso: 'texto' },
    [C.multilingualGuide]: { section_key: 'texto', lang_key: 'texto', payload: 'json', updated_by: 'texto', updated_at_iso: 'texto' },
    [COLECCION_TEXTOS_I18N]: {
      idioma: 'texto', espacio: 'texto', clave: 'texto', valor: 'texto', estado: 'texto', hash_es: 'texto',
      updated_by: 'texto', updated_at_iso: 'texto'
    },
    [C.usersRoles]: {
      email: 'texto', display_name: 'texto', role: 'texto', modules: 'json', status: 'texto', operator_index: 'entero',
      updated_at_iso: 'texto'
    },
    [COLECCION_CONTADORES]: { siguiente_operador: 'entero?', marcas: 'json?' }
  }).map(([coleccion, declaracion]) => [coleccion, tabla(coleccion, declaracion)] as const),
  [C.auditLogs, tabla(C.auditLogs, {
    log_id: 'texto', user_oid: 'texto', user_email: 'texto', user_role: 'texto', action: 'texto', module: 'texto',
    target: 'texto', record_id: 'texto', details: 'texto', timestamp_iso: 'texto', cambios: 'json', rutas: 'json',
    valores: 'json'
  }, { soloAgregar: true })]
]);
