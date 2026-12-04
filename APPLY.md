# How to apply this update to your repo

Unzip over your project root ("New folder"), letting it overwrite. Then, from the root:

    npm install                         # links the new apps/11-artisangh workspace
    npm run test:unit                   # expect 77 tests passing
    npm run build -w apps/10-pricecheck-gh
    npm run build -w apps/11-artisangh
    npm run test:rules:11               # Firestore emulator (needs Java). NOT run by me, please run it
    npm run test:rules:12               # same, for FarmLink
    npm run test:rules:10               # app 10 rules, same reason

## What is in here
1. packages/ghana-core/src/money.ts + money.test.ts
   Adds `multiplyPesewas`. PriceCheck (app 10) imported it but it never existed, so app 10 failed to
   type-check, one test failed, and it could not build. This is why it had no dist folder.
2. package.json (root) — scripts only; dependencies untouched.
   * Your test:rules:* scripts ran `vitest run <file>` with the default config, which does not include
     *.rules.test.ts files, so they printed "No test files found". They now pass
     `--config vitest.rules.config.ts`.
   * Added test:rules:NN for every app that has a rules test (01-11, 15, 16, 20), plus test:rules:all and build:all.
3. apps/11-artisangh (ArtisanGH) and apps/12-farmlink-ghana (FarmLink Ghana) — new apps in the same structure as your others.

App 10 (PriceCheck) is still uncommitted in your repo. After the commands above pass, commit it.

4. GitHub deployment files: .github/workflows/deploy-pages.yml, scripts/enable-github-pages.mjs, scripts/build-pages.mjs,
   .gitignore (adds site/) and two extra package.json scripts (pages:prepare, pages:build).
   Read GITHUB.md for the step-by-step.
