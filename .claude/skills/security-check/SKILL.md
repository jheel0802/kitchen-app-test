---
name: security-check
description: Pre-release security check for the kitchen app. Answers eight questions (secrets in files or git history, where data goes, input shown as text or run as code, error details, external code, Gemini key only in the browser, what publishing makes public, AI changes without approval) with proof for each answer. Use when asked for a security check, a release check, or "is it safe to publish".
---

# Security check before release

Answer each of the eight questions below. **Every answer needs evidence.** Evidence is one of:

- **Search**: the exact command you ran and what it printed (or that it printed nothing).
- **File/line**: a clickable `[file.js:42](src/file.js#L42)` link and the line that proves the point.
- **Manual check**: what you did in the running app (Playwright, headless) and what you saw.

Never write "looks fine", "seems OK" or "no issues" without one of these. If you can't prove an answer, mark it **Unproven** and say what check would prove it. A search that finds nothing counts as evidence only if you show the command, so the reader can see it covered the right files.

Search the whole project, not only the files you expect (`git ls-files` lists the tracked files). Skip `node_modules/`. Don't trust the code comments or `requirements.md` as proof: they say what should happen, the code shows what does.

## Setup

1. Run `git status` and `git log --oneline -5` and note the commit you're checking.
2. For the manual checks, start the app with `npm start` in the background (port 8080) and use headless Playwright with Chrome. Save screenshots of any problem to `bug-screenshots/`. Stop the server you started when you're done.
3. Don't put a real Gemini key anywhere. For checks that need one, use a fake key such as `test-key-123` and intercept requests to `generativelanguage.googleapis.com` with Playwright's `page.route`, so nothing leaves the machine.

## The eight questions

### 1. Any key or password in files or git history?

- Current files: `git grep -nIE 'AIza[0-9A-Za-z_-]{35}|\bsk-[A-Za-z0-9_-]{20,}|\bgh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(password|passwd|secret|api[_-]?key|token)\s*[:=]\s*["'"'"'][^"'"'"'\s]{8,}'`
- Untracked files too (they might be committed next): run the same pattern with `grep -rnIE ... --exclude-dir=node_modules --exclude-dir=.git .`
- All of git history, every branch (including `checkpoint-*`): `git log --all -p | grep -nE '<same pattern>'`, and `git log --all --diff-filter=A --name-only --format= | grep -iE '\.env|secret|credential|key'` for files that were ever added.
- List any `.env` or credentials files: `git ls-files | grep -iE '\.env|credential|secret'`.
- A hit in history is a **Fail** even if a later commit removed it: the key must be revoked, not just deleted.
- Hits in `.claude/hooks/block-secrets.mjs` are the detection patterns themselves; say so instead of skipping them silently.

### 2. Where does the app send data?

- Find every network call: `git grep -nE 'fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|navigator\.share|<form[^>]*action|https?://' -- src index.html sw.js manifest.webmanifest`
- For each call, give the file/line, the destination, and exactly what is sent (body and headers). For Gemini, say whether the key goes in a header or the URL (a URL ends up in logs and history).
- Check the service worker [sw.js](sw.js): what it caches and whether it fetches anything other than the app's own files.
- Manual check: in Playwright, log every request with `page.on('request')` while you use each tab (add a recipe, scan with the fake key, send an assistant message, export). List every host contacted. Anything other than `localhost:8080` and `generativelanguage.googleapis.com` must be explained.

### 3. Is user input shown as text or run as code?

- Find every place HTML is built from strings: `git grep -nE 'innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function|setTimeout\(\s*["'"'"'`]|\.html\(' -- src index.html`
- For each hit, show whether any user, import file or Gemini text reaches it. Fixed markup with no variables is fine; say so with the line.
- Check that user text is shown with `textContent`, `value` or `createTextNode`. Quote the lines for recipe titles, pantry and shopping names, chat messages, Gemini replies, scan results and import data.
- Manual check: add a recipe titled `<img src=x onerror="window.__xss=1">` and a pantry item named `<b>bold</b>`. Also import a backup that contains such names, and send it through the assistant and scan screens via the mocked Gemini reply. Confirm the text shows literally and `window.__xss` stays undefined.

### 4. Do errors expose technical details?

- Find where errors reach the screen: `git grep -nE 'catch|\.message|\.stack|console\.(error|log|warn)|error:' -- src`
- For each place that shows an error, say what the user sees. Stack traces, raw HTTP bodies, request URLs or the key must never be shown or logged. Gemini's own error text: say whether it's shown, and whether it could include the key.
- Manual check: with a mocked Gemini returning 400, 401, 500, bad JSON and a timeout, and with an import file that is broken JSON, record the exact message on screen and anything printed in the console (`page.on('console')`).

### 5. What external code loads, and why?

- `git grep -nE '<script|<link|import .* from|import\(|@import|url\(' -- index.html src styles.css sw.js manifest.webmanifest`
- List every script, style, font and image source. Anything not loaded from the app's own folder (a CDN, analytics, fonts) needs a reason, and should use Subresource Integrity (`integrity=`) if kept.
- Check `package.json` for dependencies. `npm start` runs `http-server` through `npx -y`: note it's a dev tool only and isn't shipped to users.
- Note whether a Content-Security-Policy is set (`git grep -n 'Content-Security-Policy'`). Missing isn't a Fail on its own, but report it.

### 6. Is the Gemini key only in my browser?

- Show where the key is saved and read (the settings code in `src/`), and the storage key name.
- Show it's left out of export: quote the export code, and **manually** export with a fake key set, then search the downloaded file for the key and the storage key name.
- Show it's not in the offline cache: quote what [sw.js](sw.js) caches, and confirm it caches files, not request data.
- Show it's not in any tracked file or in history (reuse question 1's search for the fake key pattern and `AIza`).
- Show it's only sent to `generativelanguage.googleapis.com` (from question 2's request log), and in a header, not the URL.
- Show that "Remove key" really removes it: after removing, read localStorage in Playwright and show it's gone.

### 7. What's public when I publish?

- The site is served from the repo on GitHub Pages, so every tracked file on the published branch is public, and so is the repo itself if it's public. List them: `git ls-files`.
- Flag anything that shouldn't be public: personal data, notes, screenshots (`bug-screenshots/` — tracked or not, see `git status`), `.devcontainer`, `.claude/`, test fixtures with real data.
- Check repo visibility: `gh repo view --json visibility,url` (if `gh` isn't signed in, mark it as a manual check for the user).
- State what is **not** public: user data stays in each visitor's localStorage. Prove it with the storage line in [src/app.js](src/app.js) and question 2's request log.
- Check the git author email on commits that will be public: `git log --all --format='%ae' | sort -u`. Report only whether it's a private address or a GitHub noreply address; don't print the address in the report.

### 8. Can AI change data without approval?

- For the Assistant ([src/assistant.js](src/assistant.js)) and Scan ([src/scan.js](src/scan.js)): list every tool Gemini can call and show, with file/line, which of them only read or propose and which write to the store.
- Trace every write to pantry, recipes or shopping in those files (`git grep -nE 'store\.|\.add\(|\.update\(|\.remove\(|save|setItem' -- src/assistant.js src/scan.js`) and show each is reached only from the Approve button handler in [src/app.js](src/app.js).
- Check an unknown tool name or bad arguments from Gemini changes nothing.
- Manual check: with mocked Gemini replies, (a) send "I made pancakes" and confirm storage is unchanged before Approve, (b) tap Cancel and confirm it's still unchanged, (c) scan and confirm the same. Compare `localStorage` before and after in Playwright.
- Cite the existing tests that cover this (`git grep -nE 'approv|cancel' tests`) and run them with `npm test`. Report the pass/fail count.

## Report

Give the report in this shape, in the order of the questions:

```
## Security check — <commit sha>, <date>

| # | Question | Result | Short answer |
|---|----------|--------|--------------|
| 1 | Keys or passwords in files or history | Pass / Fail / Unproven | ... |
...

### 1. Keys or passwords in files or history — Pass
Answer: one or two plain sentences.
Evidence:
- Search: `<command>` → no matches (searched N tracked files, M commits on K branches)
- File/line: [file.js:42](src/file.js#L42) — `<the line>`
- Manual check: what you did → what you saw
Fix (if Fail or Unproven): what to change, smallest change first.
```

End with a list of the **Fail** and **Unproven** items, most serious first, and whether it's safe to release. Don't fix anything during the check; ask first, and offer to log each Fail as a bug.
