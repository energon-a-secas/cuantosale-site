import { $, escHtml } from './utils.js';
import { TOPPINGS, category, current, visibleVenues } from './state.js';
import { money, decimal, km, readDate, band, kindLabel, googleMapsUrl, menuUrl } from './format.js';
import { drawVenues } from './map.js';

const icon = (name) => `icons/${name}.svg`;

export function renderControls(s) {
  $('catBar').innerHTML = s.data.categories.map((c) => {
    const on = c.key === s.category;
    return `<button type="button" class="cs-cat" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-category="${escHtml(c.key)}">
      <img src="${icon(c.icon)}" alt="" width="40" height="40"><span>${escHtml(c.label)}</span></button>`;
  }).join('');

  const cat = category(s);
  $('styleChips').innerHTML = cat.styles.map((st) => {
    const on = st.key === s.style;
    const dots = (TOPPINGS[st.key] && cat.key === 'completos')
      ? `<span class="cs-dots" aria-hidden="true">${TOPPINGS[st.key].map((t) => `<i class="t-${t}"></i>`).join('')}</span>` : '';
    return `<button type="button" class="cs-chip" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-style="${escHtml(st.key)}">
      ${dots}${escHtml(st.short)}</button>`;
  }).join('');

  const select = $('comunaSelect');
  const comunas = (s.data.meta.comunas || []).slice().sort((a, b) => a.comuna.localeCompare(b.comuna, 'es'));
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
  const cat = category(s);
  const st = current(s);
  const hero = $('hero');
  const art = `<img class="cs-hero__art" src="${icon(cat.icon)}" alt="" width="132" height="132">`;
  const firstPass = cat.source === 'menus'
    ? '<p class="cs-hero__note">Primera pasada: precios buscados por nombre en las cartas. Se van a refinar.</p>' : '';
  if (!stats || !stats.venues) {
    hero.innerHTML = `${art}<div class="cs-hero__text"><p class="cs-hero__empty">Ningún local de la muestra vende ${escHtml(st.noun.toLowerCase())} ${escHtml(where)}. Prueba otra comuna.</p></div>`;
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
      <span class="cs-hero__q">¿Cuánto sale ${escHtml(st.noun.toLowerCase())}?</span>
      <span class="cs-hero__price">${money(stats.median_clp)}</span>
      <span class="cs-hero__where">mediana ${escHtml(where)}<span class="cs-hero__label"> · ${escHtml(st.label)}</span></span>
      <ul class="cs-facts">
      <li class="cs-fact">${money(stats.min_clp)} <small>a</small> ${money(stats.max_clp)}</li>
      <li class="cs-fact">${stats.venues} <small>locales</small>${thin}</li>
      <li class="cs-fact">${decimal(stats.minutes_of_minimum_wage)} min <small>de sueldo mínimo</small></li>
      ${vs}
      </ul>
      ${firstPass}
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

const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
const MENU_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>';

export function venueActions(v) {
  const menu = menuUrl(v);
  return `<a class="cs-act" href="${escHtml(googleMapsUrl(v))}" target="_blank" rel="noopener noreferrer">${PIN_SVG}<span>Google Maps</span></a>
    ${menu ? `<a class="cs-act" href="${escHtml(menu)}" target="_blank" rel="noopener noreferrer">${MENU_SVG}<span>Carta</span></a>` : ''}`;
}

export function renderVenues(s) {
  const venues = visibleVenues(s);
  const overall = current(s).overall;
  $('listTitle').textContent = s.here ? 'Cerca de ti' : 'Dónde comer';
  $('venueList').innerHTML = venues.map((v) => {
    const cheapest = v.items.slice().sort((a, b) => a.price_clp - b.price_clp)[0];
    const pack = cheapest?.pack ? ` (${cheapest.pack} por ${money(cheapest.pack_price_clp)})` : '';
    const chain = v.chain ? ' · cadena' : '';
    const dist = v._km != null && s.here ? ` · ${km(v._km)}` : '';
    return `<li class="cs-venue${v.id === s.selected ? ' is-on' : ''}">
      <button type="button" class="cs-venue__main" data-venue="${escHtml(v.id)}" aria-label="${escHtml(v.name)}, ${money(v.price_clp)}, ver en el mapa">
        <span class="cs-venue__name">${escHtml(v.name)}</span>
        <span class="cs-venue__meta">${escHtml(kindLabel(v.kind))} · ${escHtml(v.comuna)}${chain}${dist}</span>
        <span class="cs-dish">
          <span class="cs-dish__name">${escHtml(cheapest?.name || '')}${escHtml(pack)}</span>
          <span class="cs-dish__leader" aria-hidden="true"></span>
          <span class="cs-dish__price cs-dish__price--${band(v.price_clp, overall)}">${money(v.price_clp)}</span>
        </span>
      </button>
      <div class="cs-venue__actions">${venueActions(v)}</div>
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
  drawVenues(venues, current(s).overall, current(s).short, { fit });
}
