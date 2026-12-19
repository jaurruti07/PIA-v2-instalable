# Panel de administración (`@pia/admin`)

Aplicación Next.js (exportación estática a `dist-admin/`, destino de Hosting `admin`) del panel de
administración del PIA, separada del sitio público y solo en español. Ingreso con correo y contraseña
(Firebase Authentication), sesión por pestaña y todos los módulos: vehículos e instituciones
vehiculares, directorio, canales, tableros, riesgo, métricas, textos e idiomas (con Excel), apariencia,
guía multilingüe, visibilidad de páginas, usuarios y bitácora.

```bash
npm run dev:admin                              # http://127.0.0.1:3300 contra los emuladores
npm run build:admin -- --entorno emulador      # o --entorno dev / sin entorno (configuración ficticia)
npm run test:e2e:admin                         # pruebas e2e contra los emuladores (puerto 3400)
```

Las pantallas solo usan `sesion()`/`datos()` de `src/lib/datos.ts` (ESLint prohíbe importar Firebase en
otro lugar); la lógica de escritura vive en `@pia/datos/admin`. Lint, tipos y knip se corren desde la
raíz (`npm run lint`, `npm run knip`); reglas en [`docs/convenciones.md`](../../docs/convenciones.md).

Arquitectura, API `AdminData`, modelo de seguridad, despliegue y la receta para agregar módulos:
[`docs/admin-next.md`](../../docs/admin-next.md).
