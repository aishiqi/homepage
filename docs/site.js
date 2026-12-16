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
