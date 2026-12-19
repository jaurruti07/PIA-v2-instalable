import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

// Enlaces y navegación con el idioma actual ya incluido en la ruta.
export const { Link, usePathname, useRouter, getPathname } = createNavigation(routing);
