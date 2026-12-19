# Datos iniciales del PIA

Estos archivos son el contenido inicial que `scripts/firebase/seed.mjs` (`npm run seed`) carga en
Firestore: las colecciones `pia_*` que usa la administración y los paquetes públicos
`published_data/*` que leen las páginas.

**El sitio no los sirve.** Ni `npm run build:publico` ni `npm run build:admin` los copian a
`dist/publico` o `dist-admin`; la semilla los convierte con `@pia/datos/admin` (vía `tsx`). Después de la carga inicial, la
fuente de verdad es Firestore y los cambios se hacen desde el panel de administración. Editar estos
archivos solo afecta a una carga nueva (por ejemplo, `npm run seed -- --reset` en los emuladores).

| Archivo | Contenido | Origen anterior en el repositorio |
|---|---|---|
| `portal.json` | Portada (métricas, gráficas) | `data_portal.json` |
| `canales.json` | Canales por la Integridad | `canales-por-la-integridad/data_directorio.json` |
| `directorio.json` | Directorio Ejecutivo de Acceso | `directorio/data_acceso.json` |
| `tableros.json` | Tu Gobierno en Números | `gobierno_en_numeros/data_tableros.json` |
| `riesgo.json` | Riesgo en la Mira | `riesgo/datos.json` |
| `vehiculos-demo.json` | Transparencia Vehicular (**datos de demostración**) | `vehiculos/vehiculos.json` |
| `pages_visibility.json` | Páginas visibles u ocultas | `data/` |
| `canales_settings.json` | Configuración de Canales | `data/` |
| `modules_ui_config.json` | KPIs, fondos e imágenes por módulo | `data/` |
| `portal_texts.json`, `module_texts_*.json` | Textos editados desde la administración | `data/` |
| `multilingual_guide.json` | Guía multilingüe | `data/` |
| `chatbot_knowledge.json`, `chatbot_settings.json` | Asistente Lupita (se carga siempre con `enabled: false`; no funciona en esta rama) | raíz |

## Vehículos: datos de demostración

`vehiculos-demo.json` **no es la flota real**: son placas y registros ficticios (150 filas que se
reducen a 30 placas únicas al cargarse) para probar la búsqueda. No debe publicarse en un proyecto
real como si fuera información verificada: antes de abrir el sitio al público hay que sustituirlo
por la base revisada de vehículos.
