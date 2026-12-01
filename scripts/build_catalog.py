#!/usr/bin/env python3
"""Build data/catalog.json: completos from the taim API snapshot, plus other Chilean foods
read from the same venue research records the API was built from.

    python3 scripts/snapshot.py                     # completos, from the live API
    python3 scripts/build_catalog.py --records <research>/data/records \
        <research>/data/nunoa/records <research>/data/lascondes/records

The records are the Ganimedes venue research (git-ignored there): each holds one venue and
the menu read from its own website. Only item names and prices, the venue's name, kind,
position, menu page and Google place id are kept. Matching is by item name, per style, with
the exclusions in STYLES; it is a first pass, so each category says so in the app.
"""

import argparse
import json
import math
import re
import statistics
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
COMPLETOS = ROOT / 'data' / 'completos.json'
OUT = ROOT / 'data' / 'catalog.json'
WAGE_PER_HOUR = 3042  # gross legal minimum wage per hour, as the taim API uses
COMUNA_CODES = {'Providencia': '13123', 'Ñuñoa': '13120', 'Las Condes': '13114'}

# Words that mean the item is not one portion of the dish on its own.
NOT_SINGLE = r'combo|promo|pack|box|bandeja|familiar|para compartir|\b[2-9] personas|\bpara [2-9]\b|\+ ?(bebida|papas)|con papas fritas'


def norm(text):
    text = unicodedata.normalize('NFKD', text or '').encode('ascii', 'ignore').decode()
    return re.sub(r'\s+', ' ', text.lower()).strip()


# category -> styles. `match` and `exclude` are regexes over the normalised item name.
# `unit` divides a pack price by the count in the name ("x10", "10 empanadas").
CATEGORIES = [
    {'key': 'empanadas', 'label': 'Empanadas', 'icon': 'empanada', 'styles': [
        {'key': 'pino', 'short': 'De pino', 'noun': 'Una empanada de pino', 'label': 'Empanada de pino: carne, cebolla, huevo y aceituna',
         'match': r'\bempanada?s?\b.*\bpino\b|\bpino\b.*\bempanada', 'exclude': r'mini|coctel|cocktail', 'unit': True, 'range': (1500, 8000)},
        {'key': 'queso', 'short': 'De queso', 'noun': 'Una empanada de queso', 'label': 'Empanada de queso, frita o al horno',
         'match': r'\bempanada?s?\b.*\bqueso\b', 'exclude': r'mini|coctel|cocktail|camaron|jamon|choclo|champi|pino|carne|pollo|marisco|tomate|albahaca', 'unit': True, 'range': (800, 7000)},
        {'key': 'any', 'short': 'Todas', 'noun': 'Una empanada', 'label': 'Cualquier empanada, la más barata de cada local',
         'match': r'\bempanad', 'exclude': r'coctel|cocktail', 'unit': True, 'range': (500, 9000)},
    ]},
    {'key': 'sandwiches', 'label': 'Sándwiches', 'icon': 'sandwich', 'styles': [
        {'key': 'churrasco', 'short': 'Churrasco', 'noun': 'Un churrasco', 'label': 'Churrasco: carne laminada en pan, solo o con agregados',
         'match': r'^churrasco|\bsandwich churrasco|\bchurrasco (italiano|palta|tomate|solo|queso)', 'exclude': r'mini|\d+ ?g\b|filete \+|plato|a lo pobre|proteina|extra', 'range': (3000, 18000)},
        {'key': 'barros_luco', 'short': 'Barros Luco', 'noun': 'Un Barros Luco', 'label': 'Barros Luco: carne y queso derretido',
         'match': r'barros luco', 'exclude': r'croissant|mini', 'range': (3000, 18000)},
        {'key': 'chacarero', 'short': 'Chacarero', 'noun': 'Un chacarero', 'label': 'Chacarero: carne, poroto verde, tomate y ají',
         'match': r'chacarero', 'exclude': r'completo|hot ?dog|vienesa|mini', 'range': (3000, 18000)},
    ]},
    {'key': 'platos', 'label': 'Platos chilenos', 'icon': 'cazuela', 'styles': [
        {'key': 'cazuela', 'short': 'Cazuela', 'noun': 'Una cazuela', 'label': 'Cazuela de vacuno, ave o mar',
         'match': r'^cazuela|\bcazuela de|\bcazuela (mixta|marina)', 'exclude': r'\bcon cazuela', 'range': (4000, 30000)},
        {'key': 'pastel_choclo', 'short': 'Pastel de choclo', 'noun': 'Un pastel de choclo', 'label': 'Pastel de choclo con pino',
         'match': r'pastel de choclo', 'exclude': r'empanada|mini', 'range': (4000, 30000)},
        {'key': 'chorrillana', 'short': 'Chorrillana', 'noun': 'Una chorrillana', 'label': 'Chorrillana: la más chica de cada carta',
         'match': r'chorrillana', 'exclude': r'\bextra\b|agregado|a la chorrillana', 'range': (4000, 45000)},
        {'key': 'caldillo', 'short': 'Caldillo de congrio', 'noun': 'Un caldillo de congrio', 'label': 'Caldillo de congrio',
         'match': r'caldillo', 'exclude': r'', 'range': (6000, 35000)},
        {'key': 'machas', 'short': 'Machas a la parmesana', 'noun': 'Unas machas a la parmesana', 'label': 'Machas a la parmesana',
         'match': r'machas? a la parmesana', 'exclude': r'', 'range': (4000, 40000)},
    ]},
    {'key': 'helados', 'label': 'Helados', 'icon': 'helado', 'styles': [
        {'key': 'helado', 'short': 'Helado', 'noun': 'Un helado', 'label': 'Helado o gelato servido solo: copa, vaso o bola',
         'match': r'^(helado|gelato|copa de helado|copa helado|vaso de helado|bola de helado|helado artesanal|helados artesanales|gelato artigianale)\b',
         'exclude': r'\bcon\b.*(brownie|torta|volcan|kuchen|waffle|crepe|panqueque)|litro|\d+ ?(lt|l|cc|ml)\b|pote|1/2|medio litro|\bkilo', 'range': (1500, 12000)},
    ]},
    {'key': 'te', 'label': 'Té y once', 'icon': 'te', 'styles': [
        {'key': 'te', 'short': 'Té', 'noun': 'Un té', 'label': 'Té o infusión caliente, taza o tetera',
         'match': r'^(te|t[eé]|infusion|tetera)\b|^te (verde|negro|chai|matcha|earl|english|rojo|blanco|de hierbas|limon|jengibre)',
         'exclude': r'helado|ice|frio|jarra|kombucha|leche|latte|\btequila|terremoto|ternera|tempura|teriyaki|tex ?mex|tenders|tentacion', 'range': (800, 9000)},
        {'key': 'once', 'short': 'Once', 'noun': 'Una once', 'label': 'Once: té con pan o dulce, para una persona',
         'match': r'^once\b|\bonce (para 1|individual|clasica|chilena)', 'exclude': r'para 2|para dos|2 personas', 'range': (3000, 30000)},
    ]},
    {'key': 'dulces', 'label': 'Dulces', 'icon': 'dulce', 'styles': [
        {'key': 'sopaipilla', 'short': 'Sopaipilla', 'noun': 'Una sopaipilla', 'label': 'Sopaipillas: la porción más barata, o por unidad cuando la carta dice cuántas trae',
         'match': r'sopaipill', 'exclude': r'pasada|chancho|mini', 'unit': True, 'range': (150, 6000)},
        {'key': 'mote', 'short': 'Mote con huesillo', 'noun': 'Un mote con huesillo', 'label': 'Mote con huesillo, el vaso más chico',
         'match': r'mote con huesillo', 'exclude': r'', 'range': (1500, 9000)},
        {'key': 'leche_asada', 'short': 'Leche asada', 'noun': 'Una leche asada', 'label': 'Leche asada o quesillo',
         'match': r'leche asada', 'exclude': r'', 'range': (1000, 9000)},
        {'key': 'kuchen', 'short': 'Kuchen', 'noun': 'Un kuchen', 'label': 'Kuchen, por porción',
         'match': r'^kuchen|\bkuchen de', 'exclude': r'\bcon\b|entero|completo|\d+ ?(porciones|personas)', 'range': (1500, 9000)},
    ]},
    {'key': 'tragos', 'label': 'Tragos', 'icon': 'trago', 'styles': [
        {'key': 'pisco_sour', 'short': 'Pisco sour', 'noun': 'Un pisco sour', 'label': 'Pisco sour, el vaso de la casa',
         'match': r'^pisco sour', 'exclude': r'jarra|\d+ ?(l|lt|litro)\b|1l|maracuya|mango|frutilla|menta|catedral|doble', 'range': (2500, 15000)},
        {'key': 'terremoto', 'short': 'Terremoto', 'noun': 'Un terremoto', 'label': 'Terremoto: pipeño y helado de piña',
         'match': r'terremoto', 'exclude': r'jarra|cachamba|garrafa', 'range': (2000, 15000)},
    ]},
]

PACK_RE = re.compile(r'(?:\bx ?(\d{1,2})\b|\b(\d{1,2}) ?(?:un|und|unds|unid|unids|unidades|uds|empanadas|sopaipillas)\b\.?|^(\d{1,2})\s)')


def unit_count(name):
    m = PACK_RE.search(name)
    if not m:
        return 1
    n = int(next(g for g in m.groups() if g))
    return n if 1 <= n <= 50 else 1


def menu_key(url):
    if not url:
        return None
    parts = urlsplit(url)
    return (parts.netloc.lower().removeprefix('www.') + parts.path.rstrip('/')).lower()


def metres(a, b):
    dy = (a['lat'] - b['lat']) * 111_320
    dx = (a['lon'] - b['lon']) * 111_320 * math.cos(math.radians(a['lat']))
    return math.hypot(dx, dy)


def is_closed(record):
    status = ((record.get('google') or {}).get('snapshot') or {}).get('business_status')
    return bool(record.get('closure')) or status in ('CLOSED_TEMPORARILY', 'CLOSED_PERMANENTLY')


def stats(prices):
    if not prices:
        return None
    prices = sorted(prices)
    q = statistics.quantiles(prices, n=4, method='inclusive') if len(prices) > 1 else [prices[0]] * 3
    med = statistics.median(prices)
    return {
        'venues': len(prices), 'low_sample': len(prices) < 5,
        'median_clp': round(med), 'min_clp': prices[0], 'max_clp': prices[-1],
        'p25_clp': round(q[0]), 'p75_clp': round(q[2]),
        'minutes_of_minimum_wage': round(med / WAGE_PER_HOUR * 60, 1),
    }


def summarise(venues):
    """Overall and per-comuna figures, a chain (shared menu page) counted once per group."""
    def one_per_chain(vs):
        seen, out = set(), []
        for v in sorted(vs, key=lambda v: v['price_clp']):
            k = v['chain'] or v['id']
            if k not in seen:
                seen.add(k)
                out.append(v['price_clp'])
        return out

    overall = stats(one_per_chain(venues))
    groups = []
    for comuna, code in COMUNA_CODES.items():
        g = stats(one_per_chain([v for v in venues if v['comuna'] == comuna])) or {
            'venues': 0, 'low_sample': True, 'median_clp': None, 'min_clp': None, 'max_clp': None,
            'p25_clp': None, 'p75_clp': None, 'minutes_of_minimum_wage': None}
        g.update({'comuna': comuna, 'comuna_code': code})
        g['vs_overall_pct'] = round((g['median_clp'] / overall['median_clp'] - 1) * 100, 1) if g['median_clp'] and overall else None
        groups.append(g)
    if overall:
        overall['vs_overall_pct'] = None
    return overall, groups


def load_records(dirs):
    out = []
    for d in dirs:
        for path in sorted(Path(d).glob('*.json')):
            r = json.loads(path.read_text(encoding='utf-8'))
            items = (r.get('menu') or {}).get('items') or []
            comuna = (r.get('signals') or {}).get('comuna')
            if items and comuna in COMUNA_CODES and not is_closed(r):
                out.append(r)
    return out


def build_style(style, records):
    match, exclude = re.compile(style['match']), re.compile(style['exclude']) if style['exclude'] else None
    not_single = re.compile(NOT_SINGLE)
    lo, hi = style['range']
    venues = []
    for r in records:
        found, seen = [], set()
        for it in r['menu']['items']:
            name, price = it.get('name') or '', it.get('price_clp')
            n = norm(name)
            if not price or not match.search(n) or (exclude and exclude.search(n)):
                continue
            count = unit_count(n) if style.get('unit') else 1
            if not style.get('unit') and not_single.search(n):
                continue
            unit_price = round(price / count)
            if not lo <= unit_price <= hi or (n, price) in seen:
                continue
            seen.add((n, price))
            found.append({'name': name.strip(), 'price_clp': unit_price, 'pack': count if count > 1 else None, 'pack_price_clp': price if count > 1 else None})
        if not found:
            continue
        t, menu, web = r['target'], r['menu'], r.get('web') or {}
        found.sort(key=lambda i: i['price_clp'])
        venues.append({
            'id': t['id'], 'name': t['name'], 'kind': t.get('kind'), 'comuna': r['signals']['comuna'],
            'comuna_code': COMUNA_CODES[r['signals']['comuna']], 'lat': t['lat'], 'lon': t['lon'],
            'website': web.get('website'), 'menu_url': menu.get('source_url'), 'menu_read_at': menu.get('read_at'),
            'place_id': (r.get('google') or {}).get('place_id'),
            'price_clp': found[0]['price_clp'], 'items': found[:6],
        })
    # one branch listed twice (OSM and Overture): same menu page within 150 m, keep the first
    kept = []
    for v in sorted(venues, key=lambda v: v['id']):
        k = menu_key(v['menu_url'])
        if k and any(menu_key(x['menu_url']) == k and metres(x, v) < 150 for x in kept):
            continue
        kept.append(v)
    shared = {}
    for v in kept:
        shared.setdefault(menu_key(v['menu_url']), []).append(v)
    for v in kept:
        k = menu_key(v['menu_url'])
        v['chain'] = k if k and len(shared[k]) > 1 else None
    overall, groups = summarise(kept)
    return {'key': style['key'], 'short': style['short'], 'noun': style['noun'], 'label': style['label'],
            'overall': overall, 'groups': groups, 'venues': sorted(kept, key=lambda v: v['price_clp'])}


def completos_category():
    snap = json.loads(COMPLETOS.read_text(encoding='utf-8'))
    labels = {s['key']: s['label'] for s in snap['meta']['styles']}
    nouns = {'italiano': ('Italiano', 'Un italiano'), 'completo': ('Completo', 'Un completo'), 'dinamico': ('Dinámico', 'Un dinámico'),
             'hot_dog': ('Hot dog', 'Un hot dog'), 'as': ('As', 'Un as')}
    styles = []
    for key, block in snap['styles'].items():
        short, noun = nouns[key]
        styles.append({'key': key, 'short': short, 'noun': noun, 'label': labels.get(key, short),
                       'overall': block['overall'], 'groups': block['groups'], 'venues': block['venues']})
    return {'key': 'completos', 'label': 'Completos', 'icon': 'completo', 'source': 'api', 'styles': styles}, snap['meta']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--records', nargs='+', required=True)
    a = ap.parse_args()
    records = load_records(a.records)
    completos, meta = completos_category()
    cats = [completos]
    for c in CATEGORIES:
        styles = [build_style(s, records) for s in c['styles']]
        styles = [s for s in styles if s['venues']]
        for s in styles:
            print(f"{c['key']}/{s['key']}: {len(s['venues'])} venues, median {s['overall']['median_clp']}")
        if styles:
            cats.append({'key': c['key'], 'label': c['label'], 'icon': c['icon'], 'source': 'menus', 'styles': styles})
    reads = [r['menu'].get('read_at', '')[:10] for r in records if r['menu'].get('read_at')]
    out = {
        'meta': {**meta, 'menus_read_from': min(reads), 'menus_read_to': max(reads),
                 'venues_with_menu': len(records), 'minimum_wage_per_hour_clp': WAGE_PER_HOUR},
        'categories': cats,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'wrote {OUT} ({OUT.stat().st_size // 1024} KB), {len(records)} open venues with a menu')


if __name__ == '__main__':
    main()
