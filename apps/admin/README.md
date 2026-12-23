# Panel de administración (`@pia/admin`)

Aplicación Next.js (exportación estática a `dist-admin/`) del panel de administración del PIA, separada del sitio
público y solo en español. La entrega el puerto del panel del servidor (`apps/servidor`), que responde también su
API en `/api/admin/…`. Ingreso con correo y contraseña; la sesión es del navegador: vale en todas sus pestañas y
salir en una las cierra todas.

```bash
npm run dev:admin                              # http://127.0.0.1:3300; pasa /api al servidor en 127.0.0.1:8081
npm run build:admin -- --entorno local         # compilación de pruebas
npm run build:admin                            # instalación real: lee PIA_ENTORNO y PIA_URL_PUBLICA
```

Con `dev:admin`, arranque el servidor con `PIA_ORIGEN_PANEL=http://127.0.0.1:3300`.

Las pantallas solo usan `sesion()`/`datos()` de `src/lib/datos.ts` (ESLint prohíbe crear los clientes de la API en
otro lugar). Las reglas de negocio viven en `@pia/datos/admin` y las escrituras y los permisos, en el servidor.
Lint, tipos y knip se corren desde la raíz; reglas en [`docs/convenciones.md`](../../docs/convenciones.md).

API y seguridad: [`docs/arquitectura-autoalojada.md`](../../docs/arquitectura-autoalojada.md).
