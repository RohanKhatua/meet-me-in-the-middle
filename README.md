# Meet Me in the Middle

A real-time collaborative app for finding a fair meeting spot for a group. Everyone shares their location, and the app suggests places that keep travel time balanced, so no one has a much longer trip than the others.

**Live demo:** https://mmitm.rohankhatua.dev

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-f38020)

## Features

- **Fair meeting point:** geometric median (Weiszfeld's algorithm) plus a min-max adjustment so the farthest person isn't penalized.
- **Real-time sessions:** share a link; participants appear live for everyone via Pusher, and suggestions refresh as people join or leave.
- **Quick Mode:** enter several addresses yourself to get suggestions without creating a session.
- **Travel-time ranking:** candidates come from Google Places and are ranked by the longest drive any participant makes (then the average, with a nudge towards well-reviewed places). If the midpoint is sparse the search widens, keeping only places that stay roughly fair by distance (one Distance Matrix request per search).
- **No accounts:** a session is just a URL and expires after 24 hours.

## How it works

```
participant locations
  → central point          src/lib/algorithm/centralPoint.ts
  → nearby places per type src/lib/google-maps/placesService.ts
  → travel-time matrix     src/lib/google-maps/routesService.ts
  → ranked suggestions     src/lib/meetingSearch.ts
```

Sessions and participants are stored in Cloudflare D1. Join, leave and finalize events are broadcast over Pusher, and each client then re-fetches suggestions.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Hosting | Cloudflare Workers via [OpenNext](https://opennext.js.org/cloudflare) |
| Database | Cloudflare D1 (SQLite) + Drizzle ORM |
| Real-time | Pusher Channels |
| Maps | Google Maps JavaScript, Places, Distance Matrix, Geocoding APIs |
| Styling | Tailwind CSS 4, Framer Motion |

### Production hardening

- **Rate limiting:** routes that call paid Google APIs use the Workers Rate Limiting binding (30 req/min per IP).
- **API key isolation:** place photos go through `/api/photo`, so the server key never appears in browser URLs. The server uses its own key (`GOOGLE_MAPS_API_KEY`).
- **Input validation:** coordinates, names, place types and travel modes are validated on every API route.
- **Cost bounds:** at most 10 participants per session and 10 candidates per search (one 10×10 Distance Matrix call).
- **XSS-safe map labels:** participant names are rendered with `textContent`, never as HTML.

## Local development

### Prerequisites

- Node.js 20+
- A Google Cloud project **with billing enabled** and these APIs: Maps JavaScript, Places, Distance Matrix, Directions, Geocoding
- A Pusher Channels app (free tier)
- A Cloudflare account (free tier) for deployment

### Setup

```bash
npm install
# create .env.local with the variables below
npm run db:migrate:local     # create the local D1 database
npm run dev                  # http://localhost:3000
```

| Variable | Used by | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | browser | Inlined at build time. Restrict by HTTP referrer. |
| `GOOGLE_MAPS_API_KEY` | server | Secret. Restrict to the Geocoding, Places, Directions and Distance Matrix APIs, not by referrer: Google refuses referrer-restricted keys for these. Falls back to the public key, which only works if that has no referrer restriction. |
| `NEXT_PUBLIC_PUSHER_KEY` | browser + server | Inlined at build time. |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | browser + server | e.g. `ap2`. Inlined at build time. |
| `PUSHER_APP_ID` | server | |
| `PUSHER_SECRET` | server | Secret. |

To run the production Worker build locally (workerd runtime + local D1):

```bash
npm run preview
```

### Useful scripts

| Script | What it does |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm run db:generate` | Generate a SQL migration from `src/db/schema.ts` |
| `npm run db:migrate:local` / `db:migrate:remote` | Apply migrations to local / production D1 |
| `npm run cf-typegen` | Regenerate `cloudflare-env.d.ts` after changing `wrangler.jsonc` |

## Deployment (Cloudflare Workers)

```bash
npx wrangler login
npx wrangler d1 create meet-me-in-the-middle   # put the database_id in wrangler.jsonc
npm run db:migrate:remote
npx wrangler secret put GOOGLE_MAPS_API_KEY
npx wrangler secret put PUSHER_APP_ID
npx wrangler secret put PUSHER_SECRET
npm run deploy
```

`NEXT_PUBLIC_*` values are compiled into the bundle, so they must be set in the environment (or `.env.local`) when `npm run deploy` builds the app.

### Automatic deploys

Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): typecheck, lint, apply D1 migrations, then build and deploy. It can also be started by hand from the Actions tab. It expects:

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Actions secret | "Edit Cloudflare Workers" template plus Account → D1 → Edit |
| `CLOUDFLARE_ACCOUNT_ID` | Actions variable | Cloudflare account ID |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` | Actions variables | Public build-time config |
| `GOOGLE_MAPS_API_KEY`, `PUSHER_APP_ID`, `PUSHER_SECRET` | Worker secrets (`wrangler secret put`) | Server-only, never stored in GitHub |

## License

[MIT](LICENSE)
