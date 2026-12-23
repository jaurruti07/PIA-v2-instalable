-- Esquema inicial del PIA autoalojado (PostgreSQL 17).
--
-- Una tabla por colección del modelo (docs/arquitectura-autoalojada.md §3), con los mismos nombres de
-- campo. src/bd/catalogo.ts declara la correspondencia campo -> columna y test/bd/esquema.test.ts comprueba
-- que las dos digan lo mismo.
--
-- Las restricciones son las de forma de las reglas de la versión Firebase (`firestore.rules` y
-- `database.rules.json` de la rama `firebase`): largos, valores permitidos, rangos, llaves y caracteres
-- invisibles. Son la segunda barrera, después de la validación de @pia/datos, y ninguna es más estricta que
-- aquellas reglas. Quién puede escribir qué lo decide el servidor.
--
-- Una columna que admite NULL es un campo OPCIONAL: NULL significa «el documento no tiene ese campo».
-- Las llaves foráneas se comprueban al confirmar la transacción: el orden de las escrituras no importa.
--
-- Una migración aplicada no se edita: se agrega otra.

-- ---------------------------------------------------------------------------
-- Comprobaciones reutilizables
-- ---------------------------------------------------------------------------

-- Sin caracteres de control (salvo tabulador y saltos de línea) ni de formato invisibles: ancho cero,
-- controles de dirección, marca BOM… PostgreSQL no tiene \p{Cf}: la lista es la categoría Cf de Unicode 16
-- (test/bd/esquema.test.ts la compara con la de JavaScript, carácter por carácter).
CREATE FUNCTION pia_sin_invisibles(v text) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN v !~ '[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F\u00AD\u0600-\u0605\u061C\u06DD\u070F\u0890\u0891\u08E2\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB\U000110BD\U000110CD\U00013430-\U0001343F\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0001\U000E0020-\U000E007F]';

-- Texto de `minimo` a `maximo` caracteres, sin invisibles. Se guarda tal cual: con sus espacios.
CREATE FUNCTION pia_texto(v text, minimo integer, maximo integer) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN char_length(v) BETWEEN minimo AND maximo AND pia_sin_invisibles(v);

-- Correos y direcciones web: solo ASCII visible (una «о» cirílica en un enlace lleva a otro sitio).
CREATE FUNCTION pia_ascii(v text, minimo integer, maximo integer) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN char_length(v) BETWEEN minimo AND maximo AND v ~ '^[ -~]*$';

-- Teléfonos: ASCII visible, las letras con tilde de «extensión» y la raya «–».
CREATE FUNCTION pia_telefono(v text, maximo integer) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN char_length(v) <= maximo AND v ~ '^[ -~áéíóúÁÉÍÓÚñÑ–]*$';

-- Identificador de documento.
CREATE FUNCTION pia_id(v text) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN v ~ '^[a-zA-Z0-9_-]{1,128}$';

CREATE FUNCTION pia_sector(v text) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN v IN ('Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias');

CREATE FUNCTION pia_fecha_iso(v text) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN v ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,3})?Z$';

CREATE FUNCTION pia_lista(v jsonb, maximo integer) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN CASE WHEN jsonb_typeof(v) = 'array' THEN jsonb_array_length(v) <= maximo ELSE false END;

CREATE FUNCTION pia_mapa(v jsonb, maximo integer) RETURNS boolean
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  RETURN CASE WHEN jsonb_typeof(v) = 'object' THEN (SELECT count(*) FROM jsonb_object_keys(v)) <= maximo ELSE false END;

-- ---------------------------------------------------------------------------
-- Paquetes públicos (published_data): el JSON que lee cada página, ya armado
-- ---------------------------------------------------------------------------

CREATE TABLE pia_paquetes_publicados (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (doc_id IN (
    'canales', 'directorio', 'tableros', 'riesgo', 'portal', 'vehiculos_instituciones',
    'ui_config', 'canales_settings', 'pages_visibility',
    'texts_portal', 'texts_directorio', 'texts_tableros', 'texts_canales', 'texts_riesgo', 'multilingual',
    'i18n_en', 'i18n_quc', 'i18n_kek', 'i18n_cak', 'i18n_mam', 'i18n_tzj', 'i18n_poh',
    'i18n_es_portal', 'i18n_es_vehiculos', 'i18n_es_directorio', 'i18n_es_tableros', 'i18n_es_canales', 'i18n_es_riesgo')),
  payload text NOT NULL CHECK (char_length(payload) BETWEEN 2 AND 900000),
  item_count integer NOT NULL CHECK (item_count BETWEEN 0 AND 100000),
  schema_version integer NOT NULL CHECK (schema_version = 2),
  updated_at timestamptz(3) NOT NULL
);

-- Paquetes que no se pudieron regenerar después de guardar un cambio.
CREATE TABLE pia_publicacion_pendiente (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  marcado_por text NOT NULL CHECK (char_length(marcado_por) <= 320),
  updated_at timestamptz(3) NOT NULL
);

-- ---------------------------------------------------------------------------
-- Contenido de las páginas
-- ---------------------------------------------------------------------------

CREATE TABLE pia_canales_integridad (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  id integer NOT NULL CHECK (id BETWEEN 0 AND 1000000),
  institucion text NOT NULL CHECK (pia_texto(institucion, 1, 300)),
  tipo text NOT NULL CHECK (pia_sector(tipo)),
  canales integer NOT NULL CHECK (canales BETWEEN 0 AND 500),
  correo text NOT NULL CHECK (pia_ascii(correo, 0, 300)),
  telefono text NOT NULL CHECK (pia_telefono(telefono, 200)),
  formulario text NOT NULL CHECK (pia_ascii(formulario, 0, 700)),
  tipocom text NOT NULL CHECK (pia_texto(tipocom, 0, 250)),
  otro text NOT NULL CHECK (pia_texto(otro, 0, 200)),
  direccion text NOT NULL CHECK (pia_texto(direccion, 0, 250)),
  ubicacion text NOT NULL CHECK (pia_texto(ubicacion, 0, 250)),
  horario text NOT NULL CHECK (pia_texto(horario, 0, 120)),
  protocolo_actuacion boolean NOT NULL,
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_canales_config (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  id integer NOT NULL CHECK (id = 1),
  show_protocolos boolean NOT NULL,
  show_dashboard_cnc boolean NOT NULL,
  updated_at_iso text NOT NULL CHECK (pia_texto(updated_at_iso, 0, 50)),
  updated_by text NOT NULL CHECK (pia_texto(updated_by, 0, 150)),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_directorio_acceso (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  id integer NOT NULL CHECK (id BETWEEN 0 AND 1000000),
  nombre_institucion text NOT NULL CHECK (pia_texto(nombre_institucion, 1, 300)),
  siglas text NOT NULL CHECK (pia_texto(siglas, 0, 100)),
  sector text NOT NULL CHECK (pia_sector(sector)),
  correo text NOT NULL CHECK (pia_ascii(correo, 0, 300)),
  telefono text NOT NULL CHECK (pia_telefono(telefono, 200)),
  direccion text NOT NULL CHECK (pia_texto(direccion, 0, 250)),
  horario_atencion text NOT NULL CHECK (pia_texto(horario_atencion, 0, 120)),
  solicitud_en_linea boolean NOT NULL,
  informacion_publica_oficio boolean NOT NULL,
  sitio_web text NOT NULL CHECK (pia_ascii(sitio_web, 0, 600)),
  latitud double precision NOT NULL CHECK (latitud BETWEEN -90 AND 90),
  longitud double precision NOT NULL CHECK (longitud BETWEEN -180 AND 180),
  ultima_actualizacion text NOT NULL CHECK (pia_texto(ultima_actualizacion, 0, 50)),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_directorio_enlaces (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  fk_directorio_doc_id text COLLATE "C" NOT NULL
    REFERENCES pia_directorio_acceso DEFERRABLE INITIALLY DEFERRED,
  directorio_id integer NOT NULL CHECK (directorio_id BETWEEN 0 AND 1000000),
  tipo_enlace text NOT NULL CHECK (tipo_enlace IN ('solicitud', 'oficio')),
  url text NOT NULL CHECK (pia_ascii(url, 1, 800)),
  orden integer NOT NULL CHECK (orden BETWEEN 0 AND 500),
  updated_at timestamptz(3) NOT NULL
);
CREATE INDEX ON pia_directorio_enlaces (fk_directorio_doc_id, doc_id);

CREATE TABLE pia_tableros_gobierno (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  id integer NOT NULL CHECK (id BETWEEN 0 AND 1000000),
  nombre_institucion text NOT NULL CHECK (pia_texto(nombre_institucion, 1, 300)),
  siglas text NOT NULL CHECK (pia_texto(siglas, 0, 80)),
  tipo_dependencia text NOT NULL CHECK (pia_sector(tipo_dependencia)),
  dependencia text NOT NULL CHECK (pia_texto(dependencia, 0, 300)),
  link_tablero text NOT NULL CHECK (pia_ascii(link_tablero, 0, 600)),
  descripcion text NOT NULL CHECK (pia_texto(descripcion, 0, 2000)),
  fecha_actualizacion text NOT NULL CHECK (pia_texto(fecha_actualizacion, 0, 50)),
  estado text NOT NULL CHECK (pia_texto(estado, 0, 60)),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_riesgo_ciclos (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  anio text NOT NULL CHECK (pia_texto(anio, 1, 12)),
  estado_recoleccion text NOT NULL CHECK (pia_texto(estado_recoleccion, 1, 80)),
  fecha_actualizacion text NOT NULL CHECK (pia_texto(fecha_actualizacion, 0, 50)),
  ribbon_stats jsonb NOT NULL CHECK (pia_lista(ribbon_stats, 20)),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_riesgo_instituciones (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  fk_ciclo_doc_id text COLLATE "C" NOT NULL
    REFERENCES pia_riesgo_ciclos DEFERRABLE INITIALLY DEFERRED,
  id integer NOT NULL CHECK (id BETWEEN 0 AND 1000000),
  anio text NOT NULL CHECK (pia_texto(anio, 1, 12)),
  siglas text NOT NULL CHECK (pia_texto(siglas, 0, 100)),
  nombre text NOT NULL CHECK (pia_texto(nombre, 1, 300) AND char_length(btrim(nombre, E' \t\n\r\f')) >= 3),
  sector text NOT NULL CHECK (pia_texto(sector, 0, 160)),
  estado text NOT NULL CHECK (pia_texto(estado, 0, 80)),
  nivel text NOT NULL CHECK (pia_texto(nivel, 0, 100)),
  check_identificacion boolean NOT NULL,
  check_analisis boolean NOT NULL,
  check_presentacion boolean NOT NULL,
  buenas_practicas boolean NOT NULL,
  verificacion_cgc text NOT NULL CHECK (pia_texto(verificacion_cgc, 0, 300)),
  fecha_actualizacion text NOT NULL CHECK (pia_texto(fecha_actualizacion, 0, 50)),
  updated_at timestamptz(3) NOT NULL
);
CREATE INDEX ON pia_riesgo_instituciones (fk_ciclo_doc_id);
CREATE INDEX ON pia_riesgo_instituciones (anio, doc_id);

CREATE TABLE pia_riesgo_frecuentes (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  orden integer NOT NULL CHECK (orden BETWEEN 0 AND 500),
  icono text NOT NULL CHECK (pia_texto(icono, 0, 100)),
  texto text NOT NULL CHECK (pia_texto(texto, 1, 350)),
  descripcion_breve text NOT NULL CHECK (pia_texto(descripcion_breve, 0, 600)),
  detalle_completo text NOT NULL CHECK (pia_texto(detalle_completo, 0, 3000)),
  fuente text NOT NULL CHECK (pia_texto(fuente, 0, 250)),
  categoria text NOT NULL CHECK (pia_texto(categoria, 0, 160)),
  updated_at timestamptz(3) NOT NULL
);

-- ---------------------------------------------------------------------------
-- Transparencia vehicular. Solo los campos públicos: nunca chasis, motor ni nombres de personas.
-- ---------------------------------------------------------------------------

CREATE TABLE pia_vehiculos_instituciones (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  id text NOT NULL CHECK (pia_texto(id, 1, 191)),
  nombre text NOT NULL CHECK (pia_texto(nombre, 1, 300)),
  siglas text NOT NULL CHECK (pia_texto(siglas, 0, 100)),
  sector text NOT NULL CHECK (pia_texto(sector, 0, 160)),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_vehiculos_institucion_criterios (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  fk_institucion_doc_id text COLLATE "C" NOT NULL
    REFERENCES pia_vehiculos_instituciones DEFERRABLE INITIALLY DEFERRED,
  institucion_id text NOT NULL CHECK (pia_texto(institucion_id, 1, 191)),
  clave_criterio text NOT NULL CHECK (pia_texto(clave_criterio, 1, 120)),
  label text NOT NULL CHECK (pia_texto(label, 1, 350)),
  cumple boolean NOT NULL,
  estado text NOT NULL CHECK (estado IN ('', 'cumple', 'proceso', 'nocumple')),
  doc_url text NOT NULL CHECK (pia_ascii(doc_url, 0, 700)),
  doc_nombre text NOT NULL CHECK (pia_texto(doc_nombre, 0, 350)),
  updated_at timestamptz(3) NOT NULL
);
CREATE INDEX ON pia_vehiculos_institucion_criterios (fk_institucion_doc_id, doc_id);

CREATE TABLE pia_vehiculos_institucion_documentos (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  fk_institucion_doc_id text COLLATE "C" NOT NULL
    REFERENCES pia_vehiculos_instituciones DEFERRABLE INITIALLY DEFERRED,
  institucion_id text NOT NULL CHECK (pia_texto(institucion_id, 1, 191)),
  tipo text NOT NULL CHECK (pia_texto(tipo, 0, 180)),
  titulo text NOT NULL CHECK (pia_texto(titulo, 1, 350)),
  url text NOT NULL CHECK (pia_ascii(url, 0, 700)),
  orden integer NOT NULL CHECK (orden BETWEEN 0 AND 500),
  updated_at timestamptz(3) NOT NULL
);
CREATE INDEX ON pia_vehiculos_institucion_documentos (fk_institucion_doc_id, doc_id);

CREATE TABLE pia_vehiculos (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  -- '' = la institución no está en el catálogo (valor permitido del modelo). La llave foránea va en la
  -- columna calculada, que es NULL en ese caso.
  fk_institucion_doc_id text COLLATE "C" NOT NULL,
  institucion_ref text COLLATE "C" GENERATED ALWAYS AS (NULLIF(fk_institucion_doc_id, '')) STORED
    REFERENCES pia_vehiculos_instituciones DEFERRABLE INITIALLY DEFERRED,
  plate text NOT NULL CHECK (plate ~ '^[A-Z]{1,3}-([0-9]{3}[A-Z]{3}|[0-9]{3,6})$'),
  plate_type text NOT NULL CHECK (pia_texto(plate_type, 0, 40)),
  department text NOT NULL CHECK (pia_texto(department, 1, 300)),
  tipo_inst text NOT NULL CHECK (pia_texto(tipo_inst, 0, 160)),
  brand text NOT NULL CHECK (pia_texto(brand, 0, 120)),
  model text NOT NULL CHECK (pia_texto(model, 0, 120)),
  color text NOT NULL CHECK (pia_texto(color, 0, 80)),
  year integer NOT NULL CHECK (year = 0 OR year BETWEEN 1900 AND 2100),
  authorized_use text NOT NULL CHECK (pia_texto(authorized_use, 0, 300)),
  vehicle_type text CHECK (pia_texto(vehicle_type, 0, 120)),
  unidad_ejecutora text CHECK (pia_texto(unidad_ejecutora, 0, 300)),
  last_update text NOT NULL CHECK (pia_texto(last_update, 0, 60)),
  updated_at timestamptz(3) NOT NULL,
  CONSTRAINT pia_vehiculos_id_de_placa CHECK (doc_id = 'veh_' || plate)
);
CREATE INDEX ON pia_vehiculos (fk_institucion_doc_id, doc_id);
CREATE INDEX ON pia_vehiculos (institucion_ref);

-- ---------------------------------------------------------------------------
-- Portada, visibilidad, apariencia y textos
-- ---------------------------------------------------------------------------

CREATE TABLE pia_portal_metricas (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  id integer NOT NULL CHECK (id = 1),
  oficinas_probidad integer NOT NULL CHECK (oficinas_probidad BETWEEN 0 AND 100000),
  canales_denuncia integer NOT NULL CHECK (canales_denuncia BETWEEN 0 AND 100000),
  denuncias_penales integer NOT NULL CHECK (denuncias_penales BETWEEN 0 AND 100000),
  plataformas_activas integer NOT NULL CHECK (plataformas_activas BETWEEN 0 AND 1000),
  metricas jsonb NOT NULL CHECK (pia_lista(metricas, 30)),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_pages_visibility (
  doc_id text COLLATE "C" PRIMARY KEY,
  page_key text NOT NULL CHECK (page_key IN ('directorio', 'vehiculos', 'tableros', 'riesgo', 'canales')),
  visible boolean NOT NULL,
  updated_at_iso text NOT NULL CHECK (pia_texto(updated_at_iso, 0, 50)),
  updated_by text NOT NULL CHECK (pia_texto(updated_by, 0, 150)),
  updated_at timestamptz(3) NOT NULL,
  CONSTRAINT pia_pages_visibility_id_de_pagina CHECK (doc_id = 'page_' || page_key)
);

CREATE TABLE pia_modules_ui_kpis (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  module_key text NOT NULL CHECK (pia_texto(module_key, 1, 40)),
  kpi_id integer NOT NULL CHECK (kpi_id BETWEEN 0 AND 100000),
  clave text NOT NULL CHECK (pia_texto(clave, 0, 80)),
  modo_valor text NOT NULL CHECK (modo_valor IN ('auto', 'manual')),
  auto_key text NOT NULL CHECK (pia_texto(auto_key, 0, 80)),
  valor text NOT NULL CHECK (pia_texto(valor, 0, 60)),
  sufijo text NOT NULL CHECK (pia_texto(sufijo, 0, 20)),
  titulo text NOT NULL CHECK (pia_texto(titulo, 1, 160)),
  descripcion text NOT NULL CHECK (pia_texto(descripcion, 0, 300)),
  icono text NOT NULL CHECK (pia_texto(icono, 0, 100)),
  requires_config_flag text NOT NULL CHECK (pia_texto(requires_config_flag, 0, 60)),
  activo boolean NOT NULL,
  orden integer NOT NULL CHECK (orden BETWEEN 0 AND 500),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_modules_ui_backgrounds (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  module_key text NOT NULL CHECK (pia_texto(module_key, 1, 40)),
  bg_id integer NOT NULL CHECK (bg_id BETWEEN 0 AND 100000),
  url text NOT NULL CHECK (pia_ascii(url, 1, 600)),
  titulo text NOT NULL CHECK (pia_texto(titulo, 0, 150)),
  activo boolean NOT NULL,
  orden integer NOT NULL CHECK (orden BETWEEN 0 AND 500),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_modules_ui_section_images (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  module_key text NOT NULL CHECK (pia_texto(module_key, 1, 40)),
  section_key text NOT NULL CHECK (pia_texto(section_key, 1, 80)),
  image_url text NOT NULL CHECK (pia_ascii(image_url, 0, 600)),
  updated_by text NOT NULL CHECK (pia_texto(updated_by, 0, 150)),
  updated_at timestamptz(3) NOT NULL
);

-- Textos del modelo anterior: el panel solo los lee (los edita «Textos e idiomas», pia_textos_i18n).
CREATE TABLE pia_site_texts (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  module_key text NOT NULL CHECK (module_key IN ('portal', 'directorio', 'tableros', 'canales', 'riesgo')),
  text_key text NOT NULL CHECK (pia_texto(text_key, 1, 150)),
  text_value text NOT NULL CHECK (pia_texto(text_value, 0, 4000)),
  updated_by text NOT NULL CHECK (pia_texto(updated_by, 0, 150)),
  updated_at_iso text NOT NULL CHECK (pia_texto(updated_at_iso, 0, 50)),
  updated_at timestamptz(3) NOT NULL
);

CREATE TABLE pia_multilingual_guide (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  section_key text NOT NULL CHECK (section_key IN ('portal', 'canales', 'i18n')),
  lang_key text NOT NULL CHECK (pia_texto(lang_key, 1, 32)),
  payload jsonb NOT NULL CHECK (pia_mapa(payload, 80)),
  updated_by text NOT NULL CHECK (pia_texto(updated_by, 0, 150)),
  updated_at_iso text NOT NULL CHECK (pia_texto(updated_at_iso, 0, 50)),
  updated_at timestamptz(3) NOT NULL
);

-- Una edición de texto por idioma, espacio y clave.
CREATE TABLE pia_textos_i18n (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (char_length(doc_id) <= 200),
  idioma text NOT NULL CHECK (idioma IN ('es', 'en', 'quc', 'kek', 'cak', 'mam', 'tzj', 'poh')),
  espacio text NOT NULL CHECK (espacio IN ('comun', 'vehiculos', 'escaner', 'exportar', 'tableros', 'riesgo', 'directorio', 'canales', 'inicio')),
  -- De 1 a 10 segmentos separados por puntos. Que cada segmento sea de letras y números lo exige
  -- @pia/datos: las clases de letras de PostgreSQL dependen de la configuración regional del servidor.
  clave text NOT NULL CHECK (
    char_length(clave) <= 150
    AND clave ~ '^[^. ][^.]{0,59}([.][^. ][^.]{0,59}){0,9}$'
    AND clave !~ '^(.*[.])?[ ]*(__proto__|constructor|prototype)[ ]*([.].*)?$'),
  -- Aquí las reglas solo rechazan los caracteres de control, no los de formato.
  valor text NOT NULL CHECK (
    char_length(valor) BETWEEN 1 AND 4000
    AND valor ~ '[^ \t\n\f\r]'
    AND valor !~ '[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]'
    AND regexp_replace(valor, '</?(b|strong|em|i|span|anio)>', '', 'g') !~ '[<>]'),
  estado text NOT NULL CHECK (estado IN ('revisado', 'borrador', 'no_traducir')),
  hash_es text NOT NULL CHECK (hash_es ~ '^[0-9a-z]{1,16}$'),
  updated_by text NOT NULL CHECK (char_length(updated_by) <= 320),
  updated_at_iso text NOT NULL CHECK (pia_fecha_iso(updated_at_iso)),
  updated_at timestamptz(3) NOT NULL,
  CONSTRAINT pia_textos_i18n_id_de_clave CHECK (doc_id = idioma || '.' || espacio || '.' || clave)
);
CREATE INDEX ON pia_textos_i18n (idioma, doc_id);

-- ---------------------------------------------------------------------------
-- Administración
-- ---------------------------------------------------------------------------

-- Rol de cada cuenta; doc_id = uid.
CREATE TABLE pia_users_roles (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  email text NOT NULL CHECK (pia_texto(email, 1, 160)),
  display_name text NOT NULL CHECK (pia_texto(display_name, 1, 200)),
  role text NOT NULL CHECK (role IN ('admin', 'data_operator')),
  modules jsonb NOT NULL CHECK (pia_lista(modules, 30)),
  status text NOT NULL CHECK (status IN ('active', 'inactive')),
  operator_index integer NOT NULL CHECK (operator_index BETWEEN 1 AND 999999),
  updated_at_iso text NOT NULL CHECK (pia_texto(updated_at_iso, 0, 50)),
  updated_at timestamptz(3) NOT NULL
);

-- `usuarios`: siguiente N.º de operador. `altas_<uid>`: horas (ms) de las altas de esa administración.
CREATE TABLE pia_contadores (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (char_length(doc_id) BETWEEN 1 AND 200),
  siguiente_operador integer CHECK (siguiente_operador >= 1),
  marcas jsonb CHECK (jsonb_typeof(marcas) = 'array'),
  updated_at timestamptz(3) NOT NULL,
  CONSTRAINT pia_contadores_una_forma CHECK (num_nonnulls(siguiente_operador, marcas) = 1)
);

-- Bitácora: el grupo del panel solo puede leerla y agregarle entradas (permisos al final).
CREATE TABLE pia_audit_logs (
  doc_id text COLLATE "C" PRIMARY KEY CHECK (pia_id(doc_id)),
  log_id text NOT NULL CHECK (pia_texto(log_id, 1, 64)),
  -- Sin llave foránea a propósito: la entrada queda aunque se borre la cuenta.
  user_oid text NOT NULL CHECK (char_length(user_oid) BETWEEN 1 AND 128),
  user_email text NOT NULL CHECK (char_length(user_email) BETWEEN 1 AND 320),
  user_role text NOT NULL CHECK (pia_texto(user_role, 1, 60)),
  action text NOT NULL CHECK (pia_texto(action, 1, 150)),
  module text NOT NULL CHECK (pia_texto(module, 1, 80)),
  target text NOT NULL CHECK (pia_texto(target, 0, 250)),
  record_id text NOT NULL CHECK (pia_texto(record_id, 0, 150)),
  details text NOT NULL CHECK (pia_texto(details, 0, 1500)),
  timestamp_iso text NOT NULL CHECK (pia_fecha_iso(timestamp_iso)),
  cambios jsonb NOT NULL CHECK (pia_mapa(cambios, 61)),
  rutas jsonb NOT NULL CHECK (pia_lista(rutas, 500)),
  valores jsonb NOT NULL CHECK (jsonb_typeof(valores) = 'object'),
  updated_at timestamptz(3) NOT NULL
);
CREATE INDEX ON pia_audit_logs (updated_at, doc_id);
CREATE INDEX ON pia_audit_logs (module, updated_at, doc_id);
CREATE INDEX ON pia_audit_logs (action, updated_at, doc_id);
CREATE INDEX ON pia_audit_logs (user_email, updated_at, doc_id);

-- ---------------------------------------------------------------------------
-- Tablas propias del servidor
-- ---------------------------------------------------------------------------

CREATE TABLE pia_cuentas (
  uid text COLLATE "C" PRIMARY KEY
    REFERENCES pia_users_roles ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  correo text NOT NULL UNIQUE CHECK (char_length(correo) BETWEEN 1 AND 160 AND correo = lower(correo)),
  -- NULL hasta que la persona define su contraseña con el enlace de un solo uso.
  hash text CHECK (char_length(hash) BETWEEN 1 AND 500),
  creada timestamptz(3) NOT NULL DEFAULT now(),
  contrasena_cambiada timestamptz(3),
  intentos_fallidos integer NOT NULL DEFAULT 0 CHECK (intentos_fallidos >= 0),
  bloqueada_hasta timestamptz(3)
);

CREATE TABLE pia_sesiones (
  -- SHA-256 del identificador de la cookie; el identificador no se guarda.
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  uid text COLLATE "C" NOT NULL REFERENCES pia_cuentas ON DELETE CASCADE,
  creada timestamptz(3) NOT NULL DEFAULT now(),
  autenticada timestamptz(3) NOT NULL DEFAULT now(),
  ultima_actividad timestamptz(3) NOT NULL DEFAULT now(),
  vence timestamptz(3) NOT NULL,
  ip inet,
  agente text CHECK (char_length(agente) <= 1000)
);
CREATE INDEX ON pia_sesiones (uid);
CREATE INDEX ON pia_sesiones (vence);

CREATE TABLE pia_enlaces_contrasena (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  uid text COLLATE "C" NOT NULL REFERENCES pia_cuentas ON DELETE CASCADE,
  creado timestamptz(3) NOT NULL DEFAULT now(),
  vence timestamptz(3) NOT NULL,
  usado timestamptz(3)
);
CREATE INDEX ON pia_enlaces_contrasena (uid);
CREATE INDEX ON pia_enlaces_contrasena (vence);

-- Auditoría de visitas del sitio público: una columna por campo de packages/datos/src/visitas/esquema.ts.
CREATE TABLE pia_visitas (
  -- Días desde 1970-01-01 en hora de Guatemala.
  dia integer NOT NULL CHECK (dia BETWEEN 10000 AND 99999),
  id text COLLATE "C" NOT NULL CHECK (id ~ '^[A-Za-z0-9_-]{20}$'),
  ts timestamptz(3) NOT NULL,
  -- NULL salvo que la institución active PIA_VISITAS_GUARDAR_IP.
  ip inet,
  tipo text NOT NULL CHECK (tipo IN ('vista', 'salida', 'busqueda', 'denuncia', 'canal', 'enlace_denuncia', 'recorrido', 'instalar', 'descarga', 'idioma')),
  visitante text NOT NULL CHECK (visitante ~ '^[A-Za-z0-9_-]{22}$'),
  sesion text NOT NULL CHECK (sesion ~ '^[A-Za-z0-9_-]{22}$'),
  n integer NOT NULL CHECK (n BETWEEN 1 AND 100000),
  ruta text NOT NULL CHECK (ruta ~ '^/[A-Za-z0-9/_.-]{0,119}$'),
  idioma text NOT NULL CHECK (idioma IN ('es', 'en', 'quc', 'kek', 'cak', 'mam', 'tzj', 'poh')),
  nuevo boolean,
  referente text CHECK (referente ~ '^[a-z0-9.-]{1,100}$'),
  utm_fuente text CHECK (utm_fuente ~ '^[a-z0-9_.+-]{1,80}$'),
  utm_medio text CHECK (utm_medio ~ '^[a-z0-9_.+-]{1,80}$'),
  utm_campana text CHECK (utm_campana ~ '^[a-z0-9_.+-]{1,80}$'),
  dispositivo text CHECK (dispositivo IN ('movil', 'tableta', 'escritorio', 'desconocido')),
  navegador text CHECK (navegador IN ('chrome', 'edge', 'firefox', 'safari', 'samsung', 'opera', 'otro')),
  sistema text CHECK (sistema IN ('android', 'ios', 'windows', 'macos', 'linux', 'chromeos', 'otro')),
  pantalla text CHECK (pantalla ~ '^[0-9]{1,5}x[0-9]{1,5}$'),
  ventana text CHECK (ventana ~ '^[0-9]{1,5}x[0-9]{1,5}$'),
  zona_horaria text CHECK (zona_horaria ~ '^[A-Za-z0-9_/+-]{1,64}$'),
  lengua text CHECK (lengua ~ '^[A-Za-z0-9-]{2,35}$'),
  ms_anterior integer CHECK (ms_anterior BETWEEN 0 AND 86400000),
  placa text CHECK (placa ~ '^[A-Z]{1,3}-[0-9]{3,6}[A-Z]{0,3}$'),
  resultado text CHECK (resultado IN ('encontrada', 'no_encontrada', 'error')),
  origen text CHECK (origen IN ('texto', 'ejemplo', 'voz', 'escaner')),
  detalle text CHECK (detalle ~ '^[a-z0-9_:.-]{1,60}$'),
  ms integer CHECK (ms BETWEEN 0 AND 86400000),
  PRIMARY KEY (dia, id),
  CONSTRAINT pia_visitas_con_placa CHECK (tipo NOT IN ('busqueda', 'denuncia') OR (placa IS NOT NULL AND resultado IS NOT NULL))
);

-- Días de visitas borrados: quién y cuándo.
CREATE TABLE pia_visitas_depuraciones (
  dia integer PRIMARY KEY CHECK (dia BETWEEN 10000 AND 99999),
  por text NOT NULL CHECK (char_length(por) BETWEEN 1 AND 128),
  ts timestamptz(3) NOT NULL
);

-- ---------------------------------------------------------------------------
-- Permisos (los grupos los crea bd/roles.sql)
-- ---------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO pia_lectura_publica, pia_panel;

-- Sitio público: leer los paquetes y los campos públicos de un vehículo, y agregar visitas. Nada más.
GRANT SELECT ON pia_paquetes_publicados TO pia_lectura_publica;
GRANT SELECT (doc_id, fk_institucion_doc_id, plate, plate_type, department, tipo_inst, brand, model, color, year,
  authorized_use, vehicle_type, unidad_ejecutora, last_update, updated_at) ON pia_vehiculos TO pia_lectura_publica;
GRANT INSERT ON pia_visitas TO pia_lectura_publica;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  pia_publicacion_pendiente, pia_canales_integridad, pia_directorio_acceso, pia_directorio_enlaces,
  pia_tableros_gobierno, pia_riesgo_ciclos, pia_riesgo_instituciones, pia_riesgo_frecuentes,
  pia_vehiculos_instituciones, pia_vehiculos_institucion_criterios, pia_vehiculos_institucion_documentos,
  pia_vehiculos, pia_portal_metricas, pia_modules_ui_kpis, pia_modules_ui_backgrounds, pia_modules_ui_section_images,
  pia_multilingual_guide, pia_textos_i18n, pia_users_roles, pia_contadores,
  pia_cuentas, pia_sesiones, pia_enlaces_contrasena
  TO pia_panel;
-- No se borran (igual que en las reglas de Firebase): los paquetes, la configuración de Canales y la visibilidad.
GRANT SELECT, INSERT, UPDATE ON pia_paquetes_publicados, pia_canales_config, pia_pages_visibility TO pia_panel;
GRANT SELECT ON pia_site_texts TO pia_panel;
-- Bitácora y marcas de depuración: ni modificar ni borrar.
GRANT SELECT, INSERT ON pia_audit_logs, pia_visitas_depuraciones TO pia_panel;
GRANT SELECT, DELETE ON pia_visitas TO pia_panel;
