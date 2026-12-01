#!/usr/bin/env python3
"""Snapshot the Ganimedes (taim) completo index API into data/completos.json.

The API does not allow this site's origin (CORS), and its data only changes when the venue
research is rebuilt, so the site ships a snapshot instead of calling the API from the browser.
Rerun after each rebuild of the API's seed:

    python3 scripts/snapshot.py [--base https://dex2xt7cytoyj.cloudfront.net/api]
"""

import argparse
import json
import urllib.request
from pathlib import Path

DEFAULT_BASE = 'https://dex2xt7cytoyj.cloudfront.net/api'
OUT = Path(__file__).resolve().parent.parent / 'data' / 'completos.json'
STYLES = ['italiano', 'completo', 'dinamico', 'hot_dog', 'as']


def fix_text(value):
    """Undo UTF-8 read as Latin-1 ('DinÃ¡mico'), which /completos/meta returns in places."""
    if isinstance(value, str):
        if 'Ã' in value or 'Â' in value:
            try:
                return value.encode('cp1252').decode('utf-8')
            except (UnicodeEncodeError, UnicodeDecodeError):
                try:
                    return value.encode('latin-1').decode('utf-8')
                except (UnicodeEncodeError, UnicodeDecodeError):
                    return value
        return value
    if isinstance(value, list):
        return [fix_text(v) for v in value]
    if isinstance(value, dict):
        return {k: fix_text(v) for k, v in value.items()}
    return value


def get(base, path):
    req = urllib.request.Request(base + path, headers={'User-Agent': 'cuantosale-snapshot/1'})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return fix_text(json.loads(resp.read().decode('utf-8')))


def slim_venue(v):
    keep = ('id', 'name', 'brand', 'kind', 'comuna', 'comuna_code', 'lat', 'lon',
            'website', 'menu_url', 'menu_read_at', 'chain', 'price_clp')
    out = {k: v.get(k) for k in keep}
    out['items'] = [{k: i.get(k) for k in ('name', 'style', 'size', 'vegetarian', 'price_clp')}
                    for i in v.get('items', [])]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default=DEFAULT_BASE)
    a = ap.parse_args()
    base = a.base.rstrip('/')

    meta = get(base, '/completos/meta')
    styles = {}
    for style in STYLES:
        index = get(base, f'/completos/index?style={style}&group_by=comuna')
        venues = get(base, f'/completos/venues?style={style}&limit=500')
        styles[style] = {
            'overall': index['overall'],
            'groups': index['groups'],
            'venues': [slim_venue(v) for v in venues['venues']],
        }
        print(f'{style}: {len(venues["venues"])} venues, median {index["overall"]["median_clp"]}')

    snapshot = {'source': base + '/completos', 'meta': meta, 'styles': styles}
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'wrote {OUT} ({OUT.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
