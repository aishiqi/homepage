// Writes the pages in docs/ from apps.mjs:  node build.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { apps } from './apps.mjs';

process.chdir(import.meta.dirname);
const SITE = 'https://oftensoft.com/';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const icon = (app, root, size) => `<img src="${root}img/${app.icon}" width="${size}" height="${size}" alt="">`;

/** `root` leads from the page back to the home page, so the site also works in a subfolder. */
const page = ({ root, path, title, description, image, look, body, current, index = true }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${index ? `<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="OftenSoft">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}img/${image}">` : '<meta name="robots" content="noindex">'}
<link rel="icon" href="${root}img/${current ? current.icon : 'oftensoft.svg'}">
<link rel="stylesheet" href="${root}style.css">
</head>
<body class="${look}">
<header class="top"><div class="wrap">
  <a class="brand" href="${root || './'}"><img src="${root}img/oftensoft.svg" width="32" height="32" alt="">OftenSoft</a>
  <details class="menu"><summary>Apps</summary>
    <nav aria-label="Apps">${apps.map((a) => `
      <a href="${root}${a.slug}/"${a === current ? ' aria-current="page"' : ''}>${icon(a, root, 40)}<span><b>${esc(a.name)}</b>${a.kind}</span></a>`).join('')}
    </nav>
  </details>
</div></header>
${body}
<footer><div class="wrap"><a class="brand" href="${root || './'}">OftenSoft</a>${apps.map((a) => `<a href="${root}${a.slug}/">${esc(a.name)}</a>`).join('')}</div></footer>
<script src="${root}site.js"></script>
</body>
</html>
`;

const status = (a) => (a.download || a.store ? 'Available now' : a.soon ?? 'Coming soon');

const home = page({
  root: '', path: '', look: 'home', image: apps[0].cover.file,
  title: 'OftenSoft: apps for Mac and Chrome',
  description: `Free apps and extensions: ${apps.map((a) => a.name).join(', ')}.`,
  body: `<main class="wrap">
  <h1>Free apps for Mac and Chrome</h1>
  <ul class="gallery">${apps.map((a) => `
    <li><a class="tile ${a.look}" href="${a.slug}/">
      <span class="about">${icon(a, '', 64)}<strong>${esc(a.name)}</strong><span>${esc(a.tagline)}</span><small>${a.kind}. ${status(a)}.</small></span>
      <span class="cover"><img src="img/${a.cover.file}" alt="" style="object-position:${a.cover.at}"></span>
    </a></li>`).join('')}
  </ul>
</main>`,
});

const octocat = '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>';

function action(a) {
  if (a.download) return `<a class="button" href="${a.download}">Download for Mac</a>${a.github ? `<a class="button line" href="${a.github}">${octocat}View on GitHub</a>` : ''}`;
  if (a.store) return `<a class="button" href="${a.store}">Add to Chrome</a>`;
  if (a.kind === 'Mac app') return `<button class="button" type="button" disabled>Download for Mac</button><span class="soon">${status(a)}</span>`;
  return '<button class="button" type="button" disabled>Add to Chrome</button><span class="soon">Coming soon to the Chrome Web Store</span>';
}

const timed = [['Give', .07], ['your', .27], ['eyes', .42], ['a', .67], ['rest.', .75], 0, ['Press', 1.7], ['play,', 1.97], ['and', 2.45], ['the', 2.54], ['page', 2.64], ['starts', 2.92], ['talking.', 3.17], 0, ['Each', 4.16], ['word', 4.46], ['lights', 4.74], ['up', 4.96], ['as', 5.11], ['you', 5.21], ['hear', 5.33], ['it,', 5.56], ['so', 5.96], ['you', 6.08], ['never', 6.26], ['lose', 6.56], ['your', 6.78], ['place.', 6.91]];
const sample = `<section class="sample wrap" id="sample" aria-label="Voice sample">
  <button type="button" aria-label="Play the sample"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="play" d="M7 4v16l13-8z"/><path class="pause" d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>
  <p><span class="s">${timed.map((w) => (w ? `<span class="w" data-t="${w[1]}">${w[0]}</span>` : '</span><span class="s">')).join(' ').replaceAll(' </span><span class="s"> ', '</span> <span class="s">')}</span></p>
  <small>Kokoro, voice “Heart”</small>
  <audio src="../sample.mp3" preload="none"></audio>
</section>`;

const appPage = (a) => page({
  root: '../', path: `${a.slug}/`, look: a.github ? `${a.look} own` : a.look, current: a, image: a.cover.file,
  title: a.name.includes(' for ') ? `${a.name}, a ${a.kind}` : `${a.name} for ${a.kind === 'Mac app' ? 'Mac' : 'Chrome'}`, description: a.tagline,
  body: `<main>
<div class="hero">${a.github ? `
  <nav class="wrap bar" aria-label="${esc(a.name)}"><b>${icon(a, '../', 36)}${esc(a.name)}</b><a href="#features">Features</a><a href="${a.download}">Download</a><a href="${a.github}">${octocat}GitHub</a></nav>` : ''}
  <div class="wrap lead">${a.github ? '' : `
    <p class="name">${icon(a, '../', 56)}<span><b>${esc(a.name)}</b>${a.kind}</span></p>`}
    <h1>${esc(a.title)}</h1>
    <p>${esc(a.intro)}</p>
    <div class="get">${action(a)}</div>
    <p class="note">${esc(a.note)}</p>
  </div>
  ${a.sample ? sample : ''}
  <section class="shots wrap" aria-label="Screenshots">
    <div class="pick">${a.shots.map((s, i) => `<button type="button"${i ? '' : ' aria-current="true"'}>${s.name}</button>`).join('')}</div>
    <div class="stage" style="--shape:${a.shots[0].w}/${a.shots[0].h}">
      <div class="strip" tabindex="0">${a.shots.map((s, i) => `
        <figure><img${s.window ? ' class="window"' : ''} src="../img/${s.file}" width="${s.w}" height="${s.h}" alt="${esc(s.alt)}"${i ? ' loading="lazy"' : ''}><figcaption>${esc(s.text)}</figcaption></figure>`).join('')}
      </div>
      <div class="arrows">
        <button type="button" aria-label="Previous screenshot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 2v12L3 8z"/></svg></button>
        <button type="button" aria-label="Next screenshot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2v12l8-6z"/></svg></button>
      </div>
    </div>
  </section>
</div>
<section class="band wrap" id="features">
  <h2>${esc(a.featuresTitle)}</h2>
  <div class="features">${a.features.map(([h, t]) => `
    <div><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}
  </div>
</section>
<section class="band facts"><div class="wrap">
  <h2>${esc(a.facts.title)}</h2>
  <dl>${a.facts.rows.map(([k, v]) => `
    <div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
  </dl>${a.links.length ? `
  <p class="links">${a.links.map(([t, u]) => `<a href="${u}">${t}</a>`).join('')}</p>` : ''}
</div></section>
</main>`,
});

// GitHub Pages shows this for any missing address, at any depth, so its links start at the domain.
const missing = page({
  root: '/', look: 'home', index: false, title: 'Page not found', description: 'This page does not exist.',
  body: '<main class="wrap"><h1>This page does not exist</h1><p class="lost"><a class="button" href="/">See all apps</a></p></main>',
});

await writeFile('docs/index.html', home);
await writeFile('docs/404.html', missing);
for (const a of apps) {
  await mkdir(`docs/${a.slug}`, { recursive: true });
  await writeFile(`docs/${a.slug}/index.html`, appPage(a));
  for (const f of [a.icon, a.cover.file, ...a.shots.map((s) => s.file)]) await readFile(`docs/img/${f}`).catch(() => console.warn(`Missing picture: docs/img/${f}`));
}
await writeFile('docs/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...apps.map((a) => `${a.slug}/`)].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>\n`);
console.log(`Built the home page and ${apps.length} app pages in docs/`);
