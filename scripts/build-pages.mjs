// Builds every app for GitHub Pages and assembles one site in ./site
//   VITE_BASE and VITE_ROUTER are set per app. Firebase keys, if any, come from the environment.
//   node scripts/build-pages.mjs [repoName]
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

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
  const m = readFileSync(join('apps', app, 'vite.config.ts'), 'utf8').match(/name: '([^']+)'/);
  cards.push({ app, name: m ? m[1] : app });
}

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
writeFileSync(
  'site/index.html',
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ghana Apps</title>
<style>body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#05070c;color:#e6e8ec}main{max-width:720px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:1.4rem;letter-spacing:.12em;text-transform:uppercase}a{display:block;padding:14px 16px;margin:0 0 10px;border:1px solid rgba(255,255,255,.14);border-radius:8px;color:#fff;text-decoration:none}
a:hover{border-color:#f2b91d}small{display:block;color:#9aa0ab}</style></head><body><main>
<h1>Ghana Apps</h1><p>Open an app, then add it to your home screen from your browser menu.</p>
${cards.map((c) => `<a href="${c.app}/">${esc(c.name)}<small>${c.app}</small></a>`).join('\n')}
</main></body></html>`
);
writeFileSync('site/.nojekyll', ''); // serve folders and files exactly as built
console.log(`\nSite ready in ./site with ${cards.length} apps (base "${root}/").`);
