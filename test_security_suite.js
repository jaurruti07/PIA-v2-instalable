// test_security_suite.js - Batería de Pruebas Automatizadas de Seguridad y Regresión Institucional
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const BASE_URL = 'http://127.0.0.1:3000';

const results = {
  passed: 0,
  failed: 0,
  tests: []
};

function recordTest(name, passed, details = '') {
  results.tests.push({ name, passed, details });
  if (passed) {
    results.passed++;
    console.log(`  ✅ [PASSED] ${name}`);
  } else {
    results.failed++;
    console.error(`  ❌ [FAILED] ${name}: ${details}`);
  }
}

const TEST_SNAPSHOT_FILES = [
  'data/portal_texts.json',
  'data/module_texts_directorio.json',
  'data/module_texts_tableros.json',
  'data/module_texts_canales.json',
  'data/module_texts_riesgo.json',
  'data/multilingual_guide.json',
  'data/preserved_texts_snapshot.json',
  'data/sync_state.json',
  'data/modules_ui_config.json',
  'data/canales_settings.json',
  'data/pages_visibility.json',
  'data/users_roles.json',
  'db/bakedTextOverrides.json',
  'js/pia-baked-texts.js',
  'js/pia-multilingual-data.js',
  'chatbot_knowledge.json',
  'chatbot_settings.json',
  'data/chatbot_conversations.json',
  'gobierno_en_numeros/data_tableros.json',
  'vehiculos/vehiculos.json'
];

function capturePreTestState() {
  const files = new Map();
  for (const rel of TEST_SNAPSHOT_FILES) {
    const abs = path.resolve(rel);
    files.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs) : null);
  }
  const backupsDir = path.resolve('data/backups');
  const existingBackups = new Set(
    fs.existsSync(backupsDir) ? fs.readdirSync(backupsDir) : []
  );
  return { files, existingBackups };
}

function restorePreTestState(snapshot) {
  if (!snapshot) return;
  for (const [abs, buf] of snapshot.files.entries()) {
    try {
      if (buf === null) {
        if (fs.existsSync(abs)) fs.unlinkSync(abs);
      } else {
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, buf);
      }
    } catch (_) {}
  }
  try {
    const backupsDir = path.resolve('data/backups');
    if (fs.existsSync(backupsDir)) {
      for (const name of fs.readdirSync(backupsDir)) {
        if (!snapshot.existingBackups.has(name)) {
          try { fs.unlinkSync(path.join(backupsDir, name)); } catch (_) {}
        }
      }
    }
  } catch (_) {}
}

async function runTests() {
  const preTestSnapshot = capturePreTestState();
  try {
    console.log('\n=============================================================');
    console.log(' INICIANDO BATERÍA DE PRUEBAS DE SEGURIDAD Y REGRESIÓN PIA');
    console.log('=============================================================\n');

  // Test 1: Rechazo de operaciones administrativas mutativas sin token
  try {
    const resPostModule = await fetch(`${BASE_URL}/api/canales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: 'Test Inseguro' })
    });
    recordTest('1.1 Rechazo de POST /api/canales sin autenticación (401)', resPostModule.status === 401);

    const resPutModule = await fetch(`${BASE_URL}/api/canales/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: 'Modificación no autorizada' })
    });
    recordTest('1.2 Rechazo de PUT /api/canales/1 sin autenticación (401)', resPutModule.status === 401);

    const resDeleteModule = await fetch(`${BASE_URL}/api/canales/1`, {
      method: 'DELETE'
    });
    recordTest('1.3 Rechazo de DELETE /api/canales/1 sin autenticación (401)', resDeleteModule.status === 401);

    const resRawJson = await fetch(`${BASE_URL}/api/raw-json?path=canales`);
    recordTest('1.4 Rechazo de GET /api/raw-json sin autenticación (401)', resRawJson.status === 401);

    const resPostRawJson = await fetch(`${BASE_URL}/api/raw-json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'canales', data: [] })
    });
    recordTest('1.5 Rechazo de POST /api/raw-json sin autenticación (401)', resPostRawJson.status === 401);

    const resUsers = await fetch(`${BASE_URL}/api/users`);
    recordTest('1.6 Rechazo de GET /api/users sin autenticación (401)', resUsers.status === 401);

    const resAudit = await fetch(`${BASE_URL}/api/audit`);
    recordTest('1.7 Rechazo de GET /api/audit sin autenticación (401)', resAudit.status === 401);
  } catch (err) {
    recordTest('1. Pruebas sin autenticación', false, err.message);
  }

  // Test 2: Rechazo de tokens inválidos o malformados
  try {
    const resBadToken = await fetch(`${BASE_URL}/api/canales`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer token-falso-invalido-123'
      },
      body: JSON.stringify({ institucion: 'Hack' })
    });
    recordTest('2.1 Rechazo de Bearer token aleatorio / falso (401)', resBadToken.status === 401);
  } catch (err) {
    recordTest('2. Rechazo de tokens falsos', false, err.message);
  }

  // Test 3: Verificación de eliminación total de contraseñas maestras y tokens bypass
  try {
    const resBackdoorToken = await fetch(`${BASE_URL}/api/canales`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer pia-admin-valid-token-detector25'
      },
      body: JSON.stringify({ institucion: 'Bypass' })
    });
    recordTest('3.1 Token backdoor pia-admin-valid-token-detector25 bloqueado (401)', resBackdoorToken.status === 401);

    // Intentar endpoint de login legacy si quedara alguno
    const resLegacyLogin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    recordTest('3.2 Credenciales maestras admin123 no admitidas (404 o 401)', resLegacyLogin.status === 404 || resLegacyLogin.status === 401);
  } catch (err) {
    recordTest('3. Eliminación de backdoors', false, err.message);
  }

  // Test 4: Bloqueo estricto de Path Traversal en archivos JSON
  try {
    // Intentar acceder a un archivo arbitrario con token falso (debe rebotar en 401 o 403)
    const resPathTraversal = await fetch(`${BASE_URL}/api/raw-json?path=../../etc/passwd`);
    recordTest('4.1 Path Traversal bloqueado en raw-json (401 o 403)', resPathTraversal.status === 401 || resPathTraversal.status === 403);
  } catch (err) {
    recordTest('4. Path Traversal bloqueado', false, err.message);
  }

  // Test 5: Protección de configuración y conocimiento del Asistente Lupita
  try {
    const resKbPost = await fetch(`${BASE_URL}/api/chatbot/knowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Hack', content: 'Inyección no autorizada' })
    });
    recordTest('5.1 Bloqueo de adición de conocimiento sin credenciales (401)', resKbPost.status === 401);

    const resKbDelete = await fetch(`${BASE_URL}/api/chatbot/knowledge/kb_1`, {
      method: 'DELETE'
    });
    recordTest('5.2 Bloqueo de eliminación de conocimiento sin credenciales (401)', resKbDelete.status === 401);

    const resSettingsPut = await fetch(`${BASE_URL}/api/chatbot/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false })
    });
    recordTest('5.3 Bloqueo de alteración de configuración de IA sin credenciales (401)', resSettingsPut.status === 401);
  } catch (err) {
    recordTest('5. Protección del Asistente Lupita', false, err.message);
  }

  // Test 6: Funcionamiento del Asistente Público Lupita y Fallback
  try {
    const resChat = await fetch(`${BASE_URL}/api/chatbot/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '¿Cómo presento una denuncia por corrupción?' })
    });
    const chatData = await resChat.json();
    const chatPassed = resChat.status === 200 && chatData.text && chatData.text.length > 20;
    recordTest('6.1 Consulta ciudadana a Lupita responde con información oficial', chatPassed, chatPassed ? '' : JSON.stringify(chatData));

    const resConfig = await fetch(`${BASE_URL}/api/chatbot/config`);
    const configData = await resConfig.json();
    recordTest('6.2 Endpoint público de configuración de Lupita activo', resConfig.status === 200 && Array.isArray(configData.faqs));
  } catch (err) {
    recordTest('6. Asistente Lupita público', false, err.message);
  }

  // Test 7: Verificación de persistencia, copias de respaldo y escrituras atómicas
  try {
    const backupsDir = path.join(process.cwd(), 'data', 'backups');
    const backupsExist = fs.existsSync(backupsDir);
    recordTest('7.1 Carpeta de respaldos automáticos /data/backups/ inicializada', backupsExist);

    const usersRolesFile = path.join(process.cwd(), 'data', 'users_roles.json');
    const rolesFileExist = fs.existsSync(usersRolesFile);
    recordTest('7.2 Archivo protegido /data/users_roles.json inicializado fuera de wwwroot', rolesFileExist);
  } catch (err) {
    recordTest('7. Persistencia y respaldos', false, err.message);
  }

  // Test 8: Módulos públicos existentes responden correctamente
  try {
    const resCanales = await fetch(`${BASE_URL}/api/canales`);
    const dataCanales = await resCanales.json();
    recordTest('8.1 Lectura pública de /api/canales (200 OK con registros)', resCanales.status === 200 && Array.isArray(dataCanales) && dataCanales.length > 0);

    const resDirectorio = await fetch(`${BASE_URL}/api/directorio`);
    const dataDirectorio = await resDirectorio.json();
    recordTest('8.2 Lectura pública de /api/directorio (200 OK con registros)', resDirectorio.status === 200 && Array.isArray(dataDirectorio) && dataDirectorio.length > 0);

    const resTableros = await fetch(`${BASE_URL}/api/tableros`);
    const dataTableros = await resTableros.json();
    recordTest('8.3 Lectura pública de /api/tableros (200 OK con registros)', resTableros.status === 200 && Array.isArray(dataTableros) && dataTableros.length > 0);

    const resRiesgo = await fetch(`${BASE_URL}/api/riesgo`);
    const dataRiesgo = await resRiesgo.json();
    recordTest('8.4 Lectura pública de /api/riesgo (200 OK con registros)', resRiesgo.status === 200 && Array.isArray(dataRiesgo) && dataRiesgo.length > 0);

    const resVehiculos = await fetch(`${BASE_URL}/api/vehiculos`);
    const dataVehiculos = await resVehiculos.json();
    recordTest('8.5 Lectura pública de /api/vehiculos (200 OK con registros)', resVehiculos.status === 200 && Array.isArray(dataVehiculos) && dataVehiculos.length > 0);
  } catch (err) {
    recordTest('8. Módulos públicos', false, err.message);
  }

  // Test 9: Ausencia de secretos y configuración institucional en frontend
  try {
    const resEntraConfig = await fetch(`${BASE_URL}/api/auth/entra-config`);
    const entraConfig = await resEntraConfig.json();
    const noSecretExposed = !entraConfig.clientSecret && !entraConfig.secret && !entraConfig.GEMINI_API_KEY;
    recordTest('9.1 Ningún secreto o clave privada expuesta en endpoint /api/auth/entra-config', noSecretExposed);
  } catch (err) {
    recordTest('9. Protección de secretos', false, err.message);
  }

  // Test 10: Gestión dinámica de usuarios, encriptación PBKDF2 y protección de cuentas base
  try {
    const resLoginAdmin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const adminData = await resLoginAdmin.json();
    const adminToken = adminData.token;

    // 10.1 Crear nuevo usuario dinámico
    const testEmail = 'auditoria_ci@cnc.gob.gt';
    const resCreateUser = await fetch(`${BASE_URL}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        email: testEmail,
        displayName: 'Auditoría Control Interno CNC',
        role: 'data_operator',
        permissions: ['directorio', 'canales'],
        password: 'ControlInterno2026!'
      })
    });
    recordTest('10.1 Creación de nuevo usuario con permisos y encriptación (201 Created)', resCreateUser.status === 201);

    // 10.2 Autenticación con el nuevo usuario
    const resLoginNewUser = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'ControlInterno2026!' })
    });
    const newUserData = await resLoginNewUser.json();
    recordTest('10.2 Autenticación del nuevo usuario con contraseña encriptada (200 OK)', resLoginNewUser.status === 200 && newUserData.user && newUserData.user.email === testEmail);

    // 10.3 Protección de cuentas base seed contra eliminación
    const resDeleteSeed = await fetch(`${BASE_URL}/api/admin/users/apoyogi@cnc.gob.gt`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    recordTest('10.3 Bloqueo de eliminación de cuentas base institucionales protegidas (403 Forbidden)', resDeleteSeed.status === 403);

    // 10.4 Eliminación del usuario creado
    const resDeleteNew = await fetch(`${BASE_URL}/api/admin/users/${testEmail}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    recordTest('10.4 Eliminación autorizada de usuario creado (200 OK)', resDeleteNew.status === 200);
  } catch (err) {
    recordTest('10. Gestión dinámica de usuarios y permisos', false, err.message);
  }

  // Test 11: Arquitectura Híbrida JSON + SQL, Seguridad de Endpoints y Mappers
  try {
    // 11.1 Bloqueo sin autenticación en endpoints de almacenamiento
    const resStorageNoAuth = await fetch(`${BASE_URL}/api/admin/storage/status`);
    recordTest('11.1 Bloqueo de GET /api/admin/storage/status sin autenticación (401)', resStorageNoAuth.status === 401);

    const resInitNoAuth = await fetch(`${BASE_URL}/api/admin/storage/sql/init`, { method: 'POST' });
    recordTest('11.2 Bloqueo de POST /api/admin/storage/sql/init sin autenticación (401)', resInitNoAuth.status === 401);

    const resLoginAdmin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: adminToken } = await resLoginAdmin.json();

    // 11.3 Consulta autorizada de estado de almacenamiento (sin exposición de credenciales SQL)
    const resStatus = await fetch(`${BASE_URL}/api/admin/storage/status`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const statusData = await resStatus.json();
    const rawStatusStr = JSON.stringify(statusData);
    const hasNoSecrets = !rawStatusStr.includes('MYSQL_PASSWORD') && !statusData?.schema?.connection?.password;
    const validStructure = resStatus.status === 200 &&
      statusData?.config?.mode === 'json' &&
      Array.isArray(statusData?.modules) && statusData.modules.length === 6 &&
      Array.isArray(statusData?.schema?.tables) && statusData.schema.tables.length === 21 &&
      hasNoSecrets;
    recordTest('11.3 Consulta autorizada de /api/admin/storage/status sin credenciales expuestas (200 OK)', validStructure);

    // 11.4 Control de permisos: operador sin permiso 'database' recibe 403 Forbidden
    const limitedEmail = 'operador_limitado_sql@cnc.gob.gt';
    await fetch(`${BASE_URL}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
      body: JSON.stringify({
        email: limitedEmail,
        displayName: 'Operador Limitado Test',
        role: 'data_operator',
        modules: ['canales'],
        password: 'TestSqlPermiso2026!'
      })
    });
    const resLoginLimited = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: limitedEmail, password: 'TestSqlPermiso2026!' })
    });
    const { token: limitedToken } = await resLoginLimited.json();

    const resStorageForbidden = await fetch(`${BASE_URL}/api/admin/storage/status`, {
      headers: { 'Authorization': `Bearer ${limitedToken}` }
    });
    recordTest('11.4 Bloqueo a operador sin permiso database en /api/admin/storage/status (403)', resStorageForbidden.status === 403);

    await fetch(`${BASE_URL}/api/admin/users/${limitedEmail}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });

    // 11.5 Rechazo controlado de modo SQL cuando no hay servidor MySQL activo + raw-json autorizado vs traversal
    const resEnableSqlWithoutDb = await fetch(`${BASE_URL}/api/admin/storage/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
      body: JSON.stringify({ mode: 'sql' })
    });
    recordTest('11.5 Rechazo controlado al activar modo SQL sin tablas/conexión activa (400)', resEnableSqlWithoutDb.status === 400);

    const resRawOk = await fetch(`${BASE_URL}/api/raw-json?path=${encodeURIComponent('/data_portal.json')}`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const resRawTraversal = await fetch(`${BASE_URL}/api/raw-json?path=${encodeURIComponent('../../package.json')}`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    recordTest('11.6 Editor JSON autorizado funciona en lista blanca (200) y bloquea traversal (403)', resRawOk.status === 200 && resRawTraversal.status === 403);

    // 11.7 Validación de DDL SQL y mappers fieles a los archivos JSON reales
    const { parseSchemaStatements } = await import('./db/schemaInit.js');
    const { mapCanalRowToJson, mapDirectorioRowToJson, mapRiesgoInstRowToJson, mapVehiculoRowToJson } = await import('./db/sqlRepository.js');
    const sqlRaw = fs.readFileSync(path.join(process.cwd(), 'sql', '01_schema_mysql.sql'), 'utf8');
    const stmts = parseSchemaStatements(sqlRaw);

    const canalMapped = mapCanalRowToJson({
      id: 1, institucion: 'MAGA', tipo: 'Ministerios', canales: 4,
      correo: 'a@maga.gob.gt', telefono: '2354-4125', formulario: 'https://x',
      tipocom: 'Escrita', otro: '', direccion: 'Z13', ubicacion: 'Z13', horario: '8-16',
      protocolo_actuacion: 1
    });
    const dirMapped = mapDirectorioRowToJson(
      { id: 1, nombre_institucion: 'VICE', siglas: 'VICE', solicitud_en_linea: 1, informacion_publica_oficio: 1, latitud: 14.6, longitud: -90.5 },
      [{ tipo_enlace: 'solicitud', url: 'https://s1' }, { tipo_enlace: 'oficio', url: 'https://o1' }]
    );
    const riesgoMapped = mapRiesgoInstRowToJson({
      id: 1, siglas: 'MAGA', nombre: 'MAGA', sector: 'Ministerios', estado: 'cumple', nivel: 'Avanzado',
      check_identificacion: 1, check_analisis: 1, check_presentacion: 1, buenas_practicas: 0, verificacion_cgc: '', fecha_actualizacion: '2026-05-29'
    });
    const vehMapped = mapVehiculoRowToJson(
      { id: 101, plate: 'O-123ABC', iscv_moroso: 1, multas: 2 },
      [{ fecha: '2025-01-01', status: 'Activo', multas: 0, iscv_moroso: 0 }]
    );

    const mappersOk = stmts.length === 18 &&
      canalMapped['Protocolo de actuación'] === true &&
      dirMapped.enlaces_solicitud[0] === 'https://s1' &&
      dirMapped.enlaces_oficio[0] === 'https://o1' &&
      riesgoMapped.checks.identificacion === true &&
      vehMapped.iscvMoroso === true &&
      vehMapped.history.length === 1;
    recordTest('11.7 Script DDL (18 tablas) y mappers SQL<->JSON validados sin pérdida de campos', mappersOk);

    // 11.8 Endpoint seguro de guía de instalación y script SQL en módulo de almacenamiento
    const resAssetsNoAuth = await fetch(`${BASE_URL}/api/admin/storage/install-assets`);
    const resAssetsAuth = await fetch(`${BASE_URL}/api/admin/storage/install-assets`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const assetsData = await resAssetsAuth.json().catch(() => ({}));
    const assetsOk = resAssetsNoAuth.status === 401 &&
      resAssetsAuth.status === 200 &&
      assetsData.success === true &&
      assetsData.tableCount === 18 &&
      typeof assetsData.sqlScript === 'string' &&
      assetsData.sqlScript.includes('CREATE TABLE IF NOT EXISTS `pia_canales_integridad`') &&
      typeof assetsData.sqlSeedScript === 'string' &&
      assetsData.sqlSeedScript.includes('pia_modules_ui_kpis') &&
      typeof assetsData.envTemplate === 'string' &&
      assetsData.envTemplate.includes('PIA_STORAGE_MODE=json') &&
      !assetsData.envTemplate.includes('MYSQL_PASSWORD=CONTRASEÑA_REAL') &&
      typeof assetsData.deployPs1 === 'string' &&
      assetsData.deployPs1.includes('PIA_DATA_DIR') &&
      typeof assetsData.deployLinuxSh === 'string' &&
      assetsData.deployLinuxSh.includes('init_pia_config.js') &&
      typeof assetsData.webConfig === 'string' &&
      assetsData.webConfig.includes('ReverseProxyToNodeService') &&
      typeof assetsData.guideMarkdown === 'string' &&
      assetsData.guideMarkdown.includes('URL Rewrite') &&
      typeof assetsData.migrateScript === 'string' &&
      assetsData.migrateScript.includes('FIVE_JSON_MODULES') &&
      typeof assetsData.initConfigScript === 'string' &&
      assetsData.initConfigScript.includes('runInitialConfigSetup');
    recordTest('11.8 Guía de instalación, scripts (SQL 18 tablas, semilla, init_pia_config, migración CLI, PowerShell, Linux, web.config) servidos de forma segura (200 / 401)', assetsOk);

    // 11.9 Scripts CLI (admin/scripts/*): bloqueados en web público y validación masiva + check inicial
    const resCliPublic = await fetch(`${BASE_URL}/admin/scripts/migrate_json_to_sql.js`);
    const resInitCliPublic = await fetch(`${BASE_URL}/admin/scripts/init_pia_config.js`);
    const { runBulkJsonToSqlMigration } = await import('./admin/scripts/migrate_json_to_sql.js');
    const { runInitialConfigSetup } = await import('./admin/scripts/init_pia_config.js');
    const dryRunRes = await runBulkJsonToSqlMigration({
      dryRun: true,
      quiet: true,
      logDir: null
    });
    const initCheckRes = await runInitialConfigSetup({
      checkOnly: true,
      quiet: true
    });
    const cliMigrationOk = resCliPublic.status === 403 &&
      resInitCliPublic.status === 403 &&
      dryRunRes.success === true &&
      dryRunRes.modules.length === 5 &&
      dryRunRes.summary.errors === 0 &&
      dryRunRes.summary.validated > 0 &&
      Array.isArray(dryRunRes.recordLogs) &&
      dryRunRes.recordLogs.length === dryRunRes.summary.totalSource &&
      initCheckRes.success === true;
    recordTest('11.9 Scripts CLI admin/scripts protegidos (403), validación masiva de los 5 JSON y check de configuración inicial OK', cliMigrationOk);

    // 11.10 Módulo admin/database-manager.js: protegido en HTTP público (403), endpoints seguros sin credenciales y validación .env
    const resDbManagerPublic = await fetch(`${BASE_URL}/admin/database-manager.js`);
    const resConnNoAuth = await fetch(`${BASE_URL}/api/admin/storage/connection`);
    const resConnAuth = await fetch(`${BASE_URL}/api/admin/storage/connection`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const connData = await resConnAuth.json().catch(() => ({}));
    const resReloadNoAuth = await fetch(`${BASE_URL}/api/admin/storage/sql/reload-env`, { method: 'POST' });
    const resReloadAuth = await fetch(`${BASE_URL}/api/admin/storage/sql/reload-env`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const reloadData = await resReloadAuth.json().catch(() => ({}));

    const { validateMysqlEnvConfig, getSanitizedConnectionConfig } = await import('./admin/database-manager.js');
    const validSample = validateMysqlEnvConfig({
      host: '127.0.0.1',
      port: 3306,
      user: 'pia_app_user',
      password: 'secret_value',
      database: 'pia_db',
      sslEnabled: false,
      connectionLimit: 10
    });
    const invalidSample = validateMysqlEnvConfig({
      host: '',
      port: 99999,
      user: '',
      database: 'pia-db;DROP',
      connectionLimit: 0
    });
    const sanitizedCfg = getSanitizedConnectionConfig();
    const dbManagerRaw = JSON.stringify({ connData, reloadData, sanitizedCfg });
    const dbManagerOk = resDbManagerPublic.status === 403 &&
      resConnNoAuth.status === 401 &&
      resConnAuth.status === 200 &&
      connData.success === true &&
      resReloadNoAuth.status === 401 &&
      resReloadAuth.status === 200 &&
      reloadData.success === true &&
      validSample.valid === true &&
      invalidSample.valid === false &&
      invalidSample.errors.length >= 4 &&
      !dbManagerRaw.includes('MYSQL_PASSWORD') &&
      !dbManagerRaw.includes('secret_value') &&
      !connData?.connection?.password &&
      !connData?.envConfig?.connection?.password;
    recordTest('11.10 Módulo admin/database-manager.js protegido (403), endpoints .env seguros (200/401) y validación sin exponer secretos', dbManagerOk);
  } catch (err) {
    recordTest('11. Arquitectura Híbrida JSON + SQL', false, err.message);
  }

  // Test 12: Configuración de Visibilidad Pública de Canales por la Integridad (Protocolos y Dashboard CNC)
  try {
    const resPubCfg = await fetch(`${BASE_URL}/api/canales/config`);
    const pubCfg = await resPubCfg.json().catch(() => ({}));
    const pubCfgOk = resPubCfg.status === 200 &&
      typeof pubCfg.showProtocolos === 'boolean' &&
      typeof pubCfg.showDashboardCnc === 'boolean';
    recordTest('12.1 Consulta pública GET /api/canales/config retorna banderas booleanas seguras (200)', pubCfgOk);

    const resAdminCfgNoAuth = await fetch(`${BASE_URL}/api/admin/canales/config`);
    const resPutCfgNoAuth = await fetch(`${BASE_URL}/api/admin/canales/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ showProtocolos: true })
    });
    recordTest('12.2 Bloqueo sin autenticación en GET/PUT /api/admin/canales/config (401)', resAdminCfgNoAuth.status === 401 && resPutCfgNoAuth.status === 401);

    const resLoginAdminCfg = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: cfgAdminToken } = await resLoginAdminCfg.json();

    const resBadType = await fetch(`${BASE_URL}/api/admin/canales/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfgAdminToken}` },
      body: JSON.stringify({ showProtocolos: 'yes' })
    });
    recordTest('12.3 Validación estricta de tipos booleanos en PUT /api/admin/canales/config (400)', resBadType.status === 400);

    const initialProt = Boolean(pubCfg.showProtocolos);
    const initialDash = Boolean(pubCfg.showDashboardCnc);

    const resEnable = await fetch(`${BASE_URL}/api/admin/canales/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfgAdminToken}` },
      body: JSON.stringify({ showProtocolos: true, showDashboardCnc: true })
    });
    const enableData = await resEnable.json().catch(() => ({}));
    const resPubAfter = await fetch(`${BASE_URL}/api/canales/config`);
    const pubAfter = await resPubAfter.json().catch(() => ({}));

    // Restaurar estado original
    await fetch(`${BASE_URL}/api/admin/canales/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfgAdminToken}` },
      body: JSON.stringify({ showProtocolos: initialProt, showDashboardCnc: initialDash })
    });

    const toggleOk = resEnable.status === 200 &&
      enableData.success === true &&
      pubAfter.showProtocolos === true &&
      pubAfter.showDashboardCnc === true;
    recordTest('12.4 Activación y restauración segura de Protocolos y Dashboard CNC desde Admin API (200)', toggleOk);
  } catch (err) {
    recordTest('12. Configuración de Visibilidad de Canales', false, err.message);
  }

  // Test 13: Métricas Dinámicas del Portal Principal (CRUD, íconos, texto inferior y carrusel)
  try {
    const resPubMetrics = await fetch(`${BASE_URL}/api/portal/metricas`);
    const pubMetrics = await resPubMetrics.json().catch(() => ({}));
    const pubMetricsOk = resPubMetrics.status === 200 &&
      Array.isArray(pubMetrics.metricas) &&
      pubMetrics.metricas.length >= 4 &&
      typeof pubMetrics.carouselActive === 'boolean';
    recordTest('13.1 Consulta pública GET /api/portal/metricas retorna arreglo normalizado de métricas (200)', pubMetricsOk);

    const resAdminGetNoAuth = await fetch(`${BASE_URL}/api/admin/portal/metricas`);
    const resAdminPostNoAuth = await fetch(`${BASE_URL}/api/admin/portal/metricas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ valor: 10, titulo: 'Test', icono: 'fas fa-star' })
    });
    const resAdminPutNoAuth = await fetch(`${BASE_URL}/api/admin/portal/metricas/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ valor: 99 })
    });
    const resAdminDelNoAuth = await fetch(`${BASE_URL}/api/admin/portal/metricas/1`, { method: 'DELETE' });
    recordTest(
      '13.2 Bloqueo sin autenticación en GET/POST/PUT/DELETE /api/admin/portal/metricas (401)',
      resAdminGetNoAuth.status === 401 &&
      resAdminPostNoAuth.status === 401 &&
      resAdminPutNoAuth.status === 401 &&
      resAdminDelNoAuth.status === 401
    );

    const resLoginPortal = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: portalToken } = await resLoginPortal.json();

    const resBadMetric = await fetch(`${BASE_URL}/api/admin/portal/metricas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${portalToken}` },
      body: JSON.stringify({ valor: -5, titulo: 'A', icono: 'bad<script>icon' })
    });
    recordTest('13.3 Validación estricta de valor numérico e ícono FontAwesome en POST /api/admin/portal/metricas (400)', resBadMetric.status === 400);

    // Crear 5ta métrica para validar activación automática de carrusel (>4), editar su ícono y texto inferior, y eliminarla
    const resCreateMetric = await fetch(`${BASE_URL}/api/admin/portal/metricas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${portalToken}` },
      body: JSON.stringify({
        valor: 120,
        sufijo: '+',
        titulo: 'Capacitaciones Institucionales',
        descripcion: 'Talleres realizados en prevención',
        icono: 'fas fa-award',
        activo: true
      })
    });
    const createdData = await resCreateMetric.json().catch(() => ({}));
    const newId = createdData?.metric?.id;

    const resUpdateMetric = newId ? await fetch(`${BASE_URL}/api/admin/portal/metricas/${newId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${portalToken}` },
      body: JSON.stringify({
        valor: 135,
        descripcion: 'Servidores públicos capacitados en integridad',
        icono: 'fas fa-shield-alt'
      })
    }) : null;
    const updatedData = resUpdateMetric ? await resUpdateMetric.json().catch(() => ({})) : {};

    const resPubCarousel = await fetch(`${BASE_URL}/api/portal/metricas`);
    const pubCarousel = await resPubCarousel.json().catch(() => ({}));

    const resDeleteMetric = newId ? await fetch(`${BASE_URL}/api/admin/portal/metricas/${newId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${portalToken}` }
    }) : null;

    const crudPortalOk = resCreateMetric.status === 201 &&
      Boolean(newId) &&
      resUpdateMetric?.status === 200 &&
      updatedData?.metric?.valor === 135 &&
      updatedData?.metric?.icono === 'fas fa-shield-alt' &&
      updatedData?.metric?.descripcion === 'Servidores públicos capacitados en integridad' &&
      pubCarousel.carouselActive === true &&
      pubCarousel.totalActivas >= 5 &&
      resDeleteMetric?.status === 200;

    recordTest('13.4 Creación, edición (valor, texto inferior e ícono), activación de carrusel (>4) y eliminación de métrica del portal (201/200)', crudPortalOk);
  } catch (err) {
    recordTest('13. Métricas Dinámicas del Portal Principal', false, err.message);
  }

  // Test 14: KPIs e Imágenes de Fondo por Módulo + Portal (RBAC, validación de archivos binarios, URLs y CRUD)
  try {
    const resPubUi = await fetch(`${BASE_URL}/api/ui/directorio`);
    const pubUiData = await resPubUi.json().catch(() => ({}));
    const pubUiOk = resPubUi.status === 200 &&
      pubUiData.module === 'directorio' &&
      Array.isArray(pubUiData.kpis) &&
      pubUiData.kpis.length >= 1 &&
      Array.isArray(pubUiData.backgrounds) &&
      pubUiData.backgrounds.length >= 1 &&
      typeof pubUiData.carouselActive === 'boolean';
    recordTest('14.1 Consulta pública GET /api/ui/:module retorna KPIs y fondos normalizados (200)', pubUiOk);

    const resUiNoAuthGet = await fetch(`${BASE_URL}/api/admin/ui/directorio`);
    const resUiNoAuthPost = await fetch(`${BASE_URL}/api/admin/ui/directorio/kpis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titulo: 'Sin Auth', valor: '10', icono: 'fas fa-star' })
    });
    const resUiNoAuthBg = await fetch(`${BASE_URL}/api/admin/ui/directorio/backgrounds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: '/img/wallpaperdirectorio.jpg', titulo: 'Sin Auth' })
    });
    const resUiNoAuthUpload = await fetch(`${BASE_URL}/api/admin/ui/backgrounds/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: 'x.png', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' })
    });
    recordTest(
      '14.2 Bloqueo sin autenticación en endpoints admin de KPIs, fondos y carga de imágenes (401)',
      resUiNoAuthGet.status === 401 &&
      resUiNoAuthPost.status === 401 &&
      resUiNoAuthBg.status === 401 &&
      resUiNoAuthUpload.status === 401
    );

    const resLoginUi = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: uiToken } = await resLoginUi.json();

    // Rechazar SVG / firma mágica falsa / javascript: URL / path traversal
    const svgBase64 = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
    const resSvgUpload = await fetch(`${BASE_URL}/api/admin/ui/backgrounds/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${uiToken}` },
      body: JSON.stringify({ filename: 'xss.svg', dataUrl: `data:image/svg+xml;base64,${svgBase64}` })
    });
    const fakePngBase64 = Buffer.from('NOT_A_REAL_PNG_FILE').toString('base64');
    const resFakeMagicUpload = await fetch(`${BASE_URL}/api/admin/ui/backgrounds/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${uiToken}` },
      body: JSON.stringify({ filename: 'fake.png', dataUrl: `data:image/png;base64,${fakePngBase64}` })
    });
    const resBadBgUrl = await fetch(`${BASE_URL}/api/admin/ui/portal/backgrounds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${uiToken}` },
      body: JSON.stringify({ url: 'javascript:alert(1)', titulo: 'Bad XSS' })
    });
    const resTraversalDel = await fetch(`${BASE_URL}/api/admin/ui/backgrounds/upload/..%2F..%2Fserver.js`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${uiToken}` }
    });
    recordTest(
      '14.3 Rechazo estricto de SVG, firma mágica inválida, URL insegura y Path Traversal en fondos (400)',
      resSvgUpload.status === 400 &&
      resFakeMagicUpload.status === 400 &&
      resBadBgUrl.status === 400 &&
      resTraversalDel.status === 400
    );

    // Flujo completo autenticado: subir PNG válido 1x1 -> agregar fondo -> agregar KPI en vehiculos (4 KPIs => carouselActive true) -> actualizar -> eliminar y limpiar
    const valid1x1PngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const resUploadPng = await fetch(`${BASE_URL}/api/admin/ui/backgrounds/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${uiToken}` },
      body: JSON.stringify({ filename: 'test_ui_bg.png', dataUrl: `data:image/png;base64,${valid1x1PngBase64}` })
    });
    const uploadedBg = await resUploadPng.json().catch(() => ({}));
    const uploadedFilename = uploadedBg?.filename;
    const uploadedUrl = uploadedBg?.url;

    const resAddBg = uploadedUrl ? await fetch(`${BASE_URL}/api/admin/ui/vehiculos/backgrounds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${uiToken}` },
      body: JSON.stringify({ url: uploadedUrl, titulo: 'Fondo Prueba QA', activo: true })
    }) : null;
    const addedBg = resAddBg ? await resAddBg.json().catch(() => ({})) : {};
    const addedBgId = addedBg?.background?.id;

    const resAddKpi = await fetch(`${BASE_URL}/api/admin/ui/vehiculos/kpis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${uiToken}` },
      body: JSON.stringify({
        modoValor: 'manual',
        valor: '98',
        sufijo: '%',
        titulo: 'Cumplimiento QA',
        descripcion: 'Indicador de prueba agregado dinámicamente',
        icono: 'fas fa-car',
        activo: true
      })
    });
    const addedKpiData = await resAddKpi.json().catch(() => ({}));
    const addedKpiId = addedKpiData?.kpi?.id;

    const resEditKpi = addedKpiId ? await fetch(`${BASE_URL}/api/admin/ui/vehiculos/kpis/${addedKpiId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${uiToken}` },
      body: JSON.stringify({
        titulo: 'Cumplimiento QA Editado',
        icono: 'fas fa-shield-alt',
        descripcion: 'Texto actualizado en módulo'
      })
    }) : null;
    const editedKpiData = resEditKpi ? await resEditKpi.json().catch(() => ({})) : {};

    const resCheckVehPub = await fetch(`${BASE_URL}/api/ui/vehiculos`);
    const vehPubData = await resCheckVehPub.json().catch(() => ({}));

    // Limpieza completa de artefactos de prueba
    const resDelKpi = addedKpiId ? await fetch(`${BASE_URL}/api/admin/ui/vehiculos/kpis/${addedKpiId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${uiToken}` }
    }) : null;
    const resDelBg = addedBgId ? await fetch(`${BASE_URL}/api/admin/ui/vehiculos/backgrounds/${addedBgId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${uiToken}` }
    }) : null;
    const resDelFile = uploadedFilename ? await fetch(`${BASE_URL}/api/admin/ui/backgrounds/upload/${encodeURIComponent(uploadedFilename)}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${uiToken}` }
    }) : null;

    const fullModuleUiOk = resUploadPng.status === 201 &&
      Boolean(uploadedUrl) &&
      resAddBg?.status === 201 &&
      resAddKpi.status === 201 &&
      resEditKpi?.status === 200 &&
      editedKpiData?.kpi?.titulo === 'Cumplimiento QA Editado' &&
      vehPubData.backgrounds?.some(b => b.url === uploadedUrl) &&
      vehPubData.kpis?.some(k => k.titulo === 'Cumplimiento QA Editado') &&
      resDelKpi?.status === 200 &&
      resDelBg?.status === 200 &&
      resDelFile?.status === 200;

    recordTest('14.4 Subida PNG segura, alta/consulta de fondo por módulo y CRUD completo de KPIs por módulo con limpieza (201/200)', fullModuleUiOk);
  } catch (err) {
    recordTest('14. KPIs e Imágenes de Fondo por Módulo + Portal', false, err.message);
  }

  // Test 15: Administración de textos estáticos del portal principal (RBAC, XSS/validación, ETag OCC, persistencia y reset)
  try {
    const resPubTexts = await fetch(`${BASE_URL}/api/portal/texts`);
    const pubTextsData = await resPubTexts.json().catch(() => ({}));
    const pubTextsOk = resPubTexts.status === 200 &&
      pubTextsData.success === true &&
      pubTextsData.texts &&
      typeof pubTextsData.texts['hero.title_highlight'] === 'string' &&
      typeof pubTextsData.texts['footer.copyright'] === 'string';
    recordTest('15.1 Consulta pública GET /api/portal/texts retorna catálogo normalizado (200)', pubTextsOk);

    const resTextsNoAuthGet = await fetch(`${BASE_URL}/api/admin/portal/texts`);
    const resTextsNoAuthPut = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates: { 'hero.title_prefix': 'Portal' } })
    });
    const resTextsNoAuthReset = await fetch(`${BASE_URL}/api/admin/portal/texts/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'all' })
    });
    recordTest(
      '15.2 Bloqueo sin autenticación en GET/PUT /api/admin/portal/texts y POST /reset (401)',
      resTextsNoAuthGet.status === 401 &&
      resTextsNoAuthPut.status === 401 &&
      resTextsNoAuthReset.status === 401
    );

    const resLoginTextsAdmin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: textsAdminToken } = await resLoginTextsAdmin.json();

    // Operador sin permiso 'portal' recibe 403 Forbidden
    const restrictedTextsEmail = 'operador_sin_portal_textos@cnc.gob.gt';
    await fetch(`${BASE_URL}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${textsAdminToken}` },
      body: JSON.stringify({
        email: restrictedTextsEmail,
        displayName: 'Operador Sin Portal Test',
        role: 'data_operator',
        modules: ['canales'],
        password: 'TestPortalTexts2026!'
      })
    });
    const resLoginRestricted = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: restrictedTextsEmail, password: 'TestPortalTexts2026!' })
    });
    const { token: restrictedTextsToken } = await resLoginRestricted.json();

    const resRestrictedGet = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
      headers: { 'Authorization': `Bearer ${restrictedTextsToken}` }
    });
    const resRestrictedPut = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${restrictedTextsToken}` },
      body: JSON.stringify({ updates: { 'hero.title_prefix': 'Prueba' } })
    });
    const resRestrictedReset = await fetch(`${BASE_URL}/api/admin/portal/texts/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${restrictedTextsToken}` },
      body: JSON.stringify({ scope: 'key', key: 'hero.title_prefix' })
    });

    await fetch(`${BASE_URL}/api/admin/users/${encodeURIComponent(restrictedTextsEmail)}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${textsAdminToken}` }
    });

    recordTest(
      '15.3 Operador sin permiso "portal" bloqueado en endpoints admin de textos (403 Forbidden)',
      resRestrictedGet.status === 403 &&
      resRestrictedPut.status === 403 &&
      resRestrictedReset.status === 403
    );

    // Validación estricta de claves desconocidas, HTML/script, javascript: y vacío
    const resBadScript = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${textsAdminToken}` },
      body: JSON.stringify({ updates: { 'hero.subtitle': '<script>alert(1)</script>' } })
    });
    const resBadImg = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${textsAdminToken}` },
      body: JSON.stringify({ updates: { 'hero.subtitle': '<img src=x onerror=alert(1)>' } })
    });
    const resBadJsProto = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${textsAdminToken}` },
      body: JSON.stringify({ updates: { 'hero.subtitle': 'javascript:alert(1)' } })
    });
    const resBadKey = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${textsAdminToken}` },
      body: JSON.stringify({ updates: { 'clave.inexistente': 'Valor' } })
    });
    const resBadEmpty = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${textsAdminToken}` },
      body: JSON.stringify({ updates: { 'hero.title_prefix': '   ' } })
    });
    recordTest(
      '15.4 Rechazo estricto de HTML/script, javascript:, clave fuera de catálogo y valor vacío (400)',
      resBadScript.status === 400 &&
      resBadImg.status === 400 &&
      resBadJsProto.status === 400 &&
      resBadKey.status === 400 &&
      resBadEmpty.status === 400
    );

    // Flujo completo: respaldar overrides previos, obtener ETag, probar 409 con ETag obsoleto, actualizar texto, verificar en GET admin + GET público, probar reset y restaurar overrides previos
    const resSnapBeforePortal = await fetch(`${BASE_URL}/api/admin/texts/export-bundle`, {
      headers: { 'Authorization': `Bearer ${textsAdminToken}` }
    });
    const snapBeforePortalData = await resSnapBeforePortal.json().catch(() => ({}));
    const savedPortalSnapshot = snapBeforePortalData.modules?.portal || { overrides: {} };

    let fullTextsFlowOk = false;
    try {
      const resAdminGetTexts = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
        headers: { 'Authorization': `Bearer ${textsAdminToken}` }
      });
      const validEtag = resAdminGetTexts.headers.get('ETag');
      const adminTextsData = await resAdminGetTexts.json().catch(() => ({}));

      const resStaleEtag = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${textsAdminToken}`,
          'If-Match': `"${'0'.repeat(64)}"`
        },
        body: JSON.stringify({ updates: { 'hero.eyebrow': 'Prueba conflicto ETag' } })
      });

      const testEyebrowValue = 'Transparencia Activa — Guatemala QA 2026';
      const resSaveText = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${textsAdminToken}`,
          ...(validEtag ? { 'If-Match': validEtag } : {})
        },
        body: JSON.stringify({ updates: { 'hero.eyebrow': testEyebrowValue } })
      });
      const saveTextData = await resSaveText.json().catch(() => ({}));

      const resPubAfterSave = await fetch(`${BASE_URL}/api/portal/texts`);
      const pubAfterSave = await resPubAfterSave.json().catch(() => ({}));

      const resAdminAfterSave = await fetch(`${BASE_URL}/api/admin/portal/texts`, {
        headers: { 'Authorization': `Bearer ${textsAdminToken}` }
      });
      const adminAfterSave = await resAdminAfterSave.json().catch(() => ({}));

      const resResetAll = await fetch(`${BASE_URL}/api/admin/portal/texts/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${textsAdminToken}` },
        body: JSON.stringify({ scope: 'all' })
      });
      const resetAllData = await resResetAll.json().catch(() => ({}));

      const resPubAfterReset = await fetch(`${BASE_URL}/api/portal/texts`);
      const pubAfterReset = await resPubAfterReset.json().catch(() => ({}));

      fullTextsFlowOk = resAdminGetTexts.status === 200 &&
        Array.isArray(adminTextsData.items) &&
        adminTextsData.items.length >= 100 &&
        resStaleEtag.status === 409 &&
        resSaveText.status === 200 &&
        saveTextData.success === true &&
        pubAfterSave.texts?.['hero.eyebrow'] === testEyebrowValue &&
        adminAfterSave.texts?.['hero.eyebrow'] === testEyebrowValue &&
        resResetAll.status === 200 &&
        resetAllData.stats?.modified === 0 &&
        pubAfterReset.modifiedKeys?.length === 0;
    } finally {
      // Restaurar las ediciones reales previas del portal para preservar cambios editoriales
      if (resSnapBeforePortal.status === 200) {
        const resRestorePortal = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${textsAdminToken}` },
          body: JSON.stringify({ mode: 'replace', modules: { portal: savedPortalSnapshot } })
        });
        if (resRestorePortal.status !== 200) {
          fullTextsFlowOk = false;
        }
      }
    }

    recordTest('15.5 Control de concurrencia ETag (409), guardado, reflejo público, reset y preservación (200)', fullTextsFlowOk);
  } catch (err) {
    recordTest('15. Administración de textos estáticos del portal principal', false, err.message);
  }

  // Test 16: Administración de textos estáticos por módulo (directorio, tableros, canales, riesgo)
  try {
    const modSamples = [
      { mod: 'directorio', sampleKey: 'hero.eyebrow', sampleVal: 'Directorio QA 2026' },
      { mod: 'tableros', sampleKey: 'hero.eyebrow', sampleVal: 'Tableros QA 2026' },
      { mod: 'canales', sampleKey: 'hero.eyebrow', sampleVal: 'Canales QA 2026' },
      { mod: 'riesgo', sampleKey: 'hero.eyebrow', sampleVal: 'Riesgo QA 2026' }
    ];

    let allPublicOk = true;
    for (const { mod, sampleKey } of modSamples) {
      const r = await fetch(`${BASE_URL}/api/module-texts/${mod}`);
      const d = await r.json().catch(() => ({}));
      if (r.status !== 200 || d.success !== true || d.module !== mod || typeof d.texts?.[sampleKey] !== 'string') {
        allPublicOk = false;
      }
    }
    const rBadMod = await fetch(`${BASE_URL}/api/module-texts/inexistente`);
    recordTest('16.1 Consulta pública GET /api/module-texts/:module válida para los 4 módulos y 404 en inválido', allPublicOk && rBadMod.status === 404);

    // 16.2 Bloqueo 401 sin autenticación
    const rNoAuthCat = await fetch(`${BASE_URL}/api/admin/module-texts/catalog`);
    const rNoAuthGet = await fetch(`${BASE_URL}/api/admin/module-texts/directorio`);
    const rNoAuthPut = await fetch(`${BASE_URL}/api/admin/module-texts/canales`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates: { 'hero.eyebrow': 'Prueba' } })
    });
    const rNoAuthReset = await fetch(`${BASE_URL}/api/admin/module-texts/riesgo/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'all' })
    });
    recordTest(
      '16.2 Bloqueo sin autenticación en endpoints admin de textos por módulo (401)',
      rNoAuthCat.status === 401 && rNoAuthGet.status === 401 && rNoAuthPut.status === 401 && rNoAuthReset.status === 401
    );

    const resLoginModAdmin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: modAdminToken } = await resLoginModAdmin.json();

    // 16.3 RBAC por módulo: operador restringido solo a ['directorio'] bloqueado en tableros/canales/riesgo
    const restrictedModEmail = 'operador_solo_directorio_textos@cnc.gob.gt';
    await fetch(`${BASE_URL}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${modAdminToken}` },
      body: JSON.stringify({
        email: restrictedModEmail,
        displayName: 'Operador Solo Directorio Test',
        role: 'data_operator',
        modules: ['directorio'],
        password: 'TestModTexts2026!'
      })
    });
    const resLoginModRestricted = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: restrictedModEmail, password: 'TestModTexts2026!' })
    });
    const { token: restrictedModToken } = await resLoginModRestricted.json();

    const rCatRestricted = await fetch(`${BASE_URL}/api/admin/module-texts/catalog`, {
      headers: { 'Authorization': `Bearer ${restrictedModToken}` }
    });
    const dCatRestricted = await rCatRestricted.json().catch(() => ({}));
    const rAllowDir = await fetch(`${BASE_URL}/api/admin/module-texts/directorio`, {
      headers: { 'Authorization': `Bearer ${restrictedModToken}` }
    });
    const rDenyTab = await fetch(`${BASE_URL}/api/admin/module-texts/tableros`, {
      headers: { 'Authorization': `Bearer ${restrictedModToken}` }
    });
    const rDenyCan = await fetch(`${BASE_URL}/api/admin/module-texts/canales`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${restrictedModToken}` },
      body: JSON.stringify({ updates: { 'hero.eyebrow': 'No autorizado' } })
    });
    const rDenyRie = await fetch(`${BASE_URL}/api/admin/module-texts/riesgo/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${restrictedModToken}` },
      body: JSON.stringify({ scope: 'all' })
    });

    await fetch(`${BASE_URL}/api/admin/users/${encodeURIComponent(restrictedModEmail)}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${modAdminToken}` }
    });

    const catRestrictedOk = rCatRestricted.status === 200 &&
      Array.isArray(dCatRestricted.modules) &&
      dCatRestricted.modules.length === 1 &&
      dCatRestricted.modules[0].key === 'directorio';

    recordTest(
      '16.3 RBAC granular por módulo: operador con permiso únicamente en directorio bloqueado en los otros 3 (403)',
      catRestrictedOk && rAllowDir.status === 200 && rDenyTab.status === 403 && rDenyCan.status === 403 && rDenyRie.status === 403
    );

    // 16.4 Validación estricta XSS / HTML / clave inválida / vacío
    const rModScript = await fetch(`${BASE_URL}/api/admin/module-texts/tableros`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${modAdminToken}` },
      body: JSON.stringify({ updates: { 'hero.sub': '<script>alert(1)</script>' } })
    });
    const rModJs = await fetch(`${BASE_URL}/api/admin/module-texts/canales`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${modAdminToken}` },
      body: JSON.stringify({ updates: { 'hero.sub': 'javascript:void(0)' } })
    });
    const rModUnknownKey = await fetch(`${BASE_URL}/api/admin/module-texts/riesgo`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${modAdminToken}` },
      body: JSON.stringify({ updates: { 'clave.no.existe': 'Valor' } })
    });
    const rModEmpty = await fetch(`${BASE_URL}/api/admin/module-texts/directorio`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${modAdminToken}` },
      body: JSON.stringify({ updates: { 'hero.eyebrow': '   ' } })
    });
    recordTest(
      '16.4 Rechazo estricto de script, javascript:, clave inválida y texto vacío en textos por módulo (400)',
      rModScript.status === 400 && rModJs.status === 400 && rModUnknownKey.status === 400 && rModEmpty.status === 400
    );

    // 16.5 Respaldo previo, ETag OCC (409), guardado PUT, reflejo público GET, reset y restauración fiel en los 4 módulos
    const resSnapBeforeMods = await fetch(`${BASE_URL}/api/admin/texts/export-bundle`, {
      headers: { 'Authorization': `Bearer ${modAdminToken}` }
    });
    const snapBeforeModsData = await resSnapBeforeMods.json().catch(() => ({}));
    const savedModsSnapshot = {
      directorio: snapBeforeModsData.modules?.directorio || { overrides: {} },
      tableros: snapBeforeModsData.modules?.tableros || { overrides: {} },
      canales: snapBeforeModsData.modules?.canales || { overrides: {} },
      riesgo: snapBeforeModsData.modules?.riesgo || { overrides: {} }
    };

    let allFlowsOk = true;
    try {
      for (const { mod, sampleKey, sampleVal } of modSamples) {
        const rGet = await fetch(`${BASE_URL}/api/admin/module-texts/${mod}`, {
          headers: { 'Authorization': `Bearer ${modAdminToken}` }
        });
        const etag = rGet.headers.get('ETag');
        const getData = await rGet.json().catch(() => ({}));

        const rStale = await fetch(`${BASE_URL}/api/admin/module-texts/${mod}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${modAdminToken}`,
            'If-Match': `"${'0'.repeat(64)}"`
          },
          body: JSON.stringify({ updates: { [sampleKey]: 'Conflicto QA' } })
        });

        const rPut = await fetch(`${BASE_URL}/api/admin/module-texts/${mod}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${modAdminToken}`,
            ...(etag ? { 'If-Match': etag } : {})
          },
          body: JSON.stringify({ updates: { [sampleKey]: sampleVal } })
        });
        const putData = await rPut.json().catch(() => ({}));

        const rPub = await fetch(`${BASE_URL}/api/module-texts/${mod}`);
        const pubData = await rPub.json().catch(() => ({}));

        const rReset = await fetch(`${BASE_URL}/api/admin/module-texts/${mod}/reset`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${modAdminToken}` },
          body: JSON.stringify({ scope: 'all' })
        });
        const resetData = await rReset.json().catch(() => ({}));

        const rPubAfterReset = await fetch(`${BASE_URL}/api/module-texts/${mod}`);
        const pubAfterResetData = await rPubAfterReset.json().catch(() => ({}));

        if (
          rGet.status !== 200 ||
          !Array.isArray(getData.items) ||
          getData.items.length < 40 ||
          rStale.status !== 409 ||
          rPut.status !== 200 ||
          putData.success !== true ||
          pubData.texts?.[sampleKey] !== sampleVal ||
          rReset.status !== 200 ||
          resetData.stats?.modified !== 0 ||
          pubAfterResetData.modifiedKeys?.length !== 0
        ) {
          allFlowsOk = false;
        }
      }
    } finally {
      if (resSnapBeforeMods.status === 200) {
        const resRestoreMods = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${modAdminToken}` },
          body: JSON.stringify({ mode: 'replace', modules: savedModsSnapshot })
        });
        if (resRestoreMods.status !== 200) {
          allFlowsOk = false;
        }
      }
    }
    recordTest('16.5 Control ETag (409), guardado, reflejo público, reset y preservación en los 4 módulos (200)', allFlowsOk);
  } catch (err) {
    recordTest('16. Administración de textos estáticos por módulo', false, err.message);
  }

  // Test 17: Preservación consolidada de textos, sincronización nube (Firestore) y respaldo JSON
  try {
    // 17.1 Configuración pública de Firebase incluye firestoreDatabaseId
    const resFbCfg = await fetch(`${BASE_URL}/api/auth/firebase-config`);
    const fbCfgData = await resFbCfg.json().catch(() => ({}));
    recordTest(
      '17.1 GET /api/auth/firebase-config expone projectId y firestoreDatabaseId',
      resFbCfg.status === 200 &&
      Boolean(fbCfgData.projectId) &&
      Boolean(fbCfgData.apiKey) &&
      typeof fbCfgData.firestoreDatabaseId === 'string' &&
      fbCfgData.firestoreDatabaseId.length > 0
    );

    // 17.2 Bloqueo 401 sin autenticación en export-bundle, import-bundle y sync-from-cloud
    const rNoAuthExp = await fetch(`${BASE_URL}/api/admin/texts/export-bundle`);
    const rNoAuthImp = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'merge', modules: { portal: { overrides: {} } } })
    });
    const rNoAuthSync = await fetch(`${BASE_URL}/api/admin/texts/sync-from-cloud`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ module: 'all', mode: 'replace' })
    });
    recordTest(
      '17.2 Bloqueo sin autenticación (401) en export-bundle, import-bundle y sync-from-cloud',
      rNoAuthExp.status === 401 && rNoAuthImp.status === 401 && rNoAuthSync.status === 401
    );

    const resLoginSyncAdmin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: syncAdminToken } = await resLoginSyncAdmin.json();

    // 17.3 Validación estricta de XSS/claves/módulo + RBAC por módulo en import-bundle + preservación íntegra en export/import
    const rBadXssBundle = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncAdminToken}` },
      body: JSON.stringify({
        mode: 'merge',
        modules: { portal: { overrides: { 'hero.subtitle': '<script>alert(1)</script>' } } }
      })
    });
    const rBadModBundle = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncAdminToken}` },
      body: JSON.stringify({
        mode: 'merge',
        modules: { modulo_falso: { overrides: { 'hero.eyebrow': 'X' } } }
      })
    });
    const rBadKeyBundle = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncAdminToken}` },
      body: JSON.stringify({
        mode: 'merge',
        modules: { portal: { overrides: { 'clave.inexistente': 'Valor' } } }
      })
    });

    // RBAC en import-bundle para operador restringido solo a 'canales'
    const rbacSyncEmail = 'operador_sync_rbac@cnc.gob.gt';
    await fetch(`${BASE_URL}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncAdminToken}` },
      body: JSON.stringify({
        email: rbacSyncEmail,
        displayName: 'Operador Sync RBAC Test',
        role: 'data_operator',
        modules: ['canales'],
        password: 'TestSyncRbac2026!'
      })
    });
    const resLoginSyncRestricted = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: rbacSyncEmail, password: 'TestSyncRbac2026!' })
    });
    const { token: syncRestrictedToken } = await resLoginSyncRestricted.json();

    const rRbacDenyImport = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncRestrictedToken}` },
      body: JSON.stringify({
        mode: 'merge',
        modules: { portal: { overrides: { 'hero.eyebrow': 'No autorizado' } } }
      })
    });
    await fetch(`${BASE_URL}/api/admin/users/${encodeURIComponent(rbacSyncEmail)}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${syncAdminToken}` }
    });

    // Exportar instantánea real, probar re-importación idempotente y verificar endpoint sync-from-cloud
    const rExportReal = await fetch(`${BASE_URL}/api/admin/texts/export-bundle`, {
      headers: { 'Authorization': `Bearer ${syncAdminToken}` }
    });
    const exportRealData = await rExportReal.json().catch(() => ({}));

    const rImportRoundtrip = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncAdminToken}` },
      body: JSON.stringify({ mode: 'replace', modules: exportRealData.modules || {} })
    });
    const importRoundtripData = await rImportRoundtrip.json().catch(() => ({}));

    const rSyncCloudCall = await fetch(`${BASE_URL}/api/admin/texts/sync-from-cloud`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncAdminToken}` },
      body: JSON.stringify({ module: 'portal', mode: 'merge' })
    });
    const syncCloudData = await rSyncCloudCall.json().catch(() => ({}));

    recordTest(
      '17.3 Validación XSS/claves/RBAC (400/403) y respaldo/importación/sincronización nube íntegra (200)',
      rBadXssBundle.status === 400 &&
      rBadModBundle.status === 400 &&
      rBadKeyBundle.status === 400 &&
      rRbacDenyImport.status === 403 &&
      rExportReal.status === 200 &&
      exportRealData.success === true &&
      Boolean(exportRealData.modules?.portal) &&
      rImportRoundtrip.status === 200 &&
      importRoundtripData.success === true &&
      rSyncCloudCall.status === 200 &&
      syncCloudData.success === true
    );
  } catch (err) {
    recordTest('17. Preservación consolidada de textos y sincronización nube', false, err.message);
  }

  // Test 18: Administración de Guía Multilingüe, RBAC, XSS, OCC (409) y Materialización en Código
  try {
    // 18.1 Consulta pública GET /api/multilingual-guide
    const rPubMg = await fetch(`${BASE_URL}/api/multilingual-guide`);
    const pubMgData = await rPubMg.json().catch(() => ({}));
    recordTest(
      '18.1 GET /api/multilingual-guide retorna portal, canales e i18n completos',
      rPubMg.status === 200 &&
      pubMgData.success === true &&
      Boolean(pubMgData.portal?.es?.modules?.directorio?.text) &&
      Boolean(pubMgData.canales?.kiche?.speechText) &&
      Boolean(pubMgData.i18n?.en?.['Inicio'])
    );

    // 18.2 Bloqueo 401 sin autenticación y 403 RBAC para operador sin permiso multilingüe
    const rMgNoAuth = await fetch(`${BASE_URL}/api/admin/multilingual-guide`);
    const rLoginAdm18 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: mgAdminToken } = await rLoginAdm18.json();

    const rbacMgEmail = 'operador_mg_rbac@cnc.gob.gt';
    await fetch(`${BASE_URL}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${mgAdminToken}` },
      body: JSON.stringify({
        email: rbacMgEmail,
        displayName: 'Operador Solo Directorio',
        role: 'data_operator',
        modules: ['directorio'],
        password: 'TestMgRbac2026!'
      })
    });
    const rLoginMgRestr = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: rbacMgEmail, password: 'TestMgRbac2026!' })
    });
    const { token: mgRestrToken } = await rLoginMgRestr.json();
    const rMgForbidden = await fetch(`${BASE_URL}/api/admin/multilingual-guide`, {
      headers: { 'Authorization': `Bearer ${mgRestrToken}` }
    });
    await fetch(`${BASE_URL}/api/admin/users/${encodeURIComponent(rbacMgEmail)}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${mgAdminToken}` }
    });

    recordTest(
      '18.2 Bloqueo 401 sin sesión y 403 RBAC para operador sin acceso a Guía Multilingüe',
      rMgNoAuth.status === 401 && rMgForbidden.status === 403
    );

    // 18.3 Validación estricta (XSS, idioma desconocido, clave i18n desconocida -> 400)
    const rBadMgXss = await fetch(`${BASE_URL}/api/admin/multilingual-guide`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${mgAdminToken}` },
      body: JSON.stringify({
        section: 'portal',
        data: { es: { modules: { directorio: { title: 'Test', text: '<script>alert(1)</script>' } } } }
      })
    });
    const rBadMgLang = await fetch(`${BASE_URL}/api/admin/multilingual-guide`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${mgAdminToken}` },
      body: JSON.stringify({
        section: 'portal',
        data: { klingon: { langName: 'Klingon' } }
      })
    });
    const rBadMgI18nKey = await fetch(`${BASE_URL}/api/admin/multilingual-guide`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${mgAdminToken}` },
      body: JSON.stringify({
        section: 'i18n',
        data: { en: { 'CLAVE_INEXISTENTE_TEST_XYZ': 'Test' } }
      })
    });
    recordTest(
      '18.3 Validación estricta 400 contra XSS, idioma inválido y clave i18n desconocida',
      rBadMgXss.status === 400 && rBadMgLang.status === 400 && rBadMgI18nKey.status === 400
    );

    // 18.4 Control OCC ETag (409), guardado real en JSON + /js/pia-multilingual-data.js y restauración limpia
    const rGetMgAdm = await fetch(`${BASE_URL}/api/admin/multilingual-guide`, {
      headers: { 'Authorization': `Bearer ${mgAdminToken}` }
    });
    const mgEtag = rGetMgAdm.headers.get('etag') || rGetMgAdm.headers.get('ETag');
    const mgAdminSnap = await rGetMgAdm.json();
    const originalDirEs = JSON.parse(JSON.stringify(mgAdminSnap.data.portal.es.modules.directorio));

    const rMgConflict = await fetch(`${BASE_URL}/api/admin/multilingual-guide`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mgAdminToken}`,
        'If-Match': `"${'f'.repeat(64)}"`
      },
      body: JSON.stringify({
        section: 'portal',
        data: { es: { modules: { directorio: { text: 'No debe guardarse por conflicto' } } } }
      })
    });

    const markerMgText = 'Texto de prueba temporal Guia Multilingue __MG_TEST_18__';
    const rMgSave = await fetch(`${BASE_URL}/api/admin/multilingual-guide`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mgAdminToken}`,
        ...(mgEtag ? { 'If-Match': mgEtag } : {})
      },
      body: JSON.stringify({
        section: 'portal',
        data: { es: { modules: { directorio: { text: markerMgText } } } }
      })
    });
    const mgSaveData = await rMgSave.json().catch(() => ({}));
    const newMgEtag = rMgSave.headers.get('etag') || rMgSave.headers.get('ETag');

    const rBakedMgJs = await fetch(`${BASE_URL}/js/pia-multilingual-data.js`);
    const bakedMgJsText = await rBakedMgJs.text();

    // Restaurar snapshot exacto original
    const rMgRestore = await fetch(`${BASE_URL}/api/admin/multilingual-guide`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${mgAdminToken}`,
        ...(newMgEtag ? { 'If-Match': newMgEtag } : {})
      },
      body: JSON.stringify({
        section: 'portal',
        data: { es: { modules: { directorio: originalDirEs } } }
      })
    });

    recordTest(
      '18.4 Control OCC 409, guardado en API + materialización en /js/pia-multilingual-data.js y restauración',
      rMgConflict.status === 409 &&
      rMgSave.status === 200 &&
      mgSaveData.success === true &&
      rBakedMgJs.status === 200 &&
      bakedMgJsText.includes(markerMgText) &&
      rMgRestore.status === 200
    );
  } catch (err) {
    recordTest('18. Administración de Guía Multilingüe y materialización', false, err.message);
  }

  // Test 19: Estado global de sincronización, respaldo completo (.json) y materialización en código
  try {
    const rSyncNoAuth = await fetch(`${BASE_URL}/api/admin/sync/status`);
    const rLoginAdm19 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: syncToken19 } = await rLoginAdm19.json();

    const rStatus = await fetch(`${BASE_URL}/api/admin/sync/status`, {
      headers: { 'Authorization': `Bearer ${syncToken19}` }
    });
    const statusData = await rStatus.json().catch(() => ({}));

    const rMaterialize = await fetch(`${BASE_URL}/api/admin/sync/materialize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncToken19}` }
    });
    const matData = await rMaterialize.json().catch(() => ({}));

    const rExportAll = await fetch(`${BASE_URL}/api/admin/sync/export-all`, {
      headers: { 'Authorization': `Bearer ${syncToken19}` }
    });
    const exportAllData = await rExportAll.json().catch(() => ({}));

    const rBakedTextsJs = await fetch(`${BASE_URL}/js/pia-baked-texts.js`);
    const bakedTextsJsBody = await rBakedTextsJs.text();

    const rImportBad = await fetch(`${BASE_URL}/api/admin/sync/import-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncToken19}` },
      body: JSON.stringify({
        mode: 'merge',
        texts: { portal: { overrides: { 'hero.subtitle': '<img src=x onerror=alert(1)>' } } }
      })
    });

    const rImportValid = await fetch(`${BASE_URL}/api/admin/sync/import-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${syncToken19}` },
      body: JSON.stringify({
        mode: 'merge',
        texts: exportAllData.texts || {},
        multilingual: {
          portal: exportAllData.multilingual?.portal,
          canales: exportAllData.multilingual?.canales,
          i18n: exportAllData.multilingual?.i18n
        }
      })
    });
    const importValidData = await rImportValid.json().catch(() => ({}));

    recordTest(
      '19. Sincronización unificada (/api/admin/sync/status, export-all, import-all, materialize + js/pia-baked-texts.js)',
      rSyncNoAuth.status === 401 &&
      rStatus.status === 200 &&
      statusData.success === true &&
      Array.isArray(statusData.bakedFiles) &&
      statusData.bakedFiles.length === 3 &&
      statusData.bakedFiles.every(f => f.exists === true) &&
      rMaterialize.status === 200 &&
      matData.success === true &&
      rExportAll.status === 200 &&
      exportAllData.success === true &&
      Boolean(exportAllData.datasets?.canales) &&
      rBakedTextsJs.status === 200 &&
      bakedTextsJsBody.includes('window.PIA_BAKED_TEXTS') &&
      rImportBad.status === 400 &&
      rImportValid.status === 200 &&
      importValidData.success === true
    );
  } catch (err) {
    recordTest('19. Sincronización unificada y materialización en código', false, err.message);
  }

  // Test 20: Script SQL mínimo (03_texts_and_resources_mysql.sql), install-assets, no-store y uploads fallback seguro
  try {
    const { PIA_SQL_TABLES } = await import('./db/schemaInit.js');
    const sqlTextsPath = path.resolve('sql/03_texts_and_resources_mysql.sql');
    const sqlTextsContent = fs.existsSync(sqlTextsPath) ? fs.readFileSync(sqlTextsPath, 'utf8') : '';
    const createMatches = sqlTextsContent.match(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+/gi) || [];
    const hasNoUseStmt = !/^\s*USE\s+/im.test(sqlTextsContent);
    const tableNames20 = Array.isArray(PIA_SQL_TABLES) ? PIA_SQL_TABLES.map(t => t.table) : [];
    const hasExpectedTables =
      sqlTextsContent.includes('`pia_site_texts`') &&
      sqlTextsContent.includes('`pia_multilingual_guide`') &&
      sqlTextsContent.includes('`pia_ui_media_assets`') &&
      tableNames20.length === 21 &&
      tableNames20.includes('pia_site_texts') &&
      tableNames20.includes('pia_multilingual_guide') &&
      tableNames20.includes('pia_ui_media_assets');

    const rLogin20 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: token20 } = await rLogin20.json();

    const rAssets20 = await fetch(`${BASE_URL}/api/admin/storage/install-assets`, {
      headers: { 'Authorization': `Bearer ${token20}` }
    });
    const assets20 = await rAssets20.json().catch(() => ({}));

    const rMigTextsNoAuth = await fetch(`${BASE_URL}/api/admin/storage/migrate/texts-to-sql`, {
      method: 'POST'
    });

    const dynamicPublicRoutes = [
      '/api/portal/texts',
      '/api/portal/metricas',
      '/api/canales/config',
      '/api/ui/portal',
      '/api/multilingual-guide'
    ];
    let allNoStore = true;
    for (const route of dynamicPublicRoutes) {
      const rDyn = await fetch(`${BASE_URL}${route}`);
      const cc = (rDyn.headers.get('cache-control') || '').toLowerCase();
      if (rDyn.status !== 200 || !cc.includes('no-store')) {
        allNoStore = false;
      }
    }

    const rMissingUpload = await fetch(`${BASE_URL}/uploads/backgrounds/nonexistent_test_999.png`);
    const rTraversalUpload = await fetch(`${BASE_URL}/uploads/backgrounds/..%2Fserver.js`);

    recordTest(
      '20. Script SQL mínimo 03_texts_and_resources_mysql.sql (3 tablas), install-assets, auth, no-store y uploads seguros',
      createMatches.length === 3 &&
      hasNoUseStmt &&
      hasExpectedTables &&
      rAssets20.status === 200 &&
      assets20.tableCount === 18 &&
      assets20.sqlTextsTableCount === 3 &&
      Boolean(assets20.sqlTextsScript) &&
      assets20.fileNames?.sqlTexts === '03_texts_and_resources_mysql.sql' &&
      rMigTextsNoAuth.status === 401 &&
      allNoStore &&
      rMissingUpload.status === 404 &&
      (rTraversalUpload.status === 400 || rTraversalUpload.status === 404)
    );
  } catch (err) {
    recordTest('20. Script SQL mínimo de compatibilidad en producción', false, err.message);
  }

  // Test 21: Orden secuencial del pie de página en todas las páginas públicas del portal
  try {
    const footerPages = [
      'index.html',
      'canales-por-la-integridad/index.html',
      'directorio/index.html',
      'gobierno_en_numeros/index.html',
      'riesgo/index.html',
      'vehiculos/index.html'
    ];
    let allFootersOrdered = true;
    for (const relPath of footerPages) {
      const html = fs.readFileSync(path.resolve(relPath), 'utf8');
      const footerMatch = html.match(/<footer[\s\S]*?<\/footer>/i);
      if (!footerMatch) {
        allFootersOrdered = false;
        break;
      }
      const f = footerMatch[0];
      const idxAccede = f.indexOf('Accede a la información');
      const idxExplora = f.indexOf('Explora datos');
      const idxAprende = f.indexOf('Aprende');
      const idxReporta = f.indexOf('Reporta irregularidades');
      const idxContacto = f.indexOf('Contacto');
      if (
        idxAccede === -1 ||
        !(idxAccede < idxExplora && idxExplora < idxAprende && idxAprende < idxReporta && idxReporta < idxContacto)
      ) {
        allFootersOrdered = false;
        break;
      }
      if (relPath !== 'vehiculos/index.html') {
        const hasKeys =
          f.includes('data-pia-text="footer.col3_title"') &&
          f.includes('data-pia-text="footer.col2_title"') &&
          f.includes('data-pia-text="footer.col4_title"') &&
          f.includes('data-pia-text="footer.col1_title"') &&
          f.includes('data-pia-text="footer.col5_title"');
        if (!hasKeys) {
          allFootersOrdered = false;
          break;
        }
      }
    }
    recordTest(
      '21. Orden secuencial del pie de página (Accede -> Explora -> Aprende -> Reporta) en las 6 páginas',
      allFootersOrdered
    );
  } catch (err) {
    recordTest('21. Orden secuencial del pie de página', false, err.message);
  }

  // Test 22: Diagnóstico de persistencia efímera (/api/admin/sync/status) y preservación de updatedAt en importaciones idempotentes
  try {
    const rLogin22 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: token22 } = await rLogin22.json();

    const rStatus22 = await fetch(`${BASE_URL}/api/admin/sync/status`, {
      headers: { 'Authorization': `Bearer ${token22}` }
    });
    const status22 = await rStatus22.json().catch(() => ({}));

    const rBeforeExport = await fetch(`${BASE_URL}/api/admin/texts/export-bundle`, {
      headers: { 'Authorization': `Bearer ${token22}` }
    });
    const beforeBundle = await rBeforeExport.json().catch(() => ({}));
    const portalUpdatedBefore = beforeBundle?.modules?.portal?.updatedAt || null;
    const canalesUpdatedBefore = beforeBundle?.modules?.canales?.updatedAt || null;

    const rRoundtrip = await fetch(`${BASE_URL}/api/admin/texts/import-bundle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token22}` },
      body: JSON.stringify({ mode: 'replace', modules: beforeBundle.modules || {} })
    });
    const roundtripData = await rRoundtrip.json().catch(() => ({}));

    const rAfterExport = await fetch(`${BASE_URL}/api/admin/texts/export-bundle`, {
      headers: { 'Authorization': `Bearer ${token22}` }
    });
    const afterBundle = await rAfterExport.json().catch(() => ({}));
    const portalUpdatedAfter = afterBundle?.modules?.portal?.updatedAt || null;
    const canalesUpdatedAfter = afterBundle?.modules?.canales?.updatedAt || null;

    recordTest(
      '22. Diagnóstico ephemeralContainerRisk en sync/status y preservación exacta de updatedAt en import-bundle idempotente',
      rStatus22.status === 200 &&
      typeof status22.storageMode === 'string' &&
      typeof status22.sqlActive === 'boolean' &&
      typeof status22.isExternalDataDir === 'boolean' &&
      typeof status22.ephemeralContainerRisk === 'boolean' &&
      rRoundtrip.status === 200 &&
      roundtripData.success === true &&
      portalUpdatedBefore === portalUpdatedAfter &&
      canalesUpdatedBefore === canalesUpdatedAfter
    );
  } catch (err) {
    recordTest('22. Diagnóstico de persistencia y preservación de updatedAt', false, err.message);
  }

  // Test 23: Operación autónoma sin TI (Chatbot logs/métricas reales, validación de ajustes, cero popups iframe-blocked y textos preservados)
  try {
    const rLogin23 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: token23 } = await rLogin23.json();

    // 23.1 Registro real de conversación en Lupita y valoración (/chat -> /rate -> /stats -> /conversations)
    const rStatsNoAuth = await fetch(`${BASE_URL}/api/admin/chatbot/stats`);
    const rChat = await fetch(`${BASE_URL}/api/chatbot/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.23.45.67' },
      body: JSON.stringify({
        sessionId: 'qa_test_23',
        message: '¿Cuáles son los canales de denuncia disponibles en PIA?'
      })
    });
    const chatData = await rChat.json().catch(() => ({}));

    const rRate = chatData.messageId ? await fetch(`${BASE_URL}/api/chatbot/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId: chatData.messageId, rating: 'like' })
    }) : null;
    const rateData = rRate ? await rRate.json().catch(() => ({})) : {};

    const rStats = await fetch(`${BASE_URL}/api/admin/chatbot/stats`, {
      headers: { 'Authorization': `Bearer ${token23}` }
    });
    const statsData = await rStats.json().catch(() => ({}));

    const rConvos = await fetch(`${BASE_URL}/api/admin/chatbot/conversations`, {
      headers: { 'Authorization': `Bearer ${token23}` }
    });
    const convosData = await rConvos.json().catch(() => ([]));
    const recordedConvo = Array.isArray(convosData)
      ? convosData.find(c => c.id === chatData.messageId)
      : null;

    // 23.2 Validación de ajustes del chatbot (gemini-3.6-flash y rechazo de maxTokens fuera de rango)
    const rBadTokens = await fetch(`${BASE_URL}/api/admin/chatbot/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token23}` },
      body: JSON.stringify({ maxTokens: 99999 })
    });
    const rGetCbSet = await fetch(`${BASE_URL}/api/admin/chatbot/settings`, {
      headers: { 'Authorization': `Bearer ${token23}` }
    });
    const cbSettings = await rGetCbSet.json().catch(() => ({}));

    // 23.3 Cero popups nativos alert(/confirm( en admin/js/*.js (compatibilidad iframe)
    const adminJsDir = path.resolve('admin/js');
    const adminJsFiles = fs.readdirSync(adminJsDir).filter(f => f.endsWith('.js'));
    let hasNativePopup = false;
    for (const file of adminJsFiles) {
      const code = fs.readFileSync(path.join(adminJsDir, file), 'utf8');
      if (/\b(?:window\.)?(?:alert|confirm)\s*\(/.test(code)) {
        hasNativePopup = true;
        break;
      }
    }

    // 23.4 Textos institucionales preservados e íntegros en disco
    const textFilesToCheck = [
      'data/portal_texts.json',
      'data/multilingual_guide.json',
      'data/module_texts_canales.json',
      'data/module_texts_directorio.json',
      'data/module_texts_tableros.json',
      'data/module_texts_riesgo.json'
    ];
    const textsIntact = textFilesToCheck.every(rel => {
      try {
        const parsed = JSON.parse(fs.readFileSync(path.resolve(rel), 'utf8'));
        return parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0;
      } catch {
        return false;
      }
    });

    recordTest(
      '23. Operación autónoma sin TI: logs/métricas reales de Lupita, modelo gemini-3.6-flash, cero alert/confirm y textos íntegros',
      rStatsNoAuth.status === 401 &&
      rChat.status === 200 &&
      Boolean(chatData.messageId) &&
      typeof chatData.text === 'string' &&
      chatData.text.length > 0 &&
      rRate?.status === 200 &&
      rateData.success === true &&
      rStats.status === 200 &&
      statsData.totalConversations >= 1 &&
      statsData.ratedCount >= 1 &&
      Array.isArray(statsData.dailyStats) &&
      statsData.dailyStats.length === 7 &&
      Boolean(recordedConvo) &&
      recordedConvo.rating === 'like' &&
      rBadTokens.status === 400 &&
      rGetCbSet.status === 200 &&
      cbSettings.model === 'gemini-3.6-flash' &&
      !hasNativePopup &&
      textsIntact
    );
  } catch (err) {
    recordTest('23. Operación autónoma sin TI y chatbot real', false, err.message);
  }

  // Test 24: Autenticación admin local (sin dependencia Firebase), semilla externa no destructiva, migración integral e higiene GitHub
  try {
    const rEntra24 = await fetch(`${BASE_URL}/api/auth/entra-config`);
    const entra24 = await rEntra24.json().catch(() => ({}));

    const rFakeExternalJwt = await fetch(`${BASE_URL}/api/auth/verify`, {
      headers: { 'Authorization': 'Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJlbWFpbCI6ImRldGVjY2lvbnlkZW51bmNpYUBjbmMuZ29iLmd0In0.sig' }
    });

    const authJsSource = fs.readFileSync(path.resolve('admin/js/auth.js'), 'utf8');
    const noTopLevelFirebaseImport = !/^\s*import\s+[^;]*gstatic\.com\/firebasejs/m.test(authJsSource);
    const noOfflineDefaultPassword = !authJsSource.includes("cleanPassword === '12345'");

    const os = await import('os');
    const tmpExtDataDir = fs.mkdtempSync(path.join(os.default.tmpdir(), 'pia_ext_data_test_'));
    let extSeedingPreserved = false;
    try {
      const { runInitialConfigSetup } = await import('./admin/scripts/init_pia_config.js');
      const firstInit = await runInitialConfigSetup({
        dataDir: tmpExtDataDir,
        skipEnvWrite: true,
        quiet: true
      });

      const extPortalTextsFile = path.join(tmpExtDataDir, 'portal_texts.json');
      const seededExists = firstInit.success &&
        fs.existsSync(extPortalTextsFile) &&
        fs.existsSync(path.join(tmpExtDataDir, 'multilingual_guide.json')) &&
        fs.existsSync(path.join(tmpExtDataDir, 'modules_ui_config.json')) &&
        fs.existsSync(path.join(tmpExtDataDir, 'datasets', 'data_portal.json'));

      if (seededExists) {
        const customSentinel = { overrides: { 'hero.eyebrow': 'Sentinel Preservado CNC' }, updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'test' };
        fs.writeFileSync(extPortalTextsFile, JSON.stringify(customSentinel, null, 2), 'utf8');

        const secondInit = await runInitialConfigSetup({
          dataDir: tmpExtDataDir,
          skipEnvWrite: true,
          quiet: true
        });
        const reloaded = JSON.parse(fs.readFileSync(extPortalTextsFile, 'utf8'));
        extSeedingPreserved = secondInit.success && reloaded?.overrides?.['hero.eyebrow'] === 'Sentinel Preservado CNC';
      }
    } finally {
      fs.rmSync(tmpExtDataDir, { recursive: true, force: true });
    }

    const { runBulkJsonToSqlMigration } = await import('./admin/scripts/migrate_json_to_sql.js');
    const allDryRun = await runBulkJsonToSqlMigration({
      dryRun: true,
      includeAll: true,
      quiet: true,
      logDir: null
    });
    const allDryRunOk = allDryRun.success === true &&
      allDryRun.modules.length === 6 &&
      allDryRun.extrasReport?.executed === true &&
      Array.isArray(allDryRun.extrasReport?.siteTexts) &&
      allDryRun.extrasReport.siteTexts.length === 5 &&
      allDryRun.extrasReport.multilingual === true;

    const gitignoreRaw = fs.readFileSync(path.resolve('.gitignore'), 'utf8');
    const gitHygieneOk = gitignoreRaw.includes('.env') &&
      gitignoreRaw.includes('data/users_roles.json') &&
      gitignoreRaw.includes('data/backups/') &&
      fs.existsSync(path.resolve('uploads/backgrounds/.gitkeep')) &&
      fs.existsSync(path.resolve('.github/workflows/ci.yml')) &&
      !fs.existsSync(path.resolve('.github/workflows/static.yml')) &&
      !fs.existsSync(path.resolve('.github/workflows/PIA'));

    recordTest(
      '24. Auth local exclusivo (PBKDF2+HMAC), semilla externa no destructiva, migración --include-all e higiene GitHub',
      rEntra24.status === 200 &&
      entra24.replacedBy === 'local_pbkdf2' &&
      rFakeExternalJwt.status === 401 &&
      noTopLevelFirebaseImport &&
      noOfflineDefaultPassword &&
      extSeedingPreserved &&
      allDryRunOk &&
      gitHygieneOk
    );
  } catch (err) {
    recordTest('24. Auth local, semilla externa e higiene GitHub', false, err.message);
  }

  // Test 25: Tu Gobierno en Números - 82 registros, campo dependencia, sin sector y fecha automática
  try {
    const resTab = await fetch(`${BASE_URL}/api/tableros`);
    const tabRows = await resTab.json();
    const miciviRows = tabRows.filter(r => String(r.siglas || '').toUpperCase() === 'MICIVI');
    const hasSectorKey = tabRows.some(r => Object.prototype.hasOwnProperty.call(r, 'sector') && r.sector);
    const allHaveDate = tabRows.every(r => /^\d{4}-\d{2}-\d{2}$/.test(String(r.fecha_actualizacion || '')));

    const { mapTableroRowToJson } = await import('./db/sqlRepository.js');
    const tabMapped = mapTableroRowToJson({
      id: 4,
      nombre_institucion: 'Ministerio de Comunicaciones, Infraestructura y Vivienda',
      siglas: 'MICIVI',
      tipo_dependencia: 'Ministerios',
      dependencia: 'Dirección General de Caminos -DGC-',
      link_tablero: 'https://www.caminos.gob.gt/',
      descripcion: 'Tablero DGC',
      fecha_actualizacion: '2026-12-02',
      estado: 'Disponible'
    });
    const mapperOk = tabMapped.dependencia === 'Dirección General de Caminos -DGC-' &&
      !Object.prototype.hasOwnProperty.call(tabMapped, 'sector');

    const resLoginAdmin25 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: adminToken25 } = await resLoginAdmin25.json();
    const todayStr = new Date().toISOString().split('T')[0];

    const resCreateTab = await fetch(`${BASE_URL}/api/tableros`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken25}` },
      body: JSON.stringify({
        nombre_institucion: 'Ministerio de Energía y Minas',
        siglas: 'MEM',
        tipo_dependencia: 'Ministerios',
        dependencia: 'Dirección General de Hidrocarburos -DGH-',
        sector: 'Energía Legacy',
        link_tablero: 'https://mem.gob.gt/tugobiernoennumeros/',
        descripcion: 'Tablero de unidad ejecutora de prueba.',
        fecha_actualizacion: '1999-01-01',
        estado: 'Disponible'
      })
    });
    const createdTab = await resCreateTab.json();
    const createOk = resCreateTab.status === 201 &&
      createdTab.dependencia === 'Dirección General de Hidrocarburos -DGH-' &&
      createdTab.fecha_actualizacion === todayStr &&
      !Object.prototype.hasOwnProperty.call(createdTab, 'sector');

    let updateOk = false;
    let deleteOk = false;
    if (createdTab?.id) {
      const resPutTab = await fetch(`${BASE_URL}/api/tableros/${createdTab.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken25}` },
        body: JSON.stringify({
          dependencia: 'Dirección General de Minería -DGM-',
          sector: 'Energía Intruso',
          fecha_actualizacion: '2001-05-05'
        })
      });
      const updatedTab = await resPutTab.json();
      updateOk = resPutTab.status === 200 &&
        updatedTab.dependencia === 'Dirección General de Minería -DGM-' &&
        updatedTab.fecha_actualizacion === todayStr &&
        !Object.prototype.hasOwnProperty.call(updatedTab, 'sector');

      const resDelTab = await fetch(`${BASE_URL}/api/tableros/${createdTab.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken25}` }
      });
      deleteOk = resDelTab.status === 200;
    }

    const resInvalidUrl = await fetch(`${BASE_URL}/api/tableros`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken25}` },
      body: JSON.stringify({
        nombre_institucion: 'Institución URL Inválida',
        link_tablero: 'javascript:alert(1)',
        descripcion: 'Prueba de URL no permitida.'
      })
    });

    const gobHtml = fs.readFileSync(path.resolve('gobierno_en_numeros/index.html'), 'utf8');
    const idxDirectorio = gobHtml.indexOf('id="directorio"');
    const idxGlosario = gobHtml.indexOf('id="glosarioTabPanels"');
    const idxFaq = gobHtml.indexOf('id="faq"');
    const distinctInstCount = new Set(
      tabRows.map(r => String(r.nombre_institucion || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean)
    ).size;
    const gobUiOk = idxDirectorio !== -1 &&
      idxGlosario > idxDirectorio &&
      idxFaq > idxGlosario &&
      gobHtml.includes('function contarInstitucionesDistintas(') &&
      !gobHtml.includes('id="estadoFilter"') &&
      gobHtml.includes('Unidad ejecutora') &&
      gobHtml.includes('Todas las unidades ejecutoras') &&
      !gobHtml.includes('Todas las dependencias') &&
      gobHtml.includes('${unitName ? `<div class="modal-detail-item"><div class="lbl">Unidad ejecutora</div><div class="val">${escapeHtml(unitName)}</div></div>` : \'\'}') &&
      !gobHtml.includes('Institución principal') &&
      distinctInstCount === 68;

    recordTest(
      '25. Tu Gobierno en Números: 82 tableros (68 instituciones distintas), dependencia, sin sector, fecha automática y glosario bajo directorio',
      resTab.status === 200 &&
      Array.isArray(tabRows) &&
      tabRows.length === 82 &&
      miciviRows.length === 15 &&
      !hasSectorKey &&
      allHaveDate &&
      mapperOk &&
      createOk &&
      updateOk &&
      deleteOk &&
      resInvalidUrl.status === 400 &&
      gobUiOk
    );
  } catch (err) {
    recordTest('25. Tu Gobierno en Números: 82 tableros, dependencia y fecha automática', false, err.message);
  }

  // Test 26: Orden de secciones en Directorio: Acceso al Ejecutivo
  try {
    const dirHtml = fs.readFileSync(path.resolve('directorio/index.html'), 'utf8');
    const idxRibbon = dirHtml.indexOf('<div class="stats-ribbon">');
    const idxServicios = dirHtml.indexOf('id="servicios"');
    const idxDir = dirHtml.indexOf('id="directorio"');
    const idxSobre = dirHtml.indexOf('id="sobre"');
    const idxGlosario = dirHtml.indexOf('id="glosario"');
    const idxFaq = dirHtml.indexOf('id="faq"');

    const orderOk = idxRibbon !== -1 &&
      idxServicios > idxRibbon &&
      idxDir > idxServicios &&
      idxSobre > idxDir &&
      idxGlosario > idxSobre &&
      idxFaq > idxGlosario;

    recordTest(
      '26. Directorio Acceso al Ejecutivo: Servicios disponibles y Directorio tras banner; Sobre la plataforma y Conceptos clave antes de FAQ',
      orderOk
    );
  } catch (err) {
    recordTest('26. Orden de secciones en Directorio Acceso al Ejecutivo', false, err.message);
  }

  // Test 27: Directorio Acceso al Ejecutivo - Sin departamento, catálogo homologado y fecha automática
  try {
    const resDir = await fetch(`${BASE_URL}/api/directorio`);
    const dirRows = await resDir.json();
    const validSectors = new Set(['Ministerios', 'Secretarías', 'Gobernaciones Departamentales', 'Otras dependencias']);
    const noDepto = Array.isArray(dirRows) && dirRows.every(r => !Object.prototype.hasOwnProperty.call(r, 'departamento'));
    const allValidSectors = Array.isArray(dirRows) && dirRows.every(r => validSectors.has(r.sector));
    const allValidDates = Array.isArray(dirRows) && dirRows.every(r => /^\d{4}-\d{2}-\d{2}$/.test(String(r.ultima_actualizacion || '')));
    const viceRow = dirRows.find(r => String(r.siglas || '').toUpperCase() === 'VICE');
    const cncRow = dirRows.find(r => String(r.siglas || '').toUpperCase() === 'CNC');
    const mergedToOtras = Boolean(viceRow && viceRow.sector === 'Otras dependencias' && cncRow && cncRow.sector === 'Otras dependencias');

    const { mapDirectorioRowToJson } = await import('./db/sqlRepository.js');
    const dirMapped = mapDirectorioRowToJson({
      id: 999,
      nombre_institucion: 'Entidad Temporal Demo',
      siglas: 'ETD',
      sector: 'DEPENDENCIAS TEMPORALES',
      departamento: 'Guatemala',
      correo: 'uip@demo.gob.gt',
      telefono: '2200-0000',
      direccion: 'Ciudad',
      horario_atencion: '08:00 a 16:00',
      solicitud_en_linea: 1,
      informacion_publica_oficio: 1,
      sitio_web: 'https://demo.gob.gt',
      latitud: 0,
      longitud: 0,
      ultima_actualizacion: '2026-12-03'
    }, []);
    const dirMapperOk = dirMapped.sector === 'Otras dependencias' && !Object.prototype.hasOwnProperty.call(dirMapped, 'departamento');

    const resLoginAdmin27 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: adminToken27 } = await resLoginAdmin27.json();
    const todayStr27 = new Date().toISOString().split('T')[0];

    const resCreateDir = await fetch(`${BASE_URL}/api/directorio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken27}` },
      body: JSON.stringify({
        nombre_institucion: 'Institución Homologada Prueba',
        siglas: 'IHP',
        sector: 'VICEPRESIDENCIA',
        departamento: 'Sacatepéquez',
        correo: 'uip@ihp.gob.gt',
        ultima_actualizacion: '1995-01-01'
      })
    });
    const createdDir = await resCreateDir.json();
    const dirCreateOk = resCreateDir.status === 201 &&
      createdDir.sector === 'Otras dependencias' &&
      createdDir.ultima_actualizacion === todayStr27 &&
      !Object.prototype.hasOwnProperty.call(createdDir, 'departamento');

    let dirUpdateOk = false;
    let dirDeleteOk = false;
    if (createdDir?.id) {
      const resPutDir = await fetch(`${BASE_URL}/api/directorio/${createdDir.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken27}` },
        body: JSON.stringify({
          sector: 'SECRETARÍA',
          departamento: 'Petén',
          ultima_actualizacion: '2002-02-02'
        })
      });
      const updatedDir = await resPutDir.json();
      dirUpdateOk = resPutDir.status === 200 &&
        updatedDir.sector === 'Secretarías' &&
        updatedDir.ultima_actualizacion === todayStr27 &&
        !Object.prototype.hasOwnProperty.call(updatedDir, 'departamento');

      const resDelDir = await fetch(`${BASE_URL}/api/directorio/${createdDir.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken27}` }
      });
      dirDeleteOk = resDelDir.status === 200;
    }

    const dirHtml27 = fs.readFileSync(path.resolve('directorio/index.html'), 'utf8');
    const dirUiOk = dirHtml27.includes('DIRECTORIO_SECTOR_CATALOG') && !dirHtml27.includes('i.departamento');

    recordTest(
      '27. Directorio Acceso al Ejecutivo: 67 registros sin departamento, catálogo homologado (4 tipos) y fecha automática',
      resDir.status === 200 &&
      dirRows.length === 67 &&
      noDepto &&
      allValidSectors &&
      allValidDates &&
      mergedToOtras &&
      dirMapperOk &&
      dirCreateOk &&
      dirUpdateOk &&
      dirDeleteOk &&
      dirUiOk
    );
  } catch (err) {
    recordTest('27. Directorio Acceso al Ejecutivo: homologación, sin departamento y fecha automática', false, err.message);
  }

  // Test 28: Administración de visibilidad de páginas del portal (Páginas del Portal / Transparencia Vehicular)
  try {
    const resPubVis = await fetch(`${BASE_URL}/api/pages/visibility`);
    const pubVis = await resPubVis.json();
    const pubDefaultsOk = resPubVis.status === 200 &&
      pubVis?.pages?.vehiculos === false &&
      pubVis?.pages?.directorio === true &&
      pubVis?.pages?.tableros === true &&
      pubVis?.pages?.riesgo === true &&
      pubVis?.pages?.canales === true &&
      !Object.prototype.hasOwnProperty.call(pubVis, 'updatedBy');

    const resVehGate = await fetch(`${BASE_URL}/vehiculos/`, { redirect: 'manual' });
    const resVehHtmlGate = await fetch(`${BASE_URL}/vehiculos/index.html`, { redirect: 'manual' });
    const gatedRedirectOk = resVehGate.status === 302 &&
      resVehHtmlGate.status === 302 &&
      (resVehGate.headers.get('location') || '').endsWith('/');

    const resUnauthGet = await fetch(`${BASE_URL}/api/admin/pages/visibility`);
    const resUnauthPut = await fetch(`${BASE_URL}/api/admin/pages/visibility`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'vehiculos', visible: true })
    });
    const unauthRejected = resUnauthGet.status === 401 && resUnauthPut.status === 401;

    const resLoginAdmin28 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: adminToken28 } = await resLoginAdmin28.json();

    const resAdminGet = await fetch(`${BASE_URL}/api/admin/pages/visibility`, {
      headers: { 'Authorization': `Bearer ${adminToken28}` }
    });
    const adminVisData = await resAdminGet.json();
    const catalogOk = resAdminGet.status === 200 &&
      Array.isArray(adminVisData.catalog) &&
      ['directorio', 'vehiculos', 'tableros', 'riesgo', 'canales'].every(k =>
        adminVisData.catalog.some(c => c.key === k)
      );

    const resBadKey = await fetch(`${BASE_URL}/api/admin/pages/visibility`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken28}` },
      body: JSON.stringify({ key: 'inexistente', visible: true })
    });
    const resBadType = await fetch(`${BASE_URL}/api/admin/pages/visibility`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken28}` },
      body: JSON.stringify({ key: 'vehiculos', visible: 'si' })
    });
    const validationOk = resBadKey.status === 400 && resBadType.status === 400;

    // Probar RBAC: operador sin permiso page-visibility ni portal debe recibir 403
    const tempEmail28 = `op_vis_test_${Date.now()}@cnc.gob.gt`;
    let rbacForbiddenOk = false;
    const resCreateOp28 = await fetch(`${BASE_URL}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken28}` },
      body: JSON.stringify({
        email: tempEmail28,
        displayName: 'Operador Sin Visibilidad',
        password: 'TestPass!2026',
        role: 'data_operator',
        modules: ['canales']
      })
    });
    if (resCreateOp28.status === 201 || resCreateOp28.status === 200) {
      const resOpLogin28 = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: tempEmail28, password: 'TestPass!2026' })
      });
      const { token: opToken28 } = await resOpLogin28.json();
      const resOpGet = await fetch(`${BASE_URL}/api/admin/pages/visibility`, {
        headers: { 'Authorization': `Bearer ${opToken28}` }
      });
      const resOpPut = await fetch(`${BASE_URL}/api/admin/pages/visibility`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${opToken28}` },
        body: JSON.stringify({ key: 'vehiculos', visible: true })
      });
      rbacForbiddenOk = resOpGet.status === 403 && resOpPut.status === 403;
      await fetch(`${BASE_URL}/api/admin/users/${encodeURIComponent(tempEmail28)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken28}` }
      });
    }

    // Habilitar Transparencia Vehicular y verificar desbloqueo inmediato
    const resEnableVeh = await fetch(`${BASE_URL}/api/admin/pages/visibility`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken28}` },
      body: JSON.stringify({ key: 'vehiculos', visible: true })
    });
    const enabledData = await resEnableVeh.json();
    const resVehOpen = await fetch(`${BASE_URL}/vehiculos/`, { redirect: 'manual' });
    const vehOpenHtml = await resVehOpen.text();
    const enableOk = resEnableVeh.status === 200 &&
      enabledData?.pages?.vehiculos === true &&
      resVehOpen.status === 200 &&
      vehOpenHtml.includes('Transparencia Vehicular');

    // Restaurar a oculto y verificar bloqueo nuevamente
    const resDisableVeh = await fetch(`${BASE_URL}/api/admin/pages/visibility`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken28}` },
      body: JSON.stringify({ key: 'vehiculos', visible: false })
    });
    const resVehReGated = await fetch(`${BASE_URL}/vehiculos/`, { redirect: 'manual' });
    const disableOk = resDisableVeh.status === 200 && resVehReGated.status === 302;

    const htmlFilesToVerify = [
      'index.html',
      'directorio/index.html',
      'canales-por-la-integridad/index.html',
      'gobierno_en_numeros/index.html',
      'riesgo/index.html',
      'vehiculos/index.html'
    ];
    const htmlWiringOk = htmlFilesToVerify.every(rel => {
      const content = fs.readFileSync(path.resolve(rel), 'utf8');
      return content.includes('/js/pia-ui-runtime.js') && content.includes('data-pia-page="vehiculos"');
    }) && fs.readFileSync(path.resolve('index.html'), 'utf8').includes('__piaSyncCarouselsVisibility');

    recordTest(
      '28. Administración de Visibilidad de Páginas del Portal: RBAC, APIs, bloqueo/desbloqueo /vehiculos/ y wiring HTML',
      pubDefaultsOk &&
      gatedRedirectOk &&
      unauthRejected &&
      catalogOk &&
      validationOk &&
      rbacForbiddenOk &&
      enableOk &&
      disableOk &&
      htmlWiringOk
    );
  } catch (err) {
    recordTest('28. Administración de Visibilidad de Páginas del Portal', false, err.message);
  }

  // Test 29: Transparencia Vehicular (9 campos, sin ISCV/Historial/visualizaciones repetitivas, reordenamiento y CRUD automático)
  try {
    const vehHtml = fs.readFileSync(path.resolve('vehiculos/index.html'), 'utf8');
    const catalogIdx = vehHtml.indexOf('id="catalogSection"');
    const legalIdx = vehHtml.indexOf('id="legalSection"');
    const orderOk = catalogIdx !== -1 && legalIdx !== -1 && catalogIdx < legalIdx;

    const removedLegacyUiOk =
      !vehHtml.includes('Historial de Cumplimiento') &&
      !vehHtml.includes('id="resultHistory"') &&
      !vehHtml.includes('badge-iscv') &&
      !vehHtml.includes('Criterios Evaluados de cumplimiento institucional') &&
      !vehHtml.includes('Repositorio por institución') &&
      !vehHtml.includes('alert(');

    const requiredFieldsInResultOk = [
      'Institución',
      'Tipo de institución',
      'Marca',
      'Modelo',
      'Color',
      'Año',
      'Tipo de placa',
      'Uso autorizado',
      'Última actualización'
    ].every(lbl => vehHtml.includes(lbl)) && vehHtml.includes('id="semaphoreKPIs"');

    // Verificar sintaxis válida del script inline principal de vehiculos/index.html
    let inlineScriptValid = false;
    const scriptMatches = [...vehHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    if (scriptMatches.length > 0) {
      const mainInline = scriptMatches[scriptMatches.length - 1][1];
      new Function(mainInline);
      inlineScriptValid = true;
    }

    // Verificar schema-validator.js en módulo vehiculos sin multas ni status
    const { validateModuleRecord } = await import('./admin/js/schema-validator.js');
    const valOk = validateModuleRecord('vehiculos', {
      plate: 'O-999TST',
      plateType: 'O',
      department: 'Ministerio de Finanzas Públicas',
      tipoInst: 'Ministerio',
      brand: 'Toyota',
      model: 'Hilux',
      color: 'Blanco',
      year: 2025,
      authorizedUse: 'Supervisión territorial'
    });
    const valMissing = validateModuleRecord('vehiculos', {
      plate: '',
      department: ''
    });
    const validatorOk = valOk.isValid === true && valMissing.isValid === false && valMissing.errors.length >= 2;

    // Verificar API /api/vehiculos: auth 401, validación 400, creación y actualización con lastUpdate automático
    const unauthVehPost = await fetch(`${BASE_URL}/api/vehiculos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plate: 'O-111TST', department: 'Prueba' })
    });
    const unauthOk = unauthVehPost.status === 401;

    const resLoginAdmin29 = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'deteccionydenuncia@cnc.gob.gt', password: '12345' })
    });
    const { token: adminToken29 } = await resLoginAdmin29.json();

    const invalidVehPost = await fetch(`${BASE_URL}/api/vehiculos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken29}` },
      body: JSON.stringify({ plate: 'AB', department: '' })
    });
    const badReqOk = invalidVehPost.status === 400;

    const createVehRes = await fetch(`${BASE_URL}/api/vehiculos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken29}` },
      body: JSON.stringify({
        plate: 'O-987PRB',
        plateType: 'O',
        department: 'Ministerio de Finanzas Públicas',
        tipoInst: 'Ministerio',
        brand: 'Nissan',
        model: 'Frontier',
        color: 'Gris',
        year: 2025,
        authorizedUse: 'Comisiones oficiales'
      })
    });
    const createdVeh = await createVehRes.json();
    const createOk = createVehRes.status === 201 &&
      createdVeh.plate === 'O-987PRB' &&
      Boolean(createdVeh.lastUpdate) &&
      !Number.isNaN(Date.parse(createdVeh.lastUpdate));

    let updateOk = false;
    let deleteOk = false;
    if (createOk && createdVeh.id) {
      await new Promise(r => setTimeout(r, 25));
      const putVehRes = await fetch(`${BASE_URL}/api/vehiculos/${createdVeh.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken29}` },
        body: JSON.stringify({
          plate: 'O-987PRB',
          plateType: 'O',
          department: 'Ministerio de Finanzas Públicas',
          tipoInst: 'Ministerio',
          brand: 'Nissan',
          model: 'Frontier',
          color: 'Azul',
          year: 2026,
          authorizedUse: 'Traslado institucional'
        })
      });
      const updatedVeh = await putVehRes.json();
      updateOk = putVehRes.status === 200 &&
        updatedVeh.color === 'Azul' &&
        updatedVeh.year === 2026 &&
        Boolean(updatedVeh.lastUpdate) &&
        updatedVeh.lastUpdate >= createdVeh.lastUpdate;

      const delVehRes = await fetch(`${BASE_URL}/api/vehiculos/${createdVeh.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken29}` }
      });
      deleteOk = delVehRes.status === 200;
    }

    const adminAppSrc = fs.readFileSync(path.resolve('admin/js/app.js'), 'utf8');
    const adminFormOk = !adminAppSrc.includes('name="iscvMoroso"') &&
      !adminAppSrc.includes('name="multas"') &&
      adminAppSrc.includes('name="lastUpdatePreview"');

    // Verificar visor de cámara, encuadre de placas de Guatemala y endpoint /api/vehiculos/recognize-plate
    const resPolicyVeh = await fetch(`${BASE_URL}/api/vehiculos`);
    const permHeader = resPolicyVeh.headers.get('permissions-policy') || '';
    const cameraPolicyOk = permHeader.includes('camera=(self)');

    const scannerUiOk =
      vehHtml.includes('id="cameraBtn"') &&
      vehHtml.includes('id="uploadPlateBtn"') &&
      vehHtml.includes('id="plateScannerModal"') &&
      vehHtml.includes('id="plateReticleBox"') &&
      vehHtml.includes('extractGuatemalanPlateCandidates');

    const badVisionReq = await fetch(`${BASE_URL}/api/vehiculos/recognize-plate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: 'invalid-payload' })
    });
    const visionValidationOk = badVisionReq.status === 400;

    recordTest(
      '29. Transparencia Vehicular: 9 campos, sin ISCV/Historial/visualizaciones redundantes, visor de placa GT y CRUD automático',
      orderOk &&
      removedLegacyUiOk &&
      requiredFieldsInResultOk &&
      inlineScriptValid &&
      validatorOk &&
      unauthOk &&
      badReqOk &&
      createOk &&
      updateOk &&
      deleteOk &&
      adminFormOk &&
      cameraPolicyOk &&
      scannerUiOk &&
      visionValidationOk
    );
  } catch (err) {
    recordTest('29. Transparencia Vehicular: 9 campos, sin ISCV/Historial y CRUD automático', false, err.message);
  }

    console.log('\n=============================================================');
    console.log(` RESUMEN DE PRUEBAS: ${results.passed} SUPERADAS / ${results.failed} FALLIDAS`);
    console.log('=============================================================\n');
  } finally {
    restorePreTestState(preTestSnapshot);
  }

  if (results.failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
