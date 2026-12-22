# 002: setup and verification

Run 001 first if you have not. The site works before and after 002, so the order of deploy does not matter. Until it runs, approving a pin works but adding a visitor tip in `/admin-triage` does not.

## 1. Run the SQL

Paste all of `002_v2_place_metadata.sql` into the Supabase SQL Editor and run it. It adds columns and two categories, and fills in photos only where there are none.

## 2. Check it in the SQL Editor

Run each query on its own.

```sql
-- A. Two rows, 10 new columns each.
select table_name, count(*) from information_schema.columns
where table_schema = 'public' and table_name in ('pins', 'pending_pins')
  and column_name in ('city', 'country', 'neighborhood', 'street_address', 'place_image_url',
    'place_image_attribution', 'visitor_status', 'visitor_tip', 'lyric_excerpt', 'granularity')
group by table_name;
```

```sql
-- B. The list includes PLAQUE_TRIBUTE and RECORDING_STUDIO.
select unnest(enum_range(null::public.pin_category)) as category;
```

```sql
-- C. Access is as 001 left it: one row, pins, SELECT.
select tablename, policyname, cmd, roles from pg_policies
where schemaname = 'public' and tablename in ('pins', 'pending_pins');
```

```sql
-- D. Only pins + SELECT, for anon and authenticated.
select table_name, grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('pins', 'pending_pins')
  and grantee in ('anon', 'authenticated');
```

```sql
-- E. Landmarks with a photo, each with a credit.
select title, place_image_attribution from public.pins
where place_image_url is not null order by title;
```

Then run the whole migration once more. It should succeed and change nothing.

## 3. Check it on the site

Open `/place/<id>` for a landmark from query E. Its photo shows beside the album cover, with the credit underneath. Pages can take a minute to pick up a change.
