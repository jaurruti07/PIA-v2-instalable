// technical-guide.js - Guía técnica del PIA (rama Firebase: sitio estático + Firestore + Authentication).

const SECTIONS = [
    {
        id: 'arquitectura',
        icon: 'fa-sitemap',
        title: 'Arquitectura',
        body: `
            <p>El portal es un <strong>sitio estático</strong> publicado en Firebase Hosting. No hay servidor propio: los datos están en
            <strong>Cloud Firestore</strong> (base <code>(default)</code>) y el acceso al panel usa <strong>Firebase Authentication</strong>
            con correo y contraseña.</p>
            <ul>
                <li><strong>Páginas públicas:</strong> leen un documento por módulo en <code>published_data/{módulo}</code> (paquete público) y,
                en Transparencia Vehicular, un único documento <code>pia_vehiculos/{placa}</code> por búsqueda. Nunca se descarga la flota completa.</li>
                <li><strong>Panel de administración:</strong> conserva sus pantallas originales; las llamadas <code>/api/...</code> las atiende un
                adaptador dentro del navegador (<code>admin/js/api-local/</code>) que lee y escribe Firestore con la sesión del operador.</li>
                <li><strong>Datos relacionales:</strong> 28 colecciones <code>pia_*</code> (instituciones, enlaces, criterios, vehículos, textos, KPIs,
                roles, bitácora...). El SDK de Firebase solo se carga desde <code>js/firebase/app.js</code>; la conversión entre el JSON de las
                páginas y los documentos está en <code>js/firebase/model.js</code>.</li>
            </ul>`
    },
    {
        id: 'flujo',
        icon: 'fa-random',
        title: 'Qué pasa al guardar un cambio',
        body: `
            <ol>
                <li>El panel valida el registro y lo envía con el <code>ETag</code> que leyó. Si otro operador cambió el módulo entretanto,
                la operación se rechaza (conflicto) y hay que recargar; nunca se sobrescribe en silencio.</li>
                <li>Los documentos afectados se escriben en lotes de hasta 400 operaciones; los padres (institución) van antes que los hijos
                (enlaces, criterios) porque las reglas verifican que el padre exista.</li>
                <li>Se regenera el paquete público del módulo en <code>published_data</code>. Si falla (p. ej. sin conexión), los datos
                quedan guardados y el panel muestra un aviso con el botón <em>Reintentar publicación</em>.</li>
                <li>Se agrega una entrada a la bitácora (<code>pia_audit_logs</code>) con el correo de quien hizo el cambio.</li>
            </ol>
            <p>Un administrador puede regenerar todos los paquetes desde el Dashboard con <em>Republicar datos públicos</em>.</p>`
    },
    {
        id: 'seguridad',
        icon: 'fa-user-shield',
        title: 'Seguridad y permisos',
        body: `
            <ul>
                <li>Las <strong>reglas de Firestore</strong> (<code>firestore.rules</code>) son la barrera real: niegan todo por defecto y
                validan forma y tamaño de cada documento. Lo que oculte el panel es solo comodidad.</li>
                <li>El rol de cada cuenta está en <code>pia_users_roles/{uid}</code>: <code>admin</code> o <code>data_operator</code>,
                estado <code>active</code>/<code>inactive</code> y lista de módulos (vacía = todos). Una cuenta sin documento de rol o
                desactivada no puede entrar ni escribir.</li>
                <li>El público puede leer los paquetes publicados y consultar un vehículo por placa exacta; listar <code>pia_vehiculos</code>
                requiere permiso sobre el módulo de vehículos.</li>
                <li>Los listados del panel se piden en páginas de máximo 500 documentos (las reglas lo exigen).</li>
                <li>La bitácora solo admite creación: nadie puede editarla ni borrarla.</li>
                <li>Chasis y motor nunca forman parte de los datos públicos.</li>
            </ul>`
    },
    {
        id: 'cuentas',
        icon: 'fa-users-cog',
        title: 'Cuentas de acceso',
        body: `
            <ul>
                <li>Los administradores crean cuentas en <em>Usuarios y Permisos</em> (correo, nombre, contraseña inicial de 6+ caracteres, rol y módulos).</li>
                <li><em>Desactivar</em> impide entrar sin perder la configuración; <em>Quitar del panel</em> borra el rol.
                La cuenta de Authentication solo se puede borrar desde la consola de Firebase.</li>
                <li>Cada persona puede cambiar su contraseña desde la barra superior o pedir un correo de restablecimiento en la pantalla de acceso.</li>
                <li>La sesión dura mientras la pestaña esté abierta y se cierra tras 30 minutos de inactividad.</li>
            </ul>`
    },
    {
        id: 'despliegue',
        icon: 'fa-cloud-upload-alt',
        title: 'Desarrollo y despliegue',
        body: `
            <pre>npm run build                       # genera dist/ con la lista permitida de archivos
npm run emulators                   # Hosting, Firestore y Authentication locales (proyecto demo-pia)
npm run seed -- --reset             # carga scripts/firebase/datos-iniciales/ en el emulador
npm run test:rules                  # pruebas de las reglas de seguridad
npm run deploy -- --project &lt;proyecto&gt;   # compila y publica reglas, índices y sitio</pre>
            <p>Desarrollo y producción son <strong>proyectos de Firebase separados</strong>. El proyecto de producción debe pertenecer a una
            cuenta institucional; no se usan cuentas personales como propietarias.</p>`
    },
    {
        id: 'limites',
        icon: 'fa-info-circle',
        title: 'Límites de esta versión',
        body: `
            <ul>
                <li>Funciona en el plan gratuito de Firebase: sin Cloud Functions, sin Storage y sin APIs de pago.</li>
                <li>El lector de placas de Transparencia Vehicular solo usa reconocimiento local en el navegador (Tesseract.js); no incluye la lectura con Gemini, el asistente Lupita ni el contador de visitas.</li>
                <li>Las imágenes de fondo se eligen por ruta (<code>/img/...</code>) o URL <code>https://</code>; no hay subida de archivos.</li>
                <li>No hay editor de JSON crudo ni herramientas de migración/almacenamiento: los datos se editan registro por registro.
                El Dashboard permite exportar un respaldo <code>.json</code>.</li>
                <li>Cuota gratuita de Firestore: 50,000 lecturas y 20,000 escrituras diarias. Cada búsqueda de placa es una lectura.</li>
            </ul>`
    }
];

export function initTechnicalGuide({ containerId = 'contentArea' } = {}) {
    const contentArea = document.getElementById(containerId);
    if (!contentArea) return;

    contentArea.innerHTML = `
        <div class="page-header" style="margin-bottom: 1.5rem; background: #fff; padding: 1.6rem 1.9rem; border-radius: 20px; border: 1px solid var(--border); box-shadow: 0 4px 20px rgba(5,17,31,0.04); display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem;">
            <div>
                <div style="display: inline-flex; align-items: center; gap: 8px; padding: 0.35rem 0.85rem; background: rgba(0,194,224,0.12); color: #2B82C9; border-radius: 50px; font-size: 0.78rem; font-weight: 700; text-transform: uppercase; margin-bottom: 0.7rem;">
                    <i class="fas fa-code"></i> Versión Firebase
                </div>
                <h1 style="font-family: var(--font-head); font-size: 1.7rem; font-weight: 800; color: var(--navy, #05111F); margin: 0 0 0.4rem;">Guía Técnica del Sistema PIA</h1>
                <p style="color: #5E7A8E; font-size: 0.95rem; margin: 0; max-width: 820px; line-height: 1.5;">
                    Cómo está construido el portal, qué ocurre al guardar cambios, cómo se protegen los datos y cómo se despliega.
                </p>
            </div>
            <button id="btnPrintGuide" type="button" style="padding: 0.6rem 1.05rem; background: var(--surface, #F0F5FB); color: var(--navy, #05111F); border: 1px solid var(--border); border-radius: 12px; font-weight: 700; font-size: 0.85rem; cursor: pointer;">
                <i class="fas fa-print"></i> Imprimir / PDF
            </button>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 1.25rem;">
            ${SECTIONS.map(s => `
                <section class="guide-section-card" id="guide-${s.id}" style="background:#fff; border-radius:16px; border:1px solid var(--border); padding:1.4rem 1.6rem; box-shadow:0 4px 16px rgba(0,0,0,0.03); font-size:0.9rem; color:#334155; line-height:1.55;">
                    <h2 style="font-size:1.1rem; font-weight:800; color:var(--navy, #05111F); margin:0 0 0.75rem; display:flex; align-items:center; gap:0.5rem;">
                        <i class="fas ${s.icon}" style="color:#00C2E0;"></i> ${s.title}
                    </h2>
                    ${s.body}
                </section>`).join('')}
        </div>
    `;

    if (!document.getElementById('tech-guide-styles')) {
        const style = document.createElement('style');
        style.id = 'tech-guide-styles';
        style.textContent = `
            .guide-section-card ul, .guide-section-card ol { padding-left: 1.2rem; margin: 0.4rem 0; }
            .guide-section-card li { margin-bottom: 0.4rem; }
            .guide-section-card pre { background: #05111F; color: #E8EDF5; padding: 0.9rem 1rem; border-radius: 10px; font-size: 0.8rem; overflow-x: auto; white-space: pre; }
            .guide-section-card code { background: #F0F5FB; padding: 1px 5px; border-radius: 4px; font-size: 0.85em; }
            .guide-section-card pre code { background: none; }
            @media print {
                .sidebar, .top-header, #btnPrintGuide { display: none !important; }
                .guide-section-card { break-inside: avoid; box-shadow: none !important; }
            }
        `;
        document.head.appendChild(style);
    }

    contentArea.querySelector('#btnPrintGuide')?.addEventListener('click', () => window.print());
}
