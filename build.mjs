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
<meta property="og:site_name" content="oftensoft">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}img/${image}">` : '<meta name="robots" content="noindex">'}
<link rel="icon" href="${root}img/${current ? current.icon : 'oftensoft.svg'}">
<link rel="stylesheet" href="${root}style.css">
</head>
<body class="${look}">
<header class="top"><div class="wrap">
  <a class="brand" href="${root || './'}"><img src="${root}img/oftensoft.svg" width="32" height="32" alt="">oftensoft</a>
  <details class="menu"><summary>Apps</summary>
    <nav aria-label="Apps">${apps.map((a) => `
      <a href="${root}${a.slug}/"${a === current ? ' aria-current="page"' : ''}>${icon(a, root, 40)}<span><b>${esc(a.name)}</b>${a.kind}</span></a>`).join('')}
    </nav>
  </details>
</div></header>
${body}
<footer><div class="wrap"><a class="brand" href="${root || './'}">oftensoft</a>${apps.map((a) => `<a href="${root}${a.slug}/">${esc(a.name)}</a>`).join('')}</div></footer>
<script src="${root}site.js"></script>
</body>
</html>
`;

const status = (a) => (a.download || a.store ? 'Available now' : 'Coming soon');

const home = page({
  root: '', path: '', look: 'home', image: apps[0].cover.file,
  title: 'oftensoft: apps for Mac and Chrome',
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

function action(a) {
  if (a.download) return `<a class="button" href="${a.download}">Download for Mac</a>`;
  if (a.store) return `<a class="button" href="${a.store}">Add to Chrome</a>`;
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
  root: '../', path: `${a.slug}/`, look: a.look, current: a, image: a.cover.file,
  title: `${a.name} for ${a.download ? 'Mac' : 'Chrome'}`, description: a.tagline,
  body: `<main>
<div class="hero">
  <div class="wrap lead">
    <p class="name">${icon(a, '../', 56)}<span><b>${esc(a.name)}</b>${a.kind}</span></p>
    <h1>${esc(a.title)}</h1>
    <p>${esc(a.intro)}</p>
    <div class="get">${action(a)}</div>
    <p class="note">${esc(a.note)}</p>
  </div>
  ${a.sample ? sample : ''}
  <section class="shots wrap" aria-label="Screenshots">
    <div class="pick">${a.shots.map((s, i) => `<button type="button"${i ? '' : ' aria-current="true"'}>${s.name}</button>`).join('')}</div>
    <div class="strip" tabindex="0">${a.shots.map((s, i) => `
      <img${s.window ? ' class="window"' : ''} src="../img/${s.file}" width="${s.w}" height="${s.h}" alt="${esc(s.alt)}"${i ? ' loading="lazy"' : ''}>`).join('')}
    </div>
  </section>
</div>
<section class="band wrap">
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
