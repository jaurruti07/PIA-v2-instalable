# Usuarios del panel

No hay registro público. Las cuentas las crea un administrador en el panel o TI con el comando
`crear-usuario`. Nadie elige la contraseña de otra persona: cada quien define la suya con un **enlace de un solo
uso**. Manual para quien administra: [`manual-de-usuario.md`](manual-de-usuario.md).

## Primer administrador

En el servidor, con la configuración instalada:

```bash
node --env-file=/etc/pia/pia.env dist-servidor/crear-usuario.mjs \
  --correo jefatura@ejemplo.gob.gt --nombre "Administración" --rol admin --responsable ti@ejemplo.gob.gt
```

Imprime el enlace. Entréguelo por un medio seguro: quien lo tenga puede definir la contraseña. `--responsable`
queda en la bitácora. `--ayuda` muestra todas las opciones.

El mismo comando sirve si nadie puede entrar al panel: crea otra cuenta o, con `--correo <correo> --restablecer`,
da un enlace nuevo a una que ya existe. Para un operador, `--rol data_operator --modulos canales,directorio` (o
`--modulos todos`). El comando no tiene límite de altas.

## Desde el panel

Usuarios > «Nuevo usuario»: correo, nombre, rol y módulos. En una sola transacción se crean el usuario, su cuenta
sin contraseña, el enlace y la entrada «CREACIÓN DE USUARIO» en la bitácora. El enlace **se muestra una sola
vez**; si se pierde, «Restablecer contraseña» da otro.

| Regla | Valor |
|---|---|
| Quién | Administración, con la contraseña escrita hace 5 minutos o menos (si no, el panel la pide) |
| Límite | 10 altas por hora y administrador |
| Vigencia del enlace | 72 horas al crear la cuenta, 1 hora al restablecer. Un enlace nuevo anula los anteriores |
| Número de operador | Consecutivo; no se reutiliza al quitar a alguien |
| Contraseña | 12 a 128 caracteres, con letras y números, sin el nombre de usuario del correo |

Si el alta termina con un error interno, actualice la lista antes de repetirla: si la persona aparece, la cuenta
se creó y solo falta «Restablecer contraseña».

## Roles y módulos

- **`admin`**: todo.
- **`data_operator`**: solo los módulos marcados. «Todos los módulos» **no incluye Visitas**, que se marca
  aparte porque muestra datos de quien usa el sitio.

El servidor lee rol, módulos y estado en cada solicitud: un cambio vale de inmediato. Desactivar una cuenta cierra
sus sesiones y anula sus enlaces. «Quitar» borra al usuario y su acceso; lo que hizo sigue en la bitácora. Qué
módulo abre cada pantalla: [`panel.md`](panel.md#pantallas-y-permisos).

## Correo (opcional)

Con `PIA_SMTP_URL` y `PIA_CORREO_REMITENTE` en `pia.env`:

| | Con SMTP | Sin SMTP |
|---|---|---|
| Alta | El enlace se muestra y además se envía | Se muestra |
| «Restablecer contraseña» en Usuarios | Se envía; solo se muestra si el correo falló | Se muestra |
| «¿Olvidó su contraseña?» al ingresar | Se envía, a lo sumo un correo cada 5 minutos por cuenta | Lo hace un administrador |

La pantalla de ingreso responde igual exista o no la cuenta.

## Ingreso y sesión

- La sesión vence a los 30 minutos sin actividad y a las 12 horas en todo caso. Es del navegador: vale para todas
  sus pestañas.
- Cinco contraseñas incorrectas seguidas bloquean la cuenta 15 minutos. El mensaje no lo revela; queda en la
  bitácora como «INGRESO FALLIDO». También hay un límite de intentos por dirección IP (`PIA_LIMITE_INGRESOS`).
- Ingresos, cierres, cambios y restablecimientos de contraseña quedan en la bitácora.

Detalle técnico: [`arquitectura-autoalojada.md`](arquitectura-autoalojada.md#6-seguridad).

## Código y pruebas

| Qué | Dónde |
|---|---|
| Cuentas y enlaces en el servidor | `apps/servidor/src/admin/cuentas.ts`, `apps/servidor/src/seguridad/` |
| Reglas del alta | `packages/datos/src/admin/servidor/alta-usuario.ts` |
| Comando | `apps/servidor/src/cli/crear-usuario.ts` |
| Pantalla | `apps/admin/src/app/(panel)/usuarios/` |
| Pruebas | `packages/datos/test/admin/alta-usuario-servidor.test.ts`, `apps/servidor/test/{sesion,panel,permisos}.test.ts`, `tests/e2e/admin/{alta-usuarios,definir-contrasena,sesiones}.spec.ts` |
