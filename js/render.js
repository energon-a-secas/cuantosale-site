import { $, escHtml } from './utils.js';
import { STYLES, current, visibleVenues } from './state.js';
import { money, decimal, km, pct, readDate, band } from './format.js';
import { drawVenues } from './map.js';

const styleShort = (key) => STYLES.find((s) => s.key === key)?.short || key;

export function renderControls(s) {
  const chips = $('styleChips');
  chips.innerHTML = STYLES.map((st) => {
    const on = st.key === s.style;
    return `<button type="button" class="cs-chip" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-style="${st.key}">
${escHtml(st.short)}</button>`;
  }).join('');

  const select = $('comunaSelect');
  const comunas = (s.data?.meta?.comunas || []).slice().sort((a, b) => a.comuna.localeCompare(b.comuna, 'es'));
  select.innerHTML = '<option value="">Todas las comunas</option>' + comunas
    .map((c) => `<option value="${escHtml(c.comuna_code)}">${escHtml(c.comuna)}</option>`).join('');
  select.value = s.comuna;
}

function heroFigures(s) {
  const block = current(s);
  if (!s.comuna) return { stats: block.overall, where: 'en las comunas cubiertas' };
  const g = block.groups.find((x) => x.comuna_code === s.comuna);
  return { stats: g, where: `en ${g?.comuna || 'esta comuna'}` };
}

export function renderHero(s) {
  const { stats, where } = heroFigures(s);
  const label = s.data.meta.styles.find((x) => x.key === s.style)?.label || styleShort(s.style);
  const hero = $('hero');
  if (!stats || !stats.venues) {
    hero.innerHTML = `<p class="cs-hero__empty">Ningún local de la muestra vende este tipo ${escHtml(where)}.</p>`;
    return;
  }
  const thin = stats.low_sample ? '<span class="cs-badge" title="Menos de cinco locales">muestra chica</span>' : '';
  const vs = s.comuna && stats.vs_overall_pct != null ? `<span class="cs-hero__vs">${pct(stats.vs_overall_pct)}</span>` : '';
  hero.innerHTML = `
    <div class="cs-hero__main">
      <span class="cs-hero__label">Mediana ${escHtml(where)}</span>
      <span class="cs-hero__price">${money(stats.median_clp)}</span>
      <span class="cs-hero__style">${escHtml(label)}</span>
    </div>
    <dl class="cs-hero__facts">
      <div><dt>Locales</dt><dd>${stats.venues} ${thin}</dd></div>
      <div><dt>Rango</dt><dd>${money(stats.min_clp)} a ${money(stats.max_clp)}</dd></div>
      <div><dt>Sueldo mínimo</dt><dd>${decimal(stats.minutes_of_minimum_wage)} min de trabajo</dd></div>
      ${vs ? `<div><dt>Comparado</dt><dd>${vs}</dd></div>` : ''}
    </dl>`;
}

export function renderComunas(s) {
  const block = current(s);
  const overall = block.overall;
  const rows = block.groups.slice().sort((a, b) => (a.median_clp ?? 1e9) - (b.median_clp ?? 1e9)).map((g) => {
    const on = g.comuna_code === s.comuna;
    const bar = g.median_clp && overall?.max_clp ? Math.round((g.median_clp / overall.max_clp) * 100) : 0;
    return `<button type="button" class="cs-crow${on ? ' is-on' : ''}" data-comuna="${escHtml(g.comuna_code)}" aria-pressed="${on}">
      <span class="cs-crow__name">${escHtml(g.comuna)}${g.low_sample && g.venues ? ' <span class="cs-badge">muestra chica</span>' : ''}</span>
      <span class="cs-crow__median">${g.venues ? money(g.median_clp) : 'sin locales'}</span>
      <span class="cs-crow__bar" aria-hidden="true"><span style="width:${bar}%"></span></span>
      <span class="cs-crow__meta">${g.venues ? `${g.venues} locales · ${money(g.min_clp)} a ${money(g.max_clp)}${g.vs_overall_pct != null ? ` · ${pct(g.vs_overall_pct)}` : ''}` : ''}</span>
    </button>`;
  }).join('');
  $('comunaTable').innerHTML = rows || '<p class="cs-muted">Sin comunas.</p>';
}

export function renderVenues(s) {
  const venues = visibleVenues(s);
  const overall = current(s).overall;
  $('listTitle').textContent = s.here ? 'Locales más cerca' : `Locales, del más barato`;
  $('venueList').innerHTML = venues.map((v) => {
    const cheapest = v.items.slice().sort((a, b) => a.price_clp - b.price_clp)[0];
    const chain = v.chain ? '<span class="cs-badge cs-badge--soft" title="Misma carta en varias sucursales">cadena</span>' : '';
    return `<li>
      <button type="button" class="cs-venue${v.id === s.selected ? ' is-on' : ''}" data-venue="${escHtml(v.id)}">
        <span class="cs-venue__price cs-venue__price--${band(v.price_clp, overall)}">${money(v.price_clp)}</span>
        <span class="cs-venue__body">
          <span class="cs-venue__name">${escHtml(v.name)} ${chain}</span>
          <span class="cs-venue__meta">${escHtml(cheapest?.name || '')} · ${escHtml(v.comuna)}${v._km != null && s.here ? ` · ${km(v._km)}` : ''}</span>
        </span>
      </button>
    </li>`;
  }).join('') || '<li class="cs-muted">Ningún local con este tipo en esta comuna.</li>';
  return venues;
}

export function renderLegend(s) {
  const o = current(s).overall;
  $('legend').innerHTML = o ? `
    <span><i class="cs-dot cs-dot--low"></i>hasta ${money(o.p25_clp)}</span>
    <span><i class="cs-dot cs-dot--mid"></i>medio</span>
    <span><i class="cs-dot cs-dot--high"></i>desde ${money(o.p75_clp)}</span>` : '';
}

export function renderFooter(s) {
  const m = s.data.meta;
  const el = $('attribution');
  if (el) el.textContent = `Cartas leídas del ${readDate(m.menus_read_from)} al ${readDate(m.menus_read_to)}: ${m.venues_with_menu} cartas de ${m.venues_scanned} locales revisados. Locales © OpenStreetMap (ODbL) y Overture Maps.`;
}

export function render(s, { fit = true } = {}) {
  if (!s.data) return;
  renderControls(s);
  renderHero(s);
  renderComunas(s);
  const venues = renderVenues(s);
  renderLegend(s);
  drawVenues(venues, current(s).overall, styleShort(s.style), { fit });
}
