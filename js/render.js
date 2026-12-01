import { $, escHtml } from './utils.js';
import { STYLES, current, visibleVenues } from './state.js';
import { money, decimal, km, readDate, band } from './format.js';
import { drawVenues } from './map.js';

const styleOf = (key) => STYLES.find((s) => s.key === key) || { short: key, noun: key, toppings: [] };
const styleShort = (key) => styleOf(key).short;

export function renderControls(s) {
  const chips = $('styleChips');
  chips.innerHTML = STYLES.map((st) => {
    const on = st.key === s.style;
    return `<button type="button" class="cs-chip" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-style="${st.key}">
      <span class="cs-dots" aria-hidden="true">${st.toppings.map((t) => `<i class="t-${t}"></i>`).join('')}</span>${escHtml(st.short)}</button>`;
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
  const st = styleOf(s.style);
  const label = s.data.meta.styles.find((x) => x.key === s.style)?.label || st.short;
  const hero = $('hero');
  const art = '<img class="cs-hero__art" src="logo.svg" alt="" width="132" height="132">';
  if (!stats || !stats.venues) {
    hero.innerHTML = `${art}<p class="cs-hero__empty">Ningún local de la muestra vende ${escHtml(st.noun.toLowerCase())} ${escHtml(where)}. Prueba otra comuna.</p>`;
    return;
  }
  const thin = stats.low_sample ? ' <span class="cs-badge" title="Menos de cinco locales">muestra chica</span>' : '';
  let vs = '';
  if (s.comuna && stats.vs_overall_pct != null && Math.abs(stats.vs_overall_pct) >= 0.5) {
    const up = stats.vs_overall_pct > 0;
    vs = `<li class="cs-fact cs-fact--${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${decimal(Math.abs(stats.vs_overall_pct))}% <small>${up ? 'más caro' : 'más barato'} que el total</small></li>`;
  }
  hero.innerHTML = `
    ${art}
    <div class="cs-hero__text">
      <span class="cs-hero__q">${escHtml(st.noun)} sale</span>
      <span class="cs-hero__price">${money(stats.median_clp)}</span>
      <span class="cs-hero__where">mediana ${escHtml(where)}<span class="cs-hero__label"> · ${escHtml(label)}</span></span>
      <ul class="cs-facts">
      <li class="cs-fact">${money(stats.min_clp)} <small>a</small> ${money(stats.max_clp)}</li>
      <li class="cs-fact">${stats.venues} <small>locales</small>${thin}</li>
      <li class="cs-fact">${decimal(stats.minutes_of_minimum_wage)} min <small>de sueldo mínimo</small></li>
      ${vs}
      </ul>
    </div>`;
}

export function renderComunas(s) {
  const block = current(s);
  const overall = block.overall;
  const rows = block.groups.slice().sort((a, b) => (a.median_clp ?? 1e9) - (b.median_clp ?? 1e9)).map((g, i) => {
    const on = g.comuna_code === s.comuna;
    const bar = g.median_clp && overall?.max_clp ? Math.round((g.median_clp / overall.max_clp) * 100) : 0;
    return `<button type="button" class="cs-crow${on ? ' is-on' : ''}" data-comuna="${escHtml(g.comuna_code)}" aria-pressed="${on}">
      <span class="cs-crow__rank" aria-hidden="true">${g.venues ? i + 1 : '–'}</span>
      <span class="cs-crow__name">${escHtml(g.comuna)}${g.low_sample && g.venues ? ' <span class="cs-badge">muestra chica</span>' : ''}</span>
      <span class="cs-crow__median">${g.venues ? money(g.median_clp) : 'sin locales'}</span>
      <span class="cs-crow__bar" aria-hidden="true"><span style="width:${bar}%"></span></span>
      <span class="cs-crow__meta">${g.venues ? `${g.venues} locales · de ${money(g.min_clp)} a ${money(g.max_clp)}` : ''}</span>
    </button>`;
  }).join('');
  $('comunaTable').innerHTML = rows || '<p class="cs-muted">Sin comunas.</p>';
}

export function renderVenues(s) {
  const venues = visibleVenues(s);
  const overall = current(s).overall;
  $('listTitle').textContent = s.here ? 'Más cerca de ti' : 'Del más barato';
  $('venueList').innerHTML = venues.map((v) => {
    const cheapest = v.items.slice().sort((a, b) => a.price_clp - b.price_clp)[0];
    const chain = v.chain ? '<span class="cs-badge cs-badge--soft" title="Misma carta en varias sucursales">cadena</span>' : '';
    return `<li>
      <button type="button" class="cs-venue${v.id === s.selected ? ' is-on' : ''}" data-venue="${escHtml(v.id)}">
        <span class="cs-venue__price cs-venue__price--${band(v.price_clp, overall)}">${money(v.price_clp)}</span>
        <span class="cs-venue__body">
          <span class="cs-venue__name">${escHtml(v.name)} ${chain}</span>
          <span class="cs-venue__meta">${escHtml(cheapest?.name || '')} · ${escHtml(v.comuna)}</span>
        </span>
        ${v._km != null && s.here ? `<span class="cs-venue__km">${km(v._km)}</span>` : ''}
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
