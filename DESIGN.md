# VerseMap design system

Approved by Anirudh on 2026-12-22: **Blue Plaque** as the base, **Gatefold**'s photo and cover pairing, **Newsreader** with **Figtree**. Keep to this for new UI. Change this file first if the design itself has to change, and only when Anirudh asks.

The code is the source of the values: colours, type and shared classes are in `app/globals.css`, fonts in `app/layout.tsx`, map colours in `components/PinMap.tsx`. Update both when a value changes.

## Idea

A blue plaque on a white wall. White space, one blue, and real photographs and album covers for all other colour. Light mode only.

## Colour

| Token | Value | Use |
|---|---|---|
| white | `#ffffff` | Page background, cards |
| `ink` | `#17202e` | Text, outline buttons |
| `muted` | `#4c5869` | Secondary text |
| `plaque` | `#174a9c` | The one accent: main buttons, links, selected state, active pin, route |
| `plaque-dark` | `#103878` | Hover on plaque |
| `mist` | `#eef2f7` | Bands, quiet panels, picture placeholders |
| `line` | `#cbd5e2` | Borders and dividers |
| `alert` | `#a3241d` | Errors only |

Use the token classes (`bg-plaque`, `text-muted`), not hex values. No second accent, no gradients, no dark theme.

## Type

- **Newsreader**, class `title`: page titles, section headings, landmark names, stories and lyric excerpts. Weight 500, tracking -0.015em.
- **Figtree**: everything else, including buttons, filters, labels and facts.
- Sentence case. No uppercase labels, no small heading above a heading, no italics for effect.
- Section headings are 34px on phones and 44 to 48px from tablet up. Body text is at least 16px, small print 14px.

## Shape and space

- Pictures and cards: 20 to 28px corners. Buttons, inputs and chips are fully rounded. City pictures and plaques are circles.
- One shadow, `shadow-float`, for things that float: search, forms, floating buttons.
- Page width 1,440px at most, with 20, 40 and 80px side margins (class `page`).
- Every grid sets `grid-cols-1` as its base. Without it, long titles push phone pages wider than the screen.

## Components

- **Buttons**: `btn btn-solid` for the main action, `btn btn-line` for others, an underlined plaque link for the least important. One solid button per group.
- **Chips and pills**: `mist` background or `line` border. Selected is solid plaque with white text.
- **Place page band**: the photo of the place and the album cover side by side, edge to edge, with nothing between them. The photo credit sits directly below and stays visible.
- **Pictures**: always through `PinPicture`. It falls back from photo to cover to a blue plaque, so there is never an empty box.
- **Trail cards**: picture, name, length, then the first three or four stops as a numbered list. Numbers are only for the order of stops.
- **Homepage cities**: four circles, then at most eight pills and "See all cities".
- **Year timeline**: decade pills, then one line with two plaque handles. On phones it stays above the map.
- **Pocket guide** (print only): white paper, Newsreader names and stories, outlined plaque numbers, song and tips in a narrow right column. A stop never breaks over two pages. No photos.
- **Spotify**: wherever the site offers Connect Spotify as a way to get a trail, "Pick your favorite artists" sits next to it.

## Map

- Mapbox Light, flat, recoloured: land `#f7f8fa`, parks `#e3ebe2`, water `#b9cfe9`. No satellite, globe or 3D.
- Clusters are blue plaques: a solid plaque disc with a thin white ring and the number of stories in white. Clicking one zooms in.
- Loose pins are muted `#7f91ad`. An address with several stories is a white disc with a muted ring, its number, and "2 stories here" beside it. It opens a card that lists every story.
- Only the hovered or selected pin shows a picture: its own, in a plaque ring.
- Routes are a plaque line with numbered plaque markers. Numbers that would overlap move apart, and a small dot marks the real spot.
- The map frames all its pins, with extra room on the right for the zoom buttons, until the visitor moves it.

## Words

- Plain and short. Say what a button does: "Save to My Trip", "Build my trail".
- Never show database values such as `INTACT_PUBLIC`. No emoji, arrows or exclamation marks.
- Errors say what went wrong, with the HTTP status when there is one, and what to do next.

## Access

- Touch targets are at least 44px.
- Text contrast is at least 4.5:1. White on plaque and muted on mist both pass.
- Keep the 3px plaque focus outline and the reduced-motion rule in `globals.css`.
- Check new pages at 1440, 768 and 390px.
