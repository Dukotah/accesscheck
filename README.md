# AccessCheck

**Select your site type, tick which components you have, and choose your compliance level — get a focused, filterable WCAG 2.2 checklist for exactly your project, not a 78-item wall of jargon.**

**Live demo: https://dukotah.github.io/accesscheck/**

The full WCAG 2.2 spec has 78+ success criteria. That is overwhelming when all you need to know is what applies to *your* e-commerce checkout or *your* blog. Generic PDF checklists are either too long (every criterion) or too short (missing critical items) — and none of them filter to your actual components. With ADA litigation in the US and the EU's European Accessibility Act (EAA) now enforced, "we didn't know that rule applied" is an expensive answer.

AccessCheck generates a contextual checklist tailored to what you're actually building.

## Features

- **3-step builder** — pick a site type (e-commerce, SaaS, blog, government, marketing), tick the components you use (forms, images, video, tables, modals, carousels, custom ARIA widgets, PDFs…), choose Level A or AA.
- **Only what applies** — the criteria list is filtered by site type + your components + your target level. No irrelevant noise.
- **Plain-English, not spec-speak** — each item has a one-line description, concrete *how to test* guidance, and a *common failure* example.
- **WCAG 2.2** — includes the new 2.2 criteria (Focus Not Obscured, Dragging Movements, Target Size, Consistent Help, Redundant Entry, Accessible Authentication). 4.1.1 Parsing is correctly omitted (removed in 2.2).
- **Filter & search** — narrow by keyword or by level right in the results.
- **Export** — download as **CSV** (for spreadsheets / audit trackers) or **Markdown task list** (paste straight into a GitHub issue or PR), or copy Markdown to the clipboard.
- **100% client-side** — no signup, no tracking, no upload. Runs entirely in your browser. No build step, no dependencies.

## How it works

- `src/criteria.js` — the WCAG 2.2 Level A + AA database. Every criterion is tagged with the component types and site types it applies to, plus plain description / test / failure copy.
- `src/select.js` — pure filtering logic: `buildChecklist`, `buildGroupedChecklist`, `summarize`, and the `toCsv` / `toMarkdown` exporters.
- `src/app.js` — the only file that touches the DOM. It imports the pure modules and renders the UI.
- `index.html` + `styles/main.css` — the single-page app.

Because all the logic lives in dependency-free ES modules with zero browser globals, the same code that powers the site runs under Node for the test suite.

```js
import { buildChecklist, toCsv } from './src/select.js';

const profile = {
  siteType: 'ecommerce',
  level: 'AA',
  components: ['forms', 'images', 'modals', 'carousels'],
};

const items = buildChecklist(profile); // filtered, sorted criteria
const csv = toCsv(profile);            // ready to download
```

## Run tests locally

```bash
node --test
```

## License

MIT © 2026 Dukotah
