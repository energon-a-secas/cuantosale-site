import { createStore } from './neorgon-persist.js';

const preferences = createStore({ key: 'cuantosale-site:preferences', version: 2 });

// Topping dots on the completo chips. Other categories show no dots.
export const TOPPINGS = {
  italiano: ['tomate', 'palta', 'mayo'],
  completo: ['tomate', 'chucrut', 'mayo'],
  dinamico: ['tomate', 'palta', 'chucrut', 'americana'],
  hot_dog: ['vienesa'],
  as: ['carne', 'tomate', 'palta'],
};

export const state = {
  data: null,          // data/catalog.json, never saved
  category: 'completos',
  style: 'italiano',
  comuna: '',          // comuna_code, '' for every comuna
  tab: 'map',          // phone layout only
  here: null,          // { lat, lon } once the visitor asks for "Cerca de mí"
  selected: null,      // venue id
};

export function loadSaved(s) {
  const saved = preferences.load({});
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
  if (typeof saved.category === 'string' && /^[a-z_]{1,20}$/.test(saved.category)) s.category = saved.category;
  if (typeof saved.style === 'string' && /^[a-z_]{1,20}$/.test(saved.style)) s.style = saved.style;
  if (typeof saved.comuna === 'string' && /^\d{0,5}$/.test(saved.comuna)) s.comuna = saved.comuna;
}

/** Drop a saved category or style the data no longer has. */
export function settle(s) {
  const cats = s.data.categories;
  if (!cats.some((c) => c.key === s.category)) s.category = cats[0].key;
  const cat = category(s);
  if (!cat.styles.some((st) => st.key === s.style)) s.style = cat.styles[0].key;
  if (s.comuna && !s.data.meta.comunas.some((c) => c.comuna_code === s.comuna)) s.comuna = '';
}

/** false means this session works, but the preference could not be saved. */
export function save(s) {
  return preferences.save({ category: s.category, style: s.style, comuna: s.comuna });
}

export function category(s) {
  return s.data.categories.find((c) => c.key === s.category) || s.data.categories[0];
}

/** The current style's block: { key, short, noun, label, overall, groups, venues }. */
export function current(s) {
  const cat = category(s);
  return cat.styles.find((st) => st.key === s.style) || cat.styles[0];
}

/** Venues of the current style, filtered by comuna, sorted by distance or price. */
export function visibleVenues(s) {
  const list = current(s).venues.filter((v) => !s.comuna || v.comuna_code === s.comuna);
  if (s.here) {
    for (const v of list) v._km = distanceKm(s.here, v);
    return list.slice().sort((a, b) => a._km - b._km);
  }
  return list.slice().sort((a, b) => a.price_clp - b.price_clp || a.name.localeCompare(b.name));
}

export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
