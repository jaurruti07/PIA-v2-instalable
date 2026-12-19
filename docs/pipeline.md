# Pipeline de CI/CD (GitHub Actions) — rama Firebase

Este documento describe la integración continua y los despliegues automáticos del Portal de
Integridad Activa (PIA) en su rama Firebase: el sitio público (`apps/publico` → `dist/publico`) y el
panel de administración (`apps/admin` → `dist-admin`), sobre Firestore y Firebase Authentication.

Decisión del responsable (2026-12-18): **el entorno de pruebas (`pia-dev-6ffaa`) se despliega
automáticamente**; **producción queda preparada pero inactiva** hasta que exista su proyecto bajo una
cuenta institucional del CNC.

## Condición previa: un repositorio donde se puedan configurar flujos

Nada de esto corre todavía. La rama `firebase` solo existe en una copia local y el remoto `origin` es
el repositorio personal de la persona de contacto del CNC. Para que el pipeline funcione, el código
debe vivir en un repositorio de GitHub donde el equipo pueda:

- subir `.github/workflows/` (permiso de escritura sobre flujos),
- crear entornos (`pruebas`, `vista-previa`, `produccion`) con variables y revisores,
- configurar reglas de protección de ramas y etiquetas.

Lo recomendable es una organización de GitHub institucional del CNC, con el repositorio a nombre de la
organización y no de una persona. Mientras tanto, los flujos están validados localmente (ver
«Validación local» al final), pero no se han ejecutado en GitHub.

## Flujo

```
 pull request → firebase
   ├─ ci.yml ──────────── estatico: npm ci · lint + tipos · knip · npm audit · unitarias · compilación --entorno dev
   │                                · revisión de la compilación (CSP, sin emuladores, sin internos)
   │                      emuladores: reglas (emulators:exec) · semilla + vehículos de prueba
   │                                · guardia · integración @pia/datos · Playwright (público + panel)
   └─ vista-previa.yml ── (si VISTA_PREVIA_ACTIVA=true y la rama no viene de un fork)
                          compila el sitio público --entorno dev → canal pr-<n> en pia-dev-6ffaa
                          (caduca en 7 días; el panel no se previsualiza)

 push → firebase (fusión del pull request)
   └─ desplegar-pruebas.yml
        ci (ci.yml completo, mismo commit) ──► desplegar [entorno «pruebas», WIF]
                                                 compila ambos --entorno dev · revisa
                                                 firestore:rules + firestore:indexes
                                                 hosting:publico + hosting:admin
                                                 (sin cargas de datos)

 release publicado con etiqueta v* (p. ej. v2.1.0)
   └─ desplegar-produccion.yml        ── INACTIVO hasta PRODUCCION_ACTIVA=true ──
        preparado (¿activado? ¿prod.config.js? ¿proyecto permitido?)
          └─► ci (ci.yml completo sobre la etiqueta)
                └─► desplegar [entorno «produccion»: aprobación manual, WIF del proyecto de prod]
                      compila ambos --entorno prod · revisa · reglas + índices · los dos sitios
```

## Qué hace cada flujo

### `.github/workflows/ci.yml` — integración continua

Se dispara en cada pull request hacia `firebase`, a mano (`workflow_dispatch`) y como flujo
reutilizable desde los dos flujos de despliegue. Permisos: `contents: read`. Sin secretos ni
credenciales: todo corre contra los emuladores con el proyecto ficticio `demo-pia`. Una corrida nueva
del mismo pull request cancela la anterior.

Todos los flujos toman la versión de Node de `.nvmrc` (`node-version-file: .nvmrc`, hoy 22); ya no hay
variable `NODE_VERSION`. `package.json` declara `engines.node` `^22.12.0 || ^24.0.0` (localmente solo se
probó Node 22).

Trabajo **`estatico`** (≈ 5 min):

| Paso | Comando | Qué comprueba |
|---|---|---|
| Dependencias | `npm ci` (caché de npm) | instalación exacta desde `package-lock.json` |
| Lint y tipos | `npm run lint` | `eslint .` con el único `eslint.config.mjs` de la raíz (aplicaciones, TypeScript, scripts y pruebas `.mjs`, `firestore.rules`) y `npm run typecheck` (`tsc` de cada espacio de trabajo, de `tests/e2e` y del `tsconfig.json` raíz); reglas en `docs/convenciones.md` |
| Sin uso | `npm run knip` | archivos, exportaciones y dependencias sin uso (`knip.jsonc`) |
| Auditoría | `npm audit --omit=dev` | vulnerabilidades conocidas en las dependencias de producción; **bloquea** |
| Unitarias | `npm run test:unit` | `node --test tests/unit/*.test.mjs` (pruebas de CSP `csp-admin`/`csp-publico`) y Vitest de `@pia/datos` |
| Compilación | `npm run build:publico -- --entorno dev` y `npm run build:admin -- --entorno dev` | `next build` + `postbuild.mjs` (CSP con hashes por página; falla ante manejadores `on…=` en línea) |
| Revisión | `npm run verificar:compilacion -- --entorno dev` | `scripts/ci/verificar-compilacion.mjs`: cada página trae su `<meta>` de CSP sin `'unsafe-inline'`/`'unsafe-eval'` en `script-src`; ningún archivo menciona un origen de emulador (`127.0.0.1`/`localhost` en 8085, 9099, 4000, 4400, 9150); no se publican `.env`, reglas, `seed.config`, credenciales, registros ni mapas de fuente; nunca aparece `pia-portal-integridad`; aparece el `projectId` del entorno |

Trabajo **`emuladores`** (≈ 5–8 min):

| Paso | Comando | Qué comprueba |
|---|---|---|
| Java 21 | `actions/setup-java` (Temurin 21) | firebase-tools 15 exige Java 21 para los emuladores |
| Cachés | `~/.cache/firebase/emulators` y `~/.cache/ms-playwright` | clave = versión de firebase-tools / de Playwright |
| Chromium | `npm run test:e2e:instalar -- --with-deps` | navegador y dependencias del sistema |
| Reglas | `npm run test:rules` | `firebase emulators:exec` propio, vacío: `tests/rules/*.test.mjs` |
| Integración + e2e | `npm run test:ci:emulador` | `firebase emulators:exec --only firestore,auth --project demo-pia "bash scripts/ci/pruebas-emulador.sh"` |
| Si falla | `actions/upload-artifact` | informe HTML de Playwright (`playwright-report/`), trazas (`test-results/`) y `*-debug.log` de los emuladores, 7 días |

`scripts/ci/pruebas-emulador.sh`, dentro de emuladores nuevos y vacíos:

1. `npm run seed -- --reset` (sin `seed.config.json` usa la cuenta de ejemplo `.test`, solo en el emulador);
2. `npm run cargar:vehiculos -- tests/fixtures/vehiculos-publicos.fixture.json --reemplazar`;
3. `npm run verificar:semilla` (guardia);
4. `npm run test:emulador` (integración de `@pia/datos` contra las reglas reales);
5. `npm run test:e2e` (compila ambas aplicaciones con `--entorno emulador` y corre Playwright, proyectos
   `chromium` y `admin`; la guardia corre antes y después).

#### Vehículos de prueba: `tests/fixtures/vehiculos-publicos.fixture.json`

La exportación real (`../../salida/vehiculos_publicos.json`, 4 612 vehículos) vive fuera del
repositorio y no existe en la CI. Las pruebas de `tests/e2e/vehiculos.spec.ts` necesitan placas
concretas (`O-001BBH` ISUZU NPR 2008, `M-001BZD`, `MO-001JWG`), así que se versiona una exportación
mínima con el **mismo formato** (`generado`, `resumen`, `instituciones`, `vehiculos`, `excluidos`):
esos tres vehículos y `E-602904` (placa de formato antiguo), con solo los campos públicos que ya tiene
la exportación, y sus dos instituciones (MINEDUC, MSPAS). Se carga con el cargador normal
(`cargar:vehiculos`), así que también prueba el cargador.

La guardia (`scripts/firebase/verificar-semilla.mjs`) acepta, sin configuración, cualquiera de las dos:
la exportación real si existe y coincide con el emulador, o la de prueba. Con
`PIA_VEHICULOS_EXPORTACION=<ruta>` o `--vehiculos <ruta>` se fija una sola. En una máquina local se
puede seguir trabajando con la flota real; para dejar el emulador local como en la CI:

```bash
npm run seed -- --reset
npm run cargar:vehiculos -- tests/fixtures/vehiculos-publicos.fixture.json --reemplazar
```

### `.github/workflows/desplegar-pruebas.yml` — despliegue a pruebas

- Disparo: push a `firebase` (es decir, al fusionar un pull request) y `workflow_dispatch` desde
  `firebase`. Un despliegue a la vez (`concurrency`, sin cancelar uno en curso).
- Trabajo `ci`: llama a `ci.yml` (todas las pruebas, incluidas las de reglas) sobre el mismo commit.
- Trabajo `desplegar` (`needs: ci`, entorno de GitHub **`pruebas`**, permisos `contents: read` +
  `id-token: write`):
  1. comprueba que existan las variables del entorno y que el destino no sea `pia-portal-integridad`;
  2. comprueba que `FIREBASE_PROJECT_ID` sea el `projectId` de `scripts/firebase/entornos/dev.config.js`;
  3. compila ambas aplicaciones con `--entorno dev` y corre la revisión de la compilación;
  4. se autentica con Workload Identity Federation (`google-github-actions/auth`, sin llave JSON);
  5. `firebase deploy --only firestore:rules,firestore:indexes` (las reglas solo se despliegan si sus
     pruebas pasaron en esta misma corrida: `needs: ci`);
  6. `firebase deploy --only hosting:publico,hosting:admin` (sitios `pia-dev-6ffaa` y
     `pia-dev-6ffaa-admin`, según `.firebaserc`).
- No carga ni modifica datos.

Variables (`vars`, no secretos) del entorno `pruebas`:

| Variable | Valor |
|---|---|
| `FIREBASE_PROJECT_ID` | `pia-dev-6ffaa` |
| `GCP_WIF_PROVIDER` | `projects/<NÚMERO>/locations/global/workloadIdentityPools/github/providers/github-pia` |
| `GCP_SERVICE_ACCOUNT` | `gha-despliegue-pruebas@pia-dev-6ffaa.iam.gserviceaccount.com` |

### `.github/workflows/vista-previa.yml` — vista previa del sitio público por pull request

- Solo corre si la variable de repositorio `VISTA_PREVIA_ACTIVA` es `true` y el pull request viene de
  una rama del mismo repositorio (nunca de un fork: GitHub no da token OIDC ni variables a los forks,
  y además la condición del trabajo lo descarta).
- Compila el sitio público con `--entorno dev`, lo revisa y lo publica en el canal `pr-<número>` del
  sitio `pia-dev-6ffaa` con `firebase hosting:channel:deploy --only publico --expires 7d
  --no-authorized-domains`. La URL queda en el resumen de la corrida.
- **El panel no se previsualiza**: un canal del panel pondría el inicio de sesión real del proyecto de
  pruebas en una URL temporal y obligaría a dar a la cuenta de servicio permisos sobre Authentication
  (dominios autorizados). El sitio público no usa Authentication, por eso `--no-authorized-domains`.
- Usa el entorno `vista-previa` con su propia cuenta de servicio `gha-vista-previa`, que solo tiene
  Hosting en `pia-dev-6ffaa` (sin reglas, sin índices, sin datos) y se niega a publicar fuera de
  `pia-dev-6ffaa`.
- **Riesgo aceptado (solo pruebas):** quien pueda abrir pull requests desde ramas del repositorio puede
  cambiar el flujo en su rama y usar esa cuenta de servicio, que con `roles/firebasehosting.admin`
  también podría publicar en el canal en vivo de los sitios de pruebas. Si eso no es aceptable, ponga
  revisores obligatorios en el entorno `vista-previa` (cada vista previa espera aprobación) o deje
  `VISTA_PREVIA_ACTIVA` sin definir. Nunca se configura para producción.

Variables del entorno `vista-previa`: las mismas tres que `pruebas`, con
`GCP_SERVICE_ACCOUNT=gha-vista-previa@pia-dev-6ffaa.iam.gserviceaccount.com`.

### `.github/workflows/desplegar-produccion.yml` — producción (preparado, inactivo)

- Disparo: **solo** `release: published` (un release de GitHub publicado). No hay disparo manual ni
  por push.
- Trabajo `preparado` (sin credenciales ni entorno): falla con un mensaje claro si la variable de
  repositorio `PRODUCCION_ACTIVA` no es `true`, si la etiqueta no es `v<versión>`, si es un
  pre-release, si falta `scripts/firebase/entornos/prod.config.js` o si ese archivo apunta a `demo-*`,
  `pia-dev-6ffaa` o `pia-portal-integridad`. Hoy falla siempre aquí: el proyecto no existe.
- Trabajo `ci`: `ci.yml` completo sobre la etiqueta.
- Trabajo `desplegar` (entorno **`produccion`** con revisores obligatorios: GitHub pide la aprobación
  antes de que el trabajo reciba credenciales): vuelve a rechazar cualquier variable que mencione
  `pia-dev-6ffaa`, `pia-portal-integridad` o `demo-*`; exige que `FIREBASE_PROJECT_ID` sea el
  `projectId` de `prod.config.js`; compila con `--entorno prod`, revisa, se autentica con WIF del
  proyecto de producción, asigna los sitios a los destinos `publico`/`admin` en el runner y despliega
  reglas + índices y los dos sitios.
- Además de esas comprobaciones, el proveedor de identidades de producción solo acepta tokens del
  entorno `produccion` con referencia `refs/tags/v*`, y la cuenta de servicio de pruebas no tiene
  ningún permiso en el proyecto de producción (ni al revés).

Variables del entorno `produccion`: `FIREBASE_PROJECT_ID`, `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT`,
`FIREBASE_SITIO_PUBLICO`, `FIREBASE_SITIO_ADMIN`.

## Configuración única

Los comandos usan `gcloud` con una cuenta que tenga el rol de propietario (o de administrador de IAM)
del proyecto. Sustituya los marcadores `<…>`.

### 1. Federación de identidades (Workload Identity Federation) en `pia-dev-6ffaa`

```bash
PROYECTO=pia-dev-6ffaa
NUMERO=$(gcloud projects describe "$PROYECTO" --format='value(projectNumber)')
REPO='<ORGANIZACION>/<REPOSITORIO>'                       # p. ej. cnc-gt/pia-portal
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
#   - entorno «pruebas» solo desde la rama firebase;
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

Qué cubre cada rol (comprobado con `gcloud iam roles describe` y con el código de firebase-tools
15.40): `roles/firebasehosting.admin` incluye `firebase.projects.get` y `firebasehosting.sites.update`,
que la CLI exige antes de cualquier despliegue; `roles/firebaserules.admin`, crear y publicar
conjuntos de reglas (y `rulesets.test`, que la CLI usa para compilar); `serviceUsageConsumer`,
`serviceusage.services.get`, para comprobar que las APIs estén activas; `piaDesplegarIndices`, los
permisos `datastore.indexes.*` que la CLI comprueba para el destino `firestore` y la lectura de los
metadatos de la base. No se ha probado aún un despliegue real con esta cuenta: si la CLI informa
de un permiso que falta, añádalo al rol propio en lugar de dar un rol amplio (Editor/Propietario).

### 3. Entornos y variables en GitHub

*Settings → Environments*:

| Entorno | Ramas/etiquetas permitidas | Revisores | Variables |
|---|---|---|---|
| `pruebas` | rama `firebase` | opcional | `FIREBASE_PROJECT_ID`, `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT` |
| `vista-previa` | sin restricción (el token de un pull request lleva `refs/pull/<n>/merge`; la condición del proveedor exige el evento `pull_request`) | opcional (ver riesgo arriba) | las mismas tres, con la cuenta `gha-vista-previa` |
| `produccion` | etiquetas `v*` | **obligatorios** (al menos una persona distinta de quien publica el release; «Prevent self-review») | `FIREBASE_PROJECT_ID`, `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT`, `FIREBASE_SITIO_PUBLICO`, `FIREBASE_SITIO_ADMIN` |

Variables de repositorio (*Settings → Secrets and variables → Actions → Variables*):
`VISTA_PREVIA_ACTIVA=true` (solo si se quieren vistas previas) y, más adelante,
`PRODUCCION_ACTIVA=true`. No hace falta ningún secreto.

Con `gh` (desde una cuenta con permisos de administración del repositorio):

```bash
gh api -X PUT repos/<ORGANIZACION>/<REPOSITORIO>/environments/pruebas
gh variable set FIREBASE_PROJECT_ID --env pruebas --body pia-dev-6ffaa --repo <ORGANIZACION>/<REPOSITORIO>
gh variable set GCP_WIF_PROVIDER --env pruebas --body "projects/<NÚMERO>/locations/global/workloadIdentityPools/github/providers/github-pia" --repo <ORGANIZACION>/<REPOSITORIO>
gh variable set GCP_SERVICE_ACCOUNT --env pruebas --body gha-despliegue-pruebas@pia-dev-6ffaa.iam.gserviceaccount.com --repo <ORGANIZACION>/<REPOSITORIO>
```

(La política de ramas del entorno y los revisores se configuran más cómodamente desde la interfaz.)

### 4. Protección de la rama y de las etiquetas

*Settings → Rules → Rulesets*, sobre la rama `firebase`:

- Exigir pull request antes de fusionar, con **una aprobación** como mínimo; descartar aprobaciones
  viejas al subir commits nuevos; exigir que se resuelvan las conversaciones.
- **Comprobaciones obligatorias** (deben haber corrido al menos una vez para aparecer en la lista):
  `Lint, tipos, unitarias y compilación de publicación` y `Reglas, integración y e2e (emuladores)`
  (ambas de `CI`), más las del flujo de seguridad (`.github/workflows/seguridad.yml`) que se decidan.
  Exigir que la rama esté al día con `firebase`.
- **Sin pushes directos** ni forzados, y sin borrado de la rama; sin excepciones para administradores.
- Opcional: exigir commits firmados.

Sobre las etiquetas `v*`: solo quienes mantienen el proyecto pueden crearlas; no se pueden mover ni
borrar. Opcional: exigir etiquetas firmadas.

Además: *Settings → Actions → General* → «Fork pull request workflows»: exigir aprobación para
colaboradores externos; permisos por defecto del `GITHUB_TOKEN`: **solo lectura**.

## Revertir un despliegue

**Hosting** (cada sitio por separado):

- Consola de Firebase → *Hosting* → el sitio → *Historial de versiones* → en la versión buena,
  ⋮ → *Revertir*. Es inmediato y no toca Firestore.
- O con la CLI (persona con permisos de Hosting):
  `npx firebase hosting:clone <sitio>@<versión> <sitio>:live --project <id>` (la versión se ve en el historial).
- La vía normal sigue siendo `git revert` + pull request: al fusionarse, `desplegar-pruebas.yml`
  vuelve a desplegar todo con las pruebas.

**Reglas de Firestore:**

- Consola → *Firestore Database* → *Reglas* → historial (a la izquierda) → elegir la versión anterior →
  *Publicar*. Se aplica en alrededor de un minuto.
- O `git revert` del cambio de `firestore.rules` y pull request (pasa otra vez por `test:rules`).

**Índices:** el despliegue nunca borra índices (no usa `--force`); un índice nuevo que sobre se borra a
mano en la consola.

En producción, el procedimiento es el mismo; para volver a una versión anterior completa, publique un
release nuevo desde la etiqueta buena (p. ej. `v2.1.1` sobre el commit de `v2.0.0`).

## Promover a producción (cuando exista)

1. Verificar en pruebas (`https://pia-dev-6ffaa.web.app` y el panel) el commit que se quiere publicar.
2. Crear la etiqueta y el release desde ese commit de `firebase`:
   `gh release create v2.1.0 --target <commit> --title "v2.1.0" --notes "…"`.
3. `desplegar-produccion.yml` corre la CI sobre la etiqueta y espera la aprobación del entorno
   `produccion`. Un revisor la aprueba en la pestaña *Actions*.
4. Comprobar el sitio y el panel de producción.

### Activar producción

1. Crear el proyecto de Firebase con la **cuenta institucional del CNC** (Authentication con correo y
   contraseña, Firestore `(default)` edición Standard, la región decidida, dos sitios de Hosting:
   el público y el del panel). Ver «Despliegue a un proyecto real» en el README.
2. Añadir `scripts/firebase/entornos/prod.config.js` con la configuración web del proyecto (copia de
   `dev.config.js` con los valores del proyecto de producción; son públicos por diseño). Los scripts de
   compilación rechazan `pia-portal-integridad`; el flujo rechaza además `pia-dev-6ffaa` y `demo-*`.
   Opcional: añadir los destinos del proyecto a `.firebaserc` (`targets.<id>.hosting.publico/admin`);
   si no, el flujo los asigna en el runner con `FIREBASE_SITIO_PUBLICO`/`FIREBASE_SITIO_ADMIN`.
3. Repetir los pasos 1 y 2 de «Configuración única» **en el proyecto de producción** (grupo, proveedor
   y cuenta `gha-despliegue-produccion` propios), con esta condición del proveedor:
   `assertion.repository_id == '<REPO_ID>' && assertion.environment == 'produccion' && assertion.ref.startsWith('refs/tags/v')`
   y el `principalSet` de `attribute.environment/produccion`. No dé a la cuenta de pruebas ningún rol
   en producción.
4. Crear el entorno `produccion` (etiquetas `v*`, revisores obligatorios) con sus cinco variables.
5. Revisar `firestore.rules` (operadores y roles) para producción: ninguna cuenta personal.
6. Definir la variable de repositorio `PRODUCCION_ACTIVA=true`.
7. La carga inicial (semilla, primer administrador, flota de vehículos) la hace a mano una persona
   designada, como indica el README; el pipeline no la hace.

## Qué NO está automatizado y por qué

| Tarea | Por qué no |
|---|---|
| Semilla, primer administrador y carga de vehículos (`seed.mjs --produccion`, `cargar-vehiculos.mjs --produccion`) | Escriben datos reales y la flota revisada; debe hacerlas una persona designada, con una credencial que el pipeline no tiene. Las cuentas de servicio del pipeline no pueden leer ni escribir documentos. |
| Crear proyectos, bases de datos, sitios, apps web y proveedores de Authentication | Decisiones de una sola vez (región, propietario institucional, facturación) que no deben depender de un flujo. |
| Cuentas de operadores del panel | Se crean desde el propio panel por un administrador. |
| Despliegue a producción sin aprobación | Siempre pasa por el entorno `produccion` con revisores obligatorios. |
| Vista previa del panel | Expondría el inicio de sesión real del proyecto en URL temporales (ver arriba). |
| Cualquier operación sobre `pia-portal-integridad` | Proyecto personal de la persona de contacto: solo referencia. |
| Pruebas con la flota real en la CI | La exportación real está fuera del repositorio; la CI usa la exportación de prueba. Las pruebas con la flota completa se corren localmente. |

## Acciones usadas (fijadas por SHA)

| Acción | Versión | Commit |
|---|---|---|
| `actions/checkout` | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node` | v7.2.0 | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/setup-java` | v6.3.0 | `d1374f8ac74474200d16ef8ecee22c7ae7a51880` |
| `actions/cache` | v6.1.0 | `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` |
| `actions/upload-artifact` | v7.0.2 | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |
| `google-github-actions/auth` | v3.0.0 | `7c6bc770dae815cd3e89ee6cdf493a5fab2cc093` |

`seguridad.yml` fija `actions/checkout` y `actions/setup-node` con los mismos SHA (comprobados contra
las etiquetas de GitHub el 2026-12-19); sus acciones propias se describen en
`docs/seguridad/fluid-attacks.md`.

Cada SHA se obtuvo de la etiqueta del release en la API de GitHub (`git/ref/tags/<versión>`) y se
comprobó que el commit existe y que su `action.yml` tiene las entradas que usan los flujos.
`google-github-actions/auth` queda en v3.0.0 a propósito: v3.1.0 se publicó el mismo día en que se
escribió este pipeline (2026-12-18); conviene dejar que Dependabot la proponga más adelante.

## Validación local (2026-12-18)

- `actionlint` 1.7.12 (con `shellcheck`) sobre los cuatro flujos: sin errores. `shellcheck` sobre
  `scripts/ci/pruebas-emulador.sh`: sin avisos.
- La secuencia exacta de la CI (`npm ci`, `lint`, `test:unit`, compilación `--entorno dev`,
  `verificar:compilacion`, `test:e2e:instalar`, `test:rules`, `test:ci:emulador`) se corrió completa,
  con `CI=true`, en una copia aislada del repositorio con los puertos de los emuladores y de los
  servidores de prueba desplazados (para no tocar los emuladores de desarrollo en marcha): todo pasó
  (reglas 24/24, unitarias 61 + 313, integración 19/19, Playwright 91/91 en los proyectos `chromium`
  y `admin`, guardia OK con la exportación de prueba antes y después).
- `verificar:compilacion` falla, como debe, sobre una compilación `--entorno emulador`.
- No se pudo probar en GitHub: los disparadores, entornos, aprobaciones, la federación de identidades
  ni un despliegue real (no hay repositorio donde correrlos todavía).
