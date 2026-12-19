# Panel de administración (`@pia/admin`)

Aplicación Next.js (exportación estática a `dist-admin/`) del panel de administración del PIA, separada
del sitio público. Primera entrega: ingreso con correo y contraseña, tablero, vehículos, instituciones
vehiculares, visibilidad de páginas, usuarios y bitácora. El panel heredado (`admin/`) sigue vigente
para los demás módulos.

```bash
npm run dev:admin                              # http://127.0.0.1:3300 contra los emuladores
npm run build:admin -- --entorno emulador      # o --entorno dev / sin entorno (producción ficticia)
npm run test:e2e:admin                         # pruebas e2e contra los emuladores (puerto 3400)
```

Arquitectura, API `AdminData`, modelo de seguridad, despliegue como segundo sitio y la receta para
agregar módulos: [`docs/admin-next.md`](../../docs/admin-next.md).
