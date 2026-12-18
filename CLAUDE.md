# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

1. Read `requirements.md` before building or changing a feature. It is the source of truth for behavior; don't restate or override it here.
2. Use its "Should work" and "Wrong input" scenarios as the test cases.
3. `npm test` runs the tests and `npm start` serves the app on port 8080 (open it from the Codespace Ports tab). Keep these script names; `CHECKPOINTS.md` relies on them.
4. Keep it a static site with no build server dependency, so it deploys to GitHub Pages as is.
5. Implement the shared rules (unique case-insensitive names, no empty names, confirm before delete) once and reuse them across recipes, pantry and shopping.
6. Validate an import file completely before writing any data.
7. When changing cached files, bump the service worker version so the update installs on the next online visit.
8. Node 22 and Playwright with Chrome are preinstalled in the devcontainer; use Playwright for browser tests.
9. `checkpoint-*` branches hold the finished app per course stage. Don't swap one in unless asked, and follow the save-and-tag steps in `CHECKPOINTS.md` first.
10. Never store API keys (such as the Gemini key in checkpoint 4) anywhere but the user's browser.
