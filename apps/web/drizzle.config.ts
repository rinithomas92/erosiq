import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// Migrations run as the owner role (architecture: Row-level security, "Two database roles").
export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema/index.ts',
  out: './server/db/migrations',
  dbCredentials: { url: process.env.DATABASE_URL_OWNER ?? '' },
  strict: true,
  verbose: true,
});
