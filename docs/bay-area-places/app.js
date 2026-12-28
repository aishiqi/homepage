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
const state = { q: '', cat: '', area: '', sort: '', view: 'list' };
const byId = (id) => places.find((p) => p.id === id);
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '');

// Every order starts from the hand-made one, so equal places keep it.
const SORTS = { near: (a, b) => a.miles - b.miles, name: (a, b) => a.name.localeCompare(b.name), city: (a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name), photos: (a, b) => b.photos.length - a.photos.length };
let here = null, meDot; // the visitor's position stays in this page
const away = (p) => (state.sort === 'near' && here ? `${p.miles < 10 ? p.miles.toFixed(1) : Math.round(p.miles).toLocaleString('en')} mi away` : '');
let noteOff;
function note(text) { const n = $('#note'); n.textContent = text; n.hidden = false; clearTimeout(noteOff); noteOff = setTimeout(() => { n.hidden = true; }, 7000); }
function locate() {
  return new Promise((done, fail) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition(done, fail, { timeout: 15000, maximumAge: 300000 }) : fail({ code: 2 }))).then(({ coords }) => {
    here = [coords.latitude, coords.longitude];
    const rad = Math.PI / 180, [y, x] = here;
    for (const p of places) p.miles = 7917.5 * Math.asin(Math.sqrt(Math.sin(((p.at[0] - y) * rad) / 2) ** 2 + Math.cos(y * rad) * Math.cos(p.at[0] * rad) * Math.sin(((p.at[1] - x) * rad) / 2) ** 2));
  });
}
async function sortBy(sort) {
  if (sort === 'near') {
    $('#sorting').classList.add('busy');
    try { await locate(); } catch (e) {
      $('#sort').value = state.sort;
      note(e.code === 1 ? 'To sort by distance, allow this site to use your location in your browser settings.' : 'Your location could not be found. Please try again.');
      return;
    } finally { $('#sorting').classList.remove('busy'); }
    if ($('#sort').value !== 'near') return; // another order was chosen meanwhile
  }
  $('#note').hidden = true;
  change({ sort });
}

function links(p) {
  const at = encodeURIComponent(`${p.name}, ${p.city}, CA`);
  return `<a href="https://www.google.com/maps/dir/?api=1&destination=${at}" target="_blank" rel="noopener">Directions</a>${p.site ? `<a href="${esc(p.site)}" target="_blank" rel="noopener">Official site</a>` : ''}`;
}
/** Photos shown per place: 8, or in full width as many as fill whole rows. The large photo takes four cells and the last one two. */
let wide = localStorage.getItem('wide') !== '0';
const wideFits = matchMedia('(min-width:1100px)');
const columns = () => (!wide || !wideFits.matches ? 4 : innerWidth >= 2300 ? 10 : innerWidth >= 1700 ? 8 : 6);
function amount(n, cols) {
  if (cols === 4) return Math.min(n, 8);
  for (let rows = 3; rows > 1; rows--) if (n >= cols * rows - 4) return cols * rows - 4;
  return Math.min(n, 8);
}
/** All photos of a place on pages that swipe sideways. Full pages share one pattern; what is left over is spread evenly over the last page. */
const phone = matchMedia('(max-width:720px)');
function shots(p) {
  const n = p.photos.length, cols = columns(), k = amount(n, cols);
  const tile = (i, size) => `<button type="button" data-one="${i}" data-id="${p.id}"${i < k ? '' : ' tabindex="-1"'} aria-label="Photo ${i + 1} of ${esc(p.name)}">${img(p.photos[i], 500, '', size)}</button>`;
  const run = (from, to, f) => Array.from({ length: to - from }, (_, i) => f(from + i, i)).join('');
  const size = (i) => (cols === 4 ? (i ? '(max-width:720px) 50vw, 25vw' : '(max-width:720px) 100vw, 50vw') : `${Math.round((i ? 100 : 200) / cols)}vw`);
  const pages = [];
  for (let at = 0; at < n; at += k) {
    const m = Math.min(k, n - at);
    if (m === k) { pages.push(`<div class="page${k < 8 ? ' few' : ''}"${cols > 4 && k > 8 ? ` style="--cols:${cols}"` : ''}>${run(at, at + m, (x, i) => tile(x, size(i)))}</div>`); continue; }
    const rows = phone.matches ? Math.min(4, Math.ceil(m / 2)) : Math.min(3, Math.ceil(m / (cols * 0.75)));
    pages.push(`<div class="page rest">${run(0, rows, (r) => { const a = at + Math.floor((m * r) / rows), b = at + Math.floor((m * (r + 1)) / rows); return `<div>${run(a, b, (x) => tile(x, `${Math.round(100 / (b - a))}vw`))}</div>`; })}</div>`);
  }
  return `<div class="strip"><div class="shots">${pages.join('')}</div>${pages.length > 1 ? `<button type="button" class="turn back" data-turn="-1" aria-label="Previous photos of ${esc(p.name)}" hidden>${CHEVRON}</button><button type="button" class="turn" data-turn="1" aria-label="More photos of ${esc(p.name)}">${CHEVRON}</button><span class="at" aria-hidden="true">1 / ${pages.length}</span>` : ''}<button type="button" class="all" data-all data-id="${p.id}" aria-label="See all ${n} photos of ${esc(p.name)}">See all ${n} photos</button></div>`;
}
const CHEVRON = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m7.500 4 6 6-6 6"/></svg>';
/** Loads the photos on the next page before it is reached. */
function ready(row, page) { for (const e of row.children[page]?.querySelectorAll('img[loading=lazy]') ?? []) e.loading = 'eager'; }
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
  const now = `${wide} ${columns()} ${phone.matches}`; if (now === laidOut) return;
  laidOut = now;
  const reading = [...document.querySelectorAll('.place')].find((e) => e.getBoundingClientRect().bottom > 160), y = reading?.getBoundingClientRect().top;
  document.documentElement.classList.toggle('wide', wide && wideFits.matches);
  $('#wide').title = wide ? 'Narrower page' : 'Full width'; $('#wide').setAttribute('aria-label', $('#wide').title);
  for (const e of document.querySelectorAll('.place')) $('.strip', e).outerHTML = shots(byId(e.id));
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

const fits = (p, s) => (!s.cat || p.cats.includes(s.cat)) && (!s.area || s.area === p.region || s.area === `${p.region}/${p.city}`) && plain(s.q).split(/\s+/).every((w) => p.text.includes(w));
function apply() {
  shown = places.filter((p) => fits(p, state)); if (SORTS[state.sort]) shown.sort(SORTS[state.sort]); drawn = 0;
  $('#feed').innerHTML = shown.length ? '' : '<div class="none"><p>No places match all of these filters.</p><button type="button" id="clear">Show all places</button></div>';
  $('#count').textContent = shown.length ? `${shown.length} ${shown.length === 1 ? 'place' : 'places'}` : '';
  for (const b of document.querySelectorAll('[data-cat]')) b.setAttribute('aria-pressed', b.dataset.cat === state.cat);
  fitCats();
  $('#area').value = state.area; $('#sort').value = state.sort; if ($('#q').value !== state.q) $('#q').value = state.q;
  document.body.classList.toggle('mapping', state.view === 'map');
  $('#list').hidden = state.view === 'map'; $('#mapview').hidden = state.view !== 'map';
  $('#to-list').setAttribute('aria-pressed', state.view === 'list'); $('#to-map').setAttribute('aria-pressed', state.view === 'map');
  const h = new URLSearchParams(Object.entries(state).filter(([k, v]) => v && !(k === 'view' && v === 'list'))).toString();
  history.replaceState(history.state, '', h ? `#${h}` : location.pathname + location.search);
  state.view === 'map' ? drawMap() : fill();
}
/** Changing a filter far down the feed brings the start of the new results into view. */
function change(part) { Object.assign(state, part); const top = $('.mast').offsetHeight; apply(); if (state.view === 'map' || scrollY > top) scrollTo(0, top); }

let mapped = '';
function drawMap() {
  if (!map) {
    map = L.map('map', { zoomControl: false }).setView([37.75, -122.3], 9);
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    pins = L.markerClusterGroup({ maxClusterRadius: 9, disableClusteringAtZoom: 12, showCoverageOnHover: false, iconCreateFunction: (c) => { const n = c.getChildCount(), d = n < 10 ? 30 : n < 50 ? 36 : 42; return L.divIcon({ html: `<span>${n}</span>`, className: 'group', iconSize: [d, d] }); } }).addTo(map);
    map.on('popupopen popupclose', (e) => {
      const on = e.type === 'popupopen', m = e.popup._source; if (!m?.place) return;
      m._icon?.classList.toggle('on', on);
      const row = $(`#side [data-pin="${m.place.id}"]`); if (!row) return;
      row.toggleAttribute('aria-current', on); if (on) row.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
  }
  const set = shown.map((p) => p.id).sort().join() + (state.sort === 'near'), sameSet = set === mapped; mapped = set;
  map.invalidateSize(); pins.clearLayers(); markers = {};
  meDot?.remove(); meDot = state.sort === 'near' ? L.circleMarker(here, { radius: 8, color: '#fff', weight: 3, fillColor: '#1a6fd6', fillOpacity: 1 }).bindTooltip('You are here').addTo(map) : null;
  pins.addLayers(shown.map((p) => {
    const m = markers[p.id] = L.marker(p.at, { title: p.name, alt: p.name, icon: L.divIcon({ className: '', html: '<div class="pin" style="width:26px;height:26px"></div>', iconSize: [26, 26], iconAnchor: [13, 31], popupAnchor: [0, -28] }) });
    m.place = p;
    return m.bindPopup(() => `${img(p.photos[0], 500, p.name)}<div><b>${esc(p.name)}</b><br>${esc(p.addr || p.city)}<p class="acts"><button type="button" data-read="${p.id}">Photos and details</button>${links(p).split('</a>')[0]}</a></p></div>`, { maxWidth: 270, minWidth: 270, autoPanPadding: [16, 16] });
  }));
  $('#side').innerHTML = shown.map((p) => `<button type="button" class="item" data-pin="${p.id}">${img(p.photos[0], 250, '')}<span><b>${esc(p.name)}</b><span>${esc([p.city, away(p)].filter(Boolean).join(' · '))}</span></span></button>`).join('') || '<div class="none wrap"><p>No places match all of these filters.</p><button type="button" id="clear">Show all places</button></div>';
  $('#side').scrollTo(0, 0);
  // A new order alone leaves the map where it is. By distance, it shows the visitor and the closest places.
  if (shown.length && !sameSet) map.fitBounds(L.latLngBounds(state.sort === 'near' ? [here, ...shown.slice(0, 8).map((p) => p.at)] : shown.map((p) => p.at)), { padding: [40, 40], maxZoom: 14, animate: false });
}
function pin(id) { const m = markers[id]; if (!m) return; if (map.getZoom() < 12) map.setView(m.getLatLng(), 12, { animate: false }); pins.zoomToShowLayer(m, () => m.openPopup()); }
function read(id) {
  if (!shown.some((p) => p.id === id)) Object.assign(state, { q: '', cat: '', area: '' });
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
  else if (d.read) read(d.read);
  else if ('cat' in d) change({ cat: d.cat === state.cat ? '' : d.cat });
  else if (b.id === 'clear') change({ q: '', cat: '', area: '' });
});
$('#wide').onclick = () => { wide = !wide; localStorage.setItem('wide', wide ? 1 : 0); layOut(); };
addEventListener('resize', layOut);
$('#to-list').onclick = () => change({ view: 'list' }); $('#to-map').onclick = () => change({ view: 'map' });
$('#area').onchange = (e) => change({ area: e.target.value });
$('#sort').onchange = (e) => sortBy(e.target.value);
$('#q').oninput = (e) => change({ q: e.target.value });
new ResizeObserver(([e]) => { document.documentElement.style.setProperty('--bar', `${$('#bar').offsetHeight}px`); map?.invalidateSize(); }).observe($('#bar'));

function fromAddress() {
  const h = location.hash.slice(1), id = byId(h) && h, s = new URLSearchParams(id ? '' : h);
  Object.assign(state, { q: s.get('q') ?? '', cat: CATS[s.get('cat')] ? s.get('cat') : '', area: s.get('area') ?? '', sort: SORTS[s.get('sort')] && (s.get('sort') !== 'near' || here) ? s.get('sort') : '', view: s.get('view') === 'map' ? 'map' : 'list' });
  if (![...$('#area').options].some((o) => o.value === state.area)) state.area = '';
  id ? read(id) : apply();
}
addEventListener('hashchange', fromAddress);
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
