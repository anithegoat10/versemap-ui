import type { NormalizedPin, SongResolution } from './types';

export const SUPPLEMENTAL_VERIFIED_PINS: NormalizedPin[] = [
  {
    id: 'dylan-cover-2',
    title: 'Bringing It All Back Home — Album Cover House',
    artist: 'Bob Dylan',
    category: 'ALBUM_COVER',
    lat: 42.0494,
    lng: -74.1322,
    placeId: '',
    siteStatus: 'LANDMARK_OR_PRIVATE',
    businessStatus: 'HISTORIC_SITE',
    lyricOrContext:
      'Shot by photographer Daniel Kramer at manager Albert Grossman’s stately home in Woodstock, NY. The staging surrounds Dylan and Grossman’s wife Sally with cultural artifacts—LP sleeves, magazines, and Dylan’s cat—marking the moment he plugged in and left acoustic orthodoxy behind.',
    songOrAlbum: 'Subterranean Homesick Blues',
    releaseYear: 1965,
    sceneTags: ['GREENWICH_VILLAGE'],
    rawQuery: 'Upper Byrdcliffe Rd, Woodstock, NY',
    image_url: null,
    audio_preview_url: null,
    wikiSlug: 'Bringing_It_All_Back_Home',
  },
  {
    id: 'dylan-cover-3',
    title: 'Highway 61 Revisited — Album Cover Steps (Gramercy Park)',
    artist: 'Bob Dylan',
    category: 'ALBUM_COVER',
    lat: 40.7376,
    lng: -73.9875,
    placeId: '',
    siteStatus: 'LANDMARK_OR_PRIVATE',
    businessStatus: 'INTACT_PUBLIC',
    lyricOrContext:
      'Photographed by Daniel Kramer on the brownstone stoop of 4 Gramercy Park West in Manhattan. Dylan scowls into the lens wearing his blue Triumph motorcycle T-shirt while friend Bob Neuwirth stands out of focus behind him holding a camera.',
    songOrAlbum: 'Highway 61 Revisited',
    releaseYear: 1965,
    sceneTags: ['GREENWICH_VILLAGE'],
    rawQuery: '4 Gramercy Park West, New York, NY',
    image_url: null,
    audio_preview_url: null,
    wikiSlug: 'Highway_61_Revisited',
  },
  {
    id: 'dylan-cover-4',
    title: 'Blonde on Blonde — Album Cover Location (Meatpacking District)',
    artist: 'Bob Dylan',
    category: 'ALBUM_COVER',
    lat: 40.7421,
    lng: -74.0079,
    placeId: '',
    siteStatus: 'INTACT_PUBLIC',
    businessStatus: 'INTACT_PUBLIC',
    lyricOrContext:
      'Jerry Schatzberg shot this famously blurred double-LP gatefold portrait outside a brick warehouse at West 14th Street and Ninth Avenue on a freezing February morning in 1966. Both Schatzberg and Dylan were shivering so hard in the wind that the resulting motion blur became rock history.',
    songOrAlbum: 'Visions of Johanna',
    releaseYear: 1966,
    sceneTags: ['GREENWICH_VILLAGE'],
    rawQuery: 'W 14th St & 9th Ave, New York, NY',
    image_url: null,
    audio_preview_url: null,
    wikiSlug: 'Blonde_on_Blonde',
  },
  {
    id: 'dylan-cover-5',
    title: 'John Wesley Harding — Album Cover Woods',
    artist: 'Bob Dylan',
    category: 'ALBUM_COVER',
    lat: 42.0409,
    lng: -74.1182,
    placeId: '',
    siteStatus: 'LANDMARK_OR_PRIVATE',
    businessStatus: 'HISTORIC_SITE',
    lyricOrContext:
      'Taken in the woods of Woodstock, NY after Dylan’s 1966 motorcycle crash forced him into seclusion. Photographer John Berg captured Dylan in a weathered coat flanked by visiting Bengali baul musicians Purna Das and Luxman Das alongside local carpenter Charlie Joy.',
    songOrAlbum: 'All Along the Watchtower',
    releaseYear: 1967,
    sceneTags: ['GREENWICH_VILLAGE'],
    rawQuery: 'Woodstock, NY',
    image_url: null,
    audio_preview_url: null,
    wikiSlug: 'John_Wesley_Harding',
  },
  {
    id: 'dylan-cover-6',
    title: 'Nashville Skyline — Album Cover Exterior (Columbia Studio B)',
    artist: 'Bob Dylan',
    category: 'ALBUM_COVER',
    lat: 36.1498,
    lng: -86.7932,
    placeId: '',
    siteStatus: 'INTACT_PUBLIC',
    businessStatus: 'OPERATIONAL',
    lyricOrContext:
      'Elliott Landy snapped Dylan smiling and tipping his hat outside Columbia’s Historic Studio B on Nashville’s Music Row in February 1969, signaling his warm country-crooner transformation and his historic duet sessions with Johnny Cash.',
    songOrAlbum: 'Lay Lady Lay',
    releaseYear: 1969,
    sceneTags: [],
    rawQuery: '34 Music Square E, Nashville, TN',
    image_url: null,
    audio_preview_url: null,
    wikiSlug: 'Nashville_Skyline',
  },
  {
    id: 'lyric-ashtabula',
    title: 'Ashtabula, Ohio ("You\'re Gonna Make Me Lonesome When You Go")',
    artist: 'Bob Dylan',
    category: 'LYRIC_MENTION',
    lat: 41.865,
    lng: -80.7898,
    placeId: '',
    siteStatus: 'INTACT_PUBLIC',
    businessStatus: 'INTACT_PUBLIC',
    lyricOrContext:
      'Immortalized on 1975’s Blood on the Tracks in "You’re Gonna Make Me Lonesome When You Go." Written as Dylan’s marriage was fracturing, the lyric nods to this Lake Erie port town in northeastern Ohio alongside Honolulu and San Francisco as places the narrator will look for his departing lover.',
    songOrAlbum: "You're Gonna Make Me Lonesome When You Go",
    releaseYear: 1975,
    sceneTags: [],
    rawQuery: 'Ashtabula, OH',
    image_url: null,
    audio_preview_url: null,
  },
  {
    id: 'lyric-bishopsgate',
    title: 'Bishopsgate, London ("Being for the Benefit of Mr. Kite!")',
    artist: 'The Beatles',
    category: 'LYRIC_MENTION',
    lat: 51.5165,
    lng: -0.0803,
    placeId: '',
    siteStatus: 'INTACT_PUBLIC',
    businessStatus: 'INTACT_PUBLIC',
    lyricOrContext:
      'While filming a promotional clip in Kent in January 1967, John Lennon bought an 1843 Pablo Fanque circus poster at an antique shop. He adapted the poster’s billing—including the Hendersons’ somersaults promised at Bishopsgate—into the swirling carnival centerpiece of Sgt. Pepper.',
    songOrAlbum: 'Being for the Benefit of Mr. Kite!',
    releaseYear: 1967,
    sceneTags: ['SWINGING_LONDON'],
    rawQuery: 'Bishopsgate, London, UK',
    image_url: null,
    audio_preview_url: null,
  },
];

export async function fetchItunesFallback(
  artist: string,
  song: string
): Promise<{ img: string | null; audio: string | null }> {
  try {
    const query = encodeURIComponent(`${artist} ${song}`);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${query}&media=music&entity=song&limit=5`
    );
    if (res.ok) {
      const json = await res.json();
      const results = json.results || [];
      for (let i = 0; i < results.length; i = i + 1) {
        if (results[i].previewUrl) {
          const thumb = results[i].artworkUrl100 || null;
          const hiRes = thumb ? thumb.replace('100x100bb', '600x600bb') : null;
          return { img: hiRes, audio: results[i].previewUrl };
        }
      }
    }
  } catch (e) {
    // Silent catch for background fetch
  }
  return { img: null, audio: null };
}

function normalizeAndFixCategory(
  title: string,
  rawCategory: string,
  artist: string
): string {
  const lowerTitle = title.toLowerCase();
  const upperCat = (rawCategory || '').toUpperCase();

  if (lowerTitle.includes('abbey road') && artist.toLowerCase().includes('floyd')) {
    return 'HISTORIC_VENUE';
  }

  if (
    /britannia row|headley grange|columbia records|studio a|olympic studios|trident studios|gaslight|bitter end|cafe wha|gerde|cavern club|troubadour|ufo club|roundhouse/i.test(
      lowerTitle
    )
  ) {
    return 'HISTORIC_VENUE';
  }

  if (/kobra|mural/i.test(lowerTitle)) {
    return 'TRIBUTE_MURAL';
  }

  if (
    /giant'?s causeway|houses of the holy|freewheelin|physical graffiti|st\.?\s*mark|battersea|paramount ranch|bringing it all back home|gramercy|blonde on blonde|nashville skyline|wesley harding/i.test(
      lowerTitle
    )
  ) {
    return 'ALBUM_COVER';
  }

  if (
    /delacroix|deep ellum|dealey plaza|grassy knoll|montague|penny lane|strawberry field|blackburn|albert hall|winslow|standin.*corner|ashtabula|bishopsgate/i.test(
      lowerTitle
    ) &&
    !upperCat.includes('MURAL')
  ) {
    return 'LYRIC_MENTION';
  }

  if (upperCat.includes('LYRIC')) return 'LYRIC_MENTION';
  if (upperCat.includes('COVER') || upperCat.includes('ALBUM')) return 'ALBUM_COVER';
  if (upperCat.includes('TRIBUTE') || upperCat.includes('MURAL')) return 'TRIBUTE_MURAL';
  return 'HISTORIC_VENUE';
}

export function resolvePinLore(pin: NormalizedPin): string {
  const text = `${pin.title} ${pin.songOrAlbum}`.toLowerCase();
  const artistLower = pin.artist.toLowerCase();

  if (/giant'?s causeway|houses of the holy/i.test(text)) {
    return 'The striking hexagonal basalt columns of the Giant’s Causeway in Northern Ireland provided the otherworldly landscape for Led Zeppelin’s 1973 album Houses of the Holy. Photographer Aubrey Powell shot black-and-white photos of two children climbing the ancient stones, later tinting them by hand to create the surreal, glowing collage.';
  }
  if (/kobra|mural|hennepin|minneapolis/i.test(text)) {
    return 'Towering 150 feet above Hennepin Avenue in downtown Minneapolis, Brazilian street artist Eduardo Kobra painted this kaleidoscope mural in 2015 to honor Minnesota’s native son. It depicts three distinct eras of Dylan’s life framed by a nod to his 1964 anthem "The Times They Are a-Changin’."';
  }
  if (/gaslight/i.test(text)) {
    return 'A subterranean poetry and folk basket-house at 116 MacDougal Street where Bob Dylan honed his early Greenwich Village persona between 1961 and 1962. On this cramped basement stage in September 1962, Dylan debuted "A Hard Rain’s a-Gonna Fall" weeks before the Cuban Missile Crisis.';
  }
  if (/bitter end/i.test(text)) {
    return 'Opened in 1961 at 147 Bleecker Street, New York’s oldest continuously operating rock and folk club served as a central hangout for Bob Dylan during the mid-1960s folk-rock boom and later hosted his legendary 1975 Rolling Thunder Revue rehearsals.';
  }
  if (/olympic studios/i.test(text)) {
    return 'Located in Barnes, southwest London, Olympic Studios was the sonic laboratory where Jimmy Page and engineer Eddie Kramer crafted textures for every Led Zeppelin studio album from their 1968 debut through Physical Graffiti, including the swirling stereo breakdown of "Whole Lotta Love."';
  }
  if (/ashtabula/i.test(text)) {
    return 'Immortalized on 1975’s Blood on the Tracks in "You’re Gonna Make Me Lonesome When You Go." Written as Dylan’s marriage was fracturing, the lyric nods to this Lake Erie port town in northeastern Ohio alongside Honolulu and San Francisco as places the narrator will look for his departing lover.';
  }
  if (/standin.*corner|winslow/i.test(text)) {
    return 'Born from Jackson Browne and Glenn Frey’s 1972 road anthem "Take It Easy." Browne’s car broke down in Winslow, Arizona on Route 66 during a trip to Sedona, inspiring the famous verse about idling on a street corner in Winslow watching a woman in a flatbed Ford slow down to take a look.';
  }
  if (/paramount ranch/i.test(text)) {
    return 'Nestled in the Santa Monica Mountains, this historic Western movie town served as the backdrop for photographer Henry Diltz’s 1973 Desperado album shoot, where the Eagles posed dressed as the Dalton Gang tied up after a frontier shootout.';
  }
  if (/beverly hills|hotel california/i.test(text)) {
    return 'Photographer David Alexander shot the sunset facade of the Beverly Hills Hotel at 9641 Sunset Boulevard from a cherry picker for the 1976 Hotel California sleeve—turning the pink Mission Revival landmark into an enduring symbol of Southern California excess and allure.';
  }
  if (/rooftop|savile row|apple corps/i.test(text)) {
    return 'On January 30, 1969, The Beatles climbed onto the roof of their Apple Corps headquarters at 3 Savile Row with Billy Preston for an unannounced 42-minute lunchtime set—their final public performance together, anchored by a raw rendition of "Don’t Let Me Down" before the Metropolitan Police pulled the plug.';
  }
  if (/royal albert|blackburn/i.test(text)) {
    if (artistLower.includes('zeppelin')) {
      return 'On January 9, 1970—Jimmy Page’s 26th birthday—Led Zeppelin delivered one of the most ferocious live performances of their career at London’s Royal Albert Hall, cementing their transition from blues-rock upstarts to stadium titans.';
    }
    return 'Referenced in the climactic final verse of 1967’s "A Day in the Life." John Lennon drew inspiration from a Daily Mail snippet about 4,000 potholes in Blackburn, Lancashire, joking that the holes were enough to fill the cavernous Victorian dome of the Royal Albert Hall.';
  }
  if (/grantchester/i.test(text)) {
    return 'A pastoral stretch of flood meadows along the River Cam just outside Cambridge where Pink Floyd’s Roger Waters and David Gilmour spent their youth. Waters wrote "Grantchester Meadows" for 1969’s Ummagumma as a nostalgic daydream of lazy summer afternoons by the water.';
  }
  if (/battersea/i.test(text)) {
    return 'Conceived by Roger Waters for Pink Floyd’s 1977 Animals cover, a 40-foot inflatable pig named Algie was tethered between the southern chimneys of this decommissioned London coal power station. On the second day of the shoot, Algie snapped its moorings and drifted into the Heathrow flight path.';
  }
  if (/abbey road/i.test(text)) {
    if (artistLower.includes('floyd')) {
      return 'Inside Studio Two and Studio Three at EMI’s Abbey Road Studios, Pink Floyd recorded their defining masterpieces from The Piper at the Gates of Dawn (while The Beatles recorded Sgt. Pepper down the hall) through 1973’s The Dark Side of the Moon and 1975’s Wish You Were Here.';
    }
    return 'On August 8, 1969, photographer Iain Macmillan balanced on a stepladder in the middle of Abbey Road outside EMI Studios for ten minutes while a policeman held back London traffic, capturing six frames of The Beatles striding across the zebra crossing.';
  }
  if (/britannia row/i.test(text)) {
    return 'Built by Pink Floyd in a converted three-story Methodist church at 35 Britannia Row in Islington after their Dark Side of the Moon tour. Here the band self-produced 1977’s Animals and recorded core sections of 1979’s The Wall.';
  }
  if (/bron-?y?r?-?aur/i.test(text)) {
    return 'An 18th-century stone cottage overlooking the Dyfi Valley in Snowdonia, Wales with no running water or electricity. In 1970, Robert Plant and Jimmy Page retreated here after a grueling US tour, writing acoustic pieces including the gentle instrumental "Bron-Yr-Aur" and the foot-stomping "Bron-Y-Aur Stomp."';
  }
  if (/headley grange/i.test(text)) {
    return 'A damp former poorhouse in Hampshire where Led Zeppelin rehearsed and recorded using the Rolling Stones Mobile Studio. By placing microphones up the three-story central stairwell while John Bonham played at the bottom, engineer Andy Johns captured the thunderous drum sound of "When the Levee Breaks."';
  }
  if (/physical graffiti|st\.?\s*mark/i.test(text)) {
    return 'Designer Peter Corriston photographed the twin 19th-century tenement buildings at 96 and 98 St. Mark’s Place in Manhattan’s East Village for Led Zeppelin’s 1975 Physical Graffiti die-cut sleeve, slicing out the top floor in the artwork so the building fit a square LP jacket.';
  }
  if (/delacroix/i.test(text)) {
    return 'Referenced in Bob Dylan’s 1975 storytelling masterpiece "Tangled Up in Blue." In the song’s third verse, the narrator drifts down to New Orleans and takes a job on a fishing boat just outside of Delacroix, a remote Isleño fishing community in St. Bernard Parish.';
  }
  if (/montague/i.test(text)) {
    return 'Situated in Brooklyn Heights, Montague Street provides the setting for the pivotal basement apartment scene in "Tangled Up in Blue," where the narrator recalls living in a Montague Street brownstone while music echoed from a nearby cafe.';
  }
  if (/deep ellum/i.test(text)) {
    return 'Founded in the late 19th century as a hub for Texas blues legends like Blind Lemon Jefferson and Lead Belly, this historic Dallas entertainment district is evoked in Bob Dylan’s 17-minute historical elegy "Murder Most Foul."';
  }
  if (/dealey plaza|grassy knoll/i.test(text)) {
    return 'The Dallas National Historic Landmark where President John F. Kennedy was assassinated on November 22, 1963—serving as the haunting geographical and spiritual anchor of Bob Dylan’s 2020 epic "Murder Most Foul."';
  }
  if (/columbia records|studio a/i.test(text)) {
    return 'Located at 799 Seventh Avenue in Manhattan, Columbia’s legendary Studio A is where Bob Dylan recorded his first six albums and where, in June 1965, session rookie Al Kooper improvised the swirling Hammond organ riff on "Like a Rolling Stone."';
  }
  if (/freewheelin|jones st/i.test(text)) {
    return 'In February 1963, CBS photographer Don Hunstein captured a 21-year-old Bob Dylan and his girlfriend Suze Rotolo huddling together in the slush down Jones Street just off West 4th Street in Greenwich Village—just steps from the couple’s fourth-floor walk-up apartment.';
  }
  if (/cafe wha/i.test(text)) {
    return 'After arriving in New York City in a snowstorm on January 24, 1961, a 19-year-old Bob Dylan walked straight into this MacDougal Street club and asked to play harmonica behind folk singer Fred Neil—an arrival he chronicled in "Talkin’ New York."';
  }
  if (/gerde|folk city/i.test(text)) {
    return 'Formerly located at 11 West 4th Street, Gerde’s Folk City gave Bob Dylan his first paid New York gig in April 1961 opening for John Lee Hooker, and hosted the first public performance of "Blowin’ in the Wind" in April 1962.';
  }
  if (/chelsea hotel|hotel chelsea/i.test(text)) {
    return 'The Victorian Gothic sanctuary at 222 West 23rd Street where Bob Dylan lived in Room 211 during the mid-1960s. In 1976’s "Sara," Dylan looks back nostalgically at staying up for days inside the Chelsea Hotel writing "Sad Eyed Lady of the Lowlands."';
  }
  if (/penny lane/i.test(text)) {
    return 'A bustling south Liverpool street and bus terminus where John Lennon and Paul McCartney met to catch buses into the city center as teenagers. McCartney’s 1967 single paints a vivid portrait of its barber shop, shelter in the middle of the roundabout, and fire station.';
  }
  if (/strawberry field/i.test(text)) {
    return 'A Salvation Army children’s home in Woolton, Liverpool just around the corner from John Lennon’s childhood home at Mendips. Young John used to hop the wall to play in its wooded grounds and hear the Salvation Army brass band, inspiring his 1967 psychedelic masterpiece.';
  }
  if (/cavern club/i.test(text)) {
    return 'A sweaty brick-vaulted cellar at 10 Mathew Street in Liverpool where The Beatles played 292 gigs between 1961 and 1963, catching the attention of manager Brian Epstein on November 9, 1961.';
  }
  if (/troubadour/i.test(text)) {
    return 'At 9081 Santa Monica Boulevard in West Hollywood, the Troubadour bar was the birthplace of 1970s California country-rock where Glenn Frey and Don Henley first met in 1970 while hanging out among Jackson Browne, Linda Ronstadt, and J.D. Souther.';
  }

  return pin.lyricOrContext;
}

export function resolvePinTrack(pin: NormalizedPin): SongResolution {
  const text = `${pin.title} ${pin.songOrAlbum} ${pin.lyricOrContext}`.toLowerCase();
  const artistLower = pin.artist.toLowerCase();

  if (/giant'?s causeway|houses of the holy/i.test(text)) {
    return {
      artist: 'Led Zeppelin',
      song: 'Over the Hills and Far Away',
      album: 'Houses of the Holy',
      exactVerseTimestamp: '0:14 (Acoustic Intro Transition)',
      exactVerseSeconds: 14,
      previewSeekSeconds: 0,
      wikiSlug: "Giant's_Causeway",
    };
  }

  if (/kobra|mural|hennepin|minneapolis/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: "The Times They Are a-Changin'",
      album: "The Times They Are a-Changin'",
      exactVerseTimestamp: '0:10 (Opening Title Verse)',
      exactVerseSeconds: 10,
      previewSeekSeconds: 0,
      wikiSlug: 'Bob_Dylan_mural',
      defaultImageUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Bob_Dylan_Mural_by_Eduardo_Kobra.jpg/600px-Bob_Dylan_Mural_by_Eduardo_Kobra.jpg',
    };
  }

  if (/gaslight/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: "A Hard Rain's a-Gonna Fall",
      album: "The Freewheelin' Bob Dylan",
      exactVerseTimestamp: '0:12 (Opening Question Verse)',
      exactVerseSeconds: 12,
      previewSeekSeconds: 0,
      wikiSlug: 'MacDougal_Street',
      defaultImageUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/MacDougal_Street_Greenwich_Village.jpg/640px-MacDougal_Street_Greenwich_Village.jpg',
    };
  }

  if (/bitter end/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Mr. Tambourine Man',
      album: 'Bringing It All Back Home',
      exactVerseTimestamp: '0:08 (Opening Chorus Refrain)',
      exactVerseSeconds: 8,
      previewSeekSeconds: 0,
      wikiSlug: 'The_Bitter_End',
      defaultImageUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e5/The_Bitter_End_NYC.jpg/640px-The_Bitter_End_NYC.jpg',
    };
  }

  if (/olympic studios/i.test(text)) {
    return {
      artist: 'Led Zeppelin',
      song: 'Whole Lotta Love',
      album: 'Led Zeppelin II',
      exactVerseTimestamp: '0:02 (Opening Guitar Riff)',
      exactVerseSeconds: 2,
      previewSeekSeconds: 0,
      wikiSlug: 'Olympic_Studios',
      defaultImageUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/Olympic_Studios_Barnes.jpg/640px-Olympic_Studios_Barnes.jpg',
    };
  }

  if (/ashtabula|lonesome when you go/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: "You're Gonna Make Me Lonesome When You Go",
      album: 'Blood on the Tracks',
      exactVerseTimestamp: '1:45 (Honolulu, San Francisco & Ashtabula Verse)',
      exactVerseSeconds: 105,
      previewSeekSeconds: 4,
    };
  }

  if (/standin.*corner|winslow/i.test(text)) {
    return {
      artist: 'Eagles',
      song: 'Take It Easy',
      album: 'Eagles',
      exactVerseTimestamp: '0:51 (Winslow, Arizona Verse)',
      exactVerseSeconds: 51,
      previewSeekSeconds: 8,
      wikiSlug: "Standin'_on_the_Corner_Park",
    };
  }

  if (/paramount ranch|desperado/i.test(text)) {
    return {
      artist: 'Eagles',
      song: 'Desperado',
      album: 'Desperado',
      exactVerseTimestamp: '1:08 ("Wintertime" Chorus)',
      exactVerseSeconds: 68,
      previewSeekSeconds: 6,
      wikiSlug: 'Paramount_Ranch',
    };
  }

  if (/beverly hills|camarillo|todos santos|hotel california/i.test(text)) {
    return {
      artist: 'Eagles',
      song: 'Hotel California',
      album: 'Hotel California',
      exactVerseTimestamp: '0:53 (Opening Vocal Verse)',
      exactVerseSeconds: 53,
      previewSeekSeconds: 4,
      wikiSlug: 'The_Beverly_Hills_Hotel',
    };
  }

  if (/rooftop|savile row|apple corps/i.test(text)) {
    return {
      artist: 'The Beatles',
      song: "Don't Let Me Down",
      exactVerseTimestamp: '0:02 (Opening Chorus Hook)',
      exactVerseSeconds: 2,
      previewSeekSeconds: 0,
      wikiSlug: '3_Savile_Row',
    };
  }

  if (/royal albert|blackburn|lancashire/i.test(text)) {
    if (artistLower.includes('zeppelin')) {
      return {
        artist: 'Led Zeppelin',
        song: 'Dazed and Confused',
        exactVerseTimestamp: '0:45 (Main Riff)',
        exactVerseSeconds: 45,
        previewSeekSeconds: 4,
        wikiSlug: 'Royal_Albert_Hall',
      };
    }
    return {
      artist: 'The Beatles',
      song: 'A Day in the Life',
      album: "Sgt. Pepper's Lonely Hearts Club Band",
      exactVerseTimestamp: '3:18 ("Albert Hall" Verse)',
      exactVerseSeconds: 198,
      previewSeekSeconds: 5,
      wikiSlug: 'Royal_Albert_Hall',
    };
  }

  if (/grantchester|river cam/i.test(text)) {
    return {
      artist: 'Pink Floyd',
      song: 'Grantchester Meadows',
      album: 'Ummagumma',
      exactVerseTimestamp: '1:05 (Opening Acoustic Verse)',
      exactVerseSeconds: 65,
      previewSeekSeconds: 12,
      wikiSlug: 'Grantchester_Meadows',
    };
  }

  if (/battersea/i.test(text)) {
    return {
      artist: 'Pink Floyd',
      song: 'Pigs (Three Different Ones)',
      album: 'Animals',
      exactVerseTimestamp: '1:02 (Opening Verse)',
      exactVerseSeconds: 62,
      previewSeekSeconds: 5,
      wikiSlug: 'Battersea_Power_Station',
    };
  }

  if (/abbey road/i.test(text)) {
    if (artistLower.includes('floyd')) {
      return {
        artist: 'Pink Floyd',
        song: 'Time',
        album: 'The Dark Side of the Moon',
        exactVerseTimestamp: '2:18 (Main Vocal Verse)',
        exactVerseSeconds: 138,
        previewSeekSeconds: 6,
        wikiSlug: 'Abbey_Road_Studios',
      };
    }
    return {
      artist: 'The Beatles',
      song: 'Come Together',
      album: 'Abbey Road',
      exactVerseTimestamp: '0:14 (Opening Groove)',
      exactVerseSeconds: 14,
      previewSeekSeconds: 0,
      wikiSlug: 'Abbey_Road',
    };
  }

  if (/britannia row/i.test(text)) {
    return {
      artist: 'Pink Floyd',
      song: 'Sheep',
      album: 'Animals',
      exactVerseTimestamp: '1:35 (Main Synth & Vocal Entry)',
      exactVerseSeconds: 95,
      previewSeekSeconds: 5,
      wikiSlug: 'Britannia_Row_Studios',
    };
  }

  if (/bron-?y?r?-?aur|machynlleth|snowdonia/i.test(text)) {
    return {
      artist: 'Led Zeppelin',
      song: 'Bron-Y-Aur Stomp',
      album: 'Led Zeppelin III',
      exactVerseTimestamp: '0:18 (Acoustic Stomp Hook)',
      exactVerseSeconds: 18,
      previewSeekSeconds: 3,
      wikiSlug: 'Bron-Yr-Aur',
    };
  }

  if (/headley grange/i.test(text)) {
    return {
      artist: 'Led Zeppelin',
      song: 'When the Levee Breaks',
      album: 'Led Zeppelin IV',
      exactVerseTimestamp: '0:00 (Bonham Stairwell Drum Intro)',
      exactVerseSeconds: 0,
      previewSeekSeconds: 0,
      wikiSlug: 'Headley_Grange',
    };
  }

  if (/physical graffiti|st\.?\s*mark/i.test(text)) {
    return {
      artist: 'Led Zeppelin',
      song: 'Kashmir',
      album: 'Physical Graffiti',
      exactVerseTimestamp: '0:00 (Main Orchestral Riff)',
      exactVerseSeconds: 0,
      previewSeekSeconds: 0,
      wikiSlug: 'Physical_Graffiti',
    };
  }

  if (/delacroix/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Tangled Up in Blue',
      album: 'Blood on the Tracks',
      exactVerseTimestamp: '1:58 (Delacroix Fishing Boat Verse)',
      exactVerseSeconds: 118,
      previewSeekSeconds: 4,
    };
  }

  if (/montague/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Tangled Up in Blue',
      album: 'Blood on the Tracks',
      exactVerseTimestamp: '2:56 (Montague Street Basement Verse)',
      exactVerseSeconds: 176,
      previewSeekSeconds: 4,
    };
  }

  if (/deep ellum|dealey plaza|grassy knoll/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Murder Most Foul',
      album: 'Rough and Rowdy Ways',
      exactVerseTimestamp: '0:42 (Dallas / Dealey Plaza Verse)',
      exactVerseSeconds: 42,
      previewSeekSeconds: 2,
      wikiSlug: 'Dealey_Plaza',
    };
  }

  if (/columbia records|studio a/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Like a Rolling Stone',
      album: 'Highway 61 Revisited',
      exactVerseTimestamp: '1:05 ("How Does It Feel" Chorus)',
      exactVerseSeconds: 65,
      previewSeekSeconds: 5,
      wikiSlug: 'Columbia_Records',
    };
  }

  if (/freewheelin|jones st/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: "Blowin' in the Wind",
      album: "The Freewheelin' Bob Dylan",
      exactVerseTimestamp: '0:08 (Opening Verse)',
      exactVerseSeconds: 8,
      previewSeekSeconds: 0,
      wikiSlug: "The_Freewheelin'_Bob_Dylan",
    };
  }
  if (/bringing it all back home|byrdcliffe/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Subterranean Homesick Blues',
      album: 'Bringing It All Back Home',
      exactVerseTimestamp: '0:06 (Opening Rapid-Fire Verse)',
      exactVerseSeconds: 6,
      previewSeekSeconds: 0,
      wikiSlug: 'Bringing_It_All_Back_Home',
    };
  }
  if (/highway 61|gramercy/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Highway 61 Revisited',
      album: 'Highway 61 Revisited',
      exactVerseTimestamp: '0:12 (Siren Whistle & Opening Verse)',
      exactVerseSeconds: 12,
      previewSeekSeconds: 2,
      wikiSlug: 'Highway_61_Revisited',
    };
  }
  if (/blonde on blonde|14th st/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Visions of Johanna',
      album: 'Blonde on Blonde',
      exactVerseTimestamp: '0:18 (Opening Verse)',
      exactVerseSeconds: 18,
      previewSeekSeconds: 2,
      wikiSlug: 'Blonde_on_Blonde',
    };
  }
  if (/john wesley harding/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'All Along the Watchtower',
      album: 'John Wesley Harding',
      exactVerseTimestamp: '0:15 (Opening Verse)',
      exactVerseSeconds: 15,
      previewSeekSeconds: 0,
      wikiSlug: 'John_Wesley_Harding',
    };
  }
  if (/nashville skyline|music square/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Lay Lady Lay',
      album: 'Nashville Skyline',
      exactVerseTimestamp: '0:16 (Opening Refrain)',
      exactVerseSeconds: 16,
      previewSeekSeconds: 0,
      wikiSlug: 'Nashville_Skyline',
    };
  }

  if (/cafe wha/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: "Talkin' New York",
      album: 'Bob Dylan',
      exactVerseTimestamp: '0:15 (Greenwich Village Arrival Verse)',
      exactVerseSeconds: 15,
      previewSeekSeconds: 0,
      wikiSlug: 'MacDougal_Street',
    };
  }
  if (/chelsea hotel|hotel chelsea/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: 'Sara',
      album: 'Desire',
      exactVerseTimestamp: '3:35 (Chelsea Hotel Verse)',
      exactVerseSeconds: 215,
      previewSeekSeconds: 4,
      wikiSlug: 'Hotel_Chelsea',
    };
  }
  if (/gerde|folk city/i.test(text)) {
    return {
      artist: 'Bob Dylan',
      song: "Blowin' in the Wind",
      album: "The Freewheelin' Bob Dylan",
      exactVerseTimestamp: '0:08 (Debuted Live at Gerde’s in 1962)',
      exactVerseSeconds: 8,
      previewSeekSeconds: 0,
      wikiSlug: 'MacDougal_Street',
    };
  }
  if (/penny lane/i.test(text)) {
    return {
      artist: 'The Beatles',
      song: 'Penny Lane',
      exactVerseTimestamp: '0:04 (Penny Lane Verse)',
      exactVerseSeconds: 4,
      previewSeekSeconds: 0,
      wikiSlug: 'Penny_Lane',
    };
  }
  if (/strawberry field/i.test(text)) {
    return {
      artist: 'The Beatles',
      song: 'Strawberry Fields Forever',
      exactVerseTimestamp: '0:12 (Chorus Refrain)',
      exactVerseSeconds: 12,
      previewSeekSeconds: 0,
      wikiSlug: 'Strawberry_Field',
    };
  }
  if (/cavern club/i.test(text)) {
    return {
      artist: 'The Beatles',
      song: 'I Saw Her Standing There',
      exactVerseTimestamp: '0:03 ("1-2-3-4!" Intro)',
      exactVerseSeconds: 3,
      previewSeekSeconds: 0,
      wikiSlug: 'The_Cavern_Club',
    };
  }
  if (/bishopsgate|mr\.?\s*kite/i.test(text)) {
    return {
      artist: 'The Beatles',
      song: 'Being for the Benefit of Mr. Kite!',
      exactVerseTimestamp: '0:22 (Bishopsgate Verse)',
      exactVerseSeconds: 22,
      previewSeekSeconds: 0,
    };
  }
  if (/troubadour/i.test(text)) {
    return {
      artist: 'Eagles',
      song: 'Peaceful Easy Feeling',
      exactVerseTimestamp: '0:18 (Opening Verse)',
      exactVerseSeconds: 18,
      previewSeekSeconds: 3,
      wikiSlug: 'Troubadour_(West_Hollywood,_California)',
    };
  }
  if (/ufo club|roundhouse/i.test(text)) {
    return {
      artist: 'Pink Floyd',
      song: 'Astronomy Domine',
      exactVerseTimestamp: '0:28 (Opening Vocal)',
      exactVerseSeconds: 28,
      previewSeekSeconds: 4,
      wikiSlug: 'Roundhouse_(venue)',
    };
  }
  if (/warner bros|wish you were here/i.test(text)) {
    return {
      artist: 'Pink Floyd',
      song: 'Wish You Were Here',
      album: 'Wish You Were Here',
      exactVerseTimestamp: '1:18 (Opening Vocal Verse)',
      exactVerseSeconds: 78,
      previewSeekSeconds: 5,
      wikiSlug: 'Wish_You_Were_Here_(Pink_Floyd_album)',
    };
  }

  // Preserve database artist & song for newly harvested pins (e.g. Fleetwood Mac, Tom Petty)
  if (pin.songOrAlbum && pin.songOrAlbum.trim() !== '') {
    return {
      artist: pin.artist,
      song: pin.songOrAlbum,
      exactVerseTimestamp: '0:00 (Featured Track)',
      exactVerseSeconds: 0,
      previewSeekSeconds: 0,
    };
  }

  if (artistLower.includes('dylan')) {
    return {
      artist: 'Bob Dylan',
      song: 'Like a Rolling Stone',
      exactVerseTimestamp: '1:05 (Chorus Hook)',
      exactVerseSeconds: 65,
      previewSeekSeconds: 4,
      wikiSlug: 'Bob_Dylan',
    };
  }
  if (artistLower.includes('zeppelin')) {
    return {
      artist: 'Led Zeppelin',
      song: 'Whole Lotta Love',
      exactVerseTimestamp: '0:02 (Main Riff)',
      exactVerseSeconds: 2,
      previewSeekSeconds: 0,
      wikiSlug: 'Led_Zeppelin',
    };
  }
  if (artistLower.includes('beatles')) {
    return {
      artist: 'The Beatles',
      song: 'In My Life',
      exactVerseTimestamp: '0:10 (Opening Verse)',
      exactVerseSeconds: 10,
      previewSeekSeconds: 0,
      wikiSlug: 'The_Beatles',
    };
  }
  if (artistLower.includes('eagles')) {
    return {
      artist: 'Eagles',
      song: 'Take It Easy',
      exactVerseTimestamp: '0:13 (Opening Verse)',
      exactVerseSeconds: 13,
      previewSeekSeconds: 4,
      wikiSlug: 'Eagles_(band)',
    };
  }
  if (artistLower.includes('floyd')) {
    return {
      artist: 'Pink Floyd',
      song: 'Wish You Were Here',
      exactVerseTimestamp: '1:18 (Opening Verse)',
      exactVerseSeconds: 78,
      previewSeekSeconds: 5,
      wikiSlug: 'Pink_Floyd',
    };
  }

  return {
    artist: pin.artist || 'Classic Rock Artist',
    song: pin.songOrAlbum || pin.title,
    exactVerseTimestamp: '0:00 (Featured Track)',
    exactVerseSeconds: 0,
    previewSeekSeconds: 0,
  };
}

export function normalizeDatabaseRow(row: any, fallbackIdx: number): NormalizedPin {
  const lat = Number(row.lat ?? row.latitude);
  const lng = Number(row.lng ?? row.longitude);
  const rawTitle = String(row.title ?? row.location_name ?? 'Untitled Location').trim();
  const rawArtist = String(row.artist ?? row.artist_name ?? 'Classic Rock Artist').trim();
  const rawCategory = String(row.pin_type ?? row.category ?? 'HISTORIC_VENUE');

  const fixedCategory = normalizeAndFixCategory(rawTitle, rawCategory, rawArtist);

  const basePin: NormalizedPin = {
    id: row.id ?? fallbackIdx,
    title: rawTitle,
    artist: rawArtist,
    category: fixedCategory,
    lat: lat,
    lng: lng,
    placeId: row.google_place_id ?? row.place_id ?? '',
    siteStatus: row.site_status ?? '',
    businessStatus: row.business_status ?? row.live_status ?? '',
    lyricOrContext:
      row.lyric_quote ??
      row.historical_context ??
      row.context ??
      row.description ??
      row.lore ??
      'Verified historic music landmark and cultural touchstone.',
    songOrAlbum:
      row.song_title ??
      row.song_or_album ??
      row.album_title ??
      row.source_work ??
      row.song ??
      row.album ??
      '',
    releaseYear: row.release_year ? Number(row.release_year) : null,
    sceneTags: Array.isArray(row.scene_tags) ? row.scene_tags : [],
    rawQuery: row.search_query ?? row.query ?? row.address ?? '',
    image_url: row.image_url ? String(row.image_url) : null,
    audio_preview_url: row.audio_preview_url ? String(row.audio_preview_url) : null,
  };

  const resolved = resolvePinTrack(basePin);
  const enrichedLore = resolvePinLore(basePin);

  return {
    ...basePin,
    artist: resolved.artist || basePin.artist,
    songOrAlbum: resolved.song || basePin.songOrAlbum,
    lyricOrContext: enrichedLore,
    image_url: basePin.image_url || resolved.defaultImageUrl || null,
    exactVerseTimestamp: resolved.exactVerseTimestamp,
    exactVerseSeconds: resolved.exactVerseSeconds,
    previewSeekSeconds: resolved.previewSeekSeconds,
    wikiSlug: resolved.wikiSlug,
  };
}

export function getCategoryColor(category: string): string {
  const upper = (category || '').toUpperCase();
  if (upper.includes('LYRIC')) return '#3b82f6';
  if (upper.includes('COVER') || upper.includes('ALBUM')) return '#ec4899';
  if (upper.includes('VENUE')) return '#10b981';
  if (upper.includes('TRIBUTE') || upper.includes('MURAL')) return '#a855f7';
  return '#f59e0b';
}
