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

  const links = shots.map((s) => s.querySelector('a'));
  const open = viewer(links, take);
  links.forEach((a, i) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // a new tab or window, as with any link
    e.preventDefault();
    take(i);
    open(i);
  }));
}

// A picture over the whole screen: pinch, double-tap, click or scroll to zoom, drag to move, swipe or use the arrows for
// the next one. Without this script the links simply open the picture file. `seen` is told which picture is shown.
function viewer(links, seen) {
  const box = document.createElement('dialog');
  box.className = 'viewer';
  box.setAttribute('aria-label', 'Screenshot');
  box.innerHTML = `<img alt="" draggable="false">
    <button class="close" type="button" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>
    <button class="back" type="button" aria-label="Previous screenshot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 2v12L3 8z"/></svg></button>
    <button class="next" type="button" aria-label="Next screenshot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2v12l8-6z"/></svg></button>`;
  document.body.append(box);
  const img = box.querySelector('img');
  // The picture is w by h when it just fits the screen. `zoom` multiplies that; x and y place its top left corner.
  let at = 0, w = 0, h = 0, zoom = 1, x = 0, y = 0, fill = 1;

  const draw = (glide) => {
    img.classList.toggle('glide', !!glide);
    img.classList.toggle('large', zoom > 1.01);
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
    next = Math.min(Math.max(next, 1), Math.max(5, fill * 2.5));
    x = px - (px - x) * next / zoom;
    y = py - (py - y) * next / zoom;
    zoom = next;
    settle(glide);
  };
  const toggle = (px, py) => zoomTo(zoom > 1.01 ? 1 : Math.max(fill, 2.5), px, py, true);

  const fit = (whole) => {
    const pic = links[at].querySelector('img'), pw = +pic.getAttribute('width'), ph = +pic.getAttribute('height');
    const scale = Math.min(innerWidth / pw, innerHeight / ph);
    w = pw * scale; h = ph * scale;
    img.style.width = `${w}px`; img.style.height = `${h}px`;
    fill = Math.max(innerWidth / w, innerHeight / h);
    // On an upright phone a wide picture that fits is no larger than it was on the page, so it starts out filling the screen.
    zoom = !whole && innerWidth < 600 && innerHeight > innerWidth ? fill : 1;
    x = y = 0;
    settle();
  };
  const show = (i, whole) => {
    at = (i + links.length) % links.length;
    const pic = links[at].querySelector('img');
    img.src = links[at].href; img.alt = pic.alt;
    img.className = pic.className;
    fit(whole);
  };
  const step = (by) => { show(at + by, zoom <= 1.01); seen(at); }; // after zooming out, the next picture is shown whole too

  const held = new Map(); // fingers, or the mouse button, that are down now
  let start = null, tapped = null;
  const middle = () => {
    const all = [...held.values()], [a, b = a] = all;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  box.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.button) return;
    if (!held.size) start = { x: e.clientX, y: e.clientY, moved: false, fitted: zoom <= 1.01, on: e.target === img };
    else start.moved = start.pinched = true;
    held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    box.setPointerCapture(e.pointerId);
    img.classList.add('held');
  });
  box.addEventListener('pointermove', (e) => {
    if (!held.has(e.pointerId)) return;
    const was = middle();
    held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = middle();
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) start.moved = true;
    if (!start.moved) return;
    x += now.x - was.x;
    if (held.size > 1) { y += now.y - was.y; zoomTo(zoom * now.apart / (was.apart || now.apart || 1), now.x, now.y); }
    else if (start.fitted && !start.pinched) draw(); // a swipe: the picture follows the finger sideways
    else { y += now.y - was.y; settle(); }
  });
  const release = (e) => {
    if (!held.delete(e.pointerId) || held.size) return;
    img.classList.remove('held');
    const { moved, fitted, pinched, on } = start, dx = e.clientX - start.x;
    if (e.type === 'pointercancel') return settle(true);
    if (moved) {
      if (fitted && !pinched && Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      else settle(true);
      return;
    }
    if (!on) return box.close();
    if (e.pointerType === 'mouse') return toggle(e.clientX, e.clientY);
    if (tapped && e.timeStamp - tapped.time < 320 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 40) {
      tapped = null;
      toggle(e.clientX, e.clientY);
    } else tapped = { time: e.timeStamp, x: e.clientX, y: e.clientY };
  };
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);
  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomTo(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .002)), e.clientX, e.clientY);
  }, { passive: false });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    if (/^[+=-]$/.test(e.key) && !e.metaKey && !e.ctrlKey) zoomTo(zoom * (e.key === '-' ? 1 / 1.4 : 1.4), innerWidth / 2, innerHeight / 2, true);
  });
  box.addEventListener('close', () => held.clear());
  box.querySelector('.close').onclick = () => box.close();
  box.querySelector('.back').onclick = () => step(-1);
  box.querySelector('.next').onclick = () => step(1);
  addEventListener('resize', () => { if (box.open) fit(); });

  return (i) => { box.showModal(); show(i); };
}

// Voice sample: lights up each word as it is spoken.
const sample = document.getElementById('sample');
if (sample) {
  const audio = sample.querySelector('audio'), button = sample.querySelector('button'), words = [...sample.querySelectorAll('.w')];
  const playing = () => !audio.paused && !audio.ended;
  const show = () => {
    const now = audio.ended || !audio.currentTime ? null : words.findLast((w) => +w.dataset.t <= audio.currentTime + .03);
    for (const w of words) w.classList.toggle('on', w === now);
    for (const s of sample.querySelectorAll('.s')) s.classList.toggle('on', !!now && s.contains(now));
    sample.classList.toggle('playing', playing());
    button.setAttribute('aria-label', playing() ? 'Pause the sample' : 'Play the sample');
    if (playing()) requestAnimationFrame(show);
  };
  button.onclick = () => (playing() ? audio.pause() : audio.play());
  audio.onplay = audio.onpause = audio.onended = show;
}
