// Entry point: load the snapshot, draw, wire events.
import { $ } from './utils.js';
import { state, loadSaved } from './state.js';
import { render, renderFooter } from './render.js';
import { initMap } from './map.js';
import { bindEvents, pickVenue } from './events.js';

async function init() {
  loadSaved(state);
  initMap($('map'), (id, opts) => pickVenue(state, id, opts));
  try {
    const res = await fetch('data/completos.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    state.data = await res.json();
  } catch {
    $('hero').innerHTML = '<p class="cs-hero__empty">No se pudieron cargar los precios. Recarga la página.</p>';
    return;
  }
  if (state.comuna && !state.data.meta.comunas.some((c) => c.comuna_code === state.comuna)) state.comuna = '';
  render(state);
  renderFooter(state);
  bindEvents(state);
}

init();
