# 001: setup and verification

Do these in order. The current site keeps working after the SQL runs; only the old admin page stops until the branch is merged.

## 1. Before the SQL

1. Supabase > Project Settings > API Keys: copy the secret key (`sb_secret_...`) or the legacy `service_role` key.
2. In `versemap-pipeline/.env`, set `SUPABASE_KEY` to that key. The scraper tries `SUPABASE_KEY` first, and a public key can no longer read or write `pending_pins`.
3. Generate the session secret:

   ```bash
   openssl rand -hex 32
   ```

4. Add these to `versemap-ui/.env.local` and to Vercel (Production, plus Preview if you use it):

   | Name | Value |
   |---|---|
   | `SUPABASE_SERVICE_ROLE_KEY` | the key from step 1 |
   | `ADMIN_PASSWORD` | a password of at least 16 characters |
   | `ADMIN_SESSION_SECRET` | the output of step 3 |

   Never give any of them a `NEXT_PUBLIC_` prefix.

## 2. Run the SQL

Paste all of `001_rls_and_supplemental_pins.sql` into the SQL Editor and run it. If the editor warns about destructive statements, that is the removal of old access policies. If anything fails, the whole file rolls back.

## 3. Check it in the SQL Editor

Run each query on its own.

```sql
-- A. Both tables show rls_on = true.
select relname, relrowsecurity as rls_on from pg_class
where oid in ('public.pins'::regclass, 'public.pending_pins'::regclass);
```

```sql
-- B. Exactly one row: pins, SELECT.
select tablename, policyname, cmd, roles from pg_policies
where schemaname = 'public' and tablename in ('pins', 'pending_pins');
```

```sql
-- C. Only pins + SELECT, for anon and authenticated.
select table_name, grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('pins', 'pending_pins')
  and grantee in ('anon', 'authenticated');
```

```sql
-- D. Lists pins and not pending_pins (needed for Realtime).
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public';
```

```sql
-- E. The 7 imported pins, each with lore and a timestamp.
select title, song_title, exact_verse_timestamp, lore is not null as has_lore from public.pins
where title ~* '^(bringing it all back|highway 61|blonde on blonde|john wesley|nashville sky|ashtabula|bishopsgate)';
```

```sql
-- F. Pins without enriched lore or timing. Expected: Bourbon Street, The Roundhouse
--    (no enriched lore) and 1546 Blue Jay Way (neither), as before the migration.
select title, lore is not null as has_lore, exact_verse_timestamp from public.pins
where lore is null or exact_verse_timestamp is null;
```

```sql
-- G. Only the older Cafe Wha? pair, which the map already shows once.
select coalesce(artist, artist_name) as artist, title, count(*) from public.pins
group by 1, 2 having count(*) > 1;
```

```sql
-- H. No rows: a view can bypass RLS, so nothing should read these tables through one.
select distinct view_schema, view_name from information_schema.view_table_usage
where table_schema = 'public' and table_name in ('pins', 'pending_pins');
```

Then run the whole migration file once more. It should succeed and change no pins.

## 4. Check it from outside

Set your project URL and the **publishable** key first.

```bash
export SB_URL="https://YOUR-PROJECT.supabase.co" SB_KEY="YOUR-PUBLISHABLE-KEY"
```

Returns one pin:

```bash
curl -s "$SB_URL/rest/v1/pins?select=title&limit=1" -H "apikey: $SB_KEY"
```

Both return `permission denied`:

```bash
curl -s "$SB_URL/rest/v1/pending_pins?select=id&limit=1" -H "apikey: $SB_KEY"
```

```bash
curl -s -X POST "$SB_URL/rest/v1/pins" -H "apikey: $SB_KEY" -H "Content-Type: application/json" -d '{"title":"should fail"}'
```

## 5. Check the new admin page

Check out the branch, run `npm run dev` and use http://127.0.0.1:3000.

This returns `401`:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/api/admin/pending-pins
```

1. Open `/admin-triage`. A wrong password is refused, and the right one shows the queue.
2. Keep the map open in a second tab and approve a pin you want to publish. It appears on the map without a reload, which confirms Realtime.
3. Log out and reload. The login screen comes back.

Then merge the branch.
