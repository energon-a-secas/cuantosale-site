# cuantosale-site

Completo prices in Santiago by comuna, on a map. Static modular site, port 8906 (`make serve`).
Spanish UI (`lang="es"`).

## Modules

- `js/app.js`: loads `data/completos.json`, then renders and binds
- `js/state.js`: state, saved category, style and comuna, venue filtering and distance sort
- `js/render.js`: chips, hero, comuna ranking, venue list, legend, footer line
- `js/map.js`: Leaflet map (global `L` from `vendor/leaflet/`), price pins, popups
- `js/events.js`: chips, comuna select, tabs (phone), list clicks, "Cerca de mí"
- `js/format.js`: CLP money, pin labels, quartile band
- `scripts/snapshot.py`: pulls the Ganimedes (taim) completo API into `data/completos.json`
- `scripts/build_catalog.py`: writes `data/catalog.json`, the file the app loads: completos from
  that snapshot plus seven more categories (empanadas, sándwiches, platos chilenos, helados, té y
  once, dulces, tragos) matched by item name in the Ganimedes research records
  (`team/Ganimedes/research/data/{records,nunoa/records,lascondes/records}`, git-ignored there).
  Run `snapshot.py` first. Category rules are the `CATEGORIES` table at the top.
- `icons/*.svg`: one drawn icon per category; `logo.svg` is the italiano between ¿ and ?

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
- Non-completo categories are a first pass (name regex over menus, cheapest regular item per
  venue, packs divided by the count in the name). The hero says so. Spot-check a sample before
  trusting a figure; `build_catalog.py` prints counts and medians per style.
- `favicon.svg` and the PNG/ICO set are rendered from `icons/completo.svg` plus the ¿ ? glyphs
  (headless Chrome screenshots; the HTML wrapper needs `<meta charset="utf-8">` or ¿ renders as Â¿).
