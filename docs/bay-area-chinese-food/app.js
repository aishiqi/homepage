const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const zh = (store.get('lang') ?? navigator.language ?? 'en').toLowerCase().startsWith('zh');
const tr = (s) => (zh && ZH_TEXTS[s]) || s;
/** T`${n} dishes` looks up "{} dishes". */
const T = (s, ...v) => { const k = s.join('{}'); let i = 0; return zh && ZH_TEXTS[k] ? ZH_TEXTS[k].replace(/\{\}/g, () => v[i++]) : s.reduce((a, x, j) => a + v[j - 1] + x); };
const TITLE = 'Bay Area Chinese Restaurants: Menus, Dishes and Map';
document.documentElement.lang = zh ? 'zh-CN' : 'en';
for (const e of $$('[data-t]')) if (zh && ZH_TEXTS[e.dataset.t]) e.textContent = ZH_TEXTS[e.dataset.t];
// View settings, kept in this browser.
const look = Object.fromEntries(['size', 'rows', 'menu', 'marks'].map((k) => [k, store.get(k) ?? '']));
function showLook() {
  document.body.classList.toggle('large', look.size === 'large'); document.body.classList.toggle('two', look.rows === 'two');
  for (const b of $$('[data-set]')) b.setAttribute('aria-pressed', look[b.dataset.set] === b.dataset.v);
  $('#big-menu')?.setAttribute('aria-pressed', look.menu === 'large');
}
showLook(); for (const e of [$('#look-open'), $('#look-box')]) e.setAttribute('aria-label', tr('View settings')); $('#look-open').title = tr('View settings');
function openLook(yes) { $('#look-box').hidden = !yes; $('#look-open').setAttribute('aria-expanded', yes); }
$('#look-open').onclick = () => openLook($('#look-box').hidden);
$('#look').addEventListener('keydown', (e) => { if (e.key === 'Escape') { openLook(false); $('#look-open').focus(); } });
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#look')) openLook(false); });
for (const b of $$('[data-set]')) b.onclick = () => setLook(b.dataset.set, b.dataset.v);
function setLook(k, v) {
  if (look[k] === v) return;
  look[k] = v; store.set(k, v);
  if (data && viewing && k === 'menu') {
    // Keep the dish being looked at where it is.
    const edge = $('.jump')?.getBoundingClientRect().bottom, below = $$('.menu .line').filter((e) => e.getBoundingClientRect().bottom > edge + 20), at = edge < 200 && ((v && below.slice(0, 20).find((e) => $('img', e))) || below[0]), y = at && at.getBoundingClientRect().top;
    showLook(); $('.menu') && ($('.menu').innerHTML = menuHtml(viewing, $('#mq').value));
    if (at) scrollBy({ top: $(`.menu [data-m="${at.dataset.m}"]`).getBoundingClientRect().top - Math.max(edge + 14, Math.min(y, innerHeight / 3)), behavior: 'instant' });
    return;
  }
  if (!data || viewing || k === 'menu') return showLook();
  if (state.view === 'map') { showLook(); if (k === 'marks') drawMarks(); else drawSide(); return; }
  if (k === 'marks') return showLook();
  // Draw the list again and leave the restaurant being looked at where it is.
  const top = (e) => e.getBoundingClientRect().top, at = scrollY > $('.mast').offsetHeight && $$('.place').find((e) => e.getBoundingClientRect().bottom > $('#bar').offsetHeight + 40), y = at && top(at), n = drawn;
  showLook(); drawDish(); drawn = 0; $('#feed').innerHTML = shown.length ? '' : $('#feed').innerHTML; while (drawn < Math.min(n, shown.length)) more();
  if (at) scrollBy({ top: top(document.getElementById(at.id)) - y, behavior: 'instant' });
  again();
}
const slim = matchMedia('(max-width: 940px)'), hint = () => { $('#q').placeholder = tr(slim.matches && document.activeElement !== $('#q') ? 'Search' : 'Dish or restaurant'); };
hint(); slim.addEventListener('change', hint); for (const e of ['focus', 'blur']) $('#q').addEventListener(e, hint);
for (const e of $$('.pick')) e.title = tr(e.title);
for (const b of $$('[data-lang]')) { b.setAttribute('aria-pressed', (b.dataset.lang === 'zh') === zh); b.onclick = () => { store.set('lang', b.dataset.lang); location.reload(); }; }

// Traditional and simplified characters that appear in dish names count as the same.
const SIMPLE = new Map();
const plain = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’'"“”]/g, '').replace(/[\u4e00-\u9fff]/g, (c) => SIMPLE.get(c) ?? c).replace(/&/g, ' and ').replace(/[-–—/.,()]+/g, ' ').replace(/\s+/g, ' ').trim();
/** The words of a search. "dumplings" also finds "dumpling". */
const words = (q) => plain(q).split(' ').filter((w) => w && w !== 'and').map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
const hit = (text, ws) => ws.every((w) => (/^[a-z]{1,3}$/.test(w) ? new RegExp(`(^| )${w}`).test(text) : text.includes(w)));

const photo = (p, w) => { const f = p[0].split('/').pop(); return p[1] > w ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${p[0]}/${w}px-${f}` : `https://upload.wikimedia.org/wikipedia/commons/${p[0]}`; };
const img = (p, w, alt = '') => `<img src="${esc(photo(p, w))}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
const money = (n) => (n ? `$${n % 1 ? n.toFixed(2) : n}` : '');
const dishName = (d) => (zh ? `<b>${esc(d.zh)}</b> <span class="zh">${esc(d.en)}</span>` : `<b>${esc(d.en)}</b> <span class="zh" lang="zh">${esc(d.zh)}</span>`);
const nameOf = (p) => `${esc(p.name)}${p.zh ? ` <span class="zh" lang="zh">${esc(p.zh)}</span>` : ''}`;

let data, menus, places = [], shown = [], drawn = 0, map, markers, spots, viewing = null, here = null, mini;
const state = { q: '', dish: '', kind: '', area: '', sort: '', view: 'list', r: '' };
const KEYS = Object.keys(state), byId = (id) => places.find((p) => p.id === id);

// Addresses: every choice is in the query, so any view can be shared.
const urlOf = (s) => { const u = new URLSearchParams(Object.entries(s).filter(([k, v]) => v && !(k === 'view' && v === 'list'))); return `${location.pathname}${u.size ? `?${u}` : ''}`; };
function read() { const u = new URLSearchParams(location.search); for (const k of KEYS) state[k] = u.get(k) ?? (k === 'view' ? 'list' : ''); if (!data.dishes[state.dish]) state.dish = ''; if (!byId(state.r)) state.r = ''; if (state.sort === 'near' && !here) state.sort = ''; }
function go(part, replace = false) {
  history.replaceState({ y: scrollY }, ''); Object.assign(state, part);
  history[replace ? 'replaceState' : 'pushState']({}, '', urlOf(state)); draw();
  if (!replace) scrollTo({ top: state.r || scrollY > $('.mast').offsetHeight ? $('.mast').offsetHeight : scrollY, behavior: 'instant' });
}
addEventListener('popstate', (e) => { read(); draw(); const y = e.state?.y ?? 0; if (!state.r && y) { while (drawn < shown.length && document.documentElement.scrollHeight < y + innerHeight) more(); } scrollTo({ top: y, behavior: 'instant' }); });

function miles([a, b], [c, d]) { const r = Math.PI / 180; return 7917.5 * Math.asin(Math.sqrt(Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2)); }
let noteOff; function note(t) { const n = $('#note'); n.textContent = t; n.hidden = false; clearTimeout(noteOff); noteOff = setTimeout(() => { n.hidden = true; }, 5000); }

/** The menu lines of a restaurant that answer the search. */
function linesFor(p) {
  if (state.dish) return p.menu.filter((m) => m[3] === state.dish);
  return state.q ? p.menu.filter((m) => hit(m.text, words(state.q))) : [];
}
function find() {
  const ws = words(state.q);
  shown = places.filter((p) => {
    if (state.kind === 'menu' ? !p.n : state.kind && !p.kinds.includes(state.kind)) return false;
    if (state.area && state.area !== p.region && state.area !== p.city) return false;
    p.found = linesFor(p); p.named = !state.dish && ws.length > 0 && hit(p.text, ws);
    p.low = Math.min(...p.found.filter((m) => m[2]).map((m) => m[2]));
    return state.dish ? p.found.length : !ws.length || p.named || p.found.length;
  });
  if (ws.length && !state.sort) shown.sort((a, b) => b.named - a.named);
  if (state.sort === 'name') shown.sort((a, b) => a.name.localeCompare(b.name));
  if (state.sort === 'near' && here) shown.sort((a, b) => a.miles - b.miles);
  if (state.sort === 'price') shown.sort((a, b) => (a.low - b.low) || (a.low === Infinity) - (b.low === Infinity) || 0);
}

/** One menu line with up to `pics` photos, `from` being the first one. */
const lineHtml = (m, pics, from = 0, w = look.size ? 330 : 250, id = '') => { const d = data.dishes[m[3]]; const n = d?.photos.length ? Math.min(pics, d.photos.length) : 0;
  const [a, b] = zh && m[1] ? [m[1], m[0]] : [m[0] || m[1], m[0] ? m[1] : ''];
  return `<div class="line"${id === '' ? '' : ` data-m="${id}"`}><div class="pics">${Array.from({ length: n }, (_, k) => (from + k) % d.photos.length).map((i) => `<button type="button" data-photo="${m[3]}" data-i="${i}" aria-label="${esc(`Photo ${i + 1}: ${d.en}`)}">${img(d.photos[i], w)}</button>`).join('')}</div><div class="nm">${esc(a)}${b ? `<span class="zh">${esc(b)}</span>` : ''}</div><div class="pr">${money(m[2])}</div></div>`; };
const kindsOf = (p) => p.kinds.map((k) => tr(data.kinds.find((x) => x[0] === k)[1])).join(zh ? '、' : ', ');
const where = (p) => [tr(p.city), kindsOf(p), p.n ? T`${p.n} dishes` : tr('Menu not available'), p.reviews.length ? (p.reviews.length === 1 ? tr('1 press review') : T`${p.reviews.length} press reviews`) : '', here ? T`${p.miles < 10 ? p.miles.toFixed(1) : Math.round(p.miles)} mi away` : ''].filter(Boolean).map(esc).join(' · ');
const query = (p) => encodeURIComponent(`${p.name}, ${p.addr}`);
const linksOf = (p) => `<a href="https://www.google.com/maps/dir/?api=1&amp;destination=${query(p)}" target="_blank" rel="noopener">${tr('Directions')}</a>${p.site ? `<a href="${esc(p.site)}" target="_blank" rel="noopener">${tr('Website')}</a>` : ''}${p.phone ? `<a href="tel:${esc(p.phone.replace(/[^+\d]/g, ''))}">${tr('Call')}</a>` : ''}`;
/** One photo each of the dishes in the catalogue that this menu has. The photo differs between restaurants, so the list does not repeat itself. */
function highlights(p, max) {
  const seen = new Set(), out = [];
  for (const m of p.menu) { const d = data.dishes[m[3]]; if (!d?.photos.length || seen.has(m[3])) continue; seen.add(m[3]); out.push([m, d]); }
  return out.sort((a, b) => p.rank(a[1]) - p.rank(b[1])).slice(0, max);
}
const shot = (p, [m, d]) => { const i = p.seed % Math.min(3, d.photos.length); return `<button type="button" class="shot" data-photo="${m[3]}" data-i="${i}">${img(d.photos[i], look.size ? 500 : 330)}<b>${esc(zh ? m[1] || d.zh : m[0] || d.en)}</b><small>${[money(m[2]), zh ? '' : esc(m[1])].filter(Boolean).join(' · ')}</small></button>`; };
function card(p) {
  const f = p.found, all = p.open || f.length <= 5;
  return `<article class="place" id="p-${p.id}"><div class="head"><div><h2><a href="${esc(urlOf({ r: p.id }))}" data-go="${p.id}">${nameOf(p)}</a></h2><p class="where">${where(p)}</p><p class="where">${esc(p.addr)}</p></div>
  <div class="acts"><a href="${esc(urlOf({ r: p.id }))}" data-go="${p.id}">${tr(p.n ? 'Menu' : 'Details')}</a><button type="button" data-map="${p.id}">${tr('Map')}</button>${linksOf(p)}</div></div>
  ${f.length ? `<div class="found">${(all ? f : f.slice(0, 4)).map((m) => lineHtml(m, state.dish ? 0 : 1)).join('')}${all ? '' : `<button type="button" class="plain" data-open="${p.id}">${T`Show all ${f.length} matching dishes`}</button>`}</div>` : p.n ? `<div class="shots">${highlights(p, look.rows ? 18 : 12).map((x) => shot(p, x)).join('')}</div>` : ''}</article>`;
}
function more() { $('#feed').insertAdjacentHTML('beforeend', shown.slice(drawn, drawn += 10).map(card).join('')); }
new IntersectionObserver(([e]) => { if (e.isIntersecting && !state.r && state.view === 'list' && drawn < shown.length) { more(); again(); } }, { rootMargin: '900px' }).observe($('#more'));
const again = () => requestAnimationFrame(() => { if (drawn < shown.length && !$('#list').hidden && $('#more').getBoundingClientRect().top < innerHeight + 900) { more(); again(); } });

function drawDish() {
  const d = data.dishes[state.dish], box = $('#dish'); box.hidden = !d; if (!d) return;
  box.innerHTML = `<h2>${dishName(d)}</h2><div class="shots">${d.photos.map((f, i) => `<button type="button" class="shot" data-photo="${state.dish}" data-i="${i}" aria-label="${esc(`Photo ${i + 1}: ${d.en}`)}">${img(f, look.size ? 500 : 330)}</button>`).join('')}</div>`;
}
function draw() {
  hideIdeas(); viewing = byId(state.r);
  const d = data.dishes[state.dish]; if (document.activeElement !== $('#q') || !state.q) $('#q').value = d ? (zh ? d.zh : d.en) : state.q;
  $('#area').value = state.area; $('#sort').value = state.sort;
  for (const b of $$('#cats button')) b.setAttribute('aria-pressed', b.dataset.kind === state.kind);
  const onMap = state.view === 'map' && !viewing;
  $('#to-list').setAttribute('aria-pressed', state.view === 'list'); $('#to-map').setAttribute('aria-pressed', state.view === 'map');
  document.body.classList.toggle('mapping', onMap); document.body.classList.toggle('reading', !!viewing); $('#list').hidden = onMap || !!viewing; $('#mapview').hidden = !onMap; $('#detail').hidden = !viewing;
  if (mini) { mini.remove(); mini = null; }
  measure();
  if (viewing) { $('#dish').hidden = true; drawPlace(viewing); return; }
  $('#detail').innerHTML = ''; document.title = d ? `${zh ? d.zh : d.en} · ${tr('Bay Area Chinese food')}` : tr(TITLE);
  find(); drawDish(); if (onMap) $('#dish').hidden = true;
  $('#count').textContent = !shown.length ? '' : state.dish ? (shown.length === 1 ? tr('1 restaurant serves it') : T`${shown.length} restaurants serve it`) : shown.length === 1 ? tr('1 restaurant') : T`${shown.length} restaurants`;
  drawn = 0; $('#feed').innerHTML = shown.length ? '' : `<div class="none"><p>${tr('No restaurants match.')}</p><button type="button" data-clear>${tr('Show all restaurants')}</button></div>`;
  if (onMap) drawMap(); else if (shown.length) { more(); again(); }
}
const measure = () => document.documentElement.style.setProperty('--bar', `${$('#bar').offsetHeight}px`); addEventListener('resize', measure);

// One restaurant.
const DAYS = zh ? { Mo: '周一', Tu: '周二', We: '周三', Th: '周四', Fr: '周五', Sa: '周六', Su: '周日', PH: '节假日', off: '休息' } : { Mo: 'Mon', Tu: 'Tue', We: 'Wed', Th: 'Thu', Fr: 'Fri', Sa: 'Sat', Su: 'Sun', PH: 'Holidays', off: 'closed' };
const hoursOf = (h) => h.split(/;\s*/).filter((x) => x && !/unknown/.test(x)).map((x) => esc(x.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, (k) => DAYS[k]).replace(/\b(\d\d?):(\d\d)\b/g, (_, a, b) => (zh ? `${a}:${b}` : `${a % 12 || 12}${b === '00' ? '' : `:${b}`} ${a % 24 < 12 ? 'am' : 'pm'}`)).replace(/(m|\d)-(\d)/g, '$1–$2').replace(/,(?=\S)/g, ', '))).join('<br>');
function menuHtml(p, q = '') {
  const ws = words(q), by = data.sections.map((s, i) => [s, i, p.menu.filter((m) => m[4] === i && hit(m.text, ws))]).filter((x) => x[2].length);
  // Lines of the same dish start with different photos, so they do not all look alike. Large photos come first in a section, then the lines without any.
  const seen = {}, big = look.menu === 'large', has = (m) => data.dishes[m[3]]?.photos.length;
  const row = (m) => { const k = seen[m[3]] = (seen[m[3]] ?? -1) + 1; return lineHtml(m, big ? 4 : 3, k, big ? 500 : 250, p.menu.indexOf(m)); };
  return by.map(([s, i, ms]) => { const pic = big ? ms.filter(has) : [], rest = big ? ms.filter((m) => !has(m)) : ms;
    return `<div class="sec" id="sec-${i}"><h4>${esc(tr(s))}</h4>${pic.length ? `<div class="cards">${pic.map(row).join('')}</div>` : ''}${rest.length ? `<div class="lines">${rest.map(row).join('')}</div>` : ''}</div>`; }).join('') || `<p class="none">${tr('No dish on this menu matches.')}</p>`;
}
function drawPlace(p) {
  document.title = `${p.name} · ${tr('Bay Area Chinese food')}`;
  const secs = data.sections.map((s, i) => [s, i]).filter(([, i]) => p.menu.some((m) => m[4] === i));
  $('#detail').innerHTML = `<a class="back" href="${esc(urlOf({ ...state, r: '' }))}" data-back>← ${tr('Back to all restaurants')}</a>
  <h2>${nameOf(p)}</h2><div class="facts"><div><p class="where">${where(p)}</p><p>${esc(p.addr)}</p>${p.phone ? `<p>${esc(p.phone)}</p>` : ''}${p.hours ? `<p><b>${tr('Hours')}</b><br>${hoursOf(p.hours)}</p>` : ''}
  <div class="acts">${p.n ? `<a href="#menu" data-jump="menu">${tr('Menu')}</a>` : ''}${p.visits || onGoogle(p) ? `<a href="#photos" data-jump="photos">${tr('Photos')}</a>` : ''}<a href="#reviews" data-jump="reviews">${tr('Reviews')}</a>${linksOf(p)}<button type="button" data-share>${tr('Share')}</button></div></div><div id="mini"></div></div>
  ${p.visits ? `<h3 id="photos">${tr('Photos from visitors')}</h3><p class="small">${tr('Taken at this restaurant.')}</p><div class="visits">${p.visits.map((f, i) => `<button type="button" data-photo="@${p.id}" data-i="${i}">${img(f, 500)}<span>${esc(f[zh ? 6 : 5])}</span></button>`).join('')}</div>` : ''}
  ${onGoogle(p) ? `<div id="google"><h3 id="${p.visits ? 'more-photos' : 'photos'}">${tr('Customer photos')}</h3><p class="small">${tr('From Google Maps. Open the photo to see more.')} <a href="https://www.google.com/intl/${zh ? 'zh-CN' : 'en'}/help/terms_maps/" target="_blank" rel="noopener">${tr('Google terms')}</a> · <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">${tr('Google privacy policy')}</a></p><div class="there"></div></div>` : ''}
  ${p.n ? `<h3 id="menu">${tr('Menu')}</h3><p class="small">${tr('Photos show the dish in general, not this restaurant’s plate.')} <a href="${esc(p.src)}" target="_blank" rel="noopener">${tr('Menu source')}</a></p><div class="jump"><input type="search" id="mq" placeholder="${esc(tr('Find in this menu'))}" aria-label="${esc(tr('Find in this menu'))}"><button type="button" id="big-menu" title="${tr('Large photos')}" aria-pressed="${look.menu === 'large'}"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="2" y="3.500" width="16" height="13" rx="2.500"/><circle cx="7" cy="8" r="1.500"/><path d="m3 14.500 4-3.500 3 2.500 3.500-4L18 14"/></svg><span class="word">${tr('Large photos')}</span></button><div class="cats">${secs.map(([s, i]) => `<button type="button" data-jump="sec-${i}">${esc(tr(s))}</button>`).join('')}</div></div><div class="menu">${menuHtml(p)}</div>` : `<h3>${tr('Menu')}</h3><p>${tr('This restaurant’s menu is not on the site yet.')} ${p.site ? `<a href="${esc(p.site)}" target="_blank" rel="noopener">${tr('See its website')}</a>` : ''}</p>`}
  <h3 id="reviews">${tr('Reviews')}</h3>${p.reviews.length ? `<p class="small">${tr('From the press')}. ${tr('Summaries in our own words. Follow the link for the full review.')}</p><div class="quotes" style="margin-block:10px 22px">${p.reviews.map((r) => `<div class="quote"><b>${esc(r.source)}</b>${r.year ? ` <span class="small">${esc(r.year)}</span>` : ''}<p>${esc(r.summary)}</p>${r.dishes?.length ? `<p class="small">${tr('Recommended')}: ${r.dishes.map(esc).join(zh ? '、' : ', ')}</p>` : ''}<p><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title || r.source)}</a></p></div>`).join('')}</div>` : ''}
  <div id="visitors"></div><p style="margin-top:14px">${tr('Read more reviews on')} <a href="https://www.google.com/maps/search/?api=1&amp;query=${query(p)}" target="_blank" rel="noopener">Google Maps</a> · <a href="https://www.yelp.com/search?find_desc=${encodeURIComponent(p.name)}&amp;find_loc=${encodeURIComponent(`${p.city}, CA`)}" target="_blank" rel="noopener">Yelp</a></p>`;
  if (window.L) { mini = L.map('mini', { scrollWheelZoom: false }).setView(p.at, 15); ground(mini); L.circleMarker(p.at, { radius: 10, color: '#fff', weight: 3, fillColor: '#a3201d', fillOpacity: 1 }).addTo(mini); }
  visitors(p); googlePhotos(p);
}
/** Photos that customers posted on Google Maps, shown by Google's own Places UI Kit: the one Google part allowed beside a map that is not Google's. Loaded when the section comes near the screen; removed if Google does not answer. */
const onGoogle = (p) => GOOGLE_KEY && p.google;
let google_; const googleReady = () => google_ ??= new Promise((yes, no) => {
  window.gm_authFailure = () => { $('#google')?.remove(); no(new Error('key refused')); }; window.googleIsHere = () => google.maps.importLibrary('places').then(yes, no);
  const s = document.createElement('script'); s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_KEY)}&v=weekly&loading=async&language=${zh ? 'zh-CN' : 'en'}&callback=googleIsHere`; s.onerror = () => { google_ = null; s.remove(); no(new Error('not reached')); }; document.head.append(s);
});
function googlePhotos(p) {
  const box = $('#google'); if (!box) return;
  const gone = (e) => { console.warn('Google photos', e); box.remove(); if (!$('#photos')) $('[data-jump="photos"]')?.remove(); };
  new IntersectionObserver(async ([e], o) => {
    if (!e.isIntersecting) return; o.disconnect();
    try { await googleReady(); } catch (err) { gone(err); return; }
    if (!box.isConnected) return;
    const d = document.createElement('gmp-place-details'); d.innerHTML = `<gmp-place-details-place-request place="${esc(p.google)}"></gmp-place-details-place-request><gmp-place-media lightbox-preferred></gmp-place-media><gmp-place-name></gmp-place-name><gmp-place-rating></gmp-place-rating><gmp-place-attribution></gmp-place-attribution>`;
    d.addEventListener('gmp-error', gone); $('.there', box).append(d);
  }, { rootMargin: '300px' }).observe(box);
}
/** Reviews that visitors left in the open Mangrove database, for this spot on the map. */
async function visitors(p) {
  const [y, x] = p.at, d = 0.0012, sub = `geo:${y},${x}?q=${encodeURIComponent(p.name)}&u=30`, first = plain(p.name).split(' ')[0]; let list, failed = false;
  try { const r = await fetch(`https://api.mangrove.reviews/geo?xmin=${x - d}&ymin=${y - d}&xmax=${x + d}&ymax=${y + d}`); if (!r.ok) throw r; list = (await r.json()).reviews.map((v) => v.payload).filter((v) => (v.metadata?.osm_id && v.metadata.osm_id === p.osm) || plain(decodeURIComponent((v.sub.match(/[?&]q=([^&]*)/) ?? ['', ''])[1])).includes(first)); } catch { failed = true; }
  const box = $('#visitors'); if (viewing !== p || !box) return;
  box.innerHTML = `<p class="small">${tr('From visitors')}. ${tr('Open reviews from Mangrove, CC BY 4.0.')}</p>${failed ? `<p>${tr('Visitor reviews could not be loaded.')}</p>` : list.length ? `<div class="quotes" style="margin-top:10px">${list.map((v) => `<div class="quote"><b>${esc(v.metadata?.nickname || 'Mangrove')}</b> <span class="small">${new Date(v.iat * 1000).getFullYear()}</span>${v.rating != null ? ` <span class="stars" role="img" aria-label="${Math.round(v.rating / 25) + 1} / 5">${'★'.repeat(Math.round(v.rating / 25) + 1)}</span>` : ''}<p>${esc(v.opinion)}</p></div>`).join('')}</div>` : `<p>${tr('No visitor reviews yet.')}</p>`}<a class="back" href="https://mangrove.reviews/search?sub=${encodeURIComponent(sub)}" target="_blank" rel="noopener">${tr('Write a review')}</a>`;
}
document.addEventListener('input', (e) => { if (e.target.id === 'mq') $('.menu').innerHTML = menuHtml(viewing, e.target.value); });

// Map.
function ground(m) { m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>'); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m); }
const faceOf = (p) => { const own = data.dishes[p.found?.find((m) => data.dishes[m[3]]?.photos.length)?.[3]] ?? highlights(p, 1)[0]?.[1]; return own ? own.photos[p.seed % Math.min(3, own.photos.length)] : null; };
const popup = (p) => { const f = faceOf(p); return `${f ? img(f, 330) : ''}<b>${nameOf(p)}</b><br>${esc(p.addr)}${(p.found ?? []).slice(0, 3).map((m) => `<br>${esc(zh ? m[1] || m[0] : m[0] || m[1])} ${money(m[2])}`).join('')}<br><a class="go-to" href="${esc(urlOf({ r: p.id }))}" data-go="${p.id}">${tr(p.n ? 'Menu' : 'Details')}</a>`; };
function drawMap(focus) {
  if (!window.L) return;
  // A finger covers several dots: the nearest one gets the tap, not the one drawn last.
  const Dots = L.Canvas.extend({ _onClick(e) {
    const at = this._map.mouseEventToLayerPoint(e); let best, d = Infinity;
    for (let o = this._drawFirst; o; o = o.next) { const l = o.layer, far = l._point.distanceTo(at); if (far <= d && l.options.interactive && l._containsPoint(at) && !this._map._draggableMoved(l)) { best = l; d = far; } }
    this._fireEvent(best ? [best] : false, e);
  } });
  if (!map) { map = L.map('map', { zoomControl: false, renderer: new Dots({ tolerance: matchMedia('(pointer: coarse)').matches ? 10 : 2 }) }).setView([37.62, -122.2], 10); ground(map); L.control.zoom({ position: 'bottomleft' }).addTo(map); const far = () => map.getContainer().classList.toggle('far', map.getZoom() < 12); map.on('zoomend', far); far(); markers = L.layerGroup().addTo(map); }
  map.invalidateSize(); drawMarks(); drawSide(); $('#side').scrollTop = 0;
  if (focus) spot(focus); else if (shown.length) map.fitBounds(L.latLngBounds(shown.map((p) => p.at)).pad(0.05), { maxZoom: 14, animate: false });
}
function drawMarks() {
  const open = [...(spots ?? [])].find(([, m]) => m.isPopupOpen())?.[0];
  markers.clearLayers(); spots = new Map();
  for (const p of [...shown].reverse()) {
    const f = p.n && !look.marks && faceOf(p);
    const m = f ? L.marker(p.at, { icon: L.divIcon({ className: 'dot', html: img(f, 120).replace('loading="lazy" ', '') }), title: p.name, alt: p.name, riseOnHover: true }) : L.circleMarker(p.at, { radius: 6, color: '#fff', weight: 1.5, fillColor: '#a3201d', fillOpacity: 0.85 });
    m.bindPopup(() => popup(p), { minWidth: 220, maxWidth: 260 }).addTo(markers); spots.set(p.id, m);
  }
  if (open) spots.get(open)?.openPopup();
}
function drawSide() {
  $('#side').innerHTML = shown.slice(0, 300).map((p) => { const f = p.n && faceOf(p); return `<button type="button" data-spot="${p.id}">${f ? img(f, 250) : '<i></i>'}<span><b>${nameOf(p)}</b><small>${esc(tr(p.city))}${p.low < Infinity ? ` · ${T`from ${money(p.low)}`}` : p.n ? ` · ${T`${p.n} dishes`}` : ''}</small></span></button>`; }).join('') || `<div class="none"><p>${tr('No restaurants match.')}</p><button type="button" class="plain" data-clear>${tr('Show all restaurants')}</button></div>`;
}
function spot(id) { const p = byId(id); map.setView(p.at, Math.max(map.getZoom(), 15), { animate: false }); spots.get(id)?.openPopup(); }

// Suggestions under the search box.
let on = -1;
function ideas() {
  const q = $('#q').value, ws = words(q), D = Object.entries(data.dishes).filter(([, d]) => !ws.length || hit(d.text, ws)).sort((a, b) => b[1].n - a[1].n).slice(0, ws.length ? 7 : 9), P = ws.length ? places.filter((p) => hit(p.text, ws)).slice(0, 5) : [];
  const box = $('#ideas'); on = -1; if (!D.length && !P.length) { hideIdeas(); return; }
  box.innerHTML = (D.length ? `<h3>${tr(ws.length ? 'Dishes' : 'Popular dishes')}</h3>${D.map(([id, d]) => `<button type="button" role="option" data-dish="${id}">${d.photos[0] ? img(d.photos[0], 120) : '<i></i>'}<span>${dishName(d)}</span><small>${d.n === 1 ? tr('1 restaurant') : T`${d.n} restaurants`}</small></button>`).join('')}` : '') + (P.length ? `<h3>${tr('Restaurants')}</h3>${P.map((p) => `<button type="button" role="option" data-go="${p.id}"><span>${nameOf(p)}</span><small>${esc(tr(p.city))}</small></button>`).join('')}` : '');
  box.hidden = false; $('#q').setAttribute('aria-expanded', 'true');
}
function hideIdeas() { $('#ideas').hidden = true; $('#q').setAttribute('aria-expanded', 'false'); on = -1; }
let wait;
$('#q').addEventListener('focus', () => { $('#q').select(); if (data) ideas(); });
$('#q').addEventListener('input', () => { if (!data) return; ideas(); clearTimeout(wait); wait = setTimeout(() => { const q = $('#q').value.trim(); if (q !== state.q || state.dish) { const shownIdeas = !$('#ideas').hidden; go({ q, dish: '', r: '' }, true); if (shownIdeas && document.activeElement === $('#q')) ideas(); } }, 250); });
$('#q').addEventListener('keydown', (e) => {
  const list = $$('#ideas button');
  if (e.key === 'Escape') hideIdeas();
  else if (e.key === 'Enter') { if (list[on]) list[on].click(); else { clearTimeout(wait); $('#q').blur(); hideIdeas(); if (!state.dish || $('#q').value.trim() !== (zh ? data.dishes[state.dish].zh : data.dishes[state.dish].en)) go({ q: $('#q').value.trim(), dish: '', r: '' }, true); } }
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && list.length) { e.preventDefault(); on = (on + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length; list.forEach((b, i) => { b.classList.toggle('on', i === on); b.setAttribute('aria-selected', i === on); }); list[on].scrollIntoView({ block: 'nearest' }); }
});

// Photos.
const one = $('#one'); let of4, at4 = 0;
/** The dish whose photos are open, or, for "@restaurant", the photos taken there. */
const album = (id) => { if (id[0] !== '@') return data.dishes[id]; const p = byId(id.slice(1)); return { place: p, en: p.name, photos: p.visits }; };
function openPhoto(id, i) { of4 = id; at4 = i; showPhoto(); if (!one.open) one.showModal(); }
function showPhoto() {
  const d = album(of4), f = d.photos[at4], n = d.photos.length, i = $('img', one); i.src = photo(f, 960); i.alt = d.place ? `${d.en}: ${f[5]}` : d.en;
  $('.title', one).innerHTML = `${d.place ? `<b>${esc(d.en)}</b> <span class="zh">${esc(f[zh ? 6 : 5])}</span>` : dishName(d)} <span class="credit">${at4 + 1} / ${n}</span>`; const [lic, lu] = data.licences[f[4]];
  $('.credit:not(.title *)', one).innerHTML = `<a href="https://commons.wikimedia.org/wiki/File:${esc(f[0].split('/').pop())}" target="_blank" rel="noopener">${T`Photo by ${esc(f[3])}`}</a> · ${lu ? `<a href="${esc(lu)}" target="_blank" rel="noopener">${esc(lic)}</a>` : esc(lic)}`;
  $('.find', one).innerHTML = d.place || (state.dish === of4 && !viewing) ? '' : `<a href="${esc(urlOf({ dish: of4 }))}" data-dish="${of4}">${tr('Find restaurants that serve it')} (${d.n})</a>`;
  for (const b of $$('.go', one)) b.hidden = n < 2;
}
const step = (k) => { const n = album(of4).photos.length; at4 = (at4 + k + n) % n; showPhoto(); };
one.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });

document.addEventListener('click', async (e) => {
  if (e.target === one) { one.close(); return; }
  if (!e.target.closest('#finding')) hideIdeas();
  if (e.target.closest('#big-menu')) { setLook('menu', look.menu ? '' : 'large'); return; }
  const b = e.target.closest('[data-go], [data-dish], [data-photo], [data-map], [data-open], [data-clear], [data-back], [data-jump], [data-share], [data-spot], [data-kind], [data-home], [data-step], [data-close]');
  if (!b || !data || ((e.metaKey || e.ctrlKey || e.shiftKey) && b.href)) return;
  e.preventDefault(); const s = b.dataset;
  if ('close' in s) one.close();
  else if (s.step) step(+s.step);
  else if (s.photo) openPhoto(s.photo, +s.i);
  else if (s.go) { $('#q').blur(); clearTimeout(wait); go({ r: s.go }); }
  else if (s.dish) { one.close(); $('#q').blur(); clearTimeout(wait); go({ dish: s.dish, q: '', r: '', ...(b.closest('#one') && viewing ? { kind: '', area: '', view: 'list' } : {}) }); }
  else if (s.map) { go({ view: 'map', r: '' }); if (map) spot(s.map); }
  else if (s.spot) spot(s.spot);
  else if (s.open) { const p = byId(s.open); p.open = true; $(`#p-${CSS.escape(p.id)}`).outerHTML = card(p); p.open = false; }
  else if ('clear' in s) { $('#q').value = ''; go({ q: '', dish: '', kind: '', area: '', r: '' }); }
  else if ('home' in s) { $('#q').value = ''; go({ q: '', dish: '', kind: '', area: '', sort: '', view: 'list', r: '' }); }
  else if ('back' in s) go({ r: '' });
  else if (s.jump) document.getElementById(s.jump)?.scrollIntoView();
  else if ('kind' in s) go({ kind: s.kind, r: '' });
  else if ('share' in s) { if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: viewing.name, url: location.href }); } catch { /* closed */ } else try { await navigator.clipboard.writeText(location.href); note(tr('Link copied')); } catch { note(location.href); } }
});
$('#to-list').onclick = () => go({ view: 'list', r: '' }); $('#to-map').onclick = () => go({ view: 'map', r: '' });
$('#area').onchange = (e) => go({ area: e.target.value, r: '' });
$('#sort').onchange = async (e) => {
  const v = e.target.value;
  if (v === 'near' && !here) try { const { coords: c } = await new Promise((y, n) => navigator.geolocation.getCurrentPosition(y, n, { timeout: 15000, maximumAge: 300000 })); here = [c.latitude, c.longitude]; for (const p of places) p.miles = miles(here, p.at); } catch { e.target.value = state.sort; note(tr('To sort by distance, allow this site to use your location.')); return; }
  go({ sort: v, r: '' });
};

(async () => {
  try { [data, menus] = await Promise.all(['data.json', 'menus.json'].map((f) => fetch(f, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw r; return r.json(); }))); } catch (e) { console.error(e); $('#feed').innerHTML = `<p class="none">${tr('Restaurants could not be loaded. Please reload the page.')}</p>`; return; }
  places = data.places; const pairs = [...data.pairs]; for (let i = 0; i < pairs.length; i += 2) SIMPLE.set(pairs[i], pairs[i + 1]);
  for (const d of Object.values(data.dishes)) d.text = plain(`${d.en} ${d.zh}`);
  for (const p of places) {
    p.menu = menus[p.id] ?? []; for (const m of p.menu) { const d = data.dishes[m[3]]; m.text = plain(`${m[0]} ${m[1]} ${d ? `${d.en} ${d.zh}` : ''}`); }
    p.text = plain(`${p.name} ${p.zh} ${p.city} ${p.kinds.map((k) => data.kinds.find((x) => x[0] === k)[1]).join(' ')}`); p.osm = `${{ n: 'node', w: 'way', r: 'relation' }[p.key[0]]}/${p.key.slice(1)}`;
    p.seed = [...p.id].reduce((h, c) => (h * 31 + c.charCodeAt()) >>> 0, 7); const { seed } = p; p.rank = (d) => ((seed ^ (d.text.length * 2654435761 + d.n * 40503)) >>> 0) % 1000; // a fixed mix per restaurant
  }
  $('#cats').innerHTML = [['', 'All'], ['menu', 'Has a menu'], ...data.kinds].map(([k, n]) => `<button type="button" data-kind="${k}">${esc(tr(n))}</button>`).join('');
  const regions = [...new Set(places.map((p) => p.region))].sort((a, b) => places.filter((p) => p.region === b).length - places.filter((p) => p.region === a).length);
  $('#area').innerHTML = `<option value="">${tr('All areas')}</option>${regions.map((r) => { const c = [...new Set(places.filter((p) => p.region === r).map((p) => p.city))].sort(); return `<optgroup label="${esc(tr(r))}">${c.length > 1 && !c.includes(r) ? `<option value="${esc(r)}">${esc(tr(r))}</option>` : ''}${c.map((x) => `<option value="${esc(x)}">${esc(tr(x))}</option>`).join('')}</optgroup>`; }).join('')}`;
  read(); draw();
})();
