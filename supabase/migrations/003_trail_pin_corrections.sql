-- 003: correct four live pins that the Nashville and Seattle trails use.
--
-- Run the whole file in the Supabase SQL Editor. It is one transaction, it only
-- touches these four ids, and it is safe to re-run. The site shows the changes
-- about a minute later.
--
-- lyric_quote gets the same text as lore, because Explore searches both.

begin;

-- Was "Nashville Skyline — Album Cover Exterior (Columbia Studio B)". Elliott Landy took
-- that photo in Woodstock, New York. The album itself was recorded here.
update public.pins p
set title = 'Historic Columbia Studio A (34 Music Square E)',
    category = 'RECORDING_STUDIO',
    lore = t.story,
    lyric_quote = t.story,
    visitor_tip = 'Look for the studio building at 34 Music Square East, now used by Belmont University as a classroom.'
from (values (
  'Columbia Records bought this Music Row property in 1962 and built Studio A here, next to the older Quonset hut that became its Studio B. Bob Dylan came to Nashville in February 1966 to record Blonde on Blonde in Studio A.

Dylan returned in February 1969 to record Nashville Skyline, the album with "Lay Lady Lay". Columbia closed the studios in 1982. The restored Studio A is now a teaching studio for Belmont University.'
)) as t (story)
where p.id = 'd215192d-0be3-40ed-a5a6-8e5a3a44b0df';

-- "King Creole" was recorded at Radio Recorders in Hollywood. "A Big Hunk o' Love" was
-- recorded here on June 10, 1958 and released in 1959. The cover and preview belong to
-- King Creole, so they are cleared and the site looks up the new song's.
update public.pins
set song_title = 'A Big Hunk o'' Love',
    release_year = 1959,
    lyric_quote = 'Elvis Presley recorded "A Big Hunk o'' Love" at RCA Studio B in June 1958.',
    image_url = null,
    audio_preview_url = null
where id = '75c67588-2021-4237-a2bb-c394fdef4028';

update public.pins p
set title = 'Studio X (former Belltown site)',
    lore = t.story,
    lyric_quote = t.story,
    visitor_status = 'Original building gone',
    street_address = '2212 4th Avenue',
    visitor_tip = 'This is only the former site. Studio X left Belltown in 2018.'
from (values (
  'This was the Belltown home of a recording studio known over the years as Kaye-Smith Studios, Bad Animals and Studio X. Ann and Nancy Wilson of Heart were part owners from 1991 to 1997, and named it Bad Animals after their band''s 1987 album.

Nirvana came here in May 1993 to remix "Heart-Shaped Box" and "All Apologies" for In Utero. The property was sold to a developer in 2017, and Studio X moved out of Belltown in 2018.'
)) as t (story)
where p.id = '34494508-3bcc-4a4e-9d33-58716a9d657a';

update public.pins p
set title = 'The Crocodile (original site)',
    lore = t.story,
    lyric_quote = t.story,
    visitor_status = 'View from the street',
    street_address = '2200 2nd Avenue',
    visitor_tip = 'There are no shows at this address. The Crocodile is now at 2505 1st Avenue, four blocks away.'
from (values (
  'The Crocodile opened here as the Crocodile Cafe in April 1991, on the corner of 2nd Avenue and Blanchard Street, and became a fixture of the Seattle music scene. On October 4, 1992, Nirvana played here as the unannounced opening act for Mudhoney.

The club lost its lease on this building and reopened at 2505 1st Avenue in December 2021.'
)) as t (story)
where p.id = '13f6e15e-0ee3-4b1d-96ce-3e7285364598';

commit;

-- Should list four rows with the new titles.
select id, title, category, song_title, release_year, visitor_status, street_address
from public.pins
where id in (
  'd215192d-0be3-40ed-a5a6-8e5a3a44b0df',
  '75c67588-2021-4237-a2bb-c394fdef4028',
  '34494508-3bcc-4a4e-9d33-58716a9d657a',
  '13f6e15e-0ee3-4b1d-96ce-3e7285364598'
);
