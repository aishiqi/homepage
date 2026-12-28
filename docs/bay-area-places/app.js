const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
// Language: the one chosen here before, or else the browser's first one. Chinese texts replace the English ones, which are also the keys.
const LANG = (localStorage.getItem('lang') ?? navigator.language ?? 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en', zh = LANG === 'zh';
const ZH = zh && typeof ZH_TEXTS === 'object' ? ZH_TEXTS : {};
const tr = (s) => ZH[s] ?? s;
/** T`See all ${n} photos` looks up "See all {} photos". {0}, {1}... in the Chinese text say where the values go. */
const T = (s, ...v) => (zh && ZH[s.join('{}')] !== undefined ? ZH[s.join('{}')].replace(/\{(\d)\}/g, (_, i) => v[i]) : s.reduce((a, x, i) => a + v[i - 1] + x));
const city = (c) => (zh && typeof CITIES === 'object' && CITIES[c]) || c;
/** A place's name, in Chinese with the English one after it, as on the signs. */
const named = (p) => esc(p.name) + (p.en && !p.name.includes(p.en) ? ` <small class="en" lang="en">${esc(p.en)}</small>` : '');
const TITLE = 'Bay Area Places to Go: Sights, Walks and Family Trips'; // of the list and map, wherever the visit began
function translatePage() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  if (zh) {
    for (const e of document.querySelectorAll('[data-html]')) e.innerHTML = tr(e.dataset.html);
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) { const x = n.data.trim(); if (x && !n.parentElement.closest('script, noscript') && ZH[x] !== undefined) n.data = n.data.replace(x, () => ZH[x]); }
    for (const e of document.querySelectorAll('[aria-label], [title], [placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) if (ZH[e.getAttribute(a)]) e.setAttribute(a, ZH[e.getAttribute(a)]);
    if (!$('#detail').textContent) document.title = tr(TITLE);
  }
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === LANG);
  document.documentElement.classList.remove('pending');
}
const CATS = { s: 'Sights', w: 'Walks', f: 'Family & kids', b: 'Beaches', o: 'Activities', g: 'Nature', p: 'Parks', v: 'Views', r: 'Redwoods', a: 'Animals', m: 'Museums', n: 'Towns', h: 'History', e: 'Food & wine' };
if (zh) for (const k in CATS) CATS[k] = tr(CATS[k]);
const FEED_STEP = 8;

// Addresses. The list and map are at BASE, with the filters after #. Every place has a page at BASE + id + '/', and every photo at ?photo=code there.
const BASE = new URL('.', document.currentScript.src).href, HOME = new URL(BASE).pathname;
(document.querySelector('base') ?? document.head.appendChild(document.createElement('base'))).href = BASE; // so files are found from a place's page too
/** A photo's code comes from its file, so links keep working when photos are added or change order. */
const codeOf = (f) => { let h = 0x811c9dc5; for (const c of f[0]) h = Math.imul(h ^ c.codePointAt(), 0x01000193) >>> 0; return h.toString(36).padStart(7, '0'); };
const addressOf = (p, f) => `${BASE}${p.id}/${f ? `?photo=${codeOf(f)}` : ''}`;
/** What the address asks for: a place (or the id in an older link, after #) and perhaps a photo. */
function asked() {
  const p = byId(decodeURIComponent(location.pathname.slice(HOME.length)).split('/')[0]) ?? byId(location.hash.slice(1));
  return { p, code: p && new URLSearchParams(location.search).get('photo') };
}
/** Phones and tablets open their own share menu. Elsewhere the link is copied. */
async function share(p, f) {
  const url = addressOf(p, f), title = f ? T`Photo of ${p.name}` : p.name;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); note(tr('Link copied'), 2500); } catch { note(url); }
}
const SHARE = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 12.500V2.500M6.500 5.500 10 2l3.500 3.500M6 8.500H4.500v9h11v-9H14"/></svg>';

// A photo is [path on Commons, width, height, author, license, license address].
const photo = (p, width) => {
  const file = p[0].split('/').pop();
  return p[1] > width ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${p[0]}/${width}px-${file}` : `https://upload.wikimedia.org/wikipedia/commons/${p[0]}`;
};
const img = (p, width, alt, sizes) => `<img src="${photo(p, width)}"${sizes ? ` srcset="${[330, 500, 960].map((w) => `${photo(p, w)} ${w}w`).join(',')}" sizes="${sizes}"` : ''} alt="${esc(alt)}" loading="lazy" decoding="async">`;

let licences = [], places = [], shown = [], drawn = 0, map, marks;
const state = { q: '', cat: '', area: '', within: '', sort: '', view: 'list', find: '' };
const byId = (id) => places.find((p) => p.id === id);
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '');

// Every order starts from the hand-made one, so equal places keep it.
const SORTS = { near: (a, b) => a.miles - b.miles, name: (a, b) => a.name.localeCompare(b.name, LANG), city: (a, b) => city(a.city).localeCompare(city(b.city), LANG) || a.name.localeCompare(b.name, LANG), photos: (a, b) => b.photos.length - a.photos.length };
function miles([y, x], [b, a]) { const rad = Math.PI / 180; return 7917.5 * Math.asin(Math.sqrt(Math.sin(((b - y) * rad) / 2) ** 2 + Math.cos(y * rad) * Math.cos(b * rad) * Math.sin(((a - x) * rad) / 2) ** 2)); }
const far = (n) => (n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString('en'));
let here = null, meDot; // the visitor's position stays in this page
const nearMe = () => !!here && (state.sort === 'near' || !!state.within);
const away = (p) => (here ? T`${far(p.miles)} mi away` : '');
let noteOff;
function note(text, ms = 7000) { const n = $('#note'); (one.open ? one : document.body).append(n); n.textContent = text; n.hidden = false; clearTimeout(noteOff); noteOff = setTimeout(() => { n.hidden = true; }, ms); }
function locate(age = 300000) {
  return new Promise((done, fail) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition(done, fail, { timeout: 15000, maximumAge: age }) : fail({ code: 2 }))).then(({ coords }) => {
    here = [coords.latitude, coords.longitude];
    for (const p of places) p.miles = miles(here, p.at);
  });
}
/** Sorts by distance or keeps only places nearby. Both need to know where the visitor is. */
const waiting = {}; // choices that wait for the position
async function useDistance(select, key) {
  const { value } = select, box = select.closest('label');
  delete waiting[key]; box.classList.remove('busy');
  if (key === 'within' ? value : value === 'near') {
    const mine = waiting[key] = { value }; box.classList.add('busy');
    let e; try { await locate(); } catch (x) { e = x; }
    if (waiting[key] !== mine) return; // something else was chosen meanwhile
    delete waiting[key]; box.classList.remove('busy');
    if (e) {
      select.value = state[key];
      note(tr(e.code === 1 ? 'To use distance, allow this site to use your location in your browser settings.' : 'Your location could not be found. Please try again.'));
      return;
    }
  }
  $('#note').hidden = true;
  change({ [key]: value });
}

function links(p) {
  const at = encodeURIComponent(p.google ?? `${p.en ?? p.name}, ${p.city}, CA`);
  return `<a href="https://www.google.com/maps/search/?api=1&query=${at}" target="_blank" rel="noopener">${tr('Google Maps')}</a><a href="https://www.google.com/maps/dir/?api=1&destination=${at}" target="_blank" rel="noopener">${tr('Directions')}</a>${p.site ? `<a href="${esc(p.site)}" target="_blank" rel="noopener">${tr('Website')}</a>` : ''}`;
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
  const tile = (i, size) => `<button type="button"${i < p.hits ? ' class="hit"' : ''} data-one="${i}" data-id="${p.id}"${i < k ? '' : ' tabindex="-1"'} aria-label="${T`Photo ${i + 1} of ${esc(p.name)}`}${said(p, i)}">${img(p.photos[i], 500, '', size)}${strength(p, i)}</button>`;
  const run = (from, to, f) => Array.from({ length: to - from }, (_, i) => f(from + i, i)).join('');
  const size = (i) => (cols === 4 ? (i ? '(max-width:720px) 50vw, 25vw' : '(max-width:720px) 100vw, 50vw') : `${Math.round((i ? 100 : 200) / cols)}vw`);
  const pages = [];
  for (let at = 0; at < n; at += k) {
    const m = Math.min(k, n - at);
    if (m === k) { pages.push(`<div class="page${k < 8 ? ' few' : ''}"${cols > 4 ? ` style="--cols:${cols}"` : ''}>${run(at, at + m, (x, i) => tile(x, size(i)))}</div>`); continue; }
    const rows = phone.matches ? Math.min(4, Math.ceil(m / 2)) : Math.min(photoSize === 'compact' ? 2 : 3, Math.ceil(m / (cols * 0.75)));
    pages.push(`<div class="page rest">${run(0, rows, (r) => { const a = at + Math.floor((m * r) / rows), b = at + Math.floor((m * (r + 1)) / rows); return `<div>${run(a, b, (x) => tile(x, `${Math.round(100 / (b - a))}vw`))}</div>`; })}</div>`);
  }
  return `<div class="strip"><div class="shots">${pages.join('')}</div>${pages.length > 1 ? `<button type="button" class="turn back" data-turn="-1" aria-label="${T`Previous photos of ${esc(p.name)}`}" hidden>${CHEVRON}</button><button type="button" class="turn" data-turn="1" aria-label="${T`More photos of ${esc(p.name)}`}">${CHEVRON}</button><span class="at" aria-hidden="true">1 / ${pages.length}</span>` : ''}<button type="button" class="all" data-all data-id="${p.id}" aria-label="${T`See all ${n} photos of ${esc(p.name)}`}">${T`See all ${n} photos`}</button></div>`;
}
const CHEVRON = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m7.500 4 6 6-6 6"/></svg>';
/** Loads the photos on the next page before it is reached. */
function ready(row, page) { for (const e of row.children[page]?.querySelectorAll('img[data-src]') ?? []) { e.src = e.dataset.src; e.removeAttribute('data-src'); } for (const e of row.children[page]?.querySelectorAll('img[data-srcset]') ?? []) { e.srcset = e.dataset.srcset; e.removeAttribute('data-srcset'); } for (const e of row.children[page]?.querySelectorAll('img[loading=lazy]') ?? []) e.loading = 'eager'; }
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

const kindsOf = (p) => [...p.cats].map((c) => CATS[c]).join(zh ? '、' : ', ');
const where = (p) => `${esc(p.city === p.region ? city(p.city) : zh ? `${city(p.region)} ${city(p.city)}` : `${p.city}, ${p.region}`)} · ${kindsOf(p)}`;
function card(p) {
  return `<article class="place" id="${p.id}">
  <div class="head"><div><h2><a href="${p.id}/" data-go="${p.id}">${named(p)}</a></h2><p class="where">${where(p)}</p><p class="addr">${esc([p.addr, away(p)].filter(Boolean).join(' · '))}</p><p class="desc">${esc(p.desc)}</p>${p.hits ? `<p class="hits">${p.hits === 1 ? tr('1 matching photo') : T`${p.hits} matching photos`}</p>` : ''}</div>
  <div class="acts"><a href="${p.id}/" data-go="${p.id}" aria-label="${T`Details of ${esc(p.name)}`}">${tr('Details')}</a><button type="button" data-map="${p.id}">${tr('Map')}</button>${links(p)}<button type="button" class="share" data-share="${p.id}" title="${tr('Share')}" aria-label="${T`Share ${esc(p.name)}`}">${SHARE}</button></div></div>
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
  document.documentElement.dataset.photos = photoSize; for (const b of document.querySelectorAll('[data-size]')) b.setAttribute('aria-pressed', b.dataset.size === photoSize);
  $('#wide').setAttribute('aria-checked', wide);
  for (const e of document.querySelectorAll('.place')) $('.strip', e).outerHTML = shots(byId(e.id));
  if (!viewing) map?.invalidateSize();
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
function fill() { if (!viewing && state.view === 'list' && drawMore()) requestAnimationFrame(() => { if ($('#more').getBoundingClientRect().top < innerHeight + 1200) fill(); }); }

// Search by picture: the words go to a small service that compares them with every photo on the site and answers with [photo path, likeness], best first.
const LOOKUP = 'https://swaymovkxxgzqvygfuhq.supabase.co/functions/v1/photo-search?q=';
const NEAR = 0.04, AT_MOST = 160; // photos this much less alike than the best one are left out
const STRENGTHS = [[0.015, 'Best match'], [0.028, 'Good match'], [NEAR, 'Close match']]; // how much less alike than the best one
let hits = null, asked4 = ''; // the last answer: its words, the photos' ranks, whether it failed
/** Two letters, or one character that is a word by itself, such as 桥. */
const enough = (words) => /..|\p{Lo}/u.test(words.trim());
const byPhoto = () => state.find === 'photos' && enough(state.q);
/** Resolves when `hits` answers these words. Later words win over earlier ones that take longer. */
async function lookUp(q) {
  asked4 = q; let list = [], failed = false;
  try { const r = await fetch(LOOKUP + encodeURIComponent(q.trim().slice(0, 200))); if (!r.ok) throw r; list = await r.json(); } catch (e) { console.error(e); failed = true; }
  if (asked4 !== q) return false;
  const best = list[0]?.[1]; hits = { q, failed, rank: new Map(list.filter(([, x]) => x >= best - NEAR).slice(0, AT_MOST).map(([path], i) => [path, i])), level: new Map(list.map(([path, x]) => [path, STRENGTHS.findIndex(([d]) => x >= best - d)])) };
  return true;
}
/** Puts the photos that match first, or all of them back in their own order. */
function arrange() {
  const rank = byPhoto() && hits?.q === state.q ? hits.rank : null;
  for (const p of places) {
    const own = p.own ??= p.photos, first = rank ? own.filter((f) => rank.has(f[0])).sort((a, b) => rank.get(a[0]) - rank.get(b[0])) : [];
    if (!first.length && !p.hits) continue;
    p.hits = first.length; p.photos = first.length ? [...first, ...own.filter((f) => !rank.has(f[0]))] : own;
    const c = cards.get(p.id); if (c) drop(c); // it shows the photos in the old order
  }
  return rank;
}
const fits = (p, s) => (!s.within || p.miles <= +s.within) && (!s.cat || p.kinds.has(s.cat)) && (!s.area || s.area === p.region || s.area === `${p.region}/${p.city}`) && plain(s.q).split(/\s+/).every((w) => p.text.includes(w) || (w.length > 3 && !/\s/.test(s.q.trim()) && p.tags.some((k) => kinds[k].words.some((x) => x.startsWith(w)))));
// Playgrounds nobody has a free photo of: a plain list under the places and small dots on the map, with the Playgrounds category or a search for one.
let grounds, groundLayer; const PLAY = /\bplay ?grounds?\b|游乐场|遊樂場/g;
const forPlay = (s) => s.cat === 'playgrounds' || (!s.cat && /\bplay ?ground|游乐场|遊樂場/.test(plain(s.q)));
function otherGrounds() {
  if (!forPlay(state) || byPhoto()) return [];
  if (!grounds) { grounds = []; fetch('playgrounds.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw r; return r.json(); }).then((list) => { grounds = list.map(([name, lat, lon, street, town, region]) => ({ name, at: [lat, lon], city: town, region, addr: [street, town].filter(Boolean).join(', '), text: plain(`${name} ${street} ${town} ${region} ${zh ? city(town) + city(region) : ''}`) })); if (forPlay(state) && !viewing) apply(); }, () => { grounds = null; }); return []; }
  if (here) for (const g of grounds) g.miles = miles(here, g.at);
  const words = plain(state.q).replace(PLAY, ' ').split(/\s+/), list = grounds.filter((g) => (!state.within || g.miles <= +state.within) && (!state.area || state.area === g.region || state.area === `${g.region}/${g.city}`) && words.every((w) => g.text.includes(w)));
  return here && nearMe() ? list.sort((a, b) => a.miles - b.miles) : list;
}
const directions = (g) => `<a href="https://www.google.com/maps/search/?api=1&amp;query=${g.at}" target="_blank" rel="noopener">${tr('Google Maps')}</a><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${g.at}" target="_blank" rel="noopener">${tr('Directions')}</a>`;
let allGrounds = ''; const asking = () => [state.q, state.cat, state.area, state.within].join('|');
function drawOthers() {
  const list = otherGrounds(), few = list.length > 90 && allGrounds !== asking() ? list.slice(0, 60) : list, box = $('#others'); box.hidden = !list.length;
  box.innerHTML = list.length ? `<h2>${list.length === 1 ? tr('1 more playground') : T`${list.length} more playgrounds`}</h2><p>${tr('We have no photos of these yet.')}</p><ul>${few.map((g) => `<li><b>${esc(g.name)}</b><span>${esc([g.addr, away(g)].filter(Boolean).join(' · '))}</span><span class="acts"><button type="button" data-play="${grounds.indexOf(g)}">${tr('Map')}</button>${directions(g)}</span></li>`).join('')}</ul>${few === list ? '' : `<button type="button" id="all-grounds">${T`Show all ${list.length}`}</button>`}` : '';
  return list;
}
const groundCard = (g) => `<div class="ground"><b>${esc(g.name)}</b><span>${esc([g.addr, away(g)].filter(Boolean).join(' · '))}</span>${directions(g)}</div>`;
function dotGrounds(list) {
  groundLayer?.remove(); groundLayer = null; if (!list.length) return;
  const renderer = map.groundCanvas ??= L.canvas({ padding: .3, tolerance: 6 });
  groundLayer = L.layerGroup(list.map((g) => g.dot = L.circleMarker(g.at, { renderer, radius: 6, color: '#fff', weight: 2, fillColor: '#2c7a4b', fillOpacity: 1, bubblingMouseEvents: false }).bindPopup(() => groundCard(g), { minWidth: 180 }))).addTo(map);
}
/** How well a photo matches the words: 0 is best, -1 is not a match. */
const levelOf = (p, i) => (i < p.hits ? hits?.level.get(p.photos[i][0]) ?? -1 : -1);
const said = (p, i) => { const l = levelOf(p, i); return l < 0 ? '' : `, ${tr(STRENGTHS[l][1])}`; };
const strength = (p, i) => { const l = levelOf(p, i); return l < 0 ? '' : `<span class="strength" aria-hidden="true"><i>${[0, 1, 2].map((k) => `<u${k < 3 - l ? '' : ' class="off"'}></u>`).join('')}</i><b>${tr(STRENGTHS[l][1])}</b></span>`; };
const noneText = () => (byPhoto() ? (hits?.failed ? 'Photo search is not working right now. Please try again later.' : 'No photos match.') : 'No places match all of these filters.');
function apply() {
  const rank = arrange(), searching = byPhoto() && !rank;
  if (searching) { const { q } = state; if (asked4 !== q) lookUp(q).then((new4) => { if (!new4 || !byPhoto() || state.q !== q) return; if (viewing) drawnFor = null; else apply(); }); }
  shown = searching ? [] : places.filter((p) => fits(p, rank ? { ...state, q: '' } : state) && (!rank || p.hits));
  if (rank) shown.sort((a, b) => rank.get(a.photos[0][0]) - rank.get(b.photos[0][0]));
  if (SORTS[state.sort]) shown.sort(SORTS[state.sort]); drawn = 0;
  const others = drawOthers();
  $('#feed').innerHTML = shown.length || others.length ? '' : searching ? `<p class="none searching">${tr('Looking through the photos…')}</p>` : `<div class="none"><p>${tr(noneText())}</p><button type="button" id="clear">${tr('Show all places')}</button></div>`;
  $('#count').textContent = rank && shown.length ? T`${shown.reduce((n, p) => n + p.hits, 0)} matching photos in ${shown.length} places` : shown.length ? shown.length === 1 ? tr('1 place') : T`${shown.length} places` : '';
  fillCats();
  for (const b of document.querySelectorAll('#cats [data-cat], #all-cats [data-cat]')) b.setAttribute('aria-pressed', b.dataset.cat === state.cat);
  $('#area').value = state.area; for (const key of ['sort', 'within']) $(`#${key}`).value = (waiting[key] ?? { value: state[key] }).value;
  const set = !!state.area + !!state.within; $('#filtered').textContent = set; $('#filtered').hidden = $('#unfilter').hidden = !set;
  if (state.find !== 'photos') draft = null;
  if (!typing && draft === null && $('#q').value !== state.q) $('#q').value = state.q;
  const photos = state.find === 'photos'; $('#by-photo').setAttribute('aria-pressed', photos); $('#finding').classList.toggle('busy', searching); $('#q').placeholder = tr(photos ? 'Describe a photo' : 'Search');
  document.body.classList.toggle('mapping', state.view === 'map'); fitCats();
  $('#list').hidden = state.view === 'map'; $('#mapview').hidden = state.view !== 'map';
  $('#to-list').setAttribute('aria-pressed', state.view === 'list'); $('#to-map').setAttribute('aria-pressed', state.view === 'map');
  const h = new URLSearchParams(Object.entries(state).filter(([k, v]) => v && !(k === 'view' && v === 'list'))).toString();
  history.replaceState(history.state, '', `${BASE}${h ? `#${h}` : ''}`); drawnFor = location.hash;
  state.view === 'map' ? drawMap(others) : fill();
}
/** Changing a filter far down the feed brings the start of the new results into view. */
function change(part) { history.replaceState(null, ''); Object.assign(state, part); const was = scrollY; apply(); const top = $('.mast').offsetHeight; if (state.view === 'map' || was > top) scrollTo(0, top); }

let satellite = localStorage.getItem('ground') === 'satellite';
/** Puts the street map or the satellite pictures under a map. */
function ground(m) {
  m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  m.ground?.remove(); m.getContainer().classList.toggle('sky', satellite);
  const more = { maxZoom: 19, updateWhenZooming: false, keepBuffer: 3 };
  m.ground = (satellite
    ? L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', { ...more, maxNativeZoom: 16, detectRetina: true, attribution: 'Imagery: <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">USGS The National Map</a>' })
    : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { ...more, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' })).addTo(m);
}
/** A round photo on the map. */
let pinned = localStorage.getItem('markers') === 'pins'; // red pins in place of round photos
let circles = []; // all round photos in one picture: its version, columns, rows, whether there is a larger one, and the places not in it yet
const sheetOf = (name) => { const i = new Image(); i.src = new URL(`${name}.webp?${circles[0]}`, BASE); return i; };
/** The mark of one place on the small map of its own page. */
const dot = (p) => (pinned ? L.divIcon({ className: 'pinned', html: '<div class="pin"></div>', iconSize: [26, 26], iconAnchor: [13, 31] }) : L.divIcon({ className: 'dot', iconSize: null, html: `<img src="${photo(p.photos[0], 250)}" alt="" decoding="async">` }));

/** All places on the big map, drawn on one canvas: hundreds of elements made pinching slow on a phone. A finished picture of every mark is kept in `sheet` and only copied while the map moves. */
const Marks = L.Layer.extend({
  list: [], groups: [], hot: '', over: '', d: 36, spare: 24,
  onAdd(m) {
    this.c = L.DomUtil.create('canvas', 'marks', m.getPane('markerPane')); this.g = this.c.getContext('2d'); this.reset(); this.settle();
    const box = m.getContainer(), on = (e) => !e.target.closest('.leaflet-popup, .leaflet-control, #hint, a, button');
    // Before the map and the playground dots underneath get it. A drag is not a click.
    box.addEventListener('click', (e) => { const x = on(e) && !m.dragging?.moved() && this.at(m.mouseEventToContainerPoint(e)); if (x) { e.stopPropagation(); this.press(x); } }, true);
    box.addEventListener('dblclick', (e) => { if (on(e) && this.at(m.mouseEventToContainerPoint(e))) e.stopPropagation(); }, true);
    box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.hover(!e.buttons && on(e) ? this.at(m.mouseEventToContainerPoint(e)) : null); });
    box.addEventListener('pointerleave', () => this.hover(null));
  },
  getEvents() { return { zoom: this.draw, viewreset: this.draw, move: this.moved, moveend: this.settle, resize: this.settle, zoomanim: this.glide }; },
  /** The places to show, best known first. */
  set(list) { this.list = list.map((p) => ({ p, w: map.project(p.at, 0) })); this.cut = {}; if (this.c) this.settle(); },
  /** Places on top of each other share one mark when zoomed out: the best known one and a count. */
  group(z) {
    if (z >= 11) return this.list.map((x) => ({ ...x, n: 1, all: [x] }));
    const k = 2 ** z, near = pinned ? 3 : 4, cells = new Map(), out = [];
    for (const x of this.list) {
      const cx = Math.floor((x.w.x * k) / near), cy = Math.floor((x.w.y * k) / near); let home;
      for (let i = -1; i < 2 && !home; i++) for (let j = -1; j < 2 && !home; j++) home = cells.get(`${cx + i},${cy + j}`)?.find((g) => Math.hypot(g.w.x - x.w.x, g.w.y - x.w.y) * k <= near);
      if (home) { home.n++; home.all.push(x); continue; }
      const g = { ...x, n: 1, all: [x] }, key = `${cx},${cy}`; out.push(g); cells.has(key) ? cells.get(key).push(g) : cells.set(key, [g]);
    }
    return out;
  },
  /** The map came to rest: groups and sizes for this zoom. */
  settle() {
    const m = this._map; if (!m) return; cancelAnimationFrame(this.frame); this.frame = 0;
    const z = Math.round(m.getZoom()), d = dotSize(), dpr = Math.min(devicePixelRatio || 1, 3);
    this.groups = (this.cut ??= {})[z] ??= this.group(z).sort((a, b) => (pinned && (a.n > 1) - (b.n > 1)) || a.w.y - b.w.y);
    if (d !== this.d || dpr !== this.dpr || pinned !== this.pinned) { this.d = d; this.dpr = dpr; this.pinned = pinned; this.reset(); }
    if (!pinned && circles[3] && d * dpr >= 115 && !this.fine) { const i = this.fine = sheetOf('circles-large'); i.decode().then(() => { i.ready = true; this.reset(); this.soon(); }, () => { this.fine = null; }); } // sharp screens need more pixels close up
    this.draw();
  },
  spot(x, k, o) { return [x.w.x * k - o.x, x.w.y * k - o.y]; },
  /** Where the canvas has to start so that it covers the map and a margin around it. */
  place() {
    const m = this._map, size = m.getSize(), pad = this.pad = Math.round(Math.max(size.x, size.y) * .2), W = Math.round((size.x + 2 * pad) * this.dpr), H = Math.round((size.y + 2 * pad) * this.dpr), { c } = this;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; c.style.width = `${W / this.dpr}px`; c.style.height = `${H / this.dpr}px`; } else { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, W, H); }
    this.g.setTransform(this.dpr, 0, 0, this.dpr, pad * this.dpr, pad * this.dpr);
    const pane = m._getMapPanePos(); L.DomUtil.setPosition(c, L.point(-pad, -pad).subtract(pane)); this.pane = pane.clone(); return size;
  },
  draw() {
    const m = this._map, size = m?.getSize(); if (!size?.x || !size.y || m._animatingZoom && this.frame) return;
    this.place(); const k = 2 ** m.getZoom(), o = m.getPixelOrigin().subtract(m._getMapPanePos());
    this.paint((x) => this.spot(x, k, o), size);
  },
  /** Dragging moves the canvas along with the map. It is drawn again once its margin is used up. */
  moved() { const p = this._map._getMapPanePos(); if (this.pane && !this.frame && Math.max(Math.abs(p.x - this.pane.x), Math.abs(p.y - this.pane.y)) > this.pad * .8) this.draw(); },
  /** Runs along with the map's own zoom animation: a quarter of a second, with the same easing. */
  glide(e) {
    const m = this._map, size = m.getSize(); if (!size.x) return; cancelAnimationFrame(this.frame);
    const k = 2 ** m.getZoom(), o = m.getPixelOrigin().subtract(m._getMapPanePos()), k2 = 2 ** e.zoom, o2 = m.project(e.center, e.zoom).subtract(size.divideBy(2)), from = performance.now();
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - from) / 250)); let lo = 0, hi = 1, s = t;
      for (let i = 0; i < 12; i++) { s = (lo + hi) / 2; (.75 * (1 - s) * s * s + s ** 3 < t) ? lo = s : hi = s; }
      const y = t === 1 ? 1 : 3 * (1 - s) * s * s + s ** 3;
      this.place(); this.paint((x) => { const a = this.spot(x, k, o), b = this.spot(x, k2, o2); return [a[0] + (b[0] - a[0]) * y, a[1] + (b[1] - a[1]) * y]; }, size);
      if (t < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  },
  paint(where, size) {
    const { pad, g, d } = this, edge = pad + d, seen = [], last = []; 
    for (const x of this.groups) { const [a, b] = where(x); if (a < -edge || b < -edge || a > size.x + edge || b > size.y + edge) continue; const it = [x, a, b]; x === this.over || (this.hot && x.all.some((y) => y.p.id === this.hot)) ? last.push(it) : seen.push(it); }
    if (!pinned) this.ready([...seen, ...last].map((x) => x[0].p));
    for (const [x, a, b] of seen) this.mark(g, x, a, b);
    for (const [x, a, b] of last) this.mark(g, x, a, b, true);
  },
  mark(g, x, a, b, lit) {
    if (pinned) return x.n > 1 ? this.count(g, x.n, a, b, lit) : this.pin(g, a, b, lit);
    const cell = this.cells.get(this.key(x.p)), { d } = this, half = d / 2, w = this.side / this.dpr;
    g.drawImage(this.sheet, cell[0], cell[1], this.side, this.side, a - w / 2, b - w / 2, w, w);
    if (lit) { g.beginPath(); g.arc(a, b, half - 1.25, 0, 7); g.lineWidth = 2.5; g.strokeStyle = '#b8351f'; g.stroke(); if (this.hot) { g.beginPath(); g.arc(a, b, half + 1.5, 0, 7); g.lineWidth = 3; g.stroke(); } }
    if (x.n > 1) {
      g.font = '500 10px system-ui, sans-serif'; const wide = Math.max(16, g.measureText(x.n).width + 6), l = a + half + 5 - wide, t = b - half - 4;
      g.beginPath(); g.roundRect(l, t, wide, 16, 8); g.fillStyle = '#b8351f'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(x.n, l + wide / 2, t + 8.5);
    }
  },
  pin(g, a, b, lit) {
    g.save(); g.translate(a, b); if (lit) g.scale(1.25, 1.25);
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-3, -5, -12, -9, -12, -18.5); g.arc(0, -18.5, 12, Math.PI, 0); g.bezierCurveTo(12, -9, 3, -5, 0, 0); g.closePath();
    g.shadowColor = '#0007'; g.shadowBlur = 5 * this.dpr; g.shadowOffsetY = 2 * this.dpr; g.fillStyle = lit ? '#17252b' : '#b8351f'; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(); g.restore();
  },
  count(g, n, a, b, lit) {
    const d = n < 10 ? 30 : n < 50 ? 36 : 42; g.beginPath(); g.arc(a, b, d / 2 - 1.5, 0, 7); g.fillStyle = lit ? '#17252b' : '#b8351f'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.font = '600 15px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, a, b + 1);
  },
  reset() { this.cells = new Map(); this.slots = 0; this.ring = null; },
  key: (p) => (p.hits ? p.photos[0][0] : p.id),
  /** Puts the finished round photos of these places on the sheet. All of them before any is copied: Safari duplicates the whole sheet each time it changes in between. */
  ready(list) {
    let miss = list.filter((p) => !this.cells.has(this.key(p))); if (!miss.length) return;
    if (this.cells.size + miss.length > this.slots) { // a new sheet, with room for what is in sight and some more
      this.cells.clear(); miss = list; this.side = Math.ceil((this.d + 12) * this.dpr); this.slots = Math.ceil(list.length * 1.3) + this.spare; this.cols = Math.ceil(Math.sqrt(this.slots));
      this.sheet ??= document.createElement('canvas'); this.sheet.width = this.cols * this.side; this.sheet.height = Math.ceil(this.slots / this.cols) * this.side; this.s = this.sheet.getContext('2d');
    }
    for (const p of miss) { const i = this.cells.size, key = this.key(p), at = [(i % this.cols) * this.side, Math.floor(i / this.cols) * this.side]; if (!this.cells.has(key)) { this.cells.set(key, at); this.bake(p, key, at); } }
  },
  bake(p, key, [x, y]) {
    const { s, side, dpr } = this, r = (this.d / 2) * dpr, cx = x + side / 2, cy = y + side / 2, [, cols] = circles;
    if (!this.ring) { // the shadow and white edge, the same for all: drawn once, as shadows are slow in Safari
      this.ring = document.createElement('canvas'); this.ring.width = this.ring.height = side; const g = this.ring.getContext('2d');
      g.shadowColor = '#0008'; g.shadowBlur = 5 * dpr; g.shadowOffsetY = dpr; g.fillStyle = '#fff'; g.beginPath(); g.arc(side / 2, side / 2, r, 0, 7); g.fill();
    }
    s.clearRect(x, y, side, side); s.drawImage(this.ring, x, y); s.save();
    const f = r - 2.5 * dpr; s.beginPath(); s.arc(cx, cy, f, 0, 7); s.fillStyle = '#b8351f'; s.fill(); s.clip(); s.imageSmoothingQuality = 'high';
    if (p.hits || !cols || circles[4]?.includes(p.n)) {
      const i = (this.faces ??= new Map()).get(key) ?? new Image(); if (!this.faces.has(key)) { this.faces.set(key, i); i.onload = () => { const at = this.cells.get(key); if (at) this.bake(p, key, at); this.soon(); }; i.src = photo(p.photos[0], 250); }
      if (i.complete && i.naturalWidth) { const n = Math.min(i.naturalWidth, i.naturalHeight); s.drawImage(i, (i.naturalWidth - n) / 2, (i.naturalHeight - n) / 2, n, n, cx - f, cy - f, 2 * f, 2 * f); }
    } else {
      let i = this.fine?.ready && this.d * dpr >= 115 ? this.fine : this.plain;
      if (!i) { i = this.plain = sheetOf('circles'); i.decode().then(() => { i.ready = true; this.reset(); this.soon(); }, () => {}); }
      if (i.ready) { const n = i.naturalWidth / cols; s.drawImage(i, (p.n % cols) * n, Math.floor(p.n / cols) * n, n, n, cx - f, cy - f, 2 * f, 2 * f); }
    }
    s.restore();
  },
  soon() { this.later ||= requestAnimationFrame(() => { this.later = 0; if (!this.frame) this.draw(); }); },
  /** The mark at a point of the map, the topmost one first. Fingers may be a little off. */
  at(pt) {
    const m = this._map; if (!m || this.frame && m._animatingZoom) return null;
    const k = 2 ** m.getZoom(), o = m.getPixelOrigin().subtract(m._getMapPanePos()), r = pinned ? 15 : this.d / 2, slop = matchMedia('(pointer: coarse)').matches ? 5 : 0; let best = null, far = r + slop;
    for (let i = this.groups.length - 1; i >= 0; i--) { const x = this.groups[i], [a, b] = this.spot(x, k, o), d = Math.hypot(a - pt.x, b - (pinned && x.n < 2 ? 18 : 0) - pt.y); if (d <= r) return x; if (d < far) { far = d; best = x; } }
    return best;
  },
  press(x) {
    if (x.n < 2) return show(x.p, 'open'); // a group opens up at the first zoom where it comes apart
    let z = Math.round(map.getZoom()) + 1; const ids = new Set(x.all.map((y) => y.p.id)); while (z < 11 && this.group(z).some((g) => g.n >= x.n && ids.has(g.p.id))) z++;
    map.setView(L.latLngBounds(x.all.map((y) => y.p.at)).getCenter(), z);
  },
  hover(x) { if (x === this.over || (!x && !this.over)) return; this.over = x; const box = this._map.getContainer(); box.classList.toggle('on-mark', !!x); box.title = x ? (x.n > 1 ? T`${x.n} places` : x.p.name) : ''; this.soon(); },
  light(id) { if (this.hot !== id) { this.hot = id; this.soon(); } },
});

// Cards on the map. how: 'auto' comes and goes with the zoom. 'open' is the one card in focus, clicked or opened from its photo or the list: the largest size at any zoom, until another one is opened, the map is clicked or it is closed.
const cards = new Map(), closed = new Set(), CARDS_FROM = 14;
/** The card in focus is as large as fits. The others grow with the zoom, to about half the map at most. */
function cardWidth(how) {
  const { x, y } = map.getSize();
  if (how === 'open') return Math.round(Math.max(220, Math.min(340, x - 32, (y - dotSize() - 175) / 0.66)));
  const grown = 170 + Math.max(0, map.getZoom() - CARDS_FROM) * 45;
  return Math.round(Math.min(grown, 340, x - 32, Math.max(160, (y / 2 - 120) / 0.66)));
}
const dotSize = () => (pinned ? 62 : map.getZoom() < 11 ? 36 : map.getZoom() < CARDS_FROM ? 44 : 54);
/** Lets go of the card in focus: close up it becomes a normal card again, further out it goes away. */
function blur(except) { for (const c of [...cards.values()]) if (c.how === 'open' && c !== except) { c.how = 'auto'; c.pop.options.autoPan = false; size(c); mark(c); } }
function focusOn(c) {
  if (c.how === 'open' || !cards.has(c.p.id)) return;
  blur(c); c.how = 'open'; size(c); mark(c); dealCards();
  c.pop.options.autoPan = true; c.pop._adjustPan(); // it grew, so keep all of it in sight
}
/** How wide a photo is drawn on a card, so the browser takes one with enough pixels for the screen. Wide photos are cut at the sides, so they are drawn wider than the card. */
const slideWidth = (f, card) => Math.round(Math.max(card, card * 0.66 * f[1] / f[2]));
function show(p, how) {
  if (how === 'open') blur(cards.get(p.id));
  let c = cards.get(p.id);
  if (c) { if (how === 'open') focusOn(c); return c; }
  const box = document.createElement('div'), n = p.photos.length;
  box.innerHTML = `<div class="strip"><div class="shots" role="link" tabindex="0" aria-label="${T`Details of ${esc(p.name)}`}">${p.photos.map((f, i) => `<div class="slide"><img ${i ? 'data-' : ''}srcset="${[500, 960, 1280].filter((w, j) => !j || f[1] > w).map((w) => `${photo(f, w)} ${Math.min(w, f[1])}w`).join(',')}" sizes="${slideWidth(f, cardWidth(how))}px" alt="${T`${esc(p.name)}, photo ${i + 1}`}" decoding="async"></div>`).join('')}</div>${n > 1 ? `<button type="button" class="turn back" data-turn="-1" aria-label="${T`Previous photo of ${esc(p.name)}`}" hidden>${CHEVRON}</button><button type="button" class="turn" data-turn="1" aria-label="${T`Next photo of ${esc(p.name)}`}">${CHEVRON}</button><span class="at" aria-hidden="true">1 / ${n}</span>` : ''}</div>
  <div class="about"><b>${named(p)}</b><div class="more"><p>${esc(p.addr || city(p.city))}</p><p class="way">${away(p)}</p></div></div>`;
  c = { p, how, at: 0, pop: L.popup({ autoClose: false, closeOnClick: false, autoPan: how === 'open' && !returning, autoPanPadding: [16, 16], minWidth: 0, maxWidth: 400, offset: [0, 5 - dotSize() / 2] }).setLatLng(p.at).setContent(box) };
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
  // The first click brings the card into focus. Then a click on its photo opens the place's own page; the second half of a double click does not.
  let since = how === 'open' ? 0 : Infinity;
  const open = (e) => { if (c.how !== 'open') { focusOn(c); since = e.timeStamp; } else if (row.contains(e.target) && e.timeStamp - since > 400) go(p.id); };
  el.addEventListener('click', (e) => { if (!e.target.closest('.leaflet-popup-close-button')) open(e); });
  row.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(e); });
  row.addEventListener('touchend', () => { if (row.scrollLeft % row.clientWidth > 8) focusOn(c); }, { passive: true }); // swiping counts as well
  mark(c);
  if (how === 'open') dealCards();
  return c;
}
const listSizes = () => (bigList ? '(max-width:720px) 260px, 402px' : '160px');
let bigList = localStorage.getItem('list-photos') === 'large';
let inView = localStorage.getItem('in-view') === '1';
/** With "Only places in view" on, the list leaves out the places outside the visible part of the map. */
function listInView() {
  if (!map || viewing || state.view !== 'map') return;
  const area = map.getBounds(), side = $('#side'); let changed = false, any = !shown.length;
  for (const row of side.querySelectorAll('.item')) {
    const hide = inView && !area.contains(byId(row.dataset.pin).at);
    if (row.hidden !== hide) { row.hidden = hide; changed = true; }
    any ||= !hide;
  }
  $('#nowhere')?.toggleAttribute('hidden', any);
  if (changed) { side.scrollTo(0, 0); $('[aria-current]:not([hidden])', side)?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
}
function drop(c) { cards.delete(c.p.id); c.pop.remove(); mark(c, false); }
/** Refits an open card without losing the photo it is on. */
function size(c) {
  const box = c.pop.getContent(), row = $('.shots', box), at = c.at;
  $('.way', box).textContent = away(c.p);
  c.width = cardWidth(c.how); box.style.width = `${c.width}px`; box.className = `mini ${c.how}`;
  row.querySelectorAll('img').forEach((el, i) => { el.sizes = `${slideWidth(c.p.photos[i], c.width)}px`; });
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
/** Close up, opens cards for the places in sight wherever there is room, best known first. Further out, only the one in focus stays. */
function dealCards() {
  if (!map || viewing || state.view !== 'map') return;
  const zoom = map.getZoom(), view = map.getSize(), d = dotSize();
  if (zoom < CARDS_FROM) closed.clear();
  const taken = [], room = (c, w, h) => { const { x, y } = map.latLngToContainerPoint(c.at); return { l: x - w / 2, r: x + w / 2, t: y - d / 2 - 14 - h, b: y - d / 2 }; };
  const clash = (a) => taken.some((b) => a.l < b.r + 6 && b.l < a.r + 6 && a.t < b.b + 6 && b.t < a.b + 6);
  for (const c of cards.values()) if (c.how !== 'auto') { if (c.width !== cardWidth(c.how) || c.pop.options.offset[1] !== 5 - d / 2) size(c); taken.push(room(c.p, c.width, c.pop.getContent().offsetHeight)); }
  const w = cardWidth('auto'), h = w * 0.66 + (w < 210 ? 42 : (here ? 90 : 68) + (zh ? 20 : 0)), want = new Set();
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
  hinted = id; $('#hint')?.remove(); for (const e of document.querySelectorAll('#map .hot')) e.classList.remove('hot'); marks?.light('');
  const p = id && shown.find((x) => x.id === id); if (!p || !map || state.view !== 'map') return;
  const { x: W, y: H } = map.getSize(), { x, y } = map.latLngToContainerPoint(p.at), inside = x >= 0 && x <= W && y >= 0 && y <= H;
  if (inside) marks.light(id);
  const c = cards.get(id); if (c?.how === 'open' && inside) { c.pop.getElement().classList.add('hot'); return; }
  const el = document.createElement('div'); el.id = 'hint'; el.className = inside ? '' : 'far'; el.style.width = `${cardWidth('open')}px`;
  el.innerHTML = `<div>${img(p.photos[0], 500, '').replace('lazy', 'eager')}<p><b>${named(p)}</b>${esc(p.addr || city(p.city))}${here ? `<span class="way">${away(p)}</span>` : ''}</p></div><i></i>`;
  map.getContainer().append(el);
  const w = el.offsetWidth, h = el.offsetHeight, gap = dotSize() / 2 + 13, fit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let cx, cy, ax, ay, turn; // the middle of the card, the arrow, and where it points
  if (inside) {
    const above = y - gap - h >= 6 || y > H / 2;
    cx = fit(x, w / 2 + 8, W - w / 2 - 8); cy = fit(above ? y - gap - h / 2 : y + gap + h / 2, h / 2 + 6, H - h / 2 - 6);
    ax = fit(x, cx - w / 2 + 20, cx + w / 2 - 20); ay = above ? cy + h / 2 + 5 : cy - h / 2 - 5; turn = above ? 90 : -90;
  } else {
    const dx = x - W / 2, dy = y - H / 2, k = Math.max(0, Math.min((W / 2 - w / 2 - 44) / Math.abs(dx || 1e-9), (H / 2 - h / 2 - 44) / Math.abs(dy || 1e-9)));
    cx = W / 2 + dx * k; cy = H / 2 + dy * k;
    // The arrow is a tail of the card: it starts under it and its tip comes out where the line to the place crosses the edge.
    const ex = x - cx, ey = y - cy, len = Math.hypot(ex, ey), j = Math.min(w / 2 / Math.abs(ex || 1e-9), h / 2 / Math.abs(ey || 1e-9)) - 3 / len;
    ax = cx + ex * j; ay = cy + ey * j; turn = (Math.atan2(ey, ex) * 180) / Math.PI;
  }
  el.style.translate = `${Math.round(cx - w / 2)}px ${Math.round(cy - h / 2)}px`;
  $('i', el).style.cssText = `left:${ax - cx + w / 2}px;top:${ay - cy + h / 2}px;rotate:${turn}deg`;
}
$('#side').addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') hint(e.target.closest('[data-pin]')?.dataset.pin ?? ''); });
$('#side').addEventListener('pointerleave', () => hint(''));
$('#side').addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) hint(e.target.dataset.pin ?? ''); });
$('#side').addEventListener('focusout', () => hint(''));

/** One finger zoom: tap, then hold the second tap and move down to zoom in or up to zoom out, around the tapped point. Without moving it is the usual double tap. */
function tapZoom(m) {
  const el = m.getContainer(), at = (t) => m.mouseEventToContainerPoint(t); let down = null, tap = null, z = null, frame = 0;
  const free = (e) => !e.target.closest('.dot, .pinned, .leaflet-popup, .leaflet-control, a, button') && !(m === map && e.touches[0] && marks.at(at(e.touches[0])));
  const draw = () => { m._move(z.center, z.zoom, { pinch: true, round: false }); };
  const end = () => {
    if (!z) return; const { from, zoom, center, moved, base } = z; z = null; cancelAnimationFrame(frame);
    if (!moved) return m.setZoomAround(from, base + 1);
    const to = m._limitZoom(zoom), c = centerFor(from, center, zoom, to);
    m.options.zoomAnimation ? m._animateZoom(c, to, true, m.options.zoomSnap) : m._resetView(c, to);
  };
  const centerFor = (from, center, zoom, to) => { // keeps the tapped point where it is
    const off = from.subtract(m.getSize().divideBy(2)), spot = m.unproject(m.project(center, zoom).add(off), zoom);
    return m.unproject(m.project(spot, to).subtract(off), to);
  };
  el.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    if (e.touches.length > 1 || !free(e)) { tap = down = null; end(); return; }
    if (tap && e.timeStamp - tap.time < 300 && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) < 40 && !m._animatingZoom) {
      tap = down = null; e.preventDefault(); e.stopPropagation(); m._stop();
      z = { y: t.clientY, from: at(t), base: m.getZoom(), zoom: m.getZoom(), start: m.getCenter(), center: m.getCenter(), moved: false };
    } else down = { x: t.clientX, y: t.clientY, time: e.timeStamp };
  }, { capture: true, passive: false });
  el.addEventListener('touchmove', (e) => {
    if (!z) return; e.preventDefault(); e.stopPropagation();
    const dy = e.touches[0].clientY - z.y; if (!z.moved && Math.abs(dy) < 6) return;
    if (!z.moved) { z.moved = true; m._moveStart(true, false); }
    z.zoom = Math.max(m.getMinZoom(), Math.min(m.getMaxZoom(), z.base + dy / 90)); z.center = centerFor(z.from, z.start, z.base, z.zoom);
    cancelAnimationFrame(frame); frame = requestAnimationFrame(draw);
  }, { capture: true, passive: false });
  el.addEventListener('touchend', (e) => {
    if (z) { e.preventDefault(); e.stopPropagation(); return end(); }
    const t = e.changedTouches[0]; tap = down && e.timeStamp - down.time < 250 && Math.hypot(t.clientX - down.x, t.clientY - down.y) < 12 ? { x: t.clientX, y: t.clientY, time: e.timeStamp } : null; down = null;
  }, { capture: true, passive: false });
  el.addEventListener('touchcancel', () => { tap = down = null; end(); }, { capture: true });
}
let mapped = '', pinsFor = '';
function drawMap(others = otherGrounds()) {
  if (!map) {
    map = L.map('map', { zoomControl: false }).setView([37.75, -122.3], 9);
    L.control.zoom({ position: 'bottomright' }).addTo(map); // at the top it covered the close button of a large card
    ground(map); tapZoom(map);
    marks = new Marks().addTo(map); map.createPane('me').style.zIndex = 620; // the blue dot goes over the round photos
    const me = L.control({ position: 'bottomright' }); // above the zoom buttons
    me.onAdd = () => {
      const box = L.DomUtil.create('div', 'leaflet-bar'), b = L.DomUtil.create('button', '', box); b.type = 'button'; b.id = 'me'; b.title = tr('My location'); b.setAttribute('aria-label', b.title);
      b.innerHTML = '<svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><circle cx="10" cy="10" r="5.500"/><circle class="full" cx="10" cy="10" r="2.200"/><path d="M10 1.500v3M10 15.500v3M1.500 10h3M15.500 10h3"/></svg>';
      L.DomEvent.disableClickPropagation(box); b.onclick = () => toMe(b); return box;
    };
    me.addTo(map);
    map.on('moveend resize', () => { dealCards(); listInView(); }).on('movestart zoomstart', () => hint('')).on('click', () => { blur(); dealCards(); });
  }
  dotGrounds(others);
  const set = shown.map((p) => p.id).sort().join() + (shown.length ? '' : others.map((g) => g.name).join()) + nearMe() + state.within, sameSet = set === mapped; mapped = set;
  hint(''); map.invalidateSize();
  meDot?.remove(); meDot = here ? L.layerGroup([...(state.within ? [L.circle(here, { radius: state.within * 1609.344, interactive: false, color: '#1a6fd6', weight: 2, fillOpacity: 0.05 })] : []), L.circleMarker(here, { pane: 'me', radius: 8, color: '#fff', weight: 3, fillColor: '#1a6fd6', fillOpacity: 1 }).bindTooltip(tr('You are here'))]).addTo(map) : null;
  for (const c of [...cards.values()]) shown.includes(c.p) ? size(c) : drop(c);
  const now = pinned + shown.map((p) => p.id + (p.hits ? p.photos[0][0] : '')).join();
  if (now !== pinsFor) { // the same places in the same order are left alone
    pinsFor = now; marks.set(shown);
  }
  $('#side').innerHTML = (here || !shown.length ? '' : `<button type="button" id="ask">${tr('Show distance from you')}</button>`) + shown.map((p) => `<button type="button" class="item" data-pin="${p.id}">${img(p.photos[0], 330, '', listSizes())}<span><b>${named(p)}</b><span class="spot">${esc(city(p.city))}${here ? ` · <em>${away(p)}</em>` : ''}</span><span class="kinds">${kindsOf(p)}</span></span></button>`).join('') + (others.length ? `<p class="dots">${others.length === 1 ? tr('1 more playground is a green dot on the map.') : T`${others.length} more playgrounds are green dots on the map.`}</p>` : '') + (shown.length || others.length ? '' : byPhoto() && hits?.q !== state.q ? `<p class="none wrap searching">${tr('Looking through the photos…')}</p>` : `<div class="none wrap"><p>${tr(noneText())}</p><button type="button" id="clear">${tr('Show all places')}</button></div>`) + `<p id="nowhere" hidden>${tr('No places in this part of the map. Move or zoom out to find some.')}</p>`;
  $('#side').scrollTo(0, 0); map.invalidateSize({ pan: false }); // the list has its height only now
  // A new order alone leaves the map where it is. By distance, it shows the visitor and the closest places.
  if ((shown.length || others.length || state.within) && !sameSet) map.fitBounds(L.latLngBounds(state.within ? ((b) => [b.getSouthWest(), b.getNorthEast()])(L.latLng(here).toBounds(state.within * 3218.7)) : nearMe() ? [here, ...shown.slice(0, 8).map((p) => p.at)] : (shown.length ? shown : others).map((p) => p.at)), { padding: [40, 40], maxZoom: 13, animate: false });
  dealCards(); listInView();
}
/** Moves the map to where the visitor is. */
async function toMe(b) {
  if (b.classList.contains('busy')) return; b.classList.add('busy');
  try { await locate(15000); } catch (e) { return note(tr(e.code === 1 ? 'To see where you are, allow this site to use your location in your browser settings.' : 'Your location could not be found. Please try again.')); } finally { b.classList.remove('busy'); }
  if (viewing || state.view !== 'map') return;
  apply(); blur(); map.setView(here, Math.max(map.getZoom(), 13));
}
function pin(id) { hint(''); const p = shown.find((x) => x.id === id); if (!p) return; if (map.getZoom() < 12) map.setView(p.at, 12, { animate: false }); show(p, 'open'); }
// Every place has a page of its own, at #its-id. The list or map stays as it was underneath, so Back returns to the same spot.
let viewing = null, drawnFor = null, spot;
/** Notes in the browser history where the visitor is, for when they come back. */
function remember() {
  if (all.open || one.open) return;
  const was = { ...history.state, y: scrollY };
  if (!viewing) {
    was.drawn = drawn; delete was.map;
    if (state.view === 'map' && map) { const { lat, lng } = map.getCenter(); was.map = { at: [lat, lng], zoom: map.getZoom(), y: scrollY, cards: [...cards.values()].filter((c) => c.how !== 'auto').map((c) => [c.p.id, c.how, c.at]) }; }
  }
  history.replaceState(was, '');
}
function go(id) {
  const c = !viewing && cards.get(id); if (c && c.how === 'auto') { blur(); c.how = 'open'; size(c); mark(c); }
  remember(); history.pushState({ inside: 1 }, '', addressOf(byId(id))); detail(byId(id));
}
const load = (file) => fetch(file, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw r; return r.json(); });
let guides, fetched;
/** The longer texts of the places' own pages are fetched once, when the first one opens. */
const getGuides = () => fetched ??= Promise.all([load('guides.json'), zh && load('zh-guides.json').catch(() => ({}))]).then(([g, c]) => { guides = { ...g, ...c }; }, () => { fetched = null; });
function guide(p) {
  const g = guides?.[p.id]; if (!g) return '';
  const list = (title, items) => `<div><h2>${title}</h2><ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  return `<div><h2>${tr('About')}</h2><p>${esc(g[0])}</p></div>${list(tr('What to see'), g[1])}${list(tr('Things to do'), g[2])}<div><h2>${tr('Good to know')}</h2><p>${esc(g[3])}</p></div>`;
}
function detail(p, y = 0) {
  viewing = p; hint(''); openMenu();
  const near = places.filter((x) => x !== p).map((x) => ({ x, d: miles(p.at, x.at) })).sort((a, b) => a.d - b.d).slice(0, 8), n = p.photos.length;
  document.title = `${p.name} · ${tr('Bay Area Places to Go')}`;
  document.body.classList.add('detailing'); document.body.classList.remove('mapping');
  const tile = (f, i, width) => `<button type="button"${i < p.hits ? ' class="hit"' : ''} data-one="${i}" data-id="${p.id}" aria-label="${T`Photo ${i + 1} of ${esc(p.name)}`}${said(p, i)}" style="aspect-ratio:${f[1]}/${f[2]}">${i ? img(f, width, '') : img(f, width, '', '(max-width:900px) 100vw, 64vw').replace('lazy', 'eager')}${strength(p, i)}</button>`;
  const el = $('#detail'); el.hidden = false;
  el.innerHTML = `<div class="top"><div class="wrap"><button type="button" id="leave">${CHEVRON}${tr(history.state?.inside ? 'Back' : 'All places')}</button><div class="lang" role="group" aria-label="${tr('Language')}">${[['en', 'English'], ['zh', '中文']].map(([k, x]) => `<button type="button" data-lang="${k}" lang="${k}" aria-pressed="${k === LANG}">${x}</button>`).join('')}</div></div></div>
  <div class="wrap"><h1 tabindex="-1">${named(p)}</h1><p class="where">${where(p)}</p>${p.tags.length ? `<div class="labels" role="group" aria-label="${tr('Categories of this place')}">${p.tags.map((k) => `<button type="button" data-kind="${k}">${esc(kinds[k].name)}</button>`).join('')}</div>` : ''}
  <div class="lead"><div class="hero">${tile(p.photos[0], 0, 960)}</div>
  <div class="facts"><p class="desc">${esc(p.desc)}</p><p class="addr">${esc([p.addr || city(p.city), away(p)].filter(Boolean).join(' · '))}</p><div class="acts"><button type="button" data-map="${p.id}">${tr('Map')}</button>${links(p)}<button type="button" class="share" data-share="${p.id}" title="${tr('Share')}" aria-label="${T`Share ${esc(p.name)}`}">${SHARE}</button></div><div id="spot" role="region" aria-label="${T`Map around ${esc(p.name)}`}"></div></div></div>
  <div class="guide">${guide(p)}</div>
  ${n > 1 ? `<h2>${T`All ${n} photos`}</h2></div><div class="grid">${p.photos.slice(1).map((f, i) => tile(f, i + 1, 500)).join('')}</div><div class="wrap">` : ''}
  <h2>${tr('Nearby')}</h2><div class="near">${near.map(({ x, d }) => `<a href="${x.id}/" data-go="${x.id}">${img(x.photos[0], 500, '')}<b>${named(x)}</b><span>${esc(city(x.city))} · ${T`${far(d)} mi`}</span></a>`).join('')}</div></div>`;
  spot?.remove();
  spot = L.map('spot', { scrollWheelZoom: false, dragging: !matchMedia('(hover: none)').matches, zoomControl: false }).setView(p.at, 14);
  L.control.zoom({ position: 'topright' }).addTo(spot);
  ground(spot); tapZoom(spot);
  for (const { x } of near) L.marker(x.at, { icon: dot(x), title: x.name, alt: x.name, riseOnHover: true }).on('click', () => go(x.id)).addTo(spot);
  L.marker(p.at, { icon: dot(p), title: p.name, alt: p.name, interactive: false, zIndexOffset: 5000 }).addTo(spot)._icon.classList.add('hot');
  scrollTo({ top: y, behavior: 'instant' }); $('h1', el).focus({ preventScroll: true });
  if (!guides) getGuides().then(() => { if (viewing === p) { $('.guide', el).innerHTML = guide(p); if (y && Math.abs(scrollY - y) < 2) scrollTo({ top: y, behavior: 'instant' }); } });
}
/** Takes the place's page away and shows the list or map under it again. */
function closeDetail() {
  if (!viewing) return;
  viewing = null; spot?.remove(); spot = null; $('#detail').hidden = true; $('#detail').innerHTML = ''; document.title = tr(TITLE);
  document.body.classList.remove('detailing'); document.body.classList.toggle('mapping', state.view === 'map');
  document.documentElement.style.setProperty('--bar', `${$('#bar').offsetHeight}px`);
}
history.scrollRestoration = 'manual';
addEventListener('pagehide', remember);
let returning = false;
function backToMap(m) {
  returning = true;
  map.setView(m.at, m.zoom, { animate: false });
  for (const [id, , at] of m.cards) { const p = shown.find((x) => x.id === id); if (!p) continue; const c = show(p, 'open'); c.at = at; size(c); }
  returning = false; dealCards();
}

// The photo windows. Each one is a step in the browser history, so Back closes it.
let open = null; // { p, i }
const all = $('#all'), one = $('#one');
function showAll(p) {
  $('#all-title').textContent = T`${p.name}: ${p.photos.length} photos`;
  $('.grid', all).innerHTML = p.photos.map((f, i) => `<button type="button"${i < p.hits ? ' class="hit"' : ''} data-one="${i}" data-id="${p.id}" aria-label="${T`Photo ${i + 1} of ${esc(p.name)}`}${said(p, i)}" style="aspect-ratio:${f[1]}/${f[2]}">${img(f, 500, '')}${strength(p, i)}</button>`).join('');
  remember(); all.showModal(); all.scrollTop = 0; history.pushState({ box: 1 }, '');
}
function showOne(p, i) {
  const f = p.photos[i], [path, , , by, l] = f, [lic, url] = licences[l], page = `https://commons.wikimedia.org/wiki/File:${path.split('/').pop()}`;
  const current = () => open?.p === p && open.i === i;
  open = { p, i }; one.classList.remove('lost');
  const pic = $('img', one); pic.onerror = () => { if (current() && navigator.onLine) lose(p); };
  pic.src = photo(f, 500); pic.alt = T`${p.name}, photo ${i + 1} of ${p.photos.length}`;
  const big = new Image(); big.src = photo(f, innerWidth * devicePixelRatio > 1400 ? 1920 : 1280); big.onload = () => { if (current()) { one.classList.remove('lost'); pic.src = big.src; } };
  $('.credit', one).innerHTML = `<span><a href="${p.id}/" data-place="${p.id}">${esc(p.name)}</a>${T`, ${i + 1} of ${p.photos.length}`}</span><span>${tr('Photo:')} <a href="${esc(page)}" target="_blank" rel="noopener">${esc(by)}</a>, ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(lic)}</a>` : esc(lic)}</span>`;
  const at = addressOf(p, f), here = asked();
  if (!one.open) { if (here.p !== p || here.code !== codeOf(f)) { remember(); history.pushState({ box: 1 }, '', at); } one.showModal(); } else history.replaceState(history.state, '', at);
}
/** In place of a photo that is gone from this site or from Wikimedia Commons. */
function lose(p) {
  open ??= { p, i: -1 }; one.classList.add('lost'); one.classList.toggle('unknown', open.i < 0);
  $('.gone', one).innerHTML = `<h2>${tr('Photo not found')}</h2><p>${T`This photo of ${esc(p.name)} may have been deleted.`}</p><button type="button" data-place="${p.id}">${T`Go to ${esc(p.name)}`}</button>`;
  if (open.i < 0) $('.credit', one).innerHTML = '';
  if (!one.open) one.showModal();
}
/** Closes the photo and shows the page of its place. */
function toPlace(p) {
  if (viewing === p) return leaveOne();
  shut(one); shut(all); history.replaceState({ inside: history.state?.box }, '', addressOf(p)); detail(p);
}
/** A photo opened here is a step in the history. One opened from a shared link has nothing before it, so its place's page takes over. */
function leaveOne() { if (history.state?.box) history.back(); else { const { p } = open; shut(one); history.replaceState(null, '', addressOf(p)); } }
function shut(d) { if (!d.open) return false; d.close(); if (d === one) { open = null; const pic = $('img', one); pic.onerror = null; pic.removeAttribute('src'); if ($('#note').parentElement === one) document.body.append($('#note')); } return true; }
const step = (d) => open?.i >= 0 && showOne(open.p, (open.i + d + open.p.photos.length) % open.p.photos.length);
one.addEventListener('cancel', (e) => { e.preventDefault(); leaveOne(); }); $('.x', one).onclick = leaveOne;
all.addEventListener('cancel', (e) => { e.preventDefault(); history.back(); }); $('.x', all).onclick = () => history.back();
$('.share', one).innerHTML = SHARE; $('.share', one).onclick = () => open?.i >= 0 && share(open.p, open.p.photos[open.i]);
one.addEventListener('click', (e) => { const a = e.target.closest('[data-place]'); if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); toPlace(byId(a.dataset.place)); } });
addEventListener('popstate', () => {
  const { p, code } = asked(), closed = !code && [shut(one), !history.state?.box && shut(all)].some(Boolean);
  if (closed && (p ? viewing === p : !viewing && drawnFor === location.hash)) return; // what was under the photo is still there
  fromAddress();
});
$('.prev', one).onclick = () => step(-1); $('.next', one).onclick = () => step(1);
one.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
let from = null;
one.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
one.addEventListener('touchend', (e) => { if (from === null || visualViewport.scale > 1.05) return; const d = e.changedTouches[0].clientX - from; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); });

const kinds = {}; // the detailed categories: group, name
const inGroup = (g) => Object.entries(kinds).filter(([, k]) => k.group === g);
const chip = (c, name, more = '') => `<button type="button" data-cat="${c}"${more}>${esc(name)}</button>`;
/** The line of categories: right after the chosen one come its detailed ones. More lists everything. */
function drawCats() {
  const count = (c) => places.filter((p) => p.kinds.has(c)).length, groups = Object.keys(CATS).filter(count);
  $('#all-cats').innerHTML = '<div>' + chip('', tr('All places')) + groups.map((g) => `<section><h2>${chip(g, CATS[g])}</h2>${inGroup(g).map(([k, { name }]) => chip(k, name).replace('</button>', ` <small>${count(k)}</small></button>`)).join('')}</section>`).join('') + '</div>';
  fillCats();
}
function fillCats() {
  const open = kinds[state.cat]?.group ?? state.cat, row = $('#cats'); if (row.dataset.open === open) return;
  row.dataset.open = open;
  row.innerHTML = chip('', tr('All')) + Object.keys(CATS).filter((g) => places.some((p) => p.kinds.has(g))).map((g) => chip(g, CATS[g], g === open ? ' aria-expanded="true"' : '') + (g === open ? inGroup(g).map(([k, { name }]) => chip(k, name, ' class="fine"')).join('') : '')).join('');
}
/** Keeps the chosen category in sight. */
function fitCats() {
  const row = $('#cats');
  const on = $('[aria-pressed=true]', row); if (!on) return;
  const a = on.offsetLeft - row.offsetLeft, b = a + on.offsetWidth;
  if (a < row.scrollLeft || b > row.scrollLeft + row.clientWidth) row.scrollLeft = b <= row.clientWidth ? 0 : a - 24;
}
/** Opens one of the Filter and View menus and closes the other. */
function openMenu(menu) { for (const m of document.querySelectorAll('.menu')) { $('.panel', m).hidden = m !== menu; $('button', m).setAttribute('aria-expanded', m === menu); } }
for (const m of document.querySelectorAll('.menu')) $('button', m).onclick = () => openMenu($('.panel', m).hidden ? m : null);
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.menu')) openMenu(); });
document.addEventListener('focusin', (e) => { if (!e.target.closest('.menu')) openMenu(); });
addEventListener('keydown', (e) => { const m = $('.menu:has([aria-expanded=true])'); if (e.key === 'Escape' && m) { openMenu(); $('button', m).focus(); } });
function openCats(yes) { const box = $('#all-cats'); box.hidden = !yes; if (yes) box.style.setProperty('--room', `${Math.max(260, innerHeight - box.getBoundingClientRect().top - 14)}px`), box.scrollTo(0, 0), $('[aria-pressed=true]', box)?.scrollIntoView({ block: 'nearest' }); $('#more-cats').setAttribute('aria-expanded', yes); }
$('#more-cats').onclick = () => openCats($('#all-cats').hidden);
addEventListener('resize', fitCats);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#all-cats').hidden) { openCats(false); $('#more-cats').focus(); } });

document.addEventListener('click', (e) => {
  if (!e.target.closest('#more-cats, #all-cats') || e.target.closest('[data-cat]')) openCats(false);
  const a = e.target.closest('[data-go]');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); go(a.dataset.go); return; }
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.lang) { if (d.lang !== LANG) { localStorage.setItem('lang', d.lang); remember(); location.reload(); } return; } // comes back to the same spot
  if (b.id === 'all-grounds') { allGrounds = asking(); drawOthers(); return; }
  if (d.play) { const g = grounds[d.play]; remember(); history.pushState(null, '', BASE); state.view = 'map'; apply(); map.setView(g.at, 15, { animate: false }); g.dot.openPopup(); return; }
  if (d.share) { share(byId(d.share)); return; }
  if (d.marker) { pinned = d.marker === 'pins'; localStorage.setItem('markers', d.marker); showMarkers(); drawMap(); return; }
  if (d.ground) { satellite = d.ground === 'satellite'; localStorage.setItem('ground', d.ground); showMarkers(); ground(map); return; }
  if (d.list) { bigList = d.list === 'large'; localStorage.setItem('list-photos', d.list); showMarkers(); for (const i of document.querySelectorAll('#side img')) i.sizes = listSizes(); $('#side [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); return; }
  if (d.size) { photoSize = d.size; localStorage.setItem('photo-size', photoSize); layOut(); return; }
  if (d.turn) { const row = b.parentElement.firstElementChild; row.scrollTo({ left: (Math.round(row.scrollLeft / row.clientWidth) + +d.turn) * (row.clientWidth + parseFloat(getComputedStyle(row).columnGap)), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  else if ('all' in d) showAll(byId(d.id));
  else if ('one' in d) showOne(byId(d.id), +d.one);
  else if (d.map) {
    remember(); history.pushState(null, '', BASE); closeDetail(); // Back returns to the list or page this was opened from
    change({ view: 'map', ...(shown.some((p) => p.id === d.map) ? {} : { q: '', cat: '', area: '', within: '' }) }); pin(d.map);
  }
  else if (d.kind) { remember(); history.pushState(null, '', BASE); closeDetail(); change({ cat: d.kind, q: '', area: '', within: '' }); }
  else if (b.id === 'ask') { b.classList.add('busy'); locate().then(apply, (e) => { b.classList.remove('busy'); note(tr(e.code === 1 ? 'To show distances, allow this site to use your location in your browser settings.' : 'Your location could not be found. Please try again.')); }); }
  else if (b.id === 'leave') { if (history.state?.inside) history.back(); else { remember(); history.pushState(null, '', BASE); fromAddress(); } }
  else if (d.pin) pin(d.pin);
  else if (d.read) go(d.read);
  else if ('cat' in d) change({ cat: d.cat === state.cat ? kinds[d.cat]?.group ?? '' : d.cat });
  else if (b.id === 'clear' || b.id === 'unfilter') { if (b.id === 'clear') draft = null; delete waiting.within; $('#ranging').classList.remove('busy'); change({ area: '', within: '', ...(b.id === 'clear' ? { q: '', cat: '' } : {}) }); if (b.id === 'unfilter') openMenu(); }
});
let folded = localStorage.getItem('list-folded') === '1';
function fold() {
  $('#mapview').classList.toggle('folded', folded); const b = $('#fold'); b.setAttribute('aria-expanded', !folded); b.setAttribute('aria-label', tr(folded ? 'Show the list' : 'Hide the list'));
  if (map && !viewing && state.view === 'map') { map.invalidateSize({ pan: false }); dealCards(); listInView(); }
}
$('#fold').innerHTML = CHEVRON; $('#fold').onclick = () => { folded = !folded; localStorage.setItem('list-folded', folded ? 1 : 0); fold(); }; fold();
$('#inview').onclick = () => { inView = !inView; localStorage.setItem('in-view', inView ? 1 : 0); showMarkers(); listInView(); };
$('#wide').onclick = () => { wide = !wide; localStorage.setItem('wide', wide ? 1 : 0); layOut(); };
function showMarkers() { $('#side').classList.toggle('big', bigList); for (const b of document.querySelectorAll('[data-list]')) b.setAttribute('aria-pressed', (b.dataset.list === 'large') === bigList); $('#inview').setAttribute('aria-checked', inView); for (const b of document.querySelectorAll('[data-ground]')) b.setAttribute('aria-pressed', (b.dataset.ground === 'satellite') === satellite); for (const b of document.querySelectorAll('[data-marker]')) b.setAttribute('aria-pressed', (b.dataset.marker === 'pins') === pinned); }
showMarkers();
addEventListener('resize', layOut);
$('#to-list').onclick = () => change({ view: 'list' }); $('#to-map').onclick = () => change({ view: 'map' });
$('#area').onchange = (e) => change({ area: e.target.value });
$('#sort').onchange = (e) => useDistance(e.target, 'sort'); $('#within').onchange = (e) => useDistance(e.target, 'within');
let typing = 0, draft = null; // draft: words for a photo search that has not been asked for yet
// Places are filtered while you type. A photo search waits for Enter; only emptying the box works at once.
$('#q').oninput = () => {
  clearTimeout(typing); typing = 0; const q = $('#q').value;
  if (state.find) { draft = q; if (!q && state.q) { draft = null; change({ q: '' }); } return; }
  typing = setTimeout(() => { typing = 0; change({ q: $('#q').value }); }, 120);
};
function findPhotos() { draft = null; if (hits?.failed) { hits = null; asked4 = ''; } change({ q: $('#q').value.trim() }); }
$('#q').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && state.find) { findPhotos(); if (matchMedia('(pointer: coarse)').matches) $('#q').blur(); } });
$('#by-photo').onclick = () => { clearTimeout(typing); typing = 0; const q = $('#q').value, on = !state.find; draft = on ? q : null; change({ find: on ? 'photos' : '', q: on ? '' : q }); $('#q').focus(); };
new ResizeObserver(() => { if (viewing) return; document.documentElement.style.setProperty('--bar', `${$('#bar').offsetHeight}px`); map?.invalidateSize(); }).observe($('#bar'));

function fromAddress() {
  const { p, code } = asked(), was = history.state, s = new URLSearchParams(location.hash.slice(1));
  if (p) {
    if (location.hash) history.replaceState(was, '', addressOf(p)); // an older link
    if (viewing !== p || !code) detail(p, was?.y);
    if (code) { const i = p.photos.findIndex((f) => codeOf(f) === code); if (i < 0) { open = null; lose(p); } else showOne(p, i); }
    return;
  }
  const words = s.get('find') === 'photos' ? (s.get('q') ?? '') : ''; // wait for the answer, so the visitor returns to the same spot
  if (enough(words) && hits?.q !== words) { const here = location.href; lookUp(words).then((new4) => { if (new4 && location.href === here) fromAddress(); }); if (!viewing) { draft = null; $('#q').value = words; $('#by-photo').setAttribute('aria-pressed', true); $('#finding').classList.add('busy'); } return; }
  const asLeft = viewing && drawnFor === location.hash; closeDetail();
  if (asLeft) { if (state.view === 'map') { map.invalidateSize({ pan: false }); dealCards(); listInView(); } else fill(); scrollTo({ top: was?.y ?? 0, behavior: 'instant' }); return; } // still as it was left
  Object.assign(state, { q: s.get('q') ?? '', cat: CATS[s.get('cat')] || Object.hasOwn(kinds, s.get('cat')) ? s.get('cat') : '', area: s.get('area') ?? '', within: here && [...$('#within').options].some((o) => o.value === s.get('within')) ? s.get('within') : '', sort: SORTS[s.get('sort')] && (s.get('sort') !== 'near' || here) ? s.get('sort') : '', view: s.get('view') === 'map' ? 'map' : 'list', find: s.get('find') === 'photos' ? 'photos' : '' });
  if (s.get('cat') === 'y') state.cat = 'playgrounds'; // links from the short time it was a main category
  if (![...$('#area').options].some((o) => o.value === state.area)) state.area = '';
  apply();
  if (was?.map && state.view === 'map') backToMap(was.map);
  while (state.view === 'list' && drawn < was?.drawn && drawMore());
  if (was?.y) scrollTo({ top: was.y, behavior: 'instant' });
}
translatePage();
Promise.all([load('data.json'), zh ? load('zh.json').catch(() => ({})) : {}]).then(([data, chinese]) => {
  licences = data.licences; circles = data.circles ?? []; const list = data.places;
  for (const [group, key, name] of data.kinds) kinds[key] = { group, name: tr(name), words: plain(name).split(/\W+/) };
  places = list.map((p, n) => ({ ...p, n, ...(chinese[p.id] && { en: p.name, name: chinese[p.id][0], desc: chinese[p.id][1] }), kinds: new Set([...p.cats, ...p.tags, ...p.tags.map((k) => kinds[k].group)]), text: plain([p.name, p.city, p.region, p.addr, p.desc, ...[...p.cats].map((c) => CATS[c]), ...(zh ? [chinese[p.id], city(p.city), city(p.region), p.tags.map((k) => kinds[k].name)].flat() : [])].join(' ')) }));
  drawCats();
  const areas = {}, area = (c) => esc(city(c) === c ? c : `${city(c)} ${c}`);
  for (const p of places) (areas[p.region] ??= new Set()).add(p.city);
  $('#area').innerHTML = `<option value="">${tr('All locations')}</option>${Object.entries(areas).map(([r, set]) => (set.size === 1 && set.has(r) ? `<option value="${esc(r)}">${area(r)}</option>` : `<optgroup label="${area(r)}"><option value="${esc(r)}">${T`All of ${esc(city(r))}`}</option>${[...set].sort().map((c) => `<option value="${esc(`${r}/${c}`)}">${area(c)}</option>`).join('')}</optgroup>`)).join('')}`;
  layOut();
  fromAddress();
  // Visitors who already allowed their location see distances right away.
  navigator.permissions?.query({ name: 'geolocation' }).then((x) => { if (x.state === 'granted' && !here) locate().then(() => { if (!viewing && !scrollY) apply(); }, () => {}); }, () => {});
  moreSeen.observe($('#more'));
}).catch((e) => { console.error(e); $('#count').textContent = tr('The places could not be loaded. Please reload the page.'); });
