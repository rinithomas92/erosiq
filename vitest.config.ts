import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const web = fileURLToPath(new URL('./apps/web/', import.meta.url));

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias: [{ find: /^@\//, replacement: web }] },
        // The email and PDF templates are TSX: compile JSX with React's automatic runtime.
        oxc: { jsx: { runtime: 'automatic' } },
        test: {
          name: 'unit',
          testTimeout: 20_000,
          include: ['packages/**/test/**/*.test.ts', 'tools/**/test/**/*.test.ts', 'apps/web/**/*.unit.test.ts', 'apps/web/**/*.unit.test.tsx'],
          exclude: ['**/node_modules/**'],
        },
      },
      {
        resolve: { alias: [{ find: /^@\//, replacement: web }] },
        // The email and PDF templates are TSX: compile JSX with React's automatic runtime.
        oxc: { jsx: { runtime: 'automatic' } },
        test: {
          name: 'db',
          include: ['apps/web/server/db/test/**/*.db.test.ts'],
          fileParallelism: false,
          testTimeout: 30_000,
        },
      },
    ],
  },
});
