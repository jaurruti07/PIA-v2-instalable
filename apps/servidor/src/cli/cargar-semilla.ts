// cargar-semilla [--reemplazar]: contenido inicial de todas las páginas.
import { decir, ejecutarComando } from '../bd/comando';
import { cargarSemilla } from '../bd/semilla';

await ejecutarComando({ uso: 'cargar-semilla [--reemplazar]', banderas: ['reemplazar'] }, async (pool, { banderas }) => {
  const total = await cargarSemilla(pool, { reemplazar: banderas.has('reemplazar') });
  for (const [coleccion, n] of total) decir(`  ${coleccion.padEnd(40)} ${n}`);
  decir('Contenido inicial cargado.');
  decir('AVISO: los vehículos son de DEMOSTRACIÓN (placas ficticias). Antes de abrir el sitio al público: cargar-vehiculos <json> --reemplazar.');
});
