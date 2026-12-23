// depurar: borra sesiones y enlaces de contraseña vencidos.
import { decir, ejecutarComando } from '../bd/comando';
import { borrarVencidos } from '../bd/vencidos';

await ejecutarComando({ uso: 'depurar', conexion: 'PIA_BD_ADMIN_URL' }, async (pool) => {
  const { sesiones, enlaces } = await borrarVencidos(pool);
  decir(`Vencidos borrados: ${sesiones} sesiones y ${enlaces} enlaces de contraseña.`);
});
