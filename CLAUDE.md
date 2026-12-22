# SENTINEL

The README explains the site, the rules it follows and how to run it. Keep the CSP rule in mind: no inline scripts or `onclick=`.
Every game change goes through `core.js` (`apply`), and needs a test in `test/core.test.js`. Run `npm test`.

## UI/UX skills

Taste, a11y, bans, voice, and icon library for this project live in `.ux-profile.md`.
Run `setup-ui-ux-skills` again only to change those defaults.
Before UI or microcopy work, read `.ux-profile.md`, then the matching domain skill (page-patterns, viewports, forms, surfaces, loaders, empty-states, copy, motion).
Before creating a new page, read `page-patterns` and name the pattern. Do not write page markup until the pattern is named.
Layouts must pass `viewports` at 1280px and 1920px: the site runs on PC only, so the 375px check does not apply here.
Before finishing UI, run `ux-audit`.
