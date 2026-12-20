# SemiTec Foundation – handoff for continuing development (December 2026)

Owner: Arman Manukyan, Director, SemiTec Foundation (semiconductor education and community in Armenia).

## Repositories (GitHub org: SemiTecFoundation)

| Repo | What | Live |
|---|---|---|
| `semitec-visit-page` (public) | The website semitec.org. Plain HTML/CSS/JS, no build step | GitHub Pages from `main` → https://semitec.org (deploys in 1–5 min) |
| `semitec-erp` | The foundation's ERP (Node). It also serves the site at `/visit/` and gives it data: events, Open Tables, applications | erp.semitec.org |

Branches in `semitec-visit-page`:
- `main` is live.
- `main-menu` is the longstanding work branch. Start a release branch from the current `main`.
- Work on a branch and merge to `main` only when Arman asks.

## Folders on Arman's Mac (`~/…/Foundation/`)

- `Platform/VisitPage`: git checkout of semitec-visit-page.
- `Platform/ERP`: the ERP. `start.command` runs it at http://localhost:4010, and the site with real demo data is at http://localhost:4010/visit/.
- `Presentations/foundation-expo`: the self-running expo presentation.
- `Platform/LearningApp`: the SemiTec Academy desktop learning app (separate project).

## Site code map (semitec-visit-page)

- **`index.html`:** loads `css/base.css`, `css/read.css`, `css/home.css` and the scripts with `?v=mmNN` cache tags. Bump the tag after every JS/CSS change. It also holds the inline **loading animation** (`#ld`).
- **`content.js`:** all texts in English and Armenian.
  - `SITE_CONTENT` holds sections, pages and people.
  - `ui` strings are `[en, hy]` pairs. Every new text needs both languages.
- **`js/core.js`:** state, language switch, ERP fetch (`ST.erp`), routing helpers.
- **`js/mode-read.js`:** the main file. It contains:
  - the top menu and its wide hover panels;
  - the dedicated pages (About, Directions, Events, Community, Transparency, Get involved, Support) and the `#join/<choice>` form;
  - the first screen (two signposts);
  - the opening animation's player (13 steps, choose a person first, auto-play, speed, the skip question).
- **`js/bridge.js`:** the opening drawing (canvas): people, labs, conferences, the cameras per step (`CAMS_PH` is for phones).
- **`js/story.js`:** places the opening's text cards. On phones the whole text shows under the steps and scrolls in place; there is no "Read more".
- **`js/chipmap.js`, `js/chiplayout.js`:** the chip map, i.e. the site drawn as a chip; each module is a page. It has small, middle and full-screen modes, drag and zoom.
- **More detail:** [December changes and PR history](CHANGELOG.md), `README.md` and `EDITING.md`.

**Useful URL switches:**
- `?layout=classic`: the old layout.
- `?loader=1` / `?loader=0`: force or hide the loading animation.
- `?erp=http://localhost:4010`: use a local ERP.

## Website behavior

- **Loading animation:** "Semiconductor Technology" folds into "SemiTec Foundation", then flies into the header logo.
  - It plays on every load of the main page and when the logo is clicked.
  - It does not play on sub-page addresses (`#about`, `#join/...`).
- **First screen:** the bilingual mission with Get involved, Support SemiTec, Explore our directions and the story action.
- **Opening animation:**
  - It plays by itself after choosing a path: student, researcher, engineer or organisation.
  - Its controls are step buttons, ‹ ›, speed, and a skip question when scrolling past early.
  - It ends on the chip map with a title over it.
- **Menu:** the item for the open page is underlined, found by the page path. Every link in a hover panel closes the panel.

## How Arman likes to work

- **New designs:** show a mockup first (desktop 1440 px and phone 390 px), wait for approval, then build.
- **Precise bug lists:** fix them directly.
- **Merging:** merge to `main` only when asked.
- **Testing:** check every change on phone width and desktop, in English and Armenian.
- **Design:**
  - No numbering in designs.
  - No plain rounded-rectangle cards; the site uses chip-style details (thin top traces, square pads).
- **Content:**
  - No copyrighted photos.
  - No "we will publish…" placeholder texts.
- **Never commit:** `.env`, `data/` or keys.
- **ERP:** never run demo seeding (`seed:demo`) on the production ERP.

## Open ideas / not done

- The loading animation is English only, because the site always starts in English. An Armenian line under the mark was designed but not built.
- The opening's phone cameras per step (`CAMS_PH` in `bridge.js`) may need more tuning for other steps after looking on real phones.
