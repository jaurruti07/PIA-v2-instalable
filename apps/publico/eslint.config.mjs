// ESLint del sitio público: reglas de Next (Core Web Vitals + TypeScript) y reglas de seguridad
// que el proyecto exige (sin HTML crudo, sin eval, enlaces externos con noopener/noreferrer).
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: ['.next/**', 'out/**', 'public/**', 'next-env.d.ts']
  },
  {
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'react/no-danger': 'error',
      'react/jsx-no-script-url': 'error',
      'react/jsx-no-target-blank': ['error', { allowReferrer: false, enforceDynamicLinks: 'always' }],
      // Los componentes no hablan con Firebase: todo pasa por src/lib/datos.ts (@pia/datos).
      'no-restricted-imports': ['error', {
        patterns: [{
          regex: '^(firebase(/.*)?|@pia/datos/firebase|@/config/firebase)$',
          message: 'Use datos() de @/lib/datos: solo ese archivo conoce el motor de datos.'
        }]
      }],
      // next/image no sirve aquí: la exportación estática no tiene optimizador y el componente
      // agrega estilos en línea que la CSP sin 'unsafe-inline' bloquearía. Se usa <img> con
      // width/height o CSS.
      '@next/next/no-img-element': 'off',
      // Exportación estática con páginas heredadas al lado: los enlaces internos son <a> normales
      // (carga completa). `/` es la página puente de la portada (redirige a /<idioma>/), no una ruta
      // de Next, así que <Link> no corresponde.
      '@next/next/no-html-link-for-pages': 'off'
    }
  },
  {
    // Únicos archivos que conocen el motor de datos (la rama autoalojada los reemplaza).
    files: ['src/lib/datos.ts', 'src/config/firebase.ts'],
    rules: { 'no-restricted-imports': 'off' }
  }
];

export default config;
