# cuantosale-site

Completo prices in Santiago by comuna, on a map. Static modular site, port 8906 (`make serve`).
Spanish UI (`lang="es"`).

## Modules

- `js/app.js`: loads `data/completos.json`, then renders and binds
- `js/state.js`: state, saved style and comuna, venue filtering and distance sort
- `js/render.js`: chips, hero, comuna ranking, venue list, legend, footer line
- `js/map.js`: Leaflet map (global `L` from `vendor/leaflet/`), price pins, popups
- `js/events.js`: chips, comuna select, tabs (phone), list clicks, "Cerca de mí"
- `js/format.js`: CLP money, pin labels, quartile band
- `scripts/snapshot.py`: pulls the Ganimedes (taim) completo API into `data/completos.json`

## Gotchas

- The API at `https://dex2xt7cytoyj.cloudfront.net/api/completos/*` rejects this site's origin
  (CORS: "Disallowed CORS origin"), so the browser never calls it. Rerun `scripts/snapshot.py`
  after the API's seed is rebuilt. Run it with `PYTHONUTF8=1` on Windows.
- `/completos/meta` returns some labels double-encoded (UTF-8 read as Latin-1); `snapshot.py`
  repairs them (`fix_text`). Drop that once the API is fixed.
- Base map: Esri Light Gray Canvas, base plus reference (labels) layers, keyless, max zoom 16.
  CARTO basemaps answer "API KEY REQUIRED" (checked 2026-12-01). A new tile host must be added to
  `img-src` in the CSP, and its attribution kept in `js/map.js`.
- "Google Maps" links are Maps URLs searches for "name, comuna, Santiago, Chile" (no key, no
  place id in the data), so a chain branch may open the wrong branch.
- Hero "Locales" counts a chain once (API `one_per_chain=true`); the list and map show every branch.
- Sign-in (Clerk via the Neorgon Auth Kit) is planned, not wired; the slot comment is in `index.html`.
- Light, warm palette: `css/tokens.css` overrides the fleet's dark base.css tokens (as
  dossier-site does); the header uses the Kit's `custom` skin, declared at the end of
  `css/style.css`. The favicon set is a hand-drawn completo (`favicon.svg`, `logo.svg`), not the
  Favicon Kit's hexagon glyph, at the owner's request (2026-12-01).
- The custom domain waits on DNS: `CNAME.pending` holds `cuantosale.neorgon.com`. Until the
  Namecheap record exists the site is served at https://energon-a-secas.github.io/cuantosale-site/,
  so every asset path in `index.html` is relative. To switch: create the DNS record, rename
  `CNAME.pending` to `CNAME`, commit, push.
