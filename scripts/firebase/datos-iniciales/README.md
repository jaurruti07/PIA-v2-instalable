# Datos iniciales del PIA

Estos archivos son el contenido inicial que el comando `cargar-semilla` pone en PostgreSQL: las tablas
`pia_*` que usa la administración y los paquetes públicos (`pia_paquetes_publicados`) que leen las páginas.
La carpeta conserva el nombre que tiene en la versión Firebase para poder pasar cambios entre las dos.

**El sitio no los sirve.** Ni `npm run build:publico` ni `npm run build:admin` los copian a
`dist/publico` o `dist-admin`; `npm run build:servidor` los copia a `dist-servidor/semilla/`. Después de la carga
inicial, la fuente de verdad es la base y los cambios se hacen desde el panel. Editar estos archivos solo
afecta a una carga nueva (`cargar-semilla --reemplazar`, que borra TODO el contenido).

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
| `chatbot_knowledge.json`, `chatbot_settings.json` | Asistente Lupita (no se carga: el asistente no existe en esta versión) | raíz |

## Vehículos: datos de demostración

`vehiculos-demo.json` **no es la flota real**: son placas y registros ficticios (150 filas que se
reducen a 30 placas únicas al cargarse) para probar la búsqueda. No debe publicarse como si fuera
información verificada: antes de abrir el sitio al público hay que sustituirlo por la base revisada, con
`cargar-vehiculos <archivo> --reemplazar`.
