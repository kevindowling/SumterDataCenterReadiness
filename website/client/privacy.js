// What the desk collects, who sees it, and what a reader can do about it.
// Shared by the browser (app.js) and the build (prerender.mjs), so like
// contacts.js it must stay free of DOM and Node globals.
//
// Every row here describes something the code actually does. When a feature
// changes what it stores or who it sends data to, this file changes in the same
// commit, and `effective` moves with it: a policy that describes last year's
// site is worse than none, because the reader believes it.

import {escapeHtml} from './content.js';
import {organizers} from './contacts.js';

export const effective = {iso: '2026-11-02', label: 'November 2, 2026'};

// One row per thing a person can do that leaves data behind.
export const collected = [
  {
    activity: 'Reading the site',
    what: 'Nothing. You do not need an account to read, and we do not run analytics, ads, or tracking cookies.',
    who: 'GitHub Pages hosts the site and logs standard server requests (including your IP address) like any web host. Your browser also contacts the map and video providers listed below when you use those features.',
  },
  {
    activity: 'Signing the petition online',
    what: 'Your name, email, city, state, ZIP, and an optional comment. To help catch automated spam, we also store a keyed hash of your network prefix (never your full IP address), a hash of your browser user-agent string, and the Cloudflare anti-bot result.',
    who: 'Organizers. Your name, town, and comment are shown publicly only if you check the box asking to be listed; your signature counts either way. Your email and ZIP are never posted online. When we turn in the petition, the full list (including contact details) goes to the Americus City Council or City Clerk and the Sumter County Board of Commissioners or County Clerk.',
  },
  {
    activity: 'Signing a paper petition sheet',
    what: 'Whatever you write on the sheet: name, signature, street address, town, and ZIP.',
    who: 'We scan and post the paper sheets with street addresses blacked out, leaving names, signatures, towns, and ZIPs visible so anyone can verify the paper tally. The unredacted paper sheets go to the same city and county officials as the online list.',
  },
  {
    activity: 'Creating an account',
    what: 'Sign-in is handled through Auth0. Our database stores your display name and an account ID. Your email address is shown to you when you are signed in, but we do not save it in our database.',
    who: 'Auth0 stores your login credentials and email under its own privacy policy. Your display name appears beside anything you post on the site.',
  },
  {
    activity: 'Posting on the message board',
    what: 'Your post text, display name, and timestamp.',
    who: 'Other signed-in members. If you or a moderator removes a post, it disappears from the board though a copy stays in the database; email us if you want it permanently erased.',
  },
  {
    activity: 'Answering the stance survey',
    what: 'The option you pick, linked to your account.',
    who: 'Organizers. Individual responses are never published, though we may share overall totals.',
  },
  {
    activity: `Emailing ${organizers.email}`,
    what: 'Your email address and message.',
    who: 'Cloudflare forwards messages to the two volunteer organizers. We will always ask before publishing your name or anything you wrote.',
  },
  {
    activity: 'Signing up to volunteer',
    what: 'Your name, email, optional phone number, the boxes you checked, any note you wrote, and the Cloudflare anti-bot result.',
    who: `Organizers only. Sign-ups are emailed to ${organizers.email} and listed on an organizer-only page. They are never published, and we only email you to follow up personally.`,
  },
  {
    activity: 'Writing an editorial (group writers only)',
    what: 'The headline, byline, body text, your account ID, and save timestamps.',
    who: 'Once published, the byline and article are public. Drafts are visible only to other group writers. Your account ID is never shown.',
  },
  {
    activity: 'Logging an open-records request',
    what: 'Your name, the agency and custodian, what you requested, sent and response dates, any denial citation, and any files you upload.',
    who: 'Your name and request details are public so neighbors can see what has already been asked for instead of filing duplicates. Uploaded files go into a private Google Drive folder managed by organizers so personal details can be redacted before anything is posted. The original upload is deleted once the redacted copy is published or if an organizer decides it cannot be posted.',
  },
];

// Services that receive data, and why. The VPS and database hosts are left
// generic: naming the provider tells a reader nothing they can act on, and
// both only ever hold what the rows above already describe.
export const services = [
  {name: 'GitHub Pages', role: 'Hosts the public site.'},
  {name: 'A rented server and a managed database', role: 'Runs the login features, petition, message board, survey, open-records log, editorials, and volunteer sign-ups.'},
  {name: 'Auth0', role: 'Handles user accounts and sign-in (loaded via jsDelivr).'},
  {name: 'Cloudflare', role: 'Forwards email sent to our address and runs the anti-bot check on the petition and volunteer forms.'},
  {name: 'Resend', role: 'Sends petition confirmation emails and forwards volunteer sign-ups to organizers.'},
  {name: 'OpenStreetMap, Esri, USGS, and the county\'s GIS service', role: 'Provides map tiles and GIS layers. Your browser loads map tiles directly, and falls back to their servers if our cached copy of a layer is unavailable. Addresses entered in the map search bar are sent to OpenStreetMap\'s Nominatim service.'},
  {name: 'YouTube', role: 'Plays meeting videos through youtube-nocookie.com, and only loads when you click play.'},
  {name: 'Google Drive', role: 'Holds uploaded open-records files privately until organizers redact and publish them.'},
];

// What sits in your own browser. None of it is sent anywhere by the desk.
export const onDevice = [
  'A local offline copy of the site\'s pages and map layers so you can still read them without a connection.',
  'Whether you dismissed the "install this app" prompt.',
  'Your Auth0 sign-in session while you are logged in.',
];

export const rights = [
  {title: 'Withdraw a petition signature', detail: 'Click the withdrawal link in your confirmation email to remove your signature from all published totals right away.'},
  {title: 'See, fix, or delete your information', detail: `Email ${organizers.email} and we will tell you what we have on file and update or delete it. Note that if a petition list has already been delivered to city or county officials, it is part of their official record and we cannot pull it back.`},
  {title: 'Close your account', detail: `Email ${organizers.email}. We will remove your profile, survey answer, and posts, and delete your Auth0 login.`},
];

const mailto = (email) => `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`;

const collectedTable = () => `<table class="roster privacy-table">
    <caption class="visually-hidden">What the site collects, and who sees it</caption>
    <thead><tr><th scope="col">When you</th><th scope="col">What we keep</th><th scope="col">Who sees it</th></tr></thead>
    <tbody>${collected.map((row) => `<tr><th scope="row">${escapeHtml(row.activity)}</th><td data-label="What we keep">${escapeHtml(row.what)}</td><td data-label="Who sees it">${escapeHtml(row.who)}</td></tr>`).join('')}</tbody>
  </table>`;

export function privacySections() {
  return `<header class="contact-head">
      <p class="eyebrow"><span></span> PRIVACY</p>
      <h1>What information this site collects</h1>
      <p class="lede">${escapeHtml(organizers.group)} is a local volunteer group. We do not sell data, run ads, or use analytics, and nothing submitted here is shared with any developer. Here is everything the site collects and where it goes.</p>
      <p class="contact-source">Effective ${escapeHtml(effective.label)}</p>
    </header>

    <section>
      <p class="eyebrow"><span></span> WHAT WE COLLECT</p>
      <h2>Information you submit</h2>
      ${collectedTable()}
    </section>

    <section>
      <p class="eyebrow"><span></span> THIRD-PARTY SERVICES</p>
      <h2>Tools that help run the site</h2>
      <table class="roster privacy-table">
        <caption class="visually-hidden">Services that receive data</caption>
        <tbody>${services.map((service) => `<tr><th scope="row">${escapeHtml(service.name)}</th><td>${escapeHtml(service.role)}</td></tr>`).join('')}</tbody>
      </table>
      <p class="contact-fineprint">Each service has its own privacy policy. We share data with local officials only when delivering the petition as explained above, or if required by law.</p>
    </section>

    <section>
      <p class="eyebrow"><span></span> IN YOUR BROWSER</p>
      <h2>What is saved on your device</h2>
      <ul class="privacy-list">${onDevice.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
      <p class="contact-fineprint">Clearing this site's data in your browser removes all of it.</p>
    </section>

    <section>
      <p class="eyebrow"><span></span> YOUR CHOICES</p>
      <h2>How to update or remove your data</h2>
      <dl class="privacy-rights">${rights.map((right) => `<dt>${escapeHtml(right.title)}</dt><dd>${escapeHtml(right.detail)}</dd>`).join('')}</dl>
    </section>

    <section>
      <p class="eyebrow"><span></span> OTHER DETAILS</p>
      <h2>Children, policy updates, and questions</h2>
      <p>This site is not intended for children under 13, and we do not knowingly collect information from them.</p>
      <p>If what we collect changes, we will update this page and change the effective date at the top.</p>
      <p>Questions? Email ${mailto(organizers.email)}.</p>
    </section>`;
}
