# Kitchen app: rules for Claude

This is a small app for my recipes and pantry list. I'm not a developer, so explain every plan in plain language before you change anything.

1. Read requirements.md before planning. Build only what's in it. New ideas go on its Later list, not into the code.
2. Plain HTML, CSS and JavaScript only. No frameworks, no build step, and no new packages unless I agree to a reason.
3. Data stays on the device, in the browser's storage. Nothing is sent anywhere unless requirements.md says so.
4. Never put keys, passwords or real personal data in any file. Use sample data.
5. Tests come from the acceptance criteria in requirements.md. Never change a test to make code pass. Tell me instead.
6. One change at a time. After each change, run the tests and tell me exactly what to try in the browser.
7. Ask before any command that deletes files or changes git history.
8. Messages the app shows are short and plain, with no technical details.
9. Keep files small: one file per job in src/.
10. If you're not sure what I want, ask me one question at a time.
