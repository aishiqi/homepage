const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
const CATS = { s: 'Sights', w: 'Walks', f: 'Family & kids', b: 'Beaches', p: 'Parks', v: 'Views', r: 'Redwoods', a: 'Animals', m: 'Museums', n: 'Towns', h: 'History', e: 'Food & wine' };
const FEED_STEP = 8;

// A photo is [path on Commons, width, height, author, license, license address].
const photo = (p, width) => {
  const file = p[0].split('/').pop();
  return p[1] > width ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${p[0]}/${width}px-${file}` : `https://upload.wikimedia.org/wikipedia/commons/${p[0]}`;
};
const img = (p, width, alt, sizes) => `<img src="${photo(p, width)}"${sizes ? ` srcset="${[330, 500, 960].map((w) => `${photo(p, w)} ${w}w`).join(',')}" sizes="${sizes}"` : ''} alt="${esc(alt)}" loading="lazy" decoding="async">`;

let licences = [], places = [], shown = [], drawn = 0, map, pins, markers = {};
const state = { q: '', cat: '', area: '', within: '', sort: '', view: 'list' };
const byId = (id) => places.find((p) => p.id === id);
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '');

// Every order starts from the hand-made one, so equal places keep it.
const SORTS = { near: (a, b) => a.miles - b.miles, name: (a, b) => a.name.localeCompare(b.name), city: (a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name), photos: (a, b) => b.photos.length - a.photos.length };
let here = null, meDot; // the visitor's position stays in this page
const nearMe = () => !!here && (state.sort === 'near' || !!state.within);
const away = (p) => (nearMe() ? `${p.miles < 10 ? p.miles.toFixed(1) : Math.round(p.miles).toLocaleString('en')} mi away` : '');
let noteOff;
function note(text) { const n = $('#note'); n.textContent = text; n.hidden = false; clearTimeout(noteOff); noteOff = setTimeout(() => { n.hidden = true; }, 7000); }
function locate() {
  return new Promise((done, fail) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition(done, fail, { timeout: 15000, maximumAge: 300000 }) : fail({ code: 2 }))).then(({ coords }) => {
    here = [coords.latitude, coords.longitude];
    const rad = Math.PI / 180, [y, x] = here;
    for (const p of places) p.miles = 7917.5 * Math.asin(Math.sqrt(Math.sin(((p.at[0] - y) * rad) / 2) ** 2 + Math.cos(y * rad) * Math.cos(p.at[0] * rad) * Math.sin(((p.at[1] - x) * rad) / 2) ** 2));
  });
}
/** Sorts by distance or keeps only places nearby. Both need to know where the visitor is. */
const waiting = {}; // choices that wait for the position
async function useDistance(select, key) {
  const { value } = select, box = select.parentElement;
  delete waiting[key]; box.classList.remove('busy');
  if (key === 'within' ? value : value === 'near') {
    const mine = waiting[key] = { value }; box.classList.add('busy');
    let e; try { await locate(); } catch (x) { e = x; }
    if (waiting[key] !== mine) return; // something else was chosen meanwhile
    delete waiting[key]; box.classList.remove('busy');
    if (e) {
      select.value = state[key];
      note(e.code === 1 ? 'To use distance, allow this site to use your location in your browser settings.' : 'Your location could not be found. Please try again.');
      return;
    }
  }
  $('#note').hidden = true;
  change({ [key]: value });
}

function links(p) {
  const at = encodeURIComponent(`${p.name}, ${p.city}, CA`);
  return `<a href="https://www.google.com/maps/dir/?api=1&destination=${at}" target="_blank" rel="noopener">Directions</a>${p.site ? `<a href="${esc(p.site)}" target="_blank" rel="noopener">Official site</a>` : ''}`;
}
/** Photos shown per place: 8, or in full width as many as fill whole rows. The large photo takes four cells and the last one two. */
let wide = localStorage.getItem('wide') !== '0';
const wideFits = matchMedia('(min-width:1100px)'), phone = matchMedia('(max-width:720px)');
// Photo size: large, medium, or compact with two rows instead of three. Phones have one layout.
const SIZES = ['large', 'medium', 'compact'];
let photoSize = SIZES.find((x) => x === localStorage.getItem('photo-size')) ?? 'large';
function columns() {
  if (phone.matches) return 4;
  const full = wide && wideFits.matches;
  if (photoSize === 'large') return !full ? 4 : innerWidth >= 2500 ? 6 : innerWidth >= 1900 ? 5 : 4;
  return full ? (innerWidth >= 2300 ? 10 : innerWidth >= 1700 ? 8 : 6) : photoSize === 'compact' ? 6 : 4;
}
/** The pattern of a full page for a place with n photos: its columns and how many photos it holds. */
function pattern(n, cols) {
  if (photoSize === 'compact' && !phone.matches) { const c = Math.min(cols, Math.floor((n + 4) / 2)); return n < 8 ? [4, n] : [c, c * 2 - 4]; }
  for (const rows of photoSize === 'medium' ? [3, 2] : [3]) if (cols > 4 && cols * rows - 4 > 8 && n >= cols * rows - 4) return [cols, cols * rows - 4];
  return [4, Math.min(n, 8)];
}
/** All photos of a place on pages that swipe sideways. Full pages share one pattern; what is left over is spread evenly over the last page. */
function shots(p) {
  const n = p.photos.length, [cols, k] = pattern(n, columns());
  const tile = (i, size) => `<button type="button" data-one="${i}" data-id="${p.id}"${i < k ? '' : ' tabindex="-1"'} aria-label="Photo ${i + 1} of ${esc(p.name)}">${img(p.photos[i], 500, '', size)}</button>`;
  const run = (from, to, f) => Array.from({ length: to - from }, (_, i) => f(from + i, i)).join('');
  const size = (i) => (cols === 4 ? (i ? '(max-width:720px) 50vw, 25vw' : '(max-width:720px) 100vw, 50vw') : `${Math.round((i ? 100 : 200) / cols)}vw`);
  const pages = [];
  for (let at = 0; at < n; at += k) {
    const m = Math.min(k, n - at);
    if (m === k) { pages.push(`<div class="page${k < 8 ? ' few' : ''}"${cols > 4 ? ` style="--cols:${cols}"` : ''}>${run(at, at + m, (x, i) => tile(x, size(i)))}</div>`); continue; }
    const rows = phone.matches ? Math.min(4, Math.ceil(m / 2)) : Math.min(photoSize === 'compact' ? 2 : 3, Math.ceil(m / (cols * 0.75)));
    pages.push(`<div class="page rest">${run(0, rows, (r) => { const a = at + Math.floor((m * r) / rows), b = at + Math.floor((m * (r + 1)) / rows); return `<div>${run(a, b, (x) => tile(x, `${Math.round(100 / (b - a))}vw`))}</div>`; })}</div>`);
  }
  return `<div class="strip"><div class="shots">${pages.join('')}</div>${pages.length > 1 ? `<button type="button" class="turn back" data-turn="-1" aria-label="Previous photos of ${esc(p.name)}" hidden>${CHEVRON}</button><button type="button" class="turn" data-turn="1" aria-label="More photos of ${esc(p.name)}">${CHEVRON}</button><span class="at" aria-hidden="true">1 / ${pages.length}</span>` : ''}<button type="button" class="all" data-all data-id="${p.id}" aria-label="See all ${n} photos of ${esc(p.name)}">See all ${n} photos</button></div>`;
}
const CHEVRON = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m7.500 4 6 6-6 6"/></svg>';
/** Loads the photos on the next page before it is reached. */
function ready(row, page) { for (const e of row.children[page]?.querySelectorAll('img[data-src]') ?? []) { e.src = e.dataset.src; e.removeAttribute('data-src'); } for (const e of row.children[page]?.querySelectorAll('img[loading=lazy]') ?? []) e.loading = 'eager'; }
function turned(row) {
  const strip = row.parentElement, last = row.children.length - 1, now = Math.round(row.scrollLeft / row.clientWidth);
  ready(row, now); ready(row, now + 1);
  if (!last || strip.dataset.now === String(now)) return;
  strip.dataset.now = now;
  $('.at', strip).textContent = `${now + 1} / ${last + 1}`;
  $('.turn.back', strip).hidden = now === 0; $('.turn:not(.back)', strip).hidden = now === last;
}
document.addEventListener('scroll', (e) => { if (e.target.classList?.contains('shots')) turned(e.target); }, { capture: true, passive: true });
for (const t of ['pointerover', 'touchstart']) document.addEventListener(t, (e) => { const row = e.target.closest?.('.strip')?.firstElementChild; if (row) turned(row); }, { passive: true });

function card(p) {
  return `<article class="place" id="${p.id}">
  <div class="head"><div><h2>${esc(p.name)}</h2><p class="where">${esc(p.city === p.region ? p.city : `${p.city}, ${p.region}`)} · ${[...p.cats].map((c) => CATS[c]).join(', ')}</p><p class="addr">${esc([p.addr, away(p)].filter(Boolean).join(' · '))}</p><p class="desc">${esc(p.desc)}</p></div>
  <div class="acts"><button type="button" data-map="${p.id}">On the map</button>${links(p)}</div></div>
  ${shots(p)}
</article>`;
}
let laidOut = '';
/** Applies the width and redraws the photos when their number changes, keeping the place being read where it is. */
function layOut() {
  const now = `${photoSize} ${wide} ${columns()} ${phone.matches}`; if (now === laidOut) return;
  laidOut = now;
  const reading = [...document.querySelectorAll('.place')].find((e) => e.getBoundingClientRect().bottom > 160), y = reading?.getBoundingClientRect().top;
  document.documentElement.classList.toggle('wide', wide && wideFits.matches);
  document.documentElement.dataset.size = $('#size').value = photoSize;
  $('#wide').title = wide ? 'Narrower page' : 'Full width'; $('#wide').setAttribute('aria-label', $('#wide').title);
  for (const e of document.querySelectorAll('.place')) $('.strip', e).outerHTML = shots(byId(e.id));
  map?.invalidateSize();
  if (reading && scrollY > $('.mast').offsetHeight) scrollBy(0, reading.getBoundingClientRect().top - y);
  fill();
  fitCats();
}
function drawMore() {
  const next = shown.slice(drawn, drawn + FEED_STEP);
  if (!next.length) return false;
  $('#feed').insertAdjacentHTML('beforeend', next.map(card).join(''));
  drawn += next.length;
  return true;
}
const moreSeen = new IntersectionObserver(([e]) => { if (e.isIntersecting) fill(); }, { rootMargin: '1200px' });
function fill() { if (state.view === 'list' && drawMore()) requestAnimationFrame(() => { if ($('#more').getBoundingClientRect().top < innerHeight + 1200) fill(); }); }

const fits = (p, s) => (!s.within || p.miles <= +s.within) && (!s.cat || p.cats.includes(s.cat)) && (!s.area || s.area === p.region || s.area === `${p.region}/${p.city}`) && plain(s.q).split(/\s+/).every((w) => p.text.includes(w));
function apply() {
  shown = places.filter((p) => fits(p, state)); if (SORTS[state.sort]) shown.sort(SORTS[state.sort]); drawn = 0;
  $('#feed').innerHTML = shown.length ? '' : '<div class="none"><p>No places match all of these filters.</p><button type="button" id="clear">Show all places</button></div>';
  $('#count').textContent = shown.length ? `${shown.length} ${shown.length === 1 ? 'place' : 'places'}` : '';
  for (const b of document.querySelectorAll('[data-cat]')) b.setAttribute('aria-pressed', b.dataset.cat === state.cat);
  fitCats();
  $('#area').value = state.area; for (const key of ['sort', 'within']) $(`#${key}`).value = (waiting[key] ?? { value: state[key] }).value; if ($('#q').value !== state.q) $('#q').value = state.q;
  document.body.classList.toggle('mapping', state.view === 'map');
  $('#list').hidden = state.view === 'map'; $('#mapview').hidden = state.view !== 'map';
  $('#to-list').setAttribute('aria-pressed', state.view === 'list'); $('#to-map').setAttribute('aria-pressed', state.view === 'map');
  const h = new URLSearchParams(Object.entries(state).filter(([k, v]) => v && !(k === 'view' && v === 'list'))).toString();
  history.replaceState(history.state, '', h ? `#${h}` : location.pathname + location.search);
  state.view === 'map' ? drawMap() : fill();
}
/** Changing a filter far down the feed brings the start of the new results into view. */
function change(part) { history.replaceState(null, ''); Object.assign(state, part); const top = $('.mast').offsetHeight; apply(); if (state.view === 'map' || scrollY > top) scrollTo(0, top); }

/** A round photo on the map. */
function dot(p, count) { return L.divIcon({ className: `dot${count ? ' many' : ''}`, iconSize: null, html: `<img src="${photo(p.photos[0], 120)}" alt="" decoding="async">${count ? `<span>${count}</span>` : ''}` }); }

// Cards on the map. how: 'auto' comes and goes with the zoom, 'open' was opened from its photo or the list and gives way to the next one, 'kept' was clicked and stays until it is closed.
const cards = new Map(), closed = new Set(), CARDS_FROM = 14;
/** Card width at this zoom: larger when closer, and never more than about half the map. */
function cardWidth(how) {
  const { x, y } = map.getSize(), grown = 170 + Math.max(0, map.getZoom() - CARDS_FROM) * 45;
  return Math.round(Math.min(how === 'auto' ? grown : Math.max(250, grown), 340, x - 32, Math.max(how === 'auto' ? 160 : 230, (y / 2 - 120) / 0.66)));
}
const dotSize = () => (map.getZoom() < 11 ? 36 : map.getZoom() < CARDS_FROM ? 44 : 54);
function show(p, how) {
  if (how === 'open') for (const c of [...cards.values()]) if (c.how === 'open' && c.p !== p) drop(c);
  let c = cards.get(p.id);
  if (c) { if (how === 'open' && c.how === 'auto') { c.how = 'open'; size(c); mark(c); dealCards(); } return c; }
  const box = document.createElement('div'), n = p.photos.length;
  box.innerHTML = `<div class="strip"><div class="shots">${p.photos.map((f, i) => `<div class="slide"><img ${i ? 'data-' : ''}src="${photo(f, 500)}" alt="${esc(p.name)}, photo ${i + 1}" decoding="async"></div>`).join('')}</div>${n > 1 ? `<button type="button" class="turn back" data-turn="-1" aria-label="Previous photo of ${esc(p.name)}" hidden>${CHEVRON}</button><button type="button" class="turn" data-turn="1" aria-label="Next photo of ${esc(p.name)}">${CHEVRON}</button><span class="at" aria-hidden="true">1 / ${n}</span>` : ''}</div>
  <div class="about"><b>${esc(p.name)}</b><div class="more"><p>${esc(p.addr || p.city)}</p><p class="acts"><button type="button" data-read="${p.id}" aria-label="Details of ${esc(p.name)}">Details</button>${links(p).split('</a>')[0]}</a></p></div></div>`;
  c = { p, how, at: 0, pop: L.popup({ autoClose: false, closeOnClick: false, autoPan: how === 'open' && !history.state?.map, autoPanPadding: [16, 16], minWidth: 0, maxWidth: 400, offset: [0, 5 - dotSize() / 2] }).setLatLng(p.at).setContent(box) };
  cards.set(p.id, c);
  c.pop.on('remove', () => { if (cards.get(p.id) !== c) return; cards.delete(p.id); closed.add(p.id); mark(c, false); dealCards(); }); // its own close button
  const row = $('.shots', box);
  c.width = cardWidth(how); box.style.width = `${c.width}px`; box.className = `mini ${how}`;
  c.pop.addTo(map);
  const el = c.pop.getElement(), { off, on, stopPropagation: stop } = L.DomEvent;
  // Zooming and pinching work over a card too. One finger or a sideways scroll on the photos turns them.
  off(c.pop._contentNode, 'wheel', stop); off(el, 'touchstart', stop);
  row.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.stopPropagation(); });
  el.addEventListener('touchstart', (e) => { if (e.touches.length === 1 && row.contains(e.target)) { e.stopPropagation(); turned(row); } }, { passive: true });
  row.addEventListener('scroll', () => { if (row.clientWidth) c.at = Math.round(row.scrollLeft / row.clientWidth); }, { passive: true });
  const keep = () => { if (c.how === 'kept' || !cards.has(p.id)) return; c.how = 'kept'; size(c); mark(c); dealCards(); };
  el.addEventListener('click', (e) => { if (!e.target.closest('.leaflet-popup-close-button, [data-read]')) keep(); });
  row.addEventListener('touchend', () => { if (row.scrollLeft % row.clientWidth > 8) keep(); }, { passive: true }); // swiping counts as well
  mark(c);
  if (how === 'open') dealCards();
  return c;
}
function drop(c) { cards.delete(c.p.id); c.pop.remove(); mark(c, false); }
/** Refits an open card without losing the photo it is on. */
function size(c) {
  const box = c.pop.getContent(), row = $('.shots', box), at = c.at;
  c.width = cardWidth(c.how); box.style.width = `${c.width}px`; box.className = `mini ${c.how}`;
  c.pop.options.offset = [0, 5 - dotSize() / 2];
  c.pop._updateLayout(); c.pop._updatePosition(); // update() would put the content in again and lose the photo
  row.scrollTo({ left: at * row.clientWidth, behavior: 'instant' });
}
/** Marks the opened place in the list. */
function mark(c, on = c.how !== 'auto') {
  const row = $(`#side [data-pin="${c.p.id}"]`); if (!row) return;
  const was = row.hasAttribute('aria-current'); row.toggleAttribute('aria-current', on);
  if (on && !was) row.scrollIntoView({ block: 'nearest', inline: 'center' });
}
/** Close up, opens cards for the places in sight wherever there is room, best known first. Further out, only the opened and kept ones stay. */
function dealCards() {
  if (!map || state.view !== 'map') return;
  const zoom = map.getZoom(), view = map.getSize(), d = dotSize();
  map.getContainer().style.setProperty('--dot', `${d}px`);
  if (zoom < CARDS_FROM) closed.clear();
  const taken = [], room = (c, w, h) => { const { x, y } = map.latLngToContainerPoint(c.at); return { l: x - w / 2, r: x + w / 2, t: y - d / 2 - 14 - h, b: y - d / 2 }; };
  const clash = (a) => taken.some((b) => a.l < b.r + 6 && b.l < a.r + 6 && a.t < b.b + 6 && b.t < a.b + 6);
  for (const c of cards.values()) if (c.how !== 'auto') { if (c.width !== cardWidth(c.how) || c.pop.options.offset[1] !== 5 - d / 2) size(c); taken.push(room(c.p, c.width, c.pop.getContent().offsetHeight)); }
  const w = cardWidth('auto'), h = w * 0.66 + (w < 210 ? 42 : 112), want = new Set();
  if (zoom >= CARDS_FROM) {
    const open = (p) => cards.get(p.id)?.how === 'auto';
    for (const p of [...shown.filter(open), ...shown.filter((p) => !cards.has(p.id) && !closed.has(p.id))]) {
      const a = room(p, w, h);
      if (a.l < 0 || a.r > view.x || a.t < 0 || a.b > view.y || clash(a)) continue;
      taken.push(a); want.add(p);
    }
  }
  for (const c of [...cards.values()]) if (c.how === 'auto') { if (!want.has(c.p)) drop(c); else if (c.width !== w || c.pop.options.offset[1] !== 5 - d / 2) size(c); }
  for (const p of want) if (!cards.has(p.id)) show(p, 'auto');
  for (const c of cards.values()) c.pop.getContent().classList.toggle('small', c.how === 'auto' && w < 210);
}

/** While the mouse is on a place in the list, points it out on the map: above the place, or at the edge with an arrow towards it. */
let hinted = '';
function hint(id) {
  if (id === hinted) return;
  hinted = id; $('#hint')?.remove(); for (const e of document.querySelectorAll('#map .hot')) e.classList.remove('hot');
  const p = id && shown.find((x) => x.id === id); if (!p || !map || state.view !== 'map') return;
  const { x: W, y: H } = map.getSize(), { x, y } = map.latLngToContainerPoint(p.at), inside = x >= 0 && x <= W && y >= 0 && y <= H, m = markers[id];
  if (inside) (pins.getVisibleParent(m) ?? m)._icon?.classList.add('hot');
  const c = cards.get(id); if (c && inside) { c.pop.getElement().classList.add('hot'); return; }
  const el = document.createElement('div'); el.id = 'hint'; el.className = inside ? '' : 'far';
  el.innerHTML = `<div>${img(p.photos[0], 500, '').replace('lazy', 'eager')}<p><b>${esc(p.name)}</b>${esc(p.addr || p.city)}</p></div><i></i>`;
  map.getContainer().append(el);
  const w = el.offsetWidth, h = el.offsetHeight, gap = dotSize() / 2 + 13, fit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let cx, cy, ax, ay, turn; // the middle of the card, the arrow, and where it points
  if (inside) {
    const above = y - gap - h >= 6;
    cx = fit(x, w / 2 + 8, W - w / 2 - 8); cy = fit(above ? y - gap - h / 2 : y + gap + h / 2, h / 2 + 6, H - h / 2 - 6);
    ax = fit(x, cx - w / 2 + 20, cx + w / 2 - 20); ay = above ? cy + h / 2 + 5 : cy - h / 2 - 5; turn = above ? 90 : -90;
  } else {
    const dx = x - W / 2, dy = y - H / 2, k = Math.min((W / 2 - w / 2 - 46) / Math.abs(dx || 1e-9), (H / 2 - h / 2 - 46) / Math.abs(dy || 1e-9));
    cx = W / 2 + dx * k; cy = H / 2 + dy * k;
    const ex = x - cx, ey = y - cy, j = Math.min((w / 2 + 22) / Math.abs(ex || 1e-9), (h / 2 + 22) / Math.abs(ey || 1e-9));
    ax = cx + ex * j; ay = cy + ey * j; turn = (Math.atan2(ey, ex) * 180) / Math.PI;
  }
  el.style.translate = `${Math.round(cx - w / 2)}px ${Math.round(cy - h / 2)}px`;
  $('i', el).style.cssText = `left:${ax - cx + w / 2}px;top:${ay - cy + h / 2}px;rotate:${turn}deg`;
}
$('#side').addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') hint(e.target.closest('[data-pin]')?.dataset.pin ?? ''); });
$('#side').addEventListener('pointerleave', () => hint(''));
$('#side').addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) hint(e.target.dataset.pin ?? ''); });
$('#side').addEventListener('focusout', () => hint(''));

let mapped = '';
function drawMap() {
  if (!map) {
    map = L.map('map', { zoomControl: false }).setView([37.75, -122.3], 9);
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    // A group shows the photo of its best known place and a count.
    pins = L.markerClusterGroup({ maxClusterRadius: 16, disableClusteringAtZoom: 13, showCoverageOnHover: false, iconCreateFunction: (c) => dot(c.getAllChildMarkers().reduce((a, m) => (m.rank < a.rank ? m : a)).place, c.getChildCount()) }).addTo(map);
    map.on('moveend resize', dealCards).on('movestart zoomstart', () => hint('')).on('click', () => { for (const c of cards.values()) if (c.how === 'open') drop(c); });
  }
  const set = shown.map((p) => p.id).sort().join() + nearMe() + state.within, sameSet = set === mapped; mapped = set;
  hint(''); map.invalidateSize(); pins.clearLayers(); markers = {};
  meDot?.remove(); meDot = nearMe() ? L.layerGroup([...(state.within ? [L.circle(here, { radius: state.within * 1609.344, interactive: false, color: '#1a6fd6', weight: 2, fillOpacity: 0.05 })] : []), L.circleMarker(here, { radius: 8, color: '#fff', weight: 3, fillColor: '#1a6fd6', fillOpacity: 1 }).bindTooltip('You are here')]).addTo(map) : null;
  for (const c of [...cards.values()]) shown.includes(c.p) ? size(c) : drop(c);
  pins.addLayers(shown.map((p, i) => {
    const m = markers[p.id] = L.marker(p.at, { title: p.name, alt: p.name, icon: dot(p), riseOnHover: true });
    m.place = p; m.rank = i;
    return m.on('click', () => show(p, 'open'));
  }));
  $('#side').innerHTML = shown.map((p) => `<button type="button" class="item" data-pin="${p.id}">${img(p.photos[0], 250, '')}<span><b>${esc(p.name)}</b><span>${esc([p.city, away(p)].filter(Boolean).join(' · '))}</span></span></button>`).join('') || '<div class="none wrap"><p>No places match all of these filters.</p><button type="button" id="clear">Show all places</button></div>';
  $('#side').scrollTo(0, 0);
  // A new order alone leaves the map where it is. By distance, it shows the visitor and the closest places.
  if ((shown.length || state.within) && !sameSet) map.fitBounds(L.latLngBounds(state.within ? ((b) => [b.getSouthWest(), b.getNorthEast()])(L.latLng(here).toBounds(state.within * 3218.7)) : nearMe() ? [here, ...shown.slice(0, 8).map((p) => p.at)] : shown.map((p) => p.at)), { padding: [40, 40], maxZoom: 13, animate: false });
  dealCards();
}
function pin(id) { hint(''); const m = markers[id]; if (!m) return; if (map.getZoom() < 12) map.setView(m.getLatLng(), 12, { animate: false }); show(m.place, 'open'); }
/** Opens a place's details from the map. The map's position and cards go into the browser history, so Back returns to them. */
function leaveMap(id) {
  const { lat, lng } = map.getCenter();
  history.replaceState({ map: { at: [lat, lng], zoom: map.getZoom(), y: scrollY, cards: [...cards.values()].filter((c) => c.how !== 'auto' || c.p.id === id).map((c) => [c.p.id, c.how === 'auto' ? 'open' : c.how, c.at]) } }, '');
  history.pushState({ read: id }, '');
  read(id);
}
function backToMap(m) {
  map.setView(m.at, m.zoom, { animate: false });
  for (const [id, how, at] of m.cards) { const p = shown.find((x) => x.id === id); if (!p) continue; const c = show(p, how); c.how = how; c.at = at; size(c); mark(c); }
  dealCards(); scrollTo({ top: m.y, behavior: 'instant' });
  history.replaceState(null, '');
}
function read(id) {
  if (!shown.some((p) => p.id === id)) Object.assign(state, { q: '', cat: '', area: '', within: '' });
  state.view = 'list'; apply();
  while (!document.getElementById(id) && drawMore());
  document.getElementById(id)?.scrollIntoView();
}

// The photo windows. Each one is a step in the browser history, so Back closes it.
let open = null; // { p, i }
const all = $('#all'), one = $('#one');
function showAll(p) {
  $('#all-title').textContent = `${p.name}: ${p.photos.length} photos`;
  $('.grid', all).innerHTML = p.photos.map((f, i) => `<button type="button" data-one="${i}" data-id="${p.id}" aria-label="Photo ${i + 1} of ${esc(p.name)}" style="aspect-ratio:${f[1]}/${f[2]}">${img(f, 500, '')}</button>`).join('');
  all.showModal(); all.scrollTop = 0; history.pushState({ box: 1 }, '');
}
function showOne(p, i) {
  const f = p.photos[i], [path, , , by, l] = f, [lic, url] = licences[l], page = `https://commons.wikimedia.org/wiki/File:${path.split('/').pop()}`;
  open = { p, i };
  const pic = $('img', one); pic.src = photo(f, 500); pic.alt = `${p.name}, photo ${i + 1} of ${p.photos.length}`;
  const big = new Image(); big.src = photo(f, innerWidth * devicePixelRatio > 1400 ? 1920 : 1280); big.onload = () => { if (open?.p === p && open.i === i) pic.src = big.src; };
  $('.credit', one).innerHTML = `<span>${esc(p.name)}, ${i + 1} of ${p.photos.length}</span><span>Photo: <a href="${esc(page)}" target="_blank" rel="noopener">${esc(by)}</a>, ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(lic)}</a>` : esc(lic)}</span>`;
  if (!one.open) { one.showModal(); history.pushState({ box: 1 }, ''); }
}
const step = (d) => open && showOne(open.p, (open.i + d + open.p.photos.length) % open.p.photos.length);
for (const d of [all, one]) {
  d.addEventListener('cancel', (e) => { e.preventDefault(); history.back(); });
  $('.x', d).onclick = () => history.back();
}
addEventListener('popstate', () => { if (one.open) { one.close(); open = null; $('img', one).removeAttribute('src'); } else if (all.open) all.close(); else fromAddress(); });
$('.prev', one).onclick = () => step(-1); $('.next', one).onclick = () => step(1);
one.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
let from = null;
one.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
one.addEventListener('touchend', (e) => { if (from === null || visualViewport.scale > 1.05) return; const d = e.changedTouches[0].clientX - from; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); });

/** Shows More when the categories do not fit on one line, and keeps the chosen one in sight. */
function fitCats() {
  const row = $('#cats'), more = $('#more-cats');
  more.hidden = true; more.hidden = row.scrollWidth <= row.clientWidth + 1;
  if (more.hidden) openCats(false);
  const on = $('[aria-pressed=true]', row); if (!on) return;
  const a = on.offsetLeft - row.offsetLeft, b = a + on.offsetWidth;
  if (a < row.scrollLeft || b > row.scrollLeft + row.clientWidth) row.scrollLeft = b <= row.clientWidth ? 0 : a - 24;
}
function openCats(yes) { $('#all-cats').hidden = !yes; $('#more-cats').setAttribute('aria-expanded', yes); }
$('#more-cats').onclick = () => openCats($('#all-cats').hidden);
addEventListener('resize', fitCats);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#all-cats').hidden) { openCats(false); $('#more-cats').focus(); } });

document.addEventListener('click', (e) => {
  if (!e.target.closest('#more-cats, #all-cats') || e.target.closest('[data-cat]')) openCats(false);
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.turn) { const row = b.parentElement.firstElementChild; row.scrollTo({ left: (Math.round(row.scrollLeft / row.clientWidth) + +d.turn) * (row.clientWidth + parseFloat(getComputedStyle(row).columnGap)), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  else if ('all' in d) showAll(byId(d.id));
  else if ('one' in d) showOne(byId(d.id), +d.one);
  else if (d.map) { if (!shown.some((p) => p.id === d.map)) return; change({ view: 'map' }); pin(d.map); }
  else if (d.pin) pin(d.pin);
  else if (d.read) leaveMap(d.read);
  else if ('cat' in d) change({ cat: d.cat === state.cat ? '' : d.cat });
  else if (b.id === 'clear') { delete waiting.within; $('#ranging').classList.remove('busy'); change({ q: '', cat: '', area: '', within: '' }); }
});
$('#wide').onclick = () => { wide = !wide; localStorage.setItem('wide', wide ? 1 : 0); layOut(); };
addEventListener('resize', layOut);
$('#to-list').onclick = () => change({ view: 'list' }); $('#to-map').onclick = () => change({ view: 'map' });
$('#area').onchange = (e) => change({ area: e.target.value });
$('#size').onchange = (e) => { photoSize = e.target.value; localStorage.setItem('photo-size', photoSize); layOut(); };
$('#sort').onchange = (e) => useDistance(e.target, 'sort'); $('#within').onchange = (e) => useDistance(e.target, 'within');
$('#q').oninput = (e) => change({ q: e.target.value });
new ResizeObserver(([e]) => { document.documentElement.style.setProperty('--bar', `${$('#bar').offsetHeight}px`); map?.invalidateSize(); }).observe($('#bar'));

function fromAddress() {
  const h = location.hash.slice(1), id = byId(h) && h, s = new URLSearchParams(id ? '' : h);
  Object.assign(state, { q: s.get('q') ?? '', cat: CATS[s.get('cat')] ? s.get('cat') : '', area: s.get('area') ?? '', within: here && [...$('#within').options].some((o) => o.value === s.get('within')) ? s.get('within') : '', sort: SORTS[s.get('sort')] && (s.get('sort') !== 'near' || here) ? s.get('sort') : '', view: s.get('view') === 'map' ? 'map' : 'list' });
  if (![...$('#area').options].some((o) => o.value === state.area)) state.area = '';
  const was = history.state;
  if (id ?? was?.read) return read(id || was.read);
  apply();
  if (was?.map && state.view === 'map') backToMap(was.map);
}
fetch('data.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw r; return r.json(); }).then((data) => {
  licences = data.licences; const list = data.places;
  places = list.map((p) => ({ ...p, text: plain([p.name, p.city, p.region, p.addr, p.desc, ...[...p.cats].map((c) => CATS[c])].join(' ')) }));
  $('#all-cats').innerHTML = $('#cats').innerHTML = `<button type="button" data-cat="">All</button>${Object.entries(CATS).filter(([c]) => places.some((p) => p.cats.includes(c))).map(([c, t]) => `<button type="button" data-cat="${c}">${esc(t)}</button>`).join('')}`;
  const areas = {};
  for (const p of places) (areas[p.region] ??= new Set()).add(p.city);
  $('#area').innerHTML = `<option value="">All locations</option>${Object.entries(areas).map(([r, set]) => (set.size === 1 && set.has(r) ? `<option>${esc(r)}</option>` : `<optgroup label="${esc(r)}"><option value="${esc(r)}">All of ${esc(r)}</option>${[...set].sort().map((c) => `<option value="${esc(`${r}/${c}`)}">${esc(c)}</option>`).join('')}</optgroup>`)).join('')}`;
  layOut();
  fromAddress();
  moreSeen.observe($('#more'));
}).catch((e) => { console.error(e); $('#count').textContent = 'The places could not be loaded. Please reload the page.'; });
