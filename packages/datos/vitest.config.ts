import { defineConfig } from 'vitest/config';

// Con PIA_PRUEBAS_EMULADOR=1 corren también las pruebas de integración, que comparten un solo emulador
// (y su semilla) entre sí: los archivos van en serie para que ninguno vea, publique ni respalde los datos
// a medio camino de otro. Sin el emulador, las pruebas unitarias siguen en paralelo.
const conEmulador = process.env.PIA_PRUEBAS_EMULADOR === '1';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    fileParallelism: !conEmulador,
    sequence: { concurrent: false }
  }
});
