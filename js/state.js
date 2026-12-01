import { createStore } from './neorgon-persist.js';

const preferences = createStore({ key: 'cuantosale-site:preferences', version: 1 });

// `toppings` draws the chip's dots; `noun` reads in "Un italiano sale".
export const STYLES = [
  { key: 'italiano', short: 'Italiano', noun: 'Un italiano', toppings: ['tomate', 'palta', 'mayo'] },
  { key: 'completo', short: 'Completo', noun: 'Un completo', toppings: ['tomate', 'chucrut', 'mayo'] },
  { key: 'dinamico', short: 'Dinámico', noun: 'Un dinámico', toppings: ['tomate', 'palta', 'chucrut', 'americana'] },
  { key: 'hot_dog', short: 'Hot dog', noun: 'Un hot dog', toppings: ['vienesa'] },
  { key: 'as', short: 'As', noun: 'Un as', toppings: ['carne', 'tomate', 'palta'] },
];

export const state = {
  data: null,        // the snapshot in data/completos.json, never saved
  style: 'italiano',
  comuna: '',        // comuna_code, '' for every comuna
  tab: 'map',        // phone layout only
  here: null,        // { lat, lon } once the visitor asks for "Cerca de mí"
  selected: null,    // venue id
  preferences: {},
};

export function loadSaved(s) {
  const saved = preferences.load({});
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
  if (STYLES.some((st) => st.key === saved.style)) s.style = saved.style;
  if (typeof saved.comuna === 'string' && /^\d{0,5}$/.test(saved.comuna)) s.comuna = saved.comuna;
}

/** false means this session works, but the preference could not be saved. */
export function save(s) {
  return preferences.save({ style: s.style, comuna: s.comuna });
}

/** The current style's block of the snapshot. */
export function current(s) {
  return s.data?.styles?.[s.style] || { overall: null, groups: [], venues: [] };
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
