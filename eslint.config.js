import js from '@eslint/js'
import boundaries from 'eslint-plugin-boundaries'
import prettier from 'eslint-config-prettier'
import importX from 'eslint-plugin-import-x'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/**
 * Слои Feature-Sliced Design сверху вниз. Модуль слоя может импортировать только
 * слои строго ниже своего, а внутри слоёв со слайсами — только собственный слайс.
 */
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared']
const SLICED_LAYERS = new Set(['pages', 'widgets', 'features', 'entities'])

/** Классификация: шесть слоёв продукта плюс моки как отдельная служебная зона. */
const elements = [
  ...LAYERS.map((layer) =>
    SLICED_LAYERS.has(layer)
      ? { type: layer, pattern: `src/${layer}/*`, capture: ['slice'] }
      : { type: layer, pattern: `src/${layer}` },
  ),
  { type: 'mocks', pattern: 'src/mocks' },
]

/** Что разрешено слою: все слои ниже плюс собственный слайс. */
const layerPolicies = LAYERS.map((layer, index) => ({
  from: { element: { type: layer } },
  allow: [
    ...LAYERS.slice(index + 1).map((target) => ({ element: { type: target } })),
    SLICED_LAYERS.has(layer)
      ? { element: { type: layer, captured: { slice: '{{ from.element.captured.slice }}' } } }
      : { element: { type: layer } },
  ],
}))

const typescriptResolver = { typescript: { alwaysTryTypes: true } }

export default tseslint.config(
  {
    ignores: [
      'dist',
      'coverage',
      'public/mockServiceWorker.js',
      'src/shared/contract/generated.ts',
    ],
  },

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  // В v7 плагина `configs['recommended-latest']` — конфиг старого формата (eslintrc),
  // flat-версия лежит под `configs.flat`.
  reactHooks.configs.flat['recommended-latest'],
  reactRefresh.configs.vite,

  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { boundaries, 'import-x': importX },
    settings: {
      // `import/resolver` читает eslint-plugin-boundaries, `import-x/resolver` — import-x.
      'import/resolver': typescriptResolver,
      'import-x/resolver': typescriptResolver,
      'boundaries/include': ['src/**/*'],
      'boundaries/elements': elements,
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message:
            'Границы FSD: «{{ from.element.type }}» не может импортировать «{{ to.element.type }}». ' +
            'Порядок слоёв: app → pages → widgets → features → entities → shared.',
          policies: [
            ...layerPolicies,
            // Моки — инфраструктура окружения: знают контракт из shared и больше ничего.
            {
              from: { element: { type: 'mocks' } },
              allow: [{ element: { type: 'shared' } }, { element: { type: 'mocks' } }],
              message: 'Моки зависят только от @/shared — слои продукта им не видны.',
            },
          ],
        },
      ],

      'import-x/no-cycle': ['error', { maxDepth: 4 }],
      'import-x/no-duplicates': 'error',
      'import-x/no-self-import': 'error',

      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Контракт насыщен nullable-полями: `??` и `?.` — основной инструмент,
      // а невыполнимая проверка на null почти всегда означает ошибку в типах DTO.
      '@typescript-eslint/no-unnecessary-condition': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },

  // Точка входа собирает приложение из всех слоёв и стоит вне иерархии.
  {
    files: ['src/main.tsx'],
    rules: { 'boundaries/dependencies': 'off' },
  },

  // Тесты живут внутри слайсов и могут обращаться к мокам и тестовым утилитам,
  // поэтому границы слоёв к ним не применяются.
  {
    files: ['src/test/**/*.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: {
      'boundaries/dependencies': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },

  // Конфиги в корне исполняются в Node и не входят в tsconfig приложения.
  {
    files: ['*.{js,ts}', 'vite.config.ts'],
    languageOptions: { globals: globals.node },
    ...tseslint.configs.disableTypeChecked,
  },

  prettier,
)
