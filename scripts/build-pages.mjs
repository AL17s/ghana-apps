// Builds every app for GitHub Pages and assembles one site in ./site
//   VITE_BASE and VITE_ROUTER are set per app. Firebase keys, if any, come from the environment.
//   node scripts/build-pages.mjs [repoName]
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const CATEGORY = {
  '01': 'Money & Business',
  '02': 'Getting Around',
  '03': 'Money & Business',
  '04': 'Home & Health',
  '05': 'Civic & Government',
  '06': 'Home & Health',
  '07': 'Civic & Government',
  '08': 'Civic & Government',
  '09': 'Work & Learning',
  '10': 'Markets & Farming',
  '11': 'Work & Learning',
  '12': 'Markets & Farming',
  '13': 'Civic & Government',
  '14': 'Work & Learning',
  '15': 'Money & Business',
  '16': 'Money & Business',
  '17': 'Money & Business',
  '18': 'Civic & Government',
  '19': 'Getting Around',
  '20': 'Money & Business',
};

const pick = (src, key) => {
  const m = src.match(new RegExp(`\\b${key}:\\s*(['"\`])([\\s\\S]*?)\\1`));
  return m ? m[2].replace(/\s+/g, ' ').trim() : '';
};

const repo = process.argv[2] || (process.env.GITHUB_REPOSITORY || '').split('/')[1] || '';
const root = repo ? `/${repo}` : '';
const apps = readdirSync('apps', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

rmSync('site', { recursive: true, force: true });
mkdirSync('site', { recursive: true });

const cards = [];
for (const app of apps) {
  console.log(`\n=== building ${app}`);
  execSync(`npm run build --workspace=apps/${app}`, {
    stdio: 'inherit',
    env: { ...process.env, VITE_BASE: `${root}/${app}/`, VITE_ROUTER: 'hash' }
  });
  cpSync(join('apps', app, 'dist'), join('site', app), { recursive: true });
  const src = readFileSync(join('apps', app, 'vite.config.ts'), 'utf8');
  const num = app.slice(0, 2);
  cards.push({
    id: app,
    num,
    name: pick(src, 'name') || app,
    short: pick(src, 'short_name') || pick(src, 'name') || app,
    description: pick(src, 'description'),
    theme: pick(src, 'theme_color') || '#0b6b3a',
    icon: existsSync(join('apps', app, 'dist', 'icon.svg')) ? `${app}/icon.svg` : null,
    category: CATEGORY[num] || 'Other',
  });
}

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const json = JSON.stringify(cards).replace(/</g, '\\u003c');
const links = cards.map((c) => `<a href="${c.id}/">${esc(c.name)}</a>`).join('\n');
const html = readFileSync('launcher/index.html', 'utf8')
  .replace('<!--GHANA_APPS_DATA-->', `<script>window.GHANA_APPS=${json};</script>`)
  .replace('<!--GHANA_APPS_LINKS-->', links);
writeFileSync('site/index.html', html);
cpSync('launcher/desktop.css', 'site/desktop.css');
cpSync('launcher/desktop.js', 'site/desktop.js');
writeFileSync('site/apps.json', JSON.stringify(cards, null, 2));
writeFileSync('site/.nojekyll', ''); // serve folders and files exactly as built
console.log(`\nSite ready in ./site with ${cards.length} apps (base "${root}/").`);
