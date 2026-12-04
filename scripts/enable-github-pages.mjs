// One-time, safe to re-run. Makes every app buildable under a sub-path such as
// https://USER.github.io/REPO/01-marketmate-gh/ without changing how it behaves on Firebase Hosting.
//
//   node scripts/enable-github-pages.mjs
//
// Then review the changes with `git diff` and commit them.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const apps = readdirSync('apps', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
let changed = 0;

for (const app of apps) {
  // ---- vite.config.ts: base path + PWA start_url / scope / icon follow it ----
  const vcPath = join('apps', app, 'vite.config.ts');
  if (existsSync(vcPath)) {
    let s = readFileSync(vcPath, 'utf8');
    const before = s;
    if (!s.includes('VITE_BASE')) {
      s = s.replace(/export default defineConfig\(\{/, "const base = process.env.VITE_BASE ?? '/';\n\nexport default defineConfig({\n  base,");
      s = s.replace(/start_url: '\/'/, 'start_url: base').replace(/scope: '\/'/, 'scope: base');
      s = s.replace(/src: '\/icon\.svg'/, 'src: `${base}icon.svg`');
    }
    if (s !== before) { writeFileSync(vcPath, s); changed++; console.log('vite.config.ts  ', app); }
  }

  // ---- App.tsx or main.tsx: hash routing when VITE_ROUTER=hash (GitHub Pages cannot rewrite routes) ----
  for (const file of ['App.tsx', 'main.tsx']) {
  const appPath = join('apps', app, 'src', file);
  if (existsSync(appPath)) {
    let s = readFileSync(appPath, 'utf8');
    if (s.includes('BrowserRouter') && !s.includes('VITE_ROUTER')) {
      // 1. import HashRouter next to BrowserRouter (first occurrence is the import)
      s = s.replace(/\bBrowserRouter\b/, 'BrowserRouter, HashRouter');
      // 2. use <Router> in JSX
      s = s.replace(/<BrowserRouter>/g, '<Router>').replace(/<\/BrowserRouter>/g, '</Router>');
      // 3. declare Router after the last top-level import, before the first top-level code
      const lines = s.split('\n');
      const firstCode = lines.findIndex((l) => /^(const|let|function|export|type|interface|enum|class|async|ReactDOM|createRoot)\b/.test(l));
      if (firstCode < 0 || !s.includes('<Router>')) {
        console.error('!! could not patch', appPath, '- edit by hand: use HashRouter when import.meta.env.VITE_ROUTER === "hash".');
      } else {
        let at = firstCode;
        while (at > 0 && lines[at - 1].trim() === '') at--;
        lines.splice(at, 0, '', "const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;");
        writeFileSync(appPath, lines.join('\n'));
        changed++; console.log(file.padEnd(16), app);
      }
    }
  }
  }
}
console.log(changed ? `Done. ${changed} files changed.` : 'Nothing to change (already enabled).');
