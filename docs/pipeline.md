# Qué debe correr un pipeline

Se entrega software, no pipelines: TI los monta en su plataforma. Aquí están los comandos de este repositorio, su
orden y lo que necesitan. Todos corren desde la raíz, con Node 22 (`.nvmrc`), y terminan con código distinto de cero si
algo falla.

## En cada cambio

| # | Comando | Qué revisa | Necesita |
|---|---|---|---|
| 1 | `npm ci` | Instala las versiones exactas de `package-lock.json` | Internet o un espejo de npm |
| 2 | `npm run lint` | Reglas de código y tipos | |
| 3 | `npm run knip` | Código y dependencias sin uso | |
| 4 | `npm audit --omit=dev` | Avisos de seguridad en dependencias de producción | Internet |
| 5 | `npm run test:unit` | Reglas de negocio, CSP y manual | |
| 6 | `npm run test:servidor` | API, permisos, sesión, esquema y comandos | Base de pruebas |
| 7 | `npm run test:integracion` | Panel contra el servidor real | Base de pruebas |
| 8 | `npm run test:e2e:instalar` | Descarga Chromium (en Linux puede pedir bibliotecas del sistema) | Internet |
| 9 | `CI=1 npm run test:e2e` | Compila todo y prueba los dos sitios en navegador | Base de pruebas |

Los pasos 6, 7 y 9 van **uno tras otro**, nunca a la vez en la misma máquina: comparten bases y carpetas de
compilación. Si el 9 falla, guarde `playwright-report/`.

## Base de pruebas

> **Debe ser desechable. Las pruebas borran bases completas.** Nunca las corra en el servidor de producción ni donde haya
> una base que importe.

Un PostgreSQL 17 en la misma máquina, en el puerto 55432, con una cuenta que pueda crear bases y roles:

```bash
docker run -d --name pia-pruebas -p 127.0.0.1:55432:5432 \
  -e POSTGRES_USER=pia -e POSTGRES_PASSWORD=pia_pruebas_local -e POSTGRES_DB=pia_base postgres:17
docker exec pia-pruebas createdb -U pia pia_servidor     # cuando la base ya responda
```

Las bases `pia_e2e*` las crean las propias pruebas. Esa contraseña es solo de pruebas y está en el código a propósito.
La dirección de las pruebas en navegador es fija; la de los pasos 6 y 7 se puede cambiar con `PIA_BD_PRUEBAS_URL`,
pero solo se acepta una base de la propia máquina que se llame como una de pruebas (`pia_base`, `pia_servidor`,
`pia_e2e` o terminada en `pruebas`).

Al terminar: `docker rm -f pia-pruebas`.

## Para entregar una versión

Después de las pruebas y en este orden, porque el paso 9 deja en `dist/` y `dist-admin/` una compilación local que
**no sirve para instalar**:

```bash
export PIA_ENTORNO=produccion PIA_URL_PUBLICA=https://pia.ejemplo.gob.gt    # PIA_GA_ID solo si se usa Google Analytics
npm run build:publico
npm run build:admin
npm run build:servidor
npm run verificar:compilacion
```

El último comando rechaza una compilación de pruebas, archivos internos, conexiones a otros servidores o una CSP débil.
Lo que se instala es `dist/publico/`, `dist-admin/`, `dist-servidor/` e `instalacion/`: ya incluyen sus dependencias.

Las direcciones quedan **dentro** de los sitios, así que cada entorno (pruebas, producción) necesita su propia
compilación.

## Desplegar

Siga [`despliegue-autoalojado.md`](despliegue-autoalojado.md). En resumen: respaldo de la base, archivos nuevos,
`migrar`, reinicio y comprobar que `GET /api/salud` responda 200 en los dos puertos.

- Que una persona apruebe el paso a producción.
- `pia.env` y `pia-migraciones.env` viven en el servidor, no en el pipeline ni en el repositorio.
- No automatice `cargar-semilla` ni ningún comando con `--reemplazar`: borran contenido.

Escaneos de seguridad adicionales: [`seguridad/fluid-attacks.md`](seguridad/fluid-attacks.md).
