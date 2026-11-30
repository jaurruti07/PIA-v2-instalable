-- ============================================================================
-- Portal de Integridad Activa (PIA) - Comisión Nacional contra la Corrupción
-- Script Mínimo Adicional para Administración de Textos, Guía Multilingüe
-- y Recursos Multimedia en Producción (MySQL 8.0+ / MariaDB 10.6+)
-- Idempotente: seguro de ejecutar múltiples veces sobre la BD existente.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Textos Estáticos del Portal Principal y Módulos
--    Respalda: data/portal_texts.json y data/module_texts_*.json
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 2. Guía Multilingüe y Diccionario i18n
--    Respalda: data/multilingual_guide.json (secciones: portal, canales, i18n)
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 3. Recursos Multimedia Subidos (Fondos Hero e Imágenes de Sección)
--    Respalda archivos cargados en /uploads/backgrounds/:filename
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pia_ui_media_assets` (
  `filename` VARCHAR(191) NOT NULL,
  `mime_type` VARCHAR(80) NOT NULL,
  `size_bytes` INT NOT NULL DEFAULT 0,
  `content_blob` LONGBLOB NOT NULL,
  `uploaded_by` VARCHAR(150) NOT NULL DEFAULT '',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`filename`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
