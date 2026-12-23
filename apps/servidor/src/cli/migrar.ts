// migrar: aplica las migraciones pendientes de la base.
import { decir, ejecutarComando } from '../bd/comando';
import { aplicarMigraciones } from '../bd/migrar';

await ejecutarComando({ uso: 'migrar' }, async (pool) => {
  const aplicadas = await aplicarMigraciones(pool);
  decir(aplicadas.length ? `Migraciones aplicadas: ${aplicadas.join(', ')}.` : 'La base ya está al día.');
});
