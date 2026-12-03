import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page and API route in this app is dynamic (session data, live search
// results), so no incremental cache (R2/KV) is configured.
export default defineCloudflareConfig({});
