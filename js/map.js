// Leaflet is loaded as a classic script (vendor/leaflet) and read from window.L.
import { escHtml } from './utils.js';
import { money, pinLabel, band } from './format.js';

const SANTIAGO = [-33.43, -70.6];
let map = null;
let layer = null;
let hereMarker = null;
const markers = new Map(); // venue id -> marker

export function initMap(el, onPick) {
  const L = window.L;
  if (!L) {
    el.textContent = 'El mapa no pudo cargar.';
    return;
  }
  map = L.map(el, { zoomControl: true, attributionControl: true }).setView(SANTIAGO, 13);
  // OSM's standard tiles, darkened in CSS (.cs-map .leaflet-tile-pane) to sit in the dark page.
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  layer = L.layerGroup().addTo(map);
  map.on('popupopen', (e) => {
    const id = e.popup?._source?.options?.venueId;
    if (id) onPick(id, { fromMap: true });
  });
}

function popupHtml(v, styleLabel) {
  const items = v.items
    .slice()
    .sort((a, b) => a.price_clp - b.price_clp)
    .slice(0, 6)
    .map((i) => `<li><span>${escHtml(i.name)}</span><b>${money(i.price_clp)}</b></li>`)
    .join('');
  const link = [v.menu_url, v.website].find((u) => /^https?:\/\//i.test(u || ''));
  return `<div class="cs-pop">
    <strong class="cs-pop__name">${escHtml(v.name)}</strong>
    <span class="cs-pop__meta">${escHtml(v.comuna)} · ${escHtml(styleLabel)} desde ${money(v.price_clp)}</span>
    <ul class="cs-pop__items">${items}</ul>
    ${link ? `<a href="${escHtml(link)}" target="_blank" rel="noopener noreferrer">Ver la carta</a>` : ''}
  </div>`;
}

export function drawVenues(venues, overall, styleLabel, { fit = true } = {}) {
  const L = window.L;
  if (!map || !L) return;
  layer.clearLayers();
  markers.clear();
  for (const v of venues) {
    if (v.lat == null || v.lon == null) continue;
    const icon = L.divIcon({
      className: 'cs-pin-wrap',
      html: `<span class="cs-pin cs-pin--${band(v.price_clp, overall)}">${pinLabel(v.price_clp)}</span>`,
      iconSize: [56, 24],
      iconAnchor: [28, 12],
      popupAnchor: [0, -10],
    });
    const m = L.marker([v.lat, v.lon], { icon, venueId: v.id, title: `${v.name}: ${money(v.price_clp)}`, keyboard: true })
      .bindPopup(popupHtml(v, styleLabel), { maxWidth: 260 });
    m.addTo(layer);
    markers.set(v.id, m);
  }
  if (fit && markers.size) {
    const bounds = L.latLngBounds([...markers.values()].map((m) => m.getLatLng()));
    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
  }
}

export function focusVenue(id) {
  const m = markers.get(id);
  if (!m || !map) return;
  map.setView(m.getLatLng(), Math.max(map.getZoom(), 16), { animate: true });
  m.openPopup();
}

export function showHere(here) {
  const L = window.L;
  if (!map || !L) return;
  if (hereMarker) hereMarker.remove();
  hereMarker = L.circleMarker([here.lat, here.lon], { radius: 8, color: '#fff', weight: 2, fillColor: '#3b82f6', fillOpacity: 1 })
    .bindTooltip('Tú')
    .addTo(map);
  map.setView([here.lat, here.lon], 15);
}

/** Leaflet measures its box once; call after the map's panel becomes visible. */
export function refreshSize() {
  if (map) map.invalidateSize();
}
