# Workers' History London

A free, phone-first, self-guided tour of workers' history in London, from a warehouse on the docks to the Marx Memorial Library. Plain HTML, CSS and JavaScript: no build step, no dependencies. Made from [tour-kit](https://github.com/dilyand/tour-kit)'s template.

**Live: [www.workershistorylondon.uk](https://www.workershistorylondon.uk)**

An independent guide, not affiliated with the places it mentions.

## Commands

| Command | Does |
|---|---|
| `npm run gen` | Writes everything that follows from `content/`. Run it after any edit, and commit what it writes |
| `npm run check` | Checks the content, that generated files are current, and runs the tests |
| `npm run serve` | Serves the site on the port in `config.js` |

## Where things are

- `content/config.js`: name, address, port, the public email for problem reports (`reportEmail`), colours, wording, map settings. Each field is commented.
- `content/tour.js`: the route and its writing.
- `content/photos.js`: photos and their credits.
- `lib/`: the forecast, opening-hours and problem-report logic, tested in `test/`.
- `app.js`, `styles.css`: the app. Tours shouldn't need to change them.

`npm run gen` writes `stop/`, `sitemap.xml`, `llms*.txt`, `robots.txt`, `manifest.webmanifest`, `accent.css`, the head and text of `index.html`, the file list and version in `sw.js`, and the name and port in `package.json`. Don't edit those by hand.

## `tour.js`

Exports: `meta`, `beforeYouGo`, `parts`, `stops`, `finish`, and optionally `themes`, `themesOutro` and `shortOnTime`.

- `meta`: `title`, `subtitle`, `intro` (paragraphs), `facts` (include a `Duration` such as "About 5 hours 25 minutes" or "5–6½ hours"), `plannedStart` (arrival at the first stop), `finishWalk`, `start` and `finish` (`name`, `short`, `coords`).
- `finish`: `getThere`, `travel` (minutes of the final walk), `extensions` (`{ title, intro, items, outro }` or `null`). Each item: `name`, `distance`, `coords`, `text`, and `mode: "transit"` if it is too far to walk.
- `themes`: `{ id, name, short, text, icon }`. Icons are listed under "theme glyphs" in `app.js`, plus `texture`, `geometry`, `repetition`, `fortification`, `separation`, `landscape` and `scale`. Leave `themes` empty to hide the feature, and set `config.themes` when you use it.
- `shortOnTime`: short paragraphs on what to skip. If the advice ends the tour early, **name the nearest station**: the finish page still describes the planned finish.

### A stop

| Field | Meaning |
|---|---|
| `id`, `part`, `title`, `tagline` | `id` is used in addresses and saved progress |
| `kind: "break"` | A lunch or rest: on the route and timed, but not numbered |
| `duration` | As shown, e.g. "30–45 min" |
| `stay` | Minutes there, used for timings |
| `travel` | Minutes' walk from the previous stop |
| `leg` | Instead of `travel`: `{ mode, minutes, steps, ifDisrupted, link }` for a Tube, DLR, train or bus ride |
| `coords`, `grid`, `access`, `optional` | `access`: `outdoor`, `free`, `ticketed`, `booking` or `exterior` |
| `booking` | `{ time: "14:00", arriveEarly: 15, required: true, url }`. Visitors can change the time |
| `hours` | `{ "tue-sun": "11:00-19:00", sat: "10:00-13:00, 14:00-17:00" }`. A missing day is closed; `"open"` means no set times |
| `season` | `{ from: "03-01", to: "11-30" }` |
| `closures` | `[{ from: "2026-12-01", to: "2027-03-04", reason }]`, or `message` in place of the whole "Closed until …" line. Gone once past; a coming one shows 60 days ahead |
| `hoursNote` | Always shown |
| `outside` | Minutes spent outside before going in, so arriving that much before opening isn't flagged |
| `walkLink: false` | Hides the Google walking directions where they'd mislead |
| `getThere`, `onArrival`, `context`, `practical` | Paragraphs |
| `lookFor` | `{ label, items: [{ id, text, themes }] }` |
| `tip`, `nearby`, `levels`, `sources` | `{ label, text }`, `[{ title, text }]`, `[{ level, text }]`, `[{ label, url }]` |

## How times work

Arrival is the previous stop's departure plus `travel`. A booked stop starts at its slot or when you get there, whichever is later. "I'm here" re-times everything after it. Once the time you were expected at the next stop has passed, your arrival there counts as now, unless there's no stop left, it's another day, or you're more than four hours over. The app can't tell travelling from lingering, so if someone lingers, a warning can come late by up to the length of the next journey; a booked stop always shows its "leave by" time. The screen refreshes itself once a minute. A skipped stop loses its `stay`; the walking around it is kept, so times may run slightly long. If everything after a stop is skipped, the finish is that stop plus `finish.travel`, which is a rough guess.

## Photos

`scripts/photos/queries.json` holds Commons search terms per photo key (a stop id, `"<stop id>--<item id>"` or `"hero"`). `npm run photos:find`, pick file names into `picks.json`, `npm run photos:download`, write the alt text (and set `focus`, a CSS `object-position`, if the crop cuts off what matters), then `npm run gen && npm run check`. Needs macOS, `ffmpeg` and Python 3. Don't make AVIFs with `sips`: Firefox can't show them.

## By hand

- `icons/`: `icon.svg` and 180, 192, 512 and padded maskable 512 PNGs.
- `images/social.jpg` (1200×630), for link previews. Left out of the pages until it exists.
- `content/LICENSE`: put in the tour's name.

## Licence

Code: [AGPL-3.0](LICENSE). Tour text: [CC BY-NC-SA 4.0](content/LICENSE).
