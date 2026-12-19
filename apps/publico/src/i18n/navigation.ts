import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

// Navegación con el idioma actual ya incluido en la ruta. Los enlaces son <a> normales a propósito
// (sitio estático exportado; eslint `no-html-link-for-pages` apagado).
export const { usePathname, useRouter } = createNavigation(routing);
