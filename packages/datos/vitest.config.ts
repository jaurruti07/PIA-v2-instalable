import { defineConfig } from 'vitest/config';

// Con PIA_PRUEBAS_BD=1 corren también las pruebas de integración: cada archivo vuelve a crear el esquema de
// la misma base desechable, así que van en serie. Sin la base, las pruebas unitarias siguen en paralelo.
const conBase = process.env.PIA_PRUEBAS_BD === '1';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    fileParallelism: !conBase,
    sequence: { concurrent: false }
  }
});
