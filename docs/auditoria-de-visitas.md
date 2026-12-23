# Auditoría de visitas

Registro propio del uso del sitio público: qué se guarda, quién lo lee, cómo se interpreta y cómo se borra. Se
consulta en el panel, en **Administración > Visitas**. Es el registro oficial; Google Analytics es un complemento
opcional ([`google-analytics.md`](google-analytics.md)).

El navegador envía cada evento a `POST /api/publico/visitas`; el servidor lo valida contra una lista cerrada de
campos, le pone la hora y el día (hora de Guatemala) y lo guarda en `pia_visitas`. Si el envío falla, el sitio
sigue funcionando.

## Qué se registra

| Evento (`tipo`) | Cuándo |
|---|---|
| `vista` | Se abre una página o se cambia de página o de idioma |
| `salida` | Se deja una página, con el tiempo que se estuvo en ella |
| `busqueda` | Termina una búsqueda de placa |
| `denuncia` | Clic en «Reportar» en el resultado de una búsqueda |
| `canal` | Clic en un teléfono, correo o formulario de denuncia |
| `enlace_denuncia` | Clic hacia la plataforma Vigilando la Integridad |
| `recorrido`, `instalar`, `descarga`, `idioma` | Recorrido guiado, instalación de la aplicación, descarga de un archivo y cambio de idioma |

| Campo | Contenido |
|---|---|
| `ts` | Hora del servidor |
| `visitante`, `sesion`, `n` | Dos números al azar (uno por navegador, otro por pestaña) y el orden del evento en la sesión |
| `ruta`, `idioma`, `nuevo` | Página sin parámetros, idioma del sitio y si es la primera visita de ese navegador |
| `referente`, `utm_*` | Sitio de procedencia (solo el nombre del servidor) y campaña. Solo en la primera vista de la sesión |
| `dispositivo`, `navegador`, `sistema`, `pantalla`, `ventana`, `zona_horaria`, `lengua` | Datos generales del equipo, sin versiones |
| `placa`, `resultado`, `origen` | Placa normalizada, si estaba en la base y si se escribió, fue un ejemplo, voz o escáner |
| `detalle`, `ms`, `ms_anterior` | Dato corto según el evento y tiempos en milisegundos |
| `ip` | Solo con `PIA_VISITAS_GUARDAR_IP=si` (ver abajo) |

**No se registra** el nombre, correo ni ubicación, ningún otro texto que la persona escriba, ninguna huella
digital del navegador ni cookies. Lo que se comunica por un canal de denuncia no pasa por el portal.

El aviso «Privacidad y registro de visitas», al pie del sitio, dice esto mismo a la ciudadanía. **Si cambia lo que
se registra, cambie el aviso** (textos `privacidad`, en Textos e idiomas).

### Dirección IP

Por omisión **no se guarda**: el servidor solo la usa en memoria para aplicar límites. Es un dato personal;
`PIA_VISITAS_GUARDAR_IP=si` la guarda junto a cada evento desde el siguiente reinicio, y solo debe activarse con
aprobación escrita de la institución y el aviso de privacidad ajustado. Para que sea la del visitante y no la del
proxy, `PIA_PROXIES` debe estar bien ([`despliegue-autoalojado.md`](despliegue-autoalojado.md)).

## Quién puede verla

| Cuenta | Acceso |
|---|---|
| Administración | Leer, exportar y depurar |
| Operador con el módulo «Visitas» marcado | Leer y exportar |
| Operador con «Todos los módulos», sin «Visitas» | Ninguno |

El servidor lo comprueba en cada consulta: quitar el módulo o desactivar la cuenta corta el acceso de inmediato.

## La pantalla

- Rango de 7 días por omisión y 92 como máximo; sobre 31 pide confirmar.
- Pestañas **Resumen**, **Placas**, **Procedencia y equipos**, **Sesiones** (con el recorrido de cada una) y, para
  administración, **Conservación**.
- Exportar el rango en CSV o JSON queda en la bitácora.
- Cada consulta descarga hasta **200,000 eventos**. Si el rango tiene más, aparece «Estas cifras no son el total»: elija
  menos días. Lo que se exporte en ese estado lleva «incompleto» en el nombre del archivo y en la bitácora.

### Cómo leer las cifras

| Cifra | Qué es |
|---|---|
| Páginas vistas | Eventos `vista` |
| Sesiones | Pestañas del navegador |
| Visitantes | Navegadores, no personas. Otro equipo, otra ventana privada o borrar los datos del sitio cuentan como otro |
| Nuevos / volvieron | Con su primera visita en el rango / con alguna sesión que no fue la primera. Alguien puede estar en los dos: no suman el total |
| Procedencia, campaña y equipo | De la sesión, según su primera vista |
| Tiempo promedio | Solo de las vistas con tiempo medido. La última página de una sesión suele quedar sin medir, porque al cerrar la pestaña el navegador no siempre envía la salida |
| Placas más consultadas | Sin las placas de ejemplo, salvo que se marque la casilla |

**«Intención de denuncia»** cuenta clics en «Reportar» y los canales abiertos en la misma pestaña durante los 30
minutos siguientes. **No prueba que se haya presentado una denuncia**: eso solo consta en los registros de quien
la recibe.

**Cifras infladas.** El sitio es anónimo y cualquiera puede enviar eventos bien formados. El servidor limita los
envíos por IP y minuto (`PIA_LIMITE_VISITAS`) y rechaza los que vienen de otra página, pero no puede distinguir a
una persona de un programa. Desconfíe de sesiones con cientos de eventos o de una misma placa repetida. Tampoco
aparecen quienes navegan sin JavaScript.

## Conservación

**Nada se borra solo.** En Visitas > Conservación, un administrador borra los días de hace más de 2, 3, 6, 12 o 24
meses; tiene que escribir `DEPURAR` y el servidor nunca acepta tocar los últimos 30 días. El borrado, la marca de
cada día borrado y la entrada en la bitácora van en una sola transacción.

**Exporte antes lo que deba conservar**, por partes si el rango tiene muchas visitas, y compruebe que ningún archivo
diga «incompleto» en el nombre: lo borrado solo se recupera de un respaldo de la base.

La institución debe decidir cada cuánto se depura. `npm run depurar` **no** borra visitas, solo sesiones y enlaces
vencidos. Las visitas no van en el respaldo del panel: van en el de la base
([`respaldo-y-restauracion.md`](respaldo-y-restauracion.md)).

## Código y pruebas

| Qué | Dónde |
|---|---|
| Campos y validación | `packages/datos/src/visitas/esquema.ts` |
| Envío desde el sitio | `packages/datos/src/visitas/{contexto,registro}.ts`, `apps/publico/src/features/visitas/` |
| Servidor | `apps/servidor/src/publico/app.ts`, `apps/servidor/src/admin/visitas.ts`, `apps/servidor/src/bd/visitas.ts` |
| Permisos | `packages/datos/src/visitas/acceso.ts` |
| Definición de cada cifra | `packages/datos/src/visitas/agregacion.ts` |
| Pruebas | `packages/datos/test/{visitas,visitas-metricas}.test.ts`, `apps/servidor/test/bd/visitas.test.ts`, `tests/e2e/visitas.spec.ts`, `tests/e2e/admin/{visitas,visitas-guion}.spec.ts` |
