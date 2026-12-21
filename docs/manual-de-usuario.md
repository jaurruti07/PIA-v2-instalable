# Manual de usuario del panel de administración del PIA

<!-- Archivo generado por scripts/admin/generar-manual.mjs desde apps/admin/src/lib/ayuda.ts.
     No lo edite a mano: cambie ayuda.ts y corra `npm run manual:generar`. -->

Este manual es para el personal de la Comisión Nacional contra la Corrupción que mantiene al día el
Portal de Integridad Activa (PIA) desde su panel de administración. Explica las tareas de todos los
días, pantalla por pantalla. El mismo contenido está dentro del panel: en el menú «Ayuda» y en el
recorrido guiado de cada pantalla: el esencial se abre solo la primera vez y se repite con el botón
«Cómo funciona esta pantalla»; el botón «Todas las opciones» explica cada configuración.

## Contenido

1. [Antes de empezar](#antes-de-empezar)
2. [Roles y módulos](#roles-y-módulos)
3. [Tareas frecuentes](#tareas-frecuentes)
4. [Pantalla por pantalla](#pantalla-por-pantalla)
5. [Solo administración](#solo-administración)
6. [Glosario](#glosario)

## Antes de empezar

- El panel se usa desde un navegador web actualizado; no hay que instalar nada.
- Cada persona entra con su propia cuenta (correo institucional y contraseña). No comparta su cuenta.
- Cada cambio que guarda queda anotado en la bitácora con su nombre, la fecha y el registro.
- La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. La sección «Cuándo lo ve el público» de cada pantalla da el detalle.
- Este manual trae todo, para todos los roles. Dentro del panel, la Ayuda y los recorridos muestran
  solo lo que su cuenta puede hacer. Lo que empieza con «Solo administración» lo hace únicamente la
  administración.

## Roles y módulos

- Administrador(a): Ve todos los módulos, administra las cuentas del panel, puede volver a publicar todos los datos públicos y consulta la guía técnica.
- Operador(a) de datos: Ve y edita solo los módulos que su cuenta tiene asignados. Si necesita otro, lo pide a la administración.

Módulos que la administración puede asignar a una cuenta (así aparecen en la pantalla «Usuarios»):

- Canales por la Integridad
- Directorio Acceso al Ejecutivo
- Tu Gobierno en Números
- Riesgo en la Mira
- Transparencia Vehicular
- Páginas del Portal (Visibilidad)
- Métricas y Textos del Portal Principal
- Bitácora de Auditoría
- Visitas (auditoría del sitio público)
- Guía Multilingüe
- Guía Técnica del Sistema

Para pedir una cuenta o un módulo más, vea [Pedir una cuenta o un módulo](#pedir-una-cuenta-o-un-módulo).

## Tareas frecuentes

### Ingresar, cambiar o restablecer la contraseña

Cómo entrar al panel, cambiar su contraseña y qué hacer si la olvidó.

**Quién puede:** Todas las cuentas.

1. Abra la dirección del panel que le dio su administrador.
2. Escriba su «Correo institucional» y su «Contraseña», y pulse «Ingresar».
3. Si su cuenta todavía usa la contraseña inicial, el panel le pide elegir una propia antes de seguir: llene los tres campos y pulse «Guardar contraseña».
4. Para cambiarla cuando quiera: abra «Mi cuenta» y elija «Cambiar contraseña».
5. Si la olvidó: en la pantalla de ingreso pulse «¿Olvidó su contraseña?», escriba su correo y pulse «Enviar enlace». Abra el correo que recibe y siga el enlace.
6. Para salir: «Mi cuenta» → «Cerrar sesión».

Tenga en cuenta:

- La sesión dura mientras la pestaña esté abierta. Se cierra tras 30 minutos sin actividad (el panel avisa 2 minutos antes: pulse «Seguir conectado») y, aunque se use, el panel la cierra 12 horas después de ingresar. Lo que no haya guardado se pierde.
- Por seguridad, el panel no dice si un correo existe: si no le llega el enlace, revise que escribió bien su correo y pregunte a su administrador.

### Buscar un registro

Cómo encontrar rápido lo que necesita en cada lista.

**Quién puede:** Todas las cuentas, en las listas de sus módulos.

1. En las listas de Directorio, Canales, Tableros, Riesgo, Métricas y Usuarios, escriba en el campo «Buscar por…» de la lista (en Instituciones vehiculares, «Filtrar por nombre, siglas o sector»): la lista se filtra mientras escribe.
2. En Vehículos, escriba la placa o su inicio en «Placa (o su inicio)», elija una «Institución» si quiere, y pulse «Buscar».
3. En «Textos e idiomas», combine «Idioma», «Página o parte», «Estado» y «Buscar texto».
4. Si no hay resultados, pulse «Limpiar búsqueda» para ver la lista completa.

### Crear un registro

Cómo agregar un registro nuevo en un módulo.

**Quién puede:** Cuentas con un módulo de contenido, en sus propios módulos.

1. Abra el módulo en el menú de la izquierda (o pulse el botón de alta de su tarjeta en «Inicio»).
2. Pulse el botón de alta del módulo («Nuevo registro», «Nuevo vehículo», «Nuevo tablero», «Nueva institución» o «Nueva métrica», según el módulo).
3. Llene los campos. Los que llevan asterisco (\*) son obligatorios; algunos traen una ayuda con el formato.
4. Los textos tienen un largo máximo: cada uno muestra «N de M caracteres». Si pega un texto más largo, se corta y el panel lo dice («Se recortó a M caracteres»).
5. Pulse «Guardar». Si falta algo, el panel lo marca en rojo junto al campo.
6. Un aviso confirma el cambio; use «Ver en el sitio público» para revisarlo.

Tenga en cuenta:

- Si cierra la ventana con datos escritos, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde.
- Cada cambio queda anotado en la bitácora con su nombre, la fecha y el registro.

### Corregir un error

Cómo arreglar un dato equivocado, ya publicado o no.

**Quién puede:** Cuentas con un módulo de contenido, en sus propios módulos.

1. Busque el registro (vea «Buscar un registro»).
2. Pulse «Editar» en su fila.
3. Corrija el dato y pulse «Guardar».
4. Revise el cambio con «Ver en el sitio público».

Tenga en cuenta:

- Si otra persona cambió el mismo registro mientras usted lo tenía abierto, el panel no sobrescribe esos cambios: recarga los datos y le pide revisarlos e intentar de nuevo.
- Si aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público», pulse «Reintentar publicación».
- «Eliminar» no se puede deshacer: si borró algo por error, vuelva a crearlo.

### Traducir un texto

Cómo traducir o revisar un texto del sitio en un idioma maya o en inglés.

**Quién puede:** Traducciones: cuentas con el módulo «Guía Multilingüe». El español de cada página: quien tiene el módulo de esa página.

1. Abra «Textos e idiomas» y elija el «Idioma».
2. En «Estado», elija «Sin traducir (se ve en español)» o «Borrador automático» para ver lo que falta revisar.
3. Escriba la traducción en el cuadro del texto y pulse «Guardar».
4. Pulse «Marcar como revisado» solo si un hablante del idioma revisó el texto.
5. Para traducir muchos textos a la vez, use «Exportar Excel (todos los idiomas)», trabaje en el archivo y súbalo con «Importar Excel…».

Tenga en cuenta:

- Copie tal cual lo que va entre llaves ({…}) y las etiquetas como \<b>…\</b>: el sitio las reemplaza por datos o formato.

### Ocultar una página

Cómo retirar del sitio una página completa mientras se prepara, sin borrar sus datos.

**Quién puede:** Administración y cuentas con el módulo «Páginas del Portal (Visibilidad)» o «Métricas y Textos del Portal Principal». Si no lo tiene, pídalo a la administración.

1. Abra «Visibilidad de páginas».
2. Busque la tarjeta de la página y apague su interruptor.
3. Confirme con «Ocultar página».
4. Para mostrarla otra vez, encienda el interruptor.

Tenga en cuenta:

- La página oculta sale del menú del sitio y quien abra su dirección va a la portada. Mientras tanto puede seguir preparando su contenido en el panel.

### Revisar la bitácora

Cómo saber quién hizo un cambio y cuándo.

**Quién puede:** Administración y cuentas con el módulo «Bitácora de Auditoría».

1. Abra «Bitácora» en el grupo «Administración» del menú.
2. Cada entrada dice fecha, usuario, acción, pantalla, registro y detalle; las más recientes van primero.
3. Use los filtros de la pantalla para encontrar un cambio; si hay más de 100 entradas, pulse «Cargar entradas anteriores» al final de la lista.
4. Para guardar una copia, use «Imprimir» o exporte desde «Más acciones».

Tenga en cuenta:

- Desde el panel nadie puede borrar ni cambiar una entrada de la bitácora, ni siquiera la administración: las reglas de la base de datos lo impiden. Quien administre el proyecto en Google Cloud sí podría hacerlo desde la consola.

### Pedir una cuenta o un módulo

Cómo obtiene acceso una persona nueva y cómo se pide un módulo más.

**Quién puede:** Lo pide cualquier persona a la administración.

1. No hay registro abierto: la cuenta la crea la administración. Pídala a su administrador.
2. Indique el correo institucional de la persona, su nombre o la dependencia que representa, y el rol: administración u operación de datos (con los módulos que manejará).
3. La administración crea la cuenta y la persona recibe un enlace de un solo uso para elegir su contraseña.
4. Solo administración: cree la cuenta con «Nuevo usuario» en «Usuarios»; si esa función no está instalada en este entorno, la crea el equipo técnico con un comando.
5. Solo administración: para cambiar los módulos de una cuenta que ya existe, use «Editar» en «Usuarios».

Tenga en cuenta:

- El enlace de un solo uso solo debe recibirlo la persona dueña de la cuenta: quien lo tenga puede fijar la contraseña.
- Si ve el mensaje «Sin acceso» en una pantalla, su cuenta no tiene ese módulo: pídalo a su administrador.

### Exportar datos

Cómo descargar una copia de los datos de un módulo.

**Quién puede:** Cada cuenta exporta los datos de sus módulos.

1. Abra el módulo y, si quiere exportar solo una parte, escriba primero la búsqueda.
2. Abra «Más acciones» y elija qué exportar: los registros filtrados o todos, en CSV (se abre en Excel) o JSON (respaldo técnico).
3. En «Textos e idiomas», use «Exportar Excel (todos los idiomas)».
4. En «Inicio», «Más acciones» ofrece una copia de respaldo de sus módulos en JSON.
5. Vehículos no tiene exportación: la flota no se descarga desde la lista. Si necesita la copia completa, pídala a la administración.
6. Solo administración: en «Inicio» → «Más acciones» están «Exportar todo (.json)» y «Exportar la flota completa (.json)».

Tenga en cuenta:

- La copia de respaldo de «Inicio» queda anotada en la bitácora («EXPORTACIÓN»). Las exportaciones CSV o JSON de la lista de un módulo se generan en su navegador y no se anotan.
- Solo administración: también quedan anotadas la flota completa (que el panel ofrece solo a la administración), la bitácora y las visitas.
- Solo administración: la copia completa y la de la flota llevan datos internos (chasis y motor de los vehículos, cuentas del panel): guárdelas en un lugar seguro.

## Pantalla por pantalla

### Inicio

Ver de un vistazo sus módulos y lo que tiene pendiente.

**Quién la ve:** Todas las cuentas.

1. Al ingresar, «Mi trabajo» muestra una tarjeta por cada módulo de contenido de su cuenta, con lo que hoy ve la ciudadanía.
2. En cada tarjeta, «Abrir» lleva al módulo, el botón de alta («Nuevo registro», «Nuevo vehículo», «Nuevo tablero», «Nueva institución» o «Nueva métrica», según el módulo) abre el formulario vacío y «Ver en el sitio» abre la página pública en otra pestaña.
3. Revise «Pendientes»: son los asuntos que conviene atender primero; cada uno trae su botón.
4. «Actualizar» vuelve a leer los datos. Mientras no lo pulse (o guarde algo), el inicio muestra lo que leyó al abrirlo en esta sesión (así abre más rápido).
5. En «Más acciones» puede descargar una copia de respaldo de sus módulos en JSON (sin la flota de vehículos).
6. Solo administración: «Republicar datos públicos» vuelve a generar todo lo que lee el sitio público. El panel le pide su contraseña solo si hace más de 4 minutos que ingresó o que la confirmó por última vez. En «Más acciones» están «Exportar todo (.json)» y «Exportar la flota completa (.json)».
7. Solo administración: «Verificar publicación» (en «Más acciones») recalcula lo que debería mostrar el sitio público y lo compara con los paquetes publicados en la base de datos (los que lee el sitio), sin publicar nada. No mira la pantalla de cada visitante: un navegador puede tardar hasta 1 minuto en tomar un paquete nuevo. Elija «Qué verificar» para leer solo una parte; queda en la bitácora.

Tenga en cuenta:

- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).
- Cada pantalla tiene su recorrido: lo esencial se abre solo la primera vez y se repite con el botón «Cómo funciona esta pantalla» (resaltado); el botón «Todas las opciones» explica cada configuración. La «Ayuda» del menú trae todo por escrito.

**Cuándo lo ve el público:** No aplica: esta pantalla es solo del panel y no cambia nada del sitio público.

### Vehículos

Buscar, registrar, corregir o eliminar vehículos de la flota oficial.

**Quién la ve:** Cuentas con el módulo de vehículos («Transparencia Vehicular»).

1. Escriba la placa o su inicio en «Placa (o su inicio)» (por ejemplo O-123ABC); si quiere, elija una «Institución». Pulse «Buscar».
2. Si escribió un cero en lugar de la letra O (0-123ABC) y no hay resultados, la lista ofrece «¿Quiso decir O-…?»: púlselo para buscar con la letra O. El panel no cambia el cero por la letra O por su cuenta.
3. Para agregar uno, pulse «Nuevo vehículo», llene «Placa» e «Institución» (obligatorios) y los demás datos que tenga, y pulse «Guardar».
4. Para corregir un vehículo, pulse «Editar» en su fila, cambie los datos y pulse «Guardar». Para quitarlo, «Eliminar» y confirme: no se puede deshacer.
5. La lista muestra 25 vehículos por página: use «Anterior» y «Siguiente».
6. El catálogo de instituciones (criterios y documentos públicos) está en «Instituciones vehiculares».
7. «Ver en el sitio público» abre la página pública de este módulo en otra pestaña, para revisar lo que ve la ciudadanía.
8. Los textos, KPIs e imágenes de cabecera de la página pública están en las pestañas «Textos de la página», «KPIs» e «Imágenes de fondo»; la lista vuelve con «Registros».
9. En «Textos de la página» corrige los títulos y explicaciones de la página pública: escriba en el cuadro del texto y pulse su «Guardar». Cada texto se publica por separado; «Deshacer» vuelve a lo que había.
10. En «KPIs» están las cifras de la cabecera de la página pública: «Nuevo KPI» agrega una, «Editar» la cambia y el interruptor la muestra u oculta.
11. En «Imágenes de fondo» está el carrusel de la cabecera: «Agregar imagen» elige una imagen que el sitio ya publica (con su miniatura) o una dirección https; no se suben archivos.
12. Cada texto tiene un largo máximo: el cuadro muestra «N de M caracteres» y no deja escribir más. Ningún campo acepta caracteres invisibles o de control ni letras o números de otros alfabetos o de ancho completo que parecen iguales a los nuestros (posible suplantación): el formulario dice cuál es y en qué campo está. Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores de un campo que usted escribe, pega o edita se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos; los campos que no toca se guardan tal como estaban.

Tenga en cuenta:

- Placas escritas como las escribe SAT: con O0-123ABC o P0-123ABC, el campo «Placa» avisa «Se guardará como O-123ABC.» (o P-…). Con M0-123ABC el formulario pregunta «¿Qué placa es M0-123ABC?» y usted elige M (motocicleta) o MO (motocicleta oficial): no se guarda hasta que elija.
- Si registra una placa M y ya existe la MO del mismo número (o al revés), el panel pregunta «¿Es el mismo vehículo?». Pulse «Volver al formulario» para revisar, o regístrela de todos modos si es otra moto.
- Si al editar cambia la «Placa», el vehículo pasa a la placa nueva: la anterior deja de existir y en el sitio público ya no se encuentra (la bitácora guarda la placa anterior). Si la placa nueva ya está registrada, no se guarda. «Tipo de placa» sigue a la placa: si la placa trae su tipo (o usted elige M o MO), la lista cambia sola.
- Esta pantalla no exporta la flota: la lista lee los vehículos de 25 en 25, no la flota completa. Si necesita una copia completa, pídala a la administración.
- Solo administración: la copia completa está en «Inicio» → «Más acciones» → «Exportar la flota completa (.json)». Lleva chasis y motor (datos internos) y cuesta una lectura por vehículo.
- La franja de visibilidad (resaltada) dice si la página está «Visible en el portal» u «Oculta (en preparación)».
- Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).
- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).

**Cuándo lo ve el público:** Al momento en la búsqueda por placa (una pestaña que ya la había buscado debe recargar); los totales por institución, a más tardar 1 minuto después.

### Instituciones vehiculares

Mantener el catálogo de instituciones con sus criterios y documentos públicos.

**Quién la ve:** Cuentas con el módulo de vehículos («Transparencia Vehicular»).

1. Esta pantalla se abre desde «Vehículos» con «Instituciones vehiculares»; el enlace «Vehículos» de la ruta de navegación (resaltada) vuelve a esa pantalla.
2. Escriba en «Filtrar por nombre, siglas o sector» para encontrar una institución.
3. Pulse «Editar» en su fila para cambiar sus datos, criterios o documentos, y luego «Guardar».
4. Para agregar una, pulse «Nueva institución». Para quitarla, «Eliminar» (solo si no tiene vehículos registrados).
5. «Ver en el sitio público» abre la página pública de este módulo en otra pestaña, para revisar lo que ve la ciudadanía.
6. Cada texto tiene un largo máximo: el cuadro muestra «N de M caracteres» y no deja escribir más. Las direcciones web deben empezar con http:// o https:// y escribirse con letras simples (sin tildes, sin ñ). Ningún campo acepta caracteres invisibles o de control ni letras o números de otros alfabetos o de ancho completo que parecen iguales a los nuestros (posible suplantación): el formulario dice cuál es y en qué campo está. Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores de un campo que usted escribe, pega o edita se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos; los campos que no toca se guardan tal como estaban.

Tenga en cuenta:

- Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).
- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. Si la página está oculta, el sitio público no la muestra en el menú y quien abre su dirección va a la portada: la administración decide cuándo se muestra.

### Directorio

Mantener al día las Unidades de Información Pública del Organismo Ejecutivo.

**Quién la ve:** Cuentas con el módulo «Directorio Acceso al Ejecutivo».

1. Escriba en «Buscar por nombre, siglas, tipo, contacto o enlace» para encontrar un registro: la lista se filtra mientras escribe.
2. Para agregar uno, pulse «Nuevo registro», llene los campos (los que llevan \* son obligatorios) y pulse «Guardar».
3. En cada fila, «Editar» abre el formulario para corregir y «Guardar»; «Eliminar» pide confirmación y no se puede deshacer (mientras se elimina, la fila dice «Eliminando…»).
4. Para guardar una copia, abra «Más acciones» y elija CSV (se abre en Excel) o JSON. Si escribió una búsqueda, puede exportar solo lo filtrado.
5. «Ver en el sitio público» abre la página pública de este módulo en otra pestaña, para revisar lo que ve la ciudadanía.
6. Los textos, KPIs e imágenes de cabecera de la página pública están en las pestañas «Textos de la página», «KPIs» e «Imágenes de fondo»; la lista vuelve con «Registros».
7. En «Textos de la página» corrige los títulos y explicaciones de la página pública: escriba en el cuadro del texto y pulse su «Guardar». Cada texto se publica por separado; «Deshacer» vuelve a lo que había.
8. En «KPIs» están las cifras de la cabecera de la página pública: «Nuevo KPI» agrega una, «Editar» la cambia y el interruptor la muestra u oculta.
9. En «Imágenes de fondo» está el carrusel de la cabecera: «Agregar imagen» elige una imagen que el sitio ya publica (con su miniatura) o una dirección https; no se suben archivos.
10. Cada texto tiene un largo máximo: el cuadro muestra «N de M caracteres» y no deja escribir más. Las direcciones web deben empezar con http:// o https:// y escribirse con letras simples (sin tildes, sin ñ). Los correos se escriben con letras simples. El teléfono se escribe como texto corto (por ejemplo «2230-5000 ext. 123 al 125» o «Tel. 2411-1111»). Ningún campo acepta caracteres invisibles o de control ni letras o números de otros alfabetos o de ancho completo que parecen iguales a los nuestros (posible suplantación): el formulario dice cuál es y en qué campo está. Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores de un campo que usted escribe, pega o edita se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos; los campos que no toca se guardan tal como estaban.

Tenga en cuenta:

- La casilla «solicitud en línea» queda marcada mientras haya enlaces de solicitud; para desmarcarla, borre los enlaces. Marcada y sin enlaces, el sitio público usa el «Sitio web institucional» como enlace (la tabla dice «En línea: sí (sitio web)»).
- La franja de visibilidad (resaltada) dice si la página está «Visible en el portal» u «Oculta (en preparación)».
- Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).
- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. Si la página está oculta, el sitio público no la muestra en el menú y quien abre su dirección va a la portada: la administración decide cuándo se muestra.

### Canales

Mantener los canales oficiales de denuncia de cada institución.

**Quién la ve:** Cuentas con el módulo «Canales por la Integridad».

1. Escriba en «Buscar por institución, tipo, contacto o modalidad» para encontrar un registro: la lista se filtra mientras escribe.
2. Para agregar uno, pulse «Nuevo registro», llene los campos (los que llevan \* son obligatorios) y pulse «Guardar».
3. En cada fila, «Editar» abre el formulario para corregir y «Guardar»; «Eliminar» pide confirmación y no se puede deshacer (mientras se elimina, la fila dice «Eliminando…»).
4. Para guardar una copia, abra «Más acciones» y elija CSV (se abre en Excel) o JSON. Si escribió una búsqueda, puede exportar solo lo filtrado.
5. Si aparece el aviso «Auditoría de calidad de datos», pulse «Ver detalle» y use «Corregir» en cada registro observado. La revisión no cambia nada por sí sola.
6. «Ver en el sitio público» abre la página pública de este módulo en otra pestaña, para revisar lo que ve la ciudadanía.
7. Los textos, KPIs e imágenes de cabecera de la página pública están en las pestañas «Textos de la página», «KPIs» e «Imágenes de fondo»; la lista vuelve con «Registros».
8. En «Textos de la página» corrige los títulos y explicaciones de la página pública: escriba en el cuadro del texto y pulse su «Guardar». Cada texto se publica por separado; «Deshacer» vuelve a lo que había.
9. En «KPIs» están las cifras de la cabecera de la página pública: «Nuevo KPI» agrega una, «Editar» la cambia y el interruptor la muestra u oculta.
10. En «Imágenes de fondo» está el carrusel de la cabecera: «Agregar imagen» elige una imagen que el sitio ya publica (con su miniatura) o una dirección https; no se suben archivos.
11. Cada texto tiene un largo máximo: el cuadro muestra «N de M caracteres» y no deja escribir más. Las direcciones web deben empezar con http:// o https:// y escribirse con letras simples (sin tildes, sin ñ). Los correos se escriben con letras simples. El teléfono se escribe como texto corto (por ejemplo «2230-5000 ext. 123 al 125» o «Tel. 2411-1111»). Ningún campo acepta caracteres invisibles o de control ni letras o números de otros alfabetos o de ancho completo que parecen iguales a los nuestros (posible suplantación): el formulario dice cuál es y en qué campo está. Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores de un campo que usted escribe, pega o edita se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos; los campos que no toca se guardan tal como estaban.

Tenga en cuenta:

- La franja de visibilidad (resaltada) dice si la página está «Visible en el portal» u «Oculta (en preparación)».
- Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).
- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. Si la página está oculta, el sitio público no la muestra en el menú y quien abre su dirección va a la portada: la administración decide cuándo se muestra.

### Tu Gobierno en Números

Mantener los tableros de rendición de cuentas de cada institución.

**Quién la ve:** Cuentas con el módulo «Tu Gobierno en Números».

1. Escriba en «Buscar por institución, siglas, tipo, dependencia, estado o enlace» para encontrar un tablero: la lista se filtra mientras escribe.
2. Para agregar uno, pulse «Nuevo tablero», llene los campos (los que llevan \* son obligatorios) y pulse «Guardar».
3. En cada fila, «Editar» abre el formulario para corregir y «Guardar»; «Eliminar» pide confirmación y no se puede deshacer (mientras se elimina, la fila dice «Eliminando…»).
4. Para guardar una copia, abra «Más acciones» y elija CSV (se abre en Excel) o JSON. Si escribió una búsqueda, puede exportar solo lo filtrado.
5. «Ver en el sitio público» abre la página pública de este módulo en otra pestaña, para revisar lo que ve la ciudadanía.
6. Los textos, KPIs e imágenes de cabecera de la página pública están en las pestañas «Textos de la página», «KPIs» e «Imágenes de fondo»; la lista vuelve con «Registros».
7. En «Textos de la página» corrige los títulos y explicaciones de la página pública: escriba en el cuadro del texto y pulse su «Guardar». Cada texto se publica por separado; «Deshacer» vuelve a lo que había.
8. En «KPIs» están las cifras de la cabecera de la página pública: «Nuevo KPI» agrega una, «Editar» la cambia y el interruptor la muestra u oculta.
9. En «Imágenes de fondo» está el carrusel de la cabecera: «Agregar imagen» elige una imagen que el sitio ya publica (con su miniatura) o una dirección https; no se suben archivos.
10. Cada texto tiene un largo máximo: el cuadro muestra «N de M caracteres» y no deja escribir más. Las direcciones web deben empezar con http:// o https:// y escribirse con letras simples (sin tildes, sin ñ). Ningún campo acepta caracteres invisibles o de control ni letras o números de otros alfabetos o de ancho completo que parecen iguales a los nuestros (posible suplantación): el formulario dice cuál es y en qué campo está. Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores de un campo que usted escribe, pega o edita se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos; los campos que no toca se guardan tal como estaban.

Tenga en cuenta:

- La franja de visibilidad (resaltada) dice si la página está «Visible en el portal» u «Oculta (en preparación)».
- Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).
- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. Si la página está oculta, el sitio público no la muestra en el menú y quien abre su dirección va a la portada: la administración decide cuándo se muestra.

### Riesgo en la Mira

Registrar la evaluación de cada institución en el ciclo anual.

**Quién la ve:** Cuentas con el módulo «Riesgo en la Mira».

1. Elija el año en «Ciclo». Si el año no existe, créelo con «Nuevo ciclo».
2. Para agregar una institución al ciclo, pulse «Nueva institución»; para corregirla, «Editar» en su fila; luego «Guardar».
3. Escriba en «Buscar por siglas, nombre, sector, estado, nivel o verificación» para filtrar la lista del ciclo.
4. Para cambiar el «Estado de recolección del ciclo», elija el estado y pulse «Guardar estado».
5. Revise «Cifras del ciclo»: son las mismas que muestra la página pública.
6. Para guardar una copia del ciclo, abra «Más acciones» y elija CSV o JSON.
7. «Ver en el sitio público» abre la página pública de este módulo en otra pestaña, para revisar lo que ve la ciudadanía.
8. Los textos, KPIs e imágenes de cabecera de la página pública están en las pestañas «Textos de la página», «KPIs» e «Imágenes de fondo»; la lista vuelve con «Registros».
9. En «Textos de la página» corrige los títulos y explicaciones de la página pública: escriba en el cuadro del texto y pulse su «Guardar». Cada texto se publica por separado; «Deshacer» vuelve a lo que había.
10. En «KPIs» están las cifras de la cabecera de la página pública: «Nuevo KPI» agrega una, «Editar» la cambia y el interruptor la muestra u oculta.
11. En «Imágenes de fondo» está el carrusel de la cabecera: «Agregar imagen» elige una imagen que el sitio ya publica (con su miniatura) o una dirección https; no se suben archivos.
12. Cada texto tiene un largo máximo: el cuadro muestra «N de M caracteres» y no deja escribir más. Las direcciones web deben empezar con http:// o https:// y escribirse con letras simples (sin tildes, sin ñ). Ningún campo acepta caracteres invisibles o de control ni letras o números de otros alfabetos o de ancho completo que parecen iguales a los nuestros (posible suplantación): el formulario dice cuál es y en qué campo está. Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores de un campo que usted escribe, pega o edita se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos; los campos que no toca se guardan tal como estaban.

Tenga en cuenta:

- La franja de visibilidad (resaltada) dice si la página está «Visible en el portal» u «Oculta (en preparación)».
- Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).
- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. Si la página está oculta, el sitio público no la muestra en el menú y quien abre su dirección va a la portada: la administración decide cuándo se muestra.

### Métricas de portada

Elegir las cifras de la sección «El ecosistema en cifras» de la portada.

**Quién la ve:** Cuentas con el módulo «Métricas y Textos del Portal Principal».

1. Revise «Vista previa de la portada»: muestra las cifras como las verá el público.
2. Pulse «Editar» en una métrica para cambiar su título, valor o ícono, y luego «Guardar». Para agregar una, «Nueva métrica».
3. Use ↑ y ↓ en la columna «Orden» para cambiar el orden de aparición.
4. Use el interruptor de la columna «Visible» para mostrar u ocultar una métrica sin borrarla.
5. En «Más acciones» puede exportar las métricas en CSV o JSON.
6. «Ver en el sitio público» abre la página pública de este módulo en otra pestaña, para revisar lo que ve la ciudadanía.
7. Cada texto tiene un largo máximo: el cuadro muestra «N de M caracteres» y no deja escribir más. Ningún campo acepta caracteres invisibles o de control ni letras o números de otros alfabetos o de ancho completo que parecen iguales a los nuestros (posible suplantación): el formulario dice cuál es y en qué campo está. Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores de un campo que usted escribe, pega o edita se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos; los campos que no toca se guardan tal como estaban.

Tenga en cuenta:

- Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).
- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo.

### Visibilidad de páginas

Mostrar u ocultar páginas completas del sitio público.

**Quién la ve:** Administración y cuentas con el módulo «Páginas del Portal (Visibilidad)» o «Métricas y Textos del Portal Principal».

1. Busque la tarjeta de la página. La pastilla dice si está «Visible» u «Oculta».
2. Para ocultarla, apague su interruptor y confirme con «Ocultar página». Los datos no se borran.
3. Para mostrarla otra vez, encienda el interruptor.
4. Use «Abrir página pública» para revisarla o «Ir al módulo» para editar su contenido.

**Cuándo lo ve el público:** A más tardar 1 minuto después: una página oculta sale del menú del sitio y quien abra su dirección va a la portada.

### Textos e idiomas

Corregir los textos del sitio público y sus traducciones.

**Quién la ve:** Cuentas con cualquier módulo de contenido; cada persona edita solo los textos de sus módulos.

1. Elija el «Idioma» y, si quiere, la «Página o parte» y el «Estado».
2. Escriba en «Buscar texto» una palabra del texto que quiere cambiar.
3. Escriba el texto nuevo en su cuadro y pulse «Guardar». «Deshacer» vuelve a lo que había antes de escribir; «Restaurar» vuelve al texto original del sitio.
4. En otro idioma, cada texto dice su estado: borrador automático, revisado, sin traducir o desactualizado (el español cambió). «Marcar como revisado» acepta un borrador sin cambiarlo.
5. Para trabajar fuera del panel, use «Exportar Excel (todos los idiomas)» y después «Importar Excel…»: el panel muestra una vista previa y aplica los cambios con «Aplicar N cambios». El panel le pide su contraseña solo si hace más de 4 minutos que ingresó o que la confirmó por última vez.

Tenga en cuenta:

- Con textos sin guardar, los filtros se bloquean hasta que guarde o deshaga; cambiar de idioma o de página de la lista pregunta antes de descartar.
- Los espacios especiales (de no separación, finos, ideográficos…) de un texto se guardan como espacios comunes; los saltos de línea y los espacios repetidos quedan como los escribió. El aviso que confirma el guardado, o la importación de Excel, dice cuántos.

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. Si un texto no aparece, pulse «Republicar» en esta pantalla.

### KPIs e imágenes

Cambiar los indicadores (KPIs) y las imágenes de cabecera de cada página pública.

**Quién la ve:** Cuentas con algún módulo de contenido (cada una, solo las páginas de sus módulos).

1. Elija la página en «Módulo». En cada módulo, las mismas opciones están en sus pestañas «KPIs» e «Imágenes de fondo».
2. Para los indicadores, use «Nuevo KPI» o «Editar» en su fila, elija su ícono en la galería y luego «Guardar». La portada no tiene esta sección: elija otro módulo.
3. Para el carrusel de cabecera, use «Agregar imagen» o «Editar». Se elige una imagen que el sitio ya publica, viendo su miniatura, o una dirección https; no se suben archivos.
4. «Restaurar predeterminados» vuelve a los valores de fábrica y pide confirmación.

Tenga en cuenta:

- Las imágenes del sitio se ven en miniatura; una dirección https externa no se puede mostrar en el panel: revísela con «Ver en el sitio público».
- Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores que usted escribe o pega se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos.

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. Si la página está oculta, el sitio público no la muestra en el menú y quien abre su dirección va a la portada: la administración decide cuándo se muestra.

### Guía multilingüe

Mantener el diccionario de traducciones y las guías por voz en idiomas mayas e inglés.

**Quién la ve:** Cuentas con el módulo «Guía Multilingüe», «Guía Técnica del Sistema», «Métricas y Textos del Portal Principal» o «Canales por la Integridad».

1. Elija la pestaña: «Diccionario y estado de traducciones», «Guía de la portada» o «Guía de Canales».
2. En el diccionario, elija el «Idioma», escriba el texto en español y su traducción, y pulse «Agregar a la lista».
3. El botón «Guardar diccionario» aparece en cuanto agrega el primer cambio, junto con la lista de lo que se va a guardar: revísela y púlselo. «Descartar» quita los cambios que no ha guardado. Mientras no haya cambios, se señala «Agregar a la lista».
4. En las guías, corrija los textos y pulse «Guardar guía». «Restaurar originales» vuelve a los textos de fábrica.

Tenga en cuenta:

- Si sale de la pantalla, cambia de pestaña, cierra un formulario o pulsa Atrás del navegador con datos escritos sin guardar, el panel pregunta «Hay cambios sin guardar»: «Seguir editando» vuelve al formulario y «Descartar cambios» los pierde. Atrás con un formulario abierto en el que no escribió nada solo lo cierra (no sale de la pantalla).
- Cada cambio guardado se publica solo. Si la publicación falla, aparece el aviso «Hay cambios guardados que todavía no se ven en el sitio público» con «Reintentar publicación»: púlselo (lo guardado no se pierde).

**Cuándo lo ve el público:** La ciudadanía ve cada cambio a más tardar 1 minuto después de guardarlo. La «Guía de Canales» todavía no se muestra en el sitio público nuevo.

### Cambiar contraseña

Elegir una contraseña nueva para su cuenta.

**Quién la ve:** Todas las cuentas.

1. Escriba su «Contraseña actual».
2. Escriba la «Nueva contraseña»: al menos 12 caracteres, con letras y números, y sin su usuario de correo.
3. Repítala en «Confirmar nueva contraseña».
4. Pulse «Guardar contraseña». Verá el aviso «Contraseña actualizada.».

**Cuándo lo ve el público:** No aplica: esta pantalla es solo del panel y no cambia nada del sitio público.

## Solo administración

Estas pantallas son de la administración. Bitácora y Visitas también las ven las cuentas a las que se
asignó ese módulo («todos los módulos» no incluye Visitas). Las demás cuentas no las ven en el menú ni en
la Ayuda del panel.

### Usuarios

Administrar quién entra al panel y qué módulos maneja.

**Quién la ve:** Solo administración.

1. Escriba en «Buscar por nombre, correo, rol, módulo o estado» para encontrar a la persona.
2. Pulse «Editar» para cambiar su nombre, su «Rol» o sus «Módulos asignados», y luego «Guardar». Todo cambio de rol pide confirmación diciendo qué gana o pierde la cuenta.
3. Pulse «Restablecer contraseña» para enviarle un correo con el enlace para elegir otra.
4. Pulse «Desactivar» para quitarle el acceso: desde ese momento la base de datos del contenido rechaza lo que esa cuenta intente leer o guardar, aunque tenga el panel abierto. Al guardar, el panel también le quita el acceso a «Visitas», que tiene su propia lista de lectores. «Activar» lo devuelve. «Quitar» la saca del panel.
5. Con «Nuevo usuario» se crea una cuenta («Crear usuario»). El panel le pide su contraseña solo si hace más de 4 minutos que ingresó o que la confirmó por última vez. El panel muestra una sola vez un enlace de un solo uso para que la persona elija su contraseña: no se guarda y vence (si vence, use «Restablecer contraseña»). La persona también recibe el correo de restablecimiento. Si esta instalación no tiene la función de alta, en lugar del botón aparece un aviso: las cuentas las crea el equipo técnico con un comando (vea la «Guía técnica»).

Tenga en cuenta:

- El panel le pide su contraseña solo si hace más de 4 minutos que ingresó o que la confirmó por última vez. Para las cuentas, la base de datos exige además que la haya escrito en los últimos 5 minutos (el panel deja 1 minuto de margen). Mientras no la pide, cualquiera frente a la pantalla puede guardar: no deje el panel abierto en un equipo sin vigilancia.
- Los espacios especiales (de no separación, finos, ideográficos…) y los tabuladores que usted escribe o pega se guardan como espacios comunes, y el aviso que confirma el guardado dice cuántos y en qué campos.

**Cuándo lo ve el público:** No aplica: esta pantalla es solo del panel y no cambia nada del sitio público.

### Bitácora

Revisar quién cambió qué, cuándo y en qué pantalla.

**Quién la ve:** Administración y cuentas con el módulo «Bitácora de Auditoría».

1. Las entradas más recientes aparecen primero: fecha, usuario, acción, pantalla, registro y detalle.
2. Use los filtros «Pantalla», «Tipo de acción», «Cuenta (correo exacto)», «Desde» y «Hasta» para encontrar un cambio.
3. Si hay más de 100 entradas, pulse «Cargar entradas anteriores» al final de la lista.
4. Puede «Imprimir» la lista o exportarla desde «Más acciones» (CSV o JSON); la exportación también queda anotada en la bitácora, como «EXPORTACIÓN».
5. «Ver cambios» en cada fila muestra el antes y el después de cada campo (entradas desde el 20/12/2026).
6. En «Ver cambios», el título de la primera tabla dice quién comprobó esos campos del documento principal: las reglas de la base de datos (cambios hechos en el panel: «Campos que cambiaron (comprobados por las reglas)»), la función del servidor (altas de usuarios) o el script de administración (Admin SDK: sus campos no los comprueban las reglas); la exportación CSV lo trae en la columna «Comprobado por». «Declarado por el panel, no comprobado» lo escribió el navegador junto con la entrada (otros documentos del mismo cambio): las reglas no lo comparan con lo guardado.
7. Cada cambio dice en qué posición empieza y qué caracteres cambiaron, con su código (U+…), para que la diferencia se note aunque los caracteres se vean iguales. Lo que se quitó va tachado y lo que se agregó, subrayado; los caracteres invisibles van por su nombre (por ejemplo «[U+200B espacio de ancho cero]») y, si los dos valores se ven idénticos, un aviso lo dice.
8. La bitácora no prueba: que lo «declarado por el panel» sea cierto; quién estaba frente a la pantalla (quien use una sesión abierta actúa con el nombre de esa cuenta); el detalle campo por campo de las entradas anteriores al 20/12/2026; que el sitio público ya muestre el cambio (para eso está «Verificar publicación», en el Inicio); los cambios hechos fuera del panel (consola de Firebase o programas del equipo técnico; sí quedan las cuentas creadas con el comando de alta). Quien administre el proyecto en Google Cloud puede editar o borrar entradas desde la consola: las reglas solo lo impiden a las cuentas del panel. La hora es la del servidor al guardar.

**Cuándo lo ve el público:** No aplica: esta pantalla es solo del panel y no cambia nada del sitio público.

### Visitas

Ver cómo usa la ciudadanía el sitio público: páginas vistas, placas consultadas y clics en «Reportar».

**Quién la ve:** Administración, o cuentas a las que se asignó a propósito el módulo de visitas («todos los módulos» no lo incluye).

1. Elija las fechas en «Desde» y «Hasta» y pulse «Consultar».
2. Lea las tarjetas y recorra las pestañas «Resumen», «Placas», «Procedencia y equipos» y «Sesiones». Cada tabla trae una nota que explica qué cuenta cada columna: un visitante es un navegador, no una persona, y la última página de una sesión puede quedar sin tiempo.
3. En «Placas», las búsquedas de placas de ejemplo no se cuentan salvo que marque «Incluir las placas de ejemplo de la página». «Placas con intención de denuncia» cuenta clics en «Reportar»: no prueba que se haya presentado una denuncia.
4. En «Sesiones» filtre por placa, procedencia, campaña, equipo o identificador y abra un recorrido para ver los pasos de una visita.
5. Para guardar los datos use «Más acciones» (CSV o JSON); la exportación queda anotada en la bitácora.
6. Solo administración: en la pestaña «Conservación», «Depurar visitas antiguas» borra las visitas de hace más de los meses que elija (las reglas no dejan borrar los últimos 30 días); cada día borrado queda en «Días depurados» con quién y cuándo: las reglas lo exigen a las cuentas del panel, pero quien administre el proyecto desde la consola podría borrar sin dejarlo.

**Cuándo lo ve el público:** No aplica: esta pantalla es solo del panel y no cambia nada del sitio público.

### Guía técnica

Consultar cómo funciona el sistema por dentro.

**Quién la ve:** Solo administración.

1. Lea las secciones en orden: arquitectura, qué pasa al guardar, paquetes públicos, seguridad, cuentas, visitas, despliegue y límites.
2. Para el día a día del panel, use la Ayuda: esta guía es para el equipo técnico.

**Cuándo lo ve el público:** No aplica: esta pantalla es solo del panel y no cambia nada del sitio público.

## Glosario

- **Bitácora:** Registro de cada cambio hecho desde el panel: quién, cuándo, en qué pantalla y qué registro. Desde el panel no se puede borrar ni cambiar.
- **Módulo:** Parte del portal que una persona puede administrar (por ejemplo, el Directorio de Acceso o una página con sus textos). Cada cuenta tiene sus módulos.
- **Publicar:** Después de cada guardado, el panel actualiza solo la copia de datos que lee el sitio público. No hay que hacer nada más.
- **Republicar:** Volver a generar las copias de datos del sitio a partir de lo guardado. Solo hace falta si un cambio no aparece en el sitio.
- **Borrador automático:** Traducción hecha por máquina que todavía no revisa un hablante del idioma. Los idiomas con borradores muestran en el sitio un aviso de «traducción preliminar».
- **Página oculta:** Página del sitio que no aparece en el menú; quien abre su dirección va a la portada. Sus datos se conservan.
- **Placa exacta:** El sitio público solo muestra un vehículo cuando se escribe su placa completa; nunca muestra la flota completa.
- **Sesión:** Tiempo en que su cuenta está abierta en una pestaña: termina al cerrar la pestaña, tras 30 minutos sin uso o 12 horas después de ingresar.
