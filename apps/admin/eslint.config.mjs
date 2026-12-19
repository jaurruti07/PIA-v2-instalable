// ESLint del panel: reglas de Next (Core Web Vitals + TypeScript) y las de seguridad del proyecto
// (sin HTML crudo, sin eval, sin estilos en línea, enlaces externos con noopener/noreferrer).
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
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'react/no-danger': 'error',
      'react/jsx-no-script-url': 'error',
      'react/jsx-no-target-blank': ['error', { allowReferrer: false, enforceDynamicLinks: 'always' }],
      // Sin style={...}: la CSP style-src 'self' los bloquearía. Todo va en CSS.
      'react/forbid-dom-props': ['error', { forbid: ['style'] }],
      'react/forbid-component-props': ['error', { forbid: ['style'] }],
      // Las pantallas no hablan con Firebase: todo pasa por src/lib/datos.ts.
      'no-restricted-imports': ['error', {
        patterns: [{
          regex: '^(firebase(/.*)?|@pia/datos/firebase|@pia/datos/admin/firebase|@/config/firebase)$',
          message: 'Use sesion()/datos() de @/lib/datos: solo ese archivo conoce el motor de datos.'
        }]
      }],
      '@next/next/no-img-element': 'off'
    }
  },
  {
    files: ['scripts/**'],
    rules: { 'no-console': 'off' }
  },
  {
    files: ['src/lib/datos.ts', 'src/config/firebase.ts'],
    rules: { 'no-restricted-imports': 'off' }
  }
];

export default config;
