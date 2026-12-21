// Pruebas de extremo a extremo del sitio público nuevo (apps/publico) contra los emuladores de
// Firebase y la exportación estática ya compilada (dist/publico).
//
// Requisitos: emuladores en marcha con datos (npm run emulators; npm run seed; npm run
// cargar:vehiculos) y `npm run build:publico`. `npm run test:e2e` compila y luego prueba.
// Localmente se usa el Google Chrome instalado (channel 'chrome'); en CI se instala Chromium con
// `npm run test:e2e:instalar` y se define CI=1.
import { defineConfig, devices } from '@playwright/test';

const PUERTO = 3200;
// Panel de administración (apps/admin → dist-admin/): proyecto `admin`, servidor propio.
const PUERTO_ADMIN = 3400;
// El recorrido guiado se abre solo en la primera visita a cada página: en las demás pruebas se marca
// como ya visto (tests/e2e/recorrido-pwa.spec.ts lo prueba con almacenamiento vacío).
const RECORRIDO_VISTO = ['portal', 'directorio', 'canales', 'tableros', 'riesgo', 'vehiculos']
  .map((p) => ({ name: `pia_tour_seen_v1_${p}`, value: '1' }));
// La compilación de las e2e lleva un ID de Google Analytics de prueba (test:e2e → PIA_GA_PRUEBA): en las
// demás pruebas el visitante ya lo rechazó, así no aparece el aviso ni se pide nada a Google.
// tests/e2e/analitica.spec.ts lo prueba con almacenamiento vacío y los hosts de Google interceptados.
const ANALITICA_RECHAZADA = { name: 'pia_analitica_v1', value: 'rechazado' };

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  // Las pruebas cambian `pages_visibility` en el emulador: un solo proceso evita interferencias.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  // En la CI también el informe HTML (playwright-report/), que el flujo sube como artefacto si falla.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    trace: 'retain-on-failure',
    locale: 'es-GT'
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: 'admin/**',
      use: {
        ...devices['Desktop Chrome'], ...(process.env.CI ? {} : { channel: 'chrome' }),
        // Sin service worker salvo en las pruebas de la aplicación instalable (no debe ocultar
        // peticiones a la red que las pruebas cuentan).
        serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin: `http://127.0.0.1:${PUERTO}`, localStorage: [...RECORRIDO_VISTO, ANALITICA_RECHAZADA] }] }
      }
    },
    {
      // npm run test:e2e:admin (compila el panel con --entorno emulador y corre solo este proyecto).
      name: 'admin',
      testDir: 'tests/e2e/admin',
      use: {
        ...devices['Desktop Chrome'], ...(process.env.CI ? {} : { channel: 'chrome' }),
        baseURL: `http://127.0.0.1:${PUERTO_ADMIN}`,
        // Los recorridos guiados del panel no se abren solos (tests/e2e/admin/recorridos.spec.ts los prueba).
        storageState: { cookies: [], origins: [{ origin: `http://127.0.0.1:${PUERTO_ADMIN}`, localStorage: [{ name: 'pia_admin_recorridos_automaticos', value: 'no' }] }] }
      }
    }
  ],
  // Con PIA_E2E_SOLO_ADMIN=1 (npm run test:e2e:admin) no se arranca el servidor del sitio público.
  webServer: [
    ...(process.env.PIA_E2E_SOLO_ADMIN === '1' ? [] : [{
      command: `node tests/e2e/servidor-estatico.mjs ${PUERTO}`,
      url: `http://127.0.0.1:${PUERTO}/es/vehiculos/`,
      reuseExistingServer: true,
      timeout: 15_000
    }]),
    {
      command: `node tests/e2e/admin/servidor-admin.mjs ${PUERTO_ADMIN}`,
      // /__salud responde aunque dist-admin/ no exista (no bloquea las pruebas del sitio público).
      url: `http://127.0.0.1:${PUERTO_ADMIN}/__salud`,
      reuseExistingServer: true,
      timeout: 15_000
    }
  ]
});
