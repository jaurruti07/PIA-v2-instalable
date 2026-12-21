# Escáneres de Fluid Attacks

Guía para correr los escáneres gratuitos de Fluid Attacks sobre el portal, leer sus resultados y
entender qué cubren. Auditoría completa: [owasp-top10.md](owasp-top10.md).

## Qué escáneres hay

Fluid Attacks retiró su CLI anterior (`skims`, `fluidattacks/cli`) y publica escáneres sueltos,
gratuitos y sin cuenta (<https://docs.fluidattacks.com/find-fix/use-cli/overview/fluid-attacks-scanners>):

| Escáner | Qué revisa | Cómo se usa aquí |
|---|---|---|
| SAST (`fluidattacks/sast`) | Código fuente | Imagen Docker, `.fluidattacks/sast.yaml` |
| SCA (`fluidattacks/sca`) | Dependencias con vulnerabilidades conocidas | Imagen Docker, `.fluidattacks/sca.yaml` |
| SS | Secretos en el código | `fluidattacks/ss-action` en el flujo de ejemplo de GitHub Actions, `.fluidattacks/ss.yaml` |
| DAST (`fluidattacks/dast`) | Sitio desplegado: encabezados, CSP, TLS, certificado | Imagen Docker, `.fluidattacks/dast.yaml` |

Versión usada en la auditoría (2026-12-18): las herramientas se identifican en el SARIF como
«Fluid Attacks SAST 1.0.0» y «Fluid Attacks DAST 1.0.0». Fluid Attacks solo publica la etiqueta
`latest`; por eso el flujo fija cada imagen por digest:

| Imagen | Digest |
|---|---|
| `fluidattacks/sast` | `sha256:c47657d6be7b06ed9a6ab8bc2f45f78b836df5e9d437e78e72d05ca52a0d99b4` |
| `fluidattacks/sca` | `sha256:d1ebdee3f439cd5a3aeb3a7fa8befed38e6c54894b64946ccfbdbe7e10119eb1` |
| `fluidattacks/dast` | `sha256:98f8563fbf50e6ee38fc607d0ece159381b2f4c76b328fe4960f9502bb0ed327` |

Para actualizarlas: `docker pull fluidattacks/sast:latest`, `docker inspect --format
'{{index .RepoDigests 0}}' fluidattacks/sast:latest` y cambiar el digest en el flujo
`seguridad.yml` (Dependabot no actualiza imágenes usadas con `docker run`).

## Correrlos en local

Requiere Docker. Desde la raíz del repositorio; los resultados quedan en `resultados-fluid/`
(ignorado por git):

```bash
mkdir -p resultados-fluid
docker run --rm -v "$PWD:/repo" -w /repo fluidattacks/sast:latest sast scan /repo/.fluidattacks/sast.yaml
docker run --rm -v "$PWD:/repo" -w /repo fluidattacks/sca:latest  sca scan  /repo/.fluidattacks/sca.yaml
# DAST: solo contra el sitio de PRUEBAS. Hace pocas solicitudes, pero cada página cuenta en la cuota.
docker run --rm -v "$PWD:/repo" -w /repo fluidattacks/dast:latest dast scan /repo/.fluidattacks/dast.yaml
```

Cada configuración define el formato (SARIF), el idioma de los mensajes (ES), qué rutas se incluyen o
excluyen y `strictness_threshold: high`: el escáner sale con código 1 solo si hay hallazgos de
severidad alta o crítica; los demás quedan en el SARIF. Referencia de claves:
<https://docs.fluidattacks.com/find-fix/use-cli/use-configuration-file>.

El SAST excluye lo generado (`dist*`, `apps/*/out`, `.next`), los recursos de terceros copiados
(`apps/publico/public/vendor/`, Tesseract), imágenes y las salidas congeladas de las pruebas
(`packages/datos/test/fixtures/`). El sitio heredado ya se borró del repositorio, y con él su
configuración y su trabajo de SAST aparte (`sast-heredado`).

## En GitHub Actions (ejemplo para TI)

El repositorio no ejecuta flujos de GitHub Actions: el pipeline lo monta y opera el equipo de TI del
CNC (ver [`docs/pipeline.md`](../pipeline.md)). Se entrega un ejemplo funcional en
[`docs/ejemplos/github-actions/workflows/seguridad.yml`](../ejemplos/github-actions/workflows/seguridad.yml);
una vez copiado a `.github/workflows/`, hace lo siguiente:

- En cada pull request, en cada push a `main`/`firebase` y cada lunes: SAST, SCA, secretos y
  `npm audit` (bloquea con alta o crítica en dependencias
  de producción; las de desarrollo son informativas).
- DAST: solo el lunes programado o a mano (`workflow_dispatch` con la casilla «dast»), y solo contra
  `pia-dev-6ffaa`. Nunca en pull requests: no debe dispararlo código sin revisar ni gastar cuota.
- Permisos mínimos: `permissions: {}` global; cada trabajo pide `contents: read` y, si sube SARIF,
  `security-events: write`. `persist-credentials: false` en el checkout.
- Acciones fijadas por SHA de commit (`actions/checkout` v7.0.1, `actions/upload-artifact` v7.0.2,
  `actions/setup-node` v7.2.0, `github/codeql-action/upload-sarif` v4.39.7, `fluidattacks/ss-action`
  1.0.0); checkout y setup-node con los mismos SHA que los demás flujos (comprobados contra las
  etiquetas de GitHub el 2026-12-19). Node sale de `.nvmrc`. Dependabot las actualiza si TI activa
  también el ejemplo `dependabot.yml`.
- Los SARIF se suben siempre como artefacto (30 días). También se intentan subir a la pestaña
  Security (code scanning), que en repositorios privados exige GitHub Advanced Security; ese paso
  tiene `continue-on-error` para no romper el flujo si no está disponible.

No se usan `fluidattacks/sast-action` ni `sca-action` (v2.0.0) para poder correr exactamente las
mismas imágenes y configuraciones en local y en CI.

## Resultados y triaje (2026-12-18)

### SAST, código nuevo

| | Hallazgos |
|---|---|
| Antes | 0 |
| Después | 0 |

Se analizaron 66 rutas básicas y 341 avanzadas. Para confirmar que el escáner sí mira el código se
agregó un archivo canario temporal con `innerHTML`, `eval` y `md5`: reportó F371 (XSS en DOM) y F052
(algoritmo inseguro), con código de salida 0 porque son de severidad menor a 7,0. `eval` no lo marcó
aparte. El archivo se borró y el escaneo volvió a 0.

### SAST, sitio heredado (informativo; ya retirado)

En la auditoría, 43 hallazgos, ninguno alto: F086 recursos de CDN sin SRI (40: `admin` 1, `canales…` 7, `directorio`
6, `gobierno_en_numeros` 7, `index.html` 4, `riesgo` 7, `vehiculos` 8), F065 campos sensibles en
caché (2, `admin`) y F371 sumidero HTML (1, `admin`). No se corrigieron: el heredado no se
desplegaba y después se borró del repositorio (ver «Retiro del sitio heredado» en owasp-top10.md), con
lo que estos hallazgos desaparecen.

### SCA

| | Hallazgos | Severidad |
|---|---|---|
| Antes (lockfile original) | 54 | — |
| Después de `npm audit fix` | 39 | 22 medios, 17 bajos; puntaje CVSS 4 máximo 5,1 |

Los 39 restantes: tar 7.5.24 (22), glob 10.5.0 (6), minimatch 9.0.9 (6), qs 6.15.5 (3),
@opentelemetry/core 1.30.1 (1), uuid 9.0.1 (1). Todos son dependencias de desarrollo que llegan por
`firebase-tools` 15 (y `archiver`, que usa para desplegar). Ninguno llega al navegador ni al
despliegue. Se resuelven con `firebase-tools` 16, que exige Java 25 para los emuladores: tarea
aparte. No se excluyen en `.fluidattacks.yaml` para que sigan a la vista.

### DAST (sitios de pruebas desplegados)

Unas pocas solicitudes por URL, 37 s. Tres URL: `/` y `/es/vehiculos/` del público, `/ingresar/` del
panel.

| Código | Qué dice | Cant. | Triaje |
|---|---|---|---|
| F043 | CSP sin `object-src` | 3 | **Corregido** en `firebase.json` (pendiente de desplegar) |
| F043 | Sin `upgrade-insecure-requests` | 3 | **Corregido** en `firebase.json` (pendiente de desplegar) |
| F043 | CSP sin `script-src` | 3 | **Falso positivo.** `script-src` está en la `<meta>` de cada página, con hashes que cambian por página; el escáner solo lee el encabezado. Ponerlo en el encabezado exige `unsafe-inline`, que el escáner marca igual (probado) y que debilita la política. Se deja visible (severidad baja), sin exclusión |
| F052 | Suites CBC en TLS 1.2 | 4 | **Aceptado.** TLS lo termina Google (Firebase Hosting); el proyecto no puede elegir suites. Excluido en `.fluidattacks.yaml` |
| F313 | Certificado comodín `*.web.app` | 2 | **Aceptado.** Es el certificado estándar del servicio; con dominio propio Firebase emite uno para ese nombre. Excluido en `.fluidattacks.yaml` |

| | Hallazgos |
|---|---|
| Antes | 15 (9 F043, 4 F052, 2 F313) |
| Con las exclusiones justificadas | 9 (todos F043, severidad baja) |
| Esperado tras desplegar el nuevo `firebase.json` | 3 (F043 `script-src`, falso positivo) |

El cambio de encabezados se comprobó en local: el mismo DAST contra el servidor de pruebas e2e (que
lee `firebase.json`) pasó de 4 a 2 hallazgos (`script-src`, y F372 «HTTP sin cifrar», propio de
servir en `http://` local).

### Secretos

No se ejecutó el escáner SS en local (el flujo de ejemplo lo corre con `ss-action`). Se buscó a mano en el
árbol y en las 37 confirmaciones de todas las ramas: claves de Google (`AIza…`), claves privadas,
tokens de GitHub/Slack/AWS/OAuth, y asignaciones de contraseñas y secretos.

- Clave web de Firebase `AIza…` del proyecto del CNC (`pia-portal-integridad`) en
  `firebase-applet-config.json`, quitada el 2026-11-10, y la del proyecto de desarrollo en
  `scripts/firebase/entornos/dev.config.js`. Públicas por diseño (ver A04 en owasp-top10.md);
  restringirlas por referer en la consola.
- Contraseñas de prueba de suites antiguas (`test_security_suite.js`, ya borrado) y de CI
  (`CI-Only-…`). Valores de prueba, no de cuentas reales; si alguna se usó en una cuenta real,
  cambiarla.
- No se abrieron `.env*` ni `scripts/firebase/seed.config.json` (ignorados por git; no aparecen en el
  historial).

## Excepciones (`.fluidattacks.yaml`)

Formato documentado en
<https://docs.fluidattacks.com/find-fix/use-cli/use-scanners/findings-exclusion>: `sca.exclusions`
(CVE + lockfile), `sast.exclusions` y `ss.exclusions` (archivo + líneas) y la lista de DAST
(`endpoint` + códigos). Alternativa para SAST: comentario `NOFLUID <justificación>` en la línea
anterior al hallazgo.

Cuidado: la documentación escribe la clave de DAST como `DAST:`, pero el escáner (módulo
`pings_py/analyzer/exclusions.py` de la imagen) solo lee `dast:` en minúsculas. Con `DAST:` el
registro dice `Exclusions None` y no excluye nada (verificado). El archivo del repositorio usa `dast:`.

Regla de la casa: solo se excluye lo que no se puede corregir en este repositorio, con la razón en el
propio archivo y en la tabla de triaje de arriba. Hoy: F052 y F313 en los dos sitios de pruebas.
Para producción habrá que agregar su dominio.

## Gratis frente a Continuous Hacking

| | Escáneres gratuitos (lo que se usa aquí) | Planes de pago (<https://fluidattacks.com/plans>) |
|---|---|---|
| Costo y cuenta | Gratis, sin cuenta | Suscripción |
| Técnicas | SAST, SCA, SS, DAST (y MAST, CSPM) automáticos | Plan Essential: lo mismo automatizado más la plataforma (gestión de hallazgos, políticas, reportes). Plan Advanced: además pentesting manual continuo (PTaaS), revisión de código segura por personas y reataques |
| Falsos positivos | Los filtra uno (este documento) | Los revisa el equipo de Fluid; excepciones por la plataforma |
| DAST | Pasivo, sin autenticar: encabezados, CSP, TLS, DNS, certificado | Con autenticación y pruebas manuales de lógica de negocio |

Lo que los escáneres gratuitos **no** ven en este sistema, y que cubre la auditoría manual o un
pentest: las reglas de Firestore (el control de acceso real), la lógica del panel, el abuso de cuota
y las decisiones de diseño (A01-04, A09-01). Si el CNC necesita un informe con sello de un tercero,
eso es el plan Advanced; los escáneres gratuitos no emiten certificación.
