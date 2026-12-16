// The Apps menu is a <details>, so it opens without this script. Here: close it on Escape or a click elsewhere.
const menu = document.querySelector('.menu');
document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});

// Screenshots: a strip that scrolls sideways, with a button for each picture and arrows to step through them. It moves on
// by itself every 5 seconds until the visitor takes over, and waits while the pointer or keyboard focus is on it.
const strip = document.querySelector('.strip');
if (strip) {
  const area = strip.closest('.shots'), shots = [...strip.children], buttons = [...area.querySelectorAll('.pick button')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const left = (shot) => shot.offsetLeft - shots[0].offsetLeft;
  let at = 0;
  const mark = (i) => {
    at = i;
    buttons.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  };
  const go = (i) => {
    const next = (i + shots.length) % shots.length;
    strip.scrollTo({ left: left(shots[next]), behavior: calm.matches ? 'auto' : 'smooth' });
    mark(next);
  };
  const timer = setInterval(() => {
    if (!calm.matches && !document.hidden && !area.matches(':hover, :focus-within')) go(at + 1);
  }, 5000);
  const take = (i) => { clearInterval(timer); go(i); };

  buttons.forEach((b, i) => { b.onclick = () => take(i); });
  const [back, on] = area.querySelectorAll('.arrows button');
  back.onclick = () => take(at - 1);
  on.onclick = () => take(at + 1);
  // Moving the strip by hand: by touch, wheel or arrow keys. Then the marked button follows the strip.
  let byHand = false;
  for (const type of ['touchstart', 'wheel', 'keydown']) strip.addEventListener(type, (e) => {
    if (type === 'wheel' && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // scrolling the page
    if (type === 'keydown' && !/^Arrow(Left|Right)$/.test(e.key)) return;
    clearInterval(timer);
    byHand = true;
  }, { passive: true });
  for (const b of area.querySelectorAll('button')) b.addEventListener('click', () => { byHand = false; });
  strip.onscroll = () => { if (byHand) mark(Math.max(0, shots.findIndex((s) => left(s) + s.offsetWidth / 2 > strip.scrollLeft))); };
  addEventListener('resize', () => strip.scrollTo({ left: left(shots[at]), behavior: 'auto' }));

  const pics = shots.map((s) => s.querySelector('img')), open = viewer(pics, take);
  pics.forEach((pic, i) => pic.closest('button').addEventListener('click', () => { take(i); open(i); }));
}

// A popup with one picture in the middle of the screen, over the dimmed page. Pinch, scroll or use the buttons to zoom,
// drag to move, swipe for the next one. A click or tap on the picture, or beside it, closes the popup.
// `seen` is told which picture is shown.
function viewer(pics, seen) {
  const icon = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
  const box = document.createElement('dialog');
  box.className = 'viewer';
  box.setAttribute('aria-label', 'Screenshot');
  box.innerHTML = `<img alt="" draggable="false">
    <button class="close" type="button" aria-label="Close">${icon('M3 3l10 10M13 3L3 13')}</button>
    <div class="tools">
      <button type="button" data-step="-1" aria-label="Previous screenshot">${icon('M10 3L5 8l5 5')}</button>
      <button type="button" data-zoom=".6667" aria-label="Zoom out">${icon('M3 8h10')}</button>
      <button type="button" data-zoom="1.5" aria-label="Zoom in">${icon('M3 8h10M8 3v10')}</button>
      <button type="button" data-step="1" aria-label="Next screenshot">${icon('M6 3l5 5-5 5')}</button>
    </div>`;
  document.body.append(box);
  const img = box.querySelector('img');
  // The picture is w by h when all of it shows. `zoom` multiplies that; x and y place its top left corner.
  let at = 0, w = 0, h = 0, zoom = 1, x = 0, y = 0;

  const draw = (glide) => {
    img.classList.toggle('glide', !!glide);
    img.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
  };
  const within = (v, size, room) => (size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, v)));
  const settle = (glide) => {
    x = within(x, w * zoom, innerWidth);
    y = within(y, h * zoom, innerHeight);
    draw(glide);
  };
  /** Zooms while the point (px, py) of the screen stays on the same spot of the picture. */
  const zoomTo = (next, px, py, glide) => {
    next = Math.min(Math.max(next, 1), 8);
    x = px - (px - x) * next / zoom;
    y = py - (py - y) * next / zoom;
    zoom = next;
    settle(glide);
  };
  const zoomBy = (by) => zoomTo(zoom * by, innerWidth / 2, innerHeight / 2, true);

  const fit = () => {
    const pw = +pics[at].getAttribute('width'), ph = +pics[at].getAttribute('height');
    const side = innerWidth < 600 ? 8 : 40, above = innerHeight < 500 ? 8 : 76; // room for the buttons on taller screens
    const scale = Math.min((innerWidth - 2 * side) / pw, (innerHeight - 2 * above) / ph, 1); // never larger than the picture, which would blur it
    w = pw * scale; h = ph * scale; zoom = 1;
    img.style.width = `${w}px`; img.style.height = `${h}px`;
    settle();
  };
  const show = (i) => {
    at = (i + pics.length) % pics.length;
    img.src = pics[at].src; img.alt = pics[at].alt; img.className = pics[at].className;
    fit();
  };
  const step = (by) => { show(at + by); seen(at); };

  const held = new Map(); // fingers, or the mouse button, that are down now
  let start = null, moved = false;
  const middle = () => {
    const all = [...held.values()], [a, b = a] = all;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  box.addEventListener('pointerdown', (e) => {
    if (!held.size) moved = false;
    if (e.target.closest('button') || e.button) return;
    if (held.size) moved = start.pinched = true;
    else start = { x: e.clientX, y: e.clientY, whole: zoom <= 1.01 };
    held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', (e) => {
    if (!held.has(e.pointerId)) return;
    const was = middle();
    held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = middle();
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) moved = true;
    if (!moved) return;
    x += now.x - was.x;
    if (held.size > 1) { y += now.y - was.y; zoomTo(zoom * now.apart / (was.apart || now.apart || 1), now.x, now.y); }
    else if (start.whole && !start.pinched) draw(); // a swipe: the picture follows the finger sideways
    else { y += now.y - was.y; settle(); }
  });
  const release = (e) => {
    if (!held.delete(e.pointerId) || held.size || !moved) return;
    const dx = e.clientX - start.x;
    if (e.type === 'pointerup' && start.whole && !start.pinched && Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    else settle(true);
  };
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);
  // Closing waits for the click itself. Closing any earlier would let the click land on the page below.
  box.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button?.dataset.zoom) zoomBy(+button.dataset.zoom);
    else if (button?.dataset.step) step(+button.dataset.step);
    else if (button || (!moved && !e.target.closest('.tools'))) box.close();
  });
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomTo(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .002)), e.clientX, e.clientY);
  }, { passive: false });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    if (/^[+=-]$/.test(e.key) && !e.metaKey && !e.ctrlKey) zoomBy(e.key === '-' ? 1 / 1.5 : 1.5);
  });
  box.addEventListener('close', () => held.clear());
  addEventListener('resize', () => { if (box.open) fit(); });

  return (i) => { box.showModal(); show(i); };
}

// Voice sample: lights up each word as it is spoken.
const sample = document.getElementById('sample');
if (sample) {
  const audio = sample.querySelector('audio'), button = sample.querySelector('button'), words = [...sample.querySelectorAll('.w')], done = sample.querySelector('.track i');
  const playing = () => !audio.paused && !audio.ended;
  const show = () => {
    const now = audio.ended || !audio.currentTime ? null : words.findLast((w) => +w.dataset.t <= audio.currentTime + .03);
    for (const w of words) w.classList.toggle('on', w === now);
    for (const s of sample.querySelectorAll('.s')) s.classList.toggle('on', !!now && s.contains(now));
    done.style.width = audio.ended ? 0 : `${audio.currentTime / (audio.duration || 8) * 100}%`;
    sample.classList.toggle('playing', playing());
    button.setAttribute('aria-label', playing() ? 'Pause the sample' : 'Play the sample');
    if (playing()) requestAnimationFrame(show);
  };
  button.onclick = () => (playing() ? audio.pause() : audio.play());
  audio.onplay = audio.onpause = audio.onended = show;
}
