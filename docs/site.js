// The Apps menu is a <details>, so it opens without this script. Here: close it on Escape or a click elsewhere.
const menu = document.querySelector('.menu');
document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !menu.open) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});

// Screenshots: a strip that scrolls sideways, with a button for each picture.
const strip = document.querySelector('.strip');
if (strip) {
  const shots = [...strip.children], buttons = [...document.querySelectorAll('.pick button')];
  const left = (shot) => shot.offsetLeft - shots[0].offsetLeft;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  buttons.forEach((b, i) => { b.onclick = () => strip.scrollTo({ left: left(shots[i]), behavior: calm.matches ? 'auto' : 'smooth' }); });
  strip.onscroll = () => {
    const at = shots.findIndex((s) => left(s) + s.offsetWidth / 2 > strip.scrollLeft);
    buttons.forEach((b, i) => (i === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  };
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
