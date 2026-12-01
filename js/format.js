const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

export const money = (n) => (n == null ? 'sin dato' : clp.format(n));
export const decimal = (n) => num.format(n);

/** "$4,3 mil" style label for a map pin, short enough to read at a glance. */
export function pinLabel(n) {
  if (n == null) return '';
  return n >= 10000 ? `$${Math.round(n / 1000)}k` : `$${num.format(Math.round(n / 100) / 10)}k`;
}

export function km(n) {
  return n < 1 ? `${Math.round(n * 1000)} m` : `${num.format(n)} km`;
}

export function pct(n) {
  if (n == null) return '';
  if (Math.abs(n) < 0.5) return 'igual al total';
  return `${n > 0 ? '+' : '−'}${num.format(Math.abs(n))}% vs total`;
}

export function readDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Price band of a venue against the current style's quartiles: cheap, mid or high. */
export function band(price, overall) {
  if (!overall || price == null) return 'mid';
  if (price <= overall.p25_clp) return 'low';
  if (price >= overall.p75_clp) return 'high';
  return 'mid';
}

const KINDS = { restaurant: 'Restaurante', fast_food: 'Comida rápida', cafe: 'Café', bar: 'Bar', pub: 'Bar' };
export const kindLabel = (k) => KINDS[k] || 'Local';

/** Google Maps for the venue (Maps URLs, no key): its place id when the research has one,
 *  else a search for name and comuna. */
export function googleMapsUrl(v) {
  const q = encodeURIComponent(`${v.name}, ${v.comuna}, Santiago, Chile`);
  const id = /^[\w-]{10,}$/.test(v.place_id || '') ? `&query_place_id=${v.place_id}` : '';
  return `https://www.google.com/maps/search/?api=1&query=${q}${id}`;
}

/** The venue's own menu page, or its site; only http(s). */
export function menuUrl(v) {
  return [v.menu_url, v.website].find((u) => /^https?:\/\//i.test(u || '')) || null;
}
