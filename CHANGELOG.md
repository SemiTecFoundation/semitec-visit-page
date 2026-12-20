# SemiTec website changes

## December 2026 homepage and public pages

- The approved light homepage is part of the static website. `index.html` loads `css/home.css` after `css/read.css`. The hero keeps the bilingual mission and gives Get involved and Support clear actions. The homepage hero fills the first viewport. The header highlights the current section, including About while Directions is open. Directions keeps the `#directions` address and sits under About in both menus.
- The opening story uses `js/mode-read.js` for the player, `js/bridge.js` for the canvas and `js/story.js` for the text. The role picker advances immediately. Playback has a fixed pause control, speed choices, a per-step progress bar and previous/next controls on mobile. The skip dialog resumes watching when dismissed outside the dialog. The title is “From knowledge to next-level specialists.”
- The homepage explains the five directions with an entrance animation. SemiTec Academy comes before the labs. The homepage shows upcoming events and reads its impact metrics from the ERP. The Get involved and Write to us sections use the existing application and contact flows.
- `#events` starts with upcoming events and aligns the featured event with the next-events list on desktop. Past cards and the series carousel link to details. `#events/upcoming` includes search and a volunteer-openings filter. The introductory Events and Community diagrams animate automatically on entry. A year-only event can appear before the exact date is known, accept applications by role and collect date notifications.
- Community links to separate ERP-backed Open Group and Research Group directories. Each has a preview, detail page and join action. Member names and organisations follow their ERP publication permissions. Community and its Volunteers page have separate illustrations. The open volunteer roles shown on the Volunteers and Support pages use the same events feed. The volunteer application can also select a role in place at `#join/volunteer`; a selected event and role are kept in the address and included in the application.
- Four generated Community illustrations are in `assets/community/`. Website copy is in English/Armenian pairs in `content.js`. Public ERP calls and their local override are in `js/core.js`.

## Earlier pull requests

- [Website #39](https://github.com/SemiTecFoundation/semitec-visit-page/pull/39) added group pages, volunteer opportunities, and event registration shortcuts. [ERP #13](https://github.com/SemiTecFoundation/semitec-erp/pull/13) added Research Groups and public group profiles with publication controls.
- [Website #34](https://github.com/SemiTecFoundation/semitec-visit-page/pull/34) introduced the dedicated menu pages, chip map, and automatic opening story. [#35](https://github.com/SemiTecFoundation/semitec-visit-page/pull/35) added homepage signposts and navigation fixes. [#36](https://github.com/SemiTecFoundation/semitec-visit-page/pull/36) showed full story text on phones. [#37](https://github.com/SemiTecFoundation/semitec-visit-page/pull/37) and [#38](https://github.com/SemiTecFoundation/semitec-visit-page/pull/38) added and refined the loading animation.

## Working on the release

- Use `Platform/ERP/start.command` on Arman's Mac and open `http://127.0.0.1:4010/visit/?loader=0` for the website with local ERP data. This release incorporates the design formerly reviewed on port 4011.
- Check both languages at desktop width 1440 px and phone width 390 px. Verify the homepage actions, story playback, About → Directions, series carousel, open group and research group details, and the volunteer role picker. Bump the relevant query-string asset version when changing CSS or JS.
- The website reads public events, series, groups, roles and impact from the ERP. The matching ERP release is needed for the new impact and event application features. The example series added during review exist in the local demo database.
