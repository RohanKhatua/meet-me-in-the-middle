import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {};

export default nextConfig;

// Makes Cloudflare bindings (e.g. the rate limiter) available to `next dev`
// through getCloudflareContext().
initOpenNextCloudflareForDev();
