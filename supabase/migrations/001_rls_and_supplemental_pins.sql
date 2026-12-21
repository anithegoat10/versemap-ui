-- 001: lock down pins / pending_pins and make pins the single source of truth.
--
-- Run the whole file in the Supabase SQL Editor. It is one transaction: if any
-- statement fails, nothing changes.
--
-- Safe to re-run. Part 1 (columns, backfill, pin import) runs only while the
-- exact_verse_timestamp column is missing, so a re-run never overwrites later
-- edits or brings back a pin you deleted. Part 2 (access rules) is re-applied
-- every time.
--
-- Existing artist, song and lyric text is never overwritten, only filled in
-- where blank. category is corrected to what the map already displayed.

begin;

-- ---------------------------------------------------------------- Part 1: data

do $migration$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'pins'
      and column_name = 'exact_verse_timestamp'
  ) then
    raise notice 'Pin data already migrated, skipping Part 1.';
    return;
  end if;

  alter table public.pins
    add column if not exists lore text,
    add column exact_verse_timestamp text,
    add column if not exists exact_verse_seconds integer,
    add column if not exists preview_seek_seconds integer,
    add column if not exists wiki_slug text;

  -- The rules below are the old lib/pinData.ts overrides. First match wins.

  -- Lore: matched on title + song. Runs first, because the track step fills song_title.
  with rules (ord, pattern, when_artist, lore) as (
    values
      (1, 'giant''?s causeway|houses of the holy', null, 'The striking hexagonal basalt columns of the Giant’s Causeway in Northern Ireland provided the otherworldly landscape for Led Zeppelin’s 1973 album Houses of the Holy. Photographer Aubrey Powell shot black-and-white photos of two children climbing the ancient stones, later tinting them by hand to create the surreal, glowing collage.'),
      (2, 'kobra|mural|hennepin|minneapolis', null, 'Towering 150 feet above Hennepin Avenue in downtown Minneapolis, Brazilian street artist Eduardo Kobra painted this kaleidoscope mural in 2015 to honor Minnesota’s native son. It depicts three distinct eras of Dylan’s life framed by a nod to his 1964 anthem "The Times They Are a-Changin’."'),
      (3, 'gaslight', null, 'A subterranean poetry and folk basket-house at 116 MacDougal Street where Bob Dylan honed his early Greenwich Village persona between 1961 and 1962. On this cramped basement stage in September 1962, Dylan debuted "A Hard Rain’s a-Gonna Fall" weeks before the Cuban Missile Crisis.'),
      (4, 'bitter end', null, 'Opened in 1961 at 147 Bleecker Street, New York’s oldest continuously operating rock and folk club served as a central hangout for Bob Dylan during the mid-1960s folk-rock boom and later hosted his legendary 1975 Rolling Thunder Revue rehearsals.'),
      (5, 'olympic studios', null, 'Located in Barnes, southwest London, Olympic Studios was the sonic laboratory where Jimmy Page and engineer Eddie Kramer crafted textures for every Led Zeppelin studio album from their 1968 debut through Physical Graffiti, including the swirling stereo breakdown of "Whole Lotta Love."'),
      (6, 'ashtabula', null, 'Immortalized on 1975’s Blood on the Tracks in "You’re Gonna Make Me Lonesome When You Go." Written as Dylan’s marriage was fracturing, the lyric nods to this Lake Erie port town in northeastern Ohio alongside Honolulu and San Francisco as places the narrator will look for his departing lover.'),
      (7, 'standin.*corner|winslow', null, 'Born from Jackson Browne and Glenn Frey’s 1972 road anthem "Take It Easy." Browne’s car broke down in Winslow, Arizona on Route 66 during a trip to Sedona, inspiring the famous verse about idling on a street corner in Winslow watching a woman in a flatbed Ford slow down to take a look.'),
      (8, 'paramount ranch', null, 'Nestled in the Santa Monica Mountains, this historic Western movie town served as the backdrop for photographer Henry Diltz’s 1973 Desperado album shoot, where the Eagles posed dressed as the Dalton Gang tied up after a frontier shootout.'),
      (9, 'beverly hills|hotel california', null, 'Photographer David Alexander shot the sunset facade of the Beverly Hills Hotel at 9641 Sunset Boulevard from a cherry picker for the 1976 Hotel California sleeve—turning the pink Mission Revival landmark into an enduring symbol of Southern California excess and allure.'),
      (10, 'rooftop|savile row|apple corps', null, 'On January 30, 1969, The Beatles climbed onto the roof of their Apple Corps headquarters at 3 Savile Row with Billy Preston for an unannounced 42-minute lunchtime set—their final public performance together, anchored by a raw rendition of "Don’t Let Me Down" before the Metropolitan Police pulled the plug.'),
      (11, 'royal albert|blackburn', 'zeppelin', 'On January 9, 1970—Jimmy Page’s 26th birthday—Led Zeppelin delivered one of the most ferocious live performances of their career at London’s Royal Albert Hall, cementing their transition from blues-rock upstarts to stadium titans.'),
      (12, 'royal albert|blackburn', null, 'Referenced in the climactic final verse of 1967’s "A Day in the Life." John Lennon drew inspiration from a Daily Mail snippet about 4,000 potholes in Blackburn, Lancashire, joking that the holes were enough to fill the cavernous Victorian dome of the Royal Albert Hall.'),
      (13, 'grantchester', null, 'A pastoral stretch of flood meadows along the River Cam just outside Cambridge where Pink Floyd’s Roger Waters and David Gilmour spent their youth. Waters wrote "Grantchester Meadows" for 1969’s Ummagumma as a nostalgic daydream of lazy summer afternoons by the water.'),
      (14, 'battersea', null, 'Conceived by Roger Waters for Pink Floyd’s 1977 Animals cover, a 40-foot inflatable pig named Algie was tethered between the southern chimneys of this decommissioned London coal power station. On the second day of the shoot, Algie snapped its moorings and drifted into the Heathrow flight path.'),
      (15, 'abbey road', 'floyd', 'Inside Studio Two and Studio Three at EMI’s Abbey Road Studios, Pink Floyd recorded their defining masterpieces from The Piper at the Gates of Dawn (while The Beatles recorded Sgt. Pepper down the hall) through 1973’s The Dark Side of the Moon and 1975’s Wish You Were Here.'),
      (16, 'abbey road', null, 'On August 8, 1969, photographer Iain Macmillan balanced on a stepladder in the middle of Abbey Road outside EMI Studios for ten minutes while a policeman held back London traffic, capturing six frames of The Beatles striding across the zebra crossing.'),
      (17, 'britannia row', null, 'Built by Pink Floyd in a converted three-story Methodist church at 35 Britannia Row in Islington after their Dark Side of the Moon tour. Here the band self-produced 1977’s Animals and recorded core sections of 1979’s The Wall.'),
      (18, 'bron-?y?r?-?aur', null, 'An 18th-century stone cottage overlooking the Dyfi Valley in Snowdonia, Wales with no running water or electricity. In 1970, Robert Plant and Jimmy Page retreated here after a grueling US tour, writing acoustic pieces including the gentle instrumental "Bron-Yr-Aur" and the foot-stomping "Bron-Y-Aur Stomp."'),
      (19, 'headley grange', null, 'A damp former poorhouse in Hampshire where Led Zeppelin rehearsed and recorded using the Rolling Stones Mobile Studio. By placing microphones up the three-story central stairwell while John Bonham played at the bottom, engineer Andy Johns captured the thunderous drum sound of "When the Levee Breaks."'),
      (20, 'physical graffiti|st\.?\s*mark', null, 'Designer Peter Corriston photographed the twin 19th-century tenement buildings at 96 and 98 St. Mark’s Place in Manhattan’s East Village for Led Zeppelin’s 1975 Physical Graffiti die-cut sleeve, slicing out the top floor in the artwork so the building fit a square LP jacket.'),
      (21, 'delacroix', null, 'Referenced in Bob Dylan’s 1975 storytelling masterpiece "Tangled Up in Blue." In the song’s third verse, the narrator drifts down to New Orleans and takes a job on a fishing boat just outside of Delacroix, a remote Isleño fishing community in St. Bernard Parish.'),
      (22, 'montague', null, 'Situated in Brooklyn Heights, Montague Street provides the setting for the pivotal basement apartment scene in "Tangled Up in Blue," where the narrator recalls living in a Montague Street brownstone while music echoed from a nearby cafe.'),
      (23, 'deep ellum', null, 'Founded in the late 19th century as a hub for Texas blues legends like Blind Lemon Jefferson and Lead Belly, this historic Dallas entertainment district is evoked in Bob Dylan’s 17-minute historical elegy "Murder Most Foul."'),
      (24, 'dealey plaza|grassy knoll', null, 'The Dallas National Historic Landmark where President John F. Kennedy was assassinated on November 22, 1963—serving as the haunting geographical and spiritual anchor of Bob Dylan’s 2020 epic "Murder Most Foul."'),
      (25, 'columbia records|studio a', null, 'Located at 799 Seventh Avenue in Manhattan, Columbia’s legendary Studio A is where Bob Dylan recorded his first six albums and where, in June 1965, session rookie Al Kooper improvised the swirling Hammond organ riff on "Like a Rolling Stone."'),
      (26, 'freewheelin|jones st', null, 'In February 1963, CBS photographer Don Hunstein captured a 21-year-old Bob Dylan and his girlfriend Suze Rotolo huddling together in the slush down Jones Street just off West 4th Street in Greenwich Village—just steps from the couple’s fourth-floor walk-up apartment.'),
      (27, 'cafe wha', null, 'After arriving in New York City in a snowstorm on January 24, 1961, a 19-year-old Bob Dylan walked straight into this MacDougal Street club and asked to play harmonica behind folk singer Fred Neil—an arrival he chronicled in "Talkin’ New York."'),
      (28, 'gerde|folk city', null, 'Formerly located at 11 West 4th Street, Gerde’s Folk City gave Bob Dylan his first paid New York gig in April 1961 opening for John Lee Hooker, and hosted the first public performance of "Blowin’ in the Wind" in April 1962.'),
      (29, 'chelsea hotel|hotel chelsea', null, 'The Victorian Gothic sanctuary at 222 West 23rd Street where Bob Dylan lived in Room 211 during the mid-1960s. In 1976’s "Sara," Dylan looks back nostalgically at staying up for days inside the Chelsea Hotel writing "Sad Eyed Lady of the Lowlands."'),
      (30, 'penny lane', null, 'A bustling south Liverpool street and bus terminus where John Lennon and Paul McCartney met to catch buses into the city center as teenagers. McCartney’s 1967 single paints a vivid portrait of its barber shop, shelter in the middle of the roundabout, and fire station.'),
      (31, 'strawberry field', null, 'A Salvation Army children’s home in Woolton, Liverpool just around the corner from John Lennon’s childhood home at Mendips. Young John used to hop the wall to play in its wooded grounds and hear the Salvation Army brass band, inspiring his 1967 psychedelic masterpiece.'),
      (32, 'cavern club', null, 'A sweaty brick-vaulted cellar at 10 Mathew Street in Liverpool where The Beatles played 292 gigs between 1961 and 1963, catching the attention of manager Brian Epstein on November 9, 1961.'),
      (33, 'troubadour', null, 'At 9081 Santa Monica Boulevard in West Hollywood, the Troubadour bar was the birthplace of 1970s California country-rock where Glenn Frey and Don Henley first met in 1970 while hanging out among Jackson Browne, Linda Ronstadt, and J.D. Souther.')
  ),
  matched as (
    select distinct on (p.id) p.id, r.lore
    from public.pins p
    join rules r
      on concat_ws(' ', p.title, p.song_title) ~* r.pattern
     and (r.when_artist is null or coalesce(p.artist, p.artist_name) ilike '%' || r.when_artist || '%')
    order by p.id, r.ord
  )
  update public.pins p
  set lore = m.lore
  from matched m
  where p.id = m.id and p.lore is null;

  -- Track and timings: matched on title + song + lyric text. The last five rules
  -- are per-artist defaults for pins with no song. A pin that already names a
  -- different song keeps it and gets no timing, since the timing would be wrong.
  with rules (ord, pattern, when_artist, artist, song, verse_timestamp, verse_seconds, seek_seconds, wiki_slug) as (
    values
      (1, 'giant''?s causeway|houses of the holy', null, 'Led Zeppelin', 'Over the Hills and Far Away', '0:14 (Acoustic Intro Transition)', 14, 0, 'Giant''s_Causeway'),
      (2, 'kobra|mural|hennepin|minneapolis', null, 'Bob Dylan', 'The Times They Are a-Changin''', '0:10 (Opening Title Verse)', 10, 0, 'Bob_Dylan_mural'),
      (3, 'gaslight', null, 'Bob Dylan', 'A Hard Rain''s a-Gonna Fall', '0:12 (Opening Question Verse)', 12, 0, 'MacDougal_Street'),
      (4, 'bitter end', null, 'Bob Dylan', 'Mr. Tambourine Man', '0:08 (Opening Chorus Refrain)', 8, 0, 'The_Bitter_End'),
      (5, 'olympic studios', null, 'Led Zeppelin', 'Whole Lotta Love', '0:02 (Opening Guitar Riff)', 2, 0, 'Olympic_Studios'),
      (6, 'ashtabula|lonesome when you go', null, 'Bob Dylan', 'You''re Gonna Make Me Lonesome When You Go', '1:45 (Honolulu, San Francisco & Ashtabula Verse)', 105, 4, null),
      (7, 'standin.*corner|winslow', null, 'Eagles', 'Take It Easy', '0:51 (Winslow, Arizona Verse)', 51, 8, 'Standin''_on_the_Corner_Park'),
      (8, 'paramount ranch|desperado', null, 'Eagles', 'Desperado', '1:08 ("Wintertime" Chorus)', 68, 6, 'Paramount_Ranch'),
      (9, 'beverly hills|camarillo|todos santos|hotel california', null, 'Eagles', 'Hotel California', '0:53 (Opening Vocal Verse)', 53, 4, 'The_Beverly_Hills_Hotel'),
      (10, 'rooftop|savile row|apple corps', null, 'The Beatles', 'Don''t Let Me Down', '0:02 (Opening Chorus Hook)', 2, 0, '3_Savile_Row'),
      (11, 'royal albert|blackburn|lancashire', 'zeppelin', 'Led Zeppelin', 'Dazed and Confused', '0:45 (Main Riff)', 45, 4, 'Royal_Albert_Hall'),
      (12, 'royal albert|blackburn|lancashire', null, 'The Beatles', 'A Day in the Life', '3:18 ("Albert Hall" Verse)', 198, 5, 'Royal_Albert_Hall'),
      (13, 'grantchester|river cam', null, 'Pink Floyd', 'Grantchester Meadows', '1:05 (Opening Acoustic Verse)', 65, 12, 'Grantchester_Meadows'),
      (14, 'battersea', null, 'Pink Floyd', 'Pigs (Three Different Ones)', '1:02 (Opening Verse)', 62, 5, 'Battersea_Power_Station'),
      (15, 'abbey road', 'floyd', 'Pink Floyd', 'Time', '2:18 (Main Vocal Verse)', 138, 6, 'Abbey_Road_Studios'),
      (16, 'abbey road', null, 'The Beatles', 'Come Together', '0:14 (Opening Groove)', 14, 0, 'Abbey_Road'),
      (17, 'britannia row', null, 'Pink Floyd', 'Sheep', '1:35 (Main Synth & Vocal Entry)', 95, 5, 'Britannia_Row_Studios'),
      (18, 'bron-?y?r?-?aur|machynlleth|snowdonia', null, 'Led Zeppelin', 'Bron-Y-Aur Stomp', '0:18 (Acoustic Stomp Hook)', 18, 3, 'Bron-Yr-Aur'),
      (19, 'headley grange', null, 'Led Zeppelin', 'When the Levee Breaks', '0:00 (Bonham Stairwell Drum Intro)', 0, 0, 'Headley_Grange'),
      (20, 'physical graffiti|st\.?\s*mark', null, 'Led Zeppelin', 'Kashmir', '0:00 (Main Orchestral Riff)', 0, 0, 'Physical_Graffiti'),
      (21, 'delacroix', null, 'Bob Dylan', 'Tangled Up in Blue', '1:58 (Delacroix Fishing Boat Verse)', 118, 4, null),
      (22, 'montague', null, 'Bob Dylan', 'Tangled Up in Blue', '2:56 (Montague Street Basement Verse)', 176, 4, null),
      (23, 'deep ellum|dealey plaza|grassy knoll', null, 'Bob Dylan', 'Murder Most Foul', '0:42 (Dallas / Dealey Plaza Verse)', 42, 2, 'Dealey_Plaza'),
      (24, 'columbia records|studio a', null, 'Bob Dylan', 'Like a Rolling Stone', '1:05 ("How Does It Feel" Chorus)', 65, 5, 'Columbia_Records'),
      (25, 'freewheelin|jones st', null, 'Bob Dylan', 'Blowin'' in the Wind', '0:08 (Opening Verse)', 8, 0, 'The_Freewheelin''_Bob_Dylan'),
      (26, 'bringing it all back home|byrdcliffe', null, 'Bob Dylan', 'Subterranean Homesick Blues', '0:06 (Opening Rapid-Fire Verse)', 6, 0, 'Bringing_It_All_Back_Home'),
      (27, 'highway 61|gramercy', null, 'Bob Dylan', 'Highway 61 Revisited', '0:12 (Siren Whistle & Opening Verse)', 12, 2, 'Highway_61_Revisited'),
      (28, 'blonde on blonde|14th st', null, 'Bob Dylan', 'Visions of Johanna', '0:18 (Opening Verse)', 18, 2, 'Blonde_on_Blonde'),
      (29, 'john wesley harding', null, 'Bob Dylan', 'All Along the Watchtower', '0:15 (Opening Verse)', 15, 0, 'John_Wesley_Harding'),
      (30, 'nashville skyline|music square', null, 'Bob Dylan', 'Lay Lady Lay', '0:16 (Opening Refrain)', 16, 0, 'Nashville_Skyline'),
      (31, 'cafe wha', null, 'Bob Dylan', 'Talkin'' New York', '0:15 (Greenwich Village Arrival Verse)', 15, 0, 'MacDougal_Street'),
      (32, 'chelsea hotel|hotel chelsea', null, 'Bob Dylan', 'Sara', '3:35 (Chelsea Hotel Verse)', 215, 4, 'Hotel_Chelsea'),
      (33, 'gerde|folk city', null, 'Bob Dylan', 'Blowin'' in the Wind', '0:08 (Debuted Live at Gerde’s in 1962)', 8, 0, 'MacDougal_Street'),
      (34, 'penny lane', null, 'The Beatles', 'Penny Lane', '0:04 (Penny Lane Verse)', 4, 0, 'Penny_Lane'),
      (35, 'strawberry field', null, 'The Beatles', 'Strawberry Fields Forever', '0:12 (Chorus Refrain)', 12, 0, 'Strawberry_Field'),
      (36, 'cavern club', null, 'The Beatles', 'I Saw Her Standing There', '0:03 ("1-2-3-4!" Intro)', 3, 0, 'The_Cavern_Club'),
      (37, 'bishopsgate|mr\.?\s*kite', null, 'The Beatles', 'Being for the Benefit of Mr. Kite!', '0:22 (Bishopsgate Verse)', 22, 0, null),
      (38, 'troubadour', null, 'Eagles', 'Peaceful Easy Feeling', '0:18 (Opening Verse)', 18, 3, 'Troubadour_(West_Hollywood,_California)'),
      (39, 'ufo club|roundhouse', null, 'Pink Floyd', 'Astronomy Domine', '0:28 (Opening Vocal)', 28, 4, 'Roundhouse_(venue)'),
      (40, 'warner bros|wish you were here', null, 'Pink Floyd', 'Wish You Were Here', '1:18 (Opening Vocal Verse)', 78, 5, 'Wish_You_Were_Here_(Pink_Floyd_album)'),
      (41, '', 'dylan', 'Bob Dylan', 'Like a Rolling Stone', '1:05 (Chorus Hook)', 65, 4, 'Bob_Dylan'),
      (42, '', 'zeppelin', 'Led Zeppelin', 'Whole Lotta Love', '0:02 (Main Riff)', 2, 0, 'Led_Zeppelin'),
      (43, '', 'beatles', 'The Beatles', 'In My Life', '0:10 (Opening Verse)', 10, 0, 'The_Beatles'),
      (44, '', 'eagles', 'Eagles', 'Take It Easy', '0:13 (Opening Verse)', 13, 4, 'Eagles_(band)'),
      (45, '', 'floyd', 'Pink Floyd', 'Wish You Were Here', '1:18 (Opening Verse)', 78, 5, 'Pink_Floyd')
  ),
  matched as (
    select distinct on (p.id) p.id, r.*
    from public.pins p
    join rules r
      on concat_ws(' ', p.title, p.song_title, p.lyric_quote) ~* r.pattern
     and (r.when_artist is null or coalesce(p.artist, p.artist_name) ilike '%' || r.when_artist || '%')
    order by p.id, r.ord
  )
  update public.pins p
  set artist = coalesce(nullif(trim(p.artist), ''), m.artist),
      song_title = coalesce(nullif(trim(p.song_title), ''), m.song),
      exact_verse_timestamp = m.verse_timestamp,
      exact_verse_seconds = m.verse_seconds,
      preview_seek_seconds = m.seek_seconds,
      wiki_slug = m.wiki_slug
  from matched m
  where p.id = m.id
    and lower(coalesce(nullif(trim(p.song_title), ''), m.song)) = lower(m.song);

  -- Categories, lowest priority first so the later updates win.
  update public.pins set category = 'LYRIC_MENTION'
  where title ~* 'delacroix|deep ellum|dealey plaza|grassy knoll|montague|penny lane|strawberry field|blackburn|albert hall|winslow|standin.*corner|ashtabula|bishopsgate'
    and category::text not ilike '%MURAL%';
  update public.pins set category = 'ALBUM_COVER'
  where title ~* 'giant''?s causeway|houses of the holy|freewheelin|physical graffiti|st\.?\s*mark|battersea|paramount ranch|bringing it all back home|gramercy|blonde on blonde|nashville skyline|wesley harding';
  update public.pins set category = 'TRIBUTE_MURAL'
  where title ~* 'kobra|mural';
  update public.pins set category = 'HISTORIC_VENUE'
  where title ~* 'britannia row|headley grange|columbia records|studio a|olympic studios|trident studios|gaslight|bitter end|cafe wha|gerde|cavern club|troubadour|ufo club|roundhouse'
     or (title ~* 'abbey road' and coalesce(artist, artist_name) ilike '%floyd%');

  -- The pins that were hardcoded in the frontend. The staging table copies its column
  -- types from pins, so enum columns such as category accept these values, and an
  -- invalid value fails here and rolls everything back.
  create temp table new_pins on commit drop as
  select
    title, artist, category, lat, lng, site_status, business_status, lore, song_title,
    release_year, scene_tags, search_query,
    exact_verse_timestamp, exact_verse_seconds, preview_seek_seconds, wiki_slug
  from public.pins
  with no data;

  insert into new_pins values
      ('Bringing It All Back Home — Album Cover House', 'Bob Dylan', 'ALBUM_COVER', 42.0494, -74.1322, 'LANDMARK_OR_PRIVATE', 'HISTORIC_SITE', 'Shot by photographer Daniel Kramer at manager Albert Grossman’s stately home in Woodstock, NY. The staging surrounds Dylan and Grossman’s wife Sally with cultural artifacts—LP sleeves, magazines, and Dylan’s cat—marking the moment he plugged in and left acoustic orthodoxy behind.', 'Subterranean Homesick Blues', 1965, array['GREENWICH_VILLAGE']::text[], 'Upper Byrdcliffe Rd, Woodstock, NY', '0:06 (Opening Rapid-Fire Verse)', 6, 0, 'Bringing_It_All_Back_Home'),
      ('Highway 61 Revisited — Album Cover Steps (Gramercy Park)', 'Bob Dylan', 'ALBUM_COVER', 40.7376, -73.9875, 'LANDMARK_OR_PRIVATE', 'OPERATIONAL', 'Photographed by Daniel Kramer on the brownstone stoop of 4 Gramercy Park West in Manhattan. Dylan scowls into the lens wearing his blue Triumph motorcycle T-shirt while friend Bob Neuwirth stands out of focus behind him holding a camera.', 'Highway 61 Revisited', 1965, array['GREENWICH_VILLAGE']::text[], '4 Gramercy Park West, New York, NY', '0:12 (Siren Whistle & Opening Verse)', 12, 2, 'Highway_61_Revisited'),
      ('Blonde on Blonde — Album Cover Location (Meatpacking District)', 'Bob Dylan', 'ALBUM_COVER', 40.7421, -74.0079, 'INTACT_PUBLIC', 'OPERATIONAL', 'Jerry Schatzberg shot this famously blurred double-LP gatefold portrait outside a brick warehouse at West 14th Street and Ninth Avenue on a freezing February morning in 1966. Both Schatzberg and Dylan were shivering so hard in the wind that the resulting motion blur became rock history.', 'Visions of Johanna', 1966, array['GREENWICH_VILLAGE']::text[], 'W 14th St & 9th Ave, New York, NY', '0:18 (Opening Verse)', 18, 2, 'Blonde_on_Blonde'),
      ('John Wesley Harding — Album Cover Woods', 'Bob Dylan', 'ALBUM_COVER', 42.0409, -74.1182, 'LANDMARK_OR_PRIVATE', 'HISTORIC_SITE', 'Taken in the woods of Woodstock, NY after Dylan’s 1966 motorcycle crash forced him into seclusion. Photographer John Berg captured Dylan in a weathered coat flanked by visiting Bengali baul musicians Purna Das and Luxman Das alongside local carpenter Charlie Joy.', 'All Along the Watchtower', 1967, array['GREENWICH_VILLAGE']::text[], 'Woodstock, NY', '0:15 (Opening Verse)', 15, 0, 'John_Wesley_Harding'),
      ('Nashville Skyline — Album Cover Exterior (Columbia Studio B)', 'Bob Dylan', 'ALBUM_COVER', 36.1498, -86.7932, 'INTACT_PUBLIC', 'OPERATIONAL', 'Elliott Landy snapped Dylan smiling and tipping his hat outside Columbia’s Historic Studio B on Nashville’s Music Row in February 1969, signaling his warm country-crooner transformation and his historic duet sessions with Johnny Cash.', 'Lay Lady Lay', 1969, array[]::text[], '34 Music Square E, Nashville, TN', '0:16 (Opening Refrain)', 16, 0, 'Nashville_Skyline'),
      ('Ashtabula, Ohio ("You''re Gonna Make Me Lonesome When You Go")', 'Bob Dylan', 'LYRIC_MENTION', 41.865, -80.7898, 'INTACT_PUBLIC', 'OPERATIONAL', 'Immortalized on 1975’s Blood on the Tracks in "You’re Gonna Make Me Lonesome When You Go." Written as Dylan’s marriage was fracturing, the lyric nods to this Lake Erie port town in northeastern Ohio alongside Honolulu and San Francisco as places the narrator will look for his departing lover.', 'You''re Gonna Make Me Lonesome When You Go', 1975, array[]::text[], 'Ashtabula, OH', '1:45 (Honolulu, San Francisco & Ashtabula Verse)', 105, 4, null),
      ('Bishopsgate, London ("Being for the Benefit of Mr. Kite!")', 'The Beatles', 'LYRIC_MENTION', 51.5165, -0.0803, 'INTACT_PUBLIC', 'OPERATIONAL', 'While filming a promotional clip in Kent in January 1967, John Lennon bought an 1843 Pablo Fanque circus poster at an antique shop. He adapted the poster’s billing—including the Hendersons’ somersaults promised at Bishopsgate—into the swirling carnival centerpiece of Sgt. Pepper.', 'Being for the Benefit of Mr. Kite!', 1967, array['SWINGING_LONDON']::text[], 'Bishopsgate, London, UK', '0:22 (Bishopsgate Verse)', 22, 0, null);

  -- Skipped when pins already has the same artist + title, or the same song within
  -- 250 m (latitude and longitude). lyric_quote gets the lore text too, which is
  -- where the previous frontend reads it.
  insert into public.pins (
    title, artist, category, lat, lng, site_status, business_status, lore, song_title,
    release_year, scene_tags, search_query,
    exact_verse_timestamp, exact_verse_seconds, preview_seek_seconds, wiki_slug, lyric_quote
  )
  select v.*, v.lore
  from new_pins v
  where not exists (
    select 1 from public.pins p
    where (lower(trim(p.title)) = lower(v.title)
           and lower(coalesce(p.artist, p.artist_name)) = lower(v.artist))
       or (lower(p.song_title) = lower(v.song_title)
           and sqrt(
             power((p.lat - v.lat) * 111320, 2)
             + power((p.lng - v.lng) * 111320 * cos(radians(v.lat)), 2)
           ) < 250)
  );
end
$migration$;

-- -------------------------------------------------------------- Part 2: access

alter table public.pins enable row level security;
alter table public.pending_pins enable row level security;

-- Policies left over from before RLS was on would become active now, so remove them all.
do $policies$
declare
  old record;
begin
  for old in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('pins', 'pending_pins')
  loop
    execute format('drop policy %I on public.%I', old.policyname, old.tablename);
  end loop;
end
$policies$;

-- Realtime sends INSERT events to anonymous visitors only when all three hold:
-- a SELECT grant, a SELECT policy, and membership of supabase_realtime.
revoke all on public.pins from public, anon, authenticated;
grant select on public.pins to anon, authenticated;
create policy "Anyone can read pins" on public.pins
  for select to anon, authenticated using (true);

-- pending_pins: no grants and no policies, so only the service role can reach it.
revoke all on public.pending_pins from public, anon, authenticated;

grant all on public.pins, public.pending_pins to service_role;

do $realtime$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pins'
  ) then
    alter publication supabase_realtime add table public.pins;
  end if;
  -- Realtime cannot apply RLS to DELETE events, so the private queue must not be published.
  if exists (
    select 1 from pg_publication_rel pr join pg_publication pub on pub.oid = pr.prpubid
    where pub.pubname = 'supabase_realtime' and pr.prrelid = 'public.pending_pins'::regclass
  ) then
    alter publication supabase_realtime drop table public.pending_pins;
  end if;
end
$realtime$;

notify pgrst, 'reload schema';

commit;
