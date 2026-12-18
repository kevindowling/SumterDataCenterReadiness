import {apiFetch, apiOrigin, initAuth, isConfigured, login, logout} from './auth.js';
import {initInstallPrompt} from './install.js';
import {
  HOME_TITLE, allDocuments, docPath, documents, escapeHtml, findDocument, inline, isUnlisted,
  markdown, seoTitle, unlistedDocuments,
} from './content.js';
import {LIMITS, livePetition} from './petition.js';
import {contactSections, organizers} from './contacts.js';
import {
  ACCEPT, AGENCIES, LIMITS as RECORD_LIMITS, MAX_FILE_BYTES, STATUSES, UPLOADABLE, createSniffer, kindOf,
  todayInAmericus,
} from './records.js';
import {privacySections} from './privacy.js';
import {joinSections} from './org.js';
import {INTERESTS, LIMITS as VOLUNTEER_LIMITS} from './volunteer.js';
import {
  KINDS, LIMITS as EDITORIAL_LIMITS, editorialArticleHtml, editorialListHtml, editorialPath, todayInAmericus as editorialToday,
} from './editorials.js';
import {
  BODIES, COMMENT, CONFIRMED_ON, STALE_AFTER, americusToday, byMonth, calendarIsStale, clockTime,
  dayOfMonth, endStamp, findMeeting, longDate, meetingLabel, meetingPath, meetingSeoTitle,
  meetingWhen, monthLabel, nextSpeakable, pastMeetings, recapMeetings, startStamp,
  upcomingMeetings, videoHost, weekday,
} from './meetings.js';
import {DECK as DOGMA_DECK} from './deck-2026-09-08.js';
import {DECK as CRAYFISH_DECK} from './deck-2026-09-08-muckalee-crayfish.js';
import {authConfig} from './auth-config.js';


const app = document.querySelector('#app');
const cache = new Map();
let route = {view: 'home'};
let searchOpen = false;
let user = null;
let stance;              // undefined = not yet fetched, null = unanswered, string = answered
let surveyOpen = false;
let surveyState = 'ask'; // ask | saving | thanks | error

// Login survey: which group the resident falls into. Keys match the server
// and the stance_responses check constraint.
const stanceOptions = [
  {key: 'learning', title: 'Still learning', text: "I don't know much about data centers yet."},
  {key: 'opposed', title: 'Opposed', text: "I'm against building data centers in our community."},
  {key: 'cautious', title: 'Open, with guardrails', text: 'Not against a data center, but the process needs to be careful and transparent.'},
  {key: 'expedite', title: 'Frustrated by delays', text: 'Approvals like this take far too long today.'},
];

async function loadDocument(doc) {
  if (!cache.has(doc.id)) {
    // Absolute: a note served from /doc/records/ must not resolve this
    // against its own directory.
    const response = await fetch(`/research/${doc.file}`);
    if (!response.ok) throw new Error(`Unable to load ${doc.file}`);
    cache.set(doc.id, await response.text());
  }
  return cache.get(doc.id);
}

// Every view has a real path, so each note is its own indexable URL with its
// own title, description, and link preview. The build prerenders one HTML file
// per path; this router takes over once the module loads.
function pathFor(next) {
  return next.view === 'doc' ? docPath(next.id)
    : next.view === 'community' ? '/community/'
    : next.view === 'map' ? '/map/'
    : next.view === 'petition' ? '/petition/'
    : next.view === 'contact' ? '/contact/'
    : next.view === 'privacy' ? '/privacy/'
    : next.view === 'records' ? '/records/'
    : next.view === 'join' ? '/join/'
    : next.view === 'volunteers' ? '/volunteers/'
    : next.view === 'editorials' ? '/editorials/'
    : next.view === 'editorial' ? editorialPath(next.slug)
    : next.view === 'meetings' ? '/meetings/'
    : next.view === 'meeting' ? meetingPath(next.id)
    : next.view === 'slides' ? deckPath(findDeck(next.id, next.deck))
    : next.view === 'board' ? (next.threadId ? `/board/${next.threadId}/` : '/board/')
    : '/';
}

function setRoute(next) {
  route = next;
  const path = pathFor(next);
  if (location.pathname !== path) history.pushState(null, '', path);
  render();
}

function routeFromPath(pathname) {
  const doc = pathname.match(/^\/doc\/([a-z0-9-]+)\/?$/);
  const thread = pathname.match(/^\/board\/(\d+)\/?$/);
  const meeting = pathname.match(/^\/meetings\/([a-z0-9-]+)\/?$/);
  const editorial = pathname.match(/^\/editorials\/([a-z][a-z0-9-]*)\/?$/);
  // A deck hangs off the meeting it was presented at, so its URL does too.
  // A second deck from the same night adds its slug after /slides/. An address
  // with no deck behind it falls back to that meeting's page rather than
  // 404ing on a plausible-looking URL.
  const slides = pathname.match(/^\/meetings\/([a-z0-9-]+)\/slides(?:\/([a-z0-9-]+))?\/?$/);
  return /^\/community\/?$/.test(pathname) ? {view: 'community'}
    : /^\/map\/?$/.test(pathname) ? {view: 'map'}
    : /^\/petition\/?$/.test(pathname) ? {view: 'petition'}
    : /^\/contact\/?$/.test(pathname) ? {view: 'contact'}
    : /^\/privacy\/?$/.test(pathname) ? {view: 'privacy'}
    : /^\/records\/?$/.test(pathname) ? {view: 'records'}
    : /^\/join\/?$/.test(pathname) ? {view: 'join'}
    : /^\/volunteers\/?$/.test(pathname) ? {view: 'volunteers'}
    : /^\/editorials\/?$/.test(pathname) ? {view: 'editorials'}
    : editorial ? {view: 'editorial', slug: editorial[1]}
    : /^\/meetings\/?$/.test(pathname) ? {view: 'meetings'}
    // An unknown id falls back to the calendar rather than the home page: a
    // stale link to a meeting is best answered with the list of real ones.
    : slides ? (findDeck(slides[1], slides[2]) ? {view: 'slides', id: slides[1], deck: slides[2]}
      : findMeeting(slides[1]) ? {view: 'meeting', id: slides[1]} : {view: 'meetings'})
    : meeting ? (findMeeting(meeting[1]) ? {view: 'meeting', id: meeting[1]} : {view: 'meetings'})
    : thread ? {view: 'board', threadId: thread[1]}
    : /^\/board\/?$/.test(pathname) ? {view: 'board'}
    : doc ? {view: 'doc', id: doc[1]} : {view: 'home'};
}

// Links shared before the move to real paths still arrive as "#/doc/records".
// Rewrite them in place so an old Facebook post or text message keeps working
// and the reader never sees the legacy form in the address bar.
function migrateLegacyHash() {
  const hash = location.hash;
  if (!hash.startsWith('#/')) return false;
  const doc = hash.match(/^#\/doc\/([a-z0-9-]+)/);
  const thread = hash.match(/^#\/board\/(\d+)/);
  const path = doc ? docPath(doc[1])
    : hash.startsWith('#/community') ? '/community/'
    : hash.startsWith('#/map') ? '/map/'
    : hash.startsWith('#/petition') ? '/petition/'
    : hash.startsWith('#/contact') ? '/contact/'
    : thread ? `/board/${thread[1]}/`
    : hash.startsWith('#/board') ? '/board/'
    : '/';
  history.replaceState(null, '', path);
  return true;
}

function readRoute() {
  migrateLegacyHash();
  route = routeFromPath(location.pathname);
  render();
}

// In-app anchors (the ones markdown links produce) must route rather than
// reload. Everything else, external links, new-tab clicks, downloads, is
// left to the browser.
function interceptLinks() {
  addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest?.('a[href]');
    if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin) return;
    const next = routeFromPath(url.pathname);
    if (next.view === 'home' && url.pathname !== '/') return; // a real file, e.g. /research/*.md
    event.preventDefault();
    setRoute(next);
    if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView({behavior: 'smooth', block: 'start'});
  });
}

const topbar = () => `
  <header class="topbar">
    <button class="brand" data-home aria-label="Return to research desk">
      <img class="brand-seal" src="/assets/icons/seal.svg" width="38" height="38" alt="Sumter County Citizens for Transparency" /><span><b>SUMTER CITIZENS FOR TRANSPARENCY</b><small>COMMUNITY RESEARCH DESK</small></span>
    </button>
    <div class="top-actions">
      <span class="edition">SUMTER COUNTY COMMUNITY RESEARCH</span>
      <button class="search-button" data-search><kbd>/</kbd> Search</button>
      <button class="source-link" data-join>Join us ↗</button>
      <button class="source-link" data-petition>Sign the petition ↗</button>
      <button class="source-link" data-doc="start">Research notes ↗</button>
      <button class="source-link" data-editorials>Editorials ↗</button>
      <button class="source-link" data-meetings>Calendar ↗</button>
      <button class="source-link" data-contact>Contact officials ↗</button>
      ${accountControls()}
    </div>
  </header>`;

const accountControls = () => {
  if (!isConfigured()) return '';
  return user
    ? `<button class="source-link" data-board>Message board ↗</button><button class="account-name" data-community title="${escapeHtml(user.email || '')}">${escapeHtml(user.name || user.email || 'Account')}</button><button class="source-link" data-logout>Sign out</button>`
    : `<button class="source-link" data-login>Sign in</button>`;
};

function fieldMap() {
  return `<div class="field-map" aria-label="Map of knowns, unknowns, and scenarios">
    <div class="map-grid"></div><div class="map-road road-one"></div><div class="map-road road-two"></div>
    <div class="tract"><span>PROPOSED TRACT</span><b>*PUBLIC APPLICATION NOT LOCATED</b></div>
    <div class="map-pin pin-water"><i>W</i><span>GROUNDWATER</span></div>
    <div class="map-pin pin-grid"><i>G</i><span>GRID LOAD</span></div>
    <div class="map-pin pin-homes"><i>H</i><span>RECEIVERS</span></div>
    <div class="contours">${[1,2,3,4].map((n) => `<i class="c${n}"></i>`).join('')}</div>
    <div class="map-key"><b>FIELD MAP / NOT TO SCALE</b><span>Unknown equipment determines the impact.</span></div>
  </div>`;
}

// A minimal RFC 5545 file, built in the browser so the meeting can be saved to
// a phone calendar without any server round-trip.
function calendarFile(meeting) {
  const fold = (line) => line.replace(/\r?\n/g, '\\n');
  // A reminder that fires an hour before a meeting is only useful if it says
  // what to do with the hour. For a meeting with a sign-up sheet, that is the
  // sheet.
  const note = meeting.speak === 'published'
    ? `${meeting.name}\n\n${COMMENT.published.signup} ${COMMENT.published.how}`
    : meeting.summary ? `${meeting.summary}\n\nHosted by ${meeting.name}.`
    : `${meeting.name} - ${meeting.kind.toLowerCase()}.`;
  const body = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sumter Field Desk//EN', 'BEGIN:VEVENT',
    `UID:${meeting.id}@sumter-field-desk`,
    `DTSTART:${startStamp(meeting)}`, `DTEND:${endStamp(meeting)}`,
    `SUMMARY:${fold(meetingLabel(meeting))}`,
    `LOCATION:${fold(`${meeting.venue}, ${meeting.address}`)}`,
    `DESCRIPTION:${fold(note)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`;
}

function eventBanner() {
  // The organisers' own events lead the home page; the official calendar is a
  // list, not a hero, nobody needs a full-bleed banner for a work session.
  const [event] = upcomingMeetings().filter((meeting) => meeting.body === 'citizens');
  if (!event) return '';
  return `<section class="event-banner" aria-label="Upcoming public meeting">
    <div class="event-copy">
      <p class="eyebrow"><span></span> ${event.kind}</p>
      <h2>${escapeHtml(event.title)}</h2>
      <p class="event-summary">${escapeHtml(event.summary)}</p>
      <p class="event-topics-label">WHAT THEY'LL TALK ABOUT</p>
      <ul class="event-topics">${event.topics.map((topic) => `<li>${escapeHtml(topic)}</li>`).join('')}</ul>
      ${event.program ? `<p class="event-topics-label">WHO IS SPEAKING</p>
      <dl class="event-program">${event.program.map((slot) => `<dt>${escapeHtml(slot.name)}</dt><dd>${escapeHtml(slot.role)}</dd>`).join('')}</dl>` : ''}
      ${event.signups ? `<p class="event-signups">${escapeHtml(event.signups)}</p>` : ''}
    </div>
    <div class="event-card">
      ${event.flyer ? `<a class="event-flyer" href="${event.flyer.src}" target="_blank" rel="noreferrer">
        <img src="${event.flyer.src}" alt="${escapeHtml(event.flyer.alt)}" width="1080" height="1350" loading="lazy" />
        <span>Open the flyer to print or share ↗</span>
      </a>` : ''}
      <div class="event-field"><small>DATE &amp; TIME</small><b>${escapeHtml(meetingWhen(event))}</b></div>
      <div class="event-field"><small>LOCATION</small><b>${escapeHtml(event.venue)}</b><span>${escapeHtml(event.address)}</span></div>
      <div class="event-field"><small>HOSTED BY</small><b>${escapeHtml(event.name)}</b></div>
      <a class="event-calendar" href="${calendarFile(event)}" download="${event.id}.ics">Add to calendar ↓</a>
    </div>
  </section>`;
}

// Flipped by the reader clicking play, never on load. Kept at module scope so
// a re-render (sign-in, survey close) does not tear the player back down.
let videoPlaying = false;

function recapBanner() {
  const [event] = recapMeetings();
  if (!event) return '';
  // Three blocks, not two, so the grid can put the player directly under the
  // headline when the columns collapse. Stacked the other way the reader meets
  // the speaker list and a slide download before the thing they came to watch.
  return `<section class="recap-banner" aria-label="Recording of the ${escapeHtml(meetingWhen(event))} meeting">
    <div class="event-copy recap-head">
      <p class="eyebrow"><span></span> WATCH THE MEETING</p>
      <h2>${escapeHtml(event.title)}</h2>
      <p class="event-summary">The full, unedited meeting recorded ${escapeHtml(meetingWhen(event))} at the ${escapeHtml(event.venue)}.</p>
    </div>
    <div class="recap-detail">
      ${event.program ? `<p class="event-topics-label">WHO SPOKE</p>
      <dl class="event-program">${event.program.map((slot) => `<dt>${escapeHtml(slot.name)}</dt><dd>${escapeHtml(slot.role)}</dd>`).join('')}</dl>` : ''}
      ${deckLinks(event.recap)}
    </div>
    <div class="recap-media">
      ${videoWell(event)}
    </div>
  </section>`;
}

// --- The public meeting calendar -------------------------------------------

// Shared by the home banner and the meeting page, so the click-to-load bargain
// is made in exactly one place.
function videoWell(meeting) {
  const {video} = meeting.recap;
  const host = videoHost(video);
  // Nothing is fetched from the host until the reader asks for it. The poster
  // is the site's own card rather than a thumbnail pulled from YouTube or
  // Facebook, so a page makes no third-party request for a recording most
  // visitors will not play: the same bargain the vendored Leaflet copy makes
  // for the map. Which is also why the button names the host it will call.
  const player = videoPlaying
    ? `<iframe class="recap-frame" src="${escapeHtml(host.embed(video))}"
        title="${escapeHtml(meetingLabel(meeting))}, full meeting recording"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`
    : `<button class="recap-play" data-play>
        <span class="recap-play-glyph" aria-hidden="true">▶</span>
        <span class="recap-play-label">Watch the meeting</span>
        <span class="recap-play-meta">${escapeHtml(video.length)} · loads from ${escapeHtml(host.name)}</span>
      </button>`;
  // Both meetings were recorded on a phone, so the well is portrait: a 16:9
  // embed would sit the video in a wall of black, speakers a thumbnail wide.
  return `<div class="recap-well${host.fixed ? ' recap-well-fixed' : ''}">${player}</div>
    <a class="recap-watch" href="${escapeHtml(host.watch(video))}" target="_blank" rel="noreferrer">Open on ${escapeHtml(host.name)} ↗</a>`;
}

// What was said, for the reader who will not watch 74 minutes of video. It
// sits under the player rather than replacing it: the recording is the record,
// and the note above the summary says so before anyone quotes this page.
function recapNotes(notes) {
  if (!notes) return '';
  return `<div class="recap-notes">
    <h3>What was said</h3>
    <p class="recap-notes-source">${escapeHtml(notes.source)}</p>
    ${notes.parts.map((part) => `<article class="recap-note">
      <h4>${escapeHtml(part.who)}<small>${escapeHtml(part.role)}</small></h4>
      <p>${escapeHtml(part.said)}</p>
      ${part.link ? `<p class="recap-note-source"><a href="${escapeHtml(part.link.href)}" target="_blank" rel="noreferrer">${escapeHtml(part.link.label)} ↗</a></p>` : ''}
    </article>`).join('')}
  </div>`;
}

// A deck is either a PDF to download or, since September, a page on this site.
// The arrow says which: a download gets the same downward arrow every file on
// the desk gets, a page gets the one every internal link gets, and a page is
// not opened in a new tab.
const deckLink = (deck) => `<a class="recap-deck" href="${deck.href}"${deck.page ? '' : ' target="_blank" rel="noreferrer"'}>
  <small>SLIDES FROM THE MEETING</small>
  <b>${escapeHtml(deck.title)}</b>
  <span>${escapeHtml(deck.speaker)} · ${escapeHtml(deck.meta)} ${deck.page ? '→' : '↓'}</span>
</a>`;

// A meeting's main deck, then any others presented the same night.
const deckLinks = ({deck, moreDecks = []}) => [deck, ...moreDecks].filter(Boolean).map(deckLink).join('');

// --- The slide decks -------------------------------------------------------

const DECKS = [DOGMA_DECK, CRAYFISH_DECK];
const findDeck = (meeting, slug) => DECKS.find((deck) => deck.meeting === meeting && deck.slug === slug);
const deckPath = (deck) => `${meetingPath(deck.meeting)}slides/${deck.slug ? `${deck.slug}/` : ''}`;

// A deck as a page, up to seventy slides of it. Every image is lazy and carries its own dimensions
// so the column does not jump as they arrive, and the clips are preload="none"
// with a poster: fourteen megabytes of video must not be fetched by anyone who
// only came to read the wetlands slides.
//
// The words sit beside the picture rather than inside it. That is the whole
// point of the page: they are searchable, selectable, translatable, and a
// screen reader can read them, none of which is true of the PDF.
function deckSlide(DECK, slide, index) {
  const number = index + 1;
  const file = `${DECK.assets}slide-${String(number).padStart(2, '0')}.jpg`;
  const clip = slide.clip;
  return `<li class="deck-slide" id="slide-${number}">
    <p class="deck-number"><a href="#slide-${number}">${String(number).padStart(2, '0')}</a></p>
    <figure class="deck-figure">
      <a href="${file}" target="_blank" rel="noreferrer">
        <img src="${file}" alt="${escapeHtml(slide.alt)}" width="1600" height="900" loading="lazy" decoding="async" />
      </a>
    </figure>
    ${slide.lines.length ? `<div class="deck-text">
      ${slide.lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}
      ${slide.transcribed ? `<p class="deck-transcribed">${escapeHtml(slide.transcribed === true ? 'The text on this slide was originally a pasted image, typed out here so it can be searched and read by screen readers.' : slide.transcribed)}</p>` : ''}
    </div>` : ''}
    ${clip ? `<figure class="deck-clip">
      <video controls preload="none" playsinline width="720" height="1280"
             poster="${DECK.assets}${clip.file}-poster.jpg">
        <source src="${DECK.assets}${clip.file}.mp4" type="video/mp4" />
      </video>
      <figcaption><b>Clip on this slide · ${escapeHtml(clip.length)}</b>${escapeHtml(clip.caption)}</figcaption>
    </figure>` : ''}
  </li>`;
}

const deckSeoTitle = (DECK) =>
  `${DECK.title} - slides from the ${longDate(DECK.date)}, ${DECK.date.slice(0, 4)} meeting - Sumter Field Desk`;

function slidesPage(DECK) {
  const meeting = findMeeting(DECK.meeting);
  const clips = DECK.slides.filter((slide) => slide.clip).length;
  return `${topbar()}<main class="deck">
    <a class="meeting-back" href="${meetingPath(DECK.meeting)}">← Back to the meeting</a>
    <header class="deck-head">
      <p class="eyebrow"><span></span> SLIDES FROM THE MEETING</p>
      <h1>${escapeHtml(DECK.title)}</h1>
      <p class="lede">${escapeHtml(DECK.subtitle)}</p>
      <p class="deck-by">${escapeHtml(DECK.speaker)} · ${escapeHtml(longDate(DECK.date))} · <a href="${meetingPath(DECK.meeting)}">${escapeHtml(meetingLabel(meeting))}</a></p>
      <a class="deck-pdf" href="${DECK.pdf.href}" target="_blank" rel="noreferrer">
        <small>THE WHOLE DECK AS ONE FILE</small>
        <b>Download the slides ↓</b>
        <span>${escapeHtml(DECK.pdf.meta)}.${clips ? ` The ${clips} clips do not play in a PDF; they are on this page.` : ''}</span>
      </a>
      <p class="deck-note">Shown as presented by the speaker. We have not independently verified the claims or numbers on these slides. ${escapeHtml(DECK.source)}</p>
    </header>
    <ol class="deck-slides">${DECK.slides.map((slide, index) => deckSlide(DECK, slide, index)).join('')}</ol>
    <p class="deck-foot"><a href="${meetingPath(DECK.meeting)}">Back to the ${escapeHtml(longDate(DECK.date))} meeting, and the recording →</a></p>
  </main>`;
}

// One line on the home page for the next meeting a resident may actually
// address. Knowing a meeting exists is worth nothing three hours after the
// sign-up sheet closed, so the sheet is what this band leads with.
function speakBand() {
  const meeting = nextSpeakable();
  if (!meeting) return '';
  return `<section class="speak-band">
    <div class="speak-copy">
      <p class="eyebrow"><span></span> NEXT CHANCE TO SPEAK</p>
      <b>${escapeHtml(meetingWhen(meeting))}</b>
      <span>${escapeHtml(meeting.name)} · ${escapeHtml(meeting.venue)}</span>
      <p>${escapeHtml(COMMENT.published.limit)} ${escapeHtml(COMMENT.published.signup)}</p>
    </div>
    <div class="speak-actions">
      <a class="speak-go" href="${meetingPath(meeting.id)}">How to sign up →</a>
      <a class="speak-all" href="/meetings/">All public meetings ↗</a>
    </div>
  </section>`;
}

const speakTag = (meeting) => meeting.speak === 'published'
  ? '<i class="tag tag-speak">YOU CAN SPEAK</i>'
  : meeting.speak === 'open' ? '<i class="tag tag-open">EVERYONE WELCOME</i>' : '';

function meetingRow(meeting, today) {
  const past = meeting.date < today;
  return `<a class="meeting-row${past ? ' is-past' : ''}" href="${meetingPath(meeting.id)}">
    <span class="meeting-day"><b>${dayOfMonth(meeting.date)}</b><small>${weekday(meeting.date).slice(0, 3).toUpperCase()}</small></span>
    <span class="meeting-what">
      <b>${escapeHtml(meetingLabel(meeting))}</b>
      <span>${escapeHtml(clockTime(meeting.time))} · ${escapeHtml(meeting.venue)}</span>
    </span>
    <span class="meeting-tags">
      ${meeting.recap ? '<i class="tag tag-watch">WATCH</i>' : ''}
      ${past ? '' : speakTag(meeting)}
    </span>
  </a>`;
}

const meetingMonths = (list, today) => byMonth(list).map(([key, group]) => `
  <div class="meeting-month">
    <h3>${escapeHtml(monthLabel(key))}</h3>
    ${group.map((meeting) => meetingRow(meeting, today)).join('')}
  </div>`).join('');

function meetingsPage() {
  document.title = `Public meetings - ${HOME_TITLE}`;
  const today = americusToday();
  const upcoming = upcomingMeetings(today);
  const past = pastMeetings(today);
  return `${topbar()}<main class="meetings">
    <section class="meetings-head">
      <p class="eyebrow"><span></span> PUBLIC MEETINGS</p>
      <h1>Upcoming city and county meetings</h1>
      <p class="lede">The county commission and city council meet each month. Check dates, locations, and speaker sign-up rules below. At city council meetings, the speaker sign-up sheet opens 30 minutes before the meeting and closes when it starts.</p>
      <p class="meetings-provenance">Dates were copied from each board's posted calendar and last checked ${escapeHtml(longDate(CONFIRMED_ON))}, ${CONFIRMED_ON.slice(0, 4)}. Because agendas come out closer to each meeting, double-check before heading over.</p>
      <p class="meetings-note">The <strong>${escapeHtml(BODIES.pda.name)}</strong>, which signed the development agreement and deeded the land, posted its 2026 schedule for the second Monday of each month at 4:00 p.m. at 409 Elm Avenue. The <a href="${BODIES.authority.calendar}" target="_blank" rel="noreferrer">Development Authority</a> posts dates individually, sometimes only a few days ahead, so an empty calendar here just means no date was posted when we last checked.</p>
      ${calendarIsStale(today) ? `<p class="meetings-stale">This calendar has not been refreshed since ${escapeHtml(monthLabel(STALE_AFTER.slice(0, 7)))}. Check the <a href="${BODIES.commission.calendar}" target="_blank" rel="noreferrer">county calendar</a> and the <a href="${BODIES.council.calendar}" target="_blank" rel="noreferrer">city agenda portal</a> directly.</p>` : ''}
    </section>
    <section class="meetings-list">
      <h2>Coming up</h2>
      ${upcoming.length
        ? meetingMonths(upcoming, today)
        : `<p class="meetings-empty">No meetings are listed ahead. Check the <a href="${BODIES.commission.calendar}" target="_blank" rel="noreferrer">county calendar</a> and the <a href="${BODIES.council.calendar}" target="_blank" rel="noreferrer">city agenda portal</a>.</p>`}
    </section>
    ${past.length ? `<section class="meetings-list meetings-past">
      <h2>Already happened</h2>
      ${meetingMonths(past, today)}
    </section>` : ''}
  </main>${searchPanel()}`;
}

function speakBlock(meeting) {
  if (meeting.speak === 'published') {
    const rules = COMMENT.published;
    return `<section class="speak-rules">
      <p class="eyebrow"><span></span> ${escapeHtml(rules.label)}</p>
      <dl>
        <dt>How many</dt><dd>${escapeHtml(rules.limit)}</dd>
        <dt>Signing up</dt><dd>${escapeHtml(rules.signup)} ${escapeHtml(rules.how)}</dd>
      </dl>
      <p class="speak-caution">${escapeHtml(rules.caution)}</p>
    </section>`;
  }
  if (meeting.speak === 'open') return '';
  // Not a gap in the page, a finding. The room is open either way, and the
  // phone number to settle the rest of the question is the useful part.
  return `<section class="speak-rules speak-unknown">
    <p class="eyebrow"><span></span> ${escapeHtml(COMMENT.unknown.label)}</p>
    <p>${escapeHtml(COMMENT.unknown.body)}</p>
    <p class="speak-caution">Ask ${escapeHtml(meeting.name)} at ${escapeHtml(meeting.phone)} before you plan to speak.</p>
  </section>`;
}

function meetingPage(id) {
  const meeting = findMeeting(id);
  if (!meeting) return meetingsPage();
  document.title = `${meetingLabel(meeting)} - ${meetingWhen(meeting)}`;
  const today = americusToday();
  const past = meeting.date < today;
  return `${topbar()}<main class="meeting">
    <a class="meeting-back" href="/meetings/">← All public meetings</a>
    <section class="meeting-head">
      <p class="eyebrow"><span></span> ${escapeHtml(past ? 'PAST MEETING' : meeting.name)}</p>
      <h1>${escapeHtml(meetingLabel(meeting))}</h1>
      ${meeting.summary ? `<p class="lede">${escapeHtml(meeting.summary)}</p>` : ''}
    </section>
    <section class="meeting-facts">
      <div class="event-field"><small>DATE &amp; TIME</small><b>${escapeHtml(meetingWhen(meeting))}</b></div>
      <div class="event-field"><small>LOCATION</small><b>${escapeHtml(meeting.venue)}</b><span>${escapeHtml(meeting.address)}</span></div>
      ${meeting.remote ? `<div class="event-field"><small>ATTENDING REMOTELY</small><span>${escapeHtml(meeting.remote)}</span></div>` : ''}
      ${past ? '' : `<a class="event-calendar" href="${calendarFile(meeting)}" download="${meeting.id}.ics">Add to calendar ↓</a>`}
    </section>
    ${past ? '' : speakBlock(meeting)}
    ${meeting.topics ? `<section class="meeting-topics">
      <p class="event-topics-label">WHAT ${past ? 'THEY TALKED' : "THEY'LL TALK"} ABOUT</p>
      <ul class="event-topics">${meeting.topics.map((topic) => `<li>${escapeHtml(topic)}</li>`).join('')}</ul>
    </section>` : ''}
    ${meeting.program ? `<section class="meeting-topics">
      <p class="event-topics-label">WHO ${past ? 'SPOKE' : 'IS SPEAKING'}</p>
      <dl class="event-program">${meeting.program.map((slot) => `<dt>${escapeHtml(slot.name)}</dt><dd>${escapeHtml(slot.role)}</dd>`).join('')}</dl>
    </section>` : ''}
    ${meeting.recap ? `<section class="meeting-recap">
      <h2>Watch the meeting</h2>
      <div class="meeting-recap-grid">
        <div class="recap-media">${videoWell(meeting)}</div>
        <div>${deckLinks(meeting.recap)}</div>
      </div>
      ${recapNotes(meeting.recap.notes)}
    </section>` : ''}
    <section class="meeting-source">
      <p class="event-topics-label">WHERE THIS DATE COMES FROM</p>
      <p>${meeting.sourceNote
        ? escapeHtml(meeting.sourceNote)
        : meeting.status === 'confirmed'
          ? `Copied from ${escapeHtml(meeting.name)}'s posted calendar on ${escapeHtml(longDate(CONFIRMED_ON))}, ${CONFIRMED_ON.slice(0, 4)}.`
          : 'This date has not been confirmed against an official posted calendar.'}</p>
      <p class="meeting-source-links">
        ${meeting.source ? `<a href="${meeting.source}" target="_blank" rel="noreferrer">The posted calendar ↗</a>` : ''}
        ${meeting.agendas ? `<a href="${meeting.agendas}" target="_blank" rel="noreferrer">Agendas and minutes ↗</a>` : ''}
      </p>
      ${meeting.rhythm ? `<p class="meeting-rhythm">${escapeHtml(meeting.rhythm)}</p>` : ''}
    </section>
  </main>${searchPanel()}`;
}

function home() {
  document.title = 'Sumter Field Desk - Data Center Research';
  // The map leads: it is the one thing that answers "where is this and does it
  // reach me?" before a visitor has read a word.
  return `${topbar()}<main class="home">
    <section class="map-page landing-map">${mapSection()}
      <div class="env-banners">
        <a class="env-banner" href="/research/terracon-phase-i-environmental-site-assessment-2022-06-30.pdf" target="_blank" rel="noreferrer">
          <div class="env-banner-eyebrow"><i></i> PRIMARY SOURCE · 424 PAGES</div>
          <div class="env-banner-title">Environmental Survey <em>↓</em></div>
          <p class="env-banner-sub">The full inspection of the tract, June 2022 - they discovered the site was once a dumping ground.</p>
        </a>
        <a class="env-banner" href="/research/county-draft-data-center-ordinance-2026-12-07.pdf" target="_blank" rel="noreferrer">
          <div class="env-banner-eyebrow"><i></i> DRAFT, NOT ADOPTED · 16 PAGES</div>
          <div class="env-banner-title">County Draft Ordinance <em>↓</em></div>
          <p class="env-banner-sub">Dated December 7, for unincorporated Sumter County. On December 15, commissioners voted to keep reviewing it before sending it to zoning.</p>
        </a>
        <a class="env-banner" href="/research/ordinance-zoning-data-center-district-signed-2026-10-24.pdf" target="_blank" rel="noreferrer">
          <div class="env-banner-eyebrow"><i></i> SIGNED OCTOBER 24 · 7 PAGES</div>
          <div class="env-banner-title">City Zoning Ordinance <em>↓</em></div>
          <p class="env-banner-sub">The adopted D-C Data Center District: 55 dB at the property line, 250-foot buffers (500 feet beside homes and farms), and demolition within a year of shutdown.</p>
        </a>
        <a class="env-banner" href="/research/ordinance-chapter-14-data-centers-signed-2026-10-22.pdf" target="_blank" rel="noreferrer">
          <div class="env-banner-eyebrow"><i></i> SIGNED OCTOBER 22 · 7 PAGES</div>
          <div class="env-banner-title">City Code Addition <em>↓</em></div>
          <p class="env-banner-sub">Chapter 14, Article X: closed-loop cooling, an independent water study, a Georgia Power will-serve letter, and fines of up to $1,000 a day. The signed copy is still headed "DRAFT".</p>
        </a>
        <a class="env-banner" href="/research/model-ordinance-v6-2026-09-16.pdf" target="_blank" rel="noreferrer">
          <div class="env-banner-eyebrow"><i></i> COMMUNITY PROPOSAL · 28 PAGES</div>
          <div class="env-banner-title">Model Ordinance <em>↓</em></div>
          <p class="env-banner-sub">Model Technology and Data Center Ordinance, version 6, written for Americus, September 16, 2026. What the adopted city ordinances still leave out: a numeric water-use limit, generator emission standards, and decommissioning security.</p>
        </a>
      </div>
    </section>
    <section class="hero hero-wide">
      <div class="hero-copy">
        <p class="eyebrow"><span></span> CITIZEN RESEARCH FOR SUMTER COUNTY</p>
        <h1>Proposed Americus Data Center: What We Know</h1>
        <p class="lede">Planning documents describe a four-building, 400 MW IT-load campus. This site separates verified public records from estimated scenarios and open questions.</p>
        <div class="hero-actions"><button data-petition>Sign the moratorium petition <span>→</span></button><button class="quiet" data-doc="start">Start with what is known</button></div>
        <div class="evidence-legend"><span class="verified">Verified fact</span><span class="scenario">Scale scenario</span><span class="unknown">Project unknown</span><span class="recommendation">Recommendation</span></div>
      </div>
    </section>
    ${eventBanner()}
    ${speakBand()}
    ${recapBanner()}
    <section class="status-strip meeting-strip">
      <div><small>OUR GOAL</small><b class="meeting-address">GET ANSWERS BEFORE A VOTE</b><span>facts, clear conditions, and accountability</span></div>
      ${communityCell()}
    </section>
  </main>${searchPanel()}`;
}

function communityCell() {
  if (!isConfigured()) return `<div><small>COMMUNITY DESK</small><b class="meeting-address">COMING SOON</b><span>message board, surveys &amp; petitions</span></div>`;
  return user
    ? `<div><small>COMMUNITY DESK</small><b class="meeting-address"><button class="strip-link" data-community>OPEN THE DESK →</button></b><span>message board, surveys &amp; petitions</span></div>`
    : `<div><small>COMMUNITY DESK</small><b class="meeting-address"><button class="strip-link" data-login>SIGN IN TO JOIN →</button></b><span>message board, surveys &amp; petitions</span></div>`;
}

// Public: the map is the front door. Both the landing page and the dedicated
// #/map view render the same section, so there is one map implementation.
function mapSection() {
  return `<header class="map-head">
      <div>
        <p class="eyebrow"><span></span> SITE MAP · PARCEL 64-17</p>
        <h1>Surrounding area of the proposed data center.</h1>
      </div>
      <form class="map-locate" data-locate>
        <div><input id="map-address" name="address" placeholder="e.g. 307 E Lamar St" autocomplete="street-address" /><button type="submit">Locate</button></div>
        <p class="map-locate-result" id="map-locate-result">Check how far your home is from the site.</p>
      </form>
    </header>
    <div class="map-frame"><div id="site-map"></div></div>
    <p class="map-status" id="map-status">LOADING COUNTY GIS LAYERS…</p>
    <p class="map-note">Stream flow directions come from USGS NHDPlus High Resolution. All other layers come from Sumter County and City of Americus public ArcGIS services, Esri World Imagery, and OpenStreetMap. Population counts inside each distance ring are from the May 2025 county GIS residential analysis. Provided for public information only, not a legal survey.</p>`;
}

function siteMap() {
  document.title = 'Site map - Sumter Field Desk';
  return `${topbar()}<main class="map-page">${mapSection()}</main>${searchPanel()}`;
}

// render() replaces the whole app, so the previous Leaflet instance has to be
// torn down or it keeps its listeners alive against a detached container.
let mapView = null;
function unmountSiteMap() {
  try { mapView?.destroy(); } catch { /* already gone */ }
  mapView = null;
}

async function mountSiteMap() {
  const container = document.querySelector('#site-map');
  const status = document.querySelector('#map-status');
  if (!container) return;
  try {
    const {renderSiteMap} = await import('./map.js');
    const view = await renderSiteMap(container, (message) => { if (status) status.textContent = message.toUpperCase(); });
    // A fast click away can land here after the container is already detached.
    if (!container.isConnected) { view.destroy(); return; }
    mapView = view;
    const form = document.querySelector('[data-locate]');
    const result = document.querySelector('#map-locate-result');
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const query = new FormData(form).get('address')?.toString().trim();
      if (!query) return;
      result.textContent = 'Looking up that address…';
      try {
        const {miles, label} = await view.locateAddress(query);
        result.textContent = `${miles.toFixed(2)} miles from the parcel - ${label}.`;
      } catch (error) { result.textContent = error.message; }
    });
  } catch (error) {
    if (status) status.textContent = `THE MAP COULD NOT OPEN: ${error.message.toUpperCase()}`;
  }
}

// --- Message board ---------------------------------------------------------
let board = {state: 'idle', threads: [], thread: null, replies: [], error: '', admin: false, posting: false, loadedFor: null};

const relativeTime = (value) => {
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 90) return 'just now';
  const units = [[60, 'minute'], [60, 'hour'], [24, 'day'], [7, 'week']];
  let amount = seconds / 60;
  let unit = 'minute';
  for (const [size, next] of units.slice(1)) {
    if (amount < size) break;
    amount /= size; unit = next;
  }
  const rounded = Math.round(amount);
  return `${rounded} ${unit}${rounded === 1 ? '' : 's'} ago`;
};

// Board bodies are plain text: escaped, then newlines preserved. No markdown,
// so a neighbour cannot inject links or markup into a public thread.
const postBody = (text) => escapeHtml(text || '').replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br />');

// A 401 has already survived apiFetch's forced token renewal by the time it
// gets here, so the session really is spent. "Server returned 401" tells a
// neighbour nothing they can act on; the sign-out is what actually fixes it.
const serverError = (status) => (status === 401
  ? 'your sign-in has expired, sign out and sign in again'
  : `Server returned ${status}`);

async function loadBoard(threadId) {
  // `loadedFor` marks what render() has already asked for, so re-rendering the
  // board does not kick off a fresh fetch every time.
  board = {...board, state: 'loading', error: '', loadedFor: threadId || ''};
  render();
  try {
    const response = await apiFetch(threadId ? `/api/board/${threadId}` : '/api/board');
    if (response.status === 501) { board = {...board, state: 'unavailable'}; render(); return; }
    if (!response.ok) throw new Error(serverError(response.status));
    const data = await response.json();
    board = threadId
      ? {...board, state: 'ready', thread: data.thread, replies: data.replies, admin: data.admin}
      : {...board, state: 'ready', threads: data.threads, thread: null, replies: [], admin: data.admin};
  } catch (error) {
    board = {...board, state: 'error', error: error.message};
  }
  render();
}

async function submitPost(path, payload, onDone) {
  board = {...board, posting: true, error: ''};
  render();
  try {
    const response = await apiFetch(path, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
    });
    if (response.status === 401) throw new Error(serverError(401));
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Server returned ${response.status}`);
    board = {...board, posting: false};
    await onDone(await response.json());
  } catch (error) {
    board = {...board, posting: false, error: error.message};
    render();
  }
}

async function deletePost(id) {
  if (!confirm('Remove this post? Replies to it stay in the thread.')) return;
  try {
    const response = await apiFetch(`/api/board/${id}`, {method: 'DELETE'});
    if (!response.ok) throw new Error(serverError(response.status));
  } catch (error) {
    board = {...board, error: error.message};
  }
  loadBoard(route.threadId);
}

const postCard = (post, {heading = false} = {}) => `
  <article class="post${post.deleted ? ' removed' : ''}">
    <header>
      <b>${post.deleted ? 'Removed' : escapeHtml(post.author || 'Neighbor')}</b>
      <time datetime="${escapeHtml(post.createdAt)}">${relativeTime(post.createdAt)}</time>
      ${post.canDelete ? `<button class="post-delete" data-delete="${post.id}">${post.mine ? 'Delete' : 'Remove'}</button>` : ''}
    </header>
    ${heading && post.title ? `<h2>${escapeHtml(post.title)}</h2>` : ''}
    <div class="post-body">${post.deleted ? '<p><em>This post was removed.</em></p>' : `<p>${postBody(post.body)}</p>`}</div>
  </article>`;

function boardView() {
  document.title = 'Message board - Sumter Field Desk';
  if (!user) {
    return `${topbar()}<main class="community"><section class="community-gate">
      <p class="eyebrow"><span></span> MESSAGE BOARD</p>
      <h1>Sign in to post</h1>
      <p class="lede">Discuss the data center proposal, local meetings, and public records with other residents. You need an account to read or post here.</p>
      <div class="hero-actions">${isConfigured() ? '<button data-login>Sign in or create an account <span>→</span></button>' : '<button disabled>Sign-in not configured yet</button>'}<button class="quiet" data-home>Back to the home page</button></div>
    </section></main>${searchPanel()}`;
  }

  const notice = board.state === 'unavailable'
    ? '<p class="board-notice">The community server is online but its database is not configured yet, so the board cannot store posts.</p>'
    : board.state === 'error' ? `<p class="board-notice error">Could not reach the board: ${escapeHtml(board.error)}</p>`
    : board.error ? `<p class="board-notice error">${escapeHtml(board.error)}</p>` : '';

  if (board.thread) {
    return `${topbar()}<main class="board">
      <p class="eyebrow"><span></span> <button class="strip-link board-back" data-board>← ALL THREADS</button></p>
      ${notice}
      ${postCard(board.thread, {heading: true})}
      <p class="board-count">${board.replies.length} ${board.replies.length === 1 ? 'reply' : 'replies'}</p>
      <div class="post-list">${board.replies.map((reply) => postCard(reply)).join('')}</div>
      <form class="board-form" data-reply="${board.thread.id}">
        <label for="reply-body">ADD A REPLY</label>
        <textarea id="reply-body" name="body" rows="4" maxlength="4000" placeholder="Keep it civil and on the facts."></textarea>
        <button type="submit" ${board.posting ? 'disabled' : ''}>${board.posting ? 'Posting…' : 'Post reply'}</button>
      </form>
    </main>${searchPanel()}`;
  }

  const list = board.state === 'loading' ? '<p class="board-count">Loading threads…</p>'
    : !board.threads.length ? '<p class="board-count">No threads yet. Start the first one.</p>'
    : `<div class="thread-list">${board.threads.map((thread) => `
        <button class="thread-row" data-thread="${thread.id}">
          <b>${thread.deleted ? 'Removed thread' : escapeHtml(thread.title || 'Untitled')}</b>
          <span>${thread.deleted ? 'Removed' : escapeHtml(thread.author || 'Neighbor')} · ${relativeTime(thread.createdAt)}</span>
          <em>${thread.replies} ${thread.replies === 1 ? 'reply' : 'replies'}</em>
        </button>`).join('')}</div>`;

  return `${topbar()}<main class="board">
    <p class="eyebrow"><span></span> MESSAGE BOARD${board.admin ? ' · MODERATOR' : ''}</p>
    <h1>Community message board</h1>
    <p class="lede">Compare notes with neighbors on the data center proposal, local meetings, and public records. Your account name appears next to your posts.</p>
    ${notice}
    <form class="board-form new-thread" data-new-thread>
      <label for="thread-title">START A THREAD</label>
      <input id="thread-title" name="title" maxlength="140" placeholder="Subject" />
      <textarea id="thread-body" name="body" rows="4" maxlength="4000" placeholder="What do you want to raise?"></textarea>
      <button type="submit" ${board.posting ? 'disabled' : ''}>${board.posting ? 'Posting…' : 'Post thread'}</button>
    </form>
    ${list}
  </main>${searchPanel()}`;
}

// --- Open-records log ----------------------------------------------------------
// Public, like the petition: the point is that a neighbor can check whether a
// request already exists before filing one, account or not. Logging a request
// and uploading what came back need an account, because the name on a request
// is public and has to belong to someone.

let records = {
  state: 'idle',          // idle | loading | ready | unavailable | error
  requests: [], admin: false, uploads: false, error: '', notice: '',
  filter: 'all',          // all | pending | answered
  formOpen: false, formError: '', saving: false, draft: {},
  busy: '',               // id of the request whose update or upload is running
  itemMessages: {},       // per-request result or error line, by id
  queue: [], queueError: '',
  loadedAs: null,         // the account the log was last read as; '' signed out
};

const SIGNIFICANT = /[a-z0-9]{4,}/g;
const STOPWORDS = new Set(['records', 'record', 'copies', 'copy', 'from', 'with', 'that', 'this', 'their', 'about', 'regarding', 'related', 'including', 'meeting', 'request', 'requested', 'please', 'between', 'concerning', 'documents', 'document', 'which', 'were', 'have', 'been']);
const words = (text) => new Set((String(text).toLowerCase().match(SIGNIFICANT) || []).filter((word) => !STOPWORDS.has(word)));

// Requests that look like the one being typed: same agency (either name
// containing the other) plus a shared subject word, or several shared words
// whatever the agency. Shown while typing, before anything is submitted.
function similarRequests(agency, description) {
  const wanted = words(description);
  const agencyKey = String(agency).trim().toLowerCase();
  if (!wanted.size && !agencyKey) return [];
  return records.requests
    .map((request) => {
      const theirs = request.agency.toLowerCase();
      const sameAgency = Boolean(agencyKey) && (theirs.includes(agencyKey) || agencyKey.includes(theirs));
      const shared = [...words(request.description)].filter((word) => wanted.has(word)).length;
      return {request, score: (sameAgency ? 2 : 0) + shared, shared, sameAgency};
    })
    .filter(({shared, sameAgency}) => (sameAgency && shared >= 1) || shared >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({request}) => request);
}

const recordDate = (iso) => (iso
  ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'})
  : '');

const fileSize = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

async function loadRecords() {
  records = {...records, state: 'loading', error: '', loadedAs: user?.sub || ''};
  render();
  try {
    // As the petition does: signed out, a plain read, without waiting on the
    // sign-in script. Signed in, the same route also marks what this account
    // may edit, and whether it reviews uploads.
    const response = user
      ? await apiFetch('/api/records', {optionalAuth: true})
      : await fetch(`${apiOrigin()}/api/records`);
    if (response.status === 501) { records = {...records, state: 'unavailable'}; render(); return; }
    if (!response.ok) throw new Error(serverError(response.status));
    const data = await response.json();
    records = {...records, state: 'ready', requests: data.requests, admin: data.admin, uploads: data.uploads};
    if (data.admin) await loadRecordsQueue();
  } catch (error) {
    records = {...records, state: 'error', error: error.message};
  }
  render();
}

async function loadRecordsQueue() {
  try {
    const response = await apiFetch('/api/records/review');
    if (!response.ok) throw new Error(serverError(response.status));
    records = {...records, queue: (await response.json()).files, queueError: ''};
  } catch (error) {
    records = {...records, queueError: error.message};
  }
}

const formValues = (form) => Object.fromEntries([...new FormData(form).entries()].map(([key, value]) => [key, String(value)]));

async function submitRecordRequest(form) {
  const draft = formValues(form);
  records = {...records, saving: true, formError: '', draft};
  render();
  try {
    const response = await apiFetch('/api/records', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(draft),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(response.status === 401 ? serverError(401) : body.error || `Server returned ${response.status}`);
    records = {...records, saving: false, formOpen: false, draft: {}, notice: 'Logged. Neighbors can see it now.'};
    await loadRecords();
  } catch (error) {
    records = {...records, saving: false, formError: error.message};
    render();
  }
}

const itemMessage = (id, text, error = false) => {
  records = {...records, itemMessages: {...records.itemMessages, [id]: {text, error}}};
};

async function updateRecordRequest(form) {
  const id = form.dataset.recordUpdate;
  records = {...records, busy: id};
  itemMessage(id, '');
  render();
  try {
    const response = await apiFetch(`/api/records/${id}`, {
      method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(formValues(form)),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(response.status === 401 ? serverError(401) : body.error || `Server returned ${response.status}`);
    records = {...records, busy: '', requests: records.requests.map((request) => (request.id === id ? body.request : request))};
    itemMessage(id, 'Saved.');
  } catch (error) {
    records = {...records, busy: ''};
    itemMessage(id, error.message, true);
  }
  render();
}

// The same check the server makes, run first in the browser, so a wrong file
// is refused with its reason before minutes of uploading rather than after.
async function precheckFile(file) {
  const type = kindOf(file.name);
  if (!type) return `${file.name}: only PDF, PNG, JPEG, XLSX, XLS and CSV files are accepted.`;
  if (file.size > MAX_FILE_BYTES) return `${file.name} is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB. Email it to the desk instead.`;
  const sniffer = createSniffer(type.kind);
  const reader = file.stream().getReader();
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    const error = sniffer.push(value);
    if (error) { reader.cancel(); return `${file.name}: ${error}`; }
  }
  const error = sniffer.finish();
  return error ? `${file.name}: ${error}` : '';
}

async function uploadRecordFiles(form) {
  const id = form.dataset.recordUpload;
  const files = [...form.querySelector('input[type=file]').files];
  if (!files.length) { itemMessage(id, 'Choose one or more files first.', true); render(); return; }
  records = {...records, busy: id};
  const done = [];
  try {
    for (const [index, file] of files.entries()) {
      itemMessage(id, `Checking ${file.name}…`);
      render();
      const problem = await precheckFile(file);
      if (problem) throw new Error(problem);
      itemMessage(id, `Uploading ${index + 1} of ${files.length}: ${file.name}…`);
      render();
      const response = await apiFetch(`/api/records/${id}/files?name=${encodeURIComponent(file.name)}`, {method: 'PUT', body: file});
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(response.status === 401 ? serverError(401) : body.error || `Server returned ${response.status}`);
      done.push(file.name);
    }
    itemMessage(id, `Uploaded ${done.length === 1 ? done[0] : `${done.length} files`}. An organizer will redact and publish ${done.length === 1 ? 'it' : 'them'}.`);
  } catch (error) {
    itemMessage(id, `${done.length ? `Uploaded ${done.join(', ')}. ` : ''}${error.message}`, true);
  }
  records = {...records, busy: ''};
  const messages = records.itemMessages;
  await loadRecords();
  records = {...records, itemMessages: messages};
  render();
}

async function reviewRecordFile(fileId, action) {
  let payload = {};
  if (action === 'publish') {
    const answer = prompt('Path of each published copy, one per line or comma-separated (e.g. research/records/2026-10-03-council-minutes.pdf). Push them first: the server checks they are live.');
    if (!answer) return;
    payload = {paths: answer.split(/[\s,]+/).filter(Boolean)};
  }
  if (action === 'reject') {
    const note = prompt('Why is this not publishable? The requester sees this note. The original is deleted from Drive.');
    if (!note) return;
    payload = {note};
  }
  try {
    const response = await apiFetch(`/api/records/files/${fileId}/${action}`, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || serverError(response.status));
    records = {...records, notice: body.warning || (action === 'publish' ? 'Published and linked.' : action === 'reject' ? 'Rejected; the original was deleted.' : 'Marked drafted.')};
  } catch (error) {
    records = {...records, notice: '', queueError: error.message};
  }
  await loadRecords();
}

const RECORD_FILE_STATES = {received: 'Waiting for review', drafted: 'Being redacted', published: 'Published', rejected: 'Not published'};

const statusBadge = (request) => (request.overdue
  ? `<span class="record-status overdue">Overdue · due ${recordDate(request.dueOn)}</span>`
  : `<span class="record-status ${request.status}">${escapeHtml(request.statusLabel)}</span>`);

const similarList = (matches) => (matches.length
  ? `<p class="record-similar-head">ALREADY ON THE LOG · CHECK BEFORE FILING AGAIN</p>
     <ul>${matches.map((request) => `<li><b>${escapeHtml(request.agency)}</b> · ${escapeHtml(request.description.slice(0, 140))}${request.description.length > 140 ? '…' : ''}<span>${escapeHtml(request.requesterName)} · ${recordDate(request.sentOn)} · ${request.overdue ? 'Overdue' : escapeHtml(request.statusLabel)}</span></li>`).join('')}</ul>`
  : '');

const ANSWERED = new Set(['fulfilled', 'partial', 'denied']);

// The status, answer date and citation fields, shared by the log form (for a
// past request) and each request's update panel.
const outcomeFields = (prefix, values, {logging}) => `
  <div class="record-row">
    <div><label for="${prefix}-status">${logging ? 'HAS THE AGENCY ANSWERED?' : 'STATUS'}</label>
      <select id="${prefix}-status" name="status" data-record-status>
        ${Object.entries(STATUSES).filter(([key]) => !logging || key !== 'withdrawn').map(([key, label]) => `<option value="${key}" ${values.status === key ? 'selected' : ''}>${logging && key === 'pending' ? 'Not yet' : escapeHtml(label)}</option>`).join('')}
      </select></div>
    <div data-answered ${ANSWERED.has(values.status) ? '' : 'hidden'}><label for="${prefix}-answered">DATE ANSWERED</label>
      <input id="${prefix}-answered" name="fulfilledOn" type="date" max="${todayInAmericus()}" value="${escapeHtml(values.fulfilledOn || '')}" /></div>
  </div>
  <div data-denied ${values.status === 'partial' || values.status === 'denied' ? '' : 'hidden'}>
    <label for="${prefix}-citation">CODE SECTION CITED FOR THE DENIAL</label>
    <input id="${prefix}-citation" name="denialCitation" maxlength="${RECORD_LIMITS.citation}" placeholder="e.g. § 50-18-72(a)(34)" value="${escapeHtml(values.denialCitation || '')}" />
  </div>`;

function recordForm() {
  const draft = {requesterName: user?.name && !/@/.test(user.name) ? user.name : '', status: 'pending', ...records.draft};
  return `<form class="board-form record-form" data-record-form>
    <label for="record-name">YOUR NAME · SHOWN PUBLICLY SO NEIGHBORS CAN FIND YOU</label>
    <input id="record-name" name="requesterName" maxlength="${RECORD_LIMITS.name}" required value="${escapeHtml(draft.requesterName)}" />
    <div class="record-row">
      <div><label for="record-agency">AGENCY</label>
        <input id="record-agency" name="agency" list="record-agencies" maxlength="${RECORD_LIMITS.agency}" required value="${escapeHtml(draft.agency || '')}" data-similar-input />
        <datalist id="record-agencies">${AGENCIES.map((agency) => `<option value="${escapeHtml(agency)}"></option>`).join('')}</datalist></div>
      <div><label for="record-sent">DATE SENT</label>
        <input id="record-sent" name="sentOn" type="date" max="${todayInAmericus()}" required value="${escapeHtml(draft.sentOn || '')}" /></div>
    </div>
    <label for="record-custodian">RECORDS CUSTODIAN · OPTIONAL</label>
    <input id="record-custodian" name="custodian" maxlength="${RECORD_LIMITS.custodian}" placeholder="Who it went to, e.g. the city clerk" value="${escapeHtml(draft.custodian || '')}" />
    <label for="record-description">WHAT YOU ASKED FOR</label>
    <textarea id="record-description" name="description" rows="4" maxlength="${RECORD_LIMITS.description}" required placeholder="As specific as your request was: which records, which dates." data-similar-input>${escapeHtml(draft.description || '')}</textarea>
    <div class="record-similar" id="record-similar" aria-live="polite">${similarList(similarRequests(draft.agency || '', draft.description || ''))}</div>
    ${outcomeFields('record-new', draft, {logging: true})}
    ${records.formError ? `<p class="board-notice error">${escapeHtml(records.formError)}</p>` : ''}
    <p class="form-fineprint">Filed before this log existed? Enter the date you sent it and, if the agency has answered, its answer. You can upload what came back once it is logged. Uploaded documents are kept private, and an organizer redacts personal details before anything is published.</p>
    <button type="submit" ${records.saving ? 'disabled' : ''}>${records.saving ? 'Logging…' : 'Log the request'}</button>
    <button type="button" class="quiet" data-record-cancel>Cancel</button>
  </form>`;
}

function recordItem(request) {
  const message = records.itemMessages[request.id];
  const busy = records.busy === request.id;
  const published = request.files.filter((file) => file.state === 'published');
  const own = request.canEdit ? request.files.filter((file) => file.state !== 'published') : [];
  return `<article class="record-item" id="record-${request.id}">
    <header><b>${escapeHtml(request.agency)}</b>${statusBadge(request)}</header>
    <p class="record-description">${postBody(request.description)}</p>
    <p class="record-meta">Requested by <b>${escapeHtml(request.requesterName)}</b> on ${recordDate(request.sentOn)}${request.custodian ? ` · to ${escapeHtml(request.custodian)}` : ''}${request.fulfilledOn ? ` · answered ${recordDate(request.fulfilledOn)}` : ''}</p>
    ${request.denialCitation ? `<p class="record-meta">Denial cited ${escapeHtml(request.denialCitation)}</p>` : ''}
    ${published.length ? `<ul class="record-files">${published.flatMap((file) => file.paths.map((path) => `<li><a href="/${escapeHtml(path)}">${escapeHtml(path.split('/').pop())}</a></li>`)).join('')}</ul>` : ''}
    ${request.inReview && !request.canEdit ? `<p class="record-meta">${request.inReview} document${request.inReview === 1 ? '' : 's'} received and in review.</p>` : ''}
    ${request.canEdit ? `<details class="record-manage" ${message || busy ? 'open' : ''}>
      <summary>${request.mine ? 'Update your request' : 'Update as organizer'}</summary>
      <form class="board-form" data-record-update="${request.id}">
        ${outcomeFields(`record-${request.id}`, request, {logging: false})}
        <button type="submit" ${busy ? 'disabled' : ''}>Save</button>
      </form>
      ${UPLOADABLE.has(request.status) ? (records.uploads ? `<form class="board-form" data-record-upload="${request.id}">
        <label for="record-${request.id}-files">UPLOAD WHAT THE AGENCY SENT · PDF, IMAGES, SPREADSHEETS · UP TO ${MAX_FILE_BYTES / 1024 / 1024} MB EACH</label>
        <input id="record-${request.id}-files" type="file" multiple accept="${ACCEPT}" />
        <button type="submit" ${busy ? 'disabled' : ''}>${busy ? 'Working…' : 'Upload'}</button>
        <p class="form-fineprint">Recordings and other formats: email them to ${escapeHtml(organizers.email)} with the request's agency and date.</p>
      </form>` : '<p class="form-fineprint">Uploads are not switched on yet.</p>') : '<p class="form-fineprint">Once the agency answers, set the status to Fulfilled or Partly denied to upload what it sent.</p>'}
      ${own.length ? `<ul class="record-files mine">${own.map((file) => `<li>${escapeHtml(file.filename)} · ${fileSize(file.size)} · <em class="${file.state}">${RECORD_FILE_STATES[file.state]}</em>${file.note ? ` · ${escapeHtml(file.note)}` : ''}</li>`).join('')}</ul>` : ''}
    </details>` : ''}
    ${message?.text ? `<p class="board-notice${message.error ? ' error' : ''}">${escapeHtml(message.text)}</p>` : ''}
  </article>`;
}

function recordsQueue() {
  if (!records.admin) return '';
  return `<section class="record-queue">
    <p class="board-count">REVIEW QUEUE · ${records.queue.length} FILE${records.queue.length === 1 ? '' : 'S'}</p>
    ${records.queueError ? `<p class="board-notice error">${escapeHtml(records.queueError)}</p>` : ''}
    ${records.queue.length ? records.queue.map((file) => `<div class="record-queue-row">
      <div><b>${escapeHtml(file.filename)}</b><span>${escapeHtml(file.request.agency)} · ${escapeHtml(file.request.requesterName)} · ${fileSize(file.size)} · ${RECORD_FILE_STATES[file.state]}</span></div>
      <div class="record-queue-actions">
        ${file.driveLink ? `<a href="${escapeHtml(file.driveLink)}" target="_blank" rel="noopener">Open in Drive ↗</a>` : ''}
        ${file.state === 'received' ? `<button data-record-review="drafted" data-file="${file.id}">Drafted</button>` : ''}
        <button data-record-review="publish" data-file="${file.id}">Publish</button>
        <button class="danger" data-record-review="reject" data-file="${file.id}">Reject</button>
      </div>
    </div>`).join('') : '<p class="record-meta">Nothing waiting.</p>'}
  </section>`;
}

function recordsPage() {
  const visible = records.requests.filter((request) => records.filter === 'all'
    || (records.filter === 'pending' ? request.status === 'pending' : request.status !== 'pending'));
  const notice = records.state === 'unavailable'
    ? '<p class="board-notice">The community server is online but its database is not configured yet, so the log cannot be read.</p>'
    : records.state === 'error' ? `<p class="board-notice error">Could not reach the log: ${escapeHtml(records.error)}</p>`
    : records.notice ? `<p class="board-notice">${escapeHtml(records.notice)}</p>` : '';
  const action = records.formOpen ? recordForm()
    : user ? '<div class="hero-actions"><button data-record-open>Log a request <span>→</span></button></div>'
    : `<div class="hero-actions">${isConfigured() ? '<button data-login>Sign in to log a request <span>→</span></button>' : ''}</div>`;
  const counts = {
    all: records.requests.length,
    pending: records.requests.filter((request) => request.status === 'pending').length,
  };
  const list = records.state === 'loading' && !records.requests.length ? '<p class="board-count">Loading the log…</p>'
    : !records.requests.length ? (records.state === 'ready' ? '<p class="board-count">No requests logged yet. Be the first.</p>' : '')
    : `<div class="record-filters" role="group" aria-label="Filter requests">
        ${[['all', `All · ${counts.all}`], ['pending', `Waiting · ${counts.pending}`], ['answered', `Answered · ${counts.all - counts.pending}`]]
          .map(([key, label]) => `<button data-record-filter="${key}" aria-pressed="${records.filter === key}">${label}</button>`).join('')}
      </div>
      <div class="record-list">${visible.map(recordItem).join('') || '<p class="record-meta">None.</p>'}</div>`;
  return `${topbar()}<main class="board records">
    <p class="eyebrow"><span></span> OPEN RECORDS LOG${records.admin ? ' · ORGANIZER' : ''}</p>
    <h1>Public records requests</h1>
    <p class="lede">Open records requests filed by residents with the city, county, and Development Authority, along with what came back. Check here before filing so you do not duplicate a neighbor's request, and log your own once sent. <a href="${docPath('records')}">How to file a Georgia open records request →</a></p>
    ${notice}
    ${action}
    ${recordsQueue()}
    ${list}
  </main>${searchPanel()}`;
}

function bindRecords() {
  document.querySelector('[data-record-open]')?.addEventListener('click', () => { records = {...records, formOpen: true, formError: '', notice: ''}; render(); document.querySelector('#record-name')?.focus(); });
  document.querySelector('[data-record-cancel]')?.addEventListener('click', () => { records = {...records, formOpen: false, formError: '', draft: {}}; render(); });
  document.querySelector('[data-record-form]')?.addEventListener('submit', (event) => { event.preventDefault(); submitRecordRequest(event.currentTarget); });
  document.querySelectorAll('[data-record-update]').forEach((form) => form.addEventListener('submit', (event) => { event.preventDefault(); updateRecordRequest(form); }));
  document.querySelectorAll('[data-record-upload]').forEach((form) => form.addEventListener('submit', (event) => { event.preventDefault(); uploadRecordFiles(form); }));
  document.querySelectorAll('[data-record-filter]').forEach((button) => button.addEventListener('click', () => { records = {...records, filter: button.dataset.recordFilter}; render(); }));
  document.querySelectorAll('[data-record-review]').forEach((button) => button.addEventListener('click', () => reviewRecordFile(button.dataset.file, button.dataset.recordReview)));
  // Show the answer date and citation only for the statuses that use them,
  // without a re-render that would throw away what has been typed.
  document.querySelectorAll('[data-record-status]').forEach((select) => select.addEventListener('change', () => {
    const form = select.closest('form');
    form.querySelector('[data-answered]').hidden = !ANSWERED.has(select.value);
    form.querySelector('[data-denied]').hidden = !(select.value === 'partial' || select.value === 'denied');
  }));
  // The duplicate check updates in place as the agency and description are
  // typed, for the same reason.
  const form = document.querySelector('[data-record-form]');
  form?.querySelectorAll('[data-similar-input]').forEach((input) => input.addEventListener('input', () => {
    const target = document.querySelector('#record-similar');
    if (target) target.innerHTML = similarList(similarRequests(form.elements.agency.value, form.elements.description.value));
  }));
}

// --- Petition ---------------------------------------------------------------
// The only community feature that works signed out: a petition is worth
// delivering only if the people it speaks for could actually sign it. Bot
// resistance comes from the email confirmation step on the server, not from a
// login wall here.

const PETITION = livePetition();
let petitionView = {
  state: 'idle',          // idle | loading | ready | unavailable | error
  counts: null, signatures: [], organizer: false, error: '',
  // render() rebuilds the form from the template, so what the signer typed only
  // survives an error if it is held here and written back in.
  submitting: false, done: '', formError: '', draft: {},
  unverified: false,      // signed without the anti-bot check, flagged for an organizer
  paperError: '', paperDone: '',
};
let turnstileToken = '';
let turnstileIssuedAt = 0;
let turnstileWidget = null;
// '' while the check is working. 'blocked': the script never loaded, which is
// what a blocker extension looks like. 'error': the widget loaded and then
// refused to run, which is a site key not matching this domain far more often
// than it is a real bot.
let turnstileFault = '';
let turnstileRetries = 0;   // one retry of a failed check before signing without it

// Cloudflare expires a token five minutes after it is issued and refuses it as
// 'timeout-or-duplicate'. Stop short of that: a token accepted here still has a
// form submission and a round trip ahead of it, and the refusal it would earn
// reads as an accusation.
const TOKEN_MAX_AGE_MS = 4 * 60 * 1000;
const turnstilePassed = () => Boolean(turnstileToken) && Date.now() - turnstileIssuedAt < TOKEN_MAX_AGE_MS;

// Puts the widget back to an unsolved state and asks it for a fresh token.
function resetTurnstile() {
  turnstileToken = '';
  turnstileIssuedAt = 0;
  if (turnstileWidget === null || !window.turnstile) return;
  try { window.turnstile.reset(turnstileWidget); } catch { /* the widget went with the last render */ }
}

const siteKey = () => authConfig.turnstileSiteKey && !authConfig.turnstileSiteKey.startsWith('YOUR_')
  ? authConfig.turnstileSiteKey : '';

// Loaded only on this route, and only when a site key is configured, a reader
// who never opens the petition never touches Cloudflare.
//
// Readiness is the script's own onload callback, not the load event and not the
// presence of window.turnstile. Cloudflare publishes the global as soon as the
// script parses and attaches the explicit-render API afterwards, so both of the
// obvious signals can be true while turnstile.render is still undefined.
const TURNSTILE_READY_CALLBACK = '__turnstileReady';

function loadTurnstile() {
  if (!siteKey()) return Promise.resolve(false);
  if (typeof window.turnstile?.render === 'function') return Promise.resolve(true);
  if (!window.__turnstilePromise) {
    window.__turnstilePromise = new Promise((resolve) => {
      window[TURNSTILE_READY_CALLBACK] = () => resolve(true);
      const script = document.createElement('script');
      script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=${TURNSTILE_READY_CALLBACK}`;
      script.async = true;
      script.onerror = () => {
        // An extension blocking the request and a connection dropping look
        // identical from here. Clear the cached failure so the next mount tries
        // again, pressing the button once more is a fair thing to ask, but
        // reloading the page to recover from a dead moment of wifi is not.
        window.__turnstilePromise = null;
        script.remove();
        resolve(false);
      };
      document.head.append(script);
    });
  }
  return window.__turnstilePromise;
}

// render() replaces the whole view, so the widget is rebuilt on every pass.
// Cloudflare keeps its own state per widget id, so the previous one has to be
// dropped or the ids accumulate against detached containers.
//
// A token already in hand deliberately survives the rebuild. It is a bare
// string the server checks against Cloudflare. It is not tied to the widget
// that issued it or to the DOM, and it stays valid for five minutes. Clearing
// it here used to throw away a solved challenge every time anything re-rendered
// the page (the petition load settling, Auth0 resolving, the survey panel
// opening), which left the form submittable with an empty token, a guaranteed
// server-side 'fail' that read as a failed anti-bot check.
async function mountTurnstile() {
  const holder = document.querySelector('#turnstile');
  if (!holder || !siteKey() || holder.childElementCount) return;
  if (!(await loadTurnstile()) || typeof window.turnstile?.render !== 'function') {
    turnstileFault = 'blocked';   // never throw out of here: an unhandled rejection would leave the form silently unguarded
    return;
  }
  if (!holder.isConnected) return;
  if (turnstileWidget !== null) { try { window.turnstile.remove(turnstileWidget); } catch { /* already gone */ } }
  try {
    turnstileWidget = window.turnstile.render(holder, {
      sitekey: siteKey(),
      // Mirrors data-action on the div. The widget is rendered explicitly (the
      // API script is loaded with render=explicit), so the attribute alone would
      // not reach Cloudflare, these render options are what the widget actually
      // uses, and the attribute is what a reader of the markup sees.
      action: 'turnstile-spin-v2',
      callback: (token) => { turnstileToken = token; turnstileIssuedAt = Date.now(); turnstileFault = ''; },
      'expired-callback': () => { turnstileToken = ''; turnstileIssuedAt = 0; },
      // The widget ran and refused. Worth distinguishing: the reader can do
      // something about a blocker extension and nothing at all about a site key
      // that does not match this domain, and the two need different advice.
      'error-callback': () => { turnstileToken = ''; turnstileIssuedAt = 0; turnstileFault = 'error'; },
    });
    turnstileFault = '';
  } catch {
    // A malformed site key throws from render(). Nothing here can recover it,
    // so the form tells the signer the check is unavailable instead of letting
    // them submit into a certain refusal.
    turnstileFault = 'error';
  }
}

async function loadPetition() {
  petitionView = {...petitionView, state: 'loading', error: ''};
  render();
  try {
    // Signed in, the same route also reports whether this account may key in
    // paper signatures, so organizers get their tools without a second call.
    // The petition is public, so a session Auth0 will not renew costs the
    // organizer tools, not the page: optionalAuth drops to the anonymous read.
    const response = user
      ? await apiFetch(`/api/petition/${PETITION.id}`, {optionalAuth: true})
      : await fetch(`${apiOrigin()}/api/petition/${PETITION.id}`);
    if (response.status === 501) { petitionView = {...petitionView, state: 'unavailable'}; render(); return; }
    if (!response.ok) throw new Error(`Server returned ${response.status}`);
    const data = await response.json();
    petitionView = {...petitionView, state: 'ready', counts: data.counts, signatures: data.signatures, organizer: Boolean(data.organizer)};
  } catch (error) {
    petitionView = {...petitionView, state: 'error', error: error.message};
  }
  render();
}

async function submitSignature(form) {
  const data = new FormData(form);
  const draft = {
    name: data.get('name'), email: data.get('email'), city: data.get('city'),
    state: data.get('state'), postalCode: data.get('postalCode'), comment: data.get('comment'),
    consent: data.get('consent') === 'on', publicDisplay: data.get('publicDisplay') === 'on',
  };
  // A token that is missing or stale would be refused by the server, and that
  // refusal reads as "you look like a bot" when the truth is that the challenge
  // never loaded, never finished, or sat too long on an open form. Each of
  // those is worth a retry, so say which and hold the draft.
  //
  // But a check that has already failed once will not start working because the
  // signer presses harder, and a browser strict enough to block Cloudflare is
  // not a reason to turn a resident away from a petition. After one retry the
  // signature goes through without a token; the server records that and an
  // organizer confirms it by hand.
  const unavailable = turnstileFault === 'blocked' || turnstileFault === 'error';
  if (siteKey() && !turnstilePassed() && !(unavailable && turnstileRetries >= 1)) {
    const expired = Boolean(turnstileToken);   // solved once, but too long ago to be accepted now
    resetTurnstile();                          // ask for a fresh one before the signer tries again
    if (unavailable) turnstileRetries += 1;
    petitionView = {...petitionView, draft, formError:
      turnstileFault === 'blocked' ? 'The anti-bot check could not load. Press the button again to retry; you can still submit the signature if the check remains unavailable.'
      : turnstileFault === 'error' ? 'The anti-bot check did not run in this browser. Press the button again; you can still submit the signature if the check remains unavailable.'
      : expired ? 'The anti-bot check expired. It has restarted; press the button again.'
      : 'The anti-bot check is still running. Wait a moment, then press the button again.'};
    render();
    return;
  }
  petitionView = {...petitionView, draft, submitting: true, formError: '', unverified: siteKey() && !turnstilePassed()};
  render();
  try {
    const response = await fetch(`${apiOrigin()}/api/petition/${PETITION.id}/sign`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        name: data.get('name'), email: data.get('email'), city: data.get('city'),
        state: data.get('state'), postalCode: data.get('postalCode'), comment: data.get('comment'),
        consent: data.get('consent') === 'on',
        publicDisplay: data.get('publicDisplay') === 'on',
        website: data.get('website'),          // honeypot: a real signer leaves it empty
        turnstileToken,
      }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Server returned ${response.status}`);
    petitionView = {...petitionView, submitting: false, draft: {}, done: body.message || 'Check your email to confirm.'};
    render();
  } catch (error) {
    petitionView = {...petitionView, submitting: false, formError: error.message};
    // The token was spent on the attempt that just failed, Cloudflare refuses
    // a second use of it, so the retry needs a new one.
    resetTurnstile();
    render();
  }
}

async function submitPaperSignature(form) {
  const data = new FormData(form);
  petitionView = {...petitionView, paperError: '', paperDone: ''};
  try {
    const response = await apiFetch(`/api/petition/${PETITION.id}/paper`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        name: data.get('name'), email: data.get('email'), city: data.get('city'),
        state: data.get('state'), postalCode: data.get('postalCode'),
        publicDisplay: data.get('publicDisplay') === 'on',
      }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Server returned ${response.status}`);
    form.reset();
    petitionView = {...petitionView, paperDone: 'Paper signature recorded.', counts: body.counts};
    render();
  } catch (error) {
    petitionView = {...petitionView, paperError: error.message};
    render();
  }
}

async function recordSnapshot() {
  petitionView = {...petitionView, paperError: '', paperDone: ''};
  try {
    const response = await apiFetch(`/api/petition/${PETITION.id}/snapshot`, {method: 'POST'});
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Server returned ${response.status}`);
    petitionView = {...petitionView, paperDone: `Snapshot recorded, SHA-256 ${body.snapshot.sha256.slice(0, 16)}…`};
  } catch (error) {
    petitionView = {...petitionView, paperError: error.message};
  }
  render();
}

// Fetched with the auth header and handed to the browser as a download rather
// than linked: the export is organizer-only, so it cannot be a plain <a href>.
async function downloadSignatures() {
  try {
    const response = await apiFetch(`/api/petition/${PETITION.id}/export.csv`);
    if (!response.ok) throw new Error(`Server returned ${response.status}`);
    const url = URL.createObjectURL(await response.blob());
    const anchor = Object.assign(document.createElement('a'), {href: url, download: `${PETITION.id}-signatures.csv`});
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    petitionView = {...petitionView, paperError: error.message};
    render();
  }
}

// Separate lines, never one headline number. A council member's first question
// about any petition is "how many of these are from here?", and a total that
// cannot answer it gets discounted whole.
function petitionTally() {
  const counts = petitionView.counts;
  if (!counts) return '<p class="petition-tally-loading">LOADING THE COUNT…</p>';
  const line = (value, label, accent = false) =>
    `<div class="${accent ? 'tally-lead' : ''}"><b>${value.toLocaleString()}</b><span>${escapeHtml(label)}</span></div>`;
  return `<div class="petition-tally">
    ${line(counts.sumter, 'Verified Sumter County residents', true)}
    ${line(counts.georgia, 'Elsewhere in Georgia')}
    ${line(counts.elsewhere, 'Outside Georgia')}
    ${line(counts.paper, 'Signed on paper, in person')}
  </div>
  <p class="petition-tally-note">${counts.verified.toLocaleString()} confirmed signature${counts.verified === 1 ? '' : 's'} in total${counts.pending ? `, plus ${counts.pending.toLocaleString()} waiting on an email confirmation that has not been opened yet` : ''}. Only confirmed signatures are counted. <a href="/doc/petition/">How this is verified →</a></p>
  ${paperSheetsLink(counts)}`;
}

// The scans that back the paper line of the tally. Held back until there is a
// paper count to back: on a petition with no in-person signatures yet, a link
// to the sheets would open six blank pages.
function paperSheetsLink(counts) {
  const sheets = PETITION.paperSheets;
  if (!sheets || !counts.paper) return '';
  return `<p class="petition-tally-note sheets">
    <a href="${sheets.href}" target="_blank" rel="noreferrer">${escapeHtml(sheets.label)} ↗</a>
    ${sheets.note ? `<span>${escapeHtml(sheets.note)}</span>` : ''}
  </p>`;
}

// Two governments, one signature. Named before the form rather than after it,
// because "do I have to sign the county one too?" is the question that stops a
// reader mid-page, and the paper copy answers it the same way.
function addressedBlock() {
  const {addressedTo = [], signingNote} = PETITION;
  if (!addressedTo.length) return '';
  return `<aside class="petition-addressed">
    <p class="eyebrow"><span></span> DELIVERED TO</p>
    <ul>${addressedTo.map((recipient) => `<li>${escapeHtml(recipient)}</li>`).join('')}</ul>
    ${signingNote ? `<span class="addressed-note">${escapeHtml(signingNote)}</span>` : ''}
  </aside>`;
}

// Above the form, because the residents closest to the site are the ones least
// likely to sign anything online.
function inPersonBlock() {
  const {place, address, hours, note, contact} = PETITION.inPerson;
  if (!address) {
    return `<aside class="petition-inperson pending">
      <p class="eyebrow"><span></span> SIGN ON PAPER</p>
      <b>An in-person signing location is being arranged.</b>
      <span>A paper copy will be available to sign at a published address and set hours, and paper signatures are counted exactly the same as online ones. Check back, or ask at the next public meeting.</span>
    </aside>`;
  }
  // An address can be settled before the venue has a name to print or its hours
  // are fixed. Each cell is dropped rather than rendered empty: a WHEN heading
  // with nothing under it reads as information that failed to load, which is
  // worse than not claiming to know the hours yet.
  return `<aside class="petition-inperson">
    <p class="eyebrow"><span></span> SIGN ON PAPER, IN PERSON</p>
    <div class="inperson-grid">
      <div><small>WHERE</small>${place ? `<b>${escapeHtml(place)}</b>` : ''}<span>${escapeHtml(address)}</span></div>
      ${hours.length ? `<div><small>WHEN</small>${hours.map((line) => `<b>${escapeHtml(line)}</b>`).join('')}</div>` : ''}
      ${contact ? `<div><small>QUESTIONS</small><b>${escapeHtml(contact)}</b></div>` : ''}
    </div>
    ${note ? `<span class="inperson-note">${escapeHtml(note)}</span>` : ''}
  </aside>`;
}

function petitionForm() {
  if (petitionView.done) {
    return `<section class="petition-form done">
      <p class="eyebrow"><span></span> ONE MORE STEP</p>
      <h2>Check your email.</h2>
      <p>${escapeHtml(petitionView.done)}</p>
      ${petitionView.unverified ? '<p class="form-fineprint">The anti-bot check could not run in this browser, so this signature is marked for an organizer to confirm by hand. It still counts once you open the emailed link.</p>' : ''}
      <p class="form-fineprint">The link expires in 24 hours. If it does not arrive within a few minutes, check the spam folder before signing again.</p>
    </section>`;
  }
  const disabled = petitionView.submitting ? 'disabled' : '';
  const d = petitionView.draft;
  const value = (field, fallback = '') => ` value="${escapeHtml(d[field] ?? fallback)}"`;
  const ticked = (field) => (d[field] ? ' checked' : '');
  return `<form class="petition-form" data-sign>
    <p class="eyebrow"><span></span> ADD YOUR NAME</p>
    <div class="form-row">
      <label>FULL NAME<input name="name" maxlength="${LIMITS.name}" autocomplete="name" required${value('name')} /></label>
      <label>EMAIL<input name="email" type="email" maxlength="${LIMITS.email}" autocomplete="email" required${value('email')} /></label>
    </div>
    <div class="form-row three">
      <label>CITY OR TOWN<input name="city" maxlength="${LIMITS.city}" autocomplete="address-level2" required${value('city')} /></label>
      <label>STATE<input name="state" maxlength="2" autocomplete="address-level1" required${value('state', 'GA')} /></label>
      <label>ZIP<input name="postalCode" inputmode="numeric" maxlength="5" pattern="[0-9]{5}" autocomplete="postal-code" required${value('postalCode')} /></label>
    </div>
    <label class="form-comment">COMMENT (OPTIONAL), WHY THIS MATTERS TO YOU
      <textarea name="comment" rows="3" maxlength="${LIMITS.comment}" placeholder="One or two sentences the council will read.">${escapeHtml(d.comment || '')}</textarea>
    </label>
    <label class="form-check"><input type="checkbox" name="consent" required${ticked('consent')} /> <span>I am a real person, I live at the address I gave, and I am signing this petition only once.</span></label>
    <label class="form-check"><input type="checkbox" name="publicDisplay"${ticked('publicDisplay')} /> <span>Show my name, town, and comment on this page (optional; your signature counts either way).</span></label>
    <div class="honeypot" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off" /></label></div>
    ${siteKey() ? `<div id="turnstile" class="cf-turnstile turnstile" data-sitekey="${escapeHtml(siteKey())}" data-action="turnstile-spin-v2"></div>` : ''}
    ${siteKey() && turnstileFault ? '<p class="form-fineprint">The anti-bot check will not run in this browser. You can still sign, and an organizer will confirm it manually.</p>' : ''}
    ${petitionView.formError ? `<p class="board-notice error">${escapeHtml(petitionView.formError)}</p>` : ''}
    <button type="submit" ${disabled}>${petitionView.submitting ? 'Sending the confirmation…' : 'Sign the petition'}</button>
    <p class="form-fineprint">Your signature is counted once you click the confirmation link we email you. Your email address and ZIP are never shown publicly, and you can withdraw your signature at any time using a link in that same email. <a href="/doc/petition/">How signatures are verified and counted →</a></p>
  </form>`;
}

function petitionSignatures() {
  const list = petitionView.signatures;
  if (!list.length) return '';
  return `<section class="petition-signers">
    <p class="eyebrow"><span></span> SIGNERS WHO ASKED TO BE LISTED</p>
    <div class="signer-list">${list.map((signer) => `
      <article class="signer">
        <b>${escapeHtml(signer.name)}</b>
        <span>${escapeHtml(signer.city)}, ${escapeHtml(signer.state)}${signer.source === 'paper' ? ' · signed on paper' : ''}</span>
        ${signer.comment ? `<p>${escapeHtml(signer.comment)}</p>` : ''}
      </article>`).join('')}</div>
    <p class="form-fineprint">Signers who did not ask to be listed are counted but not shown.</p>
  </section>`;
}

// Organizers only: keying in the paper sheets from the in-person table, and the
// audit tools that make the totals checkable later.
function organizerTools() {
  if (!petitionView.organizer) return '';
  return `<section class="petition-organizer">
    <p class="eyebrow"><span></span> ORGANIZER · PAPER SHEET ENTRY</p>
    <form class="petition-form compact" data-paper>
      <div class="form-row three">
        <label>FULL NAME<input name="name" maxlength="${LIMITS.name}" required /></label>
        <label>CITY<input name="city" maxlength="${LIMITS.city}" required /></label>
        <label>ZIP<input name="postalCode" inputmode="numeric" maxlength="5" pattern="[0-9]{5}" required /></label>
      </div>
      <div class="form-row three">
        <label>STATE<input name="state" maxlength="2" value="GA" required /></label>
        <label>EMAIL (IF GIVEN)<input name="email" type="email" maxlength="${LIMITS.email}" /></label>
        <label class="form-check"><input type="checkbox" name="publicDisplay" /> <span>Ticked "list my name" on the sheet</span></label>
      </div>
      ${petitionView.paperError ? `<p class="board-notice error">${escapeHtml(petitionView.paperError)}</p>` : ''}
      ${petitionView.paperDone ? `<p class="board-notice">${escapeHtml(petitionView.paperDone)}</p>` : ''}
      <button type="submit">Record paper signature</button>
    </form>
    <div class="organizer-actions">
      <button class="quiet" data-snapshot>Record an audit snapshot</button>
      <button class="quiet" data-export>Download the full CSV</button>
    </div>
    <p class="form-fineprint">A snapshot writes the current totals and the SHA-256 of the canonical export into the append-only audit log, so a later change to the signature table is detectable. The CSV contains email addresses. It is the copy that must never be posted anywhere public.</p>
  </section>`;
}

let shareMenuOpen = false;

function petitionShareMenu() {
  if (!shareMenuOpen) return '';
  const url = location.origin + '/petition/';
  const text = encodeURIComponent(PETITION.title);
  const encodedUrl = encodeURIComponent(url);
  return `<div class="share-menu" role="menu">
    <a class="share-option" href="mailto:?subject=${text}&body=${encodeURIComponent(PETITION.title + '\n' + url)}" target="_blank" rel="noreferrer" role="menuitem">Email</a>
    <a class="share-option" href="sms:?&body=${text}%20${encodedUrl}" target="_blank" rel="noreferrer" role="menuitem">Text message</a>
    <a class="share-option" href="https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}" target="_blank" rel="noreferrer" role="menuitem">Facebook</a>
    <a class="share-option" href="https://twitter.com/intent/tweet?text=${text}&url=${encodedUrl}" target="_blank" rel="noreferrer" role="menuitem">X / Twitter</a>
    <button class="share-option" data-copy-link role="menuitem">Copy link</button>
  </div>`;
}

async function sharePetition(button) {
  const url = location.origin + '/petition/';
  if (navigator.share) {
    try {
      await navigator.share({title: PETITION.title, text: PETITION.ask, url});
      return;
    } catch { /* user cancelled or share failed, fall through to menu */ }
  }
  shareMenuOpen = !shareMenuOpen;
  render();
  if (shareMenuOpen) {
    const close = (event) => {
      if (!button.closest('.petition-share')?.contains(event.target)) {
        shareMenuOpen = false; render(); document.removeEventListener('click', close, true);
      }
    };
    document.addEventListener('click', close, true);
  }
}

function petitionPage() {
  const notice = petitionView.state === 'unavailable'
    ? '<p class="board-notice">The community server is online but its petition database is not configured yet, so signatures cannot be recorded.</p>'
    : petitionView.state === 'error' ? `<p class="board-notice error">Could not reach the petition server: ${escapeHtml(petitionView.error)}. The petition is still open, try again in a moment.</p>` : '';

  return `${topbar()}<main class="petition">
    <header class="petition-head">
      <p class="eyebrow"><span></span> ${escapeHtml(PETITION.eyebrow)}</p>
      <h1>${escapeHtml(PETITION.title)}</h1>
      <p class="lede">${escapeHtml(PETITION.ask)}</p>
      <div class="petition-share">
        <button class="petition-share-btn" data-share aria-haspopup="true" aria-expanded="${shareMenuOpen}">Share this petition ↗</button>
        ${petitionShareMenu()}
      </div>
    </header>
    ${notice}
    ${addressedBlock()}
    ${inPersonBlock()}
    ${petitionTally()}
    <section class="petition-text">
      ${PETITION.body.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}
      ${PETITION.revisionNote ? `<p><small>${escapeHtml(PETITION.revisionNote)} <a href="${docPath('petition')}">See the earlier wording</a></small></p>` : ''}
      <p><a href="${PETITION.document.href}" target="_blank" rel="noreferrer">${escapeHtml(PETITION.document.label)} ↗</a></p>
    </section>
    ${petitionForm()}
    ${organizerTools()}
    ${petitionSignatures()}
  </main>${searchPanel()}`;
}

// Open to everyone, like the petition and unlike the community desk: the point
// of the page is to put a resident in front of an official, and an account
// requirement in the middle of that is a reason to give up.
function contactPage() {
  return `${topbar()}<main class="contact">${contactSections()}</main>${searchPanel()}`;
}

// Borrows the contact page's layout: same column, same headings, same tables.
function privacyPage() {
  return `${topbar()}<main class="contact privacy">${privacySections()}</main>${searchPanel()}`;
}

// --- Join us ------------------------------------------------------------------
// Open to everyone, like the petition: the point of the page is to get a
// neighbor into the room or onto the volunteer list, and an account in the way
// of that is a reason to give up. The form shares the petition's anti-bot
// widget; only one of the two pages is ever on screen.

let volunteerView = {submitting: false, done: '', formError: '', draft: {}};

function volunteerForm() {
  if (volunteerView.done) {
    return `<div class="petition-form done"><h2>Thank you.</h2><p>${escapeHtml(volunteerView.done)}</p></div>`;
  }
  const d = volunteerView.draft;
  const value = (field) => ` value="${escapeHtml(d[field] ?? '')}"`;
  const picked = new Set(d.interests || []);
  return `<form class="petition-form volunteer-form" data-volunteer>
    <div class="form-row">
      <label>NAME<input name="name" maxlength="${VOLUNTEER_LIMITS.name}" autocomplete="name" required${value('name')} /></label>
      <label>EMAIL<input name="email" type="email" maxlength="${VOLUNTEER_LIMITS.email}" autocomplete="email" required${value('email')} /></label>
    </div>
    <div class="form-row">
      <label>PHONE (OPTIONAL)<input name="phone" type="tel" maxlength="${VOLUNTEER_LIMITS.phone}" autocomplete="tel"${value('phone')} /></label>
    </div>
    <fieldset class="volunteer-interests">
      <legend>I CAN HELP WITH</legend>
      ${Object.entries(INTERESTS).map(([key, label]) => `<label class="form-check"><input type="checkbox" name="interests" value="${key}"${picked.has(key) ? ' checked' : ''} /> <span>${escapeHtml(label)}</span></label>`).join('')}
    </fieldset>
    <label class="form-comment">ANYTHING ELSE (OPTIONAL)
      <textarea name="message" rows="3" maxlength="${VOLUNTEER_LIMITS.message}" placeholder="A skill, a question, or when you are free.">${escapeHtml(d.message || '')}</textarea>
    </label>
    <div class="honeypot" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off" /></label></div>
    ${siteKey() ? `<div id="turnstile" class="cf-turnstile turnstile" data-sitekey="${escapeHtml(siteKey())}" data-action="turnstile-spin-v2"></div>` : ''}
    ${volunteerView.formError ? `<p class="board-notice error">${escapeHtml(volunteerView.formError)}</p>` : ''}
    <button type="submit" ${volunteerView.submitting ? 'disabled' : ''}>${volunteerView.submitting ? 'Sending…' : 'Sign me up'}</button>
    <p class="form-fineprint">This goes to the organizers only and is never published. <a href="/privacy/">Privacy</a></p>
  </form>`;
}

function joinPage() {
  return `${topbar()}<main class="contact join">${joinSections({form: volunteerForm()})}</main>${searchPanel()}`;
}

async function submitVolunteer(form) {
  const data = new FormData(form);
  const draft = {
    name: data.get('name'), email: data.get('email'), phone: data.get('phone'),
    interests: data.getAll('interests'), message: data.get('message'),
  };
  // The same allowance as the petition: a check that never loaded is not held
  // against anyone, but one still working is worth waiting a moment for.
  const unavailable = turnstileFault === 'blocked' || turnstileFault === 'error';
  if (siteKey() && !turnstilePassed() && !unavailable) {
    const expired = Boolean(turnstileToken);
    resetTurnstile();
    volunteerView = {...volunteerView, draft, formError: expired
      ? 'The anti-bot check expired. It has restarted; press the button again.'
      : 'The anti-bot check is still running. Wait a moment, then press the button again.'};
    render();
    return;
  }
  volunteerView = {...volunteerView, draft, submitting: true, formError: ''};
  render();
  try {
    const response = await fetch(`${apiOrigin()}/api/volunteers`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...draft, website: data.get('website'), turnstileToken}),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Server returned ${response.status}`);
    volunteerView = {submitting: false, done: body.message || 'Thank you.', formError: '', draft: {}};
  } catch (error) {
    volunteerView = {...volunteerView, submitting: false, formError: error.message};
  }
  resetTurnstile();   // spent either way; Cloudflare refuses a second use
  render();
}

// --- Volunteer sign-ups (organizers) ------------------------------------------
// The server decides who is an organizer; this page just shows what it is told.

let volunteerList = {state: 'idle', volunteers: [], interests: INTERESTS, error: '', loadedAs: ''};

async function loadVolunteers() {
  volunteerList = {...volunteerList, state: 'loading', error: '', loadedAs: user?.sub || ''};
  render();
  try {
    const response = await apiFetch('/api/volunteers');
    const body = await response.json().catch(() => ({}));
    if (response.status === 403) { volunteerList = {...volunteerList, state: 'forbidden'}; render(); return; }
    if (!response.ok) throw new Error(body.error || serverError(response.status));
    volunteerList = {...volunteerList, state: 'ready', volunteers: body.volunteers, interests: body.interests || INTERESTS};
  } catch (error) {
    volunteerList = {...volunteerList, state: 'error', error: error.message};
  }
  render();
}

async function markContacted(id, contacted) {
  try {
    const response = await apiFetch(`/api/volunteers/${id}`, {
      method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({contacted}),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || serverError(response.status));
    volunteerList = {...volunteerList, volunteers: volunteerList.volunteers.map((row) => (row.id === id ? body.volunteer : row))};
  } catch (error) {
    volunteerList = {...volunteerList, error: error.message};
  }
  render();
}

const signupDate = (stamp) => new Date(stamp).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York'});

function volunteerCard(row) {
  const interests = row.interests.map((key) => volunteerList.interests[key] || key);
  return `<article class="record-item volunteer-item${row.contactedAt ? ' contacted' : ''}">
    <header><b>${escapeHtml(row.name)}</b><span>${signupDate(row.createdAt)}${row.contactedAt ? ` · contacted ${signupDate(row.contactedAt)}` : ''}</span></header>
    <p><a href="mailto:${escapeHtml(row.email)}">${escapeHtml(row.email)}</a>${row.phone ? ` · <a href="tel:${escapeHtml(row.phone.replace(/[^0-9+]/g, ''))}">${escapeHtml(row.phone)}</a>` : ''}</p>
    ${interests.length ? `<ul>${interests.map((label) => `<li>${escapeHtml(label)}</li>`).join('')}</ul>` : ''}
    ${row.message ? `<p class="volunteer-message">${postBody(row.message)}</p>` : ''}
    ${row.turnstile === 'pass' ? '' : `<p class="record-meta">Anti-bot check: ${escapeHtml(row.turnstile)}</p>`}
    <div class="record-queue-actions">${row.contactedAt
      ? `<button data-contacted="${row.id}" data-value="false">Mark not contacted</button>`
      : `<button data-contacted="${row.id}" data-value="true">Mark contacted</button>`}</div>
  </article>`;
}

function volunteersPage() {
  const waiting = volunteerList.volunteers.filter((row) => !row.contactedAt).length;
  const body = !user
    ? `<div class="hero-actions">${isConfigured() ? '<button data-login>Sign in <span>→</span></button>' : ''}</div>`
    : volunteerList.state === 'forbidden' ? '<p class="board-notice">This list is for organizers. <a href="/join/">Looking to volunteer? Sign up here →</a></p>'
    : volunteerList.state === 'error' ? `<p class="board-notice error">${escapeHtml(volunteerList.error)}</p>`
    : volunteerList.state !== 'ready' ? '<p class="board-count">Loading…</p>'
    : `${volunteerList.error ? `<p class="board-notice error">${escapeHtml(volunteerList.error)}</p>` : ''}
       <p class="board-count">${volunteerList.volunteers.length} SIGN-UP${volunteerList.volunteers.length === 1 ? '' : 'S'} · ${waiting} NOT YET CONTACTED</p>
       <div class="record-list">${volunteerList.volunteers.map(volunteerCard).join('') || '<p class="record-meta">No sign-ups yet.</p>'}</div>`;
  return `${topbar()}<main class="board records">
    <p class="eyebrow"><span></span> VOLUNTEERS · ORGANIZER</p>
    <h1>Volunteer sign-ups</h1>
    <p class="lede">Sign-ups from the <a href="/join/">Join us</a> page, newest first. Each sign-up is also emailed to ${escapeHtml(organizers.email)}. Visible to organizers only.</p>
    ${body}
  </main>${searchPanel()}`;
}

// --- Editorials ----------------------------------------------------------------
// Public reading, like the records log. Writers (EDITORIAL_AUTHORS on the
// server) get a write button, their drafts, and an Edit button on each piece,
// and publish without a second sign-off. One list call serves both the index
// and a single piece.

let editorials = {
  state: 'idle',          // idle | loading | ready | unavailable | error
  list: [], author: false, error: '',
  editing: null,          // null, 'new', or the slug being edited
  saving: false, formError: '', draft: {},
  loadedAs: null,         // the account the list was last read as; '' signed out
};

const findEditorial = (slug) => editorials.list.find((item) => item.slug === slug);
const editorialTitle = (slug) => {
  const found = findEditorial(slug);
  return found ? `${found.title} - Sumter County Citizens for Transparency` : 'Editorials, Sumter County Citizens for Transparency';
};

async function loadEditorials() {
  editorials = {...editorials, state: 'loading', error: '', loadedAs: user?.sub || ''};
  render();
  try {
    const response = user
      ? await apiFetch('/api/editorials', {optionalAuth: true})
      : await fetch(`${apiOrigin()}/api/editorials`);
    if (response.status === 501) { editorials = {...editorials, state: 'unavailable'}; render(); return; }
    if (!response.ok) throw new Error(serverError(response.status));
    const data = await response.json();
    editorials = {...editorials, state: 'ready', list: data.editorials, author: data.author};
  } catch (error) {
    editorials = {...editorials, state: 'error', error: error.message};
  }
  render();
}

async function saveEditorial(form, status) {
  const values = {...formValues(form), status};
  editorials = {...editorials, saving: true, formError: '', draft: values};
  render();
  try {
    const editing = editorials.editing;
    const response = await apiFetch(editing === 'new' ? '/api/editorials' : `/api/editorials/${editing}`, {
      method: editing === 'new' ? 'POST' : 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(values),
    });
    if (response.status === 401) throw new Error(serverError(401));
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || `Server returned ${response.status}`);
    const {editorial} = await response.json();
    editorials = {
      ...editorials, saving: false, editing: null, draft: {},
      list: [editorial, ...editorials.list.filter((item) => item.slug !== editorial.slug)],
    };
    setRoute({view: 'editorial', slug: editorial.slug});
  } catch (error) {
    editorials = {...editorials, saving: false, formError: error.message};
    render();
  }
}

async function deleteEditorial(slug) {
  if (!confirm('Delete this piece for good? To take it down but keep it, edit it and save it as a draft instead.')) return;
  try {
    const response = await apiFetch(`/api/editorials/${slug}`, {method: 'DELETE'});
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || serverError(response.status));
    editorials = {...editorials, editing: null, draft: {}, list: editorials.list.filter((item) => item.slug !== slug)};
    setRoute({view: 'editorials'});
  } catch (error) {
    editorials = {...editorials, formError: error.message};
    render();
  }
}

function editorialForm() {
  const existing = editorials.editing === 'new' ? null : findEditorial(editorials.editing);
  const values = {kind: 'letter', ...(existing || {}), ...editorials.draft};
  const field = (key) => escapeHtml(values[key] || '');
  const published = existing?.status === 'published';
  return `<form class="board-form editorial-form" data-editorial-form>
      <label>${existing ? 'EDIT THE PIECE' : 'WRITE A NEW PIECE'}</label>
      ${editorials.formError ? `<p class="board-notice error">${escapeHtml(editorials.formError)}</p>` : ''}
      <label for="ed-title">HEADLINE</label>
      <input id="ed-title" name="title" maxlength="${EDITORIAL_LIMITS.title}" value="${field('title')}" required />
      <label for="ed-kind">KIND</label>
      <select id="ed-kind" name="kind">${Object.entries(KINDS).map(([key, label]) => `<option value="${key}" ${values.kind === key ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('')}</select>
      <label for="ed-byline">BYLINE, AS IT SHOULD PRINT</label>
      <input id="ed-byline" name="byline" maxlength="${EDITORIAL_LIMITS.byline}" value="${field('byline')}" placeholder="Name, Title, Sumter County Citizens for Transparency" required />
      <label for="ed-date">DATE (LEAVE BLANK FOR TODAY)</label>
      <input id="ed-date" name="publishedOn" type="date" max="${editorialToday()}" value="${field('publishedOn')}" />
      <label for="ed-summary">ONE-LINE SUMMARY (OPTIONAL, SHOWN IN THE LIST AND LINK PREVIEWS)</label>
      <input id="ed-summary" name="summary" maxlength="${EDITORIAL_LIMITS.summary}" value="${field('summary')}" />
      <label for="ed-body">TEXT</label>
      <textarea id="ed-body" name="body" rows="18" maxlength="${EDITORIAL_LIMITS.body}" required>${field('body')}</textarea>
      <p class="editorial-help">Paste straight from Word: each paragraph stays a paragraph. Optional marks: <code>## Subheading</code> on its own line, <code>&gt; </code> before a line to pull-quote it, <code>**bold**</code>, <code>*italic*</code>, and links as <code>[words](https://…)</code>. Leave out phone numbers and email addresses: everything here is public once published.</p>
      <div class="editorial-form-actions">
        <button type="submit" value="published" ${editorials.saving ? 'disabled' : ''}>${editorials.saving ? 'Saving…' : published ? 'Save and keep published' : 'Publish now'}</button>
        <button type="submit" value="draft" class="quiet" ${editorials.saving ? 'disabled' : ''}>${published ? 'Unpublish (save as draft)' : 'Save as draft'}</button>
        <button type="button" class="quiet" data-editorial-cancel>Cancel</button>
        ${existing ? `<button type="button" class="danger" data-editorial-delete="${escapeHtml(existing.slug)}">Delete</button>` : ''}
      </div>
    </form>`;
}

function editorialsPage() {
  const notice = editorials.state === 'unavailable'
    ? '<p class="board-notice">The community server is online but its database is not configured yet, so editorials cannot be read.</p>'
    : editorials.state === 'error' ? `<p class="board-notice error">Could not load the editorials: ${escapeHtml(editorials.error)}</p>`
    : '';

  if (route.view === 'editorial') {
    if (editorials.author && editorials.editing === route.slug) return `${topbar()}<main class="board editorials">${editorialForm()}</main>${searchPanel()}`;
    const piece = findEditorial(route.slug);
    const body = piece
      ? editorialArticleHtml(piece, {actions: editorials.author ? `<p class="editorial-tools"><button class="strip-link" data-editorial-edit="${escapeHtml(piece.slug)}">EDIT THIS PIECE</button></p>` : ''})
      : editorials.state === 'loading' || editorials.state === 'idle' ? '<p class="board-count">Loading…</p>'
      : `${notice}<p class="board-notice">That piece was not found. It may have been taken down. <a href="/editorials/">See all editorials →</a></p>`;
    return `${topbar()}<main class="board editorials">${body}</main>${searchPanel()}`;
  }

  const actions = editorials.author
    ? (editorials.editing === 'new' ? editorialForm() : '<div class="hero-actions"><button data-editorial-new>Write a new piece <span>→</span></button></div>')
    : '';
  const empty = editorials.state === 'loading' && !editorials.list.length ? '<p class="board-count">Loading…</p>'
    : editorials.state === 'ready' && !editorials.list.length ? '<p class="board-count">Nothing published yet.</p>' : '';
  return `${topbar()}<main class="board editorials">${editorialListHtml(editorials.list, {actions, notice: notice + empty})}${
    editorials.author ? '' : `<p class="editorial-foot">Writing for the group? ${user ? 'Ask an organizer to add your account as a writer.' : isConfigured() ? '<button class="strip-link" data-login>SIGN IN</button> to post.' : ''}</p>`
  }</main>${searchPanel()}`;
}

function bindEditorials() {
  document.querySelectorAll('[data-editorials]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'editorials'}); }));
  document.querySelector('[data-editorial-new]')?.addEventListener('click', () => { editorials = {...editorials, editing: 'new', draft: {}, formError: ''}; render(); document.querySelector('#ed-title')?.focus(); });
  document.querySelectorAll('[data-editorial-edit]').forEach((button) => button.addEventListener('click', () => { editorials = {...editorials, editing: button.dataset.editorialEdit, draft: {}, formError: ''}; render(); }));
  document.querySelector('[data-editorial-cancel]')?.addEventListener('click', () => { editorials = {...editorials, editing: null, draft: {}, formError: ''}; render(); });
  document.querySelector('[data-editorial-delete]')?.addEventListener('click', (event) => deleteEditorial(event.currentTarget.dataset.editorialDelete));
  document.querySelector('[data-editorial-form]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    saveEditorial(event.currentTarget, event.submitter?.value === 'draft' ? 'draft' : 'published');
  });
}

const communityFeatures = [
  {number: 'C2', title: 'Surveys', text: 'Structured community input on the county draft ordinance and its conditions.'},
];

function community() {
  document.title = 'Community Desk - Sumter Field Desk';
  if (!user) {
    return `${topbar()}<main class="community"><section class="community-gate">
      <p class="eyebrow"><span></span> COMMUNITY AREA</p>
      <h1>Sign in to join the conversation</h1>
      <p class="lede">Sign in to use the message board and community survey. All research pages and the petition are open without an account.</p>
      <div class="hero-actions">${isConfigured() ? '<button data-login>Sign in or create an account <span>→</span></button>' : '<button disabled>Sign-in not configured yet</button>'}<button class="quiet" data-home>Back to the home page</button></div>
    </section></main>${searchPanel()}`;
  }
  return `${topbar()}<main class="community"><section class="community-home">
    <p class="eyebrow"><span></span> COMMUNITY AREA</p>
    <h1>Welcome, ${escapeHtml((user.given_name || user.name || 'neighbor').split(' ')[0])}</h1>
    <p class="lede">Pick a tool below. Anything marked "coming soon" is still being built; the public research pages stay available even when the community server is offline.</p>
    <p class="server-status" id="server-status">CHECKING THE COMMUNITY SERVER…</p>
    <p class="stance-line">${stance
      ? `YOUR STANCE: ${stanceOptions.find((option) => option.key === stance)?.title.toUpperCase() || stance} · <button class="strip-link" data-survey-open>CHANGE</button>`
      : `<button class="strip-link" data-survey-open>TAKE THE ONE-TAP SURVEY →</button>`}</p>
    <div class="community-grid">
      <button class="community-card live" data-map><i>C0</i><b>Site map</b><span>The proposed parcel, the ½ / 1 / 3 mile rings, and the homes, schools, churches, waterways and flood zones around it.</span><em>OPEN THE MAP →</em></button>
      <button class="community-card live" data-petition><i>C3</i><b>Petition</b><span>Ask the county commissioners and the Americus city council to adopt the 18-month data center moratorium. One signature to both. Open to everyone, signed in or not.</span><em>SIGN THE PETITION →</em></button>
      <button class="community-card live" data-contact><i>C4</i><b>Contact</b><span>Your commissioner and council member by name, with e-mail addresses, plus how to write, how to speak at a meeting, and what records you can demand.</span><em>OPEN THE CONTACT DESK →</em></button>
      <button class="community-card live" data-records><i>C5</i><b>Open records</b><span>Records requests neighbors have filed and what came back. Check before you file, and log yours so the next person can find you.</span><em>OPEN THE LOG →</em></button>
      <button class="community-card live" data-board><i>C1</i><b>Message board</b><span>Neighbor-to-neighbor threads on the proposal, meetings, and what people are hearing.</span><em>OPEN THE BOARD →</em></button>
      ${communityFeatures.map((feature) => `<div class="community-card"><i>${feature.number}</i><b>${feature.title}</b><span>${feature.text}</span><em>COMING SOON</em></div>`).join('')}
    </div>
  </section></main>${searchPanel()}`;
}

// The survey is mandatory until first answered: no close affordances while
// `stance` is empty; reopening later via “Change” stays dismissible.
const surveyMandatory = () => !stance;

function surveyPanel() {
  if (!surveyOpen) return '';
  const body = surveyState === 'thanks'
    ? '<p class="survey-thanks">Thank you. Your answer helps the desk report community opinion.</p>'
    : `<div class="survey-options">${stanceOptions.map((option) => `<button data-stance="${option.key}" ${surveyState === 'saving' ? 'disabled' : ''} class="${option.key === stance ? 'current' : ''}"><b>${option.title}</b><span>${option.text}</span></button>`).join('')}</div>
       ${surveyState === 'error' ? '<p class="survey-error">Could not save your answer. Please try again.</p>' : ''}
       ${surveyState === 'saving' ? '<p class="survey-hint">SAVING…</p>' : surveyMandatory() ? '<p class="survey-hint">One tap, one time · required to use the desk while signed in · you can change your answer later</p>' : '<p class="survey-hint">One tap · you can change your answer any time from the community desk</p>'}`;
  return `<div class="search-overlay survey-overlay open" data-survey-overlay><section role="dialog" aria-modal="true" aria-label="Community survey">
    <header><span>COMMUNITY SURVEY${surveyMandatory() ? ' · REQUIRED' : ''}</span>${surveyMandatory() ? '' : '<button data-survey-close aria-label="Close survey">×</button>'}</header>
    <h2>Where do you stand on data centers here?</h2>
    ${body}
  </section></div>`;
}

async function loadStance() {
  if (!user || stance !== undefined) return;
  try {
    const response = await apiFetch('/api/survey/stance');
    if (!response.ok) return; // server offline or features not enabled: never block login
    stance = (await response.json()).stance;
    if (stance === null) { surveyOpen = true; surveyState = 'ask'; render(); }
  } catch { /* research desk works without the community server */ }
}

async function submitStance(key) {
  surveyState = 'saving'; render();
  try {
    const response = await apiFetch('/api/survey/stance', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({stance: key})});
    if (!response.ok) throw new Error(String(response.status));
    stance = key; surveyState = 'thanks'; render();
    setTimeout(() => { if (surveyState === 'thanks') { surveyOpen = false; render(); } }, 2200);
  } catch { surveyState = 'error'; render(); }
}

async function probeServer() {
  const status = document.querySelector('#server-status');
  if (!status) return;
  try {
    const health = await fetch(`${apiOrigin()}/api/health`);
    if (!health.ok) throw new Error(String(health.status));
    const me = await apiFetch('/api/me');
    if (me.ok) status.textContent = 'COMMUNITY SERVER: CONNECTED';
    else if (me.status === 501) status.textContent = 'COMMUNITY SERVER: ONLINE, ACCOUNT FEATURES NOT YET ENABLED';
    else status.textContent = `COMMUNITY SERVER: ONLINE, SIGN-IN NOT ACCEPTED (${me.status})`;
  } catch {
    status.textContent = 'COMMUNITY SERVER: OFFLINE, THE RESEARCH DESK STAYS AVAILABLE';
  }
}

function tocFrom(raw) {
  return raw.split('\n').flatMap((line) => { const match = line.match(/^(##|###)\s+(.+)/); return match ? [{level: match[1].length, label: match[2], id: match[2].toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().replace(/\s+/g, '-')}] : []; });
}

async function article(id) {
  const doc = findDocument(id);
  const raw = await loadDocument(doc);
  document.title = `${doc.title} - Sumter Field Desk`;
  const toc = tocFrom(raw);
  return `${topbar()}<main class="reader">
    <aside class="rail"><p>FIELD NOTES</p>${documents.map((item) => `<button data-doc="${item.id}" class="${item.id === doc.id ? 'active' : ''}"><span>${item.number}</span><b>${item.short}</b><i></i></button>`).join('')}<button data-doc="sources" class="rail-source">Evidence desk ↗</button><button data-meetings class="rail-source">Meeting calendar ↗</button></aside>
    <article class="paper tone-page-${doc.tone}">
      <header class="paper-cover"><div class="folio"><span>FIELD NOTE / ${doc.number}</span><span>${doc.time.toUpperCase()} READ</span></div><p>${doc.short.toUpperCase()} DESK</p><h1>${doc.title}</h1><div class="cover-question">${doc.question}</div>${doc.author ? `<p class="cover-byline">BY ${escapeHtml(doc.author.toUpperCase())}</p>` : ''}<div class="cover-rule"></div></header>
      <div class="paper-grid"><div class="markdown">${markdown(raw)}</div><aside class="page-toc"><p>ON THIS PAGE</p>${toc.map((item) => `<button class="level-${item.level}" data-anchor="${item.id}">${item.label}</button>`).join('')}<div class="toc-note"><b>READING RULE</b><span>Scenarios show scale. They do not predict this project.</span></div></aside></div>
      ${isUnlisted(doc) ? '' : `<nav class="next-note">${nextDocument(doc, -1)}${nextDocument(doc, 1)}</nav>`}
    </article>
  </main>${searchPanel()}`;
}

function nextDocument(doc, offset) {
  const index = documents.indexOf(doc); const next = documents[(index + offset + documents.length) % documents.length];
  return `<button data-doc="${next.id}"><small>${offset < 0 ? '← PREVIOUS NOTE' : 'NEXT NOTE →'}</small><b>${next.title}</b></button>`;
}

function searchPanel() {
  return `<div class="search-overlay ${searchOpen ? 'open' : ''}" data-overlay><section role="dialog" aria-modal="true" aria-label="Search research"><header><span>SEARCH RESEARCH PAGES</span><button data-close aria-label="Close search">×</button></header><label><i>⌕</i><input id="search-input" placeholder="Try water, generators, meeting, or 100 MW…" autocomplete="off" /><kbd>ESC</kbd></label><p class="search-hint">${documents.length} pages · exact phrase search</p><div id="search-results">${searchResults('')}</div></section></div>`;
}

function searchResults(query) {
  const q = query.toLowerCase().trim();
  const results = documents.filter((doc) => !q || `${doc.title} ${doc.question} ${doc.short} ${cache.get(doc.id) || ''}`.toLowerCase().includes(q));
  if (!results.length) return '<p class="empty-result">No field note contains that phrase.</p>';
  return results.map((doc) => `<button data-doc="${doc.id}"><span>${doc.number}</span><p><small>${doc.short} · ${doc.time}</small><b>${doc.title}</b></p><em>↗</em></button>`).join('');
}

// Keeps the tab title and canonical link in step with client-side navigation.
// The prerendered page ships the correct values; this maintains them after the
// router takes over.
function updateHead() {
  const doc = route.view === 'doc' ? findDocument(route.id) : null;
  // Matches the prerendered <title> exactly, so a note reads the same in the
  // tab whether it was landed on directly or navigated to in-app.
  document.title = doc ? seoTitle(doc)
    : route.view === 'community' ? 'Community desk, Sumter Field Desk'
    : route.view === 'petition' ? `${PETITION.title} - Sumter Field Desk`
    : route.view === 'map' ? 'Site map, Sumter Field Desk'
    : route.view === 'board' ? 'Message board, Sumter Field Desk'
    : route.view === 'contact' ? 'Contact your officials, Sumter Field Desk'
    : route.view === 'privacy' ? 'Privacy, Sumter Field Desk'
    : route.view === 'records' ? 'Open records log, Sumter Field Desk'
    : route.view === 'join' ? 'Join us, Sumter County Citizens for Transparency'
    : route.view === 'volunteers' ? 'Volunteer sign-ups, Sumter Field Desk'
    : route.view === 'editorials' ? 'Editorials, Sumter County Citizens for Transparency'
    : route.view === 'editorial' ? editorialTitle(route.slug)
    : route.view === 'meetings' ? 'Public meetings, Sumter Field Desk'
    : route.view === 'meeting' ? meetingSeoTitle(findMeeting(route.id))
    : route.view === 'slides' ? deckSeoTitle(findDeck(route.id, route.deck))
    : HOME_TITLE;
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.href = new URL(pathFor(route), location.origin).href;
}

// A prerendered note is already legible on screen, so the first render paints
// over it rather than replacing it with a loading message.
let showLoading = app.dataset.prerendered === undefined;

async function render() {
  unmountSiteMap();
  updateHead();
  if (route.view !== 'petition') shareMenuOpen = false;
  if (showLoading) app.innerHTML = '<div class="loading">Opening the field desk…</div>';
  showLoading = true;
  try {
    app.innerHTML = (route.view === 'doc' ? await article(route.id)
      : route.view === 'community' ? community()
      : route.view === 'map' ? siteMap()
      : route.view === 'petition' ? petitionPage()
      : route.view === 'contact' ? contactPage()
      : route.view === 'privacy' ? privacyPage()
      : route.view === 'records' ? recordsPage()
      : route.view === 'join' ? joinPage()
      : route.view === 'volunteers' ? volunteersPage()
      : route.view === 'editorials' || route.view === 'editorial' ? editorialsPage()
      : route.view === 'meetings' ? meetingsPage()
      : route.view === 'meeting' ? meetingPage(route.id)
      : route.view === 'slides' ? slidesPage(findDeck(route.id, route.deck))
      : route.view === 'board' ? boardView()
      : home()) + surveyPanel();
  }
  catch (error) { app.innerHTML = `<div class="fatal"><b>The research desk could not open.</b><p>${escapeHtml(error.message)}</p><p>Run the included local server instead of opening index.html directly.</p></div>`; }
  bind();
  if (route.view === 'community') probeServer();
  if (route.view === 'map' || route.view === 'home') mountSiteMap();
  if (route.view === 'board' && user && board.loadedFor !== (route.threadId || '')) loadBoard(route.threadId);
  // Reloaded when sign-in finishes after the log was read signed out, so the
  // requester's controls appear without a refresh.
  if (route.view === 'records' && records.state !== 'loading' && records.loadedAs !== (user?.sub || '')) loadRecords();
  if (route.view === 'petition') {
    if (petitionView.state === 'idle') loadPetition();
    mountTurnstile();
  }
  if (route.view === 'join') mountTurnstile();
  if (route.view === 'volunteers' && user && volunteerList.state !== 'loading' && volunteerList.loadedAs !== user.sub) loadVolunteers();
  // Reloaded when sign-in finishes, so a writer's drafts and controls appear.
  if ((route.view === 'editorials' || route.view === 'editorial') && editorials.state !== 'loading' && editorials.loadedAs !== (user?.sub || '')) loadEditorials();
  if (route.view !== 'home') scrollTo({top: 0, behavior: 'auto'});
  if (searchOpen) requestAnimationFrame(() => document.querySelector('#search-input')?.focus());
}

function bind() {
  document.querySelectorAll('[data-doc]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'doc', id: button.dataset.doc}); }));
  document.querySelectorAll('[data-home]').forEach((button) => button.addEventListener('click', () => setRoute({view: 'home'})));
  document.querySelectorAll('[data-login]').forEach((button) => button.addEventListener('click', () => login()));
  document.querySelector('[data-logout]')?.addEventListener('click', () => logout());
  document.querySelectorAll('[data-community]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'community'}); }));
  document.querySelectorAll('[data-map]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'map'}); }));
  document.querySelectorAll('[data-board]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'board'}); }));
  document.querySelectorAll('[data-petition]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'petition'}); }));
  document.querySelectorAll('[data-contact]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'contact'}); }));
  document.querySelectorAll('[data-records]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'records'}); }));
  bindRecords();
  document.querySelectorAll('[data-join]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'join'}); }));
  document.querySelector('[data-volunteer]')?.addEventListener('submit', (event) => { event.preventDefault(); submitVolunteer(event.currentTarget); });
  bindEditorials();
  document.querySelectorAll('[data-contacted]').forEach((button) => button.addEventListener('click', () => markContacted(button.dataset.contacted, button.dataset.value === 'true')));
  document.querySelectorAll('[data-thread]').forEach((button) => button.addEventListener('click', () => setRoute({view: 'board', threadId: button.dataset.thread})));
  document.querySelector('[data-sign]')?.addEventListener('submit', (event) => { event.preventDefault(); submitSignature(event.currentTarget); });
  document.querySelector('[data-paper]')?.addEventListener('submit', (event) => { event.preventDefault(); submitPaperSignature(event.currentTarget); });
  document.querySelector('[data-share]')?.addEventListener('click', (event) => sharePetition(event.currentTarget));
  document.querySelector('[data-copy-link]')?.addEventListener('click', async () => {
    const url = location.origin + '/petition/';
    try { await navigator.clipboard.writeText(url); } catch { /* clipboard unavailable */ }
    shareMenuOpen = false; render();
  });
  document.querySelectorAll('[data-meetings]').forEach((button) => button.addEventListener('click', () => { searchOpen = false; setRoute({view: 'meetings'}); }));
  document.querySelector('[data-play]')?.addEventListener('click', () => { videoPlaying = true; render(); });
  document.querySelector('[data-snapshot]')?.addEventListener('click', () => recordSnapshot());
  document.querySelector('[data-export]')?.addEventListener('click', () => downloadSignatures());
  document.querySelectorAll('[data-delete]').forEach((button) => button.addEventListener('click', () => deletePost(button.dataset.delete)));
  document.querySelector('[data-new-thread]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    submitPost('/api/board', {title: form.get('title'), body: form.get('body')},
      ({post}) => setRoute({view: 'board', threadId: post.id}));
  });
  document.querySelector('[data-reply]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const threadId = event.currentTarget.dataset.reply;
    submitPost(`/api/board/${threadId}/reply`, {body: new FormData(event.currentTarget).get('body')},
      () => loadBoard(threadId));
  });
  document.querySelectorAll('[data-search]').forEach((button) => button.addEventListener('click', async () => {
    await Promise.all(documents.map((doc) => loadDocument(doc).catch(() => ''))); searchOpen = true; render();
  }));
  document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => {searchOpen = false; render();}));
  document.querySelector('[data-overlay]')?.addEventListener('mousedown', (event) => { if (event.target === event.currentTarget) {searchOpen = false; render();} });
  document.querySelector('#search-input')?.addEventListener('input', (event) => { document.querySelector('#search-results').innerHTML = searchResults(event.target.value); bindSearchResults(); });
  bindSearchResults();
  document.querySelectorAll('[data-anchor]').forEach((button) => button.addEventListener('click', () => document.getElementById(button.dataset.anchor)?.scrollIntoView({behavior: 'smooth', block: 'start'})));
  document.querySelectorAll('[data-stance]').forEach((button) => button.addEventListener('click', () => submitStance(button.dataset.stance)));
  document.querySelector('[data-survey-close]')?.addEventListener('click', () => { surveyOpen = false; render(); });
  document.querySelector('[data-survey-open]')?.addEventListener('click', () => { surveyOpen = true; surveyState = 'ask'; render(); });
  document.querySelector('[data-survey-overlay]')?.addEventListener('mousedown', (event) => { if (event.target === event.currentTarget && !surveyMandatory()) { surveyOpen = false; render(); } });
}

function bindSearchResults() { document.querySelectorAll('#search-results [data-doc]').forEach((button) => button.addEventListener('click', () => {searchOpen = false; setRoute({view: 'doc', id: button.dataset.doc});})); }

addEventListener('popstate', () => { route = routeFromPath(location.pathname); render(); });
interceptLinks();
addEventListener('keydown', async (event) => {
  if (event.key === 'Escape' && searchOpen) { searchOpen = false; render(); }
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) { event.preventDefault(); await Promise.all(documents.map((doc) => loadDocument(doc).catch(() => ''))); searchOpen = true; render(); }
});
readRoute();
initInstallPrompt();
initAuth().then(({user: signedIn, freshLogin}) => {
  if (!signedIn) { if (route.view === 'community') render(); return; }
  user = signedIn;
  if (freshLogin) setRoute({view: 'community'}); else render();
  loadStance();
}).catch((error) => console.warn('Auth0 unavailable:', error));
