# Portal de Integridad Activa (PIA) — versión autoalojada

Portal público de la Comisión Nacional contra la Corrupción (CNC) de Guatemala y su panel de administración,
para instalarse en un servidor de la institución: **un proceso de Node.js y una base PostgreSQL**, sin servicios
de nube.

La otra versión (rama `firebase`) tiene las mismas páginas públicas y el mismo modelo de datos sobre Firebase.
Cambian el acceso a datos, el inicio de sesión y la instalación.

## Instalarla

La entrega trae los sitios y el servidor ya compilados: para instalar no hay que compilar nada. Empiece por
[`docs/despliegue-autoalojado.md`](docs/despliegue-autoalojado.md), que cubre Docker, Linux y Windows Server.

**Antes de abrir el sitio al público** hay que quitar las 30 placas ficticias de la semilla, cargar la flota real **solo
si la CNC ya la aprobó** (ocultar la página no impide consultarla) y recompilar los sitios con el dominio real.

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/despliegue-autoalojado.md`](docs/despliegue-autoalojado.md) | Instalación, comprobación, límites, actualización, operación y problemas frecuentes |
| [`docs/respaldo-y-restauracion.md`](docs/respaldo-y-restauracion.md) | Respaldos, restauración y simulacro |
| [`docs/checklist-cnc-ti.md`](docs/checklist-cnc-ti.md) | Tareas y decisiones de la CNC |
| [`docs/opciones-de-hospedaje.md`](docs/opciones-de-hospedaje.md) | Servidor propio o Firebase |
| [`docs/manual-de-usuario.md`](docs/manual-de-usuario.md) | Manual del panel (se genera con `npm run manual:generar`) |
| [`docs/alta-de-usuarios.md`](docs/alta-de-usuarios.md) | Cuentas, roles, contraseñas y sesión |
| [`docs/traducciones.md`](docs/traducciones.md) | Textos e idiomas: edición en el panel, Excel, estados |
| [`docs/auditoria-de-visitas.md`](docs/auditoria-de-visitas.md) | Qué se registra del uso del sitio y cómo se conserva |
| [`docs/google-analytics.md`](docs/google-analytics.md) | Google Analytics 4 del sitio público (opcional, con consentimiento) |
| [`docs/arquitectura-autoalojada.md`](docs/arquitectura-autoalojada.md) | Contrato técnico: piezas, API, seguridad, variables, comandos |
| [`docs/base-de-datos.md`](docs/base-de-datos.md) | Tablas, permisos, entrada y salida de datos |
| [`docs/sitio-publico.md`](docs/sitio-publico.md), [`docs/panel.md`](docs/panel.md) | Cómo están hechas las dos aplicaciones |
| [`docs/convenciones.md`](docs/convenciones.md), [`docs/pipeline.md`](docs/pipeline.md) | Reglas de código y revisiones de un pipeline |
| [`docs/seguridad/`](docs/seguridad/) | Auditoría y escáneres |

Resumen para agentes de programación: [`AGENTS.md`](AGENTS.md).

## Qué contiene

| Sitio | Rutas | Contenido |
|---|---|---|
| Público (`apps/publico`) | `/<idioma>/` (es, en y seis idiomas mayas) | Portada, Canales por la Integridad, Directorio: Acceso al Ejecutivo, Tu Gobierno en Números, Riesgo en la Mira y Transparencia Vehicular (consulta por placa exacta) |
| Panel (`apps/admin`) | sitio aparte, solo en español | Edición de los módulos, textos e idiomas, visibilidad de páginas, usuarios, visitas y bitácora |

El sitio público incluye un recorrido guiado por página y es una aplicación instalable (manifiesto, service
worker solo para archivos estáticos y página «Sin conexión»).

## Arquitectura

```mermaid
flowchart LR
  V[Visitante] --> P[Proxy con TLS]
  P -->|puerto público| S[Servidor PIA<br/>Node.js]
  O[Operador, red interna] --> PI[Proxy con TLS]
  PI -->|puerto del panel| S
  S -->|usuario de solo lectura pública| B[(PostgreSQL)]
  S -->|usuario del panel| B
```

- **Dos puertos.** El público no tiene montada ninguna ruta de administración; el del panel solo se publica en la
  red interna. Cada uno entra a la base con su propio usuario y sus propios permisos.
- **Mismo origen.** Las páginas son estáticas y piden sus datos a `/api/…` del servidor que las entregó: no hay
  ninguna dirección de API que configurar.
- **La flota nunca se descarga.** La consulta pública responde una placa exacta a la vez. Los registros de vehículos
  no llevan chasis, motor ni nombres de personas.

## Estructura del repositorio

```
apps/publico/         Sitio público (Next.js, exportación estática → dist/publico)
apps/admin/           Panel de administración (Next.js, exportación estática → dist-admin)
apps/servidor/        Servidor, migraciones y comandos (→ dist-servidor)
packages/datos/       @pia/datos: tipos, reglas de placa, validación, motor del panel y clientes de la API
scripts/firebase/datos-iniciales/   Contenido inicial (JSON) que carga `cargar-semilla`
scripts/admin/, scripts/ci/         Catálogos y manual generados; revisión de la compilación
instalacion/          Configuración de ejemplo, Docker, systemd, nginx, Windows y respaldos
datos/                Solo en la entrega: flota lista para cargar (campos públicos, pendiente de revisión)
tests/unit/, tests/e2e/             node:test y Playwright (las de cada paquete están en el paquete)
docs/                 Guías
```

## Desarrollo local

Requisitos: **Node.js 22** y **PostgreSQL 17**. Las variables del servidor están en la sección 7 de
`docs/arquitectura-autoalojada.md`; en un equipo sin TLS hace falta `PIA_COOKIE_INSEGURA=1`.

```bash
npm install
npm run migrar                       # crea las tablas (usa PIA_BD_MIGRACIONES_URL)
npm run cargar-semilla               # contenido inicial; los vehículos son de demostración
npm run cargar-vehiculos -- <vehiculos_publicos.json> --reemplazar     # flota real (opcional)
npm run crear-usuario -- --correo <correo> --nombre "<nombre>" --rol admin   # imprime un enlace de un solo uso
npm run servidor                     # 127.0.0.1:8080 (público) y 127.0.0.1:8081 (panel)

npm run dev:publico                  # http://127.0.0.1:3100, pasa /api al puerto 8080
npm run dev:admin                    # http://127.0.0.1:3300, pasa /api al puerto 8081
```

Para usar el panel con `dev:admin`, arranque el servidor con `PIA_ORIGEN_PANEL=http://127.0.0.1:3300`: rechaza
los cambios que vengan de otro origen.

### Compilación

```bash
PIA_ENTORNO=produccion PIA_URL_PUBLICA=https://<dominio> npm run build:publico
PIA_ENTORNO=produccion PIA_URL_PUBLICA=https://<dominio> npm run build:admin
npm run build:servidor
npm run verificar:compilacion        # CSP, conexiones solo a su servidor, sin archivos internos
```

Esas variables (y `PIA_GA_ID`, si se usa Google Analytics) se leen **al compilar los sitios**, no al arrancar el
servidor. Las pruebas en esta máquina se compilan con `-- --entorno local`.

### Revisión y pruebas

```bash
npm run lint                 # ESLint (configuración única) + tsc en cada espacio de trabajo
npm run knip                 # archivos, exportaciones y dependencias sin uso (debe dar 0)
npm run test:unit            # sitios y @pia/datos; no necesita base de datos
npm run test:servidor        # servidor, contra una base desechable
npm run test:integracion     # motor del panel, contra una base desechable
npm run test:e2e             # Playwright contra el servidor real
```

No corra dos compilaciones o dos `test:e2e` a la vez: comparten `dist/publico` y `dist-admin`.

## Límites de esta versión

- Sin carga de imágenes: los fondos se eligen por ruta o URL `https://`.
- Sin lectura de placas por IA (Gemini) ni asistente Lupita: el lector de placas usa solo Tesseract.js en el
  navegador.
- Los textos en idiomas mayas son borradores automáticos sin revisar (el sitio lo avisa); los de inglés tampoco están
  revisados.
- `scripts/firebase/datos-iniciales/vehiculos-demo.json` son placas ficticias: `cargar-vehiculos … --reemplazar` las
  quita.
- Sin pruebas de carga y sin probar en Windows Server.
