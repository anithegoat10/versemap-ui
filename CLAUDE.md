@AGENTS.md

# VerseMap UI

Music-geography map and Tour Bus planner. Next.js 16 App Router, strict TypeScript, Tailwind 4, `react-map-gl/mapbox`, Supabase, Spotify Web API. Pushing `main` deploys to Vercel production. The scraper lives in a separate repo, `versemap-pipeline`.

AGENTS.md (imported above) is managed by `next dev`; project rules go in this file.

## Commands

- `npm run dev`, then open http://127.0.0.1:3000
- `npx tsc --noEmit`: must pass before you call work done
- `npx eslint <changed files>`: add no new errors; older files already have some
- `npm run build`: run before merging to `main`. There is no test suite.

## Map

- `app/page.tsx`: state and wiring. Supabase fetch, Realtime, tour restore, filters, selected pin, tour stops, camera moves
- `components/TourBusTray.tsx`: Era Time-Machine, Smart Builder, itinerary, exports. Owns the Spotify and builder state, so keep it mounted when collapsed. About 1,700 lines: grep for a symbol and read that range
- `components/PinDrawer.tsx`: landmark details and the 30s audio player. Keep it mounted with no pin selected so closing it stops the audio
- `components/MapCanvas.tsx`: map, clusters, spiderfying, route line, markers
- `components/TopBar.tsx`: search/fly bar, artist and category filters
- `lib/pinData.ts`: row normalization, duplicate check, iTunes lookup for missing artwork or audio. Pins, lore and verse timings live in the Supabase `pins` table, not in code
- `lib/routing.ts`: distance, taste scoring, itinerary engine, GPS request, Google Maps URLs
- `lib/types.ts`: shared interfaces and constants
- `app/api/spotify/*/route.ts`: `login`, `callback`, `profile-taste`, `playlist-tracks`, `export-playlist`
- `app/admin-triage/page.tsx`: login screen and review queue that moves `pending_pins` rows to `pins`
- `app/api/admin/**`: `session` (login, logout), `pending-pins` (list), `pending-pins/[id]` (POST approves, DELETE rejects)
- `lib/adminAuth.ts`: signed session cookie and `requireAdmin()`
- `lib/supabaseAdmin.ts`: service role client, server only
- `utils/supabase.js`: the browser client. It can only read `pins`
- `supabase/migrations/`: SQL that Anirudh runs by hand in the Supabase SQL Editor

## Non-negotiable rules

**Local origin**
- Use `http://127.0.0.1:3000`, never `localhost`. The OAuth callback is `http://127.0.0.1:3000/api/spotify/callback`.
- Keep `allowedDevOrigins: ['127.0.0.1']` in `next.config.ts`.

**Spotify (2026 Web API)**
- Create playlists with `POST /v1/me/playlists`; add tracks with `POST /v1/playlists/{id}/items`. Never write to `/v1/users/{id}/playlists` or `/v1/playlists/{id}/tracks`: they return 403.
- Read playlist rows as `entry.item || entry.track`.
- Paginate with an explicit `offset`. Never follow `data.next`.
- On 401/403, return `needsReconnect: true`. Spotify-owned editorial playlists return 404; that is expected.

**Next.js and TypeScript**
- `const cookieStore = await cookies()` from `next/headers`.
- Give every API payload and external response an interface. No new `any`.
- Wrap every Spotify, Supabase, iTunes, Genius and Geolocation call in `try/catch`, and show the HTTP status and a next step in the UI. No silent failures.
- Modern ES6+ is fine everywhere. Older files avoid arrow functions for a reason that no longer applies.

**Admin and database access**
- Every `app/api/admin/**` handler except `session` starts with `requireAdmin()`.
- RLS: `pins` is public read-only, `pending_pins` is service role only. Keep the anon SELECT grant and policy on `pins`, or Realtime silently stops.

**Secrets**
- Refer to environment variables by name only. Never print, request or commit values from `.env*`.

## Features to preserve

Never drop one of these silently. After refactoring code behind one, check that it still works; if one must go, ask first.

- Realtime pins: Supabase `INSERT` subscription on `pins`
- iTunes hydration of pins missing artwork or audio (`hydratePinMedia`)
- Clustering (`CLUSTER_MAX_ZOOM`) and spiderfying (`spiderfiedPins`)
- 30s audio preview
- Era Time-Machine (`ERA_PRESETS`)
- Google Maps export
- Spotify sync both ways: taste/playlists to map, and tour to playlist
