# Guía de Diseño de Base de Datos (JSON Actual ↔ SQL Relacional ↔ Firebase Firestore)
## Portal de Integridad Activa (PIA) — Comisión Nacional contra la Corrupción

---

## 1. Propósito de esta Guía

Esta guía documenta la **arquitectura unificada de datos actuales** del Portal PIA en sus tres representaciones equivalentes:

1. **Ficheros JSON actuales** (almacenamiento ligero inmediato en disco / `PIA_DATA_DIR`).
2. **Modelo Relacional SQL** (**MySQL 8.0+ / MariaDB 10.6+**, motor `InnoDB`, `utf8mb4_unicode_ci`) definido en el script descargable **`sql/pia_diseno_bd_actual_mysql.sql`** (y compatible con la capa híbrida de **`sql/01_schema_mysql.sql`** + **`02_seed_initial_config.sql`** + **`03_texts_and_resources_mysql.sql`**).
3. **Configuración en Nube con Firebase Firestore** (base de datos `ai-studio-piaoficialwindow-a9a30d3f-2797-4ea9-aea2-0df0ec4f3ccc`, proyecto `pia-portal-integridad`), protegida por `firestore.rules` y documentada en `firebase-blueprint.json`.

---

## 2. Mapa Comparativo Completo: JSON Actual ↔ SQL ↔ Firebase Firestore

### A. Módulos Ciudadanos de Datos Públicos

| Módulo | Fichero JSON Actual | Estructura / Campos Vigentes | Tablas SQL Relacionales | Documento Firebase Firestore |
|---|---|---|---|---|
| **Canales por la Integridad** | `/canales-por-la-integridad/data_directorio.json` | Array (`id`, `institucion`, `tipo` homologado a 4 categorías, `canales`, `correo`, `telefono`, `formulario`, `tipocom`, `otro`, `direccion`, `ubicacion`, `horario`, `"Protocolo de actuación"`) | `pia_canales_integridad` | `/published_data/canales` |
| **Directorio Acceso al Ejecutivo** | `/directorio/data_acceso.json` | Array (`id`, `nombre_institucion`, `siglas`, `sector` [4 categorías homologadas], `correo`, `telefono`, `direccion`, `horario_atencion`, `solicitud_en_linea`, `informacion_publica_oficio`, `sitio_web`, `latitud`, `longitud`, `ultima_actualizacion` automática, `enlaces_solicitud[]`, `enlaces_oficio[]`). *Sin campo `departamento`*. | `pia_directorio_acceso`<br>`pia_directorio_enlaces` (`FK ON DELETE CASCADE`) | `/published_data/directorio` |
| **Tu Gobierno en Números** | `/gobierno_en_numeros/data_tableros.json` | Array (`id`, `nombre_institucion`, `siglas`, `tipo_dependencia`, `dependencia` [*Unidad ejecutora* opcional], `link_tablero`, `descripcion`, `fecha_actualizacion`, `estado`). *Sin campo `sector`*. | `pia_tableros_gobierno`<br>Vista: `vw_tableros_instituciones_resumen` | `/published_data/tableros` |
| **Riesgo en la Mira** | `/riesgo/datos.json` | Object (`years.{anio}.{estadoRecoleccion, fechaActualizacion, ribbonStats[], instituciones[]}`, `riesgosFrecuentes[]`) | `pia_riesgo_ciclos`<br>`pia_riesgo_instituciones` (`FK ON DELETE CASCADE`)<br>`pia_riesgo_frecuentes` | `/published_data/riesgo` |
| **Transparencia Vehicular** | `/vehiculos/vehiculos.json` | Object (`catalogInstituciones[]` con `criterios` y `documentosPublicos`; `vehicles[]` con 9 campos activos: `plate`, `plateType`, `department` [Institución], `tipoInst`, `brand`, `model`, `color`, `year`, `authorizedUse` + `lastUpdate` automático). *Sin datos ISCV ni multas*. | `pia_vehiculos_instituciones`<br>`pia_vehiculos_institucion_criterios` (`FK`)<br>`pia_vehiculos_institucion_documentos` (`FK`)<br>`pia_vehiculos`<br>Vista: `vw_vehiculos_resumen_institucion` | `/published_data/vehiculos` |
| **Métricas del Portal Principal** | `/data_portal.json` | Object (`oficinasProbidad`, `canalesDenuncia`, `denunciasPenales`, `plataformasActivas`, `metricas[]`) | `pia_portal_metricas` | `/published_data/portal` |

---

### B. Configuración de Páginas, Textos, Diseño Visual e Idiomas

| Función | Fichero JSON Actual | Estructura / Campos Vigentes | Tablas SQL Relacionales | Documento Firebase Firestore |
|---|---|---|---|---|
| **Visibilidad de Páginas** | `/data/pages_visibility.json` | Object (`pages.{directorio, vehiculos, tableros, riesgo, canales}`, `updatedAt`, `updatedBy`) | `pia_pages_visibility` (y respaldo clave-valor en `pia_site_texts` con `module_key='pages_visibility'`) | `/published_data/pages_visibility` |
| **Visibilidad en Canales CNC** | `/data/canales_settings.json` | Object (`showProtocolos`, `showDashboardCnc`, `updatedAt`, `updatedBy`) | `pia_canales_config` | `/published_data/canales_settings` |
| **Configuración Visual UI** | `/data/modules_ui_config.json` + `/uploads/backgrounds/*` | Object (`backgrounds{}`, `sectionImages{}`, `kpis{}`) + imágenes binarias | `pia_modules_ui_kpis`<br>`pia_modules_ui_backgrounds`<br>`pia_modules_ui_section_images`<br>`pia_ui_media_assets` (`LONGBLOB`) | `/published_data/ui_config` |
| **Textos Estáticos Editables** | `/data/portal_texts.json`<br>`/data/module_texts_{directorio,tableros,canales,riesgo}.json` | Object (`overrides{}`, `updatedAt`, `updatedBy`) | `pia_site_texts` (`PK: module_key, text_key`) | `/published_texts/{portal|directorio|tableros|canales|riesgo}`<br>`/admin_text_snapshots/latest_bundle` |
| **Guía Multilingüe & i18n** | `/data/multilingual_guide.json` | Object (`portal{}`, `canales{}`, `i18n{}`, `sectionUpdatedAt{}`) | `pia_multilingual_guide` (`PK: section_key, lang_key`) | `/published_multilingual/{portal|canales|i18n}` |

---

### C. Asistente IA (Lupita), Seguridad, Auditoría y Analítica

| Función | Fichero JSON Actual | Estructura / Campos Vigentes | Tablas SQL Relacionales | Documento Firebase Firestore |
|---|---|---|---|---|
| **Base de Conocimiento IA** | `/chatbot_knowledge.json` | Array (`id`, `title`, `category`, `content`, `keywords[]`, `link`) | `pia_chatbot_knowledge` | `/published_data/chatbot_knowledge` |
| **Parámetros de Lupita (IA)** | `/chatbot_settings.json` | Object (`model`, `temperature`, `maxTokens`, `systemPrompt`, `enabled`, `features`) | `pia_chatbot_settings` | `/published_data/chatbot_settings` |
| **Conversaciones IA** | `/data/chatbot_conversations.json` | Array (`id`, `sessionId`, `timestamp`, `userMessage`, `botResponse`, `responseTimeMs`, `matchedCount`, `rating`) | `pia_chatbot_conversations` *(Interno, no público)* | *No publicado (privado en servidor)* |
| **Usuarios y Roles RBAC** | `/data/users_roles.json` | Array (`id`, `email`, `displayName`, `role`, `passwordHash`, `modules[]`, `status`, `operatorIndex`) | `pia_users_roles` *(Uso interno RBAC, cero exposición pública)* | *Aislado en backend local; reglas Firestore validan operadores autorizados verificados* |
| **Bitácora de Auditoría** | `/data/audit_logs.json` | Array (`id`, `userOid`, `user`, `userRole`, `action`, `module`, `target`, `recordId`, `details`, `backupCreated`, `timestamp`, `ip`) | `pia_audit_logs` | `/admin_audit_logs/{logId}` *(Solo operadores)* |
| **Analítica de Visitas** | `/data/page_visits.json` | Object (`totalVisits`, `pages{}`, `recentVisits[]`) | `pia_page_visits`<br>`pia_page_visit_events` (`FK ON DELETE CASCADE`) | *Local / SQL interno* |

---

## 3. Reglas de Integridad Referencial y Rendimiento SQL

1. **Integridad Relacional (`FOREIGN KEY ... ON DELETE CASCADE`)**:
   - `pia_directorio_enlaces.directorio_id` → `pia_directorio_acceso.id`
   - `pia_riesgo_instituciones.anio` → `pia_riesgo_ciclos.anio`
   - `pia_vehiculos_institucion_criterios.institucion_id` → `pia_vehiculos_instituciones.id`
   - `pia_vehiculos_institucion_documentos.institucion_id` → `pia_vehiculos_instituciones.id`
   - `pia_page_visit_events.page_path` → `pia_page_visits.page_path`
2. **Codificación y Motor**: Todas las tablas utilizan `ENGINE=InnoDB` y `CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci` para soportar tildes, eñes, símbolos matemáticos e idiomas mayas.
3. **Control de Concurrencia (ETag OCC)**: Tanto en JSON como en SQL se calcula el hash SHA-256 sobre el estado leído; cualquier escritura concurrente con ETag obsoleto retorna `HTTP 409 Conflict`.

---

## 4. Ruta de Migración Gradual hacia MySQL / MariaDB

### Paso 1: Crear base de datos y aplicar el DDL
```powershell
# A. Crear esquema completo actual de referencia (todas las entidades vigentes):
mysql -u root -p < sql\pia_diseno_bd_actual_mysql.sql

# B. Semilla inicial de configuración UI, métricas y banderas:
mysql -u pia_app_user -p < sql\02_seed_initial_config.sql
```
*(Si utiliza la capa híbrida integrada en vivo con Node.js, también puede ejecutar `INITIALIZE / VERIFICAR TABLAS SQL` en **Almacenamiento Híbrido y SQL**, que aplica `01_schema_mysql.sql` + `02_seed_initial_config.sql` + `03_texts_and_resources_mysql.sql` idempotentemente.)*

### Paso 2: Configurar `.env` (solo backend)
```env
PIA_STORAGE_MODE=hybrid
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=pia_app_user
MYSQL_PASSWORD=CONTRASEÑA_SEGURA
MYSQL_DATABASE=pia_db
```

### Paso 3: Migrar los datos JSON existentes hacia SQL sin pérdida
```powershell
# 1. Validación previa sin escribir (dry-run):
npm run migrate:sql:dry-run

# 2. Importación masiva completa (módulos + textos + guía multilingüe + UI + medios):
node admin/scripts/migrate_json_to_sql.js --init-schema --include-all
```
Desde el panel `/admin/` → **Almacenamiento y BD** → **Almacenamiento Híbrido y SQL**, también dispone de los botones:
- **Importar JSON → SQL** (con respaldo previo automático en `data/backups/`).
- **Respaldar Textos/Recursos → SQL**.
- **Exportar SQL → JSON** (para respaldo portable o rollback inmediato).

---

## 5. Sincronización Activa con Firebase Firestore

Para mantener sincronizados los entornos de desarrollo y producción mientras opera en JSON o SQL:

- **Colecciones públicas (lectura `get`-only, cero PII)**:
  - `/published_data/{canales | directorio | tableros | riesgo | portal | vehiculos | ui_config | canales_settings | pages_visibility | chatbot_knowledge | chatbot_settings}`
  - `/published_texts/{portal | directorio | tableros | canales | riesgo}`
  - `/published_multilingual/{portal | canales | i18n}`
- **Colecciones privadas (exclusivo operadores verificados en `firestore.rules`)**:
  - `/admin_text_snapshots/{snapshotId}`
  - `/admin_audit_logs/{logId}`

Desde `/admin/` → **Sincronización Nube** o desde **Almacenamiento y BD → Diseño BD: JSON vs SQL**, los operadores autorizados pueden vincular su cuenta verificada y publicar o reconciliar el estado completo en Firestore.
