import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url)); // repo root, from website/build
const docs = [
  'README.md', '01-project-and-unknowns.md', '02-water.md', '03-sound.md',
  '04-air-and-generators.md', '05-electricity-and-resilience.md',
  '06-decision-checklist.md', '07-verification-notes.md', '08-source-desk.md',
  '09-development-agreement.md', '10-liberty-data-centers.md', '11-open-government.md', '12-velocity-trap.md',
  '13-petition-integrity.md', '14-what-can-actually-be-built.md',
];
const required = [
  'website/index.html', 'website/sw.js', 'website/package.json',
  'website/client/app.js', 'website/client/auth.js', 'website/client/auth-config.js',
  'website/client/content.js', 'website/client/petition.js', 'website/client/contacts.js',
  'website/client/privacy.js', 'website/client/org.js', 'website/client/volunteer.js',
  'website/client/editorials.js',
  'website/client/records.js',
  'website/client/map.js', 'website/client/gis-sources.js', 'website/client/install.js',
  'website/client/meetings.js', 'website/client/meetings-data.js',
  'website/client/deck-2026-09-08.js', 'website/client/deck-2026-09-08-muckalee-crayfish.js',
  'website/assets/styles.css', 'website/assets/manifest.webmanifest', 'website/assets/favicon.svg',
  'website/assets/fonts.css', 'website/assets/fonts/newsreader-latin.woff2',
  'website/assets/vendor/leaflet/leaflet.js', 'website/assets/vendor/leaflet/leaflet.css',
  'website/assets/icons/icon-192.png', 'website/assets/icons/icon-512.png',
  'website/assets/icons/preview.png', 'website/assets/icons/seal.svg',
  'website/assets/icons/icon-192-maskable.png', 'website/assets/icons/icon-512-maskable.png',
  'website/assets/icons/icon-180.png',
  'website/server/server.mjs', 'website/build/prerender.mjs',
  'research/moratorium-resolution.pdf', 'research/georgia-sunshine-laws-6th-edition.pdf',
  'research/better-government-2026-08-04.pdf',
  'research/real-data-over-developer-dogma-2026-09-08.pdf',
  'research/muckalee-crayfish-2026-09-08.pdf',
  'research/pda-liberty-development-agreement.pdf',
  'research/petition-signatures-redacted.pdf',
  'research/scc4t-bylaws-2026-10-13.pdf',
  'research/liberty-limited-warranty-deed-2026-07-22.pdf',
  'research/liberty-purchase-agreement-unexecuted.pdf',
  'research/wetlands-determination-2023-02-10.pdf',
  'research/wetland-delineation-map-2023.jpg',
  'research/swett-avenue-retracement-survey-2026-06-02.jpg',
  'research/americus-tech-campus-rendering.jpg',
  'research/pda-minutes-2026-03-09-excerpt.pdf',
  'research/model-ordinance-v6-2026-09-16.pdf',
  'research/county-draft-data-center-ordinance-2026-12-07.pdf',
  'research/ordinance-zoning-data-center-district-signed-2026-10-24.pdf',
  'research/ordinance-chapter-14-data-centers-signed-2026-10-22.pdf',
  ...docs.map((name) => `research/${name}`),
];
const errors = [];
for (const path of required) {
  try {
    const contents = await readFile(`${root}/${path}`, 'utf8');
    if (!contents.trim()) errors.push(`${path} is empty`);
  } catch (error) { errors.push(`${path}: ${error.message}`); }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Checked ${required.length} public-report files.`);
