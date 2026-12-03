import type { Config } from 'drizzle-kit';

// Generates SQL migrations into ./drizzle; apply them with wrangler
// (`npm run db:migrate:local` / `npm run db:migrate:remote`).
export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
} satisfies Config;
