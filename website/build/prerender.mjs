// Build step: turn the single-page app into one real HTML file per route.
//
// Two problems this solves. Search engines only index URLs, and a fragment
// (#/doc/records) is not a URL, without this every note shared one entry in
// the index. And the scrapers behind Facebook, iMessage, Slack, and the rest
// do not run JavaScript at all, so a shared link had no title, summary, or
// image to show.
//
// Each generated page carries its own <title>, description, canonical link,
// and Open Graph tags, plus the note's fully rendered HTML in the body. The app
// module still boots and takes over navigation; the prerendered markup is what
// a crawler, a scraper, or a reader with JavaScript disabled sees.
//
// Usage: node prerender.mjs <output-dir>

import {execFileSync} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  HOME_DESCRIPTION, HOME_TITLE, SITE_DESCRIPTION, SITE_NAME, SITE_ORIGIN, docPath, docUrl,
  documents, escapeHtml, isUnlisted, markdown, seoDescription, seoTitle, unlistedDocuments,
} from '../client/content.js';
import {livePetition} from '../client/petition.js';
import {contactSections} from '../client/contacts.js';
import {privacySections} from '../client/privacy.js';
import {joinSections} from '../client/org.js';
import {editorialArticleHtml, editorialListHtml, editorialPath, editorialSummary} from '../client/editorials.js';
import {authConfig} from '../client/auth-config.js';
import {
  MEETINGS, longDate, meetingDescription, meetingPath, meetingSeoTitle,
} from '../client/meetings.js';
import {DECK as DOGMA_DECK} from '../client/deck-2026-09-08.js';
import {DECK as CRAYFISH_DECK} from '../client/deck-2026-09-08-muckalee-crayfish.js';

const here = dirname(fileURLToPath(import.meta.url));   // website/build
const website = join(here, '..');
const repo = join(website, '..');
const out = process.argv[2] || join(repo, '_site');

// A 1200x630 card, not the square site icon: scrapers crop link previews to a
// wide box, which letterboxes or slices a square logo. Built by
// tools/build-preview-image.py.
const PREVIEW_IMAGE = `${SITE_ORIGIN}/assets/icons/preview.png`;
const PREVIEW_ALT = 'Sumter Field Desk - data center research for Americus, Georgia';

// Last commit date for a file, for an honest sitemap <lastmod>. Stamping every
// URL with the build date tells a crawler the whole site changed on every
// deploy, which is exactly how the signal gets ignored.
function lastModified(path) {
  try {
    const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', path], {cwd: repo, encoding: 'utf8'}).trim();
    if (date) return date;
  } catch { /* not a git checkout, or no history for this file */ }
  return new Date().toISOString().slice(0, 10);
}

// The shell uses "./client/…" and "./assets/…" paths, which are correct only at
// the site root. A page at /doc/records/ would resolve them against its own
// directory, so the generated copies get absolute paths instead.
const absolutize = (html) => html.replace(/(href|src)="\.\//g, '$1="/');

function head({title, description, url, image = PREVIEW_IMAGE, noindex = false}) {
  const safe = {title: escapeHtml(title), description: escapeHtml(description)};
  return [
    `<title>${safe.title}</title>`,
    `<meta name="description" content="${safe.description}" />`,
    `<link rel="canonical" href="${url}" />`,
    noindex ? '<meta name="robots" content="noindex, nofollow" />' : '<meta name="robots" content="index, follow" />',
    '<meta property="og:type" content="article" />',
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${safe.title}" />`,
    `<meta property="og:description" content="${safe.description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${escapeHtml(PREVIEW_ALT)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${safe.title}" />`,
    `<meta name="twitter:description" content="${safe.description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ].join('\n    ');
}

// Structured data. Tells a crawler what kind of thing the page is and how the
// notes relate, rather than leaving it to infer both from markup.
function jsonLd(objects) {
  // Escaped so a "</script>" inside any string cannot close the tag early.
  const payload = JSON.stringify(objects.length === 1 ? objects[0] : objects).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${payload}</script>`;
}

const publisher = {'@type': 'Organization', name: SITE_NAME, url: `${SITE_ORIGIN}/`};

function articleLd(doc, {title, description, modified}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    url: docUrl(doc.id),
    mainEntityOfPage: docUrl(doc.id),
    dateModified: modified,
    image: PREVIEW_IMAGE,
    isPartOf: {'@type': 'Report', name: 'Sumter County Data Center Community Research Report', url: `${SITE_ORIGIN}/`},
    publisher,
    // A guest note is credited to its writer; the desk remains the publisher.
    author: doc.author ? {'@type': 'Person', name: doc.author} : publisher,
  };
}

function breadcrumbLd(doc) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {'@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE_ORIGIN}/`},
      {'@type': 'ListItem', position: 2, name: doc.title, item: docUrl(doc.id)},
    ],
  };
}

const homeLd = () => [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: 'Sumter County Data Center Research',
    url: `${SITE_ORIGIN}/`,
    description: HOME_DESCRIPTION,
    publisher,
  },
  {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Sumter County Data Center Community Research Report',
    itemListElement: documents.map((doc, index) => ({
      '@type': 'ListItem', position: index + 1, name: doc.title, url: docUrl(doc.id),
    })),
  },
];

// Replaces the shell's own title/description/canonical block with this page's.
function withHead(shell, meta, structuredData = []) {
  const extra = structuredData.length ? `\n    ${jsonLd(structuredData)}` : '';
  return shell
    .replace(/<title>[^<]*<\/title>/, '@@HEAD@@')
    .replace(/\n\s*<meta name="description"[^>]*>/, '')
    .replace(/\n\s*<link rel="canonical"[^>]*>/, '')
    .replace('@@HEAD@@', head(meta) + extra);
}

// What a crawler or a reader without JavaScript is served. Mirrors the
// structure app.js renders so the page reads correctly on its own, and links
// out to the other notes so the crawler can walk the whole report.
// The cover already carries the note's title as the page H1, and the app hides
// the note's own leading "# ..." with CSS. Left in the prerendered markup it is
// a second, visually hidden H1 competing with the first, so drop it here.
const withoutLeadingHeading = (html) => html.replace(/^<h1[^>]*>.*?<\/h1>/, '');

function staticBody(doc, body) {
  const others = documents
    .filter((item) => item.id !== doc.id)
    .map((item) => `<li><a href="${docPath(item.id)}">${escapeHtml(item.title)}</a></li>`)
    .join('');
  return `<article class="paper tone-page-${doc.tone}">
      <header class="paper-cover">
        <div class="folio"><span>${escapeHtml(doc.number)} · ${escapeHtml(doc.short.toUpperCase())}</span><span>${escapeHtml(doc.time)}</span></div>
        <p>SUMTER FIELD DESK</p>
        <h1>${escapeHtml(doc.title)}</h1>
        <p class="cover-question">${escapeHtml(doc.question)}</p>
        ${doc.author ? `<p class="cover-byline">BY ${escapeHtml(doc.author.toUpperCase())}</p>` : ''}
      </header>
      <div class="paper-grid"><div class="markdown">${withoutLeadingHeading(body)}</div></div>
    </article>
    <nav class="prerender-nav"><h2>The rest of the report</h2><ul>${others}</ul></nav>`;
}

async function emit(path, contents) {
  const file = join(out, path);
  await mkdir(dirname(file), {recursive: true});
  await writeFile(file, contents);
  return path;
}

const shell = absolutize(await readFile(join(website, 'index.html'), 'utf8'));
const written = [];

for (const doc of [...documents, ...unlistedDocuments]) {
  const raw = await readFile(join(repo, 'research', doc.file), 'utf8');
  // No brand suffix: a result shows roughly sixty characters, and the site name
  // already travels in og:site_name.
  const title = seoTitle(doc);
  const description = seoDescription(doc, raw);
  const modified = lastModified(`research/${doc.file}`);
  const page = withHead(shell, {
    title,
    description,
    url: docUrl(doc.id),
    noindex: isUnlisted(doc),
  }, isUnlisted(doc) ? [] : [articleLd(doc, {title, description, modified}), breadcrumbLd(doc)]).replace(
    '<div id="app"><noscript>This site requires JavaScript to run the interactive tools.</noscript></div>',
    // The marker tells app.js this route is already on screen, so it renders
    // over the prerendered note instead of blanking it to a loading message.
    `<div id="app" data-prerendered="${doc.id}">${staticBody(doc, markdown(raw))}</div>`,
  );
  written.push(await emit(join('doc', doc.id, 'index.html'), page));
}

// The petition is the one interactive surface built to be found and shared, so
// unlike the signed-in views it is indexable and ships its text in the HTML:
// the scrapers behind Facebook and iMessage never run the app, and a link with
// no visible ask is a link nobody clicks.
const petition = livePetition();
written.push(await emit(join('petition', 'index.html'), withHead(shell, {
  title: `${petition.title} - Americus, Georgia`,
  description: petition.summary,
  url: `${SITE_ORIGIN}/petition/`,
}, [{
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: petition.title,
  description: petition.summary,
  url: `${SITE_ORIGIN}/petition/`,
  isPartOf: {'@type': 'WebSite', name: SITE_NAME, url: `${SITE_ORIGIN}/`},
  publisher,
}]).replace(
  '<div id="app"><noscript>This site requires JavaScript to run the interactive tools.</noscript></div>',
  `<div id="app" data-prerendered="petition"><main class="petition">
      <header class="petition-head">
        <p class="eyebrow"><span></span> ${escapeHtml(petition.eyebrow)}</p>
        <h1>${escapeHtml(petition.title)}</h1>
        <p class="lede">${escapeHtml(petition.ask)}</p>
      </header>
      <aside class="petition-addressed">
        <p class="eyebrow"><span></span> DELIVERED TO</p>
        <ul>${petition.addressedTo.map((recipient) => `<li>${escapeHtml(recipient)}</li>`).join('')}</ul>
        <span class="addressed-note">${escapeHtml(petition.signingNote)}</span>
      </aside>
      <section class="petition-text">
        ${petition.body.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}
        ${petition.revisionNote ? `<p><small>${escapeHtml(petition.revisionNote)} <a href="${docPath('petition')}">See the earlier wording</a></small></p>` : ''}
        <p><a href="${petition.document.href}">${escapeHtml(petition.document.label)}</a></p>
        <p><a href="${docPath('petition')}">How signatures are verified and counted</a></p>
      </section>
    </main></div>`,
)));

// The contact page ships its text in the HTML for the same reason the petition
// does, and for one more: a resident searching for "americus city council
// email" should land on a page that answers it without waiting for a script.
written.push(await emit(join('contact', 'index.html'), withHead(shell, {
  title: `Contact your officials - ${SITE_NAME}`,
  description: 'Sumter County commissioners and Americus mayor and council by name, district, and email, plus how to speak at a meeting and request public records.',
  url: `${SITE_ORIGIN}/contact/`,
}).replace(
  '<div id="app"><noscript>This site requires JavaScript to run the interactive tools.</noscript></div>',
  `<div id="app" data-prerendered="contact"><main class="contact">${contactSections()}</main></div>`,
)));

// Prerendered for the same reason as the contact page, and because the Google
// OAuth consent screen links here: a reviewer's crawler has to find the text
// in the HTML, not behind a script.
written.push(await emit(join('privacy', 'index.html'), withHead(shell, {
  title: `Privacy - ${SITE_NAME}`,
  description: 'What this site collects, who sees it, the services that help run it, and how to have your information corrected or deleted.',
  url: `${SITE_ORIGIN}/privacy/`,
}).replace(
  '<div id="app"><noscript>This site requires JavaScript to run the interactive tools.</noscript></div>',
  `<div id="app" data-prerendered="privacy"><main class="contact privacy">${privacySections()}</main></div>`,
)));

// The page that asks people to come to a meeting or volunteer. Its text is in
// the HTML so a link shared to Facebook previews properly and a search for the
// group's name lands on it. The form needs the app, so the build ships a line
// saying so in its place.
written.push(await emit(join('join', 'index.html'), withHead(shell, {
  title: `Join us - Sumter County Citizens for Transparency`,
  description: 'Come to a meeting of Sumter County Citizens for Transparency, sign up to volunteer, read our minutes, and download our bylaws.',
  url: `${SITE_ORIGIN}/join/`,
}).replace(
  '<div id="app"><noscript>This site requires JavaScript to run the interactive tools.</noscript></div>',
  `<div id="app" data-prerendered="join"><main class="contact join">${joinSections({form: `<p class="contact-blurb">The sign-up form needs JavaScript. You can also email us at the address below.</p>`})}</main></div>`,
)));

// The open-records log loads its entries from the API, so the HTML carries
// only the title and description. Indexable: "Americus open records request"
// should find the page that says whether someone already asked.
written.push(await emit(join('records', 'index.html'), withHead(shell, {
  title: `Open records log - ${SITE_NAME}`,
  description: 'Open records requests Americus and Sumter County residents have filed about the data center, what the agencies sent back, and who to ask before filing the same request again.',
  url: `${SITE_ORIGIN}/records/`,
})));

// Editorials live in the database, not the repo, so the build asks the API for
// the published ones and writes a real page for each: a link shared to
// Facebook previews only if its title and summary are in the HTML. If the API
// cannot be reached the build still succeeds; the list page ships empty and
// the app fills it in, and a piece posted since the last build is served by
// 404.html like a board thread until the next one.
async function publishedEditorials() {
  if (!authConfig.apiBase) return [];
  try {
    const response = await fetch(`${authConfig.apiBase}/api/editorials`, {signal: AbortSignal.timeout(15_000)});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()).editorials.filter((item) => item.status === 'published');
  } catch (error) {
    console.warn(`Editorials not prerendered: ${error.message}`);
    return [];
  }
}
const editorials = await publishedEditorials();
const editorialsUrl = `${SITE_ORIGIN}/editorials/`;
written.push(await emit(join('editorials', 'index.html'), withHead(shell, {
  title: 'Editorials - Sumter County Citizens for Transparency',
  description: 'Letters, op-eds, statements and press releases by members of Sumter County Citizens for Transparency on the proposed Americus data center and local land-use decisions.',
  url: editorialsUrl,
}).replace(
  '<div id="app"><noscript>This site requires JavaScript to run the interactive tools.</noscript></div>',
  `<div id="app" data-prerendered="editorials"><main class="board editorials">${editorialListHtml(editorials)}</main></div>`,
)));
for (const editorial of editorials) {
  const url = `${SITE_ORIGIN}${editorialPath(editorial.slug)}`;
  const description = editorialSummary(editorial, 200);
  written.push(await emit(join('editorials', editorial.slug, 'index.html'), withHead(shell, {
    title: editorial.title,
    description,
    url,
  }, [{
    '@context': 'https://schema.org',
    '@type': 'OpinionNewsArticle',
    headline: editorial.title,
    description,
    url,
    mainEntityOfPage: url,
    datePublished: editorial.publishedOn,
    dateModified: String(editorial.updatedAt || editorial.publishedOn).slice(0, 10),
    image: PREVIEW_IMAGE,
    // The byline names the writer; the desk is the publisher.
    author: {'@type': 'Person', name: editorial.byline.split(',')[0].trim()},
    publisher,
  }]).replace(
    '<div id="app"><noscript>This site requires JavaScript to run the interactive tools.</noscript></div>',
    `<div id="app" data-prerendered="editorial"><main class="board editorials">${editorialArticleHtml(editorial)}</main></div>`,
  )));
}

// Views with no note behind them still need a real URL and a sane title.
for (const [path, title, description] of [
  ['community', 'Community desk', 'Sign in to the Sumter Field Desk community area.'],
  ['map', 'Site map', 'Map of the proposed Sumter County data center site and its surroundings.'],
  ['board', 'Message board', 'Neighbors comparing notes on the proposed Sumter County data center.'],
  ['volunteers', 'Volunteer sign-ups', 'Organizers only.'],
]) {
  written.push(await emit(join(path, 'index.html'), withHead(shell, {
    title: `${title} - ${SITE_NAME}`,
    description,
    url: `${SITE_ORIGIN}/${path}/`,
    noindex: true, // signed-in and interactive surfaces; nothing to index
  })));
}

// The meeting calendar, and one page per meeting. These are indexable on
// purpose: someone searching "Americus city council August 20" should be able
// to land on a page that tells them the sign-up sheet opens at 5:30.
written.push(await emit(join('meetings', 'index.html'), withHead(shell, {
  title: `Public meetings - ${SITE_NAME}`,
  description: 'When and where the Sumter County commission and the Americus city council meet, and how to get on the speakers\' list.',
  url: `${SITE_ORIGIN}/meetings/`,
})));

for (const meeting of MEETINGS) {
  written.push(await emit(join('meetings', meeting.id, 'index.html'), withHead(shell, {
    title: meetingSeoTitle(meeting),
    description: meetingDescription(meeting),
    url: `${SITE_ORIGIN}${meetingPath(meeting.id)}`,
  })));
}

// The decks presented at the September 8 meeting, each its own indexable page.
// Worth a URL of their own: the searches these answer, "Terracon Swett Avenue
// REC", "Muckalee crayfish", land on a slide, not on a meeting.
const decks = [
  {deck: DOGMA_DECK, file: 'deck-2026-09-08.js',
    description: `${DOGMA_DECK.subtitle}. ${DOGMA_DECK.speaker}'s ${DOGMA_DECK.slides.length} slides from the September 8, 2026 community meeting in Americus, with the text of every slide and the three clips that a PDF cannot play.`},
  {deck: CRAYFISH_DECK, file: 'deck-2026-09-08-muckalee-crayfish.js', description: CRAYFISH_DECK.seoDescription},
].map((entry) => ({...entry, path: `${meetingPath(entry.deck.meeting)}slides/${entry.deck.slug ? `${entry.deck.slug}/` : ''}`}));
for (const {deck, description, path} of decks) {
  written.push(await emit(join(path.slice(1), 'index.html'), withHead(shell, {
    title: `${deck.title} - slides from the ${longDate(deck.date)}, ${deck.date.slice(0, 4)} meeting - ${SITE_NAME}`,
    description,
    url: `${SITE_ORIGIN}${path}`,
  })));
}

// Home page: the shell itself, with the canonical tag the others carry.
written.push(await emit('index.html', withHead(shell, {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  url: `${SITE_ORIGIN}/`,
}, homeLd())));

// GitHub Pages has no rewrite rules, so an unknown path, including a board
// thread, which is generated per post and cannot be prerendered, is served
// 404.html. Handing it the shell lets the router resolve the path client-side.
written.push(await emit('404.html', withHead(shell, {
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  url: `${SITE_ORIGIN}/`,
  noindex: true,
})));

const newest = (dates) => dates.slice().sort().pop();
const noteDates = documents.map((doc) => lastModified(`research/${doc.file}`));
const urls = [
  {loc: `${SITE_ORIGIN}/`, lastmod: newest(noteDates)},
  {loc: `${SITE_ORIGIN}/petition/`, lastmod: lastModified('website/client/petition.js')},
  {loc: `${SITE_ORIGIN}/contact/`, lastmod: lastModified('website/client/contacts.js')},
  {loc: `${SITE_ORIGIN}/privacy/`, lastmod: lastModified('website/client/privacy.js')},
  {loc: `${SITE_ORIGIN}/records/`, lastmod: lastModified('website/client/records.js')},
  {loc: `${SITE_ORIGIN}/join/`, lastmod: lastModified('website/client/org.js')},
  {loc: editorialsUrl, lastmod: editorials.map((item) => item.publishedOn).sort().pop() || lastModified('website/client/editorials.js')},
  ...editorials.map((item) => ({
    loc: `${SITE_ORIGIN}${editorialPath(item.slug)}`,
    lastmod: String(item.updatedAt || item.publishedOn).slice(0, 10),
  })),
  // Dated from the data file, not from meetings.js: the calendar's content
  // changes when a meeting is added, and after the data moved out, changes to
  // meetings.js are formatting and date maths that leave every listing saying
  // exactly what it said before.
  {loc: `${SITE_ORIGIN}/meetings/`, lastmod: lastModified('website/client/meetings-data.js')},
  ...MEETINGS.map((meeting) => ({
    loc: `${SITE_ORIGIN}${meetingPath(meeting.id)}`,
    lastmod: lastModified('website/client/meetings-data.js'),
  })),
  ...decks.map(({path, file}) => ({loc: `${SITE_ORIGIN}${path}`, lastmod: lastModified(`website/client/${file}`)})),
  ...documents.map((doc, index) => ({loc: docUrl(doc.id), lastmod: noteDates[index]})),
];
written.push(await emit('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(({loc, lastmod}) => `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}
</urlset>
`));

// /research/ holds the markdown each note is rendered from. Those files are
// served, so without this every note has a second crawlable copy competing
// with the page built from it. Blocking them here does not affect the app,
// which fetches them at runtime, robots.txt governs crawlers, not fetch.
//
// Unlisted notes are kept out of this file on purpose. robots.txt is public, so
// a Disallow line would publish the very URL it is meant to keep quiet, and it
// would stop crawlers from fetching the page and reading its noindex tag, which
// is what actually keeps it out of the index.
written.push(await emit('robots.txt', `User-agent: *
Allow: /
Disallow: /community/
Disallow: /board/
Disallow: /volunteers/
Disallow: /research/

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`));

console.log(`Prerendered ${written.length} files into ${out}`);
for (const path of written) console.log(`  ${path}`);
