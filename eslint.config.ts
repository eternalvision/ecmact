import js from '@eslint/js';
import jsdoc from 'eslint-plugin-jsdoc';
import prettier from 'eslint-plugin-prettier/recommended';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores([
    '**/dist',
    '**/coverage',
    '**/.test-dist',
    '**/.test-fixture',
    '**/.dev-dist',
    'packages/*/template',
    '.claude/worktrees',
    '.shuriken',
  ]),
  js.configs.recommended,
  tseslint.configs.strict,
  tseslint.configs.stylistic,
  prettier,
  {
    files: ['src/**/*.ts', 'packages/*/src/**/*.ts', 'scripts/**/*.ts'],
    extends: [jsdoc.configs['flat/recommended-typescript-error']],
    rules: {
      'jsdoc/tag-lines': ['error', 'never', { startLines: 1, tags: { example: { lines: 'any' } } }],
      'jsdoc/require-param': ['error', { checkDestructured: false }],
      'jsdoc/check-param-names': ['error', { checkDestructured: false }],
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: false,
          require: {
            FunctionDeclaration: true,
            ArrowFunctionExpression: true,
            FunctionExpression: true,
            MethodDefinition: true,
            ClassDeclaration: true,
          },
          contexts: [
            'Property > ArrowFunctionExpression',
            'Property > FunctionExpression',
            'TSInterfaceDeclaration',
            'TSTypeAliasDeclaration',
            'TSInterfaceBody > TSPropertySignature',
            'TSInterfaceBody > TSMethodSignature',
          ],
        },
      ],
    },
  },
  {
    files: ['packages/site/src/demos/**/*.ts'],
    rules: {
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: false,
          require: {
            FunctionDeclaration: true,
            ArrowFunctionExpression: false,
            FunctionExpression: false,
            MethodDefinition: true,
            ClassDeclaration: true,
          },
          contexts: [
            'TSInterfaceDeclaration',
            'TSTypeAliasDeclaration',
            'TSInterfaceBody > TSPropertySignature',
            'TSInterfaceBody > TSMethodSignature',
            'ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression',
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs', 'packages/*/bin/*.mjs', 'packages/*/scripts/*.mjs'],
    extends: [jsdoc.configs['flat/recommended-error']],
    rules: {
      'jsdoc/tag-lines': ['error', 'never', { startLines: 1, tags: { example: { lines: 'any' } } }],
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: false,
          require: { FunctionDeclaration: true, ArrowFunctionExpression: true },
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs', 'packages/*/bin/*.mjs', 'packages/*/scripts/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly', URL: 'readonly' } },
  },
  {
    // measuring and capture scripts of a session: they run in Node and hand functions to the page of a browser
    files: ['docs/sessions/*/build/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        URL: 'readonly',
        document: 'readonly',
        window: 'readonly',
        getComputedStyle: 'readonly',
        NodeFilter: 'readonly',
        Event: 'readonly',
        KeyboardEvent: 'readonly',
        setTimeout: 'readonly',
        DOMException: 'readonly',
        fetch: 'readonly',
        AbortSignal: 'readonly',
        Buffer: 'readonly',
        performance: 'readonly',
        PerformanceObserver: 'readonly',
        requestAnimationFrame: 'readonly',
        innerHeight: 'readonly',
        scrollTo: 'readonly',
        Image: 'readonly',
        matchMedia: 'readonly',
        location: 'readonly',
      },
    },
    rules: { '@typescript-eslint/no-empty-function': 'off' },
  },
  {
    // sketch scripts of a session's design sheets: classic scripts in a browser page sharing the sheet's globals
    files: ['docs/sessions/*/*.js', 'docs/sessions/*/widgets/*.js'],
    languageOptions: {
      globals: {
        console: 'readonly',
        document: 'readonly',
        window: 'readonly',
        fetch: 'readonly',
        matchMedia: 'readonly',
        performance: 'readonly',
        devicePixelRatio: 'readonly',
        requestAnimationFrame: 'readonly',
        IntersectionObserver: 'readonly',
        ResizeObserver: 'readonly',
        LOOKS: 'writable',
        WIDGET_FONTS: 'writable',
        TAGS: 'writable',
        flag: 'writable',
      },
    },
  },
  {
    files: ['src/**/*.ts', 'tests/**/*.ts', 'packages/*/src/**/*.ts', 'packages/*/tests/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['./*', '../*', '.', '..'],
              message: 'Import through an alias of the package: @em, @create, @play or @tests.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['tests/**/*.ts', 'packages/*/tests/**/*.ts'],
    rules: {
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    rules: {
      '@typescript-eslint/no-invalid-void-type': 'off',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-duplicate-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
]);
