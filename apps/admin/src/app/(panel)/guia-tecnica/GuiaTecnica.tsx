'use client';
// Guía técnica del panel nuevo (módulo `guide`): cómo está armado el portal en la rama Firebase,
// qué pasa al guardar, seguridad, cuentas, desarrollo y despliegue. Texto estático; la lista de
// paquetes públicos sale de las constantes de @pia/datos para no desactualizarse.
import { BUNDLE_KEYS } from '@pia/datos';
import { COLECCIONES, MODULOS_DE_PAQUETE, NOMBRES_PAQUETE } from '@pia/datos/admin';
import { EncabezadoPagina } from '@/components/Pagina';

const SECCIONES = [
  ['arquitectura', 'Arquitectura'],
  ['guardar', 'Qué pasa al guardar'],
  ['paquetes', 'Paquetes públicos'],
  ['seguridad', 'Seguridad y permisos'],
  ['cuentas', 'Cuentas y sesión'],
  ['visitas', 'Visitas del sitio público'],
  ['desarrollo', 'Desarrollo y despliegue'],
  ['limites', 'Límites conocidos']
] as const;

export function GuiaTecnica() {
  return (
    <section className="seccion">
      <EncabezadoPagina titulo="Guía técnica" sitioPublico={false}
        descripcion="Referencia para el equipo técnico de la CNC: cómo funciona el Portal de Integridad Activa en la rama Firebase (sitio estático + Firestore, sin servidor propio)."
        principal={<button type="button" className="boton secundario" onClick={() => window.print()}>Imprimir</button>} />

      <nav aria-label="Contenido de la guía">
        <ol>
          {SECCIONES.map(([id, titulo]) => <li key={id}><a href={`#${id}`}>{titulo}</a></li>)}
        </ol>
      </nav>

      <h2 id="arquitectura">Arquitectura</h2>
      <ul>
        <li><strong>Dos aplicaciones Next.js exportadas como archivos estáticos.</strong> <code>apps/publico</code> es el sitio ciudadano (salida <code>dist/</code>) y <code>apps/admin</code> es este panel (salida <code>dist-admin/</code>). Se publican como sitios separados; el panel nunca va dentro del sitio público.</li>
        <li><strong>Un paquete compartido, <code>packages/datos</code>.</strong> Tiene los tipos, las reglas de placas, la validación y la conversión de datos. Las páginas públicas solo leen a través de la interfaz <code>PortalData</code>; las pantallas de este panel solo escriben a través de <code>AdminData</code>. La implementación Firebase de ambas está en <code>packages/datos/src/**/firebase/</code>: es lo único que cambia en la rama autoalojada (Express + PostgreSQL).</li>
        <li><strong>Base de datos: Cloud Firestore</strong> (modo nativo), con las colecciones <code>pia_*</code> como fuente de verdad (una por entidad: tableros, ciclos e instituciones de riesgo, vehículos, etc.) y la colección <code>published_data</code> con un documento por paquete público.</li>
        <li>El panel usa <strong>Firestore lite</strong> (peticiones REST, sin canal en tiempo real): lecturas, transacciones y conteos de agregación, sin conexiones abiertas.</li>
        <li>No hay funciones en la nube ni servidor: toda regla de negocio corre en el navegador del operador y <code>firestore.rules</code> la vuelve a exigir en el servidor de Google.</li>
      </ul>

      <h2 id="guardar">Qué pasa al guardar</h2>
      <ol>
        <li><strong>Validación</strong> en el navegador con los mismos límites que <code>firestore.rules</code>; los errores se muestran junto a cada campo.</li>
        <li><strong>Escritura con control de concurrencia.</strong> Cada registro leído trae una <code>versión</code> (huella del contenido + fecha del servidor). La escritura va en una transacción que relee el documento: si otro operador lo cambió mientras usted editaba, no se sobrescribe; el panel recarga y le muestra los datos vigentes. Las métricas de portada se guardan en un solo documento, así que su versión es la de todas las métricas.</li>
        <li><strong>Regeneración del paquete público</strong> del módulo (<code>published_data/&lt;clave&gt;</code>), que es lo que lee el sitio ciudadano. Si falla (por ejemplo, sin conexión), el cambio ya está guardado y el panel muestra «pendiente de publicar» con un botón para reintentar.</li>
        <li><strong>Bitácora</strong> (<code>{COLECCIONES.auditLogs}</code>): una entrada con la acción, el módulo, el registro y la cuenta autenticada. Las reglas exigen que el correo registrado sea el de la sesión.</li>
      </ol>
      <p>En Riesgo en la Mira, cada cambio de una institución también recalcula la cinta de cifras del ciclo (instituciones, % que cumplen, % en proceso, % con buenas prácticas, año), igual que el panel anterior.</p>

      <h2 id="paquetes">Paquetes públicos</h2>
      <p>El sitio ciudadano no consulta las colecciones <code>pia_*</code>: lee un documento por página, ya armado. Los paquetes nunca llevan quién editó. La consulta de vehículos es la excepción: lee un solo documento por placa exacta (<code>pia_vehiculos/veh_&lt;PLACA&gt;</code>); la flota completa nunca se descarga.</p>
      <div className="tabla-contenedor">
        <table className="tabla">
          <caption className="solo-lectores">Paquetes públicos y módulo que los publica</caption>
          <thead><tr><th scope="col">Clave</th><th scope="col">Contenido</th><th scope="col">Módulo con permiso</th></tr></thead>
          <tbody>
            {BUNDLE_KEYS.map((k) => (
              <tr key={k}><td><code>{k}</code></td><td>{NOMBRES_PAQUETE[k]}</td><td>{MODULOS_DE_PAQUETE[k].join(', ')}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Un administrador puede regenerar todos los paquetes desde las colecciones con «Republicar datos públicos» (útil después de una carga masiva).</p>

      <h2 id="seguridad">Seguridad y permisos</h2>
      <ul>
        <li><strong><code>firestore.rules</code> es la barrera real.</strong> El menú y los botones del panel solo ocultan lo que usted no puede hacer; cada lectura y escritura se vuelve a autorizar en el servidor.</li>
        <li><strong>Roles</strong> en <code>{COLECCIONES.usersRoles}/&lt;uid&gt;</code>: rol <code>admin</code> (todo, incluidos usuarios) u operador con una lista de módulos (<code>tableros</code>, <code>riesgo</code>, <code>portal</code>, <code>vehiculos</code>, <code>audit</code>, <code>guide</code>…). Una cuenta sin ese documento, o con estado distinto de activo, no puede leer ni escribir nada.</li>
        <li><strong>El público</strong> solo puede leer <code>published_data/&lt;clave&gt;</code> y un vehículo por placa exacta; no puede listar la flota.</li>
        <li><strong>Política de contenido (CSP)</strong> por página: solo código propio y conexiones a Firestore y Firebase Authentication; sin estilos ni manejadores en línea, sin recursos de terceros (por eso este panel no dibuja los íconos Font Awesome de la portada: los muestra por nombre).</li>
        <li>Las direcciones que vienen de los datos solo se muestran como enlace si son <code>http</code> o <code>https</code>; al guardar se rechazan <code>javascript:</code> y similares. Los CSV exportados se protegen contra fórmulas.</li>
      </ul>

      <h2 id="cuentas">Cuentas y sesión</h2>
      <ul>
        <li>Ingreso con <strong>correo y contraseña</strong> (Firebase Authentication). No hay ingreso con Google ni registro abierto en la interfaz.</li>
        <li>La sesión vive solo en esta pestaña (<code>sessionStorage</code>): al cerrarla, se cierra la sesión. Nada de la sesión se guarda en <code>localStorage</code>.</li>
        <li>Cierre automático tras <strong>30 minutos sin actividad</strong>, con aviso 2 minutos antes.</li>
        <li><strong>El registro público está cerrado</strong> en Firebase Authentication: nadie puede crearse una cuenta desde el navegador ni por la API, y este panel tampoco crea cuentas. La pantalla «Usuarios» solo edita nombre, rol y módulos, activa o desactiva, envía el correo de restablecimiento y quita del panel.</li>
        <li><strong>Alta de una cuenta:</strong> la hace el equipo técnico desde una máquina de confianza con <code>npm run usuarios:crear -- --correo … --nombre … --rol data_operator --modulos vehiculos,audit</code> (o <code>--rol admin</code>); en un proyecto real, <code>npx tsx scripts/firebase/crear-usuario.mjs --project &lt;id&gt; --produccion …</code>. El script crea la cuenta con una contraseña aleatoria que nadie ve, escribe su rol, deja la entrada en la bitácora e <strong>imprime un enlace de un solo uso</strong> para que la persona elija su contraseña. Ese enlace se entrega solo a la persona dueña de la cuenta. Detalle en <code>docs/admin-next.md</code>, «Alta de usuarios».</li>
        <li>La política real de contraseñas (largo y tipos de caracteres) se configura en Firebase Authentication.</li>
        <li>Desactivar una cuenta corta su acceso a los datos de inmediato, aunque tenga el panel abierto.</li>
      </ul>

      <h2 id="visitas">Visitas del sitio público</h2>
      <ul>
        <li><strong>Otra base de datos: Firebase Realtime Database</strong>, solo para las visitas; el contenido del portal sigue en Firestore. En Realtime Database las escrituras no se cobran por operación (se cobra lo descargado y lo guardado), así un pico de visitas no gasta la cuota de lecturas de las páginas.</li>
        <li>El sitio público envía cada evento (página vista, búsqueda de placa y si se encontró, clic en «Reportar», canal de denuncia abierto, descarga, cambio de idioma…) con un <code>POST</code> por REST, sin SDK. Se guarda en <code>/visitas/eventos/&lt;día&gt;/&lt;id&gt;</code>, un nodo por día en hora de Guatemala.</li>
        <li><strong>No se registra</strong> la dirección IP, nombres, correos, ubicación, cookies ni huella del navegador: solo dos identificadores al azar del navegador (visitante y sesión) y datos generales del equipo. El aviso «Privacidad y registro de visitas» del pie del sitio lo explica.</li>
        <li><strong>Reglas</strong> (<code>database.rules.json</code>): un visitante solo puede agregar eventos bien formados del día en curso, con la hora del servidor; leer exige estar en la lista <code>/visitas_acceso</code> (administración, o el módulo «Visitas» asignado a propósito); depurar, solo administración y nunca los últimos 30 días.</li>
        <li>La lista de lectores se actualiza al editar usuarios en el panel y cada vez que un administrador abre «Visitas»; el primer administrador de un proyecto nuevo se da con <code>npm run visitas:acceso</code>.</li>
        <li>Pantalla «Visitas»: rango de hasta 92 días (una lectura por día), pestañas Resumen, Placas, Procedencia y equipos, Sesiones y, para administración, Conservación. Detalle completo, costos y límites en <code>docs/auditoria-de-visitas.md</code>.</li>
      </ul>

      <h2 id="desarrollo">Desarrollo y despliegue</h2>
      <div className="tabla-contenedor">
        <table className="tabla">
          <caption className="solo-lectores">Comandos del proyecto</caption>
          <thead><tr><th scope="col">Comando</th><th scope="col">Qué hace</th></tr></thead>
          <tbody>
            <tr><td><code>npm run emulators</code></td><td>Emuladores locales de Firebase (Firestore 8085, Authentication 9099, Realtime Database 9000 para las visitas, Hosting 5050).</td></tr>
            <tr><td><code>npm run seed -- --reset</code></td><td>Carga los datos iniciales de <code>scripts/firebase/datos-iniciales/</code> en los emuladores.</td></tr>
            <tr><td><code>npm run dev:admin</code> / <code>npm run dev:publico</code></td><td>Panel (puerto 3300) o sitio público en modo desarrollo contra los emuladores.</td></tr>
            <tr><td><code>npm run build:admin -- --entorno &lt;nombre&gt;</code></td><td>Compila el panel para un entorno (<code>emulador</code>, <code>dev</code>…); sin entorno no puede iniciar sesión.</td></tr>
            <tr><td><code>npm run usuarios:crear</code></td><td>Crea una cuenta del panel (Admin SDK) e imprime el enlace de un solo uso para elegir la contraseña. Ver «Cuentas y sesión».</td></tr>
            <tr><td><code>npm run lint</code>, <code>npm test</code>, <code>npm run test:emulador</code></td><td>Revisión de código y tipos, pruebas unitarias y de reglas, e integración de <code>AdminData</code> contra los emuladores.</td></tr>
          </tbody>
        </table>
      </div>
      <p>Desarrollo y producción son <strong>proyectos de Firebase separados</strong>. Producción debe pertenecer a una cuenta institucional de la CNC. El panel se publica en un sitio de Hosting propio (o en la red interna), en la raíz de su dominio, y ese dominio debe agregarse a los dominios autorizados de Authentication. Los pasos detallados están en el README del repositorio y en <code>docs/admin-next.md</code>.</p>

      <h2 id="limites">Límites conocidos</h2>
      <ul>
        <li>Plan gratuito de Firebase: las lecturas y escrituras tienen cuota diaria. El panel lee en páginas de máximo 500 documentos (las reglas lo exigen) y nunca descarga la flota.</li>
        <li>Sin APIs de pago: el escáner de placas y el asistente Lupita (Gemini) no funcionan en esta rama.</li>
        <li>Riesgo en la Mira: los «riesgos frecuentes» se muestran solo para consulta (el panel anterior tampoco los editaba); se cambian en los datos iniciales y se recargan.</li>
        <li>No hay servidor que guarde respaldos automáticos: use «Exportar» en cada módulo o los respaldos programados de Firestore.</li>
      </ul>
    </section>
  );
}
