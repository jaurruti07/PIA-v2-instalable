// ESLint único del repositorio (npm run lint): apps, servidor, @pia/datos, scripts y pruebas.
// Las reglas y su porqué están en docs/convenciones.md. Desactivar una regla en una línea exige un
// comentario con el motivo (`-- motivo`); el lint lo exige con reportUnusedDisableDirectives.
import nextVitals from 'eslint-config-next/core-web-vitals';
import globals from 'globals';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const APPS = ['apps/{publico,admin}/src/**/*.{ts,tsx}', 'apps/{publico,admin}/*.ts'];
const TS = ['apps/**/*.{ts,tsx}', 'packages/**/*.ts', 'tests/**/*.ts', '*.ts'];
const MJS = ['scripts/**/*.{mjs,js}', 'apps/*/scripts/**/*.mjs', 'tests/**/*.mjs', 'apps/publico/public/redireccion-idioma.js', '*.mjs'];

// Plugins que trae eslint-config-next (misma versión que usa Next).
const conPlugin = (nombre) => nextVitals.find((c) => c.plugins?.[nombre]).plugins[nombre];
const reactHooks = conPlugin('react-hooks');
const jsxA11y = conPlugin('jsx-a11y');

/** Acceso a datos: solo src/lib/datos.ts de cada app crea los clientes de la API. */
const SOLO_CAPA_DE_DATOS = {
  regex: '^(@pia/datos/autoalojado|@/config/entorno)$',
  message: 'Las pantallas no hablan con la API: use datos()/sesion() de @/lib/datos (solo ese archivo conoce el servidor).'
};
/** Lo que corre en el servidor (base de datos, permisos, escrituras) no entra al navegador. */
const SIN_SERVIDOR = {
  regex: '^(@pia/datos/admin/(motor|servidor|almacen)|@pia/servidor(/.*)?|pg|express)$',
  message: 'Ese código corre en el servidor (apps/servidor): el navegador usa la API por @/lib/datos.'
};
/** Esta versión no usa Firebase: sus paquetes no deben volver con un cambio traído de la otra rama. */
const SIN_FIREBASE = {
  regex: '^(firebase|firebase-admin|firebase-functions|@firebase)(/.*)?$',
  message: 'La versión autoalojada no usa Firebase: los datos pasan por el servidor del PIA.'
};
const SIN_XLSX = {
  group: ['xlsx', 'xlsx/*'],
  message: 'El paquete xlsx (SheetJS de npm) tiene vulnerabilidades sin parche: use read-excel-file / write-excel-file.'
};

export default defineConfig(
  {
    ignores: [
      '**/node_modules/**', '**/.next/**', '**/out/**', 'dist/**', 'dist-admin/**', 'dist-servidor/**', 'apps/*/public/vendor/**',
      'test-results/**', 'playwright-report/**', 'resultados-fluid/**', '**/next-env.d.ts', '**/*.generado.ts'
    ]
  },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },

  // --- Apps (Next 16, React 19) -----------------------------------------------------------------
  ...nextVitals.map((c) => ({ ...c, files: APPS })),
  {
    files: APPS,
    settings: { next: { rootDir: ['apps/publico/', 'apps/admin/'] }, react: { version: '19' } },
    rules: {
      ...reactHooks.configs['recommended-latest'].rules,
      ...jsxA11y.flatConfigs.strict.rules,
      // Seguridad (OWASP A03): sin HTML crudo, sin eval, enlaces externos sin opener ni referrer.
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'react/no-danger': 'error',
      'react/jsx-no-script-url': 'error',
      'react/jsx-no-target-blank': ['error', { allowReferrer: false, enforceDynamicLinks: 'always' }],
      // Sin style={...}: la CSP sin 'unsafe-inline' lo bloquearía en el HTML exportado. Todo va en CSS
      // (o por el DOM en un efecto, como el zoom del escáner).
      'react/forbid-dom-props': ['error', { forbid: ['style'] }],
      'react/forbid-component-props': ['error', { forbid: ['style'] }],
      'no-restricted-imports': ['error', { patterns: [SOLO_CAPA_DE_DATOS, SIN_SERVIDOR, SIN_FIREBASE, SIN_XLSX] }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // next/image no sirve con exportación estática (sin optimizador) y agrega estilos en línea.
      '@next/next/no-img-element': 'off',
      // Los enlaces internos son <a> normales a propósito (páginas puente sin idioma, carga completa).
      '@next/next/no-html-link-for-pages': 'off'
    }
  },
  {
    // Únicos archivos de las apps que crean los clientes de la API.
    files: ['apps/{publico,admin}/src/lib/datos.ts', 'apps/{publico,admin}/src/config/entorno.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [SIN_SERVIDOR, SIN_FIREBASE, SIN_XLSX] }] }
  },
  {
    // Sitio público: todo texto visible sale de los catálogos (next-intl). El panel es solo en español.
    files: ['apps/publico/src/**/*.tsx'],
    rules: {
      'react/jsx-no-literals': ['error', {
        noStrings: false, ignoreProps: true, noAttributeStrings: false,
        // Signos, marcas y símbolos que no se traducen.
        allowedStrings: ['·', '|', '/', '—', '–', '-', ':', '%', '×', '&times;', '(', ')', '…', '+', '*', '"', '«', '»', '#', '.', ',',
          '404', 'A+', 'A-', '100%', '/ 7', 'pia.gob.gt', '🟢', '🟡', '🔴']
      }]
    }
  },

  // --- TypeScript con tipos (apps, paquete, pruebas) ---------------------------------------------
  ...tseslint.configs.recommendedTypeChecked.map((c) => ({ ...c, files: TS })),
  ...tseslint.configs.stylisticTypeChecked.map((c) => ({ ...c, files: TS })),
  {
    files: TS,
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      'no-eval': 'error',
      '@typescript-eslint/no-implied-eval': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // Los tipos de objeto del dominio se escriben como interface o type según convenga (props de
      // React con type, contratos con interface): no se fuerza uno.
      '@typescript-eslint/consistent-type-definitions': 'off',
      // Se prohíbe `x!` (no-non-null-assertion); esta regla estilística convertiría `x as T` en `x!`.
      '@typescript-eslint/non-nullable-type-assertion-style': 'off',
      // `a || b` con textos y números es deliberado: '' y 0 también toman el valor por defecto.
      '@typescript-eslint/prefer-nullish-coalescing': ['error', { ignorePrimitives: { string: true, number: true, boolean: true, bigint: true } }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-restricted-imports': ['error', { patterns: [SIN_XLSX] }]
    }
  },
  {
    // @pia/datos no depende de React, de Next ni de un motor de base de datos.
    files: ['packages/datos/src/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          SIN_XLSX, SIN_FIREBASE,
          { group: ['pg', 'express'], message: '@pia/datos no abre conexiones: la base la pone apps/servidor por la interfaz de admin/almacen.ts.' },
          { group: ['react', 'react-dom', 'next', 'next/*', 'next-intl', 'next-intl/*'], message: '@pia/datos no depende de React ni de Next.' }
        ]
      }]
    }
  },
  {
    files: ['packages/datos/test/**/*.ts', 'tests/**/*.ts'],
    rules: {
      // Las pruebas leen JSON y documentos sin tipo y afirman con `!` lo que la prueba garantiza.
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description' }]
    }
  },

  {
    // node:test espera por su cuenta a cada `describe` e `it`.
    files: ['apps/servidor/test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-floating-promises': ['error', {
        allowForKnownSafeCalls: [{ from: 'package', package: 'node:test', name: ['describe', 'it', 'test'] }]
      }]
    }
  },

  // --- Scripts de Node (.mjs) y pruebas en JavaScript --------------------------------------------
  {
    files: MJS,
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.node } },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-imports': ['error', { patterns: [SIN_XLSX] }]
    }
  },
  {
    // Página puente del sitio público (script clásico en el navegador).
    files: ['apps/publico/public/redireccion-idioma.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser } }
  }
);
