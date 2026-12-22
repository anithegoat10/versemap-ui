-- 002: place details for the v2 pages, on both pins and pending_pins.
--
-- Run the whole file in the Supabase SQL Editor, after 001. It only adds columns,
-- categories and missing photos: no existing value is changed, and access rules
-- (RLS, policies, grants, Realtime) are not touched. Safe to re-run.
--
-- The site works before and after this runs, so the order of deploy does not matter.

-- The new categories must not be used anywhere else in this file: Postgres rejects a
-- new enum value inside the transaction that adds it. RECORDING_STUDIO is here
-- because the pipeline writes it too.
alter type public.pin_category add value if not exists 'PLAQUE_TRIBUTE';
alter type public.pin_category add value if not exists 'RECORDING_STUDIO';

begin;

alter table public.pins
  add column if not exists city text,
  add column if not exists country text,
  add column if not exists neighborhood text,
  add column if not exists street_address text,
  add column if not exists place_image_url text,
  add column if not exists place_image_attribution text,
  add column if not exists visitor_status text,
  add column if not exists visitor_tip text,
  add column if not exists lyric_excerpt text,
  add column if not exists granularity text;

alter table public.pending_pins
  add column if not exists city text,
  add column if not exists country text,
  add column if not exists neighborhood text,
  add column if not exists street_address text,
  add column if not exists place_image_url text,
  add column if not exists place_image_attribution text,
  add column if not exists visitor_status text,
  add column if not exists visitor_tip text,
  add column if not exists lyric_excerpt text,
  add column if not exists granularity text;

do $comments$
declare
  t text;
begin
  foreach t in array array['pins', 'pending_pins'] loop
    execute format('comment on column public.%I.visitor_status is %L', t,
      'Shown to visitors as written, for example "Open to visit" or "View from the street"');
    execute format('comment on column public.%I.place_image_attribution is %L', t,
      'Author and licence of place_image_url. A URL in the text becomes the credit link');
    execute format('comment on column public.%I.granularity is %L', t,
      'EXACT_SPOT or WALKABLE_DISTRICT');
  end loop;
end
$comments$;

-- Openly licensed photos for landmarks already on the map. Only fills blanks, so a
-- photo chosen later is never replaced.
with photos (artist, title, url, credit) as (
  values
    ('Pink Floyd', 'Battersea Power Station',
     'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Battersea_Power_Station_from_River_Thames_Wandsworth_London_England_01.jpg/1280px-Battersea_Power_Station_from_River_Thames_Wandsworth_London_England_01.jpg',
     'Acabashi, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Battersea_Power_Station_from_River_Thames_Wandsworth_London_England_01.jpg'),
    ('The Beatles', 'Royal Albert Hall',
     'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Golden_Afternoon_at_the_Royal_Albert_Hall.jpg/1280px-Golden_Afternoon_at_the_Royal_Albert_Hall.jpg',
     'Amanda Slater, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Golden_Afternoon_at_the_Royal_Albert_Hall.jpg'),
    ('The Beatles', 'Abbey Road Studios & Zebra Crossing',
     'https://upload.wikimedia.org/wikipedia/commons/thumb/7/76/Abbey_Road_Studios_exteriors_2025.jpg/1280px-Abbey_Road_Studios_exteriors_2025.jpg',
     'Alvis Jean, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Abbey_Road_Studios_exteriors_2025.jpg'),
    ('Pink Floyd', 'Abbey Road Studios (Studio Three)',
     'https://upload.wikimedia.org/wikipedia/commons/thumb/7/76/Abbey_Road_Studios_exteriors_2025.jpg/1280px-Abbey_Road_Studios_exteriors_2025.jpg',
     'Alvis Jean, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Abbey_Road_Studios_exteriors_2025.jpg'),
    ('The Beatles', 'The Cavern Club',
     'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Cavern_Club%2C_Liverpool%2C_England.jpg/1280px-Cavern_Club%2C_Liverpool%2C_England.jpg',
     'spaztacular, CC BY 2.0, https://commons.wikimedia.org/wiki/File:Cavern_Club,_Liverpool,_England.jpg'),
    ('The Beatles', 'Apple Corps Rooftop Concert Site',
     'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/The_Beatles_plaque_on_3_Savile_Row.jpg/1280px-The_Beatles_plaque_on_3_Savile_Row.jpg',
     'Matt Brown, CC BY 2.0, https://commons.wikimedia.org/wiki/File:The_Beatles_plaque_on_3_Savile_Row.jpg'),
    ('Led Zeppelin', 'Olympic Studios',
     'https://upload.wikimedia.org/wikipedia/commons/2/29/Olympic_Studios%2C_London.jpg',
     'Rupert Cheek, CC BY-SA 2.0, https://commons.wikimedia.org/wiki/File:Olympic_Studios,_London.jpg'),
    ('Pink Floyd', 'The Roundhouse',
     'https://upload.wikimedia.org/wikipedia/commons/4/4c/The_Roundhouse%2C_Chalk_Farm_Road%2C_London_NW1_-_geograph.org.uk_-_399270.jpg',
     'R Sones, CC BY-SA 2.0, https://commons.wikimedia.org/wiki/File:The_Roundhouse,_Chalk_Farm_Road,_London_NW1_-_geograph.org.uk_-_399270.jpg'),
    ('Led Zeppelin', 'Headley Grange',
     'https://upload.wikimedia.org/wikipedia/commons/a/a3/Headley_Grange_-_geograph.org.uk_-_29789.jpg',
     'Ben Gamble, CC BY-SA 2.0, https://commons.wikimedia.org/wiki/File:Headley_Grange_-_geograph.org.uk_-_29789.jpg'),
    ('Bob Dylan', 'Cafe Wha?',
     'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d9/MacDougal_Street_east_side_south_of_Minetta_Lane.jpg/1280px-MacDougal_Street_east_side_south_of_Minetta_Lane.jpg',
     'Beyond My Ken, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:MacDougal_Street_east_side_south_of_Minetta_Lane.jpg'),
    ('Eagles', 'The Troubadour',
     'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/2026-5-7_VENUE_JR_004.jpg/1280px-2026-5-7_VENUE_JR_004.jpg',
     'WhenHarryMetSally777, CC BY 4.0, https://commons.wikimedia.org/wiki/File:2026-5-7_VENUE_JR_004.jpg')
)
update public.pins p
set place_image_url = f.url, place_image_attribution = f.credit
from photos f
where lower(trim(p.title)) = lower(f.title)
  and lower(trim(coalesce(p.artist, p.artist_name))) = lower(f.artist)
  and p.place_image_url is null;

-- The API caches the table layout, so tell it about the new columns.
notify pgrst, 'reload schema';

commit;
