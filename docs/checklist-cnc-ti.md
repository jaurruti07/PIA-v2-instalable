# Lista de tareas de la CNC para la versión autoalojada

El equipo desarrollador entrega el software y las guías; **las tareas de esta lista las hace la CNC** (dirección, TI y
áreas de contenido). Anote fecha y responsable en cada casilla. «Guía» es
[`despliegue-autoalojado.md`](despliegue-autoalojado.md).

## 1. Decisiones, antes de instalar

- [ ] **Camino de instalación**: Docker, Linux sin Docker o Windows Server. Windows no está probado. → Guía, sección 2.
- [ ] **Nombres**: el del sitio público y el del panel, y quién administra su DNS.
- [ ] **Redes del panel**: rangos de IP desde los que trabaja el personal, y si entra por VPN.
- [ ] **Qué hay delante del servidor**: ¿un balanceador, WAF o NAT? Cambia `PIA_PROXIES` y la restricción del panel.
      → Guía, secciones 7 y 12.
- [ ] **Certificados**: quién los emite y quién los renueva.
- [ ] **Correo**: ¿hay un SMTP institucional para los enlaces de contraseña? → Guía, sección 11.
- [ ] **Auditoría de visitas**: quién la lee, cada cuánto se depura, y si se guarda la dirección IP. Por omisión no se
      guarda; guardarla exige aprobación escrita y ajustar el aviso de privacidad.
      → [`auditoria-de-visitas.md`](auditoria-de-visitas.md).
- [ ] **Google Analytics**: ¿se usa? Es opcional y envía datos de navegación a Google.
      → [`google-analytics.md`](google-analytics.md).
- [ ] **Flota de vehículos**: quién aprueba, por escrito, que se publique. Sus datos están pendientes de revisión
      (parte 6) y **sin esa aprobación no se cargan en producción**: ocultar la página no basta, porque la consulta por
      placa sigue respondiendo. → Guía, sección 8.
- [ ] **Responsables**: instalación, respaldos, primer administrador del panel, aprobación de cada actualización y
      atención fuera de horario.
- [ ] **Código fuente** en un repositorio de la CNC. → [`checklist-entrega.md`](checklist-entrega.md).

## 2. Infraestructura

- [ ] **Dos servidores separados**, pruebas y producción, con hora sincronizada (NTP). El de pruebas tendrá la flota sin
      aprobar: que **no** se pueda abrir desde internet. → Guía, sección 2.
- [ ] **DNS** de los dos nombres; el del panel, solo en la red interna.
- [ ] **Certificados** instalados, con alerta de vencimiento.
- [ ] **Cortafuegos**: de internet, solo 443 y 80. Panel, solo desde la red interna. 8080, 8081 y 5432, cerrados.
- [ ] **Destino de los respaldos** fuera del servidor.
- [ ] **Salida a internet** durante la instalación y en el equipo donde se recompile.

## 3. Instalación en pruebas

- [ ] Descomprimir y comprobar `MANIFIESTO.txt`. → Guía, sección 3.
- [ ] Instalar por el camino elegido, con la semilla y la flota real. → Guía, sección 4, 5 o 6.
- [ ] Proxy y TLS. → Guía, sección 7.
- [ ] Lista de comprobación **completa**, incluidas la placa real y las 30 ficticias. → Guía, sección 9.
- [ ] Primer respaldo y primera restauración. → [`respaldo-y-restauracion.md`](respaldo-y-restauracion.md).
- [ ] Medir con el tráfico que se espera: **no hay pruebas de carga**.
- [ ] Prueba del personal que va a usar el panel. → [`manual-de-usuario.md`](manual-de-usuario.md).

## 4. Producción

- [ ] **Recompilar los sitios** con `PIA_ENTORNO=produccion` y la dirección real. → Guía, sección 10.
- [ ] Instalar igual que en pruebas, con **contraseñas distintas**.
- [ ] **Dos cuentas de administración** con correo institucional, de personas distintas.
- [ ] Una cuenta por persona, solo con los módulos que necesita. «Todos los módulos» da acceso también a la bitácora.
      → [`alta-de-usuarios.md`](alta-de-usuarios.md).
- [ ] **Flota**, antes de abrir (→ Guía, sección 8), una de las dos:
  - [ ] aprobada por la CNC: cargar la flota real, con Transparencia Vehicular visible; o
  - [ ] sin aprobar: dejar la base **sin vehículos** (`flota-vacia.json`) y ocultar la página, que inicia visible.
        Cargarla cuando se apruebe.
- [ ] Lista de comprobación completa. → Guía, sección 9.
- [ ] Respaldo diario activo y su copia fuera del servidor funcionando.
- [ ] Si hay un evento con público en una misma red: límites por IP probados el día anterior y devueltos al terminar.
      → Guía, sección 12.

## 5. Operación

- [ ] **Vigilancia** de `/api/salud`, disco, certificados y respaldo del día, con avisos a un correo institucional.
      → Guía, sección 16.
- [ ] **Parches** del sistema, Node.js 22 y PostgreSQL 17, primero en pruebas.
- [ ] **Simulacro de restauración** cada tres meses.
- [ ] **Bitácora y cuentas del panel**: revisión trimestral; desactivar a quien deja el puesto el mismo día.
- [ ] **Visitas**: depurar según lo decidido.
- [ ] **Actualizaciones del portal**: respaldo con nombre, pruebas y después producción. → Guía, sección 14.
- [ ] **Escaneo de seguridad** de cada versión; contra producción, solo con autorización escrita.
      → [`seguridad/fluid-attacks.md`](seguridad/fluid-attacks.md).

## 6. Contenido (áreas responsables de la CNC)

No los resuelve TI, pero hacen falta para publicar bien.

- [ ] **Flota de vehículos**: revisar los registros marcados «Revisar» en el libro de revisión y pedir a las
      instituciones un Excel en lugar de los documentos escaneados.
- [ ] **Idiomas mayas**: K'iche', Kaqchikel, Q'eqchi', Mam, Tz'utujil y Poqomchi' son **borradores de traducción
      automática sin revisar**, con avance desigual, y el sitio lo avisa. Deben revisarlos hablantes nativos. El inglés
      también es automático y sin revisar. → [`traducciones.md`](traducciones.md).
- [ ] **Guía multilingüe**: la guía en Poqomchi' parece estar en Q'eqchi'; los textos en Tz'utujil parecen K'iche' o
      Kaqchikel; la guía de Canales en Mam mezcla palabras en K'iche'.
- [ ] **Textos en español por corregir** (están como se recibieron): el estado «no cumple» de Riesgo en la Mira se
      muestra como «En proceso»; errores de redacción o caracteres dañados en Transparencia Vehicular y en la portada;
      mezcla de «tú» y «usted»; nombres de instituciones escritos de forma distinta; el año 2025 en el pie de página.
- [ ] **Logotipo de gobierno para los PDF**: `apps/publico/recursos/img/logo-gobierno-pdf.png` está dañado y los PDF
      salen sin logotipo. Hace falta el archivo original, y recompilar.
- [ ] **Correos de contacto** con nombre de persona o de `@gmail.com` en Directorio y Canales: decidir si se publican.
