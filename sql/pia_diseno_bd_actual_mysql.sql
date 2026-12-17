-- ============================================================================
-- Portal de Integridad Activa (PIA) - Comisión Nacional contra la Corrupción
-- DISEÑO INTEGRAL DE BASE DE DATOS SQL (ESTADO ACTUAL DE DATOS DEL PORTAL)
-- Motor destino: MySQL 8.0+ / MariaDB 10.6+ (InnoDB · utf8mb4_unicode_ci)
-- Equivalente en Nube: Firebase Firestore (/published_data, /published_texts,
--                     /published_multilingual, /admin_text_snapshots, /admin_audit_logs)
-- ============================================================================
-- Este script refleja el esquema exacto y actualizado de TODOS los ficheros JSON
-- y configuraciones vigentes del Portal PIA para facilitar una migración limpia
-- hacia un motor SQL relacional robusto:
--   1. Canales por la Integridad      (/canales-por-la-integridad/data_directorio.json)
--   2. Directorio Acceso al Ejecutivo  (/directorio/data_acceso.json) [sin departamento, 4 sectores homologados]
--   3. Tu Gobierno en Números          (/gobierno_en_numeros/data_tableros.json) [Unidad ejecutora = dependencia, sin sector]
--   4. Riesgo en la Mira               (/riesgo/datos.json) [ciclos anuales + ribbonStats + riesgos frecuentes]
--   5. Transparencia Vehicular         (/vehiculos/vehiculos.json) [9 campos activos de vehículo, sin ISCV]
--   6. Métricas Generales del Portal   (/data_portal.json)
--   7. Visibilidad de Páginas          (/data/pages_visibility.json)
--   8. Visibilidad Canales CNC         (/data/canales_settings.json)
--   9. Configuración Visual UI         (/data/modules_ui_config.json + /uploads/backgrounds/)
--  10. Textos Estáticos Editable       (/data/portal_texts.json + /data/module_texts_*.json)
--  11. Guía Multilingüe e i18n         (/data/multilingual_guide.json)
--  12. Asistente Virtual Lupita (IA)   (/chatbot_settings.json, /chatbot_knowledge.json, chatbot_conversations.json)
--  13. Seguridad, Auditoría y Analítica (/data/users_roles.json, audit_logs.json, page_visits.json, storage_migrations)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `pia_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `pia_db`;

-- ============================================================================
-- BLOQUE A: MÓDULOS CIUDADANOS DE DATOS PÚBLICOS
-- ============================================================================

-- 1. Canales por la Integridad
-- JSON: /canales-por-la-integridad/data_directorio.json (Array)
-- Firestore: /published_data/canales
CREATE TABLE IF NOT EXISTS `pia_canales_integridad` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `institucion` VARCHAR(300) NOT NULL,
  `tipo` ENUM('Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias') NOT NULL DEFAULT 'Otras dependencias',
  `canales` INT NOT NULL DEFAULT 1,
  `correo` VARCHAR(255) NOT NULL DEFAULT '',
  `telefono` VARCHAR(150) NOT NULL DEFAULT '',
  `formulario` VARCHAR(600) NOT NULL DEFAULT '',
  `tipocom` VARCHAR(200) NOT NULL DEFAULT '',
  `otro` VARCHAR(500) NOT NULL DEFAULT '',
  `direccion` VARCHAR(500) NOT NULL DEFAULT '',
  `ubicacion` VARCHAR(500) NOT NULL DEFAULT '',
  `horario` VARCHAR(255) NOT NULL DEFAULT '',
  `protocolo_actuacion` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'En JSON: "Protocolo de actuación"',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_canales_tipo` (`tipo`),
  INDEX `idx_canales_institucion` (`institucion`(191))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Directorio Acceso al Ejecutivo (Sin campo departamento; sectores homologados y fecha automática)
-- JSON: /directorio/data_acceso.json (Array)
-- Firestore: /published_data/directorio
CREATE TABLE IF NOT EXISTS `pia_directorio_acceso` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `nombre_institucion` VARCHAR(300) NOT NULL,
  `siglas` VARCHAR(80) NOT NULL DEFAULT '',
  `sector` ENUM('Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias') NOT NULL DEFAULT 'Otras dependencias',
  `correo` VARCHAR(255) NOT NULL DEFAULT '',
  `telefono` VARCHAR(150) NOT NULL DEFAULT '',
  `direccion` VARCHAR(500) NOT NULL DEFAULT '',
  `horario_atencion` VARCHAR(255) NOT NULL DEFAULT '',
  `solicitud_en_linea` TINYINT(1) NOT NULL DEFAULT 0,
  `informacion_publica_oficio` TINYINT(1) NOT NULL DEFAULT 0,
  `sitio_web` VARCHAR(500) NOT NULL DEFAULT '',
  `latitud` DECIMAL(11, 7) NOT NULL DEFAULT 0.0000000,
  `longitud` DECIMAL(11, 7) NOT NULL DEFAULT 0.0000000,
  `ultima_actualizacion` DATE NULL COMMENT 'Fecha automática YYYY-MM-DD',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_dir_sector` (`sector`),
  INDEX `idx_dir_siglas` (`siglas`),
  INDEX `idx_dir_nombre` (`nombre_institucion`(191))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.1 Enlaces de Solicitud en Línea y Oficio (Relación 1:N normalizada)
CREATE TABLE IF NOT EXISTS `pia_directorio_enlaces` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `directorio_id` INT NOT NULL,
  `tipo_enlace` ENUM('solicitud', 'oficio') NOT NULL,
  `url` VARCHAR(700) NOT NULL,
  `orden` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `idx_dir_enlace_padre` (`directorio_id`, `tipo_enlace`, `orden`),
  CONSTRAINT `fk_dir_enlaces_acceso`
    FOREIGN KEY (`directorio_id`) REFERENCES `pia_directorio_acceso` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tu Gobierno en Números (Dependencia = Unidad ejecutora; sin campo sector)
-- JSON: /gobierno_en_numeros/data_tableros.json (Array)
-- Firestore: /published_data/tableros
CREATE TABLE IF NOT EXISTS `pia_tableros_gobierno` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `nombre_institucion` VARCHAR(300) NOT NULL,
  `siglas` VARCHAR(80) NOT NULL DEFAULT '',
  `tipo_dependencia` ENUM('Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias') NOT NULL DEFAULT 'Otras dependencias',
  `dependencia` VARCHAR(300) NOT NULL DEFAULT '' COMMENT 'Etiqueta UI: Unidad ejecutora (opcional)',
  `link_tablero` VARCHAR(600) NOT NULL DEFAULT '',
  `descripcion` TEXT NULL,
  `fecha_actualizacion` VARCHAR(40) NOT NULL DEFAULT '',
  `estado` VARCHAR(60) NOT NULL DEFAULT 'Disponible',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_tab_unidad_ejecutora` (`dependencia`(191)),
  INDEX `idx_tab_tipo` (`tipo_dependencia`),
  INDEX `idx_tab_siglas` (`siglas`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Riesgo en la Mira (Ciclos anuales, instituciones evaluadas y riesgos frecuentes)
-- JSON: /riesgo/datos.json (Object: years + riesgosFrecuentes)
-- Firestore: /published_data/riesgo
CREATE TABLE IF NOT EXISTS `pia_riesgo_ciclos` (
  `anio` VARCHAR(10) NOT NULL,
  `estado_recoleccion` VARCHAR(60) NOT NULL DEFAULT 'activo',
  `fecha_actualizacion` VARCHAR(40) NOT NULL DEFAULT '',
  `ribbon_stats_json` LONGTEXT NULL COMMENT 'Arreglo JSON con métricas de cinta del ciclo',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`anio`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pia_riesgo_instituciones` (
  `pk_id` INT NOT NULL AUTO_INCREMENT,
  `id` INT NOT NULL,
  `anio` VARCHAR(10) NOT NULL DEFAULT '2025',
  `siglas` VARCHAR(80) NOT NULL DEFAULT '',
  `nombre` VARCHAR(300) NOT NULL,
  `sector` VARCHAR(150) NOT NULL DEFAULT '',
  `estado` VARCHAR(60) NOT NULL DEFAULT 'en_proceso',
  `nivel` VARCHAR(80) NOT NULL DEFAULT 'Inicial',
  `check_identificacion` TINYINT(1) NOT NULL DEFAULT 0,
  `check_analisis` TINYINT(1) NOT NULL DEFAULT 0,
  `check_presentacion` TINYINT(1) NOT NULL DEFAULT 0,
  `buenas_practicas` TINYINT(1) NOT NULL DEFAULT 0,
  `verificacion_cgc` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_actualizacion` VARCHAR(40) NOT NULL DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`pk_id`),
  UNIQUE KEY `uk_riesgo_anio_id` (`anio`, `id`),
  INDEX `idx_riesgo_sector` (`sector`),
  INDEX `idx_riesgo_estado` (`estado`),
  CONSTRAINT `fk_riesgo_inst_ciclo`
    FOREIGN KEY (`anio`) REFERENCES `pia_riesgo_ciclos` (`anio`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pia_riesgo_frecuentes` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `icono` VARCHAR(80) NOT NULL DEFAULT '',
  `texto` VARCHAR(300) NOT NULL,
  `descripcion_breve` VARCHAR(500) NOT NULL DEFAULT '',
  `detalle_completo` TEXT NULL,
  `fuente` VARCHAR(200) NOT NULL DEFAULT '',
  `categoria` VARCHAR(150) NOT NULL DEFAULT '',
  `orden` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `idx_riesgo_frec_cat` (`categoria`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Transparencia Vehicular (Esquema actual depurado sin ISCV ni historial de multas)
-- JSON: /vehiculos/vehiculos.json (Object: catalogInstituciones + vehicles)
-- Firestore: /published_data/vehiculos
CREATE TABLE IF NOT EXISTS `pia_vehiculos_instituciones` (
  `id` VARCHAR(191) NOT NULL,
  `nombre` VARCHAR(300) NOT NULL,
  `siglas` VARCHAR(80) NOT NULL DEFAULT '',
  `sector` VARCHAR(150) NOT NULL DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_veh_inst_sector` (`sector`),
  INDEX `idx_veh_inst_siglas` (`siglas`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pia_vehiculos_institucion_criterios` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `institucion_id` VARCHAR(191) NOT NULL,
  `clave_criterio` VARCHAR(100) NOT NULL,
  `label` VARCHAR(300) NOT NULL,
  `cumple` TINYINT(1) NOT NULL DEFAULT 0,
  `doc_url` VARCHAR(600) NULL,
  `doc_nombre` VARCHAR(300) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_veh_inst_criterio` (`institucion_id`, `clave_criterio`),
  CONSTRAINT `fk_veh_criterios_inst`
    FOREIGN KEY (`institucion_id`) REFERENCES `pia_vehiculos_instituciones` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pia_vehiculos_institucion_documentos` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `institucion_id` VARCHAR(191) NOT NULL,
  `tipo` VARCHAR(150) NOT NULL DEFAULT '',
  `titulo` VARCHAR(300) NOT NULL DEFAULT '',
  `url` VARCHAR(600) NOT NULL DEFAULT '',
  `orden` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `idx_veh_doc_inst` (`institucion_id`, `orden`),
  CONSTRAINT `fk_veh_docs_inst`
    FOREIGN KEY (`institucion_id`) REFERENCES `pia_vehiculos_instituciones` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Parque Vehicular Activo (9 campos actuales + última actualización automática)
CREATE TABLE IF NOT EXISTS `pia_vehiculos` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `plate` VARCHAR(40) NOT NULL COMMENT 'Número de placa (ej. O-123ABC)',
  `plate_type` VARCHAR(20) NOT NULL DEFAULT '' COMMENT 'Tipo de placa (O, P, C, TC, M, CD, etc.)',
  `department` VARCHAR(300) NOT NULL DEFAULT '' COMMENT 'Institución responsable (FK lógica a pia_vehiculos_instituciones.id)',
  `tipo_inst` VARCHAR(120) NOT NULL DEFAULT '' COMMENT 'Tipo de institución',
  `brand` VARCHAR(120) NOT NULL DEFAULT '' COMMENT 'Marca del vehículo',
  `model` VARCHAR(120) NOT NULL DEFAULT '' COMMENT 'Modelo / línea',
  `color` VARCHAR(80) NOT NULL DEFAULT '' COMMENT 'Color',
  `year` SMALLINT UNSIGNED NULL COMMENT 'Año del vehículo',
  `authorized_use` VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Uso autorizado',
  `last_update` VARCHAR(60) NOT NULL DEFAULT '' COMMENT 'Última actualización automática ISO',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_veh_plate` (`plate`),
  INDEX `idx_veh_department` (`department`(191)),
  INDEX `idx_veh_tipo_inst` (`tipo_inst`),
  INDEX `idx_veh_plate_type` (`plate_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Métricas Generales del Portal Principal
-- JSON: /data_portal.json
-- Firestore: /published_data/portal
CREATE TABLE IF NOT EXISTS `pia_portal_metricas` (
  `id` INT NOT NULL DEFAULT 1,
  `oficinas_probidad` INT NOT NULL DEFAULT 0,
  `canales_denuncia` INT NOT NULL DEFAULT 0,
  `denuncias_penales` INT NOT NULL DEFAULT 0,
  `plataformas_activas` INT NOT NULL DEFAULT 0,
  `metricas_json` LONGTEXT NULL COMMENT 'Arreglo dinámico de tarjetas métricas con orden e ícono',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================================
-- BLOQUE B: CONFIGURACIÓN DEL PORTAL, VISIBILIDAD, TEXTOS Y MULTIMEDIA UI
-- ============================================================================

-- 7. Control de Visibilidad de Páginas Públicas del Portal
-- JSON: /data/pages_visibility.json
-- Firestore: /published_data/pages_visibility
CREATE TABLE IF NOT EXISTS `pia_pages_visibility` (
  `page_key` VARCHAR(40) NOT NULL COMMENT 'directorio | vehiculos | tableros | riesgo | canales',
  `visible` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at_iso` VARCHAR(40) NOT NULL DEFAULT '',
  `updated_by` VARCHAR(150) NOT NULL DEFAULT '',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`page_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Visibilidad Pública de Secciones en Canales por la Integridad
-- JSON: /data/canales_settings.json
-- Firestore: /published_data/canales_settings
CREATE TABLE IF NOT EXISTS `pia_canales_config` (
  `id` INT NOT NULL DEFAULT 1,
  `show_protocolos` TINYINT(1) NOT NULL DEFAULT 0,
  `show_dashboard_cnc` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `updated_by` VARCHAR(150) NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Configuración Visual Dinámica (KPIs, Fondos Hero e Imágenes de Sección)
-- JSON: /data/modules_ui_config.json + /uploads/backgrounds/
-- Firestore: /published_data/ui_config
CREATE TABLE IF NOT EXISTS `pia_modules_ui_kpis` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `module_key` VARCHAR(40) NOT NULL,
  `kpi_id` INT NOT NULL,
  `clave` VARCHAR(60) NOT NULL DEFAULT '',
  `modo_valor` ENUM('auto', 'manual') NOT NULL DEFAULT 'manual',
  `auto_key` VARCHAR(60) NULL,
  `valor` VARCHAR(40) NOT NULL DEFAULT '0',
  `sufijo` VARCHAR(12) NOT NULL DEFAULT '',
  `titulo` VARCHAR(120) NOT NULL,
  `descripcion` VARCHAR(240) NOT NULL DEFAULT '',
  `icono` VARCHAR(80) NOT NULL DEFAULT 'fas fa-chart-line',
  `requires_config_flag` VARCHAR(40) NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `orden` INT NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ui_kpi_mod_id` (`module_key`, `kpi_id`),
  INDEX `idx_ui_kpi_orden` (`module_key`, `activo`, `orden`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pia_modules_ui_backgrounds` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `module_key` VARCHAR(40) NOT NULL,
  `bg_id` INT NOT NULL,
  `url` VARCHAR(500) NOT NULL,
  `titulo` VARCHAR(100) NOT NULL DEFAULT '',
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `orden` INT NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ui_bg_mod_id` (`module_key`, `bg_id`),
  INDEX `idx_ui_bg_orden` (`module_key`, `activo`, `orden`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pia_modules_ui_section_images` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `module_key` VARCHAR(40) NOT NULL,
  `section_key` VARCHAR(60) NOT NULL,
  `image_url` VARCHAR(500) NOT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `updated_by` VARCHAR(150) NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ui_sec_img` (`module_key`, `section_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pia_ui_media_assets` (
  `filename` VARCHAR(191) NOT NULL,
  `mime_type` VARCHAR(80) NOT NULL,
  `size_bytes` INT NOT NULL DEFAULT 0,
  `content_blob` LONGBLOB NOT NULL,
  `uploaded_by` VARCHAR(150) NOT NULL DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`filename`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Textos Estáticos Editables por Página y Módulo
-- JSON: /data/portal_texts.json, /data/module_texts_*.json
-- Firestore: /published_texts/{portal|directorio|tableros|canales|riesgo} + /admin_text_snapshots/latest_bundle
CREATE TABLE IF NOT EXISTS `pia_site_texts` (
  `module_key` VARCHAR(40) NOT NULL,
  `text_key` VARCHAR(120) NOT NULL,
  `text_value` LONGTEXT NULL,
  `updated_by` VARCHAR(150) NOT NULL DEFAULT '',
  `updated_at_iso` VARCHAR(40) NOT NULL DEFAULT '',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`module_key`, `text_key`),
  INDEX `idx_site_texts_mod` (`module_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Guía Multilingüe y Diccionario i18n
-- JSON: /data/multilingual_guide.json
-- Firestore: /published_multilingual/{portal|canales|i18n}
CREATE TABLE IF NOT EXISTS `pia_multilingual_guide` (
  `section_key` VARCHAR(40) NOT NULL,
  `lang_key` VARCHAR(30) NOT NULL,
  `payload_json` LONGTEXT NOT NULL,
  `updated_by` VARCHAR(150) NOT NULL DEFAULT '',
  `updated_at_iso` VARCHAR(40) NOT NULL DEFAULT '',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`section_key`, `lang_key`),
  INDEX `idx_mg_section` (`section_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================================
-- BLOQUE C: ASISTENTE VIRTUAL LUPITA (IA)
-- ============================================================================

-- 12. Base de Conocimiento del Asistente Virtual
-- JSON: /chatbot_knowledge.json
-- Firestore: /published_data/chatbot_knowledge
CREATE TABLE IF NOT EXISTS `pia_chatbot_knowledge` (
  `id` VARCHAR(80) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'General',
  `content` TEXT NOT NULL,
  `keywords_json` LONGTEXT NULL,
  `link` VARCHAR(300) NOT NULL DEFAULT '/',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_kb_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Configuración del Asistente Virtual (Modelo, temperatura, prompt, estado)
-- JSON: /chatbot_settings.json
-- Firestore: /published_data/chatbot_settings
CREATE TABLE IF NOT EXISTS `pia_chatbot_settings` (
  `id` INT NOT NULL DEFAULT 1,
  `model` VARCHAR(80) NOT NULL DEFAULT 'gemini-3.6-flash',
  `temperature` DECIMAL(3, 2) NOT NULL DEFAULT 0.20,
  `max_tokens` INT NOT NULL DEFAULT 1024,
  `system_prompt` TEXT NOT NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `features_json` LONGTEXT NULL,
  `updated_at_iso` VARCHAR(40) NOT NULL DEFAULT '',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Historial de Conversaciones y Calificaciones de Lupita
-- JSON: /data/chatbot_conversations.json (solo respaldo interno, no expuesto público)
CREATE TABLE IF NOT EXISTS `pia_chatbot_conversations` (
  `id` VARCHAR(80) NOT NULL,
  `session_id` VARCHAR(80) NOT NULL DEFAULT '',
  `user_message` VARCHAR(300) NOT NULL,
  `bot_response` VARCHAR(400) NOT NULL,
  `response_time_ms` INT NOT NULL DEFAULT 0,
  `matched_count` INT NOT NULL DEFAULT 0,
  `rating` ENUM('like', 'dislike') NULL,
  `rated_at_iso` VARCHAR(40) NULL,
  `created_at_iso` VARCHAR(40) NOT NULL DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_cb_conv_session` (`session_id`),
  INDEX `idx_cb_conv_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================================
-- BLOQUE D: SEGURIDAD, AUDITORÍA, ANALÍTICA Y CONTROL DE MIGRACIONES
-- ============================================================================

-- 15. Usuarios y Roles Institucionales (Acceso exclusivo @cnc.gob.gt - sin exposición pública)
-- JSON: /data/users_roles.json
CREATE TABLE IF NOT EXISTS `pia_users_roles` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(150) NOT NULL,
  `display_name` VARCHAR(150) NOT NULL DEFAULT '',
  `role` ENUM('admin', 'data_operator') NOT NULL DEFAULT 'data_operator',
  `password_hash` VARCHAR(512) NOT NULL COMMENT 'Hash PBKDF2-HMAC-SHA512 con sal aleatoria',
  `modules_json` TEXT NOT NULL COMMENT 'Arreglo JSON de módulos autorizados',
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `operator_index` INT NOT NULL DEFAULT 1,
  `last_password_change` VARCHAR(40) NULL,
  `updated_at_iso` VARCHAR(40) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Bitácora Inmutable de Auditoría Administrativa
-- JSON: /data/audit_logs.json
-- Firestore: /admin_audit_logs/{logId}
CREATE TABLE IF NOT EXISTS `pia_audit_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_oid` VARCHAR(128) NOT NULL DEFAULT '',
  `user_email` VARCHAR(150) NOT NULL,
  `user_role` VARCHAR(60) NOT NULL DEFAULT 'data_operator',
  `action` VARCHAR(80) NOT NULL,
  `module` VARCHAR(60) NOT NULL,
  `target` VARCHAR(200) NOT NULL DEFAULT '',
  `record_id` VARCHAR(120) NULL,
  `details` TEXT NULL,
  `backup_created` VARCHAR(255) NULL,
  `ip` VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
  `timestamp_iso` VARCHAR(40) NOT NULL DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_audit_module` (`module`),
  INDEX `idx_audit_user` (`user_email`),
  INDEX `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Analítica de Visitas por Página
-- JSON: /data/page_visits.json
CREATE TABLE IF NOT EXISTS `pia_page_visits` (
  `page_path` VARCHAR(120) NOT NULL,
  `page_name` VARCHAR(180) NOT NULL,
  `visits` BIGINT NOT NULL DEFAULT 0,
  `last_visit_iso` VARCHAR(40) NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`page_path`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pia_page_visit_events` (
  `id` VARCHAR(32) NOT NULL,
  `page_path` VARCHAR(120) NOT NULL,
  `page_name` VARCHAR(180) NOT NULL,
  `masked_ip` VARCHAR(64) NOT NULL DEFAULT '',
  `user_agent` VARCHAR(120) NOT NULL DEFAULT '',
  `timestamp_iso` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `idx_visit_events_path` (`page_path`),
  CONSTRAINT `fk_visit_events_page`
    FOREIGN KEY (`page_path`) REFERENCES `pia_page_visits` (`page_path`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Bitácora Técnica de Migraciones JSON <-> SQL
CREATE TABLE IF NOT EXISTS `pia_storage_migrations` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `direction` ENUM('json_to_sql', 'sql_to_json') NOT NULL,
  `module_name` VARCHAR(80) NOT NULL,
  `conflict_mode` VARCHAR(40) NOT NULL DEFAULT 'skip',
  `inserted_count` INT NOT NULL DEFAULT 0,
  `updated_count` INT NOT NULL DEFAULT 0,
  `skipped_count` INT NOT NULL DEFAULT 0,
  `error_count` INT NOT NULL DEFAULT 0,
  `backup_ref` VARCHAR(255) NULL,
  `executed_by` VARCHAR(150) NOT NULL,
  `details` TEXT NULL,
  `executed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_mig_fecha` (`executed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================================
-- BLOQUE E: VISTAS ANALÍTICAS Y SEMILLA DE CONFIGURACIÓN BASE
-- ============================================================================

CREATE OR REPLACE VIEW `vw_tableros_instituciones_resumen` AS
SELECT
  `tipo_dependencia`,
  COUNT(*) AS `total_tableros`,
  COUNT(DISTINCT `nombre_institucion`) AS `instituciones_distintas`,
  SUM(CASE WHEN TRIM(`dependencia`) <> '' THEN 1 ELSE 0 END) AS `con_unidad_ejecutora`
FROM `pia_tableros_gobierno`
GROUP BY `tipo_dependencia`;

CREATE OR REPLACE VIEW `vw_vehiculos_resumen_institucion` AS
SELECT
  i.`id` AS `institucion_id`,
  i.`siglas`,
  i.`sector`,
  COUNT(v.`id`) AS `vehiculos_registrados`,
  SUM(CASE WHEN c.`cumple` = 1 THEN 1 ELSE 0 END) AS `criterios_cumplidos`,
  COUNT(c.`id`) AS `total_criterios`
FROM `pia_vehiculos_instituciones` i
LEFT JOIN `pia_vehiculos` v ON v.`department` = i.`id`
LEFT JOIN `pia_vehiculos_institucion_criterios` c ON c.`institucion_id` = i.`id`
GROUP BY i.`id`, i.`siglas`, i.`sector`;

INSERT IGNORE INTO `pia_pages_visibility` (`page_key`, `visible`, `updated_at_iso`, `updated_by`) VALUES
  ('directorio', 1, '', 'seed'),
  ('vehiculos', 0, '', 'seed'),
  ('tableros', 1, '', 'seed'),
  ('riesgo', 1, '', 'seed'),
  ('canales', 1, '', 'seed');
