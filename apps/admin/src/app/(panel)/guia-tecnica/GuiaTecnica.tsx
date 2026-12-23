'use client';
// Guía técnica del panel (módulo `guide`): cómo está armado el portal autoalojado, qué pasa al guardar,
// seguridad, cuentas, visitas, instalación y límites. Texto estático; la lista de paquetes públicos sale de
// las constantes de @pia/datos para no desactualizarse.
import { BUNDLE_KEYS } from '@pia/datos';
import { COLECCIONES, HORAS_SESION, LARGO_MINIMO_CONTRASENA, MINUTOS_INACTIVIDAD, MODULOS_DE_PAQUETE, NOMBRES_PAQUETE } from '@pia/datos/admin';
import { DIAS_MAXIMOS_CONSULTA, DIAS_PROTEGIDOS } from '@pia/datos/visitas';
import { EncabezadoPagina } from '@/components/Pagina';

const SECCIONES = [
  ['arquitectura', 'Arquitectura'],
  ['guardar', 'Qué pasa al guardar'],
  ['paquetes', 'Paquetes públicos'],
  ['seguridad', 'Seguridad y permisos'],
  ['cuentas', 'Cuentas y sesión'],
  ['visitas', 'Visitas del sitio público'],
  ['instalacion', 'Instalación y comandos'],
  ['limites', 'Límites conocidos']
] as const;

export function GuiaTecnica() {
  return (
    <section className="seccion">
      <EncabezadoPagina titulo="Guía técnica" sitioPublico={false}
        descripcion="Referencia para el equipo técnico de la CNC: cómo funciona el Portal de Integridad Activa en el servidor de la institución (un servidor Node.js y una base PostgreSQL)."
        principal={<button type="button" className="boton secundario" onClick={() => window.print()}>Imprimir</button>} />

      <nav aria-label="Contenido de la guía">
        <ol>
          {SECCIONES.map(([id, titulo]) => <li key={id}><a href={`#${id}`}>{titulo}</a></li>)}
        </ol>
      </nav>

      <h2 id="arquitectura">Arquitectura</h2>
      <ul>
        <li><strong>Dos aplicaciones Next.js exportadas como archivos estáticos.</strong> <code>apps/publico</code> es el sitio ciudadano (salida <code>dist/publico/</code>) y <code>apps/admin</code> es este panel (salida <code>dist-admin/</code>). El panel nunca va dentro del sitio público.</li>
        <li><strong>Un servidor Node.js</strong> (<code>apps/servidor</code>, Express), un solo proceso con <strong>dos puertos</strong>. El público entrega el sitio y <code>/api/publico/…</code>; el del panel entrega este panel y <code>/api/admin/…</code>. El puerto público no tiene ninguna ruta de administración, y el del panel se publica solo en la red interna.</li>
        <li><strong>Base de datos: PostgreSQL</strong>, única fuente de datos. Hay una tabla por entidad (<code>pia_*</code>: tableros, ciclos e instituciones de riesgo, vehículos, etc.), con columnas con tipo y restricciones, y la tabla <code>pia_paquetes_publicados</code> con una fila por paquete público.</li>
        <li><strong>Un paquete compartido, <code>packages/datos</code></strong>, con los tipos, las reglas de placas, la validación y la bitácora. Las reglas de negocio corren en el servidor; los formularios reutilizan parte de ellas para avisar mientras se escribe.</li>
        <li>Los dos sitios llaman solo a su propio servidor: no dependen de ninguna nube. La única excepción es Google Analytics en el sitio público, si se compiló con su identificador, y solo para quien lo acepta.</li>
      </ul>

      <h2 id="guardar">Qué pasa al guardar</h2>
      <ol>
        <li><strong>Validación</strong> en el servidor; los errores se muestran junto a cada campo. Las restricciones de la base son una segunda barrera.</li>
        <li><strong>Escritura con control de concurrencia.</strong> Cada registro leído trae una <code>versión</code> (huella del contenido + fecha del servidor). La escritura va en una transacción que relee el registro: si otra persona lo cambió mientras usted editaba, no se sobrescribe; el panel recarga y le muestra los datos vigentes. Las métricas de portada se guardan juntas, así que su versión es la de todas las métricas.</li>
        <li><strong>Bitácora</strong> (<code>{COLECCIONES.auditLogs}</code>): una entrada con la acción, el módulo, el registro, la cuenta de la sesión y el antes y el después de cada campo. La escribe el servidor en la misma transacción: no queda un cambio sin su entrada.</li>
        <li><strong>Regeneración del paquete público</strong> del módulo, que es lo que lee el sitio ciudadano. Si falla, el cambio ya está guardado y el panel muestra «Hay cambios guardados que todavía no se ven en el sitio público» con un botón para reintentar.</li>
      </ol>
      <p>En Riesgo en la Mira, cada cambio de una institución también recalcula la cinta de cifras del ciclo (instituciones, % que cumplen, % en proceso, % con buenas prácticas, año).</p>

      <h2 id="paquetes">Paquetes públicos</h2>
      <p>El sitio ciudadano no consulta las tablas de cada módulo: lee un paquete por página, ya armado (<code>/api/publico/paquetes/&lt;clave&gt;</code>). Los paquetes nunca llevan quién editó. La consulta de vehículos es la excepción: pide un solo vehículo por placa exacta (<code>/api/publico/vehiculos/&lt;placa&gt;</code>); no existe ninguna ruta que entregue la flota.</p>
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
      <p>Un administrador puede regenerar todos los paquetes desde los datos del panel con «Republicar datos públicos» (útil después de una carga masiva).</p>

      <h2 id="seguridad">Seguridad y permisos</h2>
      <ul>
        <li><strong>El servidor es la barrera real.</strong> El menú y los botones del panel solo ocultan lo que usted no puede hacer; el servidor vuelve a leer el rol, los módulos y el estado de la cuenta en cada petición.</li>
        <li><strong>Roles</strong> (<code>{COLECCIONES.usersRoles}</code>): <code>admin</code> (todo, incluidos usuarios) u operador con una lista de módulos (<code>tableros</code>, <code>riesgo</code>, <code>portal</code>, <code>vehiculos</code>, <code>audit</code>, <code>guide</code>…). Una cuenta desactivada no puede leer ni escribir nada.</li>
        <li><strong>Dos usuarios de base de datos.</strong> El del puerto público solo puede leer los paquetes publicados y los campos públicos de un vehículo, y agregar visitas. El del panel no puede modificar ni borrar entradas de la bitácora: solo leerlas y agregarlas.</li>
        <li><strong>Peticiones del panel:</strong> el servidor solo acepta las que salen de la dirección del panel, con la cookie de la sesión y en el formato esperado (protección contra peticiones forjadas desde otro sitio).</li>
        <li><strong>Política de contenido (CSP)</strong> por página: solo código propio y conexiones al propio servidor; sin estilos ni manejadores en línea, sin recursos de terceros (por eso este panel no dibuja los íconos Font Awesome de la portada: los muestra por nombre).</li>
        <li>Las direcciones que vienen de los datos solo se muestran como enlace si son <code>http</code> o <code>https</code>; al guardar se rechazan <code>javascript:</code> y similares. Los CSV exportados se protegen contra fórmulas.</li>
      </ul>

      <h2 id="cuentas">Cuentas y sesión</h2>
      <ul>
        <li>Ingreso con <strong>correo y contraseña</strong>. La base guarda solo una huella de la contraseña (<code>scrypt</code>), que no permite recuperarla. Mínimo {LARGO_MINIMO_CONTRASENA} caracteres, con letras y números, y sin el usuario del correo.</li>
        <li>La sesión vive en el servidor; el navegador guarda una cookie que ningún programa de la página puede leer. Vale para todas las pestañas de ese navegador: cerrarla en una la cierra en todas.</li>
        <li>Cierre automático tras <strong>{MINUTOS_INACTIVIDAD} minutos sin actividad</strong>, con aviso 2 minutos antes, y a las <strong>{HORAS_SESION} horas</strong> del ingreso aunque se use.</li>
        <li>Cinco contraseñas incorrectas seguidas bloquean la cuenta 15 minutos. El mensaje es el mismo que con una contraseña incorrecta, para no revelar qué cuentas existen.</li>
        <li><strong>No hay registro abierto.</strong> Las cuentas se crean en «Usuarios» → «Nuevo usuario»; el panel muestra una vez un enlace de un solo uso (vence en 72 horas) para que la persona elija su contraseña. El de restablecimiento vence en 1 hora. Un enlace nuevo anula los anteriores.</li>
        <li><strong>Correo:</strong> si el servidor tiene configurado el correo de la institución (<code>PIA_SMTP_URL</code>), también envía esos enlaces. Sin él, los entrega quien administra y «¿Olvidó su contraseña?» lo explica.</li>
        <li><strong>Primer administrador</strong>, o si nadie puede entrar: el comando <code>crear-usuario</code>, en el servidor. Imprime el enlace de un solo uso.</li>
        <li>Crear, cambiar o quitar cuentas, y restablecer contraseñas, exige haber escrito la contraseña propia hace menos de 5 minutos.</li>
        <li>Desactivar una cuenta corta su acceso de inmediato, aunque tenga el panel abierto.</li>
      </ul>

      <h2 id="visitas">Visitas del sitio público</h2>
      <ul>
        <li>El sitio público envía cada evento (página vista, búsqueda de placa y si se encontró, clic en «Reportar», canal de denuncia abierto, descarga, cambio de idioma…) a <code>/api/publico/visitas</code>. El servidor lo valida, le pone la fecha y lo guarda en la tabla <code>pia_visitas</code>, por día de Guatemala.</li>
        <li><strong>No se registran</strong> nombres, correos, ubicación, cookies ni huella del navegador: solo dos identificadores al azar del navegador (visitante y sesión) y datos generales del equipo. El aviso «Privacidad y registro de visitas» del pie del sitio lo explica.</li>
        <li><strong>Dirección IP:</strong> por omisión no se guarda. Se guarda junto con cada visita solo si el servidor se configura con <code>PIA_VISITAS_GUARDAR_IP=si</code>; esa decisión es de la CNC.</li>
        <li><strong>Quién las lee:</strong> la administración y las cuentas con el módulo «Visitas» asignado a propósito («todos los módulos» no lo incluye). Depurar es solo de la administración y nunca alcanza los últimos {DIAS_PROTEGIDOS} días.</li>
        <li>Pantalla «Visitas»: rango de hasta {DIAS_MAXIMOS_CONSULTA} días, pestañas Resumen, Placas, Procedencia y equipos, Sesiones y, para administración, Conservación. Detalle en <code>docs/auditoria-de-visitas.md</code>.</li>
      </ul>

      <h2 id="instalacion">Instalación y comandos</h2>
      <p>En el servidor se ejecutan con <code>node dist-servidor/&lt;comando&gt;.mjs</code>; en desarrollo, con <code>npm run &lt;comando&gt; -- …</code>.</p>
      <div className="tabla-contenedor">
        <table className="tabla">
          <caption className="solo-lectores">Comandos del servidor</caption>
          <thead><tr><th scope="col">Comando</th><th scope="col">Qué hace</th></tr></thead>
          <tbody>
            <tr><td><code>migrar</code></td><td>Crea o actualiza las tablas de la base (aplica las migraciones pendientes).</td></tr>
            <tr><td><code>cargar-semilla</code></td><td>Carga el contenido inicial de todas las páginas. Los vehículos que trae son de demostración.</td></tr>
            <tr><td><code>cargar-vehiculos &lt;archivo.json&gt;</code></td><td>Carga la flota completa en una sola transacción.</td></tr>
            <tr><td><code>importar-respaldo &lt;archivo.json&gt;</code></td><td>Trae un respaldo descargado con «Exportar todo (.json)» y, si se le da, el de la flota.</td></tr>
            <tr><td><code>crear-usuario</code></td><td>Crea al primer administrador, o un enlace nuevo con <code>--restablecer</code>.</td></tr>
            <tr><td><code>depurar</code></td><td>Borra sesiones y enlaces de contraseña vencidos.</td></tr>
          </tbody>
        </table>
      </div>
      <p>La configuración va en variables de entorno del servidor (direcciones de la base, puertos, dirección del panel, correo, límites); el servidor las revisa al arrancar y no arranca si falta alguna. El certificado (HTTPS) lo pone el proxy de la institución, delante del servidor. Los pasos están en <code>docs/despliegue-autoalojado.md</code> y el diseño completo en <code>docs/arquitectura-autoalojada.md</code>.</p>

      <h2 id="limites">Límites conocidos</h2>
      <ul>
        <li>El sitio público limita las peticiones por dirección IP y minuto (consultas de placa, visitas y el resto); los límites se ajustan en la configuración del servidor.</li>
        <li>Sin APIs de pago: el escáner de placas y el asistente Lupita (Gemini) no funcionan en esta versión.</li>
        <li>Riesgo en la Mira: los «riesgos frecuentes» se muestran solo para consulta: el panel no los edita, vienen con el contenido inicial.</li>
        <li>El portal no programa respaldos: los de la base los hace el equipo de TI con las herramientas de PostgreSQL. «Exportar» en cada módulo sirve de copia, no los reemplaza.</li>
      </ul>
    </section>
  );
}
