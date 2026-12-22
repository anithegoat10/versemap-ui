@AGENTS.md

# VerseMap UI

Music-geography map and Tour Bus planner. Next.js 16 App Router, strict TypeScript, Tailwind 4, `react-map-gl/mapbox`, Supabase, Spotify Web API. Pushing `main` deploys to Vercel production. The scraper lives in a separate repo, `versemap-pipeline`.

AGENTS.md (imported above) is managed by `next dev`; project rules go in this file.

## Commands

- `npm run dev`, then open http://127.0.0.1:3000
- `npx tsc --noEmit`: must pass before you call work done
- `npx eslint <changed files>`: add no new errors; older files already have some
- `node lib/pins.check.mjs`: run after changing `lib/pinData.ts`, `lib/discover.ts`, `lib/mapLayout.ts`, `lib/venues.ts`, `lib/years.ts`, `lib/gpx.ts`, `lib/qr.ts` or `lib/jsonLd.ts`
- `npm run build`: run before merging to `main`. There is no test suite.

## Map

Pages are server components that read cached pins (`lib/cachedPins.ts`, refreshed every minute) and hand them to a client view:

- `app/page.tsx` + `components/HomeView.tsx`: homepage, featured landmark, search, city, trail and place shelves
- `app/explore/page.tsx` + `components/ExploreView.tsx`: card list beside the map. Filters live in the URL (`city`, `artist`, `category`, `era`, `decade` or `years`, `q`). `components/EraBar.tsx` + `lib/years.ts` are the year timeline; the scenes in `ERA_PRESETS` are the separate `era` filter
- `app/place/[id]/page.tsx`: place page. `components/PlaceBand.tsx` is the photo and cover pairing, `AudioBar.tsx` the preview, `lib/jsonLd.ts` the data for search engines
- `app/trails/page.tsx`, `app/trails/[slug]/page.tsx`: trails made from the data by `lib/discover.ts`, and `components/TrailBuilder.tsx` (Smart Builder, Spotify taste)
- `app/my-trip/page.tsx` + `components/TripView.tsx`: saved stops, kept in `localStorage`. `?stops=id1,id2` shows someone else's trip instead, and saving it adds to yours
- `lib/curated-trails.json` + `lib/curatedTrails.ts`: trails written by hand or drafted by `versemap-pipeline --generate-trails`. To add one, copy its object from the draft's JSON into the list: only `slug`, `title`, `years`, `description` and each stop's `id` and `transition` are read, the rest comes from the live pins
- `components/Itinerary.tsx`: stop list, street distances and Spotify export, shared by trails, the builder and My Trip
- `components/FieldGuide.tsx`: "Take this trail offline", with Google Maps links, the GPX file (`lib/gpx.ts`) and the printed guide (`lib/qr.ts`, print rules in `globals.css`). Both use the pins' own coordinates, never Mapbox's route
- `components/WalkMode.tsx`: the full-screen guided walk behind "Start the trail". Reads the stories when it opens
- `components/MiniPlayer.tsx`: the preview that is playing, on every page. Sets `--player`, the room it takes, in `globals.css`
- `lib/venues.ts`: which pins share an address (one marker, one card on Explore) and what is a short walk away
- `components/PinMap.tsx`: map, clusters, shared addresses, spiderfying, route line. Load it through `LazyMap.tsx`
- `components/PinPicture.tsx`: every landmark picture. Falls back from photo to cover to a blue plaque, so no missing field leaves an empty box
- `components/AppEffects.tsx`: mounted once in the layout. Loads pins, Realtime, the saved trip and the Spotify session. Also the Space and `/` shortcuts
- `app/place/[id]/opengraph-image.tsx`, `app/trails/[slug]/opengraph-image.tsx` + `lib/shareCard.tsx`: link preview pictures. Never set `openGraph.images` on those pages, it replaces them

Shared state and data:

- `lib/store.ts`: small store used by `pinStore`, `trip`, `audio`, `spotify` and `notice`. `lib/audio.ts` owns the only audio element
- `lib/pins.ts`: reads `pins` from Supabase. Lists (`NormalizedPin`) leave out the long texts; `PinDetails` has them. A new list field must be added to `LIST_COLUMNS`. Explore searches the stories in the database (`fetchStoryIds`). `lib/pinData.ts`: row normalization, duplicate rules, photo credits, iTunes lookup for missing artwork or audio. Lore and verse timings live in the Supabase `pins` table, not in code
- `lib/mapLayout.ts`: keeps numbered map markers from covering each other
- `lib/routing.ts`: distance, taste scoring, itinerary engine, GPS request, Google Maps URLs
- `app/api/route/route.ts` + `lib/directions.ts`: Mapbox street routes by pin id, 2 to 25 stops, never cached because Mapbox's terms forbid it. `lib/useStreetRoute.ts` falls back to straight, dashed lines
- `lib/types.ts`: shared interfaces and constants
- `app/api/spotify/*/route.ts`: `login`, `callback`, `profile-taste`, `playlist-tracks`, `export-playlist`
- `app/admin-triage/page.tsx` + `components/triage/`: login screen and review queue that moves `pending_pins` rows to `pins`. `queue.ts` holds each decision for 5 seconds, `triage.ts` has the rules. Run `node components/triage/triage.check.mjs` after changing either
- `app/suggest/` + `app/api/suggest/route.ts`: visitors suggest a landmark or report a mistake (`?pin=id`). Rows go to `pending_pins`, marked `community_submission`, never to `pins`
- `app/api/admin/**`: `session` (login, logout), `pending-pins` (list), `pending-pins/[id]` (POST approves, DELETE rejects)
- `lib/adminAuth.ts`: signed session cookie and `requireAdmin()`
- `lib/supabaseAdmin.ts`: service role client, server only
- `utils/supabase.js`: the browser client. It can only read `pins`
- `supabase/migrations/`: SQL that Anirudh runs by hand in the Supabase SQL Editor

## Design

Read `DESIGN.md` before any UI change and keep to its colours, type and component rules.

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
- iTunes hydration of pins missing artwork or audio (`findPinMedia`)
- Clustering (`CLUSTER_MAX_ZOOM`), shared addresses (`groupByVenue`) and spiderfying of close neighbours (`spreadPins`)
- 30s audio preview
- My Trip bookmarks in `localStorage`
- Era Time-Machine (`ERA_PRESETS`)
- Google Maps export, GPX file and printed pocket guide
- Spotify sync both ways: taste/playlists to map, and tour to playlist
