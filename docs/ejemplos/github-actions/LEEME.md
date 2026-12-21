# Ejemplos de flujos de GitHub Actions (no están activos)

Esta carpeta contiene **ejemplos funcionales** de integración y despliegue continuos (CI/CD) para la
rama `firebase` del portal PIA. Se entregan como material de referencia para el equipo de TI del CNC:
**no se ejecutan solos**. GitHub solo ejecuta los flujos que están en `.github/workflows/` del
repositorio, y este repositorio no tiene esa carpeta a propósito.

Montar y operar el pipeline le corresponde al equipo de TI del CNC. La guía completa (orden de las
comprobaciones, autenticación sin llaves, entornos de pruebas y producción, reversión) está en
[`docs/pipeline.md`](../../pipeline.md).

## Qué hay aquí

| Archivo                              | Qué hace                                                                                                                                                | Necesita credenciales de Google                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `workflows/ci.yml`                   | Revisión estática (lint, tipos, knip, `npm audit`, unitarias, compilación y su revisión) y pruebas contra emuladores (reglas, integración, Playwright). | No: todo corre contra emuladores con el proyecto ficticio `demo-pia` |
| `workflows/seguridad.yml`            | Escáneres gratuitos de Fluid Attacks (SAST, SCA, secretos, DAST programado) y `npm audit`.                                                              | No (el DAST solo hace solicitudes HTTP al sitio de pruebas)          |
| `workflows/desplegar-pruebas.yml`    | Al fusionar en `firebase`: corre `ci.yml` y despliega reglas, índices y los dos sitios en el proyecto de pruebas.                                       | Sí, con Workload Identity Federation                                 |
| `workflows/vista-previa.yml`         | Publica el sitio público de cada pull request en un canal temporal de Hosting (opcional).                                                               | Sí, con Workload Identity Federation                                 |
| `workflows/desplegar-produccion.yml` | Al publicar un _release_ `v*`: corre `ci.yml`, pide aprobación y despliega en producción. Inactivo hasta que se defina `PRODUCCION_ACTIVA=true`.        | Sí, con Workload Identity Federation del proyecto de producción      |
| `dependabot.yml`                     | Propuestas semanales de actualización de dependencias npm y de acciones de GitHub.                                                                      | No                                                                   |

Se validaron localmente con `actionlint` y reproduciendo sus pasos en una copia del repositorio (ver
«Estado de la validación» en `docs/pipeline.md`). **Nunca se ejecutaron en GitHub.**

## Cómo activarlos

1. Tener el código en un repositorio de GitHub que controle el CNC (de preferencia en una organización
   institucional, no en una cuenta personal).
2. Copiar los archivos a su lugar:

   ```bash
   mkdir -p .github/workflows
   cp docs/ejemplos/github-actions/workflows/*.yml .github/workflows/
   cp docs/ejemplos/github-actions/dependabot.yml .github/dependabot.yml
   ```

3. Adaptar antes de confirmar (_commit_):
   - Los identificadores de proyecto. Los ejemplos apuntan al proyecto de pruebas del equipo
     desarrollador, `pia-dev-6ffaa`, en las comprobaciones de `desplegar-pruebas.yml`,
     `vista-previa.yml`, `seguridad.yml` (trabajo `dast`) y `.fluidattacks/dast.yaml`. Cámbielos por los
     proyectos del CNC.
   - Las ramas: los ejemplos usan `firebase` como rama de integración y `main` en `seguridad.yml`.
   - Las variables de los entornos de GitHub (`FIREBASE_PROJECT_ID`, `GCP_WIF_PROVIDER`,
     `GCP_SERVICE_ACCOUNT` y, para producción, `FIREBASE_SITIO_PUBLICO` y `FIREBASE_SITIO_ADMIN`).
4. Hacer la configuración única en Google Cloud y en GitHub que describe `docs/pipeline.md`
   (federación de identidades, cuentas de servicio, entornos, protección de ramas).

Los comentarios dentro de los archivos citan rutas como `.github/dependabot.yml` o
`./.github/workflows/ci.yml`: son las rutas que tendrán una vez copiados, no las de esta carpeta.

Si TI usa otra plataforma (GitLab CI, Azure DevOps, Jenkins), estos archivos sirven como lista exacta
de comandos y de su orden; los comandos son los mismos `npm run …` del repositorio.
