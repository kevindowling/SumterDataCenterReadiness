// Who to contact, how to reach them, and what a resident is entitled to ask
// for. Shared by the browser (app.js) and the build (prerender.mjs), so like
// content.js and petition.js it must stay free of DOM and Node globals.
//
// The page markup is built here too, and both the app and the build call it.
// The petition page keeps two copies of its markup and they have to be edited
// in lockstep; this one is long enough that the second copy would be wrong
// within a month.
//
// Every roster entry carries its own `source` and `current` so the page can say
// where a name came from and how old it is. An out-of-date e-mail address sent
// to a council member is worse than no address at all: the resident believes
// they were heard and never was.

// The group behind the field desk. Deliberately one shared mailbox rather than
// personal addresses, either organizer can answer it, it survives someone
// stepping back, and it does not put a private inbox on a public page that
// scrapers read.
//
// Inbound is a Cloudflare Email Routing worker (deploy/email-worker/worker.js)
// that forwards to both organizers, so neither personal address appears here.
export const organizers = {
  group: 'Sumter County Citizens for Transparency',
  email: 'contact@scc4t.com',
  blurb: 'This site is maintained by two local volunteers. Email us if you spot an error, have documents to share, or want to help out.',
  // Names as they appear on the group's own event flyer.
  people: [
    {name: 'Kirk Lyman-Barner', role: 'Organizer'},
    {name: 'Kevin Dowling', role: 'Organizer'},
  ],
  // What the group will and will not do with a message. Stated plainly because
  // the people most worth hearing from are the ones with the most to lose.
  privacy: 'Your message comes straight to our volunteer inbox. We will always ask your permission before posting your name or anything you send.',
};

// --- The two governing bodies ------------------------------------------------
// Each body is the unit a reader acts on: the roster, the one address and phone
// that always work, when it meets, and how to get on the agenda.

export const bodies = [
  {
    id: 'county',
    name: 'Sumter County Board of Commissioners',
    short: 'Sumter County',
    // Why a resident would write to this body rather than the other one.
    jurisdiction: 'Unincorporated Sumter County, which covers everything outside the Americus city limits. The commissioners vote on county zoning, permitting, and the moratorium for county land.',
    address: '500 West Lamar Street, Suite 100, Americus, GA 31709',
    mailing: 'P.O. Box 295, Americus, GA 31709',
    phone: '(229) 928-4500',
    fax: '(229) 928-4503',
    website: 'https://www.sumtercountyga.us/',
    websiteLabel: 'sumtercountyga.us',
    hours: 'Monday–Friday, 8:00 a.m.–5:00 p.m.',
    meetings: [
      'Work session: second Tuesday of the month, 6:00 p.m.',
      'Regular board meeting: third Tuesday of the month, 6:00 p.m.',
    ],
    meetingPlace: 'Both at 500 West Lamar Street. The county states all meetings are open to the public and offers Zoom attendance.',
    agendas: {href: 'https://www.sumtercountyga.us/agendacenter', label: 'County Agenda Center'},
    roster: [
      {seat: 'District 1', name: 'Clay Jones', email: 'cjones@sumtercountyga.us'},
      {seat: 'District 2', name: 'Mark Waddell', email: 'mwaddell@sumtercountyga.us'},
      {seat: 'District 3', name: 'Jim Reid', email: 'jreid@sumtercountyga.us'},
      {seat: 'District 4', name: 'David Baldwin', note: 'Chairman', email: 'dbaldwin@sumtercountyga.us'},
      {seat: 'District 5', name: 'Jessie Smith', email: 'jsmith@sumtercountyga.us'},
    ],
    source: 'Sumter County elected officials and contact information sheet',
    current: 'Current as of May 2025',
  },
  {
    id: 'city',
    name: 'Mayor and City Council of the City of Americus',
    short: 'City of Americus',
    jurisdiction: 'Inside the Americus city limits. The city council votes on city zoning rules and on adopting the moratorium for the city.',
    address: 'City Hall, 101 West Lamar Street, Americus, GA 31709',
    phone: '(229) 924-4411',
    altPhone: 'City Hall: (229) 924-3650',
    website: 'https://www.americusga.gov/',
    websiteLabel: 'americusga.gov',
    hours: 'Monday–Friday, 8:00 a.m.–5:00 p.m.',
    meetings: ['Regular monthly meeting of the Mayor and City Council. Double-check the city calendar for the current date and time before heading over.'],
    meetingPlace: 'Council meetings have been held at the Russell Thomas Jr. Public Safety Building, Lee Street.',
    roster: [
      {seat: 'Mayor', name: 'Travis Rush', email: 'trush@americusga.gov'},
      {seat: 'District 1', name: 'Dr. Terence J. Clemons', email: 'tclemons@americusga.gov'},
      {seat: 'District 2', name: 'Nelson Brown', email: 'nbrown@americusga.gov'},
      {seat: 'District 3', name: 'Kristopher “Kris” Bowden', email: 'kbowden@americusga.gov'},
      {seat: 'District 4', name: 'Frank Ceresoli', email: 'FCeresoli@americusga.gov'},
      {seat: 'District 5', name: 'Kelvin Pless', email: 'kpless@americusga.gov'},
      {seat: 'District 6', name: 'Daryl Dowdell', email: 'ddowdell@americusga.gov'},
    ],
    source: 'City of Americus elected officials and contact information sheet',
    current: 'Current as of May 2025',
  },
];

// --- Speaking at a meeting ---------------------------------------------------
// The city publishes these rules; they are reproduced rather than paraphrased,
// because a resident who plans for five minutes and gets three has lost the
// point they came to make.
export const publicComment = {
  body: 'City of Americus',
  title: 'Speaking at a regular monthly City Council meeting',
  rules: [
    'You may address the mayor and council on a matter of public concern for no more than five minutes.',
    'The total number of speakers at a meeting is limited to five.',
    'Call the City Clerk, Sierra Harvey, at 229-924-4411 ext. 244 on the day of the meeting, or sign up in person at the Council Chambers before it starts.',
    'A sign-up sheet is available 30 minutes before the meeting.',
    'You cannot yield your time to someone else, and you cannot speak beyond five minutes.',
  ],
  note: 'The county commission sets its own rules; call the county clerk at (229) 928-4500 before going if you plan to speak at a county work session or regular meeting.',
  source: {label: 'City of Americus public comment notice', href: 'https://www.americusga.gov/'},
};

// --- How to approach an official --------------------------------------------
// Ordered by how much of a reader's evening each step costs, cheapest first.
export const approach = [
  {
    key: 'write',
    title: 'Send an email',
    time: '15 minutes',
    summary: 'Start with the member for your district and put it in your own words.',
    steps: [
      'Email the commissioner or council member for your district, and copy the chairman or mayor. Mention your district so they know you live there.',
      'State what you are asking for right in the first line (for example, "Please vote for the 18-month data center moratorium"), then include your name and neighborhood or address.',
      'Share one specific concern that hits close to home, like your well water, nearby roads, power bills, or property.',
      'Include a clear question you would like them to answer.',
      'Keep it short, polite, and to the point.',
    ],
    fineprint: 'Keep in mind that emails sent to local officials about city or county business become public records under Georgia law (O.C.G.A. § 50-18-70(b)(2)).',
  },
  {
    key: 'speak',
    title: 'Speak at a meeting',
    time: 'An evening',
    summary: 'City council allows five speakers for five minutes each, so arrive early to sign up.',
    steps: [
      'Check which board is meeting. The city council and county commission meet on separate nights and vote on different areas.',
      'Get there early to sign up. Only five speakers are allowed at city meetings, and the sign-up sheet goes out 30 minutes before the meeting starts.',
      'Write down what you plan to say and time yourself reading it aloud. Five minutes is roughly 600 words.',
      'Bring a printed copy to hand to the clerk so your full remarks go into the meeting record.',
      'Give your name and district before you start.',
    ],
  },
  {
    key: 'ask',
    title: 'Request public records',
    time: 'Three business days',
    summary: 'Ask for the paperwork behind a decision. Agencies have three business days to respond.',
    steps: [
      'Send your request in writing to the agency\'s records custodian. Oral requests are allowed, but only written requests trigger the law\'s enforcement rules (§ 50-18-71(b)(3)).',
      'You do not need to explain why you want the records, and anyone (even outside Georgia) can request them (§ 50-18-71(a)).',
      'The agency has three business days to hand over the records, or to tell you what exists and give a schedule for when you can get them (§ 50-18-71(b)(1)(A)).',
      'Ask for digital files in the format the agency already keeps them in, including email headers and attachments (§ 50-18-71(f)).',
      'If an agency holds anything back, it must cite the exact state law section in writing and still release everything else (§§ 50-18-71(d), 50-18-72(b)).',
    ],
    fineprint: 'The first 15 minutes of staff search time are free, paper copies are usually capped at 10 cents a page, and there is no fee just to look at routine public records like deeds, ordinances, and zoning maps.',
    link: {href: '/records/', label: 'Check our open records log before you file, or add your request →'},
  },
];

// --- What the law entitles a citizen to -------------------------------------
// The high-level version. The full note carries the statute tables, the case
// law, and the verification status of every line.
export const rights = [
  {
    title: 'Public meetings must be open',
    detail: 'Under O.C.G.A. § 50-14-1(b)(1), "all meetings shall be open to the public." That applies to the county commission, the city council, and local boards like planning and zoning.',
  },
  {
    title: 'Records are open unless an exemption applies',
    detail: 'Under O.C.G.A. § 50-18-70(a), public records "should be made available without delay." If an agency wants to withhold something, it has to prove a legal exemption applies.',
  },
  {
    title: 'Three-business-day response deadline',
    detail: 'Agencies have three business days to provide records, or at least list what they have and tell you when you can inspect them (§ 50-18-71(b)(1)(A)).',
  },
  {
    title: 'Contractor and developer records can be public too',
    detail: 'Documents that a private company prepares or holds for a local agency, or while working with officials on a project involving public resources, can count as public records (§ 50-18-70(b)(2); Cent. Atlanta Progress, Inc. v. Baker, 278 Ga. App. 733 (2006)).',
  },
  {
    title: 'You can ask for a meeting agenda',
    detail: 'Under § 50-14-1(e)(1), agencies must share meeting agendas when asked. A quick email is enough.',
  },
  {
    title: 'Where to get help if you are turned down',
    detail: 'The Georgia Attorney General\'s office runs an Open Government Mediation Program for records denials and closed meetings at (404) 656-7298. Keep in mind that any complaint you file becomes a public record and may be shared with the local agency.',
  },
];

// Documents a resident can read for themselves rather than take on trust.
export const documents = [
  {
    href: '/research/georgia-sunshine-laws-6th-edition.pdf',
    label: 'Georgia\'s Sunshine Laws: A Citizen\'s Guide to Open Government',
    detail: 'Sixth edition. The Georgia Attorney General\'s handbook explaining what records and meetings are open, what agencies can withhold, and what to do if they refuse.',
  },
  {
    href: '/research/moratorium-resolution.pdf',
    label: 'The joint moratorium resolution (PDF, 4 pages)',
    detail: 'Draft text of the 18-month moratorium resolution we are asking both the city and county to pass.',
  },
  {
    href: '/research/county-draft-data-center-ordinance-2026-12-07.pdf',
    label: 'The county\'s draft data center ordinance (PDF, 16 pages)',
    detail: 'Dated December 7, 2026 and not adopted. Commissioners voted December 15 to keep reviewing it before sending it to zoning.',
  },
  {
    href: '/doc/records/',
    label: 'How to obtain the records and reach the officials',
    detail: 'Our full reference guide: statute citations, fee limits, common exemptions in development deals, a sample request letter you can copy, and what we have verified so far.',
    internal: true,
  },
];

// --- Markup ------------------------------------------------------------------
// Progressive disclosure is done with <details>, not with script: the page is
// prerendered, so the summaries are readable and every drill-down still opens
// for a reader whose JavaScript never loads, and for the search crawler.

import {escapeHtml} from './content.js';

const mailto = (email) => `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`;

function organizerBlock() {
  const {group, email, blurb, people, privacy} = organizers;
  const names = people.map((person) => `${escapeHtml(person.name)} <small>${escapeHtml(person.role)}</small>`).join('');
  return `<section class="contact-organizers">
    <p class="eyebrow"><span></span> WHO WE ARE</p>
    <h2>${escapeHtml(group)}</h2>
    <p class="contact-blurb">${escapeHtml(blurb)}</p>
    <div class="organizer-names">${names}</div>
    ${email
      ? `<p class="organizer-mail"><b>${mailto(email)}</b></p>`
      : `<p class="organizer-mail pending"><b>We are setting up a group email address.</b><span>Until it is posted here, the easiest way to reach us is at a public meeting.</span></p>`}
    <p class="contact-fineprint">${escapeHtml(privacy)}</p>
  </section>`;
}

function bodyCard(body) {
  const rows = body.roster.map((member) => `<tr>
      <th scope="row">${escapeHtml(member.seat)}</th>
      <td>${escapeHtml(member.name)}${member.note ? ` <em>${escapeHtml(member.note)}</em>` : ''}</td>
      <td>${member.email ? mailto(member.email) : '<span class="unlisted">not published</span>'}</td>
    </tr>`).join('');
  return `<article class="contact-body">
    <header>
      <p class="eyebrow"><span></span> ${escapeHtml(body.short.toUpperCase())}</p>
      <h3>${escapeHtml(body.name)}</h3>
      <p class="body-jurisdiction">${escapeHtml(body.jurisdiction)}</p>
    </header>
    <table class="roster">
      <caption class="visually-hidden">${escapeHtml(body.name)} - members and email addresses</caption>
      <thead><tr><th scope="col">Seat</th><th scope="col">Member</th><th scope="col">Email</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <details class="drill">
      <summary>Office, meetings and agendas</summary>
      <dl>
        <dt>Office</dt><dd>${escapeHtml(body.address)}${body.mailing ? `<br />Mail: ${escapeHtml(body.mailing)}` : ''}</dd>
        <dt>Phone</dt><dd>${escapeHtml(body.phone)}${body.altPhone ? ` · ${escapeHtml(body.altPhone)}` : ''}${body.fax ? ` · fax ${escapeHtml(body.fax)}` : ''}</dd>
        <dt>Hours</dt><dd>${escapeHtml(body.hours)}</dd>
        <dt>Meets</dt><dd>${body.meetings.map((line) => escapeHtml(line)).join('<br />')}<br /><span class="muted">${escapeHtml(body.meetingPlace)}</span></dd>
        <dt>Online</dt><dd><a href="${escapeHtml(body.website)}" target="_blank" rel="noreferrer">${escapeHtml(body.websiteLabel)} ↗</a>${body.agendas ? ` · <a href="${escapeHtml(body.agendas.href)}" target="_blank" rel="noreferrer">${escapeHtml(body.agendas.label)} ↗</a>` : ''}</dd>
      </dl>
    </details>
    <p class="contact-source">${escapeHtml(body.source)} · ${escapeHtml(body.current)}</p>
  </article>`;
}

function approachBlock() {
  const cards = approach.map((step) => `<details class="approach-card drill">
      <summary>
        <span class="approach-time">${escapeHtml(step.time)}</span>
        <b>${escapeHtml(step.title)}</b>
        <span class="approach-summary">${escapeHtml(step.summary)}</span>
      </summary>
      <ol>${step.steps.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ol>
      ${step.link ? `<p class="approach-link"><a href="${escapeHtml(step.link.href)}">${escapeHtml(step.link.label)}</a></p>` : ''}
      ${step.fineprint ? `<p class="contact-fineprint">${escapeHtml(step.fineprint)}</p>` : ''}
    </details>`).join('');
  return `<section class="contact-approach">
    <p class="eyebrow"><span></span> GETTING INVOLVED</p>
    <h2>Ways to weigh in</h2>
    <div class="approach-grid">${cards}</div>
  </section>`;
}

function publicCommentBlock() {
  return `<section class="contact-comment">
    <p class="eyebrow"><span></span> ${escapeHtml(publicComment.body.toUpperCase())}</p>
    <h2>${escapeHtml(publicComment.title)}</h2>
    <ul>${publicComment.rules.map((rule) => `<li>${escapeHtml(rule)}</li>`).join('')}</ul>
    <p class="contact-fineprint">${escapeHtml(publicComment.note)}</p>
  </section>`;
}

function rightsBlock() {
  return `<section class="contact-rights">
    <p class="eyebrow"><span></span> YOUR RIGHTS UNDER GEORGIA LAW</p>
    <h2>What the Open Records and Open Meetings laws cover</h2>
    <p class="lede">Georgia's Sunshine Laws require the city and county to keep meetings open and hand over public records on strict deadlines.</p>
    <div class="rights-grid">${rights.map((right) => `<details class="drill">
        <summary><b>${escapeHtml(right.title)}</b></summary>
        <p>${escapeHtml(right.detail)}</p>
      </details>`).join('')}</div>
  </section>`;
}

function documentsBlock() {
  return `<section class="contact-documents">
    <p class="eyebrow"><span></span> DOCUMENTS &amp; GUIDES</p>
    <ul>${documents.map((doc) => `<li>
        <a href="${escapeHtml(doc.href)}"${doc.internal ? '' : ' target="_blank" rel="noreferrer"'}>${escapeHtml(doc.label)}${doc.internal ? ' →' : ' ↗'}</a>
        <span>${escapeHtml(doc.detail)}</span>
      </li>`).join('')}</ul>
  </section>`;
}

// The whole page below the masthead. app.js wraps it in the topbar and search
// panel; the build drops it straight into the prerendered shell.
export function contactSections() {
  return `<header class="contact-head">
      <p class="eyebrow"><span></span> CONTACT</p>
      <h1>How to reach your officials</h1>
      <p class="lede">Look up your county commissioner or city council member, check meeting rules, and see how to request public records.</p>
    </header>
    ${organizerBlock()}
    <section class="contact-bodies">
      <p class="eyebrow"><span></span> ELECTED OFFICIALS</p>
      <h2>Sumter County and the City of Americus</h2>
      <p class="lede">Write to the board that represents your address, or both if you want the moratorium passed across the county and inside city limits.</p>
      <div class="bodies-grid">${bodies.map((body) => bodyCard(body)).join('')}</div>
    </section>
    ${approachBlock()}
    ${publicCommentBlock()}
    ${rightsBlock()}
    ${documentsBlock()}`;
}
