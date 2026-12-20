// Pasos del recorrido guiado por página: los mismos del heredado (js/pia-tour.js), con los selectores
// de este sitio. Cada paso prueba sus selectores en orden y usa el primer elemento visible; los pasos
// sin elemento visible (página oculta, datos que no cargaron, sección apagada desde el panel) se omiten.
// Los textos están en `comun.recorrido.pasos.<página>.<id>`.
//
// Diferencia con el heredado: la portada no tiene el paso «Asistente virtual PIA» (el asistente Lupita
// no se usa en esta rama: sin APIs de pago); en su lugar se muestra el panel de accesibilidad e idioma.
import type { PaginaRecorrido } from '@pia/datos';

export interface PasoRecorrido {
  id: string;
  selectores: readonly string[];
  /** Clase de Font Awesome (empaquetado en el sitio). */
  icono: string;
}

export const PASOS_RECORRIDO = {
  portal: [
    { id: 'menu', selectores: ['.site-header .nav-menu', '.site-header .navbar'], icono: 'fas fa-compass' },
    { id: 'acciones', selectores: ['#inicio .hero-actions'], icono: 'fas fa-bolt' },
    { id: 'cifras', selectores: ['.stats-ribbon'], icono: 'fas fa-chart-line' },
    { id: 'plataformas', selectores: ['#plataformas'], icono: 'fas fa-layer-group' },
    { id: 'accesibilidad', selectores: ['.panel-accesibilidad'], icono: 'fas fa-universal-access' },
    { id: 'instalar', selectores: ['[data-pia-instalar="pie"]', '.footer .footer-bottom'], icono: 'fas fa-download' }
  ],
  directorio: [
    { id: 'consulta', selectores: ['.hero .hero-actions'], icono: 'fas fa-search' },
    { id: 'cobertura', selectores: ['.cinta-indicadores'], icono: 'fas fa-chart-bar' },
    { id: 'filtros', selectores: ['.filter-bar'], icono: 'fas fa-sliders-h' },
    { id: 'vista', selectores: ['.view-toggle-group'], icono: 'fas fa-table-list' },
    { id: 'exportar', selectores: ['.export-row'], icono: 'fas fa-file-pdf' }
  ],
  canales: [
    { id: 'acceso', selectores: ['.hero .hero-actions'], icono: 'fas fa-bullhorn' },
    { id: 'resumen', selectores: ['.cinta-indicadores'], icono: 'fas fa-chart-pie' },
    { id: 'filtros', selectores: ['.filter-bar'], icono: 'fas fa-sliders-h' },
    { id: 'vista', selectores: ['.view-toggle-group'], icono: 'fas fa-grip' },
    { id: 'exportar', selectores: ['.export-row'], icono: 'fas fa-download' }
  ],
  tableros: [
    { id: 'ir', selectores: ['.hero .hero-actions'], icono: 'fas fa-chart-simple' },
    { id: 'filtros', selectores: ['#directorio .filter-bar'], icono: 'fas fa-filter' },
    { id: 'explorar', selectores: ['#directorio'], icono: 'fas fa-th-large' },
    { id: 'exportar', selectores: ['#directorio .export-row', '#directorio .directorio-acciones'], icono: 'fas fa-file-export' },
    { id: 'glosario', selectores: ['#glosario'], icono: 'fas fa-book-open' }
  ],
  riesgo: [
    { id: 'ciclo', selectores: ['.year-buttons'], icono: 'fas fa-calendar-alt' },
    { id: 'indicadores', selectores: ['.cinta-indicadores'], icono: 'fas fa-shield-halved' },
    { id: 'catalogo', selectores: ['#catalogo'], icono: 'fas fa-table' },
    { id: 'graficas', selectores: ['#cumplimiento'], icono: 'fas fa-chart-column' }
  ],
  vehiculos: [
    { id: 'placa', selectores: ['.search-box-main'], icono: 'fas fa-car-side' },
    { id: 'camara', selectores: ['.search-actions'], icono: 'fas fa-camera' },
    { id: 'semaforo', selectores: ['.compliance-section'], icono: 'fas fa-traffic-light' },
    { id: 'catalogo', selectores: ['.catalog-section'], icono: 'fas fa-list-check' }
  ]
} as const satisfies Record<PaginaRecorrido, readonly PasoRecorrido[]>;
