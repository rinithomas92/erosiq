// Lint config, including the architecture's layer rules as import boundaries
// (technical architecture - mvp.md, "Code structure" → "Layer rules").
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import nextVitals from 'eslint-config-next/core-web-vitals';
import globals from 'globals';

const WEB = 'apps/web';

/** Layer 1: the engine takes plain objects and returns plain objects. Relative imports only. */
const engineRule = {
  files: ['packages/engine/src/**/*.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: '^(?!\\.{1,2}/)',
            message: 'Layer rule 1: packages/engine imports nothing from the app, the database or the network.',
          },
        ],
      },
    ],
  },
};

/** Content is data: it must not depend on the app, the database or the engine. */
const contentRule = {
  files: ['packages/content/**/*.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: '^(@/|next|react|pg$|drizzle-orm|better-auth|@erosiq/(web|engine))',
            message: 'packages/content is data only; it imports nothing from the app, DB or engine.',
          },
        ],
      },
    ],
  },
};

const DB_ONLY = {
  group: ['drizzle-orm', 'drizzle-orm/*', 'pg', '@/server/db/schema', '@/server/db/schema/*'],
  message: 'Layer rule 4: only server/db knows about tables. Call a typed function from @/server/db instead.',
};
const MUTATIONS = {
  group: ['@/server/db/mutations', '@/server/db/mutations/*', '@/server/db/system'],
  message: 'Layer rule 2: only server/domain changes session, report or payment state.',
};
const ENGINE = {
  group: ['@erosiq/engine', '@erosiq/engine/*'],
  message: 'The engine runs only inside server/domain (completion gate), never in UI or actions.',
};

/** Layer 3: UI never queries the database; it calls Server Actions or reads server-rendered data. */
const uiRule = {
  files: [`${WEB}/app/**/*.{ts,tsx}`, `${WEB}/components/**/*.{ts,tsx}`, `${WEB}/lib/**/*.{ts,tsx}`],
  ignores: [`${WEB}/app/api/**`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['@/server/db', '@/server/db/*', ...DB_ONLY.group],
            message: 'Layer rule 3: UI components never query the database. Use a Server Action.',
          },
          { group: ['@/server/domain', '@/server/domain/*'], message: 'UI reaches the domain only through Server Actions.' },
          ENGINE,
        ],
      },
    ],
  },
};

/** Layers 2 and 4 inside server/: tables stay in server/db; state changes stay in server/domain. */
const serverRule = {
  files: [`${WEB}/server/**/*.ts`, `${WEB}/app/api/**/*.ts`],
  ignores: [`${WEB}/server/db/**`, `${WEB}/server/domain/**`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          DB_ONLY,
          MUTATIONS,
          ENGINE,
          { group: ['@/server/db/client'], message: 'Actions and routes use typed functions from @/server/db or the domain, not the raw client.' },
        ],
      },
    ],
  },
};
const domainRule = {
  files: [`${WEB}/server/domain/**/*.ts`],
  rules: { 'no-restricted-imports': ['error', { patterns: [DB_ONLY] }] },
};

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/next-env.d.ts',
      'packages/content/generated/**',
      `${WEB}/server/db/migrations/**`,
      `${WEB}/playwright-report/**`,
      `${WEB}/test-results/**`,
      '.scratch/**',
      `${WEB}/public/shield/**`, // generated MediaPipe WebAssembly loaders (scripts/copy-shield-assets.mjs)
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextVitals.map((c) => ({ ...c, files: [`${WEB}/**/*.{ts,tsx}`] })),
  {
    settings: { next: { rootDir: WEB } },
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  engineRule,
  contentRule,
  uiRule,
  serverRule,
  domainRule,
);
