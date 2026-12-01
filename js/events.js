import { $, showToast } from './utils.js';
import { category, save } from './state.js';
import { render, renderVenues } from './render.js';
import { focusVenue, showHere, refreshSize } from './map.js';

const phone = () => window.matchMedia('(max-width: 899px)').matches;

export function setTab(s, tab) {
  s.tab = tab;
  $('layout').dataset.tab = tab;
  for (const b of document.querySelectorAll('.cs-tab')) {
    const on = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  if (tab === 'map') requestAnimationFrame(refreshSize);
}

export function pickVenue(s, id, { fromMap = false } = {}) {
  s.selected = id;
  renderVenues(s);
  if (fromMap) return;
  if (phone()) setTab(s, 'map');
  requestAnimationFrame(() => focusVenue(id));
}

export function bindEvents(s) {
  $('styleChips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-style]');
    if (!chip || chip.dataset.style === s.style) return;
    s.style = chip.dataset.style;
    s.selected = null;
    save(s);
    render(s);
    $('styleChips').querySelector(`[data-style="${s.style}"]`)?.focus();
  });
  // Arrow keys move between radio chips, as a radiogroup should.
  $('styleChips').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const styles = category(s).styles;
    const i = styles.findIndex((st) => st.key === s.style);
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
    const next = styles[(i + step + styles.length) % styles.length];
    $('styleChips').querySelector(`[data-style="${next.key}"]`)?.click();
  });

  $('catBar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-category]');
    if (!b || b.dataset.category === s.category) return;
    s.category = b.dataset.category;
    s.style = category(s).styles[0].key;
    s.selected = null;
    save(s);
    render(s);
    $('catBar').querySelector(`[data-category="${s.category}"]`)?.focus();
  });
  $('catBar').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const cats = s.data.categories;
    const i = cats.findIndex((c) => c.key === s.category);
    const next = cats[(i + (e.key === 'ArrowLeft' ? -1 : 1) + cats.length) % cats.length];
    $('catBar').querySelector(`[data-category="${next.key}"]`)?.click();
  });

  $('comunaSelect').addEventListener('change', (e) => {
    s.comuna = e.target.value;
    save(s);
    render(s);
  });

  $('comunaTable').addEventListener('click', (e) => {
    const row = e.target.closest('[data-comuna]');
    if (!row) return;
    s.comuna = s.comuna === row.dataset.comuna ? '' : row.dataset.comuna;
    save(s);
    render(s);
    if (phone()) setTab(s, 'list');
  });

  $('venueList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-venue]');
    if (b) pickVenue(s, b.dataset.venue);
  });

  document.querySelector('.cs-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) setTab(s, b.dataset.tab);
  });

  $('nearMe').addEventListener('click', () => {
    if (s.here) {
      s.here = null;
      $('nearMe').setAttribute('aria-pressed', 'false');
      render(s);
      return;
    }
    if (!navigator.geolocation) {
      showToast('Este navegador no comparte ubicación.');
      return;
    }
    $('nearMe').disabled = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        s.here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        $('nearMe').disabled = false;
        $('nearMe').setAttribute('aria-pressed', 'true');
        render(s, { fit: false });
        showHere(s.here);
      },
      () => {
        $('nearMe').disabled = false;
        showToast('No se pudo leer tu ubicación.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  });

  window.matchMedia('(max-width: 899px)').addEventListener('change', () => requestAnimationFrame(refreshSize));
}
