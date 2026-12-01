<div align="center">

# Cuánto Sale

How much a completo costs in Santiago: prices by comuna and on a map, read from each venue's own menu.

[![Live][badge-site]][url-site]
[![HTML5][badge-html]][url-html]
[![CSS3][badge-css]][url-css]
[![JavaScript][badge-js]][url-js]
[![Claude Code][badge-claude]][url-claude]
[![License][badge-license]](LICENSE)

[badge-site]:    https://img.shields.io/badge/live_site-0063e5?style=for-the-badge&logo=googlechrome&logoColor=white
[badge-html]:    https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white
[badge-css]:     https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white
[badge-js]:      https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black
[badge-claude]:  https://img.shields.io/badge/Claude_Code-CC785C?style=for-the-badge&logo=anthropic&logoColor=white
[badge-license]: https://img.shields.io/badge/license-MIT-404040?style=for-the-badge

[url-site]:   https://cuantosale.neorgon.com/
[url-html]:   #
[url-css]:    #
[url-js]:     #
[url-claude]: https://claude.ai/code

</div>

---

## Overview

Pick a food (completos first, then empanadas, sándwiches, platos chilenos such as cazuela,
helados, té y once, dulces and tragos) and a style, and see the median price, the range and how
many minutes of minimum wage it costs, per comuna and venue by venue on a map. On a phone, "Cerca de mí" sorts the venues by distance. No account needed.

**Live:** https://energon-a-secas.github.io/cuantosale-site/ (cuantosale.neorgon.com once DNS is set)

---

## Features

- Map of venues with their price as a pin, coloured by quartile of the current style
- Comuna ranking with median, range, venue count and a "muestra chica" flag under five venues
- Venue list from cheapest, or by distance with "Cerca de mí"
- Remembers the last style and comuna on this device
- Phone layout with Mapa / Locales / Comunas tabs; side by side on desktop

---

## Data

Prices come from the completo index of taim (repo `csepant/Ganimedes`, `docs/completos-api.md`).
That API does not allow this site's origin, and its data only changes when the venue research is
rebuilt, so the site ships a snapshot:

```bash
python3 scripts/snapshot.py      # rewrites data/completos.json from the live API
python3 scripts/build_catalog.py --records <Ganimedes>/research/data/records     <Ganimedes>/research/data/nunoa/records <Ganimedes>/research/data/lascondes/records
```

The other categories come from the same venue research, matched by item name: a first pass,
to be refined.

Coverage today: Providencia, Ñuñoa and Las Condes, menus read 23 to 27 November 2026.

Map tiles: Esri Light Gray Canvas (attribution shown on the map). Each venue links to a Google Maps search and to its own menu page. Leaflet 1.9.4 is vendored
in `vendor/leaflet/` (BSD-2-Clause).

---

## Run locally

```bash
make serve   # http://localhost:8906
```

## Next

- Sign-in with the Neorgon Auth Kit (Clerk) for saved favourites and price reports
- More comunas as the venue research covers them

## License

MIT, see [LICENSE](LICENSE). Venue data © OpenStreetMap contributors (ODbL 1.0) and Overture Maps Foundation.
