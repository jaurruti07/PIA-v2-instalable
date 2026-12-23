// Pruebas de extremo a extremo contra el PIA tal como se instala: los sitios y el servidor compilados
// (dist/publico, dist-admin, dist-servidor) sobre un PostgreSQL desechable en 127.0.0.1:55432.
//
//   npm run test:e2e            compila todo y prueba
//   npm run test:e2e:solo       prueba con lo ya compilado (admite argumentos: -- --project panel-1)
//
// Playwright arranca los servidores (tests/e2e/servidores.ts, que antes prepara las bases) y los detiene al
// terminar. Cada proyecto es un lote con su servidor y su base (tests/e2e/lotes.ts): los lotes corren a la
// vez y, dentro de cada uno, las pruebas van de una en una porque cambian datos que comparten (menos en
// «recorridos», que solo lee).
//
// Localmente se usa el Google Chrome instalado (channel 'chrome'); en CI se instala Chromium con
// `npm run test:e2e:instalar` y se define CI=1.
import { defineConfig, devices, type Project } from '@playwright/test';
import { LOTES, origenPanel, origenPublico, type Lote } from './tests/e2e/lotes';

// El recorrido guiado se abre solo en la primera visita a cada página: en las demás pruebas se marca
// como ya visto (tests/e2e/recorrido-pwa.spec.ts lo prueba con almacenamiento vacío).
const RECORRIDO_VISTO = ['portal', 'directorio', 'canales', 'tableros', 'riesgo', 'vehiculos']
  .map((p) => ({ name: `pia_tour_seen_v1_${p}`, value: '1' }));
// Donde el sitio lleva Google Analytics (lote «analitica»), el visitante ya lo rechazó: no aparece el aviso
// ni se pide nada a Google. tests/e2e/analitica.spec.ts lo prueba con almacenamiento vacío y los hosts de
// Google interceptados.
const ANALITICA_RECHAZADA = { name: 'pia_analitica_v1', value: 'rechazado' };

const navegador = { ...devices['Desktop Chrome'], ...(process.env.CI ? {} : { channel: 'chrome' }) };

/** Sitio público. */
const publico = (l: Lote, seleccion: Pick<Project, 'testMatch' | 'testIgnore'>): Project => ({
  name: l.nombre, workers: 1, ...seleccion,
  use: {
    ...navegador,
    baseURL: origenPublico(l),
    // Sin service worker salvo en las pruebas de la aplicación instalable (no debe ocultar
    // peticiones a la red que las pruebas cuentan).
    serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: origenPublico(l), localStorage: [...RECORRIDO_VISTO, ANALITICA_RECHAZADA] }] }
  }
});

/** Panel de administración. */
const panel = (l: Lote, seleccion: Pick<Project, 'testMatch' | 'testIgnore'>): Project => ({
  name: l.nombre, workers: 1, testDir: 'tests/e2e/admin', ...seleccion,
  use: {
    ...navegador,
    baseURL: origenPanel(l),
    // Los recorridos guiados del panel no se abren solos (tests/e2e/admin/recorridos.spec.ts los prueba).
    storageState: { cookies: [], origins: [{ origin: origenPanel(l), localStorage: [{ name: 'pia_admin_recorridos_automaticos', value: 'no' }] }] }
  }
});

const CON_ANALITICA = ['analitica.spec.ts', 'recorrido-pwa.spec.ts'];
// Reparto por duración. Un archivo que no esté aquí corre en panel-1.
const PANEL_2 = ['ayuda.spec.ts', 'correo.spec.ts', 'correcciones.spec.ts', 'bitacora.spec.ts', 'accesibilidad.spec.ts', 'movil.spec.ts', 'visitas-guion.spec.ts']
  .map((f) => `**/admin/${f}`);
const RECORRIDOS = '**/admin/recorridos.spec.ts';
/** Pruebas a la vez en «recorridos»: solo leen, así que pueden compartir servidor y base. */
const RECORRIDOS_A_LA_VEZ = 4;

const proyectos = [
  publico(LOTES.publico, { testIgnore: ['admin/**', ...CON_ANALITICA] }),
  publico(LOTES.analitica, { testMatch: CON_ANALITICA }),
  panel(LOTES.panel1, { testIgnore: [...PANEL_2, RECORRIDOS] }),
  { ...panel(LOTES.recorridos, { testMatch: RECORRIDOS }), fullyParallel: true, workers: RECORRIDOS_A_LA_VEZ },
  panel(LOTES.panel2, { testMatch: PANEL_2 })
];

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: proyectos.length - 1 + RECORRIDOS_A_LA_VEZ,
  retries: process.env.CI ? 1 : 0,
  // En la CI también el informe HTML (playwright-report/), que el flujo sube como artefacto si falla.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  use: { trace: 'retain-on-failure', locale: 'es-GT' },
  projects: proyectos,
  globalTeardown: './tests/e2e/comprobar-bases.ts',
  webServer: {
    command: 'node --import tsx tests/e2e/servidores.ts',
    // El último lote arranca cuando los demás ya responden.
    url: `${origenPublico(LOTES.panel2)}/api/salud`,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 15_000 },
    stdout: 'ignore',
    timeout: 60_000
  }
});
