# Put the apps on GitHub and deploy them to GitHub Pages

Result: https://YOUR-USERNAME.github.io/REPO/ shows a list of all apps, and each app opens at
https://YOUR-USERNAME.github.io/REPO/01-marketmate-gh/ (and so on). Every push to `main` redeploys.

## 1. Prepare the project (once)
    npm install                          # updates package-lock.json (the workflow uses `npm ci`, so commit the lockfile)
    node scripts/enable-github-pages.mjs # patches each app so it works under /REPO/<app>/ ; then run `git diff` to review
    npm run test:unit                    # expect 77 passing

What the script changes in each app: `vite.config.ts` gets a `base` (from VITE_BASE, default "/"), and the
router uses HashRouter only when VITE_ROUTER=hash. On Firebase Hosting or `npm run dev` nothing changes.

## 2. Create the GitHub repository
1. github.com -> New repository. Name it (for example `ghana-apps`). Leave "Add a README", ".gitignore" and "license" UNCHECKED.
2. Free accounts need the repository to be Public for GitHub Pages.

## 3. Push your code
    cd "New folder"                      # your project root
    git status                           # make sure no .env file and no node_modules are listed
    git add -A
    git commit -m "Add ArtisanGH and GitHub Pages deployment"
    git branch -M main
    git remote add origin https://github.com/YOUR-USERNAME/ghana-apps.git
    git push -u origin main

GitHub does not accept account passwords from git. Sign in with the browser prompt (Git Credential Manager on
Windows), GitHub Desktop, `gh auth login`, or a personal access token.

## 4. Turn on Pages
Repository -> Settings -> Pages -> Build and deployment -> Source: **GitHub Actions**.
Then Actions tab -> "Deploy to GitHub Pages" -> Run workflow (it also runs on every push to main).
When both jobs are green, the link appears on the deploy job.

## 5. What you deployed
Demo mode: no Firebase keys are set, so every app runs on sample data stored in the visitor's own browser.
That is right for showing the apps. It is not a live service: people do not see each other's data.

## 6. Going live (real accounts and shared data)
GitHub Pages only hosts files. Firebase Authentication, Firestore and the security rules live in Firebase.
- Each app has its own `firestore.rules`, and one Firebase project has one rule set, so plan **one Firebase project per app**.
- The workflow passes the same VITE_FIREBASE_* variables to every app, so it suits showing ONE app live, not 14.
- For production use Firebase Hosting per app (your existing firebase.json files): `npm run build -w apps/NN-name`
  then `firebase deploy --only hosting,firestore:rules --project YOUR-PROJECT`.
- Whichever host you use, add the domain (YOUR-USERNAME.github.io) under Firebase Authentication -> Settings -> Authorized domains.
- Web API keys in VITE_FIREBASE_* are not secrets; your Firestore rules are what protect the data. Never commit service-account files.

## Common problems
- Blank page, 404 for .js files: the build did not get the base path. Build with `npm run pages:build`, not `npm run build`.
- Workflow fails at `npm ci`: lockfile out of date. Run `npm install` and commit package-lock.json.
- "Get Pages site failed / Not Found": step 4 (Source: GitHub Actions) was not done before the first run.
- Page works on laptop, shows old version on phone: the service worker updates in the background; close and reopen the app once.
