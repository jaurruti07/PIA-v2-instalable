# Guía de despliegue en Firebase y de pipeline de CI/CD — rama `firebase`

Guía para el equipo de TI del CNC: cómo desplegar a mano el Portal de Integridad Activa (PIA) en un
proyecto de Firebase y cómo montar su propio pipeline de integración y despliegue continuos (CI/CD).

**Alcance de la entrega.** El equipo desarrollador entrega el software y esta guía. **No monta ni opera
el pipeline**: eso le corresponde a TI del CNC, en la plataforma que elija. Para facilitarlo se
entregan flujos de GitHub Actions de ejemplo, ya escritos y validados localmente, en
[`docs/ejemplos/github-actions/`](ejemplos/github-actions/LEEME.md). No están activos: el repositorio no
tiene carpeta `.github/workflows/`.

Documentos relacionados:

- [`docs/opciones-de-hospedaje.md`](opciones-de-hospedaje.md): Firebase frente a servidor propio, y
  recomendación.
- [`docs/base-de-datos-firebase.md`](base-de-datos-firebase.md): colecciones, paquetes públicos, roles.
- [`docs/checklist-cnc-ti.md`](checklist-cnc-ti.md): lista de tareas de TI, en orden.
- [`docs/seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md): ajustes de consola
  que el repositorio no puede fijar.
- [`docs/despliegue-autoalojado.md`](despliegue-autoalojado.md): la otra opción (servidor del CNC).

## Términos

| Término                | Significado aquí                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Proyecto de Firebase   | Un proyecto de Google Cloud con Firebase activado. Cada entorno (pruebas, producción) es un proyecto distinto.                                          |
| Hosting                | Servicio de Firebase que publica archivos estáticos. Este portal usa **dos sitios** por proyecto: el público y el del panel.                            |
| Destino (_target_)     | Nombre lógico de un sitio en `firebase.json` (`publico`, `admin`); `.firebaserc` lo asocia al sitio real de cada proyecto.                              |
| Entorno de compilación | Archivo `scripts/firebase/entornos/<nombre>.config.js` con la configuración web del proyecto; se elige al compilar con `--entorno <nombre>`.            |
| Reglas                 | `firestore.rules`: el control de acceso real a la base de datos (no hay servidor).                                                                      |
| Emuladores             | Versiones locales de Firestore, Authentication y Hosting (`firebase-tools`). Las pruebas solo corren contra ellos, con el proyecto ficticio `demo-pia`. |
| WIF                    | _Workload Identity Federation_: el pipeline obtiene credenciales temporales de Google a partir de la identidad de la corrida, sin guardar llaves JSON.  |

## Requisitos

| Requisito        | Versión                                                                                              | Para qué                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Node.js          | 22 (archivo `.nvmrc`; `package.json` admite `^22.12.0 \|\| ^24.0.0`, pero solo Node 22 está probado) | compilar, probar, desplegar                                |
| npm              | el que trae Node 22                                                                                  | `npm ci`                                                   |
| Java             | 21                                                                                                   | emuladores de `firebase-tools` 15 (solo para pruebas)      |
| `firebase-tools` | la del `package-lock.json` (15.x); se usa con `npx firebase`                                         | desplegar                                                  |
| `gcloud`         | reciente                                                                                             | configuración única (IAM, WIF), exportaciones de Firestore |
| Docker           | reciente                                                                                             | escáneres de Fluid Attacks (opcional)                      |
| Sistema          | Linux o macOS; en Windows, WSL o Git Bash                                                            | los scripts de npm usan sintaxis de shell Unix             |

Y, para cada entorno, un proyecto de Firebase ya preparado: Authentication con correo y contraseña,
Firestore `(default)` edición Standard en la región elegida y dos sitios de Hosting. Los pasos para
crearlo están en [`docs/checklist-cnc-ti.md`](checklist-cnc-ti.md), fase 2.

## Despliegue manual, paso a paso

Sirve para el primer despliegue y como procedimiento de respaldo si el pipeline no está disponible.
Sustituya `<id>` por el identificador del proyecto y `<entorno>` por el nombre del archivo de
configuración (por ejemplo `prod`).

### 1. Preparar el entorno de compilación (una sola vez por proyecto)

1. Copie `scripts/firebase/entornos/dev.config.js` como `scripts/firebase/entornos/<entorno>.config.js`
   y reemplace `firebaseConfig` y `urlSitioPublico` con los del proyecto (consola de Firebase →
   Configuración del proyecto → Tus apps → app web). Estos valores son públicos por diseño: viajan al
   navegador de cada visitante; la seguridad la dan las reglas y Authentication. `measurementId` es el ID
   del flujo web de Google Analytics de ESE proyecto (`measurementId: 'G-XXXXXXXXXX'` es solo el ejemplo:
   con ese valor la compilación se detiene; sin la línea, el sitio se compila sin Google Analytics y se
   avisa). Ver [`google-analytics.md`](google-analytics.md).
2. Asocie los destinos de Hosting a los sitios del proyecto (queda escrito en `.firebaserc`):

   ```bash
   npx firebase login
   npx firebase target:apply hosting publico <sitio-publico> --project <id>
   npx firebase target:apply hosting admin <sitio-panel> --project <id>
   ```

Los scripts de compilación se niegan a usar el proyecto `pia-portal-integridad` (proyecto de la persona
de contacto del CNC, creado desde Google AI Studio; no debe reutilizarse).

### 2. Revisar y probar el código

```bash
npm ci
npm run lint          # ESLint + TypeScript
npm run knip          # código y dependencias sin uso
npm audit --omit=dev  # avisos de seguridad en dependencias de producción
npm run test:unit     # pruebas unitarias
npm run test:rules    # reglas de Firestore (arranca sus propios emuladores)
```

Las pruebas de integración y de navegador (`npm run test:ci:emulador`) tardan más; corren igual que en
el pipeline (ver abajo).

### 3. Compilar para el entorno y revisar la compilación

```bash
npm run build:publico -- --entorno <entorno>    # → dist/publico
npm run build:admin -- --entorno <entorno>      # → dist-admin
npm run verificar:compilacion -- --entorno <entorno>
```

`verificar:compilacion` (`scripts/ci/verificar-compilacion.mjs`) falla si una página no trae su CSP o
la trae con `'unsafe-inline'`/`'unsafe-eval'` en `script-src`, si algún archivo apunta a un emulador, si
se colaron archivos internos (`.env`, reglas, configuración de la semilla, credenciales, registros,
mapas de fuente), si aparece `pia-portal-integridad` o si el `projectId` compilado no es el del entorno.

### 4. Desplegar reglas, índices y los dos sitios

Primero las reglas (si las reglas nuevas rechazan algo que el sitio nuevo necesita, se nota antes de
publicar el sitio):

```bash
npx firebase deploy --only firestore:rules,firestore:indexes --project <id>
npx firebase deploy --only hosting:publico,hosting:admin --project <id>
```

El despliegue **no carga datos**. La carga inicial (contenido, primera cuenta de administración y flota
de vehículos) es un paso aparte y manual: ver «Cargar datos en un proyecto real» en
[`docs/base-de-datos-firebase.md`](base-de-datos-firebase.md).

Para el proyecto de pruebas del equipo desarrollador existe un atajo, `npm run deploy:dev`, que hace los
pasos 3 y 4 contra `pia-dev-6ffaa` (sin la revisión de la compilación). No lo use para otros proyectos.

La función de alta de usuarios (`crearUsuario`, solo con plan Blaze) **no** entra en esos comandos: se
despliega aparte, antes de compilar el panel, con
`npx firebase deploy --only functions:crearUsuario --project <id>` (en desarrollo,
`npm run deploy:funciones:dev`). `firebase.json` la compila antes (`predeploy`). Un pipeline que la
despliegue necesita en su cuenta de servicio *Cloud Functions Admin* y *Service Account User* sobre la
cuenta de ejecución, y su comprobación: una llamada sin sesión debe responder `UNAUTHENTICATED`. Ver
[`alta-de-usuarios.md`](alta-de-usuarios.md), «Despliegue».

### 5. Comprobar

Los comandos de «Después de cada despliegue» en
[`docs/seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md): encabezados de
seguridad, CSP del worker de Tesseract y que `/admin/` y `/firestore.rules` respondan 404 en el sitio
público. Luego, una búsqueda de placa en el sitio público y un inicio de sesión en el panel.

## Qué debe correr un pipeline, y en qué orden

Lo que sigue es lo que el equipo desarrollador usó y recomienda. Los ejemplos de
[`docs/ejemplos/github-actions/`](ejemplos/github-actions/LEEME.md) lo implementan en GitHub Actions;
en otra plataforma, los comandos son los mismos.

```
 pull request → rama de integración
   ├─ revisión estática ─ npm ci · lint + tipos · knip · npm audit · unitarias · compilación (entorno de pruebas)
   │                      · verificar:compilacion
   ├─ emuladores ──────── reglas (test:rules) · semilla + vehículos de prueba · guardia
   │                      · integración de @pia/datos · Playwright (sitio público + panel)
   ├─ seguridad ───────── SAST, SCA y secretos (Fluid Attacks) · npm audit
   └─ (opcional) vista previa del sitio público en un canal temporal de Hosting

 fusión en la rama de integración
   └─ todo lo anterior sobre el mismo commit ──► despliegue a PRUEBAS (WIF)
                                                  compilar · verificar · reglas + índices · dos sitios

 release publicado con etiqueta v<versión>
   └─ todo lo anterior sobre la etiqueta ──► aprobación manual ──► despliegue a PRODUCCIÓN (WIF propio)

 semanal y a mano: SAST/SCA/secretos otra vez; DAST solo contra PRUEBAS
```

### Revisión estática (≈ 5 min)

| Paso         | Comando                                                                                       | Qué comprueba                                                                                                                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependencias | `npm ci`                                                                                      | instalación exacta desde `package-lock.json`                                                                                                                                                                          |
| Lint y tipos | `npm run lint`                                                                                | ESLint (`eslint.config.mjs`: aplicaciones, scripts, pruebas, `firestore.rules`) y `npm run typecheck` (`tsc` de cada espacio de trabajo, de `tests/e2e` y del `tsconfig.json` raíz); reglas en `docs/convenciones.md` |
| Sin uso      | `npm run knip`                                                                                | archivos, exportaciones y dependencias sin uso (`knip.jsonc`); debe dar 0                                                                                                                                             |
| Auditoría    | `npm audit --omit=dev`                                                                        | vulnerabilidades conocidas en dependencias de producción; debe bloquear                                                                                                                                               |
| Unitarias    | `npm run test:unit`                                                                           | `node --test tests/unit/*.test.mjs` (CSP compilada, service worker) y Vitest de `@pia/datos`                                                                                                                          |
| Compilación  | `npm run build:publico -- --entorno <pruebas>` y `npm run build:admin -- --entorno <pruebas>` | `next build` + `postbuild.mjs` (CSP con hashes por página; falla ante manejadores `on…=` en línea)                                                                                                                    |
| Revisión     | `npm run verificar:compilacion -- --entorno <pruebas>`                                        | ver paso 3 del despliegue manual                                                                                                                                                                                      |

### Pruebas contra emuladores (≈ 5–8 min)

| Paso              | Comando                                    | Qué comprueba                                                                                            |
| ----------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Java 21           | (instalación en la máquina del pipeline)   | requisito de los emuladores                                                                              |
| Navegador         | `npm run test:e2e:instalar -- --with-deps` | Chromium de Playwright y dependencias del sistema                                                        |
| Reglas            | `npm run test:rules`                       | `tests/rules/*.test.mjs` en emuladores propios y vacíos                                                  |
| Integración y e2e | `npm run test:ci:emulador`                 | `firebase emulators:exec --only firestore,auth --project demo-pia "bash scripts/ci/pruebas-emulador.sh"` |
| Si falla          | guardar como artefacto                     | `playwright-report/`, `test-results/` y `*-debug.log` de los emuladores                                  |

`scripts/ci/pruebas-emulador.sh`, dentro de emuladores nuevos y vacíos:

1. `npm run seed -- --reset` (sin `seed.config.json` usa la cuenta de ejemplo `.test`, que solo existe en
   el emulador);
2. `npm run cargar:vehiculos -- tests/fixtures/vehiculos-publicos.fixture.json --reemplazar`;
3. `npm run verificar:semilla` (guardia: el emulador debe coincidir con la semilla);
4. `npm run test:emulador` (integración de `@pia/datos` contra las reglas reales);
5. `npm run test:e2e` (compila ambas aplicaciones con `--entorno emulador` y corre Playwright, proyectos
   `chromium` y `admin`; la guardia corre antes y después).

No corra dos compilaciones ni dos `test:e2e` a la vez en la misma máquina: comparten `dist/publico`,
`dist-admin` y los puertos de los emuladores.

#### Vehículos de prueba: `tests/fixtures/vehiculos-publicos.fixture.json`

La exportación real de la flota vive fuera del repositorio y no debe estar en el pipeline. Las pruebas
de `tests/e2e/vehiculos.spec.ts` necesitan placas concretas (`O-001BBH` ISUZU NPR 2008, `M-001BZD`,
`MO-001JWG`), así que se versiona una exportación mínima con el **mismo formato** (`generado`,
`resumen`, `instituciones`, `vehiculos`, `excluidos`): esos tres vehículos y `E-602904` (placa de
formato antiguo), con sus dos instituciones (MINEDUC, MSPAS). Se carga con el cargador normal, así que
también prueba el cargador.

La guardia (`scripts/firebase/verificar-semilla.mjs`) acepta la exportación real si existe y coincide
con el emulador, o la de prueba. Con `PIA_VEHICULOS_EXPORTACION=<ruta>` o `--vehiculos <ruta>` se fija
una sola.

### Seguridad

Escáneres gratuitos de Fluid Attacks (SAST, SCA, secretos) en cada cambio y una vez por semana, y DAST
solo programado o a mano y **solo contra el sitio de pruebas** (gasta lecturas de la cuota de
Firestore). Configuración, imágenes fijadas por digest y triaje: [`docs/seguridad/fluid-attacks.md`](seguridad/fluid-attacks.md).

### Despliegue a pruebas

Al fusionar en la rama de integración, después de que todo lo anterior pase sobre el mismo commit:

1. comprobar que existan las variables del entorno y que el destino no sea `pia-portal-integridad`;
2. comprobar que el proyecto de destino sea el `projectId` del archivo de entorno compilado;
3. compilar ambas aplicaciones y correr `verificar:compilacion`;
4. autenticarse con WIF (sin llave JSON);
5. `firebase deploy --only firestore:rules,firestore:indexes` (las reglas solo se despliegan si sus
   pruebas pasaron en la misma corrida);
6. `firebase deploy --only hosting:publico,hosting:admin`.

No carga ni modifica datos.

### Vista previa del sitio público (opcional)

Publica el sitio público de cada pull request en un canal temporal del proyecto de pruebas
(`firebase hosting:channel:deploy --only publico --expires 7d --no-authorized-domains`), con una cuenta
de servicio que solo tiene permisos de Hosting. **El panel no se previsualiza**: un canal del panel pondría el
inicio de sesión real del proyecto de pruebas en una URL temporal y obligaría a dar a la cuenta de
servicio permisos sobre Authentication.

**Riesgo que TI debe aceptar o cerrar:** quien pueda abrir pull requests desde ramas del repositorio
puede modificar el flujo en su rama y usar esa cuenta de servicio, que con `roles/firebasehosting.admin`
también podría publicar en el canal en vivo de los sitios de pruebas. Si no es aceptable, ponga
revisores obligatorios en el entorno `vista-previa` o no active la vista previa. Nunca la configure
para producción.

### Despliegue a producción

- Disparo recomendado: **solo** al publicar un release con etiqueta `v<versión>` (por ejemplo `v2.1.0`);
  sin disparo manual ni por push.
- Antes de pedir credenciales, comprobar: que producción esté activada a propósito (en el ejemplo, la
  variable de repositorio `PRODUCCION_ACTIVA=true`), que la etiqueta tenga la forma `v<versión>`, que no
  sea un pre-release, que exista `scripts/firebase/entornos/prod.config.js` y que no apunte a `demo-*`,
  al proyecto de pruebas ni a `pia-portal-integridad`.
- Correr todo el pipeline sobre la etiqueta.
- Pedir **aprobación manual** de al menos una persona distinta de quien publicó el release; solo
  después el trabajo recibe credenciales.
- Compilar con `--entorno prod`, revisar, autenticarse con la WIF **del proyecto de producción**,
  desplegar reglas + índices y los dos sitios.
- El proveedor de identidades de producción solo acepta tokens del entorno `produccion` con referencia
  `refs/tags/v*`, y la cuenta de servicio de pruebas no tiene ningún permiso en producción (ni al
  revés).

## Autenticación sin llaves: Workload Identity Federation

El pipeline no guarda llaves JSON de cuentas de servicio. Cada corrida presenta a Google un token OIDC
firmado por GitHub (o por la plataforma de CI que use TI); Google lo cambia por credenciales temporales
de una cuenta de servicio con permisos mínimos, solo si el token cumple una condición (repositorio,
entorno, rama o etiqueta).

Los comandos usan `gcloud` con una cuenta que tenga el rol de propietario (o de administrador de IAM)
del proyecto. Sustituya los marcadores `<…>`. El ejemplo es para el proyecto de **pruebas**; para
producción, ver «Activar producción».

### 1. Grupo y proveedor de identidades

```bash
PROYECTO=<id-del-proyecto-de-pruebas>
NUMERO=$(gcloud projects describe "$PROYECTO" --format='value(projectNumber)')
REPO='<ORGANIZACION>/<REPOSITORIO>'
REPO_ID='<ID_NUMERICO_DEL_REPOSITORIO>'                    # gh api repos/<ORGANIZACION>/<REPOSITORIO> --jq .id
POOL=github
PROVEEDOR=github-pia

# APIs que usan la federación y el despliegue.
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  cloudresourcemanager.googleapis.com serviceusage.googleapis.com firebase.googleapis.com \
  firebasehosting.googleapis.com firebaserules.googleapis.com firestore.googleapis.com \
  --project "$PROYECTO"

# Grupo y proveedor OIDC de GitHub. La condición exige el ID numérico del repositorio (no cambia si el
# repositorio se renombra y no lo puede reutilizar otro) y, además:
#   - entorno «pruebas» solo desde la rama de integración (aquí, firebase);
#   - entorno «vista-previa» solo en eventos pull_request.
gcloud iam workload-identity-pools create "$POOL" --project "$PROYECTO" --location global \
  --display-name "GitHub Actions"

gcloud iam workload-identity-pools providers create-oidc "$PROVEEDOR" --project "$PROYECTO" \
  --location global --workload-identity-pool "$POOL" --display-name "GitHub PIA" \
  --issuer-uri "https://token.actions.githubusercontent.com" \
  --attribute-mapping "google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.repository_id=assertion.repository_id,attribute.environment=assertion.environment,attribute.ref=assertion.ref,attribute.event_name=assertion.event_name" \
  --attribute-condition "assertion.repository_id == '${REPO_ID}' && ((assertion.environment == 'pruebas' && assertion.ref == 'refs/heads/firebase') || (assertion.environment == 'vista-previa' && assertion.event_name == 'pull_request'))"
```

### 2. Cuentas de servicio y permisos mínimos

Despliegue a pruebas: Hosting, reglas e índices de Firestore. **Sin acceso a los datos** (ni lectura ni
escritura de documentos) y sin permiso para crear bases de datos (si faltara la base `(default)`, el
despliegue falla en lugar de crearla en una región por defecto).

```bash
# Rol propio para los índices: roles/datastore.indexAdmin no incluye los permisos datastore.indexes.*
# (comprobado con `gcloud iam roles describe`), que son los que la CLI de Firebase comprueba antes de
# desplegar el destino firestore.
gcloud iam roles create piaDesplegarIndices --project "$PROYECTO" \
  --title "PIA: desplegar índices de Firestore" \
  --permissions datastore.indexes.list,datastore.indexes.get,datastore.indexes.create,datastore.indexes.update,datastore.indexes.delete,datastore.databases.get,datastore.databases.getMetadata

gcloud iam service-accounts create gha-despliegue-pruebas --project "$PROYECTO" \
  --display-name "GitHub Actions: despliegue a pruebas"
SA_DESPLIEGUE="gha-despliegue-pruebas@${PROYECTO}.iam.gserviceaccount.com"

for ROL in roles/firebasehosting.admin roles/firebaserules.admin \
           roles/serviceusage.serviceUsageConsumer "projects/${PROYECTO}/roles/piaDesplegarIndices"; do
  gcloud projects add-iam-policy-binding "$PROYECTO" --condition=None \
    --member "serviceAccount:${SA_DESPLIEGUE}" --role "$ROL"
done

# Solo las corridas del entorno «pruebas» pueden actuar como esa cuenta.
gcloud iam service-accounts add-iam-policy-binding "$SA_DESPLIEGUE" --project "$PROYECTO" \
  --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/${NUMERO}/locations/global/workloadIdentityPools/${POOL}/attribute.environment/pruebas"

# Vista previa (opcional): solo Hosting.
gcloud iam service-accounts create gha-vista-previa --project "$PROYECTO" \
  --display-name "GitHub Actions: vista previa del sitio público"
SA_PREVIA="gha-vista-previa@${PROYECTO}.iam.gserviceaccount.com"
for ROL in roles/firebasehosting.admin roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "$PROYECTO" --condition=None \
    --member "serviceAccount:${SA_PREVIA}" --role "$ROL"
done
gcloud iam service-accounts add-iam-policy-binding "$SA_PREVIA" --project "$PROYECTO" \
  --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/${NUMERO}/locations/global/workloadIdentityPools/${POOL}/attribute.environment/vista-previa"

# Valor de GCP_WIF_PROVIDER:
echo "projects/${NUMERO}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVEEDOR}"
```

Qué cubre cada rol (comprobado con `gcloud iam roles describe` y con el código de `firebase-tools`
15.40): `roles/firebasehosting.admin` incluye `firebase.projects.get` y `firebasehosting.sites.update`,
que la CLI exige antes de cualquier despliegue; `roles/firebaserules.admin`, crear y publicar conjuntos
de reglas (y `rulesets.test`, que la CLI usa para compilar); `serviceUsageConsumer`,
`serviceusage.services.get`, para comprobar que las APIs estén activas; `piaDesplegarIndices`, los
permisos `datastore.indexes.*` que la CLI comprueba para el destino `firestore` y la lectura de los
metadatos de la base. **No se ha probado un despliegue real con esta cuenta**: si la CLI informa de un
permiso que falta, añádalo al rol propio en lugar de dar un rol amplio (Editor/Propietario).

### 3. Entornos y variables en GitHub

_Settings → Environments_:

| Entorno        | Ramas/etiquetas permitidas                                                                                                           | Revisores                                                                                           | Variables                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `pruebas`      | rama de integración (`firebase`)                                                                                                     | opcional                                                                                            | `FIREBASE_PROJECT_ID`, `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT`                                                   |
| `vista-previa` | sin restricción (el token de un pull request lleva `refs/pull/<n>/merge`; la condición del proveedor exige el evento `pull_request`) | opcional (ver el riesgo arriba)                                                                     | las mismas tres, con la cuenta `gha-vista-previa`                                                                  |
| `produccion`   | etiquetas `v*`                                                                                                                       | **obligatorios** (al menos una persona distinta de quien publica el release; «Prevent self-review») | `FIREBASE_PROJECT_ID`, `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT`, `FIREBASE_SITIO_PUBLICO`, `FIREBASE_SITIO_ADMIN` |

Variables de repositorio (_Settings → Secrets and variables → Actions → Variables_):
`VISTA_PREVIA_ACTIVA=true` (solo si se quieren vistas previas) y, cuando corresponda,
`PRODUCCION_ACTIVA=true`. No hace falta ningún secreto.

Con `gh` (desde una cuenta con permisos de administración del repositorio):

```bash
gh api -X PUT repos/<ORGANIZACION>/<REPOSITORIO>/environments/pruebas
gh variable set FIREBASE_PROJECT_ID --env pruebas --body <id-del-proyecto-de-pruebas> --repo <ORGANIZACION>/<REPOSITORIO>
gh variable set GCP_WIF_PROVIDER --env pruebas --body "projects/<NÚMERO>/locations/global/workloadIdentityPools/github/providers/github-pia" --repo <ORGANIZACION>/<REPOSITORIO>
gh variable set GCP_SERVICE_ACCOUNT --env pruebas --body gha-despliegue-pruebas@<id-del-proyecto-de-pruebas>.iam.gserviceaccount.com --repo <ORGANIZACION>/<REPOSITORIO>
```

(La política de ramas del entorno y los revisores se configuran más cómodamente desde la interfaz.)

### 4. Protección de la rama y de las etiquetas

_Settings → Rules → Rulesets_, sobre la rama de integración:

- Exigir pull request antes de fusionar, con **una aprobación** como mínimo; descartar aprobaciones
  viejas al subir commits nuevos; exigir que se resuelvan las conversaciones.
- **Comprobaciones obligatorias** (deben haber corrido al menos una vez para aparecer en la lista). En
  los ejemplos son dos, ambas del flujo `CI`:
  `Lint, tipos, unitarias y compilación de publicación` y
  `Reglas, integración y e2e (emuladores)`; más las del flujo de seguridad que se decidan. Exigir que la
  rama esté al día.
- **Sin pushes directos** ni forzados, y sin borrado de la rama; sin excepciones para administradores.
- Opcional: exigir commits firmados.

Sobre las etiquetas `v*`: solo quienes mantienen el proyecto pueden crearlas; no se pueden mover ni
borrar. Opcional: exigir etiquetas firmadas.

Además: _Settings → Actions → General_ → «Fork pull request workflows»: exigir aprobación para
colaboradores externos; permisos por defecto del `GITHUB_TOKEN`: **solo lectura**.

## Entornos: pruebas y producción

|                    | Pruebas                                                                                                    | Producción                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Proyecto           | uno propio de TI (el equipo desarrollador usó `pia-dev-6ffaa`, que es suyo y no forma parte de la entrega) | proyecto **nuevo** bajo una cuenta institucional del CNC       |
| Archivo de entorno | `scripts/firebase/entornos/<pruebas>.config.js`                                                            | `scripts/firebase/entornos/prod.config.js` (no existe todavía) |
| Despliegue         | automático al fusionar                                                                                     | solo con release `v*` y aprobación                             |
| Datos              | semilla y flota de prueba o real, a criterio de TI                                                         | contenido revisado por el CNC y flota revisada                 |
| DAST               | sí                                                                                                         | solo con autorización escrita del CNC                          |
| Vista previa       | opcional                                                                                                   | nunca                                                          |

Producción y pruebas son proyectos separados, no bases de datos con nombre dentro de un mismo proyecto.
El proyecto `pia-portal-integridad` (creado desde Google AI Studio, ligado a una cuenta personal) solo
sirve como referencia hasta el cambio y después se retira: no debe usarse como producción.

### Activar producción

1. Crear el proyecto de Firebase con la **cuenta institucional del CNC** (Authentication con correo y
   contraseña, Firestore `(default)` edición Standard en la región decidida, dos sitios de Hosting: el
   público y el del panel). Detalle en [`docs/checklist-cnc-ti.md`](checklist-cnc-ti.md), fase 2.
2. Añadir `scripts/firebase/entornos/prod.config.js` con la configuración web del proyecto (copia de
   `dev.config.js` con los valores de producción, incluido el `measurementId` de Google Analytics del
   proyecto de producción, nunca el de desarrollo). Los scripts de compilación rechazan
   `pia-portal-integridad`; el flujo de ejemplo rechaza además `pia-dev-6ffaa` y `demo-*`. Opcional:
   añadir los destinos del proyecto a `.firebaserc` (`targets.<id>.hosting.publico/admin`); si no, el
   flujo de ejemplo los asigna en la máquina del pipeline con `FIREBASE_SITIO_PUBLICO`/`FIREBASE_SITIO_ADMIN`.
3. Repetir los pasos 1 y 2 de «Autenticación sin llaves» **en el proyecto de producción** (grupo,
   proveedor y cuenta `gha-despliegue-produccion` propios), con esta condición del proveedor:
   `assertion.repository_id == '<REPO_ID>' && assertion.environment == 'produccion' && assertion.ref.startsWith('refs/tags/v')`
   y el `principalSet` de `attribute.environment/produccion`. No dé a la cuenta de pruebas ningún rol
   en producción.
4. Crear el entorno `produccion` (etiquetas `v*`, revisores obligatorios) con sus cinco variables.
5. Aplicar los ajustes de consola de [`docs/seguridad/configuracion-firebase.md`](seguridad/configuracion-firebase.md).
6. Hacer la carga inicial a mano (ver [`docs/base-de-datos-firebase.md`](base-de-datos-firebase.md),
   «Cargar datos en un proyecto real»).
7. Definir la variable de repositorio `PRODUCCION_ACTIVA=true`.

### Promover una versión a producción

1. Verificar en pruebas (sitio público y panel) el commit que se quiere publicar.
2. Crear la etiqueta y el release desde ese commit:
   `gh release create v2.1.0 --target <commit> --title "v2.1.0" --notes "…"`.
3. El pipeline corre todas las pruebas sobre la etiqueta y espera la aprobación del entorno
   `produccion`. Un revisor la aprueba (en GitHub, pestaña _Actions_).
4. Comprobar el sitio y el panel de producción (paso 5 del despliegue manual).

## Revertir un despliegue

**Hosting** (cada sitio por separado):

- Consola de Firebase → _Hosting_ → el sitio → _Historial de versiones_ → en la versión buena,
  ⋮ → _Revertir_. Es inmediato y no toca Firestore.
- O con la CLI (persona con permisos de Hosting):
  `npx firebase hosting:clone <sitio>@<versión> <sitio>:live --project <id>` (la versión se ve en el
  historial).
- La vía normal sigue siendo `git revert` + pull request: al fusionarse, el pipeline vuelve a probar y
  desplegar todo.

**Reglas de Firestore:**

- Consola → _Firestore Database_ → _Reglas_ → historial (a la izquierda) → elegir la versión anterior →
  _Publicar_. Se aplica en alrededor de un minuto.
- O `git revert` del cambio de `firestore.rules` y pull request (pasa otra vez por `test:rules`).

**Índices:** el despliegue nunca borra índices (no usa `--force`); un índice que sobre se borra a mano
en la consola. Hoy `firestore.indexes.json` no define ninguno.

**Datos:** un despliegue no cambia datos. Para revertir datos hace falta una copia previa (exportación
o recuperación a un momento determinado); ver [`docs/base-de-datos-firebase.md`](base-de-datos-firebase.md),
«Copias de seguridad».

En producción, para volver a una versión anterior completa, publique un release nuevo desde la
etiqueta buena (por ejemplo `v2.1.1` sobre el commit de `v2.0.0`).

## Qué no se automatiza, y por qué

| Tarea                                                                             | Por qué no                                                                                                                                                                                               |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carga inicial, primera cuenta de administración y carga de vehículos              | Escriben datos reales y la flota revisada; debe hacerlas una persona designada, con una credencial que el pipeline no tiene. Las cuentas de servicio del pipeline no pueden leer ni escribir documentos. |
| Crear proyectos, bases de datos, sitios, apps web y proveedores de Authentication | Decisiones de una sola vez (región, propietario institucional, facturación) que no deben depender de un flujo.                                                                                           |
| Cuentas de los operadores del panel                                               | Las crea un administrador; ver [`docs/admin-next.md`](admin-next.md).                                                                                                                                    |
| Despliegue a producción sin aprobación                                            | Siempre pasa por revisores obligatorios.                                                                                                                                                                 |
| Vista previa del panel                                                            | Expondría el inicio de sesión real en URL temporales.                                                                                                                                                    |
| Cualquier operación sobre `pia-portal-integridad`                                 | Proyecto personal de la persona de contacto del CNC: solo referencia.                                                                                                                                    |
| Pruebas con la flota real                                                         | La exportación real está fuera del repositorio; el pipeline usa la exportación de prueba.                                                                                                                |

## Adaptar los flujos de ejemplo

Los archivos de [`docs/ejemplos/github-actions/`](ejemplos/github-actions/LEEME.md) implementan todo lo
anterior en GitHub Actions. Para usarlos:

1. Copiarlos a `.github/workflows/` y `.github/dependabot.yml` (comandos en el LÉEME de esa carpeta).
2. Reemplazar `pia-dev-6ffaa` (proyecto de pruebas del equipo desarrollador) por el proyecto de pruebas
   de TI en `desplegar-pruebas.yml`, `vista-previa.yml`, `seguridad.yml` (trabajo `dast`) y
   `.fluidattacks/dast.yaml`.
3. Si la rama de integración no se llama `firebase`, cambiarla en los disparadores, en la condición del
   proveedor de WIF y en la política del entorno `pruebas`.
4. Hacer la configuración única de arriba (WIF, cuentas de servicio, entornos, protección de ramas).
5. Abrir un pull request de prueba y comprobar que las dos comprobaciones de `CI` aparecen y pasan antes
   de marcarlas como obligatorias.

| Flujo de ejemplo           | Disparo                                                            | Permisos                            | Entorno de GitHub |
| -------------------------- | ------------------------------------------------------------------ | ----------------------------------- | ----------------- |
| `ci.yml`                   | pull request a `firebase`, manual y como flujo reutilizable        | `contents: read`                    | ninguno           |
| `seguridad.yml`            | pull request, push a `main`/`firebase`, lunes 13:30 UTC, manual    | por trabajo, mínimos                | ninguno           |
| `desplegar-pruebas.yml`    | push a `firebase`, manual                                          | `contents: read`, `id-token: write` | `pruebas`         |
| `vista-previa.yml`         | pull request (si `VISTA_PREVIA_ACTIVA=true` y no viene de un fork) | `contents: read`, `id-token: write` | `vista-previa`    |
| `desplegar-produccion.yml` | `release: published` (si `PRODUCCION_ACTIVA=true`)                 | `contents: read`, `id-token: write` | `produccion`      |

### Acciones usadas (fijadas por SHA)

| Acción                       | Versión | Commit                                     |
| ---------------------------- | ------- | ------------------------------------------ |
| `actions/checkout`           | v7.0.1  | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node`         | v7.2.0  | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/setup-java`         | v6.3.0  | `d1374f8ac74474200d16ef8ecee22c7ae7a51880` |
| `actions/cache`              | v6.1.0  | `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` |
| `actions/upload-artifact`    | v7.0.2  | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| `google-github-actions/auth` | v3.0.0  | `7c6bc770dae815cd3e89ee6cdf493a5fab2cc093` |

`seguridad.yml` fija `actions/checkout` y `actions/setup-node` con los mismos SHA (comprobados contra
las etiquetas de GitHub el 2026-12-19); sus acciones propias se describen en
[`docs/seguridad/fluid-attacks.md`](seguridad/fluid-attacks.md). Cada SHA se obtuvo de la etiqueta del
release en la API de GitHub (`git/ref/tags/<versión>`) y se comprobó que el commit existe y que su
`action.yml` tiene las entradas que usan los flujos. Revíselos antes de activarlos: pueden haber salido
versiones nuevas.

### Estado de la validación (2026-12-18)

- `actionlint` 1.7.12 (con `shellcheck`) sobre los flujos de despliegue y CI: sin errores.
  `shellcheck` sobre `scripts/ci/pruebas-emulador.sh`: sin avisos.
- La secuencia de la revisión estática y de las pruebas contra emuladores se corrió completa, con
  `CI=true`, en una copia aislada del repositorio: todo pasó (reglas 24/24, unitarias 61 + 313,
  integración 19/19, Playwright 91/91; la guardia OK antes y después). Las suites crecieron después de
  esa fecha; los totales vigentes están en [`docs/checklist-entrega.md`](checklist-entrega.md).
- `verificar:compilacion` falla, como debe, sobre una compilación `--entorno emulador`.
- **No se probó en GitHub**: disparadores, entornos, aprobaciones, la federación de identidades ni un
  despliegue real con las cuentas de servicio. TI debe hacer esa primera prueba.
