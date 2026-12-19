'use client';
// Guía técnica del panel nuevo (módulo `guide`): cómo está armado el portal en la rama Firebase,
// qué pasa al guardar, seguridad, cuentas, desarrollo y despliegue. Texto estático; la lista de
// paquetes públicos sale de las constantes de @pia/datos para no desactualizarse.
import { BUNDLE_KEYS } from '@pia/datos';
import { COLECCIONES, MODULOS_DE_PAQUETE, NOMBRES_PAQUETE } from '@pia/datos/admin';

const SECCIONES = [
  ['arquitectura', 'Arquitectura'],
  ['guardar', 'Qué pasa al guardar'],
  ['paquetes', 'Paquetes públicos'],
  ['seguridad', 'Seguridad y permisos'],
  ['cuentas', 'Cuentas y sesión'],
  ['desarrollo', 'Desarrollo y despliegue'],
  ['limites', 'Límites conocidos']
] as const;

export function GuiaTecnica() {
  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Guía técnica</h1>
        <div className="acciones">
          <button type="button" className="boton secundario" onClick={() => window.print()}>Imprimir</button>
        </div>
      </div>
      <p className="tenue">Referencia para el equipo técnico de la CNC: cómo funciona el Portal de Integridad Activa en la rama Firebase (sitio estático + Firestore, sin servidor propio).</p>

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
        <li><strong>Escritura con control de concurrencia.</strong> Cada registro leído trae una <code>versión</code> (huella del contenido + fecha del servidor). La escritura va en una transacción que relee el documento: si otro operador lo cambió mientras usted editaba, no se sobrescribe; el panel recarga y le muestra los datos vigentes. Las métricas del portal se guardan en un solo documento, así que su versión es la de todas las métricas.</li>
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
        <li>Las cuentas nuevas las crea un administrador en «Usuarios»; en el primer ingreso se exige cambiar la contraseña inicial. La política real de contraseñas se configura en Firebase Authentication.</li>
        <li>Desactivar una cuenta corta su acceso a los datos de inmediato, aunque tenga el panel abierto.</li>
      </ul>

      <h2 id="desarrollo">Desarrollo y despliegue</h2>
      <div className="tabla-contenedor">
        <table className="tabla">
          <caption className="solo-lectores">Comandos del proyecto</caption>
          <thead><tr><th scope="col">Comando</th><th scope="col">Qué hace</th></tr></thead>
          <tbody>
            <tr><td><code>npm run emulators</code></td><td>Emuladores locales de Firebase (Firestore 8085, Authentication 9099, Hosting 5050).</td></tr>
            <tr><td><code>npm run seed -- --reset</code></td><td>Carga los datos iniciales de <code>scripts/firebase/datos-iniciales/</code> en los emuladores.</td></tr>
            <tr><td><code>npm run dev:admin</code> / <code>npm run dev:publico</code></td><td>Panel (puerto 3300) o sitio público en modo desarrollo contra los emuladores.</td></tr>
            <tr><td><code>npm run build:admin -- --entorno &lt;nombre&gt;</code></td><td>Compila el panel para un entorno (<code>emulador</code>, <code>dev</code>…); sin entorno no puede iniciar sesión.</td></tr>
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
