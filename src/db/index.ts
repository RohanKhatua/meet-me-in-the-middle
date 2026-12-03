import { drizzle } from 'drizzle-orm/d1';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import * as schema from './schema';

export type Database = ReturnType<typeof drizzle<typeof schema>>;

/**
 * Drizzle client bound to the Cloudflare D1 database (binding `DB` in
 * wrangler.jsonc). Works in production and in `next dev`, where
 * initOpenNextCloudflareForDev() provides a local D1 instance.
 */
export function getDb(): Database {
  const { env } = getCloudflareContext();
  return drizzle(env.DB, { schema });
}
