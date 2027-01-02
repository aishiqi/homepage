// Writes the pages in docs/ from apps.mjs:  node build.mjs
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { apps } from './apps.mjs';
import { about, dictionary, privacy, support } from './texts.mjs';

const shown = apps.filter((a) => !a.unlisted);

process.chdir(import.meta.dirname);
// Browsers keep the style and script for a while. A new address after each change keeps them in step with the page.
const stamp = async (file) => createHash('sha256').update(await readFile(`docs/${file}`)).digest('hex').slice(0, 8);
const version = { css: await stamp('style.css'), js: await stamp('site.js') };
const SITE = 'https://oftensoft.com/';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const icon = (app, root, size) => `<img src="${root}img/${app.icon}" width="${size}" height="${size}" alt="">`;

/** `root` leads from the page back to the home page, so the site also works in a subfolder. */
const page = ({ root, path, title, description, look, body, current, data = [], index = true }) => `<!DOCTYPE html>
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
<meta property="og:image" content="${SITE}img/share-${path.split('/')[0] || 'home'}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replaceAll('<', '\\u003c')}</script>` : '<meta name="robots" content="noindex">'}
<link rel="icon" href="${root}img/${current ? current.icon : 'oftensoft.svg'}">
<link rel="apple-touch-icon" href="${root}img/apple-touch-icon.png">
<link rel="stylesheet" href="${root}style.css?${version.css}">
</head>
<body class="${look}">
<header class="top"><div class="wrap">
  <a class="brand" href="${root || './'}"><img src="${root}img/oftensoft.svg" width="32" height="32" alt="">OftenSoft</a>
  ${path ? '' : '<a class="games" href="https://game.oftensoft.com/">Games</a>\n  '}<details class="menu"><summary>Apps</summary>
    <nav aria-label="Apps">${shown.map((a) => `
      <a href="${root}${a.slug}/"${a === current ? ' aria-current="page"' : ''}>${icon(a, root, 40)}<span><b>${esc(a.name)}</b>${a.kind}</span></a>`).join('')}
    </nav>
  </details>
</div></header>
${body}
<footer><div class="wrap"><a class="brand" href="${root || './'}">OftenSoft</a>${shown.map((a) => `<a href="${root}${a.slug}/">${esc(a.name)}</a>`).join('')}</div></footer>
<script src="${root}site.js?${version.js}"></script>
</body>
</html>
`;

const available = (a) => a.download || a.store || a.open || (a.kind === 'iPhone app' && a.appStore);
const status = (a) => (available(a) ? 'Available now' : a.soon ?? 'Coming soon');

// What the site and each app are, in the form search engines read (schema.org).
const maker = { '@type': 'Organization', '@id': `${SITE}#maker`, name: 'OftenSoft', url: SITE, logo: `${SITE}img/oftensoft-512.png`, sameAs: ['https://github.com/aishiqi'] };
const software = (a) => ({
  '@type': 'SoftwareApplication', '@id': `${SITE}${a.slug}/#app`, name: a.name, description: a.search.text, url: `${SITE}${a.slug}/`,
  applicationCategory: a.search.category, operatingSystem: { 'Mac app': 'macOS', 'iPhone app': 'iOS', 'Web app': 'Any' }[a.kind] ?? 'Chrome',
  image: `${SITE}img/share-${a.slug}.jpg`, screenshot: a.shots.map((s) => `${SITE}img/${s.file}`), featureList: a.features.map(([h]) => h),
  ...(available(a) ? { offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' } } : {}),
  ...(a.download ? { downloadUrl: a.download } : {}), ...(a.store ? { installUrl: a.store } : a.kind === 'iPhone app' && a.appStore ? { installUrl: a.appStore } : {}),
  publisher: { '@id': maker['@id'] },
});

const home = page({
  root: '', path: '', look: 'home',
  title: 'OftenSoft: Free Apps for Mac, iPhone and Chrome',
  description: 'Free apps for Mac, iPhone and Chrome: find files instantly, see what fills your disk, listen to web pages with AI voices, and learn English words as you read.',
  data: [
    { '@type': 'WebSite', '@id': `${SITE}#site`, name: 'OftenSoft', alternateName: ['Often Soft', 'oftensoft.com'], url: SITE, publisher: { '@id': maker['@id'] } },
    maker,
    { '@type': 'ItemList', itemListElement: shown.map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: a.name, url: `${SITE}${a.slug}/` })) },
  ],
  body: `<main class="wrap">
  <h1>Free apps for Mac, iPhone and Chrome</h1>
  <p class="intro">Small tools for things you do often: find a file, clear a full disk, listen to an article, learn new English words, keep track of quotes.</p>
  <ul class="gallery">${shown.map((a) => `
    <li><a class="tile ${a.look}" href="${a.slug}/">
      <span class="about">${icon(a, '', 64)}<strong>${esc(a.name)}</strong><span>${esc(a.tagline)}</span><small>${a.kind}. ${status(a)}.</small></span>
      <span class="cover"><img src="img/${a.cover.file}" width="${a.shots[0].w}" height="${a.shots[0].h}" alt="${esc(a.cover.alt)}" style="object-position:${a.cover.at}"></span>
    </a></li>`).join('')}
  </ul>
</main>`,
});

const octocat = '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>';

const chrome = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 0C8.21 0 4.831 1.757 2.632 4.501l3.953 6.848A5.454 5.454 0 0 1 12 6.545h10.691A12 12 0 0 0 12 0zM1.931 5.47A11.943 11.943 0 0 0 0 12c0 6.012 4.42 10.991 10.189 11.864l3.953-6.847a5.45 5.45 0 0 1-6.865-2.29zm13.342 2.166a5.446 5.446 0 0 1 1.45 7.09l.002.001h-.002l-5.344 9.257c.206.01.413.016.621.016 6.627 0 12-5.373 12-12 0-1.54-.29-3.011-.818-4.364zM12 16.364a4.364 4.364 0 1 1 0-8.728 4.364 4.364 0 0 1 0 8.728Z"/></svg>';
const apple = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>';

function action(a) {
  const source = a.github ? `<a class="button line" href="${a.github}">${octocat}View on GitHub</a>` : '';
  const iphone = a.appStore ? `<a class="button apple" href="${a.appStore}">${apple}Get the iPhone app</a>` : ''; // its companion on the App Store, in black
  if (a.kind === 'iPhone app') return iphone || `<button class="button" type="button" disabled>${apple}Get the iPhone app</button><span class="soon">Coming soon to the App Store</span>`;
  if (a.download) return `<a class="button" href="${a.download}">Download for Mac</a>${source}`;
  if (a.store) return `<a class="button" href="${a.store}">${chrome}Add to Chrome</a>${iphone}`;
  if (a.kind === 'Web app') return a.open ? `<a class="button" href="${a.open}">Open ${esc(a.name)}</a>${source}` : `<button class="button" type="button" disabled>Open ${esc(a.name)}</button><span class="soon">${status(a)}</span>`;
  if (a.kind === 'Mac app') return `<button class="button" type="button" disabled>Download for Mac</button><span class="soon">${status(a)}</span>`;
  return `<button class="button" type="button" disabled>${chrome}Add to Chrome</button>${iphone}<span class="soon">Coming soon to the Chrome Web Store</span>`;
}

const timed = [['Give', .07], ['your', .27], ['eyes', .42], ['a', .67], ['rest.', .75], 0, ['Press', 1.7], ['play,', 1.97], ['and', 2.45], ['the', 2.54], ['page', 2.64], ['starts', 2.92], ['talking.', 3.17], 0, ['Each', 4.16], ['word', 4.46], ['lights', 4.74], ['up', 4.96], ['as', 5.11], ['you', 5.21], ['hear', 5.33], ['it,', 5.56], ['so', 5.96], ['you', 6.08], ['never', 6.26], ['lose', 6.56], ['your', 6.78], ['place.', 6.91]];
const sample = `<section class="sample" id="sample" aria-label="Voice sample">
  <p><span class="s">${timed.map((w) => (w ? `<span class="w" data-t="${w[1]}">${w[0]}</span>` : '</span><span class="s">')).join(' ').replaceAll(' </span><span class="s"> ', '</span> <span class="s">')}</span></p>
  <div class="player">
    <button type="button" aria-label="Play the sample"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="play" d="M7 4v16l13-8z"/><path class="pause" d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>
    <div class="track"><i></i></div>
    <small>Kokoro, voice “Heart”</small>
  </div>
  <audio src="../sample.mp3" preload="none"></audio>
</section>`;

const appPage = (a) => page({
  root: '../', path: `${a.slug}/`, look: a.github ? `${a.look} own` : a.look, current: a,
  title: a.search.title, description: a.search.text,
  data: [software(a), maker, { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'OftenSoft', item: SITE }, { '@type': 'ListItem', position: 2, name: a.name, item: `${SITE}${a.slug}/` }] }],
  body: `<main>
<div class="hero">${a.github ? `
  <nav class="wrap bar" aria-label="${esc(a.name)}"><b>${icon(a, '../', 36)}${esc(a.name)}</b><a href="#features">Features</a>${a.open ? `<a href="${a.open}">Open</a>` : `<a href="${a.download}">Download</a>`}<a href="${a.github}">${octocat}GitHub</a></nav>` : ''}
  ${a.sample ? '<div class="field"><div class="wrap split">' : ''}<div class="${a.sample ? '' : 'wrap '}lead">${a.github ? '' : `
    <p class="name">${icon(a, '../', 56)}<span><b>${esc(a.name)}</b>${a.kind}</span></p>`}
    <h1>${esc(a.title)}</h1>
    <p>${esc(a.intro)}</p>
    <div class="get">${action(a)}</div>
    ${a.promise ? `<p class="promise"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3h.5A2.500 2.500 0 0 1 20 12.500v6a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 18.500v-6A2.500 2.500 0 0 1 6.500 10zm2.500 0h5V7a2.500 2.500 0 0 0-5 0z"/></svg><span><b>${esc(a.promise[0])}</b>${esc(a.promise[1])}</span></p>` : `<p class="note">${esc(a.note)}</p>`}
  </div>
  ${a.sample ? `${sample}</div></div>` : ''}
  <section class="shots wrap" aria-label="Screenshots">
    <div class="pick">${a.shots.map((s, i) => `<button type="button"${i ? '' : ' aria-current="true"'}>${s.name}</button>`).join('')}</div>
    <div class="stage" style="--shape:${a.shots[0].w}/${a.shots[0].h}">
      <div class="strip" tabindex="0">${a.shots.map((s, i) => `
        <figure><button type="button"><img${s.window ? ' class="window"' : s.small ? ' class="small"' : ''} src="../img/${s.file}" width="${s.w}" height="${s.h}" alt="${esc(s.alt)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></button><figcaption>${esc(s.text)}</figcaption></figure>`).join('')}
      </div>
      <div class="arrows">
        <button type="button" aria-label="Previous screenshot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 2v12L3 8z"/></svg></button>
        <button type="button" aria-label="Next screenshot"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2v12l8-6z"/></svg></button>
      </div>
    </div>
  </section>
</div>${a.speed ? `
<section class="speed wrap">
  <h2>${esc(a.speed.title)}</h2>
  <ol>${a.speed.steps.map(([typed, ms]) => `
    <li><b>${esc(typed)}</b><span>${ms} ms</span></li>`).join('')}
  </ol>
  <p>${esc(a.speed.text)}</p>
</section>` : ''}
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
<section class="band wrap">
  <h2>Common questions</h2>
  <div class="features faq">${a.faq.map(([q, t]) => `
    <div><h3>${esc(q)}</h3><p>${esc(t)}</p></div>`).join('')}
  </div>
</section>
</main>`,
});

/** A page with only text. `parts` are [heading, ...paragraphs]. */
const textPage = (a, path, title, description, lead, parts) => page({
  root: '../../', path: `${a.slug}/${path}/`, look: a.look, current: a, title: `${title}: ${a.name}`, description,
  body: `<main class="wrap policy">
  <h1>${title}</h1>
  <p>${lead}</p>${parts.map(([h, ...texts]) => `
  <h2>${esc(h)}</h2>${texts.map((t) => `
  <p>${t}</p>`).join('')}`).join('')}
  <p class="links"><a href="../">About ${esc(a.name)}</a>${path === 'support' ? '<a href="../privacy/">Privacy policy</a>' : '<a href="../support/">Support</a>'}</p>
</main>`,
});

const plainPage = (a) => page({
  root: '../', path: `${a.slug}/`, look: a.look, current: a, title: a.name, description: about[a.slug].description,
  body: `<main class="wrap policy">
  <h1>${esc(a.name)}</h1>
  <p>${about[a.slug].lead}</p>${about[a.slug].parts.map(([h, ...texts]) => `
  <h2>${esc(h)}</h2>${texts.map((t) => `
  <p>${t}</p>`).join('')}`).join('')}
  <p class="links"><a href="privacy/">Privacy policy</a><a href="support/">Support</a></p>
</main>`,
});

const kindOf = (a) => `${a.kind.startsWith('iPhone') ? 'an' : 'a'} ${a.kind}`;

// GitHub Pages shows this for any missing address, at any depth, so its links start at the domain.
const missing = page({
  root: '/', look: 'home', index: false, title: 'Page not found', description: 'This page does not exist.',
  body: '<main class="wrap"><h1>This page does not exist</h1><p class="lost"><a class="button" href="/">See all apps</a></p></main>',
});

// The sitemap gives each page the day its content last changed.
const before = await readFile('docs/sitemap.xml', 'utf8').catch(() => '');
const today = new Date().toLocaleDateString('en-CA');
const listed = [];
async function publish(path, html) {
  const old = await readFile(`docs/${path}index.html`, 'utf8').catch(() => '');
  const date = before.match(new RegExp(`<loc>${SITE}${path}</loc><lastmod>([^<]+)`))?.[1];
  if (!apps.some((a) => a.plain && path.startsWith(`${a.slug}/`))) listed.push(`<url><loc>${SITE}${path}</loc><lastmod>${old === html && date ? date : today}</lastmod></url>`);
  await mkdir(`docs/${path}`, { recursive: true });
  await writeFile(`docs/${path}index.html`, html);
}

await publish('', home);
await writeFile('docs/404.html', missing);
for (const a of apps) {
  await publish(`${a.slug}/`, a.ownPage ? await readFile(`docs/${a.slug}/index.html`, 'utf8') : a.plain ? plainPage(a) : appPage(a));
  const [policy, help] = [privacy[a.slug], support[a.slug]];
  if (policy) await publish(`${a.slug}/privacy/`, textPage(a, 'privacy', 'Privacy policy', `What ${a.name} does with your data.`, `${esc(a.name)}, ${kindOf(a)}${a.companion ? `, and ${esc(a.companion)}` : ''}. Last updated ${policy.date}.`, policy.parts));
  if (help) await publish(`${a.slug}/support/`, textPage(a, 'support', 'Support', `Answers and help for ${a.name}.`, `Help for ${esc(a.name)}, ${kindOf(a)}${a.companion ? `, and ${esc(a.companion)}` : ''}.`, help));
  if (dictionary[a.slug]) await publish(`${a.slug}/dictionary/`, textPage(a, 'dictionary', 'Dictionary', `The open English–Chinese dictionary in ${a.name} for iPhone.`, `The English–Chinese dictionary inside ${esc(a.name)} for iPhone, from version 1.1. You may use it, share it and change it, under the licence below.`, dictionary[a.slug]));
  for (const f of [a.icon, a.cover.file, `share-${a.slug}.jpg`, ...a.shots.map((s) => s.file)]) await readFile(`docs/img/${f}`).catch(() => console.warn(`Missing picture: docs/img/${f}`));
}
await writeFile('docs/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${listed.join('')}</urlset>\n`);
await writeFile('docs/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
console.log(`Built the home page and ${apps.length} app pages in docs/`);
