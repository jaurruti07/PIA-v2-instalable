# Security Specification — PIA Firestore Rules

## 1. Data Invariants
1. **Default Deny**: Any unmatched path inside `/databases/{database}/documents` is rejected for both read and write.
2. **Existing Sync Collections (Public get-only / Operator write)**:
   - `/published_texts/{docId}`, `/published_multilingual/{docId}`, `/published_data/{docId}` strictly forbid PII and block `list` queries.
   - `/admin_text_snapshots/{snapshotId}` and `/admin_audit_logs/{logId}` are isolated exclusively to verified operators.
3. **Verified Operator Allowlist**: Administrative writes and all access to the 28 prepared relational `pia_*` collections require `request.auth != null`, `request.auth.token.email_verified == true`, and exact membership in the allowlist (`deteccionydenuncia@cnc.gob.gt`, `apoyogi@cnc.gob.gt`, `josueurrutia@gmail.com`).
4. **Relational Tables Access Segmentation (12 Public Read Modules + 16 Operator-Only Collections)**:
   - The **12 public institutional data collections** (`pia_canales_integridad`, `pia_directorio_acceso`, `pia_directorio_enlaces`, `pia_tableros_gobierno`, `pia_riesgo_ciclos`, `pia_riesgo_instituciones`, `pia_riesgo_frecuentes`, `pia_vehiculos_instituciones`, `pia_vehiculos_institucion_criterios`, `pia_vehiculos_institucion_documentos`, `pia_vehiculos`, `pia_portal_metricas`) allow public `get` and bounded `list` (`request.query.limit != null && request.query.limit <= 500`), while **all writes (`create`, `update`, `delete`)** require `isAuthorizedOperator()`.
   - The **16 internal/config/RBAC/audit/analytics collections** (`pia_pages_visibility`, `pia_canales_config`, `pia_modules_ui_*`, `pia_ui_media_assets`, `pia_site_texts`, `pia_multilingual_guide`, `pia_chatbot_*`, `pia_users_roles`, `pia_audit_logs`, `pia_page_visits`, `pia_page_visit_events`, `pia_storage_migrations`) remain strictly locked to `isAuthorizedOperator()` for both reads and writes.
   - `pia_users_roles` stores non-secret RBAC metadata only (never `passwordHash`).
   - `pia_ui_media_assets` stores image metadata/URLs only (never raw binary blobs).
   - `pia_audit_logs` is append-only (`allow update, delete: if false;`).
5. **Cross-Table Foreign Key Referential Integrity**:
   - `pia_directorio_enlaces` validates `exists(/databases/$(database)/documents/pia_directorio_acceso/$(incoming().fk_directorio_doc_id))`.
   - `pia_riesgo_instituciones` validates `exists(/databases/$(database)/documents/pia_riesgo_ciclos/$(incoming().fk_ciclo_doc_id))`.
   - `pia_vehiculos_institucion_criterios` & `pia_vehiculos_institucion_documentos` validate `exists(/databases/$(database)/documents/pia_vehiculos_instituciones/$(incoming().fk_institucion_doc_id))`.
   - `pia_vehiculos` validates `fk_institucion_doc_id == '' || exists(/databases/$(database)/documents/pia_vehiculos_instituciones/$(incoming().fk_institucion_doc_id))`.
   - `pia_page_visit_events` validates `exists(/databases/$(database)/documents/pia_page_visits/$(incoming().fk_visit_page_doc_id))`.
6. **Temporal & Anti-Update-Gap Invariants**: All writes validate complete strict keys (`hasAll` + `hasOnly`), field types, `.size()` bounds, `^[a-zA-Z0-9_\-]+$` IDs, `updatedAt == request.time`, and immutable `docId` and foreign key IDs on update.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated or non-operator write on any relational table** (`create`/`update`/`delete` on `/pia_vehiculos/veh_1`, `/pia_canales_integridad/canal_1`) and **any unauthenticated read on internal tables** (`/pia_users_roles`, `/pia_audit_logs`): blocked by `isAuthorizedOperator()`.
2. **Unbounded collection scrape** (`list` without `limit` or with `limit > 500` on `/pia_directorio_acceso` or any collection): blocked by `request.query.limit != null && request.query.limit <= 500`.
3. **Orphan child creation without valid parent FK** (`pia_directorio_enlaces` referencing nonexistent `fk_directorio_doc_id`): blocked by `exists(/databases/$(database)/documents/pia_directorio_acceso/$(...))`.
4. **Orphan vehicle criterion or document** (`pia_vehiculos_institucion_criterios` without parent `pia_vehiculos_instituciones`): blocked by `exists(...)`.
5. **Email spoofing** (`email_verified: false` or non-whitelisted email): blocked by `isAuthorizedOperator()`.
6. **Shadow field injection** (adding `passwordHash`, `isAdmin`, or undeclared field to any `pia_*` document): blocked by `hasOnly(...)`.
7. **Mutating FK / PK on update** (changing `fk_ciclo_doc_id` on `pia_riesgo_instituciones` or `docId` on update): blocked by immutability checks.
8. **Client-forged timestamp** (`updatedAt` not set via `serverTimestamp()`): blocked by `incoming().updatedAt == request.time`.
9. **Invalid sector enum in Canales/Directorio/Tableros** (e.g. `tipo: "Otros"` or `sector: "Vicepresidencia"` instead of the 4 homologated categories): blocked by `in ['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias']`.
10. **PII / Role leak on `pia_users_roles`** read by non-operator user: blocked by `isAuthorizedOperator()`.
11. **Audit log tampering** (`update` or `delete` on `/pia_audit_logs/{docId}` or `/admin_audit_logs/{logId}`): blocked by `allow update, delete: if false;`.
12. **Oversized or path-traversal document ID** (`docId: "../etc/passwd"` or string exceeding bounded size): blocked by `isValidId(docId)` regex and `.size()` limits.
