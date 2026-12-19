// 404 para rutas que no coinciden con ninguna página (fuera de /<idioma>/…). No pasa por el diseño
// por idioma, así que importa sus propios estilos. En español (idioma por defecto del portal).
import type { Metadata } from 'next';
import '@/styles/base.css';

export const metadata: Metadata = {
  title: 'Página no encontrada | Portal de Integridad Activa'
};

// Fuera de /<idioma>/ no hay catálogo cargado: el texto fijo en español es deliberado.
/* eslint-disable react/jsx-no-literals -- página sin idioma (ver arriba) */
export default function NoEncontradaGlobal() {
  return (
    <html lang="es-GT">
      <body>
        <main id="contenido" className="pagina-no-encontrada container">
          <h1>404</h1>
          <p>La página que busca no existe o fue movida.</p>
          <p><a href="/">pia.gob.gt</a></p>
        </main>
      </body>
    </html>
  );
}
