// Entry point: load the snapshot, draw, wire events.
import { $ } from './utils.js';
import { state, loadSaved, settle } from './state.js';
import { render, renderFooter } from './render.js';
import { initMap } from './map.js';
import { bindEvents, pickVenue } from './events.js';

async function init() {
  loadSaved(state);
  initMap($('map'), (id, opts) => pickVenue(state, id, opts));
  try {
    const res = await fetch('data/catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    state.data = await res.json();
  } catch {
    $('hero').innerHTML = '<p class="cs-hero__empty">No se pudieron cargar los precios. Recarga la página.</p>';
    return;
  }
  settle(state);
  render(state);
  renderFooter(state);
  bindEvents(state);
}

init();
