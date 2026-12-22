/* ==========================================================================
   2D view — "Read". A long page built from SITE_CONTENT, with the
   interactive chip map docked beside it.
   Scroll → position 0…8 → map camera, signal trace, section reveals.
   Reveal maths: JS writes --enter / --exit / --prog on each section and the
   CSS derives every staggered animation from them (see css/read.css).
   ========================================================================== */
(function () {
  const ST = window.ST, sections = SITE_CONTENT.sections, LAST = sections.length - 1;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const ANCHOR = .4;

  const R = ST.modes['2d'] = {};
  let main, intro, outro, map, on = false, raf = 0, last = 0, dockShown = 0;
  let tops = [], target = 0, smooth = 0, index = -1, openPath = null, cache = new WeakMap();

  /* ---------- markup ---------- */
  function title(text) {
    let w = 0;
    return text.split('\n').map(line => line.split(' ').map(word => `<span class="w" style="--w:${w++}"><span>${ST.esc(word)}</span></span>`).join(' ')).join('<br>');
  }
  function media(node) {
    const m = SITE_CONTENT.media[node.media]; if (!m) return '';
    return `<figure class="sec-media"><button type="button" data-media="${node.media}" data-media-title="${ST.esc(ST.pick(node.label || node.title))}">
      <span class="sm-frame"><img src="${m.src}" alt="${ST.esc(ST.pick(m.alt))}" loading="lazy" decoding="async"></span>
      <figcaption><span class="sm-kicker">${ST.esc(ST.text('mediaType'))}</span><strong>${ST.esc(ST.pick(m.title))}</strong><span class="sm-view">${ST.esc(ST.text('viewImage'))} ↗</span></figcaption>
    </button></figure>`;
  }
  /* outside links (e.g. SemiTec Academy): open in a new tab */
  const linksHTML = (links, cls) => (links || []).length ? `<p class="${cls}">${links.map(l => l.href[0] === '#' ? `<a href="${ST.esc(l.href)}">${ST.esc(ST.pick(l.label))} →</a>` : `<a href="${ST.esc(l.href)}" target="_blank" rel="noopener">${ST.esc(ST.pick(l.label))} ↗</a>`).join('')}</p>` : '';
  /* a row of product cards inside a path (e.g. SemiTec Academy): picture, title, short text and links */
  const showcaseHTML = (list, key) => (list || []).length ? `<div class="pc-show${list.length > 3 ? ' is-many' : ''}" style="--n:${list.length === 4 ? 2 : Math.min(list.length, 3)}" data-show-key="${key}">${list.map((it, k) => {
    const m = SITE_CONTENT.media[it.media];
    return `<article class="pc-show-card" style="--k:${k}" data-show="${k}" id="show-${key.replace('/', '-')}-${it.id}">
      ${m ? `<div class="psc-img"><img src="${ST.esc(m.src)}" alt="${ST.esc(ST.pick(m.alt))}" loading="lazy" decoding="async"></div>` : ''}
      <div class="psc-body"><strong>${ST.esc(ST.pick(it.title))}</strong><p>${ST.esc(ST.pick(it.intro))}</p>
      ${linksHTML(it.links, 'psc-links')}<button type="button" class="psc-more">${ST.esc(ST.text('showMore'))} ↗</button></div></article>`;
  }).join('')}</div>` : '';
  /* paths: one row per path that appears as the page scrolls; "More" opens the path in the side panel */
  function pathRows(s, kids) {
    return `<div class="paths rows"><p class="paths-label">${ST.esc(ST.text('pathsLabel'))}</p>
      <div class="path-rows">${kids.map((k, c) => `<button type="button" class="pr-row" id="row-${s.id}-${k.id}" data-open-path="${s.id}/${k.id}" style="--c:${c}">
        <span class="pr-n">${ST.pad(c + 1)}</span>
        <span class="pr-body"><strong>${ST.esc(ST.pick(k.title))}</strong>${/^Nothing has been published/.test((k.intro || [''])[0]) ? `<span class="xs-badge is-plan">${ST.esc(ST.text('soonBadge'))}</span>` : `<span>${ST.esc(ST.pick(k.intro))}</span>`}</span>
        <span class="pr-actions">${k.deck ? `<span class="pr-watch" role="button" tabindex="0" data-deck="${ST.esc(k.deck)}"><span class="deck-play" aria-hidden="true"></span>${ST.esc(ST.text('deckShort'))}</span>` : ''}<span class="pr-more">${ST.esc(ST.text('showMoreShort'))} <i aria-hidden="true">→</i></span></span>
      </button>`).join('')}</div></div>`;
  }
  /* each row fades in when it reaches the screen; rows that arrive together follow one another */
  let rowIO = null;
  function revealRows() {
    if (rowIO) rowIO.disconnect();
    const rows = $$('.pr-row, .rv, .xs-rv, .direction-stage');
    if (MENU_ON) rows.push(...$$('#read-sections .sec-head'));
    if (!('IntersectionObserver' in window) || ST.state.reduced) {
      rows.forEach(row => row.classList.add('is-in'));
      return;
    }
    rowIO = new IntersectionObserver(entries => {
      let k = 0;
      entries.filter(e => e.isIntersecting).forEach(({ target, intersectionRatio }) => {
        if (target.matches('.ev2-ring, .cm-net') && intersectionRatio < .15) return;
        const row = target.closest('.evx-looks') || target;
        row.style.setProperty('--d', (Math.min(k++, 3) * .055) + 's');
        row.classList.add('is-in');
        rowIO.unobserve(target);
      });
    }, { rootMargin: '0px 0px -3% 0px', threshold: [0, .15] });
    rows.forEach(row => {
      if (row.classList.contains('direction-stage')) row.classList.add('direction-stage-animate');
      if (row.classList.contains('sec-head')) row.classList.add('section-reveal');
      rowIO.observe(row);
    });
  }

  /* ---------- 01 About: the path, the mission word by word, the vision as four connected fields ---------- */
  /* ---------- 01 About: belief, path, presentation, mission, vision — each its own readable block ---------- */
  const IC = {   // small line icons (24 × 24)
    q: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.6M12 17h.01"/>',
    book: '<path d="M3 5h6a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H3Z"/><path d="M21 5h-6a3 3 0 0 0-3 3v12a2.5 2.5 0 0 1 2.5-2.5H21Z"/>',
    board: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M6 8h1M6 16h1M17 8h1M17 16h1"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    factory: '<path d="M3 21V10l6 4V10l6 4V5h6v16Z"/><path d="M7 18h2M12 18h2M17 18h2"/>'
  };
  const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  // highlight the key words of a sentence (lists in ui.missionKeys / ui.visionKeys, "|"-separated)
  function marks(text, keys) {
    let h = ST.esc(text);
    (keys || '').split('|').filter(Boolean).forEach(k => {
      const i = h.toLowerCase().indexOf(k.toLowerCase());
      if (i >= 0) h = h.slice(0, i) + '<mark>' + h.slice(i, i + k.length) + '</mark>' + h.slice(i + k.length);
    });
    return h;
  }
  const sentences = t => (t || '').split(/(?<=[.։])\s+/).filter(Boolean);
  // the Mission and Vision cards of About; also shown in the side panel (3D: their boards along the road open them)
  function mvHTML(s, card, which) {
    if (!card) return '';
    const T = ST.text, E = ST.esc, P = ST.pick, mission = card, vision = card;
    const head = (n, label) => `<p class="ab-kick"><span>${n}</span>${E(label)}</p>`;
    const fields = [['book', 'visionEdu'], ['flask', 'visionSci'], ['chip', 'visionTech'], ['factory', 'visionInd']];
    return which === 'mission' ? `<section class="ab-card ab-mission rv" id="show-${s.id}-${mission.id}" aria-labelledby="ab-m">
        <div class="ab-lead">${head('C', P(mission.title)).replace('<p class="ab-kick">', '<p class="ab-kick" id="ab-m">')}
        <p class="ab-quote">${marks(P(mission.intro), T('missionKeys'))}</p></div>
        <p class="ab-sub">${E(T('missionList'))}</p>
        <ol class="ab-five">${[1, 2, 3, 4, 5].map(n => `<li style="--k:${n}"><b>${n}</b><div><strong>${E(T('m' + n))}</strong><span>${E(T('m' + n + 't'))}</span></div></li>`).join('')}</ol>
      </section>` : `<section class="ab-card ab-vision rv" id="show-${s.id}-${vision.id}" aria-labelledby="ab-v">
        <div class="ab-lead">${head('D', P(vision.title)).replace('<p class="ab-kick">', '<p class="ab-kick" id="ab-v">')}
        <p class="ab-quote">${marks(P(vision.intro), T('visionKeys'))}</p></div>
        <p class="ab-sub">${E(T('visionFields'))}</p>
        <div class="ab-fields">${fields.map(([ic, k], i) => `<div class="ab-field" style="--k:${i}">${icon(ic)}<strong>${E(T(k))}</strong><span>${E(T(k + 'T'))}</span></div>`).join('')}
<span class="ab-people" aria-hidden="true">${E(T('visionPeople'))}</span></div>
      </section>`;
  }
  /* the people we bring together, picked out in the text itself (instead of a second list of them) */
  const WHO = { en: ['school pupils', 'university students', 'educators', 'engineers', 'researchers', 'academic institutions', 'technology companies'],
    hy: ['աշակերտներին', 'ուսանողներին', 'դասախոսներին', 'ճարտարագետներին', 'հետազոտողներին', 'համալսարաններին', 'տեխնոլոգիական ընկերություններին'] };
  const whoMarks = html => (WHO[ST.state.lang === 'hy' || (document.documentElement.lang || '').startsWith('hy') ? 'hy' : 'en']).reduce((h, w, i) =>
    h.replace(new RegExp('(^|[^\\p{L}])(' + w + ')(?![\\p{L}])', 'iu'), '$1<mark class="ab-hl" style="--hk:' + i + '">$2</mark>'), html);
  function aboutHTML(s, opts = {}) {
    const T = ST.text, E = ST.esc, P = ST.pick, cards = s.showcase || [];
    const mission = cards.find(c => c.id === 'mission') || cards[0], vision = cards.find(c => c.id === 'vision') || cards[1];
    const texts = (s.text || []).map(P).filter(Boolean);
    const belief = sentences(texts[0]), pathText = texts[1] || '';
    const head = (n, label) => `<p class="ab-kick"><span>${n}</span>${E(label)}</p>`;
    const steps = [['q', 1], ['book', 2], ['board', 3], ['bulb', 4]];
    const fields = [['book', 'visionEdu'], ['flask', 'visionSci'], ['chip', 'visionTech'], ['factory', 'visionInd']];
    return `<div class="about-x">
      ${texts[0] ? `<div class="ab-block rv">
        ${head('A', T('aboutBelieve'))}
        <p class="ab-state">${E(belief[0] || '')}</p>
        ${belief.length > 1 ? `<p class="ab-body">${whoMarks(E(belief.slice(1).join(' ')))}</p>` : ''}
      </div>` : ''}
      <div class="ab-block rv">
        ${head('B', T('aboutPath'))}
        ${pathText ? `<p class="ab-body">${E(pathText)}</p>` : ''}
        <ol class="ab-steps">${steps.map(([ic, n], i) => `<li style="--k:${i}"><span class="ab-si">${icon(ic)}</span>
          <div><strong><em>0${n}</em>${E(T('aboutStep' + n))}</strong><span>${E(T('aboutStep' + n + 't'))}</span></div></li>`).join('')}</ol>
      </div>
      ${s.deck ? `<button type="button" class="ab-watch rv" data-deck="${E(s.deck)}">
        <canvas class="ab-thumb" width="360" height="250" aria-hidden="true"></canvas>
        <span class="ab-wt"><span class="ab-wplay" aria-hidden="true"></span><span><strong>${E(T('aboutWatchTitle'))}</strong><small>${E(T('aboutWatchMeta'))}</small></span></span>
      </button>` : ''}
      ${opts.noMV ? '' : `<div class="ab-mv">${mvHTML(s, mission, 'mission') + mvHTML(s, vision, 'vision')}</div>`}
    </div>`;
  }
  // the presentation card shows the Aragats mark, drawn once with the deck's colours
  function aboutThumb() {
    if (!window.Aragats) return;
    document.querySelectorAll('.ab-thumb:not([data-done])').forEach(cv => {
      Aragats.create(cv, { theme: 'dark', fixed: true, labels: () => ['', '', '', ''] }).draw(cv.closest('#initiatives') ? 9.6 : Aragats.END);
      cv.dataset.done = '1';
    });
  }
  /* ---------- 03–09 in the 2D view: the same readable blocks as About (kicker, statement, cards) ---------- */
  Object.assign(IC, {
    lab: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><rect x="9" y="7" width="6" height="6" rx="1"/>',
    doc: '<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9Z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
    stage: '<path d="M3 20h18M5 20v-6h14v6"/><circle cx="12" cy="7" r="3"/><path d="M8 14a4 4 0 0 1 8 0"/>',
    tool: '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17v3h3l5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5Z"/>',
    meet: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 20a5 5 0 0 1 10 0M11 20a5 5 0 0 1 10 0"/>',
    cap: '<path d="M2 9l10-5 10 5-10 5Z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    teach: '<rect x="3" y="4" width="18" height="11" rx="1"/><path d="M7 20l3-5M17 20l-3-5M7 8h6M7 11h9"/>',
    building: '<path d="M4 21V5l8-2v18M12 8h8v13M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2M2 21h20"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z"/><path d="m9 12 2 2 4-4"/>',
    hand: '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9a1.5 1.5 0 0 1 3 0v4a8 8 0 0 1-8 8h-.5A6.5 6.5 0 0 1 5 17l-2-4a1.5 1.5 0 0 1 2.6-1.5L7 13"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4Z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/>'
  });
  const kick = (n, label) => `<p class="ab-kick"><span>${n}</span>${ST.esc(label)}</p>`;
  const statusOf = it => { const en = (Array.isArray(it) ? it[0] : it) || ''; return /running/i.test(en) ? 'is-run' : /planned/i.test(en) ? 'is-plan' : /prepar/i.test(en) ? 'is-prep' : ''; };
  // a status line "Status: running" becomes a coloured badge; other lines stay facts
  function statusBadges(items) {
    const P = ST.pick, E = ST.esc;
    return (items || []).filter(statusOf).map(it => {
      const t = P(it), i = t.search(/[:։՝]/), label = t.slice(0, i), val = t.slice(i + 1).trim();
      return `<span class="xs-badge ${statusOf(it)}">${/^status|^կարգավիճակ/i.test(label) ? '' : `${E(label)}: `}${E(val)}</span>`;
    }).join('');
  }
  const facts = items => (items || []).filter(it => !statusOf(it)).map(it => `<li>${ST.esc(ST.pick(it))}</li>`).join('');
  // cards that open a path in the side panel; they keep the row ids so the chip map can find them
  function pathCards(s, kids, icons, cls, extra) {
    return `<div class="xs-cards ${cls || ''}">${kids.map((k, c) => `<button type="button" class="xs-card xs-rv" id="row-${s.id}-${k.id}" data-open-path="${s.id}/${k.id}" style="--c:${c}">
      <span class="xs-ic">${icon(icons[c % icons.length])}</span>
      <span class="xs-cb"><strong>${ST.esc(ST.pick(k.title))}</strong><span>${ST.esc(ST.pick(k.intro))}</span>${extra ? extra(k) : ''}</span>
      <span class="xs-go" aria-hidden="true">→</span></button>`).join('')}</div>`;
  }
  const watchCard = (deck, title, meta) => `<button type="button" class="ab-watch rv" data-deck="${ST.esc(deck)}">
      <canvas class="ab-thumb" width="360" height="250" aria-hidden="true"></canvas>
      <span class="ab-wt"><span class="ab-wplay" aria-hidden="true"></span><span><strong>${ST.esc(title)}</strong><small>${ST.esc(meta)}</small></span></span></button>`;

  /* 03 Directions: the gap and its bridge, the five directions, the full presentation */
  const DIR_ICONS = { academy: 'book', labs: 'lab', projects: 'doc', hackathons: 'trophy', meetings: 'mic' };
  function dirHTML(s) {
    const T = ST.text, E = ST.esc, P = ST.pick;
    const children = s.children || [];
    const order = { academy: 0, labs: 1 };
    const kids = MENU_ON ? children.slice().sort((a, b) => (order[a.id] ?? 2) - (order[b.id] ?? 2)) : children;
    return `<div class="about-x">
      <div class="ab-block rv xs-gap xw">
        <h3 class="ab-kick">${E(T('dirGapHead'))}</h3>
        <div class="xw-head"><p class="xw-lead">${E(T('whyLead'))}</p>${MENU_ON ? '' : `<p class="xw-text">${E(T('whyText'))}</p>`}</div>
        <div class="direction-journey">
          <p class="direction-end"><b>${E(T('whyFrom'))}</b><span>${E(T('whyFromS'))}</span></p>
          <ol class="direction-stages" role="list">
            ${['book', 'lab', 'doc', 'trophy', 'mic'].map((ic, i) => `<li class="direction-stage" style="--stage:${i}">
              <span class="direction-node">${icon(ic)}</span>
              <div class="direction-stage-copy"><strong>${E(T('why' + (i + 1)))}</strong>
                <p>${E(T('why' + (i + 1) + 't'))}</p></div></li>`).join('')}
          </ol>
          <p class="direction-end direction-to"><b>${E(T('whyTo'))}</b><span>${E(T('whyToS'))}</span></p>
        </div>
      </div>
      <div class="ab-block rv">
        <h3 class="ab-kick">${E(T('dirFive'))}</h3>
        <div class="xs-dirs">${kids.map((k, c) => `<article class="xs-dir xs-rv" id="row-${s.id}-${k.id}" style="--c:${c}">
          <button type="button" class="xs-dir-main" data-open-path="${s.id}/${k.id}">
            <span class="xs-ic">${icon(DIR_ICONS[k.id] || 'chip')}<em>${c + 1}</em></span>
            <span class="xs-cb"><span class="xs-badges">${statusBadges(k.items)}</span><strong>${E(P(k.title))}</strong><span>${E(P(k.intro))}</span>
              ${facts(k.items) ? `<ul class="xs-facts">${facts(k.items)}</ul>` : ''}</span></button>
          <span class="xs-dir-act">${k.deck ? `<span class="pr-watch" role="button" tabindex="0" data-deck="${E(k.deck)}"><span class="deck-play" aria-hidden="true"></span>${E(T('deckShort'))}</span>` : ''}
            <button type="button" class="xs-more" data-open-path="${s.id}/${k.id}">${E(T('showMoreShort'))} →</button></span>
        </article>`).join('')}</div>
      </div>
      ${s.deck ? watchCard(s.deck, T('dirWatchTitle'), T('dirWatchMeta')) : ''}
    </div>`;
  }

  function impactResultsHTML() {
    const T = ST.text, E = ST.esc, P = ST.pick;
    const metrics = ST.erp.impact;
    const number = new Intl.NumberFormat(ST.state.lang, { maximumFractionDigits: 20 });
    return metrics ? `<section class="impact-results rv" aria-label="${E(T('imB'))}">
        <h3 class="ab-kick">${E(T('imB'))}</h3>
        ${metrics.length ? `<dl class="impact-metrics">${metrics.map(({ title, value }) => `<div class="impact-metric">
          <dt>${E(P(title))}</dt><dd>${number.format(value)}</dd></div>`).join('')}</dl>`
          : `<p class="impact-empty">${E(T('imNoResults'))}</p>`}
      </section>` : '';
  }

  /* 05 Impact: what we want to change and the published figures */
  function impactHTML() {
    const T = ST.text, E = ST.esc;
    return `<div class="about-x">
      <div class="ab-block rv">
        ${kick('A', T('imA'))}
        <div class="xs-grid2">${[['book', 1], ['lab', 2], ['flask', 3], ['cap', 4]].map(([ic, n], i) => `<div class="xs-tile" style="--k:${i}">${icon(ic)}<strong>${E(T('out' + n))}</strong><span>${E(T('out' + n + 't'))}</span></div>`).join('')}</div>
      </div>
      ${impactResultsHTML()}
    </div>`;
  }

  /* 06 Community: who SemiTec is for, partnership, the people behind it */
  const AUD_ICONS = ['cap', 'gear', 'teach', 'flask', 'building', 'globe'];
  function peopleHTML(s) {
    const T = ST.text, E = ST.esc, P = ST.pick, part = (s.showcase || [])[0];
    const aud = (s.items || []).map(P).map(t => { const i = t.search(/[:։]/); return i > 0 ? [t.slice(0, i), t.slice(i + 1).trim()] : [t, '']; });
    return `<div class="about-x">
      ${aud.length ? `<div class="ab-block rv">
        ${kick('A', T('cmA'))}
        <div class="xs-grid2">${aud.map(([a, b], i) => `<div class="xs-tile" style="--k:${i}">${icon(AUD_ICONS[i % AUD_ICONS.length])}<strong>${E(a)}</strong><span>${E(b)}</span></div>`).join('')}</div>
      </div>` : ''}
      ${part ? `<section class="ab-card rv xs-callout">
        ${kick('B', P(part.eyebrow) || T('cmB'))}
        <p class="ab-state">${E(P(part.title))}</p><p class="ab-body">${E(P(part.intro))}</p>
        <a class="xs-btn" href="#support/partner">${E(T('cmPartnerBtn'))} →</a>
      </section>` : ''}
      <p class="ab-kick xs-kick-only"><span>C</span>${E(T('cmC'))}</p>
    </div>${communityHTML(s, aud)}`;
  }
  /* Community on desktop: the six groups as one network around SemiTec (a list when the chip map is on),
     partnerships on a gold band, and the people behind SemiTec as one line of names until they are published */
  const AUD_COL = ['#2f7b80', '#8b2c10', '#b08a45', '#4a6b8a', '#17262c', '#4f7a4a'];
  const AUD_POS = [[28, 16], [28, 50], [28, 84], [72, 16], [72, 50], [72, 84]];
  /* the people behind SemiTec: half rings around it, from the founders at the centre to the wider community at the
     edge; a ring is dashed until its names are published, and each ring (or its name) opens its page */
  const RING = { r0: 96, dr: 62 };
  function ringsHTML(s, kids, soon) {
    const E = ST.esc, P = ST.pick, n = kids.length, R = RING.r0 + RING.dr * (n - 1), W = 2 * R + 40, by = R + 20, H = by + 20, cx = W / 2;
    const arc = r => `M ${cx - r} ${by} A ${r} ${r} 0 0 1 ${cx + r} ${by}`;
    const rings = kids.map((k, i) => { const r = RING.r0 + RING.dr * i, c = SUB_COL.people[i % 6];
      return `<g class="cm-ring${soon(k) ? ' is-soon' : ''}" data-ring="${i}" data-open-path="${s.id}/${k.id}" style="--c:${c};--k:${i}"><path class="cm-ra" d="${arc(r)}"/><path class="cm-rh" d="${arc(r)}"/></g>`; }).join('');
    const labels = kids.map((k, i) => { const r = RING.r0 + RING.dr * i;
      return `<button type="button" class="cm-rl" data-ring="${i}" id="row-${s.id}-${k.id}" data-open-path="${s.id}/${k.id}" style="--c:${SUB_COL.people[i % 6]};--k:${i};top:${((by - r) / H * 100).toFixed(2)}%">${E(P(k.title))}</button>`; }).join('');
    return `<div class="cm-rings" style="aspect-ratio:${W}/${H}">
      <svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><line class="cm-rb" x1="0" y1="${by}" x2="${W}" y2="${by}"/>${rings}
        <path class="cm-rc" d="M ${cx - 58} ${by} A 58 58 0 0 1 ${cx + 58} ${by} Z"/><text class="cm-rct" x="${cx}" y="${by - 14}">SemiTec</text></svg>${labels}</div>`;
  }
  /* Governance in short: founders, Board, Director side by side (no hierarchy drawn); each opens the governance sub-page */
  const ORG_COL = ['#2f7b80', '#4a6b8a', '#b08a45', '#8b2c10'];
  /* Community introduces both programmes with the same layout and actions. */
  function communityGroupOverview(s, id) {
    const T = ST.text, E = ST.esc, P = ST.pick, group = (s.children || []).find(row => row.id === id);
    if (!group) return '';
    const research = id === 'research-groups';
    const steps = research ? ['rgCommunityQuestion', 'rgCommunityMeet', 'rgCommunityProject', 'rgCommunityFollow'].map(T) : (group.items || []).map(P);
    const path = [s.id, id];
    const image = research ? 'research-groups' : 'open-groups';
    return `<section class="cm-otb rv" aria-labelledby="community-${E(id)}">
      <div class="cm-otl">
        <h3 class="cm-oth" id="community-${E(id)}">${E(P(group.title))}</h3>
        <p class="cm-group-lead">${E(research ? T('rgCommunityLead') : P(group.intro))}</p>
        <p class="cm-otp">${E(T(research ? 'rgCommunityText' : 'otText'))}</p>
        <div class="cm-otbtn">
          <a class="cm-btn" href="${joinHash(research ? 'research' : 'table')}">${E(T(research ? 'rgApply' : 'otApply'))}</a>
          ${A(`path:${path.join('/')}`, ST.pageHash(path), 'cm-more', E(T(research ? 'rgExplore' : 'otMore')))}
        </div>
      </div>
      <figure class="cm-group-art">
        <img src="assets/community/${image}-illustration.jpg" width="1080" height="720" loading="lazy" decoding="async"
          alt="${E(T(research ? 'cmResearchImageAlt' : 'cmOpenImageAlt'))}">
        <figcaption>${E(T('cmIllustration'))}</figcaption>
      </figure>
      <div class="cm-ots">${steps.map((t, i) => {
        const split = t.search(/[:։․]/);
        return `<p style="--c:${ORG_COL[i % ORG_COL.length]};--k:${i}"><b>${E(split > 0 ? t.slice(0, split) : t)}</b>${split > 0 ? `<span>${E(t.slice(split + 1).trim())}</span>` : ''}</p>`;
      }).join('')}</div>
    </section>`;
  }
  function communityHTML(s, aud) {
    const T = ST.text, E = ST.esc;
    const lines = aud.map((a, i) => {
      const [x, y] = AUD_POS[i % 6];
      return `<line class="cm-ln" data-i="${i}" x1="50" y1="50" x2="${x}" y2="${y}"
        style="--c:${AUD_COL[i % 6]};--k:${i}" vector-effect="non-scaling-stroke"></line>`;
    }).join('');
    return `<div class="cm">
      ${aud.length ? `<div class="cm-who">
        <h2 class="cm-who-title">${E(T('cmA'))}</h2>
        <div class="cm-net rv">
          <svg class="cm-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
          <div class="cm-core" aria-hidden="true"><b>SemiTec</b><span>${E(T('cmNet'))}</span></div>
          <ul class="cm-groups">${aud.map(([a, b], i) => { const [x, y] = AUD_POS[i % 6];
            return `<li class="cm-g${i < 3 ? ' is-l' : ' is-r'}" data-i="${i}" style="--x:${x}%;--y:${y}%;--c:${AUD_COL[i % 6]};--k:${i}">
              <span class="cm-dot" aria-hidden="true">${icon(AUD_ICONS[i % AUD_ICONS.length])}</span>
              <span class="cm-txt"><strong>${E(a)}</strong><span>${E(b)}</span></span></li>`; }).join('')}</ul>
        </div>
      </div>` : ''}
      ${communityGroupOverview(s, 'open-table')}
      ${communityGroupOverview(s, 'research-groups')}
      <section class="cm-vol rv">
        <img class="cm-vol-art" src="assets/community/volunteer-card-illustration.jpg" width="432" height="432"
          loading="lazy" decoding="async" alt="${E(T('volCardImageAlt'))}">
        <div class="cm-vol-copy"><h3>${E(T('cmVolunteerTitle'))}</h3><p>${E(T('volLine'))}</p>
          <a class="cm-more" href="#community/volunteers">${E(T('volExplore'))}</a></div>
        <a class="cm-btn" href="#join/volunteer">${E(T('volBtn'))}</a>
      </section>
    </div>`;
  }

  /* 07 Transparency: three principles and the documents that will be published */
  function trustHTML(s) {
    const T = ST.text, E = ST.esc, P = ST.pick;
    const docs = ((s.children || []).find(k => k.id === 'reports') || {}).items || [];
    return `<div class="about-x">
      <div class="ab-block rv">
        ${kick('A', T('trA'))}
        <div class="xs-grid3">${[['eye', 1], ['chart', 2], ['shield', 3]].map(([ic, n], i) => `<div class="xs-tile" style="--k:${i}">${icon(ic)}<strong>${E(T('tr' + n))}</strong><span>${E(T('tr' + n + 't'))}</span></div>`).join('')}</div>
      </div>
      ${docs.length ? `<div class="ab-block rv">
        ${kick('B', T('trB'))}
        <ul class="xs-docs">${docs.map((d, i) => `<li style="--k:${i}">${icon('doc')}<span>${E(P(d))}</span><em>${E(T('trPending'))}</em></li>`).join('')}</ul>
      </div>` : ''}
      <p class="ab-kick xs-kick-only"><span>C</span>${E(T('trC'))}</p>
    </div>`;
  }

  /* 08 Support: the ways to support, and a clear note on payments */
  function giveHTML(s) {
    const T = ST.text, E = ST.esc, P = ST.pick;
    const note = (s.text || []).map(P).filter(Boolean)[0];
    return `<div class="about-x">
      <div class="ab-block rv">
        ${kick('A', T('gvA'))}
        ${pathCards(s, s.children || [], ['users', 'box', 'star', 'coin'], 'xs-two', () => '')}
        ${note ? `<p class="xs-note">${icon('shield')}${E(note)}</p>` : ''}
      </div>
      <p class="ab-kick xs-kick-only"><span>B</span>${E(T('gvB'))}</p>
    </div>`;
  }

  /* 09 Get involved: choose who you are */
  function joinHTML(s) {
    const T = ST.text;
    return `<div class="about-x">
      <div class="ab-block rv">
        ${kick('A', T('jnA'))}
        ${pathCards(s, s.children || [], ['cap', 'gear', 'flask', 'building', 'heart', 'bulb', 'mail'], 'xs-two')}
      </div>
      <div class="ab-block rv">
        ${kick('B', ST.pick(SITE_CONTENT.feeds['opportunities-feed'].title))}
        <div class="xs-empty">${icon('clock')}<p>${ST.esc(ST.pick(SITE_CONTENT.feeds['opportunities-feed'].intro))}</p></div>
      </div>
      <p class="ab-kick xs-kick-only"><span>C</span>${ST.esc(T('jnB'))}</p>
    </div>`;
  }
  const SECX = { purpose: aboutHTML, focus: symbolHTML, initiatives: dirHTML, impact: impactHTML, people: peopleHTML, transparency: trustHTML, donate: giveHTML, support: joinHTML };
  const OWN_ROWS = { initiatives: 1, donate: 1, support: 1 };      // their paths are already cards above
  const OWN_TEXT = { purpose: 1, donate: 1, initiatives: 1, transparency: 1 };      // their text and presentation are part of the blocks
  /* ---------- the 2D main page (all widths): Transparency, Support and Get involved are short, and link to their sub-pages.
     The 3D reading card keeps the blocks above (ST.secHTML). ---------- */
  const TR_COL = ['#2f7b80', '#4a6b8a', '#8b2c10', '#b08a45'];
  function trust2D(s) {
    const T = ST.text, E = ST.esc, P = ST.pick, kids = s.children || [];
    return `<div class="tm">
      <div class="tm-words rv">${[['#2f7b80', 1], ['#4a6b8a', 2], ['#b08a45', 3]].map(([c, n], i) => `<p class="tm-w" style="--c:${c};--k:${i}"><b>${E(T('tr' + n))}.</b><span>${E(T('tr' + n + 't'))}</span></p>`).join('')}</div>
      <div class="tm-read rv"><p class="tm-eb">${E(T('tmRead'))} ${E(P(s.label))}</p>
        <div class="tm-links">${kids.map((k, i) => `<button type="button" class="tm-l" id="row-${s.id}-${k.id}" data-open-path="${s.id}/${k.id}" style="--c:${TR_COL[i % 4]};--k:${i}">
          <span class="tm-lb"><span class="tm-lt"><i aria-hidden="true"></i><b>${E(P(k.title))}</b></span><span class="tm-ld">${E(P(k.intro))}</span>
          ${k.id === 'reports' && (k.items || []).length ? `<em class="tm-meta">${(k.items || []).length} ${E(T('tmDocs'))}</em>` : ''}</span>
          <span class="tm-go" aria-hidden="true">→</span></button>`).join('')}</div></div>
    </div>`;
  }
  const SG_COL = ['#2f7b80', '#4a6b8a', '#b08a45', '#8b2c10'];
  function give2D(s) {
    const T = ST.text, E = ST.esc, P = ST.pick, kids = s.children || [], note = (s.text || []).map(P).filter(Boolean)[0];
    return `<div class="sg">
      <div class="sg-ways rv"><p class="sg-eb">${E(T('gvA'))}</p>
        <div class="sg-g">${kids.map((k, i) => { const give = k.id === 'financial';
          return `${give ? `<a class="sg-w is-give" href="#give"` : `<button type="button" class="sg-w"`} id="row-${s.id}-${k.id}"${give ? '' : ` data-open-path="${s.id}/${k.id}"`} style="--c:${SG_COL[i % 4]};--k:${i}">
            <b class="sg-word">${E(T('sgW' + (i + 1)))}.</b><strong>${E(P(k.title))}</strong><span>${E(P(k.intro))}</span><em>${E(give ? T('gvGive') : T('showMoreShort'))} →</em>${give ? '</a>' : '</button>'}`; }).join('')}</div></div>
      <div class="sg-org rv"><div><p class="sg-eb">${E(T('sgOrgH'))}</p><p class="sg-ot">${E(T('sgOrgT'))}</p><p class="sg-on">${E(T('sgOrgN'))}</p></div>
        <div class="sg-ob"><a class="cm-btn" href="#join/partner">${E(T('gwParA'))} <i aria-hidden="true">→</i></a><a class="sg-out" href="#join/support">${E(T('jkSupport'))} <i aria-hidden="true">→</i></a></div></div>
      <div class="sg-unit rv"><div class="sg-ul"><p class="sg-eb">${E(T('gvB'))}</p><p class="sg-line">${E(T('sgLine'))}</p>
          ${note ? `<p class="sg-note">${icon('shield')}<span>${E(note)}</span></p>` : ''}</div>
        <div class="sg-ur"><a class="sg-give" href="#give">${E(T('sgOnce'))} <i aria-hidden="true">→</i></a><a class="sg-give is-line" href="#give/monthly">${E(T('sgMonthly'))} <i aria-hidden="true">→</i></a></div></div>
    </div>`;
  }
  const WAYS = [
    ['table', 'jkTable', 'gwTable', ['Join an open group', 'Միանալ բաց խմբին'], '#join/table'],
    ['research', 'jkResearch', 'jlResearch', ['Join a research group', 'Միանալ հետազոտական խմբին'], '#join/research'],
    ['volunteer', 'jkVolunteer', 'gwVol', 'gwVolA', '#join/volunteer'],
    ['students', 'gwStu', 'gwStuT', 'gwStuA', ''],
    ['partner', 'jkPartner', 'gwPar', 'gwParA', '#join/partner'],
    ['support', 'jkSupport', 'gwSup', 'gwSupA', '#join/support'],
    ['question', 'jkQuestion', 'gwQ', 'gwQA', '#join/question']
  ];
  function join2D(s) {
    const T = ST.text, E = ST.esc, P = ST.pick, opp = SITE_CONTENT.feeds['opportunities-feed'];
    return `<div class="jg">
      <div class="jg-find rv"><p class="jg-eb">${E(T('gwH'))}</p>
        <div class="jg-ways">${WAYS.map(([id, t, d, a, href], i) => {
          const action = Array.isArray(a) ? P(a) : T(a);
          const labelId = `jg-action-${id}`;
          const trigger = href ? `<a href="${href}"` : `<button type="button" data-open-path="${s.id}/${id}"`;
          return `${trigger} class="jg-w" aria-labelledby="${labelId}" style="--k:${i}">
            <b>${E(T(t))}</b><span>${E(T(d))}</span>
            <span class="jg-action" id="${labelId}">${E(action)}</span>${href ? '</a>' : '</button>'}`;
        }).join('')}</div></div>
      <div class="jg-opp rv"><p class="jg-eb">${E(P(opp.title))}</p><p class="jg-ol"><i aria-hidden="true"></i>${E(P(opp.intro))}</p></div>
      ${formHTML2D()}
    </div>`;
  }
  /* The homepage letter sends as a question once the ERP has answered. */
  function formHTML2D() {
    const T = ST.text, E = ST.esc, live = ST.erp.ok;
    return `<div class="jf rv"><h3 class="jg-eb" id="vp-letter-title">${E(T('jnB'))}</h3>
        <form class="wl" data-as="question" aria-labelledby="vp-letter-title" novalidate>
          <label class="jn-hp" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off"></label>
          <label class="wl-body"><span class="sr-only">${E(T('fMessage'))}</span><textarea name="message" rows="5" placeholder="${E(T('wlBody'))}"></textarea></label>
          <div class="wl-foot"><div class="wl-sign">
              <label><span class="sr-only">${E(T('wlName'))}</span><input name="name" autocomplete="name" placeholder="${E(T('wlName'))}"></label>
              <label><span class="sr-only">${E(T('wlEmail'))}</span><input name="email" type="email" autocomplete="email" placeholder="${E(T('wlEmail'))}"></label>
              <label><span class="sr-only">${E(T('wlOrg'))}</span><input name="organisation" autocomplete="organization" placeholder="${E(T('wlOrg'))}"></label></div>
            <div class="wl-act"><label class="wl-ok"><input type="checkbox" name="consent"><span>${E(T('fConsent'))}</span></label>
              <button type="submit" class="jn-send"${live ? '' : ' disabled'}>${E(T('wlSend'))} <span aria-hidden="true">→</span></button></div></div>
          ${live ? '' : `<p class="jn-note">${E(T('formUnavailable'))}</p>`}<p class="jn-done" hidden>${E(T('jnSent'))}</p>
        </form></div>`;
  }
  const SECX2 = Object.assign({}, SECX, { transparency: trust2D, donate: give2D, support: join2D });
  const NEW2D = { transparency: 1, donate: 1, support: 1 };
  /* the same blocks for the 3D view's reading card (js/mode-signal.js); Our Symbol shows its pillars there,
     because the mountain itself stands beside the road */
  ST.secHTML = s => {
    if (s.id === 'events') return eventsPanel();
    if (s.id === 'purpose') return aboutHTML(s, { noMV: true }).replace(/<\/div>\s*$/, '') + `<div class="ab-block rv xs-mvlinks">${(s.showcase || []).slice(0, 2).map((c, k) => `<button type="button" class="xs-card" data-card="purpose:${k}"><span class="xs-ic">${icon(k ? 'eye' : 'star')}</span><span class="xs-cb"><strong>${ST.esc(ST.pick(c.title))}</strong><span>${ST.esc(ST.text('mvAlong'))}</span></span><span class="xs-go" aria-hidden="true">→</span></button>`).join('')}</div></div>`;
    if (s.id === 'focus') return `<div class="about-x"><div class="ab-block rv">${kick('A', ST.pick(s.label))}<p class="ab-body">${ST.esc(ST.text('symbolHint3d'))}</p>
      <div class="sy-pillars">${(s.showcase || []).slice(0, 4).map((c, k) => `<button type="button" class="sy-pill" data-card="focus:${k}"><span class="sy-n">0${k + 1}</span><strong>${ST.esc(ST.pick(c.title))}</strong><span class="sy-d">${ST.esc(ST.pick(c.intro))}</span></button>`).join('')}</div></div></div>`;
    return SECX[s.id] ? SECX[s.id](s) : '';
  };
  ST.ownsPaths = id => !!OWN_ROWS[id];
  /* ---------- 02 Our Symbol: the real map of Aragats rises into the mountain, each of its four summits is visited,
     and the mark of SemiTec fills in over it (drawn by js/aragats-real.js from real elevation data) ---------- */
  /* the real summit behind each pillar (js/aragats-real.js: West, North, East, South) */
  const SUMMIT_LINE = [['West summit · 4007 m', 'Արևմտյան գագաթ · 4007 մ'], ['North summit · 4090 m', 'Հյուսիսային գագաթ · 4090 մ'],
    ['East summit · 3916 m', 'Արևելյան գագաթ · 3916 մ'], ['South summit · 3888 m', 'Հարավային գագաթ · 3888 մ']];
  function symbolHTML(s) {
    const E = ST.esc, P = ST.pick, cards = (s.showcase || []).slice(0, 4);
    return `<div class="symbol-x">
      <div class="sy-stage">
        <canvas class="sy-canvas" role="img" aria-label="${E(cards.map(c => P(c.title)).join(' · '))}"></canvas>
        <button type="button" class="sy-replay" aria-label="${E(ST.text('symbolReplay'))}"><span aria-hidden="true">↻</span> ${E(ST.text('symbolReplay'))}</button>
      </div>
      <p class="sy-hint">${E(ST.text('symbolHint'))}</p>
      <div class="sy-pillars">${cards.map((c, k) => `<button type="button" class="sy-pill" data-k="${k}" style="--k:${k}" id="show-${s.id}-${c.id}">
        <span class="sy-n">0${k + 1}</span><svg class="sy-peak" viewBox="0 0 34 24" aria-hidden="true"><polygon points="17,1 33,23 1,23"/><polygon class="sy-snow" points="17,1 21.5,7.3 17,9 12.5,7.3"/></svg>
        <strong>${E(P(c.title))}</strong><span class="sy-sum">${E(SUMMIT_LINE[k][ST.state.lang === 'hy' ? 1 : 0])}</span><span class="sy-d">${E(P(c.intro))}</span></button>`).join('')}</div>
    </div>`;
  }
  const SYA = () => window.AragatsReal || window.Aragats;   // the real mountain (js/aragats-real.js), else the presentation's
  const SY = { root: null, art: null, t: 0, started: false, vis: false, raf: 0, last: 0, tween: null, holdAt: -1, hold: 0, io: null };
  let terrainLoad;
  function symbolInit() {
    // The terrain includes an embedded satellite image and WebGL scene. Only the
    // visible Symbol page needs it. The smaller presentation drawing is the fallback.
    if (!window.AragatsReal && !terrainLoad) {
      terrainLoad = document.createElement('script');
      terrainLoad.src = 'js/aragats-real.js?v=mm21';
      terrainLoad.onload = symbolInit;
      terrainLoad.onerror = () => { SY.fallback = true; symbolInit(); };
      document.head.append(terrainLoad);
      return;
    }
    if (!window.AragatsReal && !SY.fallback) return;
    const root = document.querySelector('.symbol-x');
    const AR = window.AragatsReal || window.Aragats;
    if (!root || !AR || root.closest('[hidden]')) return;
    if (SY.root !== root) {
      SY.root = root;
      const cards = ((SITE_CONTENT.sections || []).find(x => x.id === 'focus') || {}).showcase || [];
      SY.art = AR.create(root.querySelector('canvas'), { theme: 'light', labels: () => cards.slice(0, 4).map(c => ST.pick(c.title)), lang: () => (document.documentElement.lang || '').startsWith('hy'),
        font: getComputedStyle(document.body).fontFamily });
      if (ST.state.reduced) { SY.t = SYA().END; SY.started = true; }
      if (SY.io) SY.io.disconnect();
      SY.io = new IntersectionObserver(es => es.forEach(e => {
        SY.vis = e.isIntersecting;
        if (SY.vis && !SY.started && e.intersectionRatio > .35) SY.started = true;
        if (SY.vis) symbolLoop();
      }), { threshold: [0, .35, .6] });
      SY.io.observe(root.querySelector('.sy-stage'));
    }
    symbolFrame();
  }
  function symbolFrame() {
    if (!SY.art || !SY.root.isConnected || SY.root.closest('[hidden]')) return;
    SY.art.draw(SY.t);
    SY.root.querySelectorAll('.sy-pill').forEach(b => b.classList.toggle('is-on', SYA().focus(SY.t, +b.dataset.k) > .5));
    SY.root.classList.toggle('is-done', SY.t >= SYA().END);
  }
  function symbolLoop() {
    if (SY.raf) return;
    SY.last = performance.now();
    const tick = now => {
      SY.raf = 0;
      const dt = Math.min(.1, (now - SY.last) / 1000); SY.last = now;
      if (!SY.vis || document.hidden || document.documentElement.dataset.mode !== '2d') return;
      if (SY.tween) {
        const k = Math.min(1, (now - SY.tween.start) / SY.tween.dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        SY.t = SY.tween.from + (SY.tween.to - SY.tween.from) * e;
        if (k >= 1) SY.tween = null;
      } else if (SY.holdAt >= 0 && SY.t >= SY.holdAt) {
        SY.t = SY.holdAt; SY.hold -= dt; if (SY.hold <= 0) SY.holdAt = -1;
      } else if (SY.started && SY.t < SYA().END) SY.t = Math.min(SYA().END, SY.t + dt);
      symbolFrame();
      if (SY.started && (SY.t < SYA().END || SY.tween || SY.holdAt >= 0)) SY.raf = requestAnimationFrame(tick);
    };
    SY.raf = requestAnimationFrame(tick);
  }
  // fly (rewind or forward) to summit k, stay there for a while, then go on to the mark
  function symbolFocus(k) {
    if (!SY.art) return;
    if (!SY.art || !SY.root.isConnected || SY.root.closest('[hidden]')) return;
    const to = SYA().T1 + (k + .55) * SYA().TP;
    SY.started = true;
    SY.tween = ST.state.reduced ? null : { from: SY.t, to, start: performance.now(), dur: 900 + 120 * Math.abs(SY.t - to) };
    if (ST.state.reduced) SY.t = to;
    SY.holdAt = to; SY.hold = 5;
    symbolLoop(); symbolFrame();
  }
  function symbolReplay() {
    SY.tween = null; SY.holdAt = -1; SY.t = 0; SY.started = true; symbolLoop(); symbolFrame();
  }
  /* the full content of a path, shown in the side panel */
  function pathBody(section, child) {
    const p = `${section.id}/${child.id}`;
    const items = (child.items || []).map(it => `<li>${ST.esc(ST.pick(it))}</li>`).join('');
    const sub = (child.children || []).map(g => `<div class="pc-sub-item">
        <strong>${ST.esc(ST.pick(g.title))}</strong>
        <span>${g.items && g.items.length ? g.items.map(it => ST.esc(ST.pick(it))).join(' · ') : ST.esc(ST.pick(g.intro || ''))}</span>
        ${linksHTML(g.links, 'pc-sub-links')}
      </div>`).join('');
    return `<h2 class="dr-title">${ST.esc(ST.pick(child.title))}</h2>
        <p class="dr-lead">${ST.esc(ST.pick(child.intro))}</p>
        ${ST.deckHTML(child)}
        ${(child.text || []).map(t => `<p class="dr-text">${ST.esc(ST.pick(t))}</p>`).join('')}
        ${p === 'impact/measuring' ? impactResultsHTML() : items ? `<ul class="pc-items">${items}</ul>` : ''}
        ${ST.pathEventsHTML(child)}
        ${linksHTML(child.links, 'pc-links')}
        ${(child.showcase || []).length ? `<div class="dr-list-wrap">${child.showcaseLabel ? `<p class="dr-list-label">${ST.esc(ST.pick(child.showcaseLabel))}</p>` : ''}${showcaseHTML(child.showcase, p).replace('class="pc-show', 'class="pc-show dr-list')}</div>` : ''}
        ${sub ? `<p class="pc-sub-label">${ST.esc(ST.text('further'))}</p><div class="pc-sub">${sub}</div>` : ''}`;
  }
  /* a card (product, news item, event) in the side panel: text first, then its pictures in a strip */
  function cardBody(item) {
    const esc = ST.esc, P = ST.pick;
    if (item.id === 'mission' || item.id === 'vision') {
      const sec = sections.find(x => x.id === 'purpose');
      if (sec && (sec.showcase || []).includes(item)) return `<h2 class="dr-title">${esc(P(item.title))}</h2><div class="about-x dr-mv">${mvHTML(sec, item, item.id).replace(/ rv"/g, ' rv is-in"').replace(/ id="show-[^"]*"/, '')}</div>`;
    }
    const pics = (item.gallery || (item.media ? [item.media] : [])).filter((id, i, a) => SITE_CONTENT.media[id] && a.indexOf(id) === i);
    return `<h2 class="dr-title">${esc(P(item.title))}</h2>
      <p class="dr-lead">${esc(P(item.intro))}</p>
      ${(item.details || []).map(t => `<p class="dr-text">${esc(P(t))}</p>`).join('')}
      ${(item.items || []).length ? `<ul class="pc-items">${item.items.map(t => `<li>${esc(P(t))}</li>`).join('')}</ul>` : ''}
      ${linksHTML(item.links, 'pc-links')}
      ${pics.length ? `<div class="dr-strip">${pics.map(id => { const m = SITE_CONTENT.media[id]; return `<figure><button type="button" data-media="${esc(id)}" data-media-title="${esc(P(m.title))}" aria-label="${esc(ST.text('viewImage'))}"><img src="${esc(m.src)}" alt="${esc(P(m.alt))}" loading="lazy"><span class="dr-zoom" aria-hidden="true">⤢</span></button><figcaption><strong>${esc(P(m.title))}</strong>${m.caption ? `<span>${esc(P(m.caption))}</span>` : ''}</figcaption></figure>`; }).join('')}</div>` : ''}`;
  }

  /* ---------- the side panel (2D): paths and cards open here, the page stays where it is ---------- */
  const drawer = { el: null, stack: [] };
  function cardList(entry) {
    if (entry.kind === 'news') return ST.news().map(ST.newsCard);
    if (entry.kind === 'example') return (SITE_CONTENT.eventExamples || []).map(ST.exampleCard);
    if (entry.kind === 'event') { const ev = ST.events()[entry.when === 'up' ? 'upcoming' : 'past']; return ev.map(ST.eventCard); }
    const [sid, cid] = entry.key.split('/'), sec = sections.find(x => x.id === sid);
    const node = cid ? (sec.children || []).find(x => x.id === cid) : sec;
    return (node && node.showcase) || [];
  }
  function crumbOf(entry) {
    if (entry.kind === 'path') { const s = sections.find(x => x.id === entry.path[0]), c = (s.children || []).find(x => x.id === entry.path[1]); return [ST.pad(sections.indexOf(s)) + ' ' + ST.pick(s.label), ST.pick(c.short || c.title)]; }
    const item = cardList(entry)[entry.idx];
    return [ST.pick(item.short || item.title)];
  }
  function drawerEnsure() {
    if (drawer.el) return drawer.el;
    const el = document.createElement('aside');
    el.className = 'drawer'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="dr-scrim"></div><div class="dr-panel" role="dialog" aria-modal="true" tabindex="-1">
      <header class="dr-head"><button type="button" class="dr-back" hidden>←</button><nav class="dr-crumb"></nav><button type="button" class="dr-close">×</button></header>
      <div class="dr-body"></div><footer class="dr-foot" hidden><button type="button" class="dr-prev">←</button><span class="dr-count"></span><button type="button" class="dr-next">→</button></footer></div>`;
    document.body.append(el);
    el.addEventListener('click', e => {
      if (e.target.closest('.dr-close') || e.target.classList.contains('dr-scrim')) { drawerClose(); return; }
      if (e.target.closest('.dr-back')) { drawer.stack.pop(); drawerRender(); return; }
      const cr = e.target.closest('[data-crumb]');
      if (cr) {
        if (cr.dataset.crumb === 'section') { const sid = drawer.stack[0].path[0]; drawerClose(); if (document.documentElement.dataset.mode !== '3d') scrollToPath([sid]); }
        else { drawer.stack.length = +cr.dataset.crumb + 1; drawerRender(); }
        return;
      }
      const nav = e.target.closest('.dr-prev,.dr-next');
      if (nav) { const top = drawer.stack[drawer.stack.length - 1], n = cardList(top).length; top.idx = (top.idx + (nav.classList.contains('dr-next') ? 1 : -1) + n) % n; drawerRender(); return; }
      const sc = e.target.closest('.pc-show-card');
      if (sc && !e.target.closest('.psc-links a')) { drawer.stack.push({ kind: 'card', key: sc.closest('.pc-show').dataset.showKey, idx: +sc.dataset.show }); drawerRender(); return; }
      const m = e.target.closest('[data-media]'); if (m) { ST.openMedia(m.dataset.media, m.dataset.mediaTitle); return; }
      const a = e.target.closest('a[href^="#"]'); if (a) drawerClose(true);
    });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); if (drawer.stack.length > 1) { drawer.stack.pop(); drawerRender(); } else drawerClose(); } });
    drawer.el = el; return el;
  }
  function drawerRender() {
    const el = drawerEnsure(), top = drawer.stack[drawer.stack.length - 1]; if (!top) return;
    /* every level above the current one is a link: the section closes the panel, a path or card goes back to it */
    const crumbs = [];
    drawer.stack.forEach((e, i) => {
      const names = crumbOf(e);
      if (i === 0 && e.kind === 'path') crumbs.push({ name: names[0], go: 'section' });
      crumbs.push({ name: names[names.length - 1], go: i });
    });
    el.querySelector('.dr-crumb').innerHTML = crumbs.map((c, k) => k === crumbs.length - 1 ? `<span aria-current="page">${ST.esc(c.name)}</span>` : `<button type="button" data-crumb="${c.go}">${ST.esc(c.name)}</button>`).join('<i aria-hidden="true">›</i>');
    el.querySelector('.dr-back').hidden = drawer.stack.length < 2;
    el.querySelector('.dr-back').setAttribute('aria-label', ST.text('back').trim());
    el.querySelector('.dr-close').setAttribute('aria-label', ST.text('close'));
    let html;
    if (top.kind === 'path') { const s = sections.find(x => x.id === top.path[0]); html = pathBody(s, s.children.find(x => x.id === top.path[1])); }
    else html = cardBody(cardList(top)[top.idx]);
    const body = el.querySelector('.dr-body');
    body.innerHTML = `<div class="dr-page">${html}</div>`; body.scrollTop = 0;
    const foot = el.querySelector('.dr-foot'), n = top.kind === 'path' ? 0 : cardList(top).length;
    foot.hidden = n < 2; if (n > 1) foot.querySelector('.dr-count').textContent = `${ST.pad(top.idx + 1)} / ${ST.pad(n)}`;
  }
  function drawerOpen(entry) {
    if (document.documentElement.dataset.mode !== '3d') { subOpen(entry, 'push'); return; }
    const el = drawerEnsure();
    drawer.stack = [entry]; drawerRender();
    el.setAttribute('aria-hidden', 'false'); el.classList.add('is-open');
    document.documentElement.classList.add('dr-open');
    if (entry.kind === 'path' && document.documentElement.dataset.mode !== '3d') { openPath = [...entry.path]; history.replaceState(null, '', '#' + entry.path.join('/')); }
    setTimeout(() => el.querySelector('.dr-panel').focus(), 50);
    ST.sound && ST.sound.blip && ST.sound.blip('read');
  }
  ST.drawerOpen = e => drawerOpen(e);
  ST.paintThumbs = () => aboutThumb();
  function drawerClose(keepHash) {
    if (!drawer.el || !drawer.el.classList.contains('is-open')) return;
    const first = drawer.stack[0];
    drawer.el.classList.remove('is-open'); drawer.el.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('dr-open');
    drawer.stack = []; openPath = null;
    if (!keepHash && first && first.kind === 'path' && document.documentElement.dataset.mode !== '3d') history.replaceState(null, '', '#' + first.path[0]);
    const row = first && first.kind === 'path' && document.getElementById(`row-${first.path[0]}-${first.path[1]}`); if (row) row.focus({ preventScroll: true });
  }
  R.closeDrawer = () => drawerClose(true);

  /* ---------- sub-pages (2D): a path or a card opens as its own page in place of the main page. The main page stays
     where it was underneath, so Back (the button, or the browser's) returns exactly there. The 3D view keeps the side panel. ---------- */
  const SUB_COL = {
    purpose: ['#17262c'],
    initiatives: ['#b08a45', '#2f7b80', '#17262c', '#8b2c10', '#4a6b8a'],
    impact: ['#2f7b80', '#4a6b8a', '#b08a45'],
    people: ['#2f7b80', '#4a6b8a', '#4f7a4a'],
    transparency: ['#2f7b80', '#4a6b8a', '#8b2c10', '#b08a45'],
    donate: ['#2f7b80', '#4a6b8a', '#b08a45', '#8b2c10'],
    support: ['#4a6b8a', '#b08a45', '#8b2c10', '#17262c', '#b08a45', '#4a6b8a', '#4a6b8a']   /* learn · share · build together */
  };
  const SUB_EV = { lecture: '#b08a45', meeting: '#397b80', workshop: '#2f7d5a', hackathon: '#b4542a', conference: '#4a6b8a' };
  const subInk = c => /^#(b08a45|eac883)$/i.test(c) ? '#14262c' : '#f4f2ea';
  const sub = { el: null, stack: [], pushed: false };
  const subIsOpen = () => !!(sub.el && sub.el.classList.contains('is-open'));
  const subSoon = k => /^Nothing has been published/.test(((k && k.intro) || [''])[0]);
  function subSecOf(entry) {
    if (entry.kind === 'path') return entry.path[0];
    if (entry.kind === 'card') return entry.key.split('/')[0];
    if (entry.kind === 'gov') return 'purpose';
    if (entry.kind === 'sec') return entry.part === 'symbol' ? 'focus' : (PAGES[entry.sid] || PAGES.about).sec;
    return 'events';
  }
  function subColor(entry) {
    if (entry.kind === 'path') { const s = sections.find(x => x.id === entry.path[0]), i = (s.children || []).findIndex(x => x.id === entry.path[1]); return (SUB_COL[s.id] || [])[i] || '#17262c'; }
    if (entry.kind === 'example') { const x = (SITE_CONTENT.eventExamples || [])[entry.idx]; return (x && SUB_EV[x.type]) || '#4a6b8a'; }
    if (entry.kind === 'event') { const e = ST.events()[entry.when === 'up' ? 'upcoming' : 'past'][entry.idx]; return (e && SUB_EV[e.type]) || '#4a6b8a'; }
    if (entry.kind === 'news') return '#4a6b8a';
    if (entry.kind === 'ev') { const e = entry.view === 'event' && evBySlug(entry.slug); return e ? EVC[e.type] || '#2f7b80' : '#17262c'; }
    if (entry.kind === 'gov') return GOV[entry.view].col;
    if (entry.kind === 'sec') return (PAGES[entry.sid] || {}).col || '#17262c';
    return entry.key.split('/')[0] === 'focus' ? '#2f7b80' : '#17262c';
  }
  /* facts under "At a glance": "Label: value" lines get a small label; status lines are badges in the top band */
  function subFacts(items) {
    const E = ST.esc, P = ST.pick;
    return (items || []).filter(it => !statusOf(it)).map(it => { const t = P(it), i = t.search(/[:։]/);
      return i > 0 && i < 40 ? `<div class="sub-fact"><span>${E(t.slice(0, i))}</span><b>${E(t.slice(i + 1).trim())}</b></div>` : `<div class="sub-fact"><b>${E(t)}</b></div>`; }).join('');
  }
  /* The group directories and the application form use the same public ERP records. */
  const GROUP_PAGES = { 'open-table': 'table', 'research-groups': 'research' };
  const isGroupsPage = entry => entry?.kind === 'path' && entry.path[0] === 'people' && Object.hasOwn(GROUP_PAGES, entry.path[1]);
  const isGroupChoice = choice => choice === 'table' || choice === 'research';
  const groupFeed = choice => choice === 'research' ? ST.erp.researchGroups : ST.erp.groups;
  const groupChoice = entry => GROUP_PAGES[entry.path[1]];
  const groupFor = entry => (groupFeed(groupChoice(entry)) || []).find(row => row.id === entry.groupId);
  const groupHref = (path, id) => '#' + ST.pageHash(path) + (id ? '/' + encodeURIComponent(id) : '');
  const groupStatus = group => ST.text(group.status === 'active' ? 'ogActive' : 'ogForming');
  const groupNumber = number => new Intl.NumberFormat(ST.state.lang).format(number);
  const narrowGroupDirectory = matchMedia('(max-width: 720px)');

  function groupFacts(group, detail) {
    const T = ST.text, E = ST.esc, P = ST.pick;
    const cadence = P(group.meets).trim();
    const facts = [];
    if (detail && cadence) facts.push([group.status === 'active' ? 'ogCadence' : 'ogPlannedCadence', cadence.toLowerCase() === 'monthly' ? T('ogMonthly') : cadence]);
    for (const [field, key] of [['members', 'ogMembers'], ['meetings', 'ogMeetings'], ['projects', 'ogProjects']]) {
      if (Number.isFinite(group[field])) facts.push([key, groupNumber(group[field])]);
    }
    return facts.length ? `<dl class="og-facts">${facts.map(([label, value]) => `<div><dt>${E(T(label))}</dt><dd>${E(value)}</dd></div>`).join('')}</dl>` : '';
  }

  function groupDetailHTML(entry) {
    const T = ST.text, E = ST.esc, P = ST.pick, group = groupFor(entry);
    const feed = groupFeed(groupChoice(entry));
    if (!group) {
      const key = feed ? 'ogMissing' : ST.erp.groupsLoaded ? 'ogUnavailable' : 'ogLoading';
      return `<div class="og-directory"><p role="status">${E(T(key))}</p><a class="og-volunteer" href="${E(groupHref(entry.path))}">${E(T('ogBrowse'))} →</a></div>`;
    }
    const work = P(group.work);
    const shown = group.shown || [];
    const named = shown.filter(member => member.name);
    const roles = [...new Set(shown.filter(member => !member.name).map(member => [
      P(member.role), P(member.organisation) || P(member.orgType)
    ].map(value => value.trim()).filter(Boolean).join(' · ')).filter(Boolean))];
    return `<section class="og-detail og-group-summary"><p class="og-status"><i aria-hidden="true" class="og-pad${group.status === 'active' ? ' is-active' : ''}"></i>${E(groupStatus(group))}</p>
      ${work ? `<h2>${E(T('ogCurrentWork'))}</h2><p class="og-description">${E(work)}</p>` : ''}
      ${groupFacts(group, true)}
      ${groupJoinLink(entry, group, 'ogApply')}
    </section>
    <section class="og-members" aria-labelledby="og-members-title"><h2 id="og-members-title">${E(T('ogPeople'))}</h2>
      ${named.length ? `<ul>${named.map(member => {
        const meta = [member.lead ? T('ogGroupLead') : '', P(member.role), P(member.organisation) || P(member.orgType)].filter(Boolean).join(' · ');
        return `<li><strong>${E(member.name)}</strong>${meta ? `<span>${E(meta)}</span>` : ''}${P(member.contribution) ? `<p>${E(P(member.contribution))}</p>` : ''}</li>`;
      }).join('')}</ul>` : ''}
      ${roles.length ? `<div class="og-roles"><h3>${E(T('ogPublicRoles'))}</h3><ul>${roles.map(role => `<li>${E(role)}</li>`).join('')}</ul></div>` : ''}
      ${!named.length && !roles.length ? `<p class="og-member-note">${E(T(group.members === 0 ? 'ogNoMembers' : 'ogProfilesNotPublished'))}</p>` : ''}
    </section>
    <a class="og-volunteer" href="${E(groupHref(entry.path))}">${E(T('ogBrowse'))} →</a>`;
  }
  function groupJoinLink(entry, group, label) {
    const T = ST.text, E = ST.esc;
    return `<a class="og-action" href="${E(joinHash(groupChoice(entry), group.id))}">${E(T(label))}</a>`;
  }

  function groupsDirectoryHTML(entry) {
    const T = ST.text, E = ST.esc, P = ST.pick, choice = groupChoice(entry), research = choice === 'research';
    const groups = groupFeed(choice);
    const selected = groups?.find(group => group.id === entry.previewGroupId) || groups?.[0];
    const empty = groups ? 'ogEmpty' : ST.erp.groupsLoaded ? 'ogUnavailable' : 'ogLoading';
    const article = ([title, text]) => `<section><h3>${E(T(title))}</h3><p>${E(T(text))}</p></section>`;
    return `<section class="og-directory" aria-labelledby="og-directory-title">
      <h2 id="og-directory-title">${E(T('ogBrowse'))}</h2>
      ${selected ? `<p>${E(T('ogBrowseLead'))}</p><div class="og-layout"><ul class="og-list">${groups.map(row =>
        `<li><button class="og-pick" type="button" data-group-preview="${E(row.id)}" aria-controls="og-preview" aria-expanded="${row === selected}">
          <i aria-hidden="true" class="og-pad${row.status === 'active' ? ' is-active' : ''}"></i>
          <span><strong>${E(P(row.name))}</strong><small>${E(groupStatus(row))}</small></span>
          <span class="og-arrow" aria-hidden="true">→</span></button></li>`).join('')}</ul>
          <section class="og-detail og-preview" id="og-preview" aria-labelledby="og-preview-title" aria-live="polite">${groupPreviewHTML(entry, selected)}</section>
        </div>` : `<p role="status">${E(T(empty))}</p>`}
    </section>
    <section class="og-work" aria-labelledby="og-work-title">
      <div class="og-reading"><h2 id="og-work-title">${E(T(research ? 'rgWorkTitle' : 'ogWorkTitle'))}</h2><p>${E(T(research ? 'rgWorkLead' : 'ogWorkLead'))}</p></div>
      ${research ? '' : `<div class="og-steps">${[['ogBringTitle', 'ogBringText'], ['ogBuildTitle', 'ogBuildText'], ['ogReviewTitle', 'ogReviewText']].map(article).join('')}</div>`}
    </section>
    <div class="og-join">
      <section><h2>${E(T('ogWhoTitle'))}</h2><p>${E(T(research ? 'rgJoinText' : 'ogWhoText'))}</p><p class="og-privacy">${E(T('ogPrivacy'))}</p></section>
      <section>${research ? '' : `<h2>${E(T('ogJoinTitle'))}</h2><p>${E(T('ogJoinText'))}</p>`}
        <a class="og-action" href="${E(joinHash(choice))}">${E(T(research ? 'rgApply' : 'otApply'))}<span aria-hidden="true">→</span></a>
      </section>
    </div>`;
  }
  function groupPreviewHTML(entry, group) {
    const T = ST.text, E = ST.esc, P = ST.pick, description = P(group.description) || P(group.work);
    return `<p class="og-status"><i aria-hidden="true" class="og-pad${group.status === 'active' ? ' is-active' : ''}"></i>${E(groupStatus(group))}</p>
      <h3 id="og-preview-title">${E(P(group.name))}</h3>
      ${description ? `<p class="og-description">${E(description)}</p>` : ''}
      ${groupFacts(group, true)}
      <div class="og-preview-actions">
        ${groupJoinLink(entry, group, 'ogJoinGroup')}
        <a class="og-action og-action-outline" data-group-open="${E(group.id)}" href="${E(groupHref(entry.path, group.id))}">${E(T('ogDetails'))}</a>
      </div>`;
  }
  function placeGroupPreview(layout) {
    if (!layout) return;
    const preview = layout.querySelector('.og-preview');
    const host = narrowGroupDirectory.matches ? layout.querySelector('[data-group-preview][aria-expanded="true"]').closest('li') : layout;
    if (preview.parentElement !== host) host.append(preview);
  }

  /* Public documents: a register of what will be published, then the reports archive */
  function subRegister(child) {
    const T = ST.text, E = ST.esc, P = ST.pick, bank = ST.bank && ST.bank('reports'), n = bank ? ST.memoryItems('reports').length : 0;
    return `<div class="sub-reg"><div class="sub-reg-h"><span>${E(T('subDoc'))}</span><span>${E(T('subPublished'))}</span><span>${E(T('subStatus'))}</span></div>
      ${(child.items || []).map(d => `<div class="sub-reg-r"><span>${E(P(d))}</span><span class="sub-reg-d">— — ——</span><span class="sub-reg-s"><i></i>${E(T('trPending'))}</span></div>`).join('')}
      ${bank ? `<div class="sub-reg-r is-arch"><span><b>${E(P(bank.title))}</b><small>${E(P(bank.intro))}</small></span><span class="sub-reg-d">${n} ${E(T('stored'))}</span><button type="button" class="sub-reg-open" data-open-memory="reports">${E(P(bank.open))} →</button></div>` : ''}</div>`;
  }
  /* the one form for every way to join (a sub-page of Get involved): the choice decides the fields; what is typed stays
     when the choice changes. It sends to the ERP once the ERP has answered (ST.erp in js/core.js). */
  const JOIN = ['table', 'research', 'volunteer', 'partner', 'support', 'question'];
  const JK = { table: 'jkTable', research: 'jkResearch', volunteer: 'jkVolunteer', partner: 'jkPartner', support: 'jkSupport', question: 'jkQuestion' };
  const JL = { table: 'jlTable', research: 'jlResearch', volunteer: 'jlVolunteer', partner: 'jlPartner', support: 'jlSupport', question: 'jlQuestion' };
  const JC = { table: '#2f7b80', research: '#4a6b8a', volunteer: '#b08a45', partner: '#17262c', support: '#8b2c10', question: '#4a6b8a' };
  const canSendJoin = choice => ST.erp.ok && (choice !== 'research' || ST.erp.researchGroups !== null);
  function joinPageHTML(entry) {
    const T = ST.text, E = ST.esc, P = ST.pick, as = JOIN.includes(entry.as) ? entry.as : 'question', sec = sections.find(x => x.id === 'support');
    const f = (forr, key, name, type, extra) => `<label class="jn-f" data-for="${forr}"><span>${E(T(key))}</span>${type === 'area' ? `<textarea name="${name}" rows="4"${extra ? ` placeholder="${E(extra)}"` : ''}></textarea>` : `<input type="${type}" name="${name}"${extra ? ` autocomplete="${extra}"` : ''}>`}</label>`;
    const chips = (forr, key, name, opts, multi, selected = opts[0]?.[0]) => `<fieldset class="jn-c" data-for="${forr}"><legend>${E(T(key))}</legend>${opts.map(([v, l]) => `<label><input type="${multi ? 'checkbox' : 'radio'}" name="${name}" value="${E(v)}"${!multi && v === selected ? ' checked' : ''}><span>${E(l)}</span></label>`).join('')}</fieldset>`;
    const groupField = choice => {
      const groups = (groupFeed(choice) || []).map(t => [t.id, P(t.name)]).concat([['unsure', T('notSure')]]);
      const selected = choice === as && groups.some(([id]) => id === entry.groupId) ? entry.groupId : 'unsure';
      return chips(choice, 'fTable', choice === 'research' ? 'researchGroup' : 'table', groups, false, selected);
    };
    const canSend = canSendJoin(as);
    const steps = [['n1', 'n1t'], ['n2', 'n2t'], ['n3', 'n3t'], ['n4', 'n4t']];
    return `<header class="sub-hero jn-hero" data-as="${as}" style="--sc:${JC[as]};--si:#f4f2ea"><div class="sub-w">
      <div class="sub-top"><button type="button" class="sub-back" data-sub-back><span aria-hidden="true">←</span>${E(T('subBackTo'))} ${E(subBackLabel(entry))}</button>
        <nav class="sub-crumb"><button type="button" data-sub-back>${E(P(sec.label))}</button><i aria-hidden="true">/</i><span aria-current="page">${E(T('jnTitle'))}</span></nav></div>
      <div class="sub-hgrid"><div class="sub-hl"><p class="sub-eb">${E(P(sec.label))}</p><h1 class="sub-title">${E(T('jnTitle'))}</h1>
        <p class="jn-sub">${JOIN.map(k => `<span data-for="${k}">${E(T(JK[k]))}</span>`).join('')}</p>
        <p class="sub-lead">${JOIN.map(k => `<span data-for="${k}">${E(T(JL[k]))}</span>`).join('')}</p></div></div></div></header>
    <div class="sub-body"><div class="sub-w">
      <form class="jn" data-as="${as}" novalidate>
        <div class="jn-main">
          <fieldset class="jn-as"><legend>${E(T('jnAs'))}</legend>${JOIN.map(k => `<label style="--jc:${JC[k]}"><input type="radio" name="as" value="${k}"${k === as ? ' checked' : ''}><span>${E(T(JK[k]))}</span></label>`).join('')}</fieldset>
          <div class="jn-g">
            ${f('table research volunteer partner support question', 'fName', 'name', 'text', 'name')}
            ${f('table research volunteer partner support question', 'fEmail', 'email', 'email', 'email')}
            ${f('table volunteer', 'fPhone', 'phone', 'tel', 'tel')}
            ${chips('table partner', 'fOrgType', 'orgType', [1, 2, 3, 4, 5].map(n => [SITE_CONTENT.ui['ot' + n][0], T('ot' + n)]))}
            ${f('table partner support', 'fOrgName', 'organisation', 'text', 'organization')}
            ${f('table partner', 'fRole', 'role', 'text', 'organization-title')}
            ${groupField('table')}
            ${groupField('research')}
            ${f('research', 'fResearchAbout', 'about', 'area', '')}
            ${f('table', 'fSphere', 'sphere', 'text', '')}
            ${f('table', 'fProblems', 'problems', 'area', T('fProblemsHint'))}
            ${joinVolunteerPicker(entry)}
            ${chips('volunteer', 'fHelp', 'help', (SITE_CONTENT.volunteerWays || []).length ? SITE_CONTENT.volunteerWays.map(w => [w.title[0], P(w.title)]) : [1, 2, 3, 4, 5, 6].map(n => [SITE_CONTENT.ui['h' + n][0], T('h' + n)]), true)}
            ${f('volunteer', 'fWhen', 'availability', 'text', '')}
            ${chips('support', 'fKind', 'offer', [1, 2, 3].map(n => [SITE_CONTENT.ui['k' + n][0], T('k' + n)]), true)}
            ${f('table volunteer', 'fAbout', 'about', 'area', T('fAboutHint'))}
            ${f('partner', 'fPartner', 'proposal', 'area', '')}
            ${f('support question', 'fMessage', 'message', 'area', '')}
            ${f('table', 'fLink', 'link', 'url', 'url')}
            <label class="jn-f jn-file" data-for="table"><span>${E(T('fCv'))}</span><input type="file" name="cv" accept=".pdf,.doc,.docx,.odt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"><em>${E(T('fCvHint'))}</em></label>
          </div>
          <label class="jn-hp" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off"></label>
          <div class="jn-end"><label class="jn-ok"><input type="checkbox" name="consent"><span>${E(T('fConsent'))}</span></label>
            <button type="submit" class="jn-send"${canSend ? '' : ' disabled'}>${E(T('jnSend'))} <span aria-hidden="true">→</span></button></div>
          <p class="jn-note jn-unavailable"${canSend ? ' hidden' : ''}>${E(T('formUnavailable'))}</p>
          <p class="jn-done" hidden>${E(T('jnSent'))}</p>
        </div>
        <aside class="jn-next"><p class="sub-k">${E(T('jnNext'))}</p>${steps.map(([a, b], i) => `<div class="sub-fact"${i === 3 ? ' data-for="table"' : ''}><b>${E(T(a))}</b><span class="jn-nt">${E(T(b))}</span></div>`).join('')}</aside>
      </form>
    </div></div>`;
  }
  function joinSend(form) {
    if (!canSendJoin(form.dataset.as)) return;
    const url = ST.erpUrl('applications');
    const fd = new FormData(form), data = { kind: form.dataset.as, lang: document.documentElement.lang, page: location.href };
    const parts = form.classList.contains('wl') ? [form] : [...form.querySelectorAll('[data-for]')].filter(el => el.offsetParent !== null);
    parts.forEach(el => el.querySelectorAll('input,textarea').forEach(i => {
      if (i.type === 'file') return;
      if (i.type === 'checkbox' && i.name !== 'consent') { if (i.checked) (data[i.name] = data[i.name] || []).push(i.value); }
      else if (i.type === 'radio') { if (i.checked) data[i.name] = i.value; }
      else if (i.name && i.value) data[i.name] = i.value.trim(); }));
    if (data.kind === 'volunteer' && isJoin(sub.stack.at(-1)) && sub.stack.at(-1).role && !data.role) {
      form.querySelector('[data-join-volunteer-state]')?.focus();
      return;
    }
    if (data.kind === 'research') { data.table = data.researchGroup; delete data.researchGroup; }
    data.consent = !!fd.get('consent');
    data.website = fd.get('website') || '';
    const cvIn = data.kind === 'table' ? form.querySelector('input[name="cv"]') : null, cv = cvIn && cvIn.files && cvIn.files[0];
    if (data.kind === 'table') ['sphere', 'problems'].forEach(k => { const i = form.querySelector(`[name="${k}"]`); if (i) i.closest('.jn-f').classList.toggle('is-missing', !String(data[k] || '').trim()); });
    if (!data.name || !data.email || !data.consent || (cvIn && !cv) || (data.kind === 'table' && (!String(data.sphere || '').trim() || !String(data.problems || '').trim()))) { form.classList.add('is-check'); if (cvIn && !cv) cvIn.closest('.jn-f').classList.add('is-missing'); return; }
    if (cv && cv.size > 5 * 1024 * 1024) { cvIn.closest('.jn-f').classList.add('is-missing'); return; }
    const btn = form.querySelector('.jn-send'); btn.disabled = true;
    let body, headers = {};
    if (cv) { body = new FormData(); Object.entries(data).forEach(([k, v]) => body.append(k, Array.isArray(v) ? JSON.stringify(v) : String(v))); body.append('cv', cv, cv.name); }
    else { body = JSON.stringify(data); headers = { 'Content-Type': 'application/json' }; }
    fetch(url, { method: 'POST', headers, body })
      .then(r => { if (!r.ok) throw new Error(r.status); form.querySelector('.jn-done').hidden = false; form.classList.add('is-sent'); })
      .catch(() => {
        btn.disabled = false;
        const notice = form.querySelector('.jn-unavailable');
        if (notice) notice.hidden = false;
        else if (!form.querySelector('.jn-note')) btn.insertAdjacentHTML('afterend', `<p class="jn-note">${ST.esc(ST.text('formUnavailable'))}</p>`);
      });
  }
  /* ---------- Donate (Support › Donate): two ways to give on one page. "Give an amount": once or monthly, an amount, where it
     goes. "Choose what you fund": the needs (from the ERP: Visit page › Needs to fund, with their targets), each with "Give
     to this". Both end in the same gift box; it sends the gift to the ERP and the Director writes back with how to complete
     it (no payment service yet). "#give" and "#give/monthly" open it. ---------- */
  const isGive = e => e && e.kind === 'path' && e.path[0] === 'donate' && e.path[1] === 'financial';
  const giveOf = href => { const m = /^#give(?:\/(once|monthly|fund))?$/.exec(href || ''); return m ? (m[1] || 'once') : null; };
  ST.giveOpen = (how, nav) => {
    if (document.documentElement.dataset.mode === '3d') { ST.go(['donate', 'financial']); return; }
    subOpen({ kind: 'path', path: ['donate', 'financial'], freq: how === 'monthly' ? 'monthly' : 'once', mode: how === 'fund' ? 'fund' : 'amount' }, nav || 'push');
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#give"]'); if (!a || !on) return;
    const how = giveOf(a.getAttribute('href')); if (!how) return;
    e.preventDefault(); e.stopPropagation(); ST.giveOpen(how);
  }, true);
  const GV_COL = ['#b08a45', '#2f7b80', '#4a6b8a', '#8b2c10', '#4f7a4a', '#17262c'];
  const gvCauses = () => (SITE_CONTENT.causes && SITE_CONTENT.causes.length ? SITE_CONTENT.causes : SITE_CONTENT.donate.causes);
  const gvMoney = (n, cur) => { const v = Number(n).toLocaleString('en-US'), y = SITE_CONTENT.donate.sym[cur] || cur; return cur === 'AMD' ? `${v} ${y}` : `${y}${v}`; };
  function giveBoxHTML(st) {
    const T = ST.text, E = ST.esc, P = ST.pick, d = SITE_CONTENT.donate, causes = gvCauses(), live = ST.erp.ok;
    return `<form class="gv-box" novalidate data-freq="${st.freq}" data-cur="AMD" data-amount="${d.amounts.AMD[1]}" data-cause="${E(st.cause || causes[0].id || '')}" data-ci="${Math.max(0, causes.findIndex(c => st.cause && c.id === st.cause))}">
      <label class="jn-hp" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off"></label>
      <div class="gv-bh"><b>${E(T('gvBox'))}</b><span class="gv-cur">${['AMD', 'USD', 'EUR'].map((c, i) => `<button type="button" data-cur="${c}"${!i ? ' class="on"' : ''}>${E(d.sym[c])} ${c}</button>`).join('')}</span></div>
      <div class="gv-freq">${['once', 'monthly'].map(f => `<button type="button" data-freq="${f}"${st.freq === f ? ' class="on"' : ''}>${E(T(f === 'once' ? 'gvOnce' : 'gvMonthly'))}</button>`).join('')}</div>
      <div class="gv-amts">${d.amounts.AMD.map((a, i) => `<button type="button" class="gv-amt${i === 1 ? ' on' : ''}" data-i="${i}" style="--c:${GV_COL[i + 1]}"><b>${gvMoney(a, 'AMD')}</b></button>`).join('')}</div>
      <label class="gv-other"><span>${E(T('gvOther'))}</span><input name="amount" inputmode="numeric" autocomplete="off"><i class="gv-sym">֏</i></label>
      <div class="gv-where"><p class="gv-k">${E(T('gvWhere'))}</p><div>${causes.map((c, i) => `<button type="button" data-cause="${E(c.id || '')}" data-ci="${i}"${(st.cause ? c.id === st.cause : !i) ? ' class="on"' : ''}>${E(P(c.title))}</button>`).join('')}</div></div>
      <div class="gv-you"><p class="gv-k">${E(T('gvAbout'))}</p>
        <input name="name" autocomplete="name" placeholder="${E(T('fName'))}"><input name="email" type="email" autocomplete="email" placeholder="${E(T('fEmail'))}">
        <textarea name="message" rows="2" placeholder="${E(T('gvNote'))}"></textarea>
        <label class="jn-ok"><input type="checkbox" name="consent"><span>${E(T('fConsent'))}</span></label></div>
      <button type="submit" class="gv-send"${live ? '' : ' disabled'}><span class="gv-sl">${E(T('gvGive'))} ${gvMoney(d.amounts.AMD[1], 'AMD')}${st.freq === 'monthly' ? ` ${E(T('gvMonth'))}` : ''}</span> <i aria-hidden="true">→</i></button>
      <p class="gv-how">${E(T('gvHow'))}</p>
      ${live ? '' : `<p class="jn-note">${E(T('formUnavailable'))}</p>`}<p class="jn-done" hidden>${E(T('gvThanks'))}</p>
    </form>`;
  }
  function givePageHTML(entry) {
    const T = ST.text, E = ST.esc, P = ST.pick, sec = sections.find(x => x.id === 'donate'), causes = gvCauses();
    const st = { freq: entry.freq || 'once', mode: entry.mode || 'amount', cause: entry.cause || '' };
    const cards = causes.map((c, i) => { const has = c.target > 0, pc = has ? Math.min(100, Math.round(100 * (c.raised || 0) / c.target)) : 0;
      return `<article class="gv-c" style="--c:${GV_COL[i % GV_COL.length]};--k:${i}"><b>${E(P(c.title))}</b>${c.text ? `<span>${E(P(c.text))}</span>` : ''}
        ${has ? `<div class="gv-bar"><i style="--w:${pc}%"></i></div><p class="gv-bn"><strong>${gvMoney(c.raised || 0, 'AMD')}</strong> ${E(T('gvOf'))} ${gvMoney(c.target, 'AMD')}<em>${pc}%</em></p>` : `<p class="gv-bn">${E(T('gvNoTarget'))}</p>`}
        <button type="button" class="gv-fund" data-ci="${i}">${E(T('gvFund'))} <i aria-hidden="true">→</i></button></article>`; }).join('');
    const ways = [['gvW1', 'gvW1t', '#join/support', 'jkSupport'], ['gvW2', 'gvW2t', '#join/partner', 'gwParA'], ['gvW3', 'gvW3t', '#join/volunteer', 'gwVolA']];
    const qa = [1, 2, 3, 4].map(n => `<details class="gv-q"${n === 1 ? ' open' : ''}><summary>${E(T('gvQ' + n))}</summary><p>${E(T('gvA' + n))}</p></details>`).join('');
    return `<header class="sub-hero gv-hero" style="--sc:${SUB_COL.donate[3]};--si:#f4f2ea"><div class="sub-w">
      <div class="sub-top"><button type="button" class="sub-back" data-sub-back><span aria-hidden="true">←</span>${E(T('subBackTo'))} ${E(subBackLabel(entry))}</button>
        <nav class="sub-crumb"><button type="button" data-sub-back>${E(P(sec.label))}</button><i aria-hidden="true">/</i><span aria-current="page">${E(T('sgW4'))}</span></nav></div>
      <div class="gv-hg"><div class="gv-hl"><p class="sub-eb">${E(P(sec.label))}</p><h1 class="sub-title">${E(T('gvH'))}</h1><p class="sub-lead">${E(T('gvLead'))}</p>
          <div class="gv-trust">${['gvT1', 'gvT2', 'gvT3'].map((k, i) => `<span style="--c:${GV_COL[i]}">${E(T(k))}</span>`).join('')}</div>
          <figure class="gv-chip" aria-hidden="true"><div class="gv-die">${Array.from({ length: 24 }, (_, i) => `<i style="--c:${GV_COL[(i * 7) % 5]};--k:${i}"></i>`).join('')}</div><figcaption>${E(T('sgLine'))}</figcaption></figure></div>
        <div class="gv-right"><p class="gv-to" hidden>${E(T('gvGivingTo'))} <b></b></p>${giveBoxHTML(st)}</div></div></div></header>
    <div class="sub-body gv" data-mode="${st.mode}"><div class="sub-w"><div class="gv-left">
      <div class="gv-modes" role="tablist">${[['amount', 'gvModeA'], ['fund', 'gvModeB']].map(([m, k]) => `<button type="button" role="tab" data-gvmode="${m}" aria-selected="${st.mode === m}">${E(T(k))}</button>`).join('')}</div>
      <div class="gv-pane" data-pane="amount"><p class="gv-k">${E(T('gvDoes'))}</p><div class="gv-does">${[1, 2, 3, 4].map(n => `<div style="--c:${GV_COL[n]};--k:${n}"><b>${E(T('gvD' + n))}.</b><span>${E(T('gvD' + n + 't'))}</span></div>`).join('')}</div></div>
      <div class="gv-pane" data-pane="fund"><p class="gv-k">${E(T('gvNeeds'))}</p><div class="gv-cards">${cards}</div></div>
      <div class="gv-ways"><p class="gv-k">${E(T('gvWays'))}</p>${ways.map(([t, d, h, a], i) => `<a href="${h}" style="--c:${GV_COL[i + 2]}"><b>${E(T(t))}</b><span>${E(T(d))}</span><em>${E(T(a))} →</em></a>`).join('')}</div>
      <div class="gv-qa"><p class="gv-k">${E(T('gvQ'))}</p>${qa}</div>
    </div></div></div>`;
  }
  function gvUpdate(form) {
    const d = SITE_CONTENT.donate, cur = form.dataset.cur, freq = form.dataset.freq, amt = +form.dataset.amount || 0;
    form.querySelector('.gv-sl').textContent = `${ST.text('gvGive')}${amt ? ' ' + gvMoney(amt, cur) : ''}${freq === 'monthly' ? ' ' + ST.text('gvMonth') : ''}`;
    form.querySelectorAll('.gv-amt').forEach((b, i) => { b.querySelector('b').textContent = gvMoney(d.amounts[cur][i], cur); });
    form.querySelector('.gv-sym').textContent = d.sym[cur] || cur;
    /* the chip beside the box lights more of its blocks for a bigger gift, and fully for a monthly one of the largest */
    const page = form.closest('.sub-page'), list = d.amounts[cur] || d.amounts.AMD, f = Math.log(1 + amt / list[0]) / Math.log(1 + list[3] / list[0]);
    const lit = !amt ? 0 : Math.max(3, Math.min(24, Math.round(24 * (0.25 + 0.6 * Math.min(1, f) + (freq === 'monthly' ? 0.15 : 0)))));
    if (page) page.querySelectorAll('.gv-die i').forEach((b, i) => b.classList.toggle('on', i < lit));
  }
  const top0 = () => sub.stack[sub.stack.length - 1];
  function gvClick(e) {
    const page = e.target.closest('.sub-page'), form = page && page.querySelector('.gv-box'); if (!form) return false;
    const d = SITE_CONTENT.donate;
    const md = e.target.closest('[data-gvmode]');
    if (md) { page.querySelector('.gv').dataset.mode = md.dataset.gvmode; const top = sub.stack[sub.stack.length - 1]; if (top) top.mode = md.dataset.gvmode; page.querySelectorAll('[data-gvmode]').forEach(b => b.setAttribute('aria-selected', b === md)); return true; }
    const fb = e.target.closest('.gv-freq button');
    if (fb) { form.dataset.freq = fb.dataset.freq; form.querySelectorAll('.gv-freq button').forEach(b => b.classList.toggle('on', b === fb)); gvUpdate(form); return true; }
    const cb = e.target.closest('.gv-cur button');
    if (cb) { const i = [...form.querySelectorAll('.gv-amt')].findIndex(b => b.classList.contains('on')); form.dataset.cur = cb.dataset.cur; form.querySelectorAll('.gv-cur button').forEach(b => b.classList.toggle('on', b === cb));
      if (i >= 0) form.dataset.amount = d.amounts[cb.dataset.cur][i]; gvUpdate(form); return true; }
    const ab = e.target.closest('.gv-amt');
    if (ab) { form.dataset.amount = d.amounts[form.dataset.cur][+ab.dataset.i]; form.querySelectorAll('.gv-amt').forEach(b => b.classList.toggle('on', b === ab)); form.querySelector('[name="amount"]').value = ''; gvUpdate(form); return true; }
    const wb = e.target.closest('.gv-where button');
    if (wb) { form.dataset.cause = wb.dataset.cause; form.dataset.ci = wb.dataset.ci; form.querySelectorAll('.gv-where button').forEach(b => b.classList.toggle('on', b === wb)); return true; }
    const fu = e.target.closest('.gv-fund');
    if (fu) { const c = gvCauses()[+fu.dataset.ci], wbtn = form.querySelector(`.gv-where button[data-ci="${fu.dataset.ci}"]`);
      form.dataset.cause = c.id || ''; form.dataset.ci = fu.dataset.ci; form.querySelectorAll('.gv-where button').forEach(b => b.classList.toggle('on', b === wbtn));
      page.querySelectorAll('.gv-c').forEach(x => x.classList.toggle('on', x === fu.closest('.gv-c')));
      const to = page.querySelector('.gv-to'); to.hidden = false; to.querySelector('b').textContent = ST.pick(c.title);
      if (top0()) top0().cause = c.id || '';
      page.querySelector('.gv-right').scrollIntoView({ behavior: ST.state.reduced ? 'auto' : 'smooth', block: 'start' }); return true; }
    return false;
  }
  function gvSend(form) {
    const fd = new FormData(form), typed = Math.round(+String(fd.get('amount') || '').replace(/[^\d.]/g, '') || 0);
    const data = { kind: 'donation', lang: ST.state.lang, page: location.href, name: String(fd.get('name') || '').trim(), email: String(fd.get('email') || '').trim(), consent: !!fd.get('consent'),
      amount: typed || +form.dataset.amount || 0, currency: form.dataset.cur, frequency: form.dataset.freq, cause: form.dataset.cause || '', message: [String(fd.get('message') || '').trim(), form.dataset.cause ? '' : `${ST.text('gvWhere')}: ${ST.pick((gvCauses()[+form.dataset.ci || 0] || {}).title || ['', ''])}`].filter(Boolean).join('\n'), website: fd.get('website') || '' };
    form.querySelector('.gv-other').classList.toggle('is-missing', !(data.amount > 0));
    if (!data.name || !data.email || !data.consent || !(data.amount > 0)) { form.classList.add('is-check'); return; }
    if (!ST.erp.ok) return;
    const btn = form.querySelector('.gv-send'); btn.disabled = true;
    fetch(ST.erpUrl('applications'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(r => { if (!r.ok) throw new Error(r.status); form.querySelector('.jn-done').hidden = false; form.classList.add('is-sent'); })
      .catch(() => { btn.disabled = false; form.querySelector('.jn-note') || btn.insertAdjacentHTML('afterend', `<p class="jn-note">${ST.esc(ST.text('formUnavailable'))}</p>`); });
  }

  /* ---------- Events from the ERP: the section (what is next, the list, the past as an album), and one level down the
     series and the one-time events, each event's page (register, volunteer, add to the calendar; after it is held: the
     recap and the gallery) and "Propose an event" with the visitors' votes. Addresses: #events/upcoming, #events/past,
     #events/series, #events/series/<slug>, #events/one-time, #events/e/<slug>, #events/propose. ---------- */
  const EVC0 = { lecture: '#4a6b8a', meeting: '#2f7b80', workshop: '#b08a45', hackathon: '#8b2c10', conference: '#4f7a4a' };
  const EV_HEX = { gold: '#b08a45', teal: '#2f7b80', green: '#2f7d5a', rust: '#b4542a', blue: '#4a6b8a', grey: '#7a8487' };
  /* a kind's colour: the one chosen in the ERP, else the site's own */
  const EVC = new Proxy({}, { get: (o, k) => { const t = (SITE_CONTENT.eventTypes || {})[k]; return (t && EV_HEX[t.color]) || EVC0[k]; } });
  const SHAPE_AR = { card: '16 / 9', header: '21 / 9', phone: '4 / 5', portrait: '1 / 1' };
  const isEvE = e => e && e.kind === 'ev';
  const evBySlug = slug => (SITE_CONTENT.events || []).find(e => e.slug === slug || e.id === slug);
  const seriesBySlug = slug => (SITE_CONTENT.series || []).find(s => s.slug === slug || s.id === slug);
  const evHash = e => '#events/' + (e.view === 'event' ? 'e/' + e.slug : e.view === 'serie' ? 'series/' + e.slug : { one: 'one-time' }[e.view] || e.view);
  const evOf = h => {
    const m = /^#events\/(upcoming|past|series|one-time|propose|e\/([^/?#]+)|series\/([^/?#]+))$/.exec(h || ''); if (!m) return null;
    if (m[2]) return { kind: 'ev', view: 'event', slug: decodeURIComponent(m[2]) };
    if (m[3]) return { kind: 'ev', view: 'serie', slug: decodeURIComponent(m[3]) };
    return { kind: 'ev', view: m[1] === 'one-time' ? 'one' : m[1] };
  };
  ST.evOpen = (entry, how) => {
    if (document.documentElement.dataset.mode === '3d') { ST.go(['events']); return; }
    subOpen(entry, how || 'push');
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#events/"]');
    if (!a || !on || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return;
    const entry = evOf(a.getAttribute('href')); if (!entry) return;
    e.preventDefault(); e.stopPropagation(); ST.evOpen(entry);
  }, true);
  const evLoc = () => (ST.state.lang === 'hy' ? 'hy-AM' : 'en-GB');
  const evFmt = (d, o) => new Intl.DateTimeFormat(evLoc(), o).format(d);
  const evD = s => new Date(s + 'T12:00:00');
  function evDay(e, long) {
    if (!e.date) return `${e.year} · ${ST.text('evDatePending')}`;
    const a = evD(e.date), b = e.dateEnd && e.dateEnd !== e.date ? evD(e.dateEnd) : null;
    if (b) return `${evFmt(a, a.getMonth() === b.getMonth() ? { day: 'numeric' } : { day: 'numeric', month: 'short' })}–${evFmt(b, { day: 'numeric', month: 'short', year: 'numeric' })}`;
    return evFmt(a, long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'short' });
  }
  const evTime = e => (e.time ? (e.timeEnd ? `${e.time}–${e.timeEnd}` : e.time) : '');
  const evPast = e => e.date ? evD(e.dateEnd || e.date) < ST.today : !!e.year && e.year < ST.today.getFullYear();
  const evVolOpen = e => (e.volunteers || []).filter(r => !r.count || (r.found || 0) < r.count);
  const evRegOpen = e => !!(e.registration && e.registration.open);
  const evNum = n => new Intl.NumberFormat(evLoc()).format(n);
  function volunteerNeed(roles) {
    const T = ST.text;
    const remaining = roles.reduce((sum, role) => sum + Math.max(0, (role.count || 0) - (role.found || 0)), 0);
    if (!remaining) return T('evVolunteerFlexible');
    const count = T(remaining === 1 ? 'evVolunteerOneLeft' : 'evVolunteersLeft').replace('{n}', evNum(remaining));
    return roles.some(role => !role.count) ? `${count} · ${T('evVolunteerMore')}` : count;
  }
  function volunteerRole(e, role, compact = false) {
    const T = ST.text, E = ST.esc, P = ST.pick, full = role.count && (role.found || 0) >= role.count;
    const title = P(role.title);
    const count = role.count ? `${evNum(role.found || 0)} ${T('evOf')} ${evNum(role.count)} ${T('evFound')}` : T('evVolunteerFlexible');
    const progress = `<span class="evx-left">${E(count)}</span>`;
    const action = full ? `<span class="evx-chip is-h">${E(T('evRoleFull'))}</span>`
      : `<button type="button" class="event-action event-action-outline" data-vol="${E(e.slug)}|${E(role.id)}" aria-label="${E(T('evICanHelp') + ': ' + title)}">${E(T('evICanHelp'))}</button>`;
    return `<div class="${compact ? 'exn-r' : 'evx-role'}"><div><b>${E(title)}</b>${P(role.when) ? `<small>${E(P(role.when))}</small>` : ''}</div>
      ${compact ? `<div class="exn-role-actions">${progress}${action}</div>` : progress + action}</div>`;
  }
  const registrations = new Map();
  function eventRegistrationHTML(e) {
    const T = ST.text, E = ST.esc, reg = e.registration, sent = registrations.get(e.slug);
    if (sent) return `<p class="evx-confirmation" role="status">${E(T(sent))}</p>`;
    if (!reg.open) return `<p class="evx-none">${E(T(reg.places && reg.taken >= reg.places ? 'evFull' : 'evRegClosed'))}</p>`;
    const left = reg.places ? Math.max(0, reg.places - reg.taken) : null;
    return `<form class="evx-rf" data-ev="${E(e.slug)}" novalidate>
      <label class="jn-hp" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off"></label>
      <div class="evx-rg">
        <label>${E(T('fName'))}<input name="name" autocomplete="name" required></label>
        <label>${E(T('fEmail'))}<input name="email" type="email" autocomplete="email" required></label>
        <label>${E(T('fOrgName'))}<input name="organisation" autocomplete="organization"></label>
      </div>
      <label class="jn-ok"><input type="checkbox" name="consent"><span>${E(T('fConsent'))}</span></label>
      <div class="evx-acts"><button type="submit" class="event-action event-action-primary"${ST.erp.ok ? '' : ' disabled'}>${E(T('evRegSend'))}<span aria-hidden="true">→</span></button>
        ${left !== null ? `<span class="evx-left">${evNum(left)} ${E(T('evPlacesLeft'))}</span>` : ''}
        ${reg.closes ? `<span class="evx-left">${E(T('evRegCloses'))} ${E(evFmt(evD(reg.closes), { day: 'numeric', month: 'short' }))}</span>` : ''}</div>
      <p class="jn-done evx-confirmation" role="status" hidden></p><p class="evx-err" role="alert" hidden></p></form>`;
  }
  const evSignupFields = {
    organisation: ['fOrgName', 'text', 'organization'],
    phone: ['fPhone', 'tel', 'tel'],
    linkedin: ['evLinkedIn', 'url'],
    cv: ['fCv', 'file'],
    topic: ['evTalkTitle', 'text'],
    abstract: ['evAbstract', 'textarea'],
  };
  const evSignupResults = new Map();
  const evSignupKey = (event, option) => JSON.stringify([event, option]);
  function evSignupForm(e, option) {
    const T = ST.text, E = ST.esc, key = evSignupKey(e.slug, option?.id || '');
    const result = evSignupResults.get(key);
    if (result) return `<p class="evx-confirmation" role="status">${E(T(result))}</p>`;
    const field = (name, label, type, autocomplete = '') => `<label>${E(T(label))}
      ${type === 'textarea' ? '<textarea name="abstract" rows="4" maxlength="4000" required></textarea>' :
        `<input name="${name}" type="${type}"${autocomplete ? ` autocomplete="${autocomplete}"` : ''}${type === 'file' ? ' accept=".pdf,.doc,.docx,.odt"' : ''} required>`}</label>`;
    return `<form class="evx-signup" data-event="${E(e.slug)}" data-option="${E(option?.id || '')}">
      <label class="jn-hp" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off"></label>
      <div class="evx-rg">
        ${option ? field('name', 'fName', 'text', 'name') : ''}
        ${field('email', 'fEmail', 'email', 'email')}
        ${(option?.fields || []).map(name => evSignupFields[name] ? field(name, ...evSignupFields[name]) : '').join('')}
      </div>
      <label class="jn-ok"><input type="checkbox" name="consent" required><span>${E(T(option ? 'fConsent' : 'evWatchConsent'))}</span></label>
      <button type="submit" class="event-action event-action-primary"${ST.erp.ok ? '' : ' disabled'}>${E(T(option ? 'evApplySend' : 'evUpdateMe'))}</button>
      <p class="evx-err" role="alert" hidden></p>
    </form>`;
  }
  function evDateWatch(e, detail = false) {
    const id = detail ? ` id="evx-watch-${ST.esc(e.slug)}"` : '';
    return e.dateWatch ? `<details class="evx-signup-box"${id}>
      <summary>${ST.esc(ST.text('evUpdateMe'))}</summary>${evSignupForm(e)}</details>` : '';
  }
  function evPlannedList(list) {
    const E = ST.esc, P = ST.pick, T = ST.text;
    if (!list.length) return '';
    return `<section class="evx-planned"><h3>${E(T('evDatePending'))}</h3>
      <div class="evx-planned-grid">${list.map(e => `<article class="evx-planned-card">
        <p class="evx-planned-year">${E(e.year)}</p><h4><a href="#events/e/${E(e.slug)}">${E(P(e.title))}</a></h4>
        ${e.series ? `<p>${E(P(e.series.title))}</p>` : ''}
        ${e.text ? `<p>${E(P(e.text).length > 150 ? P(e.text).slice(0, 150).trimEnd() + '…' : P(e.text))}</p>` : ''}
        ${e.signupOptions?.length ? `<a class="event-action event-action-outline" href="#events/e/${E(e.slug)}">${E(T('evApplicationOptions'))}</a>` : ''}
        ${evDateWatch(e)}
      </article>`).join('')}</div>
    </section>`;
  }
  async function evSendSignup(form) {
    if (!ST.erp.ok) return;
    const fd = new FormData(form), option = form.dataset.option, button = form.querySelector('button[type="submit"]');
    const error = form.querySelector('.evx-err');
    error.hidden = true;
    button.disabled = true;
    fd.set('event', form.dataset.event);
    fd.set('lang', ST.state.lang);
    fd.set('consent', 'true');
    if (option) fd.set('option', option);
    try {
      const body = option ? fd : JSON.stringify({ ...Object.fromEntries(fd), consent: true });
      const response = await fetch(ST.erpUrl(option ? 'event-applications' : 'event-date-watch'), {
        method: 'POST', ...(option ? {} : { headers: { 'Content-Type': 'application/json' } }), body,
      });
      const reply = await response.json();
      if (!response.ok) throw new Error(reply.error);
      const message = option ? (reply.already ? 'evApplyAlready' : 'evApplyDone') : 'evWatchDone';
      evSignupResults.set(evSignupKey(form.dataset.event, option), message);
      const result = document.createElement('p');
      result.className = 'evx-confirmation';
      result.setAttribute('role', 'status');
      result.textContent = ST.text(message);
      form.replaceWith(result);
    } catch (problem) {
      error.hidden = false;
      error.textContent = problem.message || ST.text('formUnavailable');
      button.disabled = false;
    }
  }
  /* a photo cut as the Director set it in the ERP (the same rule as the ERP's preview); none: a pattern in the kind's colour */
  function evPh(ph, shape, type, cls) {
    const f = ph && ph.crop && ph.crop[shape];
    if (!ph) return `<div class="evx-ph is-none ${cls || ''}" style="aspect-ratio:${SHAPE_AR[shape]};--c:${EVC[type] || '#2f7b80'}" aria-hidden="true"></div>`;
    let bg = `background-image:url('${ph.url}');background-size:cover;background-position:center`;
    if (f) bg = `background-image:url('${ph.url}');background-size:${100 / f.w}% ${100 / f.h}%;background-position:${f.w >= 1 ? 0 : (f.x / (1 - f.w)) * 100}% ${f.h >= 1 ? 0 : (f.y / (1 - f.h)) * 100}%;background-repeat:no-repeat`;
    return `<div class="evx-ph ${cls || ''}" style="aspect-ratio:${SHAPE_AR[shape]};${bg}" role="img" aria-label=""></div>`;
  }
  const evCover = (e, cls) => (e.cover ? `<div class="evx-ph ${cls || ''}" style="aspect-ratio:16 / 9;background:url('${e.cover}') center/cover"></div>` : evPh(e.photo, 'card', e.type, cls));
  function evChips(e, opts) {
    const T = ST.text, E = ST.esc, P = ST.pick, out = [];
    if (e.format === 'series' && e.series) {
      const s = seriesBySlug(e.series.slug), n = e.sessionNo, of = s && s.planned;
      out.push(`<span class="evx-chip is-s">${E(T('evSeries'))}${n ? ` · ${n}${of ? ` ${E(T('evOf'))} ${of}` : ''}` : ''}</span>`);
    } else out.push(`<span class="evx-chip is-o">${E(T('evOneTime'))}</span>`);
    if (!opts?.past && !opts?.hideVol && evVolOpen(e).length) out.push(`<span class="evx-chip is-v">● ${E(T('evNeedsVol'))}</span>`);
    if (opts && opts.past) out.push(`<span class="evx-chip is-h">${E(T('evHeld'))}</span>`);
    return out.join('');
  }
  /* ---------- add to the calendar: Google, or an .ics file for Apple and Outlook ---------- */
  function evCal(e) {
    const hm = s => { const m = /(\d{1,2})[:.](\d{2})/.exec(s || ''); return m ? m[1].padStart(2, '0') + m[2] + '00' : null; };
    const d1 = e.date.replace(/-/g, ''), d2 = (e.dateEnd || e.date).replace(/-/g, ''), t1 = hm(e.time), t2 = hm(e.timeEnd);
    if (!t1) { const end = new Date(evD(e.dateEnd || e.date).getTime() + 864e5).toISOString().slice(0, 10).replace(/-/g, ''); return { allDay: true, start: d1, end }; }
    let end = t2 ? `${d2}T${t2}` : null;
    if (!end) { const h = (+t1.slice(0, 2) + 2) % 24; end = `${d2}T${String(h).padStart(2, '0')}${t1.slice(2)}`; }
    return { start: `${d1}T${t1}`, end };
  }
  const evUrl = e => `${location.origin}${location.pathname}#events/e/${e.slug}`;
  function evGoogle(e) {
    const P = ST.pick, c = evCal(e);
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(P(e.title))}&dates=${c.start}/${c.end}&ctz=Asia/Yerevan&location=${encodeURIComponent(e.place ? P(e.place) : '')}&details=${encodeURIComponent((e.text ? P(e.text) + '\n\n' : '') + evUrl(e))}`;
  }
  function evIcs(list, name) {
    const P = ST.pick, esc = s => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const ev = list.map(e => { const c = evCal(e); return ['BEGIN:VEVENT', `UID:${e.id}@semitec.org`, `DTSTAMP:${stamp}`,
      c.allDay ? `DTSTART;VALUE=DATE:${c.start}` : `DTSTART;TZID=Asia/Yerevan:${c.start}`, c.allDay ? `DTEND;VALUE=DATE:${c.end}` : `DTEND;TZID=Asia/Yerevan:${c.end}`,
      `SUMMARY:${esc(P(e.title))}`, `LOCATION:${esc(e.place ? P(e.place) : '')}`, `DESCRIPTION:${esc((e.text ? P(e.text) + '\n\n' : '') + evUrl(e))}`, `URL:${evUrl(e)}`, 'END:VEVENT'].join('\r\n'); });
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SemiTec Foundation//semitec.org//EN', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${name || 'semitec-event'}.ics`;
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function evCalBtn(e, cls) {
    if (!e.date) return '';
    const T = ST.text, E = ST.esc;
    return `<span class="evx-cal ${cls || ''}"><button type="button" class="evx-b is-l" data-cal-toggle aria-expanded="false">＋ ${E(T('evAddCal'))}</button>
      <span class="evx-calm" hidden><a href="${E(evGoogle(e))}" target="_blank" rel="noopener">${E(T('evGoogle'))}</a><button type="button" data-ics="${E(e.slug)}">${E(T('evIcs'))}</button></span></span>`;
  }
  document.addEventListener('click', e => {
    const tg = e.target.closest('[data-cal-toggle]');
    document.querySelectorAll('.evx-calm').forEach(m => { if (!tg || m.parentNode !== tg.parentNode) { m.hidden = true; const b = m.parentNode.querySelector('[data-cal-toggle]'); if (b) b.setAttribute('aria-expanded', 'false'); } });
    if (tg) { const m = tg.parentNode.querySelector('.evx-calm'); m.hidden = !m.hidden; tg.setAttribute('aria-expanded', String(!m.hidden)); return; }
    const ic = e.target.closest('[data-ics]'); if (ic) { const ev = evBySlug(ic.dataset.ics); if (ev) evIcs([ev], ev.slug); return; }
    const icsS = e.target.closest('[data-ics-series]'); if (icsS) { const s = seriesBySlug(icsS.dataset.icsSeries); if (s) evIcs(ST.events().upcoming.filter(x => x.series && x.series.slug === s.slug), s.slug); return; }
    const sh = e.target.closest('[data-share]'); if (sh) { const ev = evBySlug(sh.dataset.share); if (!ev) return;
      if (navigator.share) navigator.share({ title: ST.pick(ev.title), url: evUrl(ev) }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(evUrl(ev)).then(() => { sh.textContent = ST.text('evCopied'); }).catch(() => {});
    }
  });

  /* ---------- the section ---------- */
  let homeEventFilter = 'all';
  const evFilter = (list, f) => list.filter(e => f === 'all' || (f === 'series' ? e.format === 'series' : f === 'one' ? e.format !== 'series' : evVolOpen(e).length > 0));
  function evRow(e, past) {
    const E = ST.esc, P = ST.pick, d = evD(e.date);
    return `<a class="evx-row" href="#events/e/${E(e.slug)}" style="--c:${EVC[e.type] || '#2f7b80'}">
      <span class="evx-date"><b>${d.getDate()}</b><span>${E(evFmt(d, { month: 'short' }))}</span></span>
      <span class="evx-rb"><span class="evx-chips">${evChips(e, { past })}</span><strong>${E(P(e.title))}</strong>
        <small>${E([evDay(e), evTime(e), e.place ? P(e.place) : ''].filter(Boolean).join(' · '))}</small></span>
      <span class="evx-go">${E(ST.text('evDetails'))} →</span></a>`;
  }
  const searchEventText = value => value.normalize('NFKC').toLocaleLowerCase().trim();
  function evUpcomingRow(e, selected) {
    const T = ST.text, E = ST.esc, P = ST.pick, date = evD(e.date), roles = evVolOpen(e), reg = evRegOpen(e) || registrations.has(e.slug);
    const href = `#events/e/${E(e.slug)}`, registerOpen = selected?.slug === e.slug && selected.action === 'register',
      volunteerOpen = selected?.slug === e.slug && selected.action === 'volunteer';
    const meta = [evDay(e), evTime(e), P(e.place)].filter(Boolean).join(' · ');
    const search = [P(e.title), P(e.place), P(e.series?.title), ...roles.map(role => P(role.title))].join(' ');
    return `<article class="evu-row" data-upcoming-row="${E(e.slug)}" data-search="${E(searchEventText(search))}" data-needs-volunteers="${!!roles.length}" style="--c:${EVC[e.type] || '#2f7b80'}">
      <span class="evx-date" aria-hidden="true"><b>${date.getDate()}</b><span>${E(evFmt(date, { month: 'short' }))}</span></span>
      <div class="evu-main"><span class="evx-chips">${evChips(e, { hideVol: true })}</span>
        <h2><a href="${href}">${E(P(e.title))}<span aria-hidden="true">↗</span></a></h2><p>${E(meta)}</p>
        ${roles.length ? `<p class="evu-need">${E(volunteerNeed(roles))}</p>` : ''}
      </div>
      <div class="evu-actions">
        ${reg ? `<button type="button" class="event-action event-action-primary" data-event-action="register" aria-expanded="${registerOpen}" aria-controls="up-register-${E(e.slug)}">${E(T('evRegister'))}<span aria-hidden="true">⌄</span></button>`
          : e.link?.href ? `<a class="event-action event-action-primary" href="${E(e.link.href)}" target="_blank" rel="noopener">${E(T('evRegister'))}<span aria-hidden="true">↗</span></a>` : ''}
        ${e.signupOptions?.length ? `<a class="event-action event-action-outline" href="${href}">${E(T('evApplicationOptions'))}</a>` : ''}
        ${roles.length ? `<button type="button" class="event-action event-action-outline" data-event-action="volunteer" aria-expanded="${volunteerOpen}" aria-controls="up-volunteer-${E(e.slug)}">${E(T('evVolunteer'))}<span aria-hidden="true">⌄</span></button>` : ''}
      </div>
      ${reg ? `<div class="evu-panel evx-reg" id="up-register-${E(e.slug)}" data-event-panel="register"${registerOpen ? '' : ' hidden'}><h3>${E(T('evRegTitle'))}</h3>${eventRegistrationHTML(e)}</div>` : ''}
      ${roles.length ? `<div class="evu-panel evx-vol" id="up-volunteer-${E(e.slug)}" data-event-panel="volunteer"${volunteerOpen ? '' : ' hidden'}><h3>${E(T('evVolNeeded'))}</h3><p class="evx-vn">${E(T('evVolNote'))}</p>${roles.map(role => volunteerRole(e, role)).join('')}</div>` : ''}
    </article>`;
  }
  function evUpcomingHTML(entry, events) {
    const T = ST.text, E = ST.esc;
    if (!events.length) return `<p class="evx-none">${E(T('evNoneUp'))}</p>`;
    return `<section class="evu"><div class="evu-tools">
      <label class="evu-search"><span>${E(T('evSearchUpcoming'))}</span><input type="search" data-upcoming-search value="${E(entry.query || '')}" placeholder="${E(T('evSearchHint'))}"></label>
      <label class="evu-filter"><input type="checkbox" data-upcoming-filter${entry.volunteersOnly ? ' checked' : ''}><span>${E(T('evVolunteerOnly'))}</span></label>
      <p class="evu-results" role="status"></p></div>
      <div class="evu-list">${events.map(event => evUpcomingRow(event, entry.eventPanel)).join('')}</div>
      <p class="evx-none evu-no-matches" hidden>${E(T('evNoMatches'))}</p></section>`;
  }
  function filterUpcoming(section, entry) {
    if (!section) return;
    const terms = searchEventText(entry.query || '').split(/\s+/).filter(Boolean);
    let visible = 0;
    section.querySelectorAll('[data-upcoming-row]').forEach(row => {
      row.hidden = (entry.volunteersOnly && row.dataset.needsVolunteers !== 'true') || !terms.every(term => row.dataset.search.includes(term));
      if (!row.hidden) visible++;
    });
    section.querySelector('.evu-results').textContent = ST.text('evResults').replace('{n}', evNum(visible));
    section.querySelector('.evu-no-matches').hidden = visible > 0;
  }
  function evNextCard(e) {
    const T = ST.text, E = ST.esc, P = ST.pick, vol = evVolOpen(e), need = vol.reduce((n, r) => n + Math.max(0, (r.count || 0) - r.found), 0);
    return `<article class="evx-next" style="--c:${EVC[e.type] || '#2f7b80'}">
      <a href="#events/e/${E(e.slug)}" class="evx-nph" aria-label="${E(P(e.title))}">${evPh(e.photo, 'card', e.type)}</a>
      <div class="evx-nb"><div class="evx-nt"><span class="evx-k">${E(T('evNext'))} · ${E(evDay(e, true))}${e.time ? ` · ${E(e.time)}` : ''}</span><span class="evx-chips">${evChips(e)}</span></div>
        <h3><a href="#events/e/${E(e.slug)}">${E(P(e.title))}</a></h3>
        ${e.text ? `<p>${E(P(e.text).slice(0, 220))}${P(e.text).length > 220 ? '…' : ''}</p>` : ''}${e.place ? `<p class="evx-pl">${E(P(e.place))}</p>` : ''}
        <div class="evx-acts">${evRegOpen(e) ? `<a class="evx-b is-g" href="#events/e/${E(e.slug)}">${E(T('evRegister'))} →</a>` : ''}
          ${vol.length ? `<a class="evx-b is-l" href="#events/e/${E(e.slug)}">${E(T('evVolunteer'))}${need ? ` · ${need}` : ''}</a>` : ''}${evCalBtn(e)}</div></div></article>`;
  }
  function evAList() {
    const T = ST.text, E = ST.esc, { upcoming, planned } = ST.events();
    const list = evFilter(upcoming, homeEventFilter), announced = evPlannedList(evFilter(planned, homeEventFilter));
    if (!list.length && announced) return announced;
    if (!list.length) return `<div class="evx-empty"><p><b>${E(T(upcoming.length ? 'evNoneFilter' : 'evNoneUp'))}</b>${upcoming.length ? '' : ` ${E(T('evNoneUpMore'))}`}</p><a class="evx-b is-l" href="#events/propose">${E(T('evProposeT'))} →</a></div>`;
    return `<div class="evx-up">${evNextCard(list[0])}<div class="evx-then">${list.length > 1 ? `<p class="evx-k">${E(T('evThen'))}</p>${list.slice(1, 5).map(e => evRow(e)).join('')}` : ''}
      <a class="evx-more" href="#events/upcoming">${E(T('evAllUpcoming'))} →</a></div></div>${announced}`;
  }
  function evAlbumTile(e) {
    const E = ST.esc, P = ST.pick, T = ST.text, n = [e.photos ? `${e.photos} ${T(e.photos === 1 ? 'evPastPhoto' : 'evPastPhotos')}` : '', e.videos ? `${e.videos} ${T(e.videos === 1 ? 'evPastVideo' : 'evPastVideos')}` : ''].filter(Boolean).join(' · ');
    return `<a class="evx-tile" href="#events/e/${E(e.slug)}">${evCover(e)}<span class="evx-tt"><span>${E(evFmt(evD(e.date), { month: 'short', year: 'numeric' }))}</span><strong>${E(P(e.title))}</strong>${n ? `<small>${E(n)}</small>` : ''}</span></a>`;
  }
  /* what our events look like: the ring of kinds and the examples (on the main page, or at the start of the Events page) */
  function evLooksHTML() {
    const T = ST.text, E = ST.esc, P = ST.pick, types = SITE_CONTENT.eventTypes || {}, ex = SITE_CONTENT.eventExamples || [];
    const ring = evOrder().filter(k => types[k] && (types[k].ring !== undefined ? types[k].ring : k !== 'other'));
    return `<section class="evx-looks ev2 rv">
      <h2 class="evx-look-title">${E(T('evLooks'))}</h2>
      <div class="ev2-ring" role="img" aria-label="${E(T('evLooks'))}">
        <span class="ev2-disc" aria-hidden="true" style="background:${evDisc(ring)}"></span>
        <span class="ev2-core"><b>${E(T('evRingTitle'))}</b><span>${E(T('evRingText'))}</span></span>
        ${ring.map((k, i) => `<span class="ev2-kind t-${k}" style="--i:${i};--a:${(i + .5) * 360 / ring.length - 90}deg;--ev:${EVC[k] || '#2f7b80'}">${icon(evIcon(k))}<span>${E(P(types[k].label))}</span></span>`).join('')}
      </div>
      ${ex.length ? `<div class="evx-ex">
        <h3>${E(T('evExampleTitle'))}</h3>
        <ul>${ex.map(example => {
          const type = types[example.type] || {};
          const context = [P(type.label || ''), P(example.format || '')].filter(Boolean);
          return `<li class="evx-exr" style="--c:${EVC[example.type] || '#2f7b80'}"><strong>${E(P(example.title))}</strong>
            ${context.length ? `<span>${context.map(E).join(' · ')}</span>` : ''}</li>`;
        }).join('')}</ul>
      </div>` : ''}
    </section>`;
  }
  function eventsPanel() {
    const T = ST.text, E = ST.esc, P = ST.pick;
    const series = SITE_CONTENT.series || [];
    const one = (SITE_CONTENT.events || []).filter(e => e.format !== 'series');
    const chip = (k, l) => `<button type="button" class="evx-f${homeEventFilter === k ? ' on' : ''}" data-evf="${k}" aria-pressed="${homeEventFilter === k}">${E(T(l))}</button>`;
    return `<div class="evx rv">
      <div class="evx-bar"><h3 class="evx-home-title">${E(T('evUpcoming'))}</h3>
        <span class="evx-fs">${chip('all', 'evAll')}${chip('series', 'evSeries')}${chip('one', 'evOneTime')}${chip('vol', 'evNeedsVol')}</span></div>
      <div class="evx-list xs-rv" id="evx-list">${evAList()}</div>
      <div class="evx-doors xs-rv">
        <a class="evx-door is-s" href="#events/series"><span class="evx-k">${E(T('evSeriesTitle'))}</span><b>${E(T('evSeriesDoorT'))}</b><span>${E(T('evSeriesDoor'))}</span><em>${series.length} ${E(T('evNSeries'))} →</em></a>
        <a class="evx-door is-o" href="#events/one-time"><span class="evx-k">${E(T('evOneTitle'))}</span><b>${E(T('evOneDoorT'))}</b><span>${E(T('evOneDoor'))}</span><em>${one.length} ${E(T(one.length === 1 ? 'evNEvent' : 'evNEvents'))} →</em></a></div>
      ${MENU_ON ? '' : evLooksHTML()}
      <a class="evx-prop" href="#events/propose"><span>${E(T('evPropRow'))}</span><b>${E(T('evProposeT'))} →</b></a>
    </div>`;
  }
  document.addEventListener('click', e => {
    const filter = e.target.closest('.evx [data-evf]');
    if (!filter) return;
    homeEventFilter = filter.dataset.evf;
    const root = filter.closest('.evx');
    root.querySelectorAll('[data-evf]').forEach(button => {
      const selected = button === filter;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const l = root.querySelector('#evx-list'); l.innerHTML = evAList(); l.classList.remove('is-in'); void l.offsetWidth; l.classList.add('is-in');
  });

  /* ---------- the pages one level down ---------- */
  function evHero(entry, title, lead, eb, col, extra, photo) {
    const T = ST.text, E = ST.esc, sec = sections.find(x => x.id === 'events');
    return `<header class="sub-hero evx-hero${photo ? ' has-ph' : ''}" style="--sc:${col || '#17262c'};--si:#f4f2ea"><div class="sub-w">
      <div class="sub-top"><button type="button" class="sub-back" data-sub-back><span aria-hidden="true">←</span>${E(T('subBackTo'))} ${E(subBackLabel(entry))}</button>
        <nav class="sub-crumb"><button type="button" data-sub-back>${E(ST.pick(sec.label))}</button><i aria-hidden="true">/</i><span aria-current="page">${E(title)}</span></nav></div>
      ${photo || ''}<p class="sub-eb">${E(eb || ST.pick(sec.label))}</p><h1 class="sub-title">${E(title)}</h1>${lead ? `<p class="sub-lead">${E(lead)}</p>` : ''}${extra || ''}</div></header>`;
  }
  function evSubTitle(entry) {
    const T = ST.text, P = ST.pick;
    if (entry.view === 'event') { const e = evBySlug(entry.slug); return e ? P(e.title) : T('evNotFound'); }
    if (entry.view === 'serie') { const s = seriesBySlug(entry.slug); return s ? P(s.title) : T('evSeriesTitle'); }
    return T({ upcoming: 'evUpTitle', past: 'evPastTitle', series: 'evSeriesTitle', one: 'evOneTitle', propose: 'evProposeT' }[entry.view] || 'evUpTitle');
  }
  function evPageHTML(entry) {
    const T = ST.text, E = ST.esc, P = ST.pick, { upcoming, past, planned } = ST.events();
    const list = (l, isPast) => (l.length ? `<div class="evx-rows">${l.map(e => evRow(e, isPast)).join('')}</div>` : `<p class="evx-none">${E(T(isPast ? 'evNonePast' : 'evNoneUp'))}</p>`);
    const wrap = (head, body) => `${head}<div class="sub-body evx-sub"><div class="sub-w">${body}</div></div>`;
    if (entry.view === 'upcoming') return wrap(evHero(entry, T('evUpTitle'), T('evUpLead')), (upcoming.length || !planned.length ? evUpcomingHTML(entry, upcoming) : '') + evPlannedList(planned));
    if (entry.view === 'past') return wrap(evHero(entry, T('evPastTitle'), T('evPastLead')), past.length ? `<div class="evx-album is-all">${past.map(e => evAlbumTile(e)).join('')}</div>` : list(past, true));
    if (entry.view === 'one') {
      const up = upcoming.filter(e => e.format !== 'series'), announced = planned.filter(e => e.format !== 'series'), pa = past.filter(e => e.format !== 'series');
      return wrap(evHero(entry, T('evOneTitle'), T('evOneLead'), '', '#8a6a2f'), `<p class="evx-k">${E(T('evUpcoming'))}</p>${up.length || !announced.length ? list(up) : ''}${evPlannedList(announced)}${pa.length ? `<p class="evx-k evx-gap">${E(T('evPastTab'))}</p><div class="evx-album is-all">${pa.map(e => evAlbumTile(e)).join('')}</div>` : ''}`);
    }
    if (entry.view === 'series') {
      const ss = SITE_CONTENT.series || [];
      return wrap(evHero(entry, T('evSeriesTitle'), T('evSeriesLead'), '', '#2f7b80'), ss.length ? `<div class="evx-sgrid">${ss.map(s => {
        const nx = [...upcoming, ...planned].find(e => e.series?.slug === s.slug);
        return `<a class="evx-scard" href="#events/series/${E(s.slug)}">${evPh(s.photo, 'card', 'meeting')}<span class="evx-sb"><span class="evx-k">${E(T('evSeries'))}${s.howOften ? ` · ${E(P(s.howOften))}` : ''}</span><strong>${E(P(s.title))}</strong>
          ${s.text ? `<span>${E(P(s.text).slice(0, 160))}${P(s.text).length > 160 ? '…' : ''}</span>` : ''}<em>${nx ? `${E(T('evNext'))}: ${E(evDay(nx))} · ${E(P(nx.title))}` : E(T('evNoSessions'))}</em></span></a>`; }).join('')}</div>` : `<p class="evx-none">${E(T('evNoSeries'))}</p>`);
    }
    if (entry.view === 'serie') {
      const s = seriesBySlug(entry.slug);
      if (!s) return wrap(evHero(entry, T('evSeriesTitle'), T('evNotFound')), '');
      const up = upcoming.filter(e => e.series && e.series.slug === s.slug), announced = planned.filter(e => e.series && e.series.slug === s.slug), pa = past.filter(e => e.series && e.series.slug === s.slug);
      const extra = `<div class="evx-facts">${s.howOften ? `<div><span>${E(T('evHowOften'))}</span><b>${E(P(s.howOften))}</b></div>` : ''}${s.planned ? `<div><span>${E(T('evSessions'))}</span><b>${s.planned} ${E(T('evPlanned'))}</b></div>` : ''}</div>
        ${up.length ? `<div class="evx-acts"><button type="button" class="evx-b is-g" data-ics-series="${E(s.slug)}">＋ ${E(T('evFollow'))}</button></div>` : ''}`;
      const ph = s.photo ? `<div class="evx-hph">${evPh(s.photo, 'header', 'meeting', 'is-d')}${evPh(s.photo, 'phone', 'meeting', 'is-m')}</div>` : '';
      return wrap(evHero(entry, P(s.title), s.text ? P(s.text) : '', T('evSeries'), '#2f7b80', extra, ph),
        `<p class="evx-k">${E(T('evUpcoming'))}</p>${up.length || !announced.length ? list(up) : ''}${evPlannedList(announced)}${pa.length ? `<p class="evx-k evx-gap">${E(T('evPastTab'))}</p><div class="evx-album is-all">${pa.map(e => evAlbumTile(e)).join('')}</div>` : ''}`);
    }
    if (entry.view === 'propose') return wrap(evHero(entry, T('evProposeT'), T('evProposeLead'), '', '#4a6b8a'), proposeHTML());
    const e = evBySlug(entry.slug);
    if (!e) return wrap(evHero(entry, T('evNotFound'), ''), `<a class="evx-more" href="#events/upcoming">${E(T('evAllUpcoming'))} →</a>`);
    return eventPageHTML(entry, e);
  }
  function eventPageHTML(entry, e) {
    const T = ST.text, E = ST.esc, P = ST.pick, past = evPast(e), col = EVC[e.type] || '#2f7b80';
    const series = e.series && seriesBySlug(e.series.slug);
    const reg = e.registration, vol = e.volunteers || [];
    const left = reg && reg.places ? Math.max(0, reg.places - reg.taken) : null;
    const facts = `<div class="evx-facts"><div><span>${E(T('evWhen'))}</span><b>${E(evDay(e, true))}</b>${evTime(e) ? `<small>${E(evTime(e))}</small>` : ''}</div>
      ${e.place ? `<div><span>${E(T('evWhere'))}</span><b>${E(P(e.place))}</b></div>` : ''}
      ${e.whoFor ? `<div><span>${E(T('evFor'))}</span><b>${E(P(e.whoFor))}</b>${reg && reg.places && !past ? `<small>${reg.places} ${E(T('evPlaces'))} · ${reg.taken} ${E(T('evTaken'))}</small>` : ''}</div>` : reg && reg.places && !past ? `<div><span>${E(T('evPlaces'))}</span><b>${left} ${E(T('evPlacesLeft'))}</b></div>` : ''}</div>`;
    const register = evRegOpen(e) || registrations.has(e.slug) ? `<a class="event-action event-action-primary" href="#evx-reg" data-jump="evx-reg">${E(T('evRegister'))}<span aria-hidden="true">↓</span></a>`
      : e.link?.href ? `<a class="event-action event-action-primary" href="${E(e.link.href)}" target="_blank" rel="noopener">${E(T('evRegister'))}<span aria-hidden="true">↗</span></a>` : '';
    const signupChoices = e.signupOptions?.length ? `<a class="event-action event-action-outline" href="#evx-apply" data-jump="evx-apply">${E(T('evApplicationOptions'))}</a>` : '';
    const dateUpdate = e.dateWatch ? `<a class="event-action event-action-outline" href="#evx-watch-${E(e.slug)}" data-jump="evx-watch-${E(e.slug)}">${E(T('evUpdateMe'))}</a>` : '';
    const volunteer = evVolOpen(e).length ? `<a class="event-action event-action-outline" href="#evx-vol" data-jump="evx-vol">${E(T('evVolunteer'))}<span aria-hidden="true">↓</span></a>` : '';
    const acts = past ? '' : `<div class="evx-acts">${register}${signupChoices}${dateUpdate}${volunteer}${evCalBtn(e)}<button type="button" class="evx-b is-l" data-share="${E(e.slug)}">${E(T('evShare'))}</button></div>`;
    const chips = `<div class="evx-chips">${evChips(e, { past })}${series ? `<a class="evx-chip is-sl" href="#events/series/${E(series.slug)}">${E(P(series.title))} →</a>` : ''}</div>`;
    const ph = `<div class="evx-hph">${evPh(e.photo, 'header', e.type, 'is-d')}${evPh(e.photo, 'phone', e.type, 'is-m')}</div>`;
    const head = evHero(entry, P(e.title), '', past ? `${T('evHeld')} · ${evDay(e, true)}` : P((SITE_CONTENT.eventTypes || {})[e.type]?.label || ''), col, chips + facts + acts, ph);
    const prog = e.programme ? P(e.programme).split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = /^(.+?)\s+[–—-]\s+(.+)$/.exec(l); return m ? `<div class="evx-pr"><b>${E(m[1])}</b><span>${E(m[2])}</span></div>` : `<div class="evx-pr"><span>${E(l)}</span></div>`; }).join('') : '';
    let body = '';
    if (!past) {
      if (e.text || prog) body += `<div class="evx-main">${e.text ? `<div class="evx-text">${P(e.text).split(/\n{2,}/).map(t => `<p>${E(t)}</p>`).join('')}</div>` : ''}
        ${prog ? `<div><p class="evx-k">${E(T('evProgramme'))}</p>${prog}</div>` : ''}</div>`;
      if (reg || registrations.has(e.slug)) body += `<section class="evx-reg" id="evx-reg"><h2>${E(T('evRegTitle'))}</h2>${eventRegistrationHTML(e)}</section>`;
      if (e.signupOptions?.length) body += `<section class="evx-reg" id="evx-apply"><h2>${E(T('evApplicationOptions'))}</h2>
        ${e.signupOptions.map(option => `<details class="evx-signup-box"><summary>${E(P(option.title))}</summary>${evSignupForm(e, option)}</details>`).join('')}</section>`;
      if (e.dateWatch) body += evDateWatch(e, true);
      if (vol.length) body += `<section class="evx-vol" id="evx-vol"><h2>${E(T('evVolNeeded'))}</h2><p class="evx-vn">${E(T('evVolNote'))}</p>
        ${vol.map(role => volunteerRole(e, role)).join('')}</section>`;
    } else {
      body += `<div class="evx-nums">${e.photos ? `<div><b>${e.photos}</b><span>${E(T(e.photos === 1 ? 'evPastPhoto' : 'evPastPhotos'))}</span></div>` : ''}${e.videos ? `<div><b>${e.videos}</b><span>${E(T(e.videos === 1 ? 'evPastVideo' : 'evPastVideos'))}</span></div>` : ''}</div>
        ${e.recap ? `<div class="evx-text"><p class="evx-k">${E(T('evRecap'))}</p>${P(e.recap).split(/\n{2,}/).map(t => `<p>${E(t)}</p>`).join('')}</div>` : e.text ? `<div class="evx-text">${P(e.text).split(/\n{2,}/).map(t => `<p>${E(t)}</p>`).join('')}</div>` : ''}
        ${(e.gallery || []).length ? `<section class="evx-gal"><p class="evx-k">${E(T('evGallery'))}</p><div class="evx-gg">${e.gallery.map((g, i) => `<button type="button" class="evx-gi${g.kind === 'video' ? ' is-v' : ''}" data-gal="${E(e.slug)}|${i}" aria-label="${E(g.caption ? P(g.caption) : T('viewImage'))}">${g.kind === 'video' ? `<video src="${E(g.url)}#t=0.5" preload="metadata" muted playsinline></video><i aria-hidden="true">▶</i>` : `<img src="${E(g.url)}" alt="${E(g.caption ? P(g.caption) : '')}" loading="lazy">`}</button>`).join('')}</div>
          <p class="evx-vn">${E(T('evGalleryNote'))}</p></section>` : ''}`;
    }
    const nx = series && ST.events().upcoming.find(x => x.series && x.series.slug === series.slug && x.slug !== e.slug);
    if (nx) body += `<a class="evx-nextin" href="#events/e/${E(nx.slug)}"><span><span class="evx-k">${E(T('evNextInSeries'))}</span><b>${E(P(nx.title))}</b><small>${E(evDay(nx, true))}</small></span><span class="evx-next-arrow" aria-hidden="true">→</span></a>`;
    /* phones: the actions stay in a bar at the bottom while the page is read */
    const pbar = past || !(register || volunteer || signupChoices || dateUpdate) ? '' : `<div class="evx-pbar">${register}${signupChoices}${dateUpdate}${volunteer}${evCalBtn(e, 'is-up')}</div>`;
    return `${head}<div class="sub-body evx-sub"><div class="sub-w">${body}</div>${pbar}</div>`;
  }
  /* ---------- propose an event, and vote for the ones the Director listed ---------- */
  function proposeHTML() {
    const T = ST.text, E = ST.esc, P = ST.pick, types = SITE_CONTENT.eventTypes || {}, list = SITE_CONTENT.proposals || [];
    /* the kinds a visitor can choose (from the ERP), with Other last */
    const pkinds = evOrder().filter(k => types[k] && (types[k].propose !== undefined ? types[k].propose : true)).sort((a, b) => (a === 'other') - (b === 'other'));
    if (!pkinds.includes('other')) { types.other = types.other || { label: ['Other', 'Այլ'] }; pkinds.push('other'); }
    return `<div class="evx-pp"><form class="evx-pf" novalidate>
        <label class="jn-hp" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off"></label>
        <label class="jn-f"><span>${E(T('pfTitle'))}</span><input name="title" maxlength="160"></label>
        <fieldset class="jn-c"><legend>${E(T('pfType'))}</legend>${pkinds.map((k, i) => `<label><input type="radio" name="type" value="${k}"${i ? '' : ' checked'}><span>${E(P(types[k].label))}</span></label>`).join('')}</fieldset>
        <label class="jn-f evx-other" hidden><span>${E(T('pfOther'))}</span><input name="typeOther" maxlength="120" placeholder="${E(T('pfOtherPh'))}"></label>
        <fieldset class="jn-c"><legend>${E(T('pfFormat'))}</legend><label><input type="radio" name="format" value="one_time" checked><span>${E(T('pfOne'))}</span></label><label><input type="radio" name="format" value="series"><span>${E(T('pfSeries'))}</span></label></fieldset>
        <label class="jn-f"><span>${E(T('pfText'))}</span><textarea name="text" rows="4"></textarea></label>
        <div class="evx-rg"><input name="name" autocomplete="name" placeholder="${E(T('fName'))}"><input name="email" type="email" autocomplete="email" placeholder="${E(T('fEmail'))}"><input name="organisation" autocomplete="organization" placeholder="${E(T('fOrgName'))}"></div>
        <label class="jn-ok"><input type="checkbox" name="consent"><span>${E(T('fConsent'))}</span></label>
        <div class="evx-acts"><button type="submit" class="evx-b is-g"${ST.erp.ok ? '' : ' disabled'}>${E(T('pfSend'))} →</button></div>
        ${ST.erp.ok ? '' : `<p class="jn-note">${E(T('formUnavailable'))}</p>`}<p class="jn-done" hidden>${E(T('pfDone'))}</p><p class="evx-err" hidden></p></form>
      <section class="evx-pl"><p class="evx-k">${E(T('pvTitle'))}</p>${list.length ? list.map(p => `<article class="evx-prp" data-prop="${E(p.id)}">
          <div class="evx-pv"><b>${p.votes}</b><span>${E(T('pvVotes'))}</span></div>
          <div class="evx-pt">${p.type && types[p.type] ? `<span class="evx-k">${E(P(types[p.type].label))}${p.typeOther ? `: ${E(p.typeOther)}` : ''}${p.format ? ` · ${E(T(p.format === 'series' ? 'pfSeriesTag' : 'pfOneTag'))}` : ''}</span>` : ''}<strong>${E(p.title)}</strong>${p.text ? `<p>${E(p.text)}</p>` : ''}${p.by ? `<small>${E(T('pvBy'))} ${E(p.by)}</small>` : ''}
            ${p.status === 'planned' ? `<span class="evx-chip is-s">${E(T('pvPlanned'))}</span>` : `<button type="button" class="evx-b is-l" data-vote-open>${E(T('pvVote'))}</button>
            <form class="evx-vf" hidden novalidate><label class="jn-hp" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off"></label>
              <div class="evx-rg"><input name="name" autocomplete="name" placeholder="${E(T('fName'))}"><input name="email" type="email" autocomplete="email" placeholder="${E(T('fEmail'))}"><input name="organisation" autocomplete="organization" placeholder="${E(T('fOrgName'))}"></div>
              <label class="jn-ok"><input type="checkbox" name="consent"><span>${E(T('fConsent'))}</span></label>
              <div class="evx-acts"><button type="submit" class="evx-b is-g">${E(T('pvVoteFor'))} →</button><span class="evx-left">${E(T('pvVoteNote'))}</span></div><p class="evx-err" hidden></p></form>`}</div></article>`).join('') : `<p class="evx-none">${E(T('pvNone'))}</p>`}</section></div>`;
  }
  /* sending: registration, a proposal, a vote */
  function evPost(form, path, data, done) {
    const fd = new FormData(form), d = { ...data, lang: ST.state.lang, website: fd.get('website') || '', consent: !!fd.get('consent') };
    ['name', 'email', 'organisation', 'title', 'text', 'type', 'typeOther', 'format'].forEach(k => { if (fd.get(k) !== null) d[k] = String(fd.get(k)).trim(); });
    const err = form.querySelector('.evx-err'); if (err) err.hidden = true;
    const bad = !d.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email || '') || !d.consent || ('title' in d && !d.title) || (d.type === 'other' && !d.typeOther);
    form.classList.toggle('is-check', bad); if (bad || !ST.erp.ok) return;
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    fetch(ST.erpUrl(path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(r => r.json().then(j => ({ ok: r.ok, status: r.status, j })))
      .then(({ ok, status, j }) => {
        if (!ok) { btn.disabled = false; if (err) { err.hidden = false; err.textContent = status === 409 && path.includes('/vote') ? ST.text('pvAlready') : (j && j.error) || ST.text('formUnavailable'); } return; }
        done(j);
      }).catch(() => { btn.disabled = false; if (err) { err.hidden = false; err.textContent = ST.text('formUnavailable'); } });
  }
  document.addEventListener('change', e => {
    const r = e.target.closest('.evx-pf input[name="type"]'); if (!r) return;
    const box = r.form.querySelector('.evx-other'); box.hidden = r.value !== 'other'; if (!box.hidden) box.querySelector('input').focus();
  });
  document.addEventListener('submit', e => {
    const signup = e.target.closest('.evx-signup');
    if (signup) { e.preventDefault(); evSendSignup(signup); return; }
    const rf = e.target.closest('.evx-rf'), pf = e.target.closest('.evx-pf'), vf = e.target.closest('.evx-vf'); if (!rf && !pf && !vf) return;
    e.preventDefault();
    if (rf) evPost(rf, 'register', { event: rf.dataset.ev }, j => {
      const message = j.already ? 'evRegAlready' : 'evRegDone';
      registrations.set(rf.dataset.ev, message);
      rf.classList.add('is-sent');
      const result = rf.querySelector('.jn-done');
      result.hidden = false;
      result.textContent = ST.text(message);
    });
    if (pf) evPost(pf, 'proposals', {}, () => { pf.classList.add('is-sent'); pf.querySelector('.jn-done').hidden = false; });
    if (vf) { const card = vf.closest('[data-prop]'); evPost(vf, `proposals/${card.dataset.prop}/vote`, {}, j => {
      card.querySelector('.evx-pv b').textContent = j.votes; vf.hidden = true; const b = card.querySelector('[data-vote-open]'); b.outerHTML = `<span class="evx-chip is-h">${ST.esc(ST.text('pvVoted'))}</span>`;
      const p = (SITE_CONTENT.proposals || []).find(x => x.id === card.dataset.prop); if (p) p.votes = j.votes; }); }
  });
  document.addEventListener('click', e => {
    const vo = e.target.closest('[data-vote-open]'); if (vo) { const f = vo.parentNode.querySelector('.evx-vf'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input[name=name]').focus(); return; }
    const j = e.target.closest('[data-jump]'); if (j) { e.preventDefault(); const t = document.getElementById(j.dataset.jump); if (t) {
        if (t.matches('details')) t.open = true;
        t.scrollIntoView({ behavior: ST.state.reduced ? 'auto' : 'smooth', block: 'start' });
      } return; }
    const v = e.target.closest('[data-vol]');
    if (v) {
      const [event, role] = v.dataset.vol.split('|');
      const form = v.closest('.jn');
      if (form) setVolunteerChoice(form, { event, role });
      else ST.joinOpen('volunteer', 'push', undefined, { event, role });
      return;
    }
    const clear = e.target.closest('[data-clear-volunteer]');
    if (clear) { setVolunteerChoice(clear.closest('.jn'), { event: undefined, role: undefined }); return; }
    const sp = e.target.closest('[data-subpath]'); if (sp) { subOpen({ kind: 'path', path: sp.dataset.subpath.split('/') }, 'push'); return; }
    const g = e.target.closest('[data-gal]'); if (g) { const [slug, i] = g.dataset.gal.split('|'); evLightbox(evBySlug(slug), +i); }
  });
  /* ---------- the gallery full screen: arrows, swipe, Escape ---------- */
  function evLightbox(ev, i) {
    if (!ev || !(ev.gallery || []).length) return;
    const T = ST.text, E = ST.esc, P = ST.pick, list = ev.gallery;
    let k = i, box = document.getElementById('evx-lb');
    if (!box) { box = document.createElement('div'); box.id = 'evx-lb'; box.className = 'evx-lb'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); document.body.append(box); }
    const show = () => { const g = list[k];
      box.innerHTML = `<button type="button" class="evx-lbx" data-lb="x" aria-label="${E(T('evClose'))}">✕</button>
        <button type="button" class="evx-lbn is-p" data-lb="-1" aria-label="${E(T('evPrev'))}">‹</button><button type="button" class="evx-lbn is-n" data-lb="1" aria-label="${E(T('evNextPh'))}">›</button>
        <figure>${g.kind === 'video' ? `<video src="${E(g.url)}" controls autoplay playsinline></video>` : `<img src="${E(g.url)}" alt="${E(g.caption ? P(g.caption) : '')}">`}
        <figcaption>${g.caption ? E(P(g.caption)) + ' · ' : ''}${k + 1} / ${list.length}</figcaption></figure>`; };
    const close = () => { box.classList.remove('is-open'); box.innerHTML = ''; removeEventListener('keydown', key); };
    const key = ev2 => { if (ev2.key === 'Escape') close(); if (ev2.key === 'ArrowRight') { k = (k + 1) % list.length; show(); } if (ev2.key === 'ArrowLeft') { k = (k - 1 + list.length) % list.length; show(); } };
    box.onclick = ev2 => { const b = ev2.target.closest('[data-lb]'); if (b) { if (b.dataset.lb === 'x') close(); else { k = (k + +b.dataset.lb + list.length) % list.length; show(); } } else if (ev2.target === box) close(); };
    let x0 = null; box.ontouchstart = t => { x0 = t.touches[0].clientX; }; box.ontouchend = t => { if (x0 === null) return; const dx = t.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) { k = (k + (dx < 0 ? 1 : -1) + list.length) % list.length; show(); } };
    addEventListener('keydown', key); show(); box.classList.add('is-open');
  }
  /* One ERP-backed volunteer event list, used by Support and Community. */
  function volEvents() { return ST.events().upcoming.filter(e => evVolOpen(e).length); }
  function volunteerEventsHTML() {
    const T = ST.text, E = ST.esc, P = ST.pick, events = volEvents();
    return `<section class="exn" id="volunteer-events" aria-labelledby="exn-title"><header class="exn-head"><div><h2 id="exn-title">${E(T('exNow'))}</h2>
        ${events.length ? `<p>${E(T('exBrowseRoles'))}</p>` : ''}</div>
      ${events.length > 1 ? `<div class="exn-nav" hidden>
        <button type="button" data-events-rail="-1" aria-label="${E(T('exPreviousEvents'))}">←</button>
        <button type="button" data-events-rail="1" aria-label="${E(T('exNextEvents'))}">→</button></div>` : ''}</header>
      ${events.length ? `<div class="exn-g" role="region" aria-labelledby="exn-title" tabindex="0">${events.map(e => {
        const roles = evVolOpen(e), title = P(e.title);
        return `<article class="exn-c" style="--c:${EVC[e.type] || '#8b2c10'}">
          <div class="exn-info"><span class="evx-k">${E(evDay(e, true))}</span>
            <h3><a href="#events/e/${E(e.slug)}"><span>${E(title)}</span><span aria-hidden="true">↗</span></a></h3>
            <p>${E(volunteerNeed(roles))}</p></div>
          <div class="exn-roles" role="region" aria-label="${E(T('exRoleList').replace('{event}', title))}" tabindex="0">${roles.map(role => volunteerRole(e, role, true)).join('')}</div>
          <small class="exn-more-roles" hidden>${E(T('exScrollRoles'))} ↓</small>
        </article>`;
      }).join('')}</div>` : `<p class="evx-none">${E(T('exNone'))}</p>`}
    </section>`;
  }
  function volunteerEventLink(event) {
    const T = ST.text, E = ST.esc, title = ST.pick(event.title);
    return `<a class="jn-event-link" href="${E(evHash({ view: 'event', slug: event.slug }))}" target="_blank" rel="noopener"
      aria-label="${E(T('volEventDetailsLabel').replace('{event}', title))}">${E(T('volEventDetails'))} <span aria-hidden="true">↗</span></a>`;
  }
  function volunteerChoiceHTML(entry) {
    const T = ST.text, E = ST.esc, P = ST.pick, event = entry.event && volEvents().find(item => item.slug === entry.event);
    const role = event && evVolOpen(event).find(item => item.id === entry.role);
    if (!role) {
      if (!entry.role) return '';
      if (!ST.erp.ok) return `<p>${E(T('formUnavailable'))}</p>`;
      return `<p role="status">${E(T('volRoleUnavailable'))}</p>
        <button class="event-action event-action-outline" type="button" data-clear-volunteer>${E(T('volClearRole'))}</button>`;
    }
    return `<input type="hidden" name="event" value="${E(event.slug)}">
      <input type="hidden" name="role" value="${E(role.id)}">
      <p><b>${E(P(role.title))}</b><br>${E(P(event.title))} · ${E(evDay(event, true))}</p>
      <div class="jn-volunteer-actions">${volunteerEventLink(event)}
        <button class="event-action event-action-outline" type="button" data-clear-volunteer>${E(T('volClearRole'))}</button></div>`;
  }
  function joinVolunteerPicker(entry) {
    const T = ST.text, E = ST.esc, P = ST.pick, events = volEvents();
    const list = events.map(event => `<article>
      <header class="jn-volunteer-event"><div><h3>${E(P(event.title))}</h3>
        <p>${E(evDay(event, true))}${P(event.place) ? ' · ' + E(P(event.place)) : ''}</p></div>
        ${volunteerEventLink(event)}</header>
      ${evVolOpen(event).map(role => volunteerRole(event, role, true)).join('')}
    </article>`).join('');
    return `<section class="jn-volunteer-picker" data-for="volunteer" aria-labelledby="jn-volunteer-title">
      <h2 id="jn-volunteer-title">${E(T('volJoinTitle'))}</h2>
      <p>${E(T('volJoinHint'))}</p>
      <div class="jn-volunteer-state" data-join-volunteer-state tabindex="-1">${volunteerChoiceHTML(entry)}</div>
      <details class="jn-volunteer-details">
        <summary>${E(T('volEventsLink'))}</summary>
        ${list ? `<p>${E(T('volReadEventHint'))}</p><div class="jn-volunteer-list">${list}</div>` : `<p>${E(T('exNone'))}</p>`}
      </details>
    </section>`;
  }
  function setVolunteerChoice(form, choice) {
    const entry = sub.stack.at(-1);
    if (!form || !isJoin(entry) || entry.as !== 'volunteer') return;
    Object.assign(entry, choice);
    const state = form.querySelector('[data-join-volunteer-state]'), picker = form.querySelector('.jn-volunteer-details');
    state.innerHTML = volunteerChoiceHTML(entry);
    picker.open = !choice.role;
    if (choice.role) state.focus();
    else picker.querySelector('summary').focus();
    history.replaceState({ stSub: sub.stack.map(x => ({ ...x })) }, '', joinEntryHash(entry));
  }
  function volunteerSkillsHTML() {
    const T = ST.text, E = ST.esc;
    return `<section class="vol-offer"><div><h2>${E(T('volFindTitle'))}</h2><p>${E(T('volFindText'))}</p></div>
      <a class="event-action event-action-primary" href="#join/volunteer">${E(T('volSkillsLink'))}</a></section>`;
  }
  function syncVolunteerRail(rail) {
    if (!rail) return;
    const room = rail.scrollWidth - rail.clientWidth;
    const nav = rail.closest('.exn').querySelector('.exn-nav');
    if (nav) {
      nav.hidden = room < 3;
      nav.querySelector('[data-events-rail="-1"]').disabled = rail.scrollLeft < 3;
      nav.querySelector('[data-events-rail="1"]').disabled = rail.scrollLeft >= room - 3;
    }
    rail.querySelectorAll('.exn-roles').forEach(roles => {
      roles.nextElementSibling.hidden = roles.scrollHeight <= roles.clientHeight + 2;
    });
  }
  function expertiseHTML() {
    const T = ST.text, E = ST.esc, cols = ['#2f7b80', '#4a6b8a', '#8b2c10', '#b08a45'];
    return `<div class="exw"><p class="sub-k">${E(T('exWays'))}</p><div class="exw-g">${[1, 2, 3, 4].map((n, i) => `<div style="--c:${cols[i]}"><b>${E(T('ex' + n))}.</b><span>${E(T('ex' + n + 't'))}</span></div>`).join('')}</div></div>
      ${volunteerEventsHTML()}${volunteerSkillsHTML()}`;
  }
  function volunteerOverview(child) {
    const T = ST.text, E = ST.esc, P = ST.pick;
    const ways = (child.items || []).map(item => {
      const text = P(item), divider = text.search(/[:։]/);
      const title = divider < 0 ? text : text.slice(0, divider);
      const detail = divider < 0 ? '' : text.slice(divider + 1).trim();
      return `<li><b>${E(title)}</b>${detail ? `<small>${E(detail)}</small>` : ''}</li>`;
    }).join('');
    return `<section class="vol-page-intro" aria-labelledby="vol-page-title"><div class="vol-page-copy">
      <h2 id="vol-page-title">${E(T('volAboutTitle'))}</h2>
      <p>${E(T('volAboutText'))}</p>
      <ul class="vol-page-ways">${ways}</ul>
      <a class="event-action event-action-primary" href="#volunteer-events">${E(T('volEventsLink'))}</a>
      </div>
      <img class="vol-page-art" src="assets/community/volunteer-workshop-illustration.jpg" width="1080" height="720"
        loading="lazy" decoding="async" alt="${E(T('volWorkshopImageAlt'))}"></section>
      ${volunteerEventsHTML()}${volunteerSkillsHTML()}`;
  }

  /* A group application can also carry the ERP group key in the address. */
  const joinHash = (as, groupId) => '#join/' + (JOIN.includes(as) ? as : 'question') +
    (isGroupChoice(as) && groupId && groupId !== 'unsure' ? '/' + encodeURIComponent(groupId) : '');
  const joinEntryHash = entry => entry.as === 'volunteer' && entry.event && entry.role
    ? `#join/volunteer/${encodeURIComponent(entry.event)}/${encodeURIComponent(entry.role)}`
    : joinHash(entry.as, entry.groupId);
  function joinOf(href) {
    const volunteer = /^#join\/volunteer\/([^/?#]+)\/([^/?#]+)$/.exec(href || '');
    if (volunteer) {
      try { return { as: 'volunteer', event: decodeURIComponent(volunteer[1]), role: decodeURIComponent(volunteer[2]) }; }
      catch { return null; }
    }
    const match = /^#join(?:\/([a-z]+)(?:\/([^/]+))?)?$/.exec(href || '');
    if (!match || (match[2] && !isGroupChoice(match[1]))) return null;
    let groupId;
    if (match[2]) {
      try { groupId = decodeURIComponent(match[2]); } catch { return null; }
    }
    return { as: match[1] || 'question', groupId };
  }
  ST.joinOpen = (as, how, groupId, { event, role } = {}) => {
    if (document.documentElement.dataset.mode === '3d') { ST.go(['support', 'join']); return; }
    subOpen({ kind: 'path', path: ['support', 'join'], as, groupId, event, role }, how || 'push');
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#join"]'); if (!a || !on) return;
    const join = joinOf(a.getAttribute('href')); if (!join) return;
    e.preventDefault(); e.stopPropagation(); ST.joinOpen(join.as, 'push', join.groupId, join);
  }, true);
  const isJoin = e => e && e.kind === 'path' && e.path[0] === 'support' && e.path[1] === 'join';
  function subTitleOf(e) {
    const P = ST.pick;
    if (isGroupsPage(e) && e.groupId) { const group = groupFor(e); if (group) return P(group.name); }
    if (isJoin(e)) return ST.text('jnTitle');
    if (isGive(e)) return ST.text('sgW4');
    if (isEvE(e)) return evSubTitle(e);
    if (isGovE(e)) return ST.text(GOV[e.view].title);
    if (isEditorial(e)) return e.submitReport ? ST.text('edSubmitReport') : P(ST.editorialLabel(e.part || e.sid));
    if (isSecE(e)) return e.part === 'symbol' ? ST.text('aboutStory') : ST.pick(SX(subSecOf(e)).label || ['', '']);
    if (e.kind === 'path') { const s = sections.find(x => x.id === e.path[0]), k = s && (s.children || []).find(x => x.id === e.path[1]); return k ? P(k.title) : ''; }
    const it = cardList(e)[e.idx]; return it ? P(it.short || it.title) : '';
  }
  /* the label of Back: the page before this one (a sub-page), else the section that was being read, else the page's own section */
  function subBackLabel(entry) {
    const st = sub.stack, i = st.indexOf(entry);
    if (i > 0) return subTitleOf(st[i - 1]);
    const from = sub.from && sections.find(x => x.id === sub.from);
    if (from) return ST.pick(from.label);
    return ST.pick((sections.find(x => x.id === subSecOf(entry)) || sections[0]).label);
  }
  /* ---------- About › Governance: three doors (Founders, Board of Trustees, Director), each opening its own page
     with the people an administrator chose in the ERP (People on the site). One photo for each person; someone in two
     groups (a founder who is the Director) is on both pages, each with the text for that role, linked to the other. ---------- */
  const GOV = {
    founders: { grp: 'founder', col: '#8a6a2f', eb: 'govEbF', title: 'pgFounders', txt: 'govTxtF', n: 'govNF' },
    board: { grp: 'board', col: '#2f7b80', eb: 'govEbB', title: 'pgBoard', txt: 'govTxtB', n: 'govNB', lead: 'govLeadB' },
    director: { grp: 'director', col: '#4a6b8a', eb: 'govEbD', title: 'pgDirector', txt: 'govTxtD', n: 'govND' },
  };
  const GOV_OF = { founder: 'founders', board: 'board', director: 'director' };
  const isGovE = e => e && e.kind === 'gov';
  const govOf = h => { const m = /^#(?:about\/)?governance\/(founders|board|director)$/.exec(h || ''); return m ? { kind: 'gov', view: m[1] } : null; };
  const govHref = view => `#${MENU_ON ? 'about/' : ''}governance/${view}`;
  const govPeople = view => (SITE_CONTENT.sitePeople || []).filter(p => p.group === GOV[view].grp);
  const govName = p => ST.pick(p.name || ['', '']);
  const govFace = (p, cls) => (p.photo ? evPh(p.photo, 'portrait', 'meeting', cls || '') : `<span class="gv-ini ${cls || ''}" aria-hidden="true">${ST.esc(govName(p).split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</span>`);
  ST.govOpen = (entry, how = 'push') => {
    if (document.documentElement.dataset.mode === '3d') { ST.go(['purpose', 'governance']); return; }
    if (MENU_ON && !sub.stack.some(e => e.kind === 'path' && e.path.join('/') === 'purpose/governance')) {
      openUnder('purpose', { kind: 'path', path: ['purpose', 'governance'] });
      how = 'push';
    }
    subOpen(entry, how);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#governance/"], a[href^="#about/governance/"]');
    if (!a || !on || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    const entry = govOf(a.getAttribute('href')); if (!entry) return;
    e.preventDefault(); e.stopPropagation(); ST.govOpen(entry);
  }, true);
  function govDoorsHTML() {
    const T = ST.text, E = ST.esc, views = Object.keys(GOV);
    return `<div class="gv-doors">${views.map(v => { const g = GOV[v], l = govPeople(v); return `<a class="gv-door" href="${govHref(v)}" style="--c:${g.col}">
      <span class="gv-eb">${E(T(g.eb))}</span><b>${E(T(g.title))}</b>
      ${l.length ? `<span class="gv-faces">${l.slice(0, 5).map(p => `<span class="gv-face">${govFace(p)}</span>`).join('')}</span>` : ''}
      <span class="gv-txt">${E(T(g.txt))}</span><em>${!l.length ? E(T('openPage')) : v === 'director' ? E(T(g.n)) : `${l.length} ${E(T(l.length === 1 ? g.n + '1' : g.n))}`} →</em></a>`; }).join('')}</div>`;
  }
  function govHero(entry, g) {
    const T = ST.text, E = ST.esc, sec = sections.find(x => x.id === 'purpose');
    return `<header class="sub-hero gv-hero" style="--sc:${g.col};--si:#f4f2ea"><div class="sub-w">
      <div class="sub-top"><button type="button" class="sub-back" data-sub-back><span aria-hidden="true">←</span>${E(T('subBackTo'))} ${E(subBackLabel(entry))}</button>
        <nav class="sub-crumb"><button type="button" data-sub-back>${E(ST.pick(sec.label))}</button><i aria-hidden="true">/</i><a href="#${ST.pageHash(['purpose', 'governance'])}">${E(T('govT'))}</a><i aria-hidden="true">/</i><span aria-current="page">${E(T(g.title))}</span></nav></div>
      <p class="sub-eb">${E(T('govT'))}</p><h1 class="sub-title">${E(T(g.title))}</h1>${g.lead ? `<p class="sub-lead">${E(T(g.lead))}</p>` : ''}</div></header>`;
  }
  const GOV_ALSO = { founders: 'govAlsoF', board: 'govAlsoB', director: 'govAlsoD' };
  const govAlso = p => (p.also || []).filter(x => GOV_OF[x]).map(x => `<a class="gv-also" href="${govHref(GOV_OF[x])}">${ST.esc(ST.text(GOV_ALSO[GOV_OF[x]]))} →</a>`).join('');
  function govPageHTML(entry) {
    const T = ST.text, E = ST.esc, P = ST.pick, v = entry.view, g = GOV[v], l = govPeople(v);
    const line = p => (p.title ? P(p.title) : '');
    const text = p => (p.text && P(p.text) ? P(p.text).split(/\n{2,}/).map(x => `<p>${E(x)}</p>`).join('') : '');
    let body;
    if (!l.length) body = `<p class="evx-none">${E(T('govNone'))}</p>`;
    else if (v === 'founders') body = `<div class="gv-rows">${l.map(p => `<article class="gv-row">${govFace(p, 'gv-pic')}<div><h2>${E(govName(p))}</h2>${line(p) ? `<p class="gv-line">${E(line(p))}</p>` : ''}<div class="gv-text">${text(p)}</div><div class="gv-links">${govAlso(p)}</div></div></article>`).join('')}</div>`;
    else if (v === 'board') body = `<div class="gv-grid">${l.map(p => `<article class="gv-card">${govFace(p, 'gv-pic')}<h2>${E(govName(p))}</h2>${line(p) ? `<p class="gv-line">${E(line(p))}</p>` : ''}<div class="gv-text">${text(p)}</div><div class="gv-links">${govAlso(p)}</div></article>`).join('')}</div>`;
    else body = l.map(p => `<article class="gv-dir">${govFace(p, 'gv-pic')}<div><h2>${E(govName(p))}</h2>${line(p) ? `<p class="gv-line">${E(line(p))}</p>` : ''}<div class="gv-text is-big">${text(p)}</div>
      <div class="gv-links">${govAlso(p)}<a class="gv-also" href="${govHref('board')}">${E(T('govReports'))} →</a></div></div></article>`).join('');
    return `${govHero(entry, g)}<div class="sub-body gv-sub"><div class="sub-w">${body}</div></div>`;
  }
  /* the founders, the Board and the Director with their photos: chosen and cut by an administrator in the ERP
     (Visit page › People on the site); none until the ERP gives them */
  function photosHTML() {
    const T = ST.text, E = ST.esc, P = ST.pick, list = SITE_CONTENT.sitePeople || [];
    if (!list.length) return '';
    const groups = [['founder', 'pgFounders'], ['board', 'pgBoard'], ['director', 'pgDirector']].map(([g, k]) => [k, list.filter(p => p.group === g)]).filter(([, l]) => l.length);
    const nm = p => P(p.name || ['', '']);
    return `<div class="pg">${groups.map(([k, l]) => `<div class="pg-g"><p class="sub-k">${E(T(k))}</p><div class="pg-list">${l.map(p => `<figure class="pg-p">
      <span class="pg-ph">${p.photo ? evPh(p.photo, 'portrait', 'meeting', 'pg-img') : `<b>${E(nm(p).split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</b>`}</span>
      <figcaption><strong>${E(nm(p))}</strong><span>${E(p.title ? P(p.title) : '')}</span>${p.text && P(p.text) ? `<p class="pg-t">${E(P(p.text))}</p>` : ''}</figcaption></figure>`).join('')}</div></div>`).join('')}</div>`;
  }
  /* ---------- Pages ("menu" layout, the default; ?layout=classic gives the long page back).
     The main page is the opening and four sections (Directions, Events, Impact, Get Involved) with the chip map
     of just those sections. The menu in the header opens a page for each item, with more than the main page shows:
     About (Who we are, Mission & Vision), Directions, Events, Community, Transparency, Get Involved,
     and the gold Support. A page = its title band, its content, the footer of all pages. Sub-pages open over their page
     and show where they are with a path (SemiTec / Directions / University Laboratories), never a Back button. ---------- */
  const MENU_ON = !!ST.menuLayout;
  document.documentElement.classList.toggle('menu-layout', MENU_ON);
  const MAIN = ['overview', 'initiatives', 'events', 'impact', 'support'];
  const PAGES = {   // slug → what the page holds: sections moved into it (secs), or a page drawn for it (body); sec = its section
    about: { sec: 'purpose', secs: ['purpose'], col: '#17262c' },
    directions: { sec: 'initiatives', body: () => dirBody(), col: '#2f7b80' },
    events: { sec: 'events', body: () => evBody(), col: '#4a6b8a' },
    community: { sec: 'people', secs: ['people'], col: '#17262c' },
    transparency: { sec: 'transparency', secs: ['transparency'], col: '#2f7b80' },
    'get-involved': { sec: 'support', body: () => invBody(), col: '#8b2c10' },
    blog: { sec: 'blog', editorial: true, col: '#1d5669' },
    publications: { sec: 'publications', editorial: true, col: '#4a6b8a' },
    support: { sec: 'donate', body: () => supBody(), col: '#b08a45' }
  };
  const ORDER = ['about', 'events', 'community', 'transparency', 'get-involved', 'blog', 'publications', 'support'];
  const SEC_PAGE = { purpose: 'about', focus: 'about', initiatives: 'directions', events: 'events', people: 'community', transparency: 'transparency', support: 'get-involved', donate: 'support' };
  const OFF = ['purpose', 'focus', 'people', 'transparency', 'donate'];
  const isOff = id => MENU_ON && OFF.includes(id);
  const isSecE = e => e && e.kind === 'sec';
  const isEditorial = e => isSecE(e) && PAGES[e.sid]?.editorial;
  let stopEditorial;
  const SX = id => sections.find(x => x.id === id) || {};
  const kidOf = (sid, k) => (SX(sid).children || []).some(x => x.id === k);
  /* internal path ⇄ the address people see: a page is "@slug" inside, "#slug" outside */
  ST.pageHash = path => {
    if (!MENU_ON) return path.join('/');
    if (path[0] && path[0][0] === '@') return path.join('/').slice(1);
    if (path.length === 1 && MAIN.includes(path[0])) return '';   // a main-page section has no address of its own
    const slug = SEC_PAGE[path[0]]; if (!slug) return path.join('/');
    return [slug, ...(path[0] === 'focus' ? ['symbol'] : []), ...path.slice(1)].join('/');
  };
  ST.pageAlias = p => {
    if (p[1] === 'governance' && ['people', 'community', 'purpose'].includes(p[0])) {
      return [MENU_ON ? '@about' : 'purpose', ...p.slice(1)];
    }
    if (!MENU_ON || !p.length || !PAGES[p[0]]) return p;
    if (p[0] === 'support' && p[1] && !kidOf('donate', p[1]) && kidOf('support', p[1])) return ['@get-involved', ...p.slice(1)];   // an old #support/partner
    return ['@' + p[0], ...p.slice(1)];
  };
  let holder = null;
  function menuSplit() {
    if (!MENU_ON) return;
    if (!holder) { holder = document.createElement('div'); holder.id = 'read-pages'; holder.className = 'read-pages'; holder.hidden = true; $('.read').append(holder); }
    holder.innerHTML = '';
    OFF.forEach(id => { const el = main.querySelector(`#${id}`); if (el) holder.append(el); });
  }
  function revealPageRows(root) {
    root.querySelectorAll('.rv, .xs-rv, .pr-row').forEach(row => {
      if (row.matches('.cm-net, .evx-looks') && rowIO && !ST.state.reduced) {
        const graphic = row.querySelector('.ev2-ring') || row;
        row.classList.remove('is-in');
        rowIO.unobserve(graphic);
        rowIO.observe(graphic);
      } else {
        row.classList.add('is-in');
      }
    });
  }
  /* a section shown in a page goes back to its place when the page changes or closes */
  function secDetach() { if (!holder || !sub.el) return; sub.el.querySelectorAll('.secpage > .sec').forEach(el => holder.append(el)); }
  function secAttach() {
    const host = sub.el && sub.el.querySelector('.secpage[data-host]'); if (!host) return;
    host.dataset.host.split(' ').forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      host.append(el);
      el.classList.add('is-active'); el.style.setProperty('--exit', 0); el.style.setProperty('--enter', 1);
      revealPageRows(el);
      if (id === 'focus') { symbolInit(); setTimeout(symbolFrame, 60); }
    });
  }

  /* what is in each page: the menu's panel, the footer */
  const MENU = () => {
    const P = ST.pick, T = ST.text;
    const kids = id => (SX(id).children || []).map((k, i) => ({ k, i })).filter(({ k }) => k.id !== 'join').map(({ k, i }) => ({ col: (SUB_COL[id] || [])[i], label: P(k.title), line: P(k.intro), go: id === 'donate' && k.id === 'financial' ? 'give:' : `path:${id}/${k.id}`, href: ST.pageHash([id, k.id]) }));
    const parts = {
      about: [...kids('purpose'),
        { col: PAGES.directions.col, label: P(SX('initiatives').label), line: P(SX('initiatives').intro), go: 'page:directions', href: 'directions' },
        { col: '#b08a45', label: T('aboutStory'), line: P(SX('focus').title), go: 'part:about/symbol', href: 'about/symbol' }],
      events: [['upcoming', 'evUpTitle', 'evUpLead'], ['past', 'evPastTitle', 'evPastLead'], ['series', 'evSeriesTitle', 'evSeriesLead'], ['propose', 'evProposeT', 'evPropRow']].map(([v, l, d], i) => ({ col: ['#2f7b80', '#4a6b8a', '#397b80', '#b08a45'][i], label: T(l), line: T(d), go: `ev:${v}`, href: `events/${v}` }))
    };
    return ORDER.map(slug => {
      const pg = PAGES[slug], s = SX(pg.sec);
      if (pg.editorial) {
        const label = P(ST.editorialLabel(slug));
        const kids = slug === 'blog' ? ST.editorialCategories.map(id => ({
          label: P(ST.editorialLabel(id)), go: `part:blog/${id}`, href: `blog/${id}`
        })) : [];
        return { slug, pg, label, title: slug === 'blog' ? T('edBlogMenu') : label, go: `page:${slug}`, href: slug, kids };
      }
      const ks = parts[slug] || kids(pg.sec);
      if (slug === 'get-involved') ks.push({ label: P(((s.children || []).find(k => k.id === 'join') || {}).title || ['Join', 'Միանալ']), line: '', go: 'join:', href: 'join' });
      return { slug, pg, label: P(s.label), title: P(s.title), go: `page:${slug}`, href: slug, kids: ks };
    });
  };
  const A = (go, href, cls, inner, extra) => `<a href="#${ST.esc(href)}" data-mgo="${ST.esc(go)}"${cls ? ` class="${cls}"` : ''}${extra || ''}>${inner}</a>`;

  /* the footer: every page, from every page */
  function footHTML() {
    const E = ST.esc, P = ST.pick, B = SITE_CONTENT.brand;
    return `<footer class="ft"><div class="ft-w"><div class="ft-b">${A('home:', 'overview', 'ft-logo', `<span class="ft-mark"><img src="assets/logo.png" width="40" height="40" alt=""></span><span class="ft-nm"><b>${E(P(B.name ? [B.name, B.name] : ['SemiTec', 'SemiTec']))}</b><small>${E(P(B.subtitle || ['FOUNDATION', 'ՀԻՄՆԱԴՐԱՄ']))}</small></span>`)}<p>${E(P(B.legalName))}</p></div>
      ${MENU().map(m => `<div class="ft-c">${A(m.go, m.href, 'ft-h', E(m.label))}${m.kids.filter(k => k.go !== m.go).map(k => A(k.go, k.href, '', E(k.label))).join('')}</div>`).join('')}</div></footer>`;
  }

  /* ---- the pages drawn for themselves ---- */
  const DCOL = ['#2f7b80', '#4a6b8a', '#8b2c10', '#b08a45', '#5f6e6b'];
  const lnk = (l, i) => {   // a content link: inside the site (#…) or outside
    const E = ST.esc, P = ST.pick, href = l.href || '';
    return href[0] === '#' ? `<a class="pd-cta" href="${E(href)}">${E(P(l.label))} →</a>` : `<a class="pd-cta" href="${E(href)}" target="_blank" rel="noopener">${E(P(l.label))} ↗</a>`;
  };
  function dirBody() {
    const E = ST.esc, P = ST.pick, T = ST.text, s = SX('initiatives');
    const rows = (s.children || []).map((k, i) => {
      const it = (k.items || []).map(P), st = it[0] || '', rest = it.slice(1);
      return `<article class="pd-row" style="--c:${(SUB_COL.initiatives || DCOL)[i] || DCOL[i % DCOL.length]}"><i class="pd-bar" aria-hidden="true"></i>
        <div class="pd-h"><h3>${E(P(k.title))}</h3>${st ? `<span class="pd-st">${E(st)}</span>` : ''}</div>
        <div class="pd-b"><p>${E(P((k.text || [])[0] || k.intro))}</p>${rest.length ? `<div class="pd-it">${rest.map(x => `<span>${E(x)}</span>`).join('')}</div>` : ''}</div>
        <div class="pd-a">${A(`path:initiatives/${k.id}`, ST.pageHash(['initiatives', k.id]), 'hm-btn', `${E(T('openPage'))} →`)}${(k.links || []).slice(0, 1).map(lnk).join('')}</div></article>`;
    }).join('');
    return `<section class="pg-sec"><div class="pp-w"><p class="pg-k">${E(T('pdFive'))}</p>${rows}</div></section>
      <section class="pg-sec"><div class="pp-w"><div class="pg-band">${A('page:events', 'events', '', `<span><small>${E(T('pdFrom'))}</small><b>${E(T('pdEvents'))}</b></span><em class="hm-btn is-g">${E(P(SX('events').label))} →</em>`)}</div></div></section>`;
  }
  function seriesBanner(series, sessions) {
    if (!series.length) return '';
    const E = ST.esc, P = ST.pick, T = ST.text;
    return `<section class="pg-sec" data-chip="events/series"><div class="pp-w">
      <div class="pe-series-banner">
        <header class="pe-series-header"><div><p class="pg-k">${E(T('evSeriesTitle'))}</p><h2>${E(T('evSeriesDoorT'))}</h2></div>
          ${A('ev:series', 'events/series', 'pe-series-all', E(T('evAllSeries')))}
        </header>
        <div class="pe-series-rail" aria-label="${E(T('evSeriesTitle'))}">
          ${series.map((s, i) => {
            const next = sessions.find(event => event.series?.slug === s.slug);
            const intro = P(s.text || s.intro);
            return `<a class="pe-series-card" href="#events/series/${E(s.slug)}" style="--series-tone:${DCOL[i % DCOL.length]}">
              ${s.photo ? evPh(s.photo, 'card', 'meeting') : `<div class="pe-series-art">${icon('mic')}</div>`}
              <div class="pe-series-copy">${s.howOften ? `<p class="pe-series-frequency">${E(P(s.howOften))}</p>` : ''}
                <h3>${E(P(s.title))}</h3>
                ${intro ? `<p>${E(intro.length > 140 ? intro.slice(0, 140).trimEnd() + '…' : intro)}</p>` : ''}
                <p class="pe-series-next">${next ? `${E(evDay(next))} · ${E(P(next.title))}` : E(T('evNoSessions'))}</p>
              </div>
            </a>`;
          }).join('')}
        </div>
        <div class="pe-series-controls" hidden>
          <button type="button" data-series-slide="-1" aria-label="${E(T('evSeriesPrev'))}">‹</button>
          <button type="button" data-series-slide="1" aria-label="${E(T('evSeriesNext'))}">›</button>
        </div>
      </div></div></section>`;
  }
  function syncSeriesRail(rail) {
    if (!rail) return;
    const nav = rail.nextElementSibling, overflow = rail.scrollWidth - rail.clientWidth;
    nav.hidden = overflow < 3;
    nav.querySelector('[data-series-slide="-1"]').disabled = rail.scrollLeft < 3;
    nav.querySelector('[data-series-slide="1"]').disabled = rail.scrollLeft >= overflow - 3;
  }
  function evBody() {
    const E = ST.esc, P = ST.pick, T = ST.text, { upcoming, past, planned } = ST.events(), series = SITE_CONTENT.series || [];
    const first = upcoming[0], then = upcoming.slice(1, 4);
    const top = first ? `<div class="pe-top">${evNextCard(first)}<div class="pe-then" role="group" aria-label="${E(T('evThen'))}">${then.map(e => evRow(e)).join('') || `<p class="pe-none">${E(T('evNoneUpMore'))}</p>`}
        ${A('ev:upcoming', 'events/upcoming', 'hm-more', `${E(T('evAllUpcoming'))} →`)}</div></div>`
      : planned.length ? '' : `<p class="pe-none">${E(T('evNoneUp'))} ${E(T('evNoneUpMore'))}</p>`;
    const ser = seriesBanner(series, [...upcoming, ...planned]);
    const pst = past.length ? `<section class="pg-sec" data-chip="events/past"><div class="pp-w"><div class="pg-head"><div><p class="pg-k">${E(T('evPastTab'))}</p><h2>${E(T('evPastTitle'))}</h2></div>${A('ev:past', 'events/past', 'hm-more', `${E(T('evAllPast'))} →`)}</div>
        <div class="pe-past">${past.slice(0, 3).map(e => evAlbumTile(e)).join('')}</div></div></section>` : '';
    return `<section class="pg-sec pe-upcoming" data-chip="events/upcoming"><div class="pp-w">
      <div class="pg-head"><h2>${E(T('evUpTitle'))}</h2></div>${top}${evPlannedList(planned)}</div></section>
      <section class="pg-sec pe-looks read-grid"><div class="pp-w">${evLooksHTML()}</div></section>${ser}${pst}
      <section class="pg-sec" data-chip="events/propose"><div class="pp-w"><a class="pg-cta is-gold" href="#events/propose"><span><small>${E(T('evProposeT'))}</small><b>${E(T('peTopic'))}</b><span>${E(T('evProposeLead'))}</span></span><em class="hm-btn">${E(T('evProposeT'))} →</em></a></div></section>`;
  }
  function invBody() {
    const E = ST.esc, P = ST.pick, T = ST.text, s = SX('support'), K = id => (s.children || []).find(k => k.id === id) || {};
    const doors = ['students', 'professionals', 'researchers', 'partner'].map((id, i) => { const k = K(id);
      return A(`path:support/${id}`, ST.pageHash(['support', id]), 'pi-door', `<small>${E(T('piFor'))}</small><b>${E(P(k.short || k.title))}</b><strong>${E(P(k.intro).length < 90 ? P(k.intro) : P(k.title))}</strong>${(() => { const t = k.text && k.text.length ? P(k.text[0]) : P(k.intro).length >= 90 ? P(k.intro) : ''; return t ? `<span>${E(t.length > 150 ? t.slice(0, 150).replace(/\s+\S*$/, '') + '…' : t)}</span>` : ''; })()}<em class="hm-btn">${E(T('piMe'))} →</em>`, ` style="--c:${SUB_COL.support[(s.children || []).findIndex(x => x.id === id)] || DCOL[i]}"`); }).join('');
    const idea = K('idea'), contact = K('contact'), join = K('join');
    return `<section class="pg-sec"><div class="pp-w"><p class="pg-k">${E(T('piWho'))}</p><div class="pi-doors">${doors}</div></div></section>
      <section class="pg-sec"><div class="pp-w pi-two">
        ${A('path:support/idea', ST.pageHash(['support', 'idea']), 'pi-act is-dark', `<small>${E(P(idea.title))}</small><b>${E(P(idea.intro))}</b><em class="hm-btn is-g">${E(P(idea.title))} →</em>`)}
        ${A('path:support/contact', ST.pageHash(['support', 'contact']), 'pi-act', `<small>${E(P(contact.title))}</small><b>${E(T('piAsk'))}</b><span>${E(T('piAskLine'))}</span><em class="hm-btn">${E(T('piWrite'))} →</em>`)}</div></section>
      <section class="pg-sec pi-join"><div class="pp-w"><div class="pg-head"><div><p class="pg-k">${E(P(join.title))}</p><h2>${E(T('piOne'))}</h2></div><p class="pi-jl">${E(T('piChoose'))}</p></div>
        <div class="pi-ways">${JOIN.map(k => `<a href="#join/${k}" style="--jc:${JC[k]};--ji:${subInk(JC[k])}"><b>${E(T(JK[k]))}</b><span>${E(T(JL[k]))}</span><em>${E(T('piForm'))} <i aria-hidden="true">→</i></em></a>`).join('')}</div></div></section>`;
  }
  const SP_ICON = {
    expertise: '<circle cx="20" cy="20" r="15"/><path d="M20 11V20L26 24"/>',
    equipment: '<rect x="7" y="11" width="26" height="18"/><path d="M12 29V33M28 29V33M12 7V11M20 7V11M28 7V11M13 17H27M13 23H22"/>',
    sponsorship: '<path d="M8 32V18M16 32V12M24 32V20M32 32V8M5 32H35"/>',
    financial: '<path d="M20 32C9 24 6 18 6 13.5 6 9.5 9 7 12.5 7 16 7 18.5 9.5 20 12 21.5 9.5 24 7 27.5 7 31 7 34 9.5 34 13.5 34 18 31 24 20 32Z"/>'
  };
  function supBody() {
    const E = ST.esc, P = ST.pick, T = ST.text, s = SX('donate');
    const tiles = (s.children || []).map((k, i) => {
      const gold = k.id === 'financial', go = gold ? 'give:' : `path:donate/${k.id}`, href = gold ? 'give' : ST.pageHash(['donate', k.id]);
      return A(go, href, `ps-tile${gold ? ' is-gold' : ''}`, `<i class="ps-edge" style="background:${SUB_COL.donate[i]}" aria-hidden="true"></i><svg width="44" height="44" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${SP_ICON[k.id] || SP_ICON.expertise}</svg>
        <b>${E(P(k.title))}</b><strong>${E(P(k.intro))}</strong><span>${E(T('sp_' + k.id + '_next'))}</span><em class="hm-btn">${E(T('sp_' + k.id + '_go'))} <i aria-hidden="true">→</i></em>`);
    }).join('');
    return `<section class="pg-sec"><div class="pp-w"><p class="pg-k">${E(T('spChoose'))}</p><div class="ps-tiles">${tiles}</div></div></section>
      <section class="pg-sec"><div class="pp-w ps-how">${['spHow1', 'spHow2', 'spHow3'].map((k, i) => `<div style="--c:${DCOL[i]}"><b>${E(T(k + 'T'))}</b><p>${E(T(k))}</p></div>`).join('')}</div></section>`;
  }

  /* a page */
  function pageHTML(entry) {
    if (isEditorial(entry)) return `<div class="editorial-portal" data-editorial="${ST.esc(entry.sid)}"></div>${footHTML()}`;
    const T = ST.text, E = ST.esc, P = ST.pick, pg = PAGES[entry.sid] || PAGES.about;
    const symbol = entry.part === 'symbol', s = SX(symbol ? 'focus' : pg.sec);
    const label = symbol ? T('aboutStory') : P(s.label);
    const host = symbol ? 'focus' : pg.secs && pg.secs.join(' ');
    const aboutLink = symbol || entry.sid === 'directions'
      ? `${A('page:about', 'about', '', E(P(SX('purpose').label)))}<i aria-hidden="true">/</i>` : '';
    return `<header class="pp-hero" data-page="${E(entry.sid)}" style="--sc:${pg.col};--si:${subInk(pg.col)}"><div class="pp-w"><nav class="pp-crumb" aria-label="${E(T('crumbs'))}">${A('home:', 'overview', '', 'SemiTec')}<i aria-hidden="true">/</i>${aboutLink}<span aria-current="page">${E(label)}</span></nav>
        <p class="pp-k">${E(label)}</p><h1 class="pp-t">${title(P(s.title))}</h1>${P(s.intro) ? `<p class="pp-lead">${E(P(s.intro))}</p>` : ''}</div></header>
      ${host ? `<div class="secpage read-grid" data-host="${E(host)}"></div>` : `<div class="pgbody">${pg.body()}</div>`}
      ${footHTML()}`;
  }
  ST.secOpen = (sid, how) => { const slug = SEC_PAGE[sid]; if (!MENU_ON || !slug) { ST.go([sid]); return; } subOpen({ kind: 'sec', sid: slug }, how || 'push'); };

  /* the wide panel under a menu name: the page in its colour with its button, its parts in two columns (each in the
     colour of its own page), and a column of facts where the page has them */
  function tnFacts(slug) {
    const E = ST.esc, P = ST.pick, T = ST.text;
    if (slug === 'events') { const up = ST.events().upcoming.slice(0, 3); return up.length ? { t: T('hmNext'), rows: up.map(e => [evDay(e), P(e.title)]) } : null; }
    if (slug === 'get-involved') return { t: T('piOne'), links: JOIN.map(k => [`#join/${k}`, T(JK[k]), JC[k]]) };
    if (slug === 'transparency') { const d = ((SX('transparency').children || []).find(k => k.id === 'reports') || {}).items || []; return d.length ? { t: T('tnDocs'), rows: d.slice(0, 6).map(x => ['', P(x)]) } : null; }
    return null;
  }
  function tnPanel(it) {
    const E = ST.esc, T = ST.text, col = it.pg.col || '#17262c', f = tnFacts(it.slug), kids = it.kids.filter(k => k.go !== it.go);
    const facts = f ? `<div class="tn-f"><p>${E(f.t)}</p>${f.rows ? f.rows.map(([a, b]) => `<div class="tn-fr">${a ? `<span>${E(a)}</span>` : ''}<b>${E(b)}</b></div>`).join('') : ''}${f.links ? f.links.map(([h, l, c]) => `<a class="tn-fl" href="${h}" style="--c:${c}">${E(l)} →</a>`).join('') : ''}</div>` : '';
    return `<div class="tn-panel" id="tn-panel-${it.slug}"><div class="tn-in${f ? ' has-f' : ''}" style="--pc:${col};--pi:${subInk(col)}">
      ${A(it.go, it.href, 'tn-h', `<small>${E(it.label)}</small><b>${E(it.title)}</b><em>${E(T('openPage'))} →</em>`)}
      <div class="tn-ks">${kids.map(k => A(k.go, k.href, 'tn-k', `<i style="background:${k.col || col}"></i><span><b>${E(k.label)}</b>${k.line ? `<span>${E(k.line)}</span>` : ''}</span><em aria-hidden="true">→</em>`)).join('')}</div>${facts}</div></div>`;
  }
  // One disclosure spans the whole header and its fixed panel. Blank space
  // between a trigger and its links belongs to the same pointer region.
  function bindDesktopMenu(header, nav) {
    let active = null;
    function show(item) {
      if (!item?.querySelector('.tn-panel')) item = null;
      if (active === item) return;
      if (active) {
        active.classList.remove('is-open');
        active.querySelector('.tn-top').setAttribute('aria-expanded', 'false');
      }
      active = item;
      if (active) {
        active.classList.add('is-open');
        active.querySelector('.tn-top').setAttribute('aria-expanded', 'true');
      }
    }
    const close = () => show(null);
    header.addEventListener('pointerover', e => {
      if (e.pointerType === 'touch') return;
      const link = e.target.closest('.tn-top,.tn-give');
      if (link) show(link.closest('.tn-item'));
    });
    header.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'touch' && !active?.querySelector(':focus-visible')) close();
    });
    nav.addEventListener('focusin', e => show(e.target.closest('.tn-item')));
    nav.addEventListener('focusout', e => {
      // WebKit can blur the top link on mousedown without focusing the
      // clicked link. Keep that target mounted until the click is delivered.
      if (e.relatedTarget ? !nav.contains(e.relatedTarget) : !header.matches(':hover')) close();
    });
    header.addEventListener('click', close, true);
    document.addEventListener('pointerdown', e => { if (!header.contains(e.target)) close(); });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !active) return;
      if (active.contains(document.activeElement)) active.querySelector('.tn-top').focus({ preventScroll: true });
      close();
    });
    window.addEventListener('blur', close);
    nav.closePanels = close;
  }
  function menuBuild() {
    if (!MENU_ON) return;
    const E = ST.esc, T = ST.text, header = $('.header'); if (!header) return;
    let nav = header.querySelector('.topnav');
    if (!nav) {
      nav = document.createElement('nav'); nav.className = 'topnav';
      header.insertBefore(nav, header.querySelector('.header-tools'));
      bindDesktopMenu(header, nav);
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'menu-btn'; btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = '<span aria-hidden="true"><i></i><i></i><i></i></span>';
      header.querySelector('.header-tools').append(btn);
      btn.addEventListener('click', () => menuSheet(btn.getAttribute('aria-expanded') !== 'true'));
      const brand = header.querySelector('.brand'); if (brand) brand.setAttribute('data-mgo', 'home:');
    }
    nav.closePanels();
    nav.setAttribute('aria-label', T('menuLabel'));
    const M = MENU(), items = M.filter(item => item.slug !== 'support'), give = M.find(item => item.slug === 'support');
    nav.innerHTML = `<ul>${items.map(it => `<li class="tn-item" data-pg="${it.slug}">${A(it.go, it.href, 'tn-top', E(it.label), it.kids.length ? ` aria-controls="tn-panel-${it.slug}" aria-expanded="false"` : '')}
      ${it.kids.length ? tnPanel(it) : ''}</li>`).join('')}</ul>
      ${A(give.go, give.href, 'tn-give', E(give.label))}`;
    const mb = header.querySelector('.menu-btn'); mb.setAttribute('aria-label', T('menuLabel'));
    header.querySelector(".vp-mobile-support")?.remove();
    mb.insertAdjacentHTML("beforebegin", A(give.go, give.href, "vp-mobile-support vp-gold", E(give.label)));
    mb.setAttribute('aria-controls', 'menu-sheet');
    let sheet = document.getElementById('menu-sheet');
    if (!sheet) { sheet = document.createElement('div'); sheet.id = 'menu-sheet'; sheet.className = 'menu-sheet'; sheet.hidden = true; document.body.append(sheet); }
    const expanded = new Set([...sheet.querySelectorAll('details[open]')].map(group => group.dataset.pg));
    sheet.innerHTML = `<nav class="ms-w" aria-label="${E(T('menuLabel'))}">${M.map(it => {
      const kids = it.kids.filter(k => k.go !== it.go);
      if (!kids.length) return `<section>${A(it.go, it.href, 'ms-top', `${E(it.label)} <span aria-hidden="true">→</span>`)}</section>`;
      return `<details class="ms-group" data-pg="${E(it.slug)}"${expanded.has(it.slug) ? ' open' : ''}>
        <summary class="ms-top">${E(it.label)}<span class="ms-chevron" aria-hidden="true"></span></summary>
        <ul class="ms-kids"><li>${A(it.go, it.href, 'ms-parent', `${E(T('menuOverview').replace('{page}', it.label))}<span aria-hidden="true">→</span>`)}</li>
        ${kids.map(k => `<li>${A(k.go, k.href, '', E(k.label))}</li>`).join('')}</ul></details>`;
    }).join('')}</nav>`;
    menuMark();
  }
  /* the menu item of the page you are on */
  function menuMark() {
    const open = subIsOpen() || document.documentElement.classList.contains('sub-open');
    const top = open ? sub.stack.at(-1) : null;
    const slug = top ? (isSecE(top) ? top.sid : SEC_PAGE[subSecOf(top)]) : null;
    const activeSlug = slug === 'directions' ? 'about' : slug;
    function mark(item, control, active) {
      item.classList.toggle('is-here', active);
      if (active) control.setAttribute('aria-current', isSecE(top) && activeSlug === slug ? 'page' : 'location');
      else control.removeAttribute('aria-current');
    }
    $$('.topnav .tn-item').forEach(item => mark(item, item.querySelector('.tn-top'), item.dataset.pg === activeSlug));
    $$('#menu-sheet .ms-group').forEach(item => mark(item, item.querySelector('summary'), item.dataset.pg === activeSlug));
    const give = $('.topnav .tn-give'); if (give) mark(give, give, slug === 'support');
  }
  function menuSheet(open) {
    const sheet = document.getElementById('menu-sheet'), btn = $('.header .menu-btn'); if (!sheet || !btn) return;
    sheet.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('menu-open', open);
    if (open) sheet.querySelector('summary, a')?.focus();
    else if (sheet.contains(document.activeElement)) btn.focus();
  }
  /* open a page, always at its start: the menu works the same from wherever you are */
  function openPage(slug, part) {
    const was = subIsOpen();
    if (PAGES[slug]?.editorial) { openEditorial([slug, part].filter(Boolean)); return; }
    if (slug === 'about' && part === 'symbol') {
      const current = sub.stack.at(-1);
      if (isSecE(current) && current.sid === 'about' && current.part === 'symbol') return;
      if (!isSecE(current) || current.sid !== 'about') subOpen({ kind: 'sec', sid: 'about' }, was ? 'replace' : 'push');
      subOpen({ kind: 'sec', sid: 'about', part: 'symbol' }, 'push');
      return;
    }
    subOpen({ kind: 'sec', sid: slug }, was ? 'replace' : 'push');
    if (!part) return;
    const to = () => {
      const el = document.getElementById(`show-purpose-${part}`);
      if (!el || !sub.el) return;
      sub.el.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + sub.el.scrollTop - innerHeight * .3), behavior: 'instant' });
      el.classList.remove('is-pulse'); void el.offsetWidth; el.classList.add('is-pulse');
    };
    requestAnimationFrame(to); setTimeout(to, 120);
  }
  /* a sub-page opens over its page (so the browser's Back leads there) */
  function openUnder(sid, entry) {
    const slug = SEC_PAGE[sid];
    if (slug) subOpen({ kind: 'sec', sid: slug }, subIsOpen() ? 'replace' : 'push');
    subOpen(entry, 'push');
  }
  function goHome(sid) {
    opCancelArrival();
    if (subIsOpen()) subClose(true);
    history.pushState(null, '', location.pathname + location.search);
    if (sid) scrollToPath([sid]); else scrollTo({ top: 0, behavior: 'instant' });
    menuMark();
  }
  function menuGo(v) {
    const i = v.indexOf(':'), kind = v.slice(0, i), arg = v.slice(i + 1);
    menuSheet(false);
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    if (kind === 'home') { goHome(); return; }
    if (kind === 'main') { goHome(arg); return; }
    if (kind === 'page') { openPage(arg); return; }
    if (kind === 'part') { const [slug, part] = arg.split('/'); openPage(slug, part); return; }
    if (kind === 'ev') { openUnder('events', evOf(`#events/${arg}`)); return; }
    if (kind === 'join') { openUnder('support', { kind: 'path', path: ['support', 'join'], as: 'question' }); return; }
    if (kind === 'give') { openUnder('donate', { kind: 'path', path: ['donate', 'financial'], freq: 'once', mode: 'amount' }); return; }
    if (kind === 'path') {
      const path = arg.split('/'), entry = { kind: 'path', path };
      if (path[2] === 'volunteer-events') subOpen(entry, 'push');
      else openUnder(path[0], entry);
    }
  }
  function openEditorial([sid, first, second, third], how = 'push') {
    const part = sid === 'blog' && ST.editorialCategories.includes(first) ? first : '';
    const submitReport = part === 'reports' && second === 'submit';
    const candidate = part ? (second === 'item' && third) : (first === 'item' && second);
    const itemId = typeof candidate === 'string' && /^[a-z0-9_-]{1,120}$/i.test(candidate) ? candidate : '';
    const current = sub.stack.at(-1);
    if (isEditorial(current) && current.sid === sid && current.part === part && current.itemId === itemId && current.submitReport === submitReport) return;
    subOpen({ kind: 'sec', sid, part, itemId, submitReport }, how);
  }
  /* an address in the menu layout: a page (@slug), a page's part or sub-page, or a section of the main page */
  function openPagePath(p) {
    const slug = p[0].slice(1), pg = PAGES[slug]; if (!pg) return;
    if (pg.editorial) { openEditorial([slug, ...p.slice(1)], 'load'); return; }
    if (!p[1]) { openPage(slug); return; }
    if (slug === 'events') {
      const event = evOf('#' + p.join('/').slice(1));
      if (event) {
        subOpen({ kind: 'sec', sid: 'events' }, 'load');
        subOpen(event, 'push');
        return;
      }
    }
    if (slug === 'about') {
      const role = govOf('#' + p.join('/').slice(1));
      if (role) { ST.govOpen(role); return; }
      if (p[1] === 'symbol' || p[1] === 'mission' || p[1] === 'vision') { openPage(slug, p[1]); return; }
    }
    const sid = pg.sec;
    if (kidOf(sid, p[1])) {
      const parent = { kind: 'path', path: [sid, p[1]] };
      const encodedGroup = location.hash.split('/')[2];
      subOpen({ kind: 'sec', sid: slug }, 'load');
      if (isGroupsPage(parent) && p[2]) {
        let groupId = p.slice(2).join('/');
        try { if (encodedGroup) groupId = decodeURIComponent(encodedGroup); } catch { /* use the parsed path */ }
        subOpen(parent, 'push');
        subOpen({ ...parent, groupId }, 'push');
      } else {
        if (sid === 'donate' && p[1] === 'expertise' && p[2] === 'volunteer-events') parent.path.push(p[2]);
        subOpen(parent, 'push');
      }
      return;
    }
    openPage(slug);
  }
  /* ---- the chip map with pages: one module for the main page and one for each page of the menu ---- */
  const CHIX = id => (ST.chipModules || []).findIndex(m => m.id === id);
  const CELL_OF = { purpose: 'about', initiatives: 'directions', people: 'community', transparency: 'transparency', support: 'get-involved', donate: 'support' };
  function chipP() {   /* the camera: the whole chip in the opening, the main page's module after it, a page's module in front */
    if (!MENU_ON) return mapP();
    const top = subIsOpen() && sub.stack[0];
    if (top) { const slug = isSecE(top) ? top.sid : SEC_PAGE[subSecOf(top)]; const k = CHIX(slug); if (k > 0) return k; }
    return ST.clamp(mapP(), 0, 1) * CHIX('main');
  }
  function chipMain() {   /* reading the main page: its module, the section being read as its cell */
    if (!map) return;
    if (subIsOpen()) return;   /* a page is open: its module is in front */
    map.setPage(null); map.setSeen([]); map.setActive(CHIX('main'));
    const id = sections[index] && sections[index].id;
    map.setCell(index > 0 && MAIN.includes(id) ? `main/${id}` : null);
  }
  function chipPage(top) {   /* a page or a sub-page: its module in the corner, its part lit */
    const slug = isSecE(top) ? top.sid : SEC_PAGE[subSecOf(top)] || 'events', k = CHIX(slug);
    if (k < 0) return;
    if (!map.expanded && !map.following) map.follow();   /* a new page: the card comes back to its module */
    map.setPage(k); map.setActive(k); map.setScroll(k);
    let cell = null;
    if (isEditorial(top) && top.part) cell = `${slug}/${top.part}`;
    else if (isSecE(top) && top.part === 'symbol') cell = 'about/symbol';
    else if (isGive(top)) cell = `support/financial/${top.freq === 'monthly' ? 'monthly' : 'once'}`;
    else if (top.kind === 'path') cell = top.path[1] === 'financial' ? 'support/financial' : `${CELL_OF[top.path[0]] || slug}/${top.path[1]}`;
    else if (isEvE(top)) {   /* an event: its square under Upcoming or Past; a series: its part inside Series */
      if (top.view === 'event') { const up = ST.events().upcoming.some(e => e.slug === top.slug); cell = `events/${up ? 'upcoming' : 'past'}/${top.slug}`; }
      else if (top.view === 'serie') cell = `events/series/${top.slug}`;
      else cell = `events/${top.view === 'one' ? 'one-time' : top.view}`;
    }
    else if (isGovE(top)) cell = `about/governance/${top.view}`;
    chipHere = cell; chipHover = null; map.setSeen([]);
    map.setCell(cell || slug + '/');
    if (isSecE(top)) {   /* mark each part of the page with its cell, from where its links lead */
      const pg = sub.el.querySelector('.sub-page');
      pg.querySelectorAll('[data-open-path]').forEach(el => { const [a, b] = el.dataset.openPath.split('/'); if (CELL_OF[a]) el.dataset.chip = `${CELL_OF[a]}/${b}`; });
      pg.querySelectorAll('[data-mgo^="path:"]').forEach(el => { const [a, b] = el.dataset.mgo.slice(5).split('/'); if (CELL_OF[a] && b) el.dataset.chip = `${CELL_OF[a]}/${b}`; });
      pg.querySelectorAll('[data-mgo="give:"]').forEach(el => { el.dataset.chip = 'support/financial'; });
      pg.querySelectorAll('[data-mgo^="ev:"]').forEach(el => { const v = el.dataset.mgo.slice(3); el.dataset.chip = `events/${v === 'one-time' ? 'one-time' : v}`; });
      [['#purpose', 'about/who'], ['#show-purpose-mission', 'about/mission'], ['#show-purpose-vision', 'about/vision'], ['#focus', 'about/symbol']].forEach(([q, k]) => { const el = pg.querySelector(q); if (el) el.dataset.chip = k; });
      requestAnimationFrame(chipSpy);
    }
  }
  /* scrolling a page lights the part being read: [data-chip] marks each part in the page */
  /* every part whose block is on the screen is lit; the part under the pointer is gold, as is the sub-page you are on */
  let chipHere = null, chipHover = null;
  /* the small card has no "Follow page": moved around by hand, it comes back to where you are as soon as the page scrolls */
  function chipRefollow() { if (MENU_ON && map && map.mini && !map.expanded && !map.following && !map.frame.querySelector('.cm-viewport.is-dragging')) map.follow(); }
  function chipSpy() {
    chipRefollow();
    if (!MENU_ON || !subIsOpen() || !sub.el) return;
    const top = sub.stack[sub.stack.length - 1]; if (!isSecE(top)) return;
    const seen = [], head = (document.querySelector('.header') || {}).offsetHeight || 0;
    sub.el.querySelectorAll('[data-chip]').forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom > head + 20 && r.top < innerHeight - 20 && r.height) seen.push(el.dataset.chip); });
    map.setSeen([...new Set(seen)]);
    map.setCell(chipHover || chipHere || top.sid + '/');
  }
  function chipPoint(e) {
    if (!MENU_ON) return;
    const t = e.type === 'mouseover' && e.target.closest && e.target.closest('[data-chip]'), k = t ? t.dataset.chip : null;
    if (k === chipHover) return; chipHover = k;
    const top = subIsOpen() && sub.stack[sub.stack.length - 1];
    if (top && isSecE(top)) chipSpy(); else if (top) map.setCell(k || chipHere);
  }
  /* the chip's blocks and cells (onSelect): a module opens its page (the main page's module: the main page), a cell its part */
  function chipGo(path) {
    const [m, c, d] = path;
    if (d) {   /* the third level */
      if (m === 'about' && c === 'governance' && GOV[d]) { ST.govOpen({ kind: 'gov', view: d }); return; }
      if (m === 'events' && c === 'series') { menuGo(`ev:series/${d}`); return; }
      if (m === 'events') { menuGo(`ev:e/${d}`); return; }
      if (m === 'support') { openUnder('donate', { kind: 'path', path: ['donate', 'financial'], freq: d === 'monthly' ? 'monthly' : 'once', mode: 'amount' }); return; }
    }
    if (m === 'main' || m === 'chip') { if (c) goHome(c); else goHome(); return; }
    if (!PAGES[m]) { R.go(path); return; }
    if (!c) { openPage(m); return; }
    if (m === 'blog') { openEditorial(path); return; }
    if (m === 'about' && c !== 'governance') { openPage('about', c === 'who' ? null : c); return; }
    if (m === 'events') { menuGo(`ev:${c}`); return; }
    if (m === 'support' && c === 'financial') { menuGo('give:'); return; }
    menuGo(`path:${PAGES[m].sec}/${c}`);
  }
  /* a sub-page's path: SemiTec / its page / the sub-page, in place of Back */
  function subCrumb(page, top) {
    const cr = page.querySelector('.sub-crumb'), first = cr && cr.querySelector('[data-sub-back]'); if (!first) return;
    const sid = subSecOf(top), slug = SEC_PAGE[sid], E = ST.esc, P = ST.pick;
    first.outerHTML = `${A('home:', 'overview', '', 'SemiTec')}<i aria-hidden="true">/</i>${slug ? A(`page:${slug}`, slug, '', E(P(SX(PAGES[slug].sec).label))) : A(`main:${sid}`, 'overview', '', E(P(SX(sid).label)))}`;
    if (slug === 'directions') {
      cr.querySelector('[data-mgo="page:directions"]')?.insertAdjacentHTML('beforebegin',
        `${A('page:about', 'about', '', E(P(SX('purpose').label)))}<i aria-hidden="true">/</i>`);
    }
    if (isGroupsPage(top) && top.groupId) {
      const parent = { kind: 'path', path: top.path };
      cr.querySelector('[aria-current="page"]')?.insertAdjacentHTML('beforebegin',
        `${A(`path:${top.path.join('/')}`, ST.pageHash(top.path), '', E(subTitleOf(parent)))}<i aria-hidden="true">/</i>`);
    }
  }
  /* a link to a place inside the page in front (an event's registration): scroll there, the page stays */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || !sub.el || !subIsOpen()) return;
    const id = a.getAttribute('href').slice(1), t = id && !id.includes('/') && sub.el.querySelector(`[id="${CSS.escape(id)}"]`);
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    sub.el.scrollTo({ top: Math.max(0, t.getBoundingClientRect().top + sub.el.scrollTop - 90), behavior: ST.state.reduced ? 'instant' : 'smooth' });
  }, true);
  document.addEventListener('click', e => {
    const w = MENU_ON && e.target.closest && e.target.closest('[data-hx-watch]'); if (!w) return;
    e.preventDefault();
    const story = opAt(); if (story) opArrive(story.y);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mgo]'); if (!b || !on || !MENU_ON) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;   // a new tab gets the address
    e.preventDefault(); e.stopPropagation();
    $('.topnav')?.closePanels();
    const fromMobileMenu = !!b.closest('#menu-sheet');
    menuGo(b.dataset.mgo);
    if (fromMobileMenu && subIsOpen()) sub.el.focus({ preventScroll: true });
  }, true);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !document.documentElement.classList.contains('menu-open')) return;
    e.preventDefault();
    menuSheet(false);
    $('.header .menu-btn')?.focus();
  });
  if (MENU_ON) matchMedia('(max-width:1240px)').addEventListener('change', e => { if (!e.matches) menuSheet(false); });
  function subHTML(entry) {
    if (isSecE(entry)) return pageHTML(entry);
    if (isEvE(entry)) return evPageHTML(entry);
    if (isGovE(entry)) return govPageHTML(entry);
    if (entry.kind === 'path' && entry.path[0] === 'support' && entry.path[1] === 'join') return joinPageHTML(entry);
    if (isGive(entry)) return givePageHTML(entry);
    const T = ST.text, E = ST.esc, P = ST.pick;
    const sid = subSecOf(entry), s = sections.find(x => x.id === sid) || sections[0], label = P(s.label), col = subColor(entry);
    const back = subBackLabel(entry);
    const top = `<div class="sub-top"><button type="button" class="sub-back" data-sub-back><span aria-hidden="true">←</span>${E(T('subBackTo'))} ${E(back)}</button>
      <nav class="sub-crumb"><button type="button" data-sub-back>${E(label)}</button><i aria-hidden="true">/</i><span aria-current="page">__T__</span></nav></div>`;
    const groupsPage = isGroupsPage(entry);
    const hero = (title, lead, side, kicker) => `<header class="sub-hero${groupsPage ? ' og-hero' : ''}" style="--sc:${col};--si:${subInk(col)}"><div class="sub-w">${top.replace('__T__', () => E(title))}
      <div class="sub-hgrid"><div class="sub-hl"><p class="sub-eb">${E(kicker || label)}</p><h1 class="sub-title">${E(title)}</h1>${lead ? `<p class="sub-lead">${E(lead)}</p>` : ''}</div>${side ? `<div class="sub-hs">${side}</div>` : ''}</div></div></header>`;
    let head, body = '', foot = '';
    if (entry.kind === 'path') {
      const kids = s.children || [], i = kids.findIndex(x => x.id === entry.path[1]), c = kids[i];
      const group = groupsPage && entry.groupId ? groupFor(entry) : null;
      const volunteersPage = sid === 'people' && c.id === 'volunteers';
      const side = `${statusBadges(c.items)}${subSoon(c) ? `<span class="xs-badge is-plan">${E(T('soonBadge'))}</span>` : ''}${c.deck ? `<button type="button" class="sub-deck" data-deck="${E(c.deck)}"><span class="sub-play" aria-hidden="true"></span>${E(T('deckWatch'))}</button>` : ''}`;
      const lead = group ? P(group.description) : c.id === 'open-table' ? T('ogLead') : subSoon(c) ? '' : P(c.intro);
      head = hero(group ? P(group.name) : P(c.title), lead, side);
      const facts = c.id === 'reports' && sid === 'transparency' ? '' : subFacts(c.items);
      const text = (c.text || []).map(t => `<p>${E(P(t))}</p>`).join('') || (subSoon(c) ? `<p>${E(P(c.intro))}</p>` : '');
      const links = linksHTML(c.links, 'sub-links');
      body = groupsPage ? (entry.groupId ? groupDetailHTML(entry) : groupsDirectoryHTML(entry))
        : volunteersPage ? volunteerOverview(c) : `${text || links || facts ? `<div class="sub-main${facts ? '' : ' is-one'}"><div class="sub-text">${text}${links}</div>
        ${facts ? `<aside class="sub-facts"><p class="sub-k">${E(T('subGlance'))}</p>${facts}</aside>` : ''}</div>` : ''}
        ${c.id === 'reports' && sid === 'transparency' ? subRegister(c) : ''}
        ${sid === 'impact' && c.id === 'measuring' ? impactResultsHTML() : ''}
        ${ST.pathEventsHTML(c)}
        ${sid === 'purpose' && c.id === 'governance' ? govDoorsHTML() : ''}
        ${sid === 'donate' && c.id === 'expertise' ? expertiseHTML() : ''}
        ${(c.showcase || []).length ? `<div class="dr-list-wrap">${showcaseHTML(c.showcase, entry.path.join('/')).replace('class="pc-show', 'class="pc-show dr-list')}</div>` : ''}`;
      const others = entry.groupId ? [] : kids.map((k, j) => [k, j]).filter(([k]) => k.id !== c.id && k.id !== 'join');
      foot = `${others.length ? `<div class="sub-more"><p class="sub-k">${E(T('subMoreIn'))} ${E(label)}</p><div class="sub-more-g">${others.map(([k, j]) => `<button type="button" class="sub-mc" data-sub-path="${sid}/${k.id}" style="--mc:${(SUB_COL[sid] || [])[j] || '#17262c'}"><b>${E(P(k.title))}</b><span>${E(subSoon(k) ? T('soonBadge') : P(k.intro))}</span><em>${E(T('subOpen'))} →</em></button>`).join('')}</div></div>` : ''}`;
    } else {
      const list = cardList(entry), item = list[entry.idx];
      if (!item) return '';
      const mv = (item.id === 'mission' || item.id === 'vision') && (s.showcase || []).includes(item);
      head = hero(P(item.title), mv ? '' : P(item.intro), '', item.kicker ? P(item.kicker) : label);
      const pics = (item.gallery || (item.media ? [item.media] : [])).filter((id, k, a) => SITE_CONTENT.media[id] && a.indexOf(id) === k);
      body = mv ? `<div class="about-x dr-mv">${mvHTML(s, item, item.id).replace(/ rv"/g, ' rv is-in"').replace(/ id="show-[^"]*"/, '')}</div>`
        : `<div class="sub-main${(item.items || []).length ? '' : ' is-one'}"><div class="sub-text">${(item.details || []).map(t => `<p>${E(P(t))}</p>`).join('')}${linksHTML(item.links, 'sub-links')}</div>
          ${(item.items || []).length ? `<aside class="sub-facts"><p class="sub-k">${E(T('subGlance'))}</p>${subFacts(item.items)}</aside>` : ''}</div>
          ${pics.length ? `<div class="dr-strip sub-strip">${pics.map(id => { const m = SITE_CONTENT.media[id]; return `<figure><button type="button" data-media="${E(id)}" data-media-title="${E(P(m.title))}" aria-label="${E(T('viewImage'))}"><img src="${E(m.src)}" alt="${E(P(m.alt))}" loading="lazy"><span class="dr-zoom" aria-hidden="true">⤢</span></button><figcaption><strong>${E(P(m.title))}</strong>${m.caption ? `<span>${E(P(m.caption))}</span>` : ''}</figcaption></figure>`; }).join('')}</div>` : ''}`;
      const n = list.length, prev = n > 1 ? list[(entry.idx - 1 + n) % n] : null, next = n > 1 ? list[(entry.idx + 1) % n] : null;
      foot = '';
    }
    return `${head}<div class="sub-body${groupsPage ? ' og-page' : ''}"><div class="sub-w">${body}${foot}</div></div>`;
  }
  function subEnsure() {
    if (sub.el) return sub.el;
    const el = document.createElement('div');
    el.className = 'sub'; el.id = 'read-sub'; el.setAttribute('aria-hidden', 'true'); el.tabIndex = -1;
    el.innerHTML = '<article class="sub-page"></article>';
    $('.read').append(el);
    el.addEventListener('click', e => {
      if (e.target.closest('[data-sub-back]')) { subBack(); return; }
      const seriesSlide = e.target.closest('[data-series-slide]');
      if (seriesSlide) {
        const rail = seriesSlide.closest('.pe-series-banner').querySelector('.pe-series-rail');
        const item = rail.firstElementChild.getBoundingClientRect().width;
        rail.scrollBy({ left: (item + parseFloat(getComputedStyle(rail).columnGap)) * Number(seriesSlide.dataset.seriesSlide), behavior: ST.state.reduced ? 'instant' : 'smooth' });
        return;
      }
      const slide = e.target.closest('[data-events-rail]');
      if (slide) {
        const rail = slide.closest('.exn').querySelector('.exn-g');
        const step = rail.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap);
        rail.scrollBy({ left: step * Number(slide.dataset.eventsRail), behavior: ST.state.reduced ? 'auto' : 'smooth' });
        return;
      }
      const toggle = e.target.closest('[data-event-action]');
      if (toggle) {
        const row = toggle.closest('[data-upcoming-row]'), list = row.closest('.evu-list'), entry = sub.stack.at(-1);
        const expanding = toggle.getAttribute('aria-expanded') === 'false';
        const panel = row.querySelector(`[data-event-panel="${toggle.dataset.eventAction}"]`);
        list.querySelectorAll('[data-event-panel]:not([hidden])').forEach(node => { node.hidden = true; });
        list.querySelectorAll('[data-event-action][aria-expanded="true"]').forEach(button => button.setAttribute('aria-expanded', 'false'));
        if (expanding) {
          toggle.setAttribute('aria-expanded', 'true');
          panel.hidden = false;
          entry.eventPanel = { slug: row.dataset.upcomingRow, action: toggle.dataset.eventAction };
          panel.scrollIntoView({ block: 'nearest', behavior: ST.state.reduced ? 'auto' : 'smooth' });
        } else entry.eventPanel = null;
        return;
      }
      const previewButton = e.target.closest('[data-group-preview]');
      if (previewButton) {
        if (previewButton.getAttribute('aria-expanded') === 'true') return;
        const entry = sub.stack.at(-1);
        if (!isGroupsPage(entry)) return;
        const group = (groupFeed(groupChoice(entry)) || []).find(row => row.id === previewButton.dataset.groupPreview);
        if (!group) return;
        entry.previewGroupId = group.id;
        const layout = previewButton.closest('.og-layout');
        layout.querySelectorAll('[data-group-preview]').forEach(button => button.setAttribute('aria-expanded', String(button === previewButton)));
        placeGroupPreview(layout);
        layout.querySelector('.og-preview').innerHTML = groupPreviewHTML(entry, group);
        if (narrowGroupDirectory.matches) previewButton.scrollIntoView({ block: 'nearest' });
        return;
      }
      const pick = e.target.closest('[data-group-open]');
      if (pick) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
        const entry = sub.stack.at(-1);
        if (!isGroupsPage(entry)) return;
        e.preventDefault();
        subOpen({ ...entry, groupId: pick.dataset.groupOpen }, 'push');
        return;
      }
      const p = e.target.closest('[data-sub-path]'); if (p) { subOpen({ kind: 'path', path: p.dataset.subPath.split('/') }, 'replace'); return; }
      const st = e.target.closest('[data-sub-step]');
      if (st) { const top = sub.stack[sub.stack.length - 1], n = cardList(top).length; subOpen({ ...top, idx: (top.idx + +st.dataset.subStep + n) % n }, 'replace'); return; }
      const sc = e.target.closest('.pc-show-card');
      if (sc && !e.target.closest('.psc-links a')) { subOpen({ kind: 'card', key: sc.closest('.pc-show').dataset.showKey, idx: +sc.dataset.show }, 'push'); return; }
      const m = e.target.closest('[data-media]'); if (m) { ST.openMedia(m.dataset.media, m.dataset.mediaTitle); return; }
      if (gvClick(e)) return;
    });
    el.addEventListener('input', e => {
      if (e.target.matches('[data-upcoming-search]')) {
        const entry = sub.stack.at(-1);
        entry.query = e.target.value;
        filterUpcoming(e.target.closest('.evu'), entry);
        return;
      }
      const i = e.target.closest('.gv-other input'); if (!i) return; const form = i.closest('.gv-box'), v = Math.round(+i.value.replace(/[^\d.]/g, '') || 0);
      if (v) { form.dataset.amount = v; form.querySelectorAll('.gv-amt').forEach(b => b.classList.remove('on')); } gvUpdate(form); });
    el.addEventListener('change', e => {
      if (e.target.matches('[data-upcoming-filter]')) {
        const entry = sub.stack.at(-1);
        entry.volunteersOnly = e.target.checked;
        filterUpcoming(e.target.closest('.evu'), entry);
        return;
      }
      const r = e.target.closest('.jn-as input, .jn input[name="table"], .jn input[name="researchGroup"]'); if (!r) return;
      const form = r.closest('.jn'), hero = el.querySelector('.jn-hero');
      const top = sub.stack.at(-1); if (!isJoin(top)) return;
      if (r.name === 'table' || r.name === 'researchGroup') top.groupId = r.value;
      else {
        top.as = form.dataset.as = r.value;
        top.groupId = form.querySelector(`fieldset[data-for="${r.value}"] input:checked`)?.value;
        if (hero) { hero.dataset.as = r.value; hero.style.setProperty('--sc', JC[r.value]); }
        const available = canSendJoin(r.value);
        form.querySelector('.jn-send').disabled = !available;
        form.querySelector('.jn-unavailable').hidden = available;
      }
      history.replaceState({ stSub: sub.stack.map(x => ({ ...x })) }, '', joinEntryHash(top));
    });
    el.addEventListener('submit', e => { const form = e.target.closest('.jn'); if (form) { e.preventDefault(); joinSend(form); return; } const g = e.target.closest('.gv-box'); if (g) { e.preventDefault(); gvSend(g); } });
    el.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); subBack(); } });
    el.addEventListener('scroll', () => { if (MENU_ON) chipSpy(); }, { passive: true });
    el.addEventListener('scroll', e => { if (e.target.matches('.exn-g')) syncVolunteerRail(e.target); else if (e.target.matches('.pe-series-rail')) syncSeriesRail(e.target); }, { capture: true, passive: true });
    el.addEventListener('mouseover', e => chipPoint(e)); el.addEventListener('mouseleave', e => chipPoint(e));
    sub.el = el; return el;
  }
  function subRender(scrollToSection = true) {
    const el = subEnsure(), top = sub.stack[sub.stack.length - 1]; if (!top) return;
    const page = el.querySelector('.sub-page');
    secDetach();
    stopEditorial?.();
    stopEditorial = null;
    page.innerHTML = subHTML(top) + (MENU_ON && !isSecE(top) ? footHTML() : '');   // every page but the main page ends with the footer
    if (isEditorial(top)) stopEditorial = ST.mountEditorial(page.querySelector('.editorial-portal'), top, hash => {
      if (hash === '#overview') { goHome(); return; }
      openEditorial(hash.slice(1).split('/').map(decodeURIComponent));
    });
    placeGroupPreview(page.querySelector('.og-layout'));
    filterUpcoming(page.querySelector('.evu'), top);
    requestAnimationFrame(() => {
      syncVolunteerRail(page.querySelector('.exn-g'));
      syncSeriesRail(page.querySelector('.pe-series-rail'));
    });
    secAttach();
    const gb = page.querySelector('.gv-box'); if (gb) gvUpdate(gb);
    if (MENU_ON) {
      subCrumb(page, top); menuMark(); requestAnimationFrame(menuMark);
      const body = page.querySelector('.pgbody');
      if (body) revealPageRows(body);
    }
    page.style.setProperty('--sc', subColor(top));
    el.scrollTo({ top: 0, behavior: 'instant' });
    if (scrollToSection && top.kind === 'path' && top.path[2] === 'volunteer-events') {
      requestAnimationFrame(() => {
        const section = page.querySelector('#volunteer-events');
        if (section) el.scrollTop = section.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 18;
      });
    }
    el.classList.remove('is-in'); void el.offsetWidth; requestAnimationFrame(() => el.classList.add('is-in'));
    /* the chip map (when it is on) zooms into the section and lights this page's cell */
    if (MENU_ON) chipPage(top);
    else {
      const key = top.kind === 'path' ? top.path.join('/') : '';
      map.frame.querySelectorAll('.cm-cells button').forEach(b => b.classList.toggle('is-sub', b.dataset.path === key));
      const si = sections.findIndex(x => x.id === subSecOf(top));
      if (si > 0) { map.setActive(si); map.setScroll(si); }
    }
    placeDock();
  }
  /* how: 'push' (a new page in the browser's history), 'replace' (next / previous / another page of the section), 'load' (from the address) */
  function subOpen(entry, how) {
    const el = subEnsure(), was = subIsOpen();
    if (how === 'push' && was) {
      history.replaceState({ stSub: sub.stack.map(row => ({ ...row })) }, '', location.href);
      sub.stack.push(entry);
    } else sub.stack = [entry];
    const hash = isEditorial(entry) ? ST.editorialHash(entry) : isSecE(entry) ? '#' + [entry.sid, entry.part].filter(Boolean).join('/') : isGovE(entry) ? govHref(entry.view) : isEvE(entry) ? evHash(entry) : isJoin(entry) ? joinEntryHash(entry) : isGive(entry) ? (entry.freq === 'monthly' ? '#give/monthly' : '#give') : isGroupsPage(entry) ? groupHref(entry.path, entry.groupId) : '#' + ST.pageHash(entry.kind === 'path' ? entry.path : [subSecOf(entry)]);
    /* the entry we leave is the main page where it is read now: Back returns to this section, not to an older link */
    if (how === 'push' && !was && index > 0 && !MENU_ON) history.replaceState(history.state, '', '#' + sections[index].id);
    /* where Back leads: the page before this one, or the section that was being read */
    if (!was) sub.from = how === 'push' && index > 0 ? sections[index].id : null;
    if (how === 'push') { history.pushState({ stSub: sub.stack.map(x => ({ ...x })) }, '', hash); sub.pushed = true; }
    else history.replaceState({ stSub: sub.stack.map(x => ({ ...x })) }, '', hash);
    if (entry.kind === 'path') openPath = [...entry.path];
    subRender();
    if (!was) {
      el.setAttribute('aria-hidden', 'false'); el.classList.add('is-open');
      document.documentElement.classList.add('sub-open');
      if (ST.stepCancel) ST.stepCancel();   // a glide of the opening must not go on behind the page
      if (MENU_ON) menuMark();   /* opened straight on a sub-page (the join form from the opening): its menu item is lit */
      if (MENU_ON) placeDock();   /* over a page the chip map is the small card, wherever the main page stands */
      setTimeout(() => el.focus({ preventScroll: true }), 60);
      ST.sound && ST.sound.blip && ST.sound.blip('read');
    }
  }
  function subClose(keepHash) {
    if (!subIsOpen()) return;
    const first = sub.stack[0];
    stopEditorial?.();
    stopEditorial = null;
    sub.el.classList.remove('is-open', 'is-in'); sub.el.setAttribute('aria-hidden', 'true');
    secDetach();
    document.documentElement.classList.remove('sub-open');
    sub.stack = []; sub.pushed = false; openPath = null;
    map.setCell(null); map.setSeen([]);
    if (MENU_ON) chipMain();
    if (ST.filmWake) requestAnimationFrame(ST.filmWake);
    opWake();
    if (!keepHash && first) history.replaceState(null, '', MENU_ON ? location.pathname + location.search : '#' + subSecOf(first));
    if (MENU_ON) menuMark();
    map.setScroll(chipP()); placeDock(); readScroll();
    const row = first && first.kind === 'path' && (document.getElementById(`row-${first.path[0]}-${first.path[1]}`) || main.querySelector(`[data-open-path="${first.path.join('/')}"]`));
    if (row) row.focus({ preventScroll: true });
  }
  /* Back: through the browser's history when the page was opened from the main page, otherwise straight back */
  function subBack() {
    if (sub.pushed && history.state && history.state.stSub) history.back();
    else subClose();
  }
  /* the browser's Back / Forward: a sub-page's own history entry restores it; leaving it closes the sub-page and the
     main page is where it was (the hash change that follows is then not a jump) */
  addEventListener('popstate', e => {
    if (!on || document.documentElement.dataset.mode === '3d') return;
    const st = e.state && e.state.stSub;
    if (st && st.length) {
      sub.stack = st.map(x => ({ ...x })); sub.skipHash = location.hash;
      if (!subIsOpen()) { subEnsure().classList.add('is-open'); sub.el.setAttribute('aria-hidden', 'false'); document.documentElement.classList.add('sub-open'); }
      subRender(); return;
    }
    sub.skipHash = null;
    if (MENU_ON) {   // a link to an address (#community, #directions/labs …) or Back to the main page
      const h = location.hash, p = ST.readHash();
      if (subIsOpen()) subClose(true);
      sub.handledAt = performance.now();
      if (!evOf(h) && !joinOf(h) && !giveOf(h) && !govOf(h) && p[0] !== 'overview') scrollToPath(p, true);
      else if (evOf(h) || joinOf(h) || giveOf(h) || govOf(h)) sub.handledAt = 0;   // the address's own handler opens it
      menuMark(); return;
    }
    if (subIsOpen()) { const sec = subSecOf(sub.stack[0]); subClose(true); sub.closedSec = sec; sub.closedAt = performance.now(); }
  });
  const subQuietHash = p => performance.now() - (sub.handledAt || 0) < 200 || (p.length === 1 && performance.now() - (sub.closedAt || 0) < 200);
  ST.subOpen = (e, how) => subOpen(e, how || 'push');
  /* Support = the chip's power unit. Payment links are placeholders until the foundation chooses a provider. */
  let giveMode = 'pulse';
  function givePanel() {
    const amt = ST.esc(ST.text('amountTbc'));
    return `<div class="give-panel" data-mode-give="${giveMode}">
      <div class="gp-head"><span class="gp-kicker"><i class="status-light"></i>${ST.esc(ST.text('powerUnit'))}</span><span>${ST.esc(ST.text('powerOn'))}</span></div>
      <div class="gp-switch" role="group">
        <button type="button" data-give="pulse" aria-pressed="${giveMode === 'pulse'}"><span class="gp-wave gp-pulse" aria-hidden="true"></span>${ST.esc(ST.text('giveOnce'))}</button>
        <button type="button" data-give="clock" aria-pressed="${giveMode === 'clock'}"><span class="gp-wave gp-clock" aria-hidden="true"></span>${ST.esc(ST.text('giveMonthly'))}</button>
      </div>
      <div class="gp-amounts">${[1, 2, 3].map(() => `<span class="gp-amount">${amt}</span>`).join('')}</div>
      <button type="button" class="gp-donate" disabled><span>${ST.esc(ST.text('donateSoon'))}</span><span aria-hidden="true">↗</span></button>
      <a class="gp-where" href="#transparency/reports">${ST.esc(ST.text('whereGoes'))} →</a>
    </div>`;
  }
  /* 04 Events: types of events, what is coming, examples of each type and what took place */
  const EV_ICONS = { hackathon: 'trophy', conference: 'stage', lecture: 'mic', meeting: 'meet', workshop: 'tool' };
  const EV_ORDER = ['lecture', 'meeting', 'workshop', 'hackathon', 'conference'];
  /* the kinds in the ERP's order (Visit page › Events › Types), or the site's own five */
  const evOrder = () => SITE_CONTENT.eventOrder || EV_ORDER;
  const evIcon = k => { const t = (SITE_CONTENT.eventTypes || {})[k]; return (t && IC[t.icon] && t.icon) || EV_ICONS[k] || 'star'; };
  /* the ring's coloured arcs, one for each kind, with a small gap between them */
  const evDisc = ks => { const n = Math.max(1, ks.length), st = 360 / n; return `conic-gradient(${ks.map((k, i) => `${EVC[k] || '#2f7b80'} ${i * st + 1}deg ${(i + 1) * st - 1}deg,transparent ${(i + 1) * st - 1}deg ${(i + 1) * st + 1}deg`).join(',')})`; };
  ST.exampleCard = x => {
    const T = ST.text, t = (SITE_CONTENT.eventTypes || {})[x.type] || {};
    const d = [];
    if (x.who) d.push([T('evFor'), x.who]);
    if (x.format) d.push([T('evFormat'), x.format]);
    const ex = SITE_CONTENT.ui.evExample || ['Example', 'Example'], lab = t.label || ['', ''];
    return { title: x.title, intro: x.intro, short: t.label, kicker: [`${ex[0]} · ${lab[0]}`, `${ex[1]} · ${lab[1]}`],
      details: d.map(([k, v]) => [`${k}: ${ST.pick(v)}`, `${k}: ${ST.pick(v)}`]).concat(x.bring ? [[`${T('evBring')}: ${ST.pick(x.bring)}`, `${T('evBring')}: ${ST.pick(x.bring)}`]] : []).concat([[T('evExampleNote'), T('evExampleNote')]]),
      items: x.agenda || [], links: x.path ? [{ label: [T('evDirection'), T('evDirection')], href: '#' + x.path }] : [] };
  };
  /* Impact / Trust: their memory bank (projects, reports) */
  function memoryPanel(bank) {
    const n = ST.memoryItems(bank.id).length;
    return `<div class="events-panel memory-panel" data-bank-color="${bank.color || 'gold'}">
      <div class="ev-col"><p class="ev-head">${ST.esc(ST.text('memoryView').toUpperCase())} · ${ST.esc(ST.pick(bank.title).toUpperCase())} <span class="ev-count">${n} ${ST.esc(ST.text('stored'))}</span></p>
        <p class="ev-intro">${ST.esc(ST.pick(bank.intro))}</p>${ST.memoryGridHTML(bank.id)}
        <button type="button" class="ev-open" data-open-memory="${bank.id}">${ST.esc(ST.pick(bank.open))} ↗</button>
        <p class="ev-note">${ST.esc(ST.text('exampleNote'))}</p></div>
    </div>`;
  }
  /* People: partners & supporters, the same gold pads as on the chip edge */
  function padStrip() {
    const list = SITE_CONTENT.partners || []; if (!list.length) return '';
    return `<div class="pad-strip"><p class="ps-head">${ST.esc(ST.text('padsTitle'))}</p><p class="ps-intro">${ST.esc(ST.text('padsIntro'))}</p>
      <div class="ps-pads">${list.map(p => `<span class="ps-pad is-${p.kind}">${ST.esc(ST.pick(p.name))} <em>${ST.esc(ST.text(p.kind === 'supporter' ? 'supporterKind' : 'partnerKind'))}</em></span>`).join('')}
        <a class="ps-pad is-free is-partner" href="#support/partner">+ ${ST.esc(ST.text('becomePartner'))} <em>${ST.esc(ST.text('freePad'))}</em></a>
        <a class="ps-pad is-free is-supporter" href="#donate">+ ${ST.esc(ST.text('becomeSupporter'))} <em>${ST.esc(ST.text('freePad'))}</em></a></div>
      <p class="ps-note">${ST.esc(ST.text('padsNote'))}</p></div>`;
  }
  /* Connect: contact details and a feedback form; sending is connected later */
  function contactPanel() {
    const rows = (SITE_CONTENT.contact && SITE_CONTENT.contact.rows) || [];
    return `<div class="contact-panel">
      <div class="cp-info"><p class="cp-head">${ST.esc(ST.text('contactTitle'))}</p>
        ${rows.map(r => `<div class="cp-row"><span>${ST.esc(ST.pick(r.label))}</span><strong>${r.href ? `<a href="${ST.esc(r.href)}">${ST.esc(ST.pick(r.value))}</a>` : ST.esc(ST.pick(r.value))}</strong></div>`).join('')}</div>
      <form class="cp-form" onsubmit="return false"><p class="cp-head">${ST.esc(ST.text('feedbackTitle'))}</p>
        <label>${ST.esc(ST.text('fName'))}<input type="text" name="name" autocomplete="name"></label>
        <label>${ST.esc(ST.text('fEmail'))}<input type="email" name="email" autocomplete="email"></label>
        <label>${ST.esc(ST.text('fOrg'))}<input type="text" name="organization" autocomplete="organization"></label>
        <label>${ST.esc(ST.text('fCategory'))}<select name="category">${(SITE_CONTENT.formCategories || []).map(c => `<option>${ST.esc(ST.pick(c))}</option>`).join('')}</select></label>
        <label>${ST.esc(ST.text('fArea'))}<input type="text" name="area"></label>
        <label>${ST.esc(ST.text('fMessage'))}<textarea name="message"></textarea></label>
        <label class="cp-consent"><input type="checkbox" name="consent"> ${ST.esc(ST.text('fConsent'))}</label>
        <p class="cp-unavailable">${ST.esc(ST.text('formUnavailable'))}</p>
        <button type="submit" class="cp-send" disabled>${ST.esc(ST.text('fSend'))}</button></form>
    </div>`;
  }
  /* The opening story (pinned while you scroll; the page itself does not move):
       0  the empty chip floats in the middle
       1  it moves aside; on the right, the foundation at a glance (numbers, what's next)
       2… one card per section introduces it, then flies into the chip and becomes its block
       …  the connections (one signal through every section), then the edge contacts (partners, supporters, free)
       last the two ways to explore. Then the page releases and the map docks on the left.
     In this part the chip is a fixed object: no zoom or drag, only a slow float. Its blocks can be clicked. */
  function chooseBlock() {
    return `<div class="choose story" id="choose"><div class="choose-pin">${ST.story.html('2d')}</div></div>`;
  }
  function evKind(ev2, kind) {
    if (!ev2 || ev2.dataset.kind === kind) return;
    ev2.dataset.kind = kind;
    ev2.querySelectorAll('.ev2-kind').forEach(b => b.classList.toggle('is-on', b.dataset.kind === kind));
    ev2.querySelectorAll('.ev2-row').forEach(r => r.classList.toggle('is-dim', !!kind && r.dataset.kind !== kind));
  }
  function render() {
    // No API exists for these collections yet; render editorial copy and an honest empty state.
    const feed = key => {
      const f = SITE_CONTENT.feeds[key];
      return `<div class="ev-group"><h3 class="ev-head">${ST.esc(ST.pick(f.title))}</h3><p class="sec-text">${ST.esc(ST.pick(f.intro))}</p><p class="evc-empty">${ST.esc(ST.text('feedEmpty'))}</p></div>`;
    };
    /* the first screen: two signposts, each saying where it leads */
    const ICON_CHIP = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="6" y="6" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="10" y="10" width="4" height="4" fill="currentColor"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" stroke="currentColor" stroke-width="1.6"/></svg>';
    const ICON_PEOPLE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="8" cy="7" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="9" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2.5 20c.6-4 3-6 5.5-6s4.9 2 5.5 6M13.5 15.5c.9-1.3 2.1-2 3.5-2 2.3 0 4 1.8 4.5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
    const heroWays = s => {
      const l = s.links || [], T = k => ST.esc(ST.text(k));
      const way = (lk, cls, icon, k, t, list, pg) => lk ? `<a class="hx-way ${cls}" href="#${pg}" data-mgo="page:${pg}"><small>${icon}${T(k)}</small><b>${T(t)}<em aria-hidden="true">→</em></b><span>${T(list)}</span></a>` : '';
      const support = ST.esc(ST.pick(["Support SemiTec", "Աջակցել ՍեմիԹեքին"]));
      return `<div class="hx-ways">
        <div class="vp-primary">${l[1] ? A("page:get-involved", "get-involved", "vp-cta vp-support", T("hxTakeT")) : ""}
        ${A("page:support", "support", "vp-cta vp-gold", support)}</div>
        ${way(l[0], "is-do", ICON_CHIP, "hxWhatK", "hxWhatT", "hxWhatL", "directions")}</div>`;
    };
    const html = sections.map((s, i) => {
      const H = i === 0 ? 'h1' : 'h2';
      const eyebrow = i === 0 ? (s.eyebrow ? ST.pick(s.eyebrow) : ST.text('beginning')) : ST.pick(s.label);   // one name per section: the same as the chip and the bottom bar
      const items = (s.items || []).map((it, c) => `<li style="--c:${c}">${ST.esc(ST.pick(it))}</li>`).join('');
      const kids = (s.children || []);
      return `<section class="sec${i === 0 ? ' sec-hero' : ''}" id="${s.id}" data-index="${i}" aria-labelledby="h-${s.id}">
        <div class="sec-ghost" aria-hidden="true">${ST.pad(i)}</div>
        <div class="sec-inner">
          ${i === 0 ? '' : '<div class="sec-head"><div class="sec-head-l">'}
          <p class="sec-eyebrow"><span class="sec-num">${ST.pad(i)}</span><span class="sec-rule" aria-hidden="true"></span><span>${ST.esc(eyebrow)}</span></p>
          <${H} class="sec-title" id="h-${s.id}">${title(ST.pick(s.title))}</${H}>
          ${i === 0 ? '' : '</div><div class="sec-head-r">'}
          <p class="sec-intro">${ST.esc(ST.pick(s.intro))}</p>
          ${OWN_TEXT[s.id] ? '' : (s.text || []).filter(t => ST.pick(t)).map(t => `<p class="sec-text">${ST.esc(ST.pick(t))}</p>`).join('')}
          ${i === 0 ? '' : '</div></div>'}
          ${OWN_TEXT[s.id] ? '' : ST.deckHTML(s)}
          ${i === 0 && MENU_ON ? heroWays(s) : linksHTML(s.links, 'hero-actions')}
          ${s.id === 'support' ? `<p class="sec-text">${ST.esc(ST.pick(SITE_CONTENT.brand.legalName))}</p>` : ''}
          ${SECX2[s.id] ? SECX2[s.id](s) : showcaseHTML(s.showcase, s.id)}
          ${i === 0 ? `<ul class="hero-tags">${items}</ul>
             ${MENU_ON ? `<a class="hx-cue" href="#choose" data-hx-watch><b>${ST.esc(ST.text('hxWatch'))}</b><span class="hx-down" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 4v15M5.5 12.5 12 19l6.5-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></a>` : `<div class="hero-actions">
               <span class="hero-cue"><span class="scroll-mouse" aria-hidden="true"><i></i></span>${ST.esc(ST.text('scrollBegin'))}</span>
             </div>`}
        </div>${chooseBlock()}<div>` : `
          ${SECX[s.id] ? '' : `<ul class="sec-items">${items}</ul>`}
          ${s.id === 'events' ? eventsPanel() : ''}
          ${s.id !== 'events' && s.id !== 'impact' && !NEW2D[s.id] && ST.bankFor(s.id) ? memoryPanel(ST.bankFor(s.id)) : ''}
          ${s.id === CHIP_LAYOUT.power && !NEW2D[s.id] ? givePanel() : ''}
          ${s.id === 'support' && !NEW2D[s.id] ? contactPanel() : ''}
          ${kids.length && !OWN_ROWS[s.id] && !NEW2D[s.id] && s.id !== 'impact' && !(MENU_ON && s.id === 'purpose') ? pathRows(s, kids) : ''}
          ${s.id === 'people' ? padStrip() : ''}`}
        </div>
      </section>`;
    });
    intro.innerHTML = html[0]; storyLast = -1;
    main.innerHTML = html.slice(1).join('');
    /* About: the presentation card goes beside the intro (in the head's right column) */
    const aw = main.querySelector('#purpose .about-x > .ab-watch'), ahr = main.querySelector('#purpose .sec-head-r');
    if (aw && ahr) ahr.append(aw);
    /* Events: the intro goes under the title, the longer text beside them */
    const ei = main.querySelector('#events .sec-head-r > .sec-intro'), el = main.querySelector('#events .sec-head-l');
    if (ei && el) el.append(ei);
    /* Our Symbol: its longer texts come in as they are reached (the last one is the quote) */
    main.querySelectorAll('#focus .sec-text').forEach(p => p.classList.add('rv', 'sy-txt'));
    /* Directions: the full presentation comes right after the five directions */
    const dw = main.querySelector('#initiatives .about-x > .ab-watch'), dd = main.querySelector('#initiatives .xs-dirs');
    if (dw) dw.remove();   /* no presentation of all five directions on the page (each direction keeps its own) */
    revealRows();
    if (!MENU_ON) symbolInit();
    aboutThumb();
    ST.eco.render(outro);
    if (MENU_ON) {
      const footer = $('.site-foot');
      footer?.querySelector('.vp-contact-link')?.remove();
      footer?.insertAdjacentHTML('beforeend', `<a class="vp-contact-link" href="#join/question">${ST.esc(ST.text('contactUs'))}</a>`);
      /* the ecosystem is the page's last screen: the footer line lives at its bottom, so nothing scrolls in after it */
      const stage = outro.querySelector('.eco-stage');
      if (footer && stage) { footer.classList.add('is-in-eco'); stage.append(footer); }
    }
    cache = new WeakMap();
    if (drawer.el && drawer.el.classList.contains('is-open')) drawerRender();
    secDetach(); menuSplit(); menuBuild();
    if (subIsOpen()) subRender();
  }

  /* ---------- path cards ---------- */
  function setCard(path, open) {
    const row = document.getElementById(`row-${path[0]}-${path[1]}`); if (!row) return null;
    if (open) drawerOpen({ kind: 'path', path: [path[0], path[1]] }); else drawerClose();
    return row;
  }

  /* ---------- scroll → position ---------- */
  function measure() {
    const y0 = scrollY, els = sections.map(s => document.getElementById(s.id));
    /* a section kept off the main page (the menu layout) takes no room: it starts where the next one on the page starts */
    const shown = el => el && (el.closest('#read-sections') || el.closest('#read-intro'));
    tops = els.map(el => (shown(el) ? el.getBoundingClientRect().top + y0 : null));
    const lastEl = els[LAST];
    tops.push(shown(lastEl) ? tops[LAST] + lastEl.offsetHeight : document.documentElement.scrollHeight);
    for (let i = LAST; i >= 0; i--) if (tops[i] === null) tops[i] = tops[i + 1];
  }
  let lastY = scrollY;
  function readScroll() {
    chipRefollow();
    if (!on) return;
    if (ST.sound) { ST.sound.motion(Math.abs(scrollY - lastY) / 140); } lastY = scrollY;
    const a = ANCHOR * innerHeight;
    const y = scrollY + a * ST.clamp(scrollY / Math.max(1, a));   // the very top of the page is always the overview
    let p = 0;
    for (let i = 0; i <= LAST; i++) if (y >= tops[i]) p = i + ST.clamp((y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]));
    if (scrollY >= document.documentElement.scrollHeight - innerHeight - 2) p = LAST;
    target = ST.clamp(p, 0, LAST);
    // The menu layout follows discrete modules. It has no interpolated reading
    // camera, so it needs only one reveal pass per scroll, with no easing tail.
    if (MENU_ON || ST.state.reduced) smooth = target;
    const i = Math.min(LAST, Math.floor(target + 1e-4));
    if (i !== index) { index = i; ST.report(i, [sections[i].id]); if (MENU_ON) chipMain(); else map.setActive(i); $$('.sec').forEach(s => s.classList.toggle('is-active', +s.dataset.index === i)); }
    ST.progress(target / LAST);
    wake();
  }
  function wake() { if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0;
    const dt = Math.max(0, Math.min(64, now - last)); last = now;
    const k = ST.state.reduced ? 1 : 1 - Math.pow(1 - .12, dt / 16.67);
    smooth += (target - smooth) * k;
    if (Math.abs(target - smooth) < .0004) smooth = target;
    reveal();
    map.setScroll(chipP());
    if (smooth !== target) wake();
  }
  /* while you read a section the map stays on its block; it travels to the next one during the last part of the section */
  function mapPos(p) { const i = Math.floor(p), f = p - i; return i + ST.smoothstep(ST.clamp((f - .68) / .32)); }
  /* while the map is in the centre it shows the whole chip; at the switching point it flies in to Purpose */
  function mapP() { return state === 'center' ? 0 : Math.max(1, mapPos(smooth)); }
  function setVar(el, name, v) {
    let c = cache.get(el); if (!c) cache.set(el, c = {});
    const s = v.toFixed(3); if (c[name] !== s) { el.style.setProperty(name, s); c[name] = s; }
  }
  /* The map's choreography. Hidden on the first screen, it fades in at the centre of the "two ways
     to explore" screen and scrolls with it. There are two switching points:
     • when that screen reaches the header, the map slides to the left column (desktop) or to a strip
       at the top (phones) in a short timed animation;
     • when the ending reaches the header (after Connect), it flies back to the centre and closes into
       the chip PACKAGE (js/ecosystem.js) — the map fades as it lands and the package lid appears.
     Scrolling back above a point plays it in reverse. */
  const narrow = matchMedia('(max-width:900px)');
  const DOCK_MS = 480, STRIP_H = 72;
  /* phones: the reading map is a strip (default) or a badge; "_" minimises the strip, a double tap on the badge brings it back */
  let mini = 'strip';
  try { if (localStorage.getItem('st-map-mini') === 'badge') mini = 'badge'; } catch (e) {}
  function setMini(m) {
    if (m === mini) return;
    mini = m;
    try { localStorage.setItem('st-map-mini', m); } catch (e) {}
    if (cur && !ST.state.reduced) anim = { from: { ...cur }, start: performance.now() };
    placeDock();
  }
  let state = 'center', anim = null, cur = null, dockRaf = 0;
  /* desktop: the chip map is a small card in a corner (dragged, it settles in the nearest corner; remembered),
     a click opens it big, its × makes it a small oval that brings it back */
  let corner = 'br', oval = false, drag = null;
  try { const c = localStorage.getItem('st-map-corner'); if (/^[tb][lr]$/.test(c || '')) corner = c; oval = localStorage.getItem('st-map-oval') === '1'; } catch (e) {}
  const MINI_W = 232, MINI_H = 214, OVAL_W = 156, OVAL_H = 44;
  function deskRect(vw, vh, header, nav) {
    const w = oval ? OVAL_W : MINI_W, h = oval ? OVAL_H : MINI_H, m = 22;
    if (drag && drag.moved) return { l: ST.clamp(drag.l, 8, vw - w - 8), t: ST.clamp(drag.t, header + 8, vh - nav - h - 8), w, h };
    return { l: corner[1] === 'l' ? m : vw - w - m, t: corner[0] === 't' ? header + 16 : vh - nav - h - 16, w, h };
  }
  function setOval(v) {
    if (v === oval) return;
    oval = v;
    try { localStorage.setItem('st-map-oval', v ? '1' : '0'); } catch (e) {}
    if (cur && !ST.state.reduced) anim = { from: { ...cur }, start: performance.now() };
    if (ST.sound) ST.sound.tick();
    placeDock();
  }
  function dockRects() {
    const stage = $('.choose .choose-stage'), space = $('.map-space');
    const vw = innerWidth, vh = innerHeight, header = $('.header').offsetHeight, nav = $('.chapter-nav').offsetHeight;
    const st = stage.getBoundingClientRect();
    const center = { l: st.left, t: st.top, w: st.width, h: st.height };
    let left;
    /* phones: a slim strip under the header (C), or minimised to a badge in the corner (A) */
    if (narrow.matches && MENU_ON && subIsOpen()) left = { l: vw - 108, t: vh - 98, w: 96, h: 82 };
    else if (narrow.matches) left = mini === 'badge' ? { l: vw - 128 - 12, t: vh - nav - 112 - 14, w: 128, h: 112 } : { l: 0, t: header, w: vw, h: STRIP_H };
    else left = deskRect(vw, vh, header, nav);
    return { center, left, st, vh, header };
  }
  function applyRect(r, show) {
    const dock = $('.map-dock');
    if (cur && cur.l === r.l && cur.t === r.t && cur.w === r.w && cur.h === r.h && dockShown === show) return;
    Object.assign(dock.style, { left: r.l.toFixed(1) + 'px', top: r.t.toFixed(1) + 'px', width: r.w.toFixed(1) + 'px', height: r.h.toFixed(1) + 'px', opacity: show.toFixed(3) });
    dock.classList.toggle('is-hidden', show < .05);
  }
  let dieFlight, revealAt = 0;
  const REV_MS = 760, REVEAL_MS = 220;
  function flyDie(from, reverse) {
    dieFlight?.cancel(); revealAt = 0;
    if (ST.state.reduced || snap || !Element.prototype.animate) return;
    const to = ST.eco.packMapRect();
    if (!to || !to.w || !from.w) return;
    const image = map.diePreview();
    const x = from.l + from.w / 2 - to.l - to.w / 2;
    const y = from.t + from.h / 2 - to.t - to.h / 2;
    const scale = Math.min(from.w / to.w, from.h / to.h);
    Object.assign(image.style, { left: to.l + 'px', top: to.t + 'px', width: to.w + 'px', height: to.h + 'px' });
    if (reverse) {
      /* back up: the image appears on the package, flies to the map's corner, and the map fades in under it there */
      dieFlight = image.animate([
        { transform: 'none', opacity: 0 },
        { transform: 'none', opacity: 1, offset: .18 },
        { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: 1, offset: .8, easing: 'linear' },
        { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: 0 }
      ], { duration: REV_MS, easing: 'cubic-bezier(.45,0,.25,1)' });
      revealAt = performance.now() + REV_MS * .8;
      return;
    }
    dieFlight = image.animate([
      { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: 1, easing: 'cubic-bezier(.22,.68,.3,1)' },
      { transform: 'none', opacity: 1, offset: .65 },
      { transform: 'none', opacity: 0 }
    ], { duration: reverse ? 420 : 820, direction: reverse ? 'reverse' : 'normal' });
  }
  const lerpRect = (a, b, e) => ({ l: ST.lerp(a.l, b.l, e), t: ST.lerp(a.t, b.t, e), w: ST.lerp(a.w, b.w, e), h: ST.lerp(a.h, b.h, e) });
  /* desktop 2D: the sections always use the whole width (html.map-off); the chip map is the small card */
  function mapClass() { document.documentElement.classList.toggle('map-off', !narrow.matches); }
  let snap = false;   /* entering the view: place the map without animating it */
  let ecoQ = 0, endStage = 0;
  function placeDock() {
    const dock = $('.map-dock'), stage = $('.choose .choose-stage'); if (!dock || !stage) return;
    const { center, left, st, vh, header } = dockRects();
    const line = header + 16;                                   /* the switching point of the opening */
    /* the opening that plays by itself is one screen: the map goes to its corner once that screen is mostly scrolled away */
    const chB = AUTO ? stage.closest('.choose-pin').getBoundingClientRect().bottom : 0;
    const page = AUTO && subIsOpen();
    const want = AUTO ? (page || chB < header + vh * (state !== 'center' ? .42 : .38) ? 'left' : 'center') : st.top < line + (state !== 'center' ? 8 : 0) ? 'left' : 'center';
    if (want !== state) {
      state = want;
      dock.classList.toggle('is-docked', state === 'left');
      document.documentElement.classList.toggle('map-docked', state === 'left');
      document.documentElement.style.setProperty('--split', state === 'center' ? '0' : '1');
      map.setScroll(chipP());
      anim = cur && !ST.state.reduced && !snap ? { from: { ...cur }, start: performance.now() } : null;
      // Dock at the final size once. Animate the visual move without resizing
      // the 3D scene and running its ResizeObserver for every frame.
      dock._flight?.cancel();
      if (AUTO && anim && !map.expanded && !subIsOpen() && !endStage && dock.animate) {
        const dest = state === 'left' ? left : center;
        const scale = Math.min(cur.w / dest.w, cur.h / dest.h);
        const x = cur.l - dest.l + (cur.w - dest.w) / 2, y = cur.t - dest.t + (cur.h - dest.h) / 2;
        dock._flight = dock.animate([{ transform: `translate(${x}px,${y}px) scale(${scale})` }, { transform: 'none' }],
          { duration: 340, easing: 'cubic-bezier(.22,.68,.3,1)' });
        anim = null;
      }
      if (state !== 'left') map.setFocus(false);
      if (AUTO && state === 'left') { map.frame.style.opacity = ''; map.frame.classList.remove('is-asleep', 'is-flat'); map.storyTilt = 1; if (map.applyFollow) map.applyFollow(); }
      if (state !== 'left') dieFlight?.cancel();
    }
    // The homepage owns the film and package fades. An open page always
    // gets the working map, even halfway through either transition.
    if (page) {
      anim = null;
      dieFlight?.cancel();
      dock._flight?.cancel();
      dock._flight = null;
      if (map.frame.style.opacity) map.frame.style.opacity = '';
      map.frame.classList.remove('is-asleep');
    }
    let show = state === 'left' ? 1 : (ST.state.reduced ? (st.top < vh ? 1 : 0) : ST.clamp((vh * .95 - st.top) / (vh * .45)));
    let r = state === 'left' ? left : center;
    if (anim) {
      const t = ST.clamp((performance.now() - anim.start) / DOCK_MS);
      r = lerpRect(anim.from, r, ST.easeInOut(t));
      if (t >= 1) anim = null;
      else if (!dockRaf) dockRaf = requestAnimationFrame(() => { dockRaf = 0; placeDock(); });
    }
    // The live map stays at its dock dimensions while a single flat image
    // moves into the package. Another scroll reveals the ecosystem.
    const inEnding = state === 'left' && !page && outro.getBoundingClientRect().top < header + (endStage ? 24 : 16);
    const nextStage = !inEnding ? 0 : ecoQ > (endStage === 4 ? .43 : .45) ? 4 : 3;
    if (nextStage !== endStage) {
      const entering = !endStage && nextStage;
      const leaving = endStage && !nextStage;
      if (entering && map.expanded) map.setExpanded(false);
      if (!page && state === 'left' && !map.expanded && (entering || leaving)) flyDie(left, !!leaving);
      endStage = nextStage;
      ST.eco.setStage(endStage);
      document.documentElement.classList.toggle('map-end', !!endStage);
      if (!page && ST.sound) endStage ? ST.sound.blip('open') : ST.sound.tick();
    }
    if (endStage) {
      anim = null; revealAt = 0;
      dock._flight?.cancel();
      // Leave its mini camera untouched, including when moving back up.
      applyRect(left, 0);
      cur = left;
      dockShown = 0;
      return;
    }
    /* coming back from the ending: the map waits for the chip image to reach its place, then fades in */
    if (revealAt) {
      const rv = performance.now() - revealAt;
      if (rv < REVEAL_MS && state === 'left' && !page) {
        show *= ST.clamp(rv / REVEAL_MS);
        if (!dockRaf) dockRaf = requestAnimationFrame(() => { dockRaf = 0; placeDock(); });
      } else revealAt = 0;
    }
    /* phones, while reading: the badge shows the whole chip in top view, without controls or names */
    map.setLocked(state === 'center' && !map.expanded);   /* the opening: a fixed object */
    const phone = narrow.matches && state === 'left' && endStage === 0 && !map.expanded;
    const badge = phone && (page || mini === 'badge');
    dock.classList.toggle('is-badge', badge);
    dock.classList.toggle('is-strip', phone && !badge);
    document.documentElement.classList.toggle('map-strip', phone && !badge);
    const desk = !narrow.matches && state === 'left' && endStage === 0 && !map.expanded;
    dock.classList.toggle('is-mini', desk && !oval);
    dock.classList.toggle('is-oval', desk && oval);
    /* over a sub-page the caption names the sub-page's own section, whatever lies under it */
    const subTop = sub.stack.length ? sub.stack[sub.stack.length - 1] : null, capI = subTop ? Math.max(0, sections.findIndex(x => x.id === subSecOf(subTop))) : Math.max(0, index);
    if (desk) { const k = ST.text('chipMap') + ': ' + ST.pick(sections[capI].label); if (dock.dataset.cap !== k) { dock.dataset.cap = k; dock.querySelector('.dc-t').textContent = k; } }
    map.setMini(desk);
    const launcher = (desk && !oval) || badge;
    dock.tabIndex = launcher ? 0 : -1;
    dock.setAttribute('role', launcher ? 'button' : 'presentation');
    if (launcher) dock.setAttribute('aria-label', ST.text('chipMap'));
    else dock.removeAttribute('aria-label');
    // A badge fits the whole chip. Only the wider strip zooms to a module.
    map.setOutro(badge ? 1 : 0);
    map.setPacking(phone);
    map.setFocus(phone && !badge);
    if (phone) {
      const sec = sections[capI], k = page ? ST.text('chipMap') : ST.pick(sec.label);
      if (dock.dataset.label !== k) {
        dock.dataset.label = k;
        dock.querySelector('.ds-k').textContent = k;
        dock.querySelector('.ds-t').textContent = ST.pick(sec.title).replace(/\s*\n\s*/g, ' ');
      }
    }
    applyRect(r, show); cur = r;
    dockShown = show;
  }
  /* the opening story, scrubbed by the scroll: P runs 0 … number of steps through the pinned screen */
  /* the opening story, scrubbed by the scroll (the steps themselves are in js/story.js, shared with the 3D view) */
  function placeStory() {
    const ch = $('.choose'), pin = ch && ch.firstElementChild; if (!pin) return;
    const r = ch.getBoundingClientRect(), header = $('.header').offsetHeight;
    opUI(pin);
    const film0 = pin._film;
    const P = AUTO ? (film0 ? Math.max(0, film0.P()) : 0) : ST.clamp((header - r.top) / Math.max(1, r.height - pin.offsetHeight)) * ST.story.length(pin);
    const raw = P / ST.story.length(pin);
    /* past the opening (or before it) nothing in it changes: it is not drawn again on every frame of scrolling the
       sections (redrawing the film's canvases and measuring its texts each frame made the chip map lag on laptops) */
    const key = (AUTO ? 'a' + P.toFixed(4) + '|' + (r.top < 160 && r.bottom > r.height * .6) + '|' + (op.persona || '') + '|' + op.k + '|' + !!film0?.busy() : raw >= 1 ? 'end' : raw <= 0 ? 'start' + Math.round(r.top) : '') + '|' + innerWidth + 'x' + innerHeight + '|' + ST.state.lang + '|' + state + '|' + narrow.matches;
    if (key[0] !== '|' && key === pin._storyKey && (AUTO || !film0?.busy())) return;
    pin._storyKey = key;
    const cr = ST.story.apply(pin, P, AUTO && state === 'left' ? null : map, narrow.matches);
    if (AUTO) {
      const controls = [op.k, op.choosing, op.playing, op.chosen, op.persona, !!opFinished(pin._film), innerWidth, innerHeight].join('|');
      if (pin._controls !== controls) { pin._controls = controls; opPaint(pin); }
    }
    const stage = pin.querySelector('.choose-stage');
    Object.assign(stage.style, { left: cr.l.toFixed(1) + 'px', top: cr.t.toFixed(1) + 'px', width: cr.w.toFixed(1) + 'px', height: cr.h.toFixed(1) + 'px' });
    /* where the reader is in the story, so the 3D view can open at the same step */
    ST.state.storyP = state === 'center' && raw < 1 ? P : null;
  }
  /* open the story at step P (switching from the 3D view during its opening) */
  function scrollToStory(P) {
    const ch = $('.choose'), pin = ch.firstElementChild, header = $('.header').offsetHeight;
    const top = ch.getBoundingClientRect().top + scrollY - header + (P / ST.story.length(pin)) * (ch.offsetHeight - pin.offsetHeight);
    scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'instant' });
  }
  R.isPlain = () => ST.state.storyP != null && ST.state.storyP > .05;   /* during the story both views show the same chip */
  /* the ending's progress 0…1 while its sticky stage is pinned */
  function placeEco() {
    const r = outro.getBoundingClientRect(), header = $('.header').offsetHeight;
    if (!map.preview && !ST.state.reduced && r.top < innerHeight * 2 && r.top > 0) map.diePreview();
    const stageH = outro.firstElementChild ? outro.firstElementChild.offsetHeight : innerHeight;
    ecoQ = ST.clamp((header - r.top) / Math.max(1, r.height - stageH));
  }
  function reveal() {
    /* all the measuring first, then the writing: reading a position after a style change forces the browser to lay
       the page out again, several times in one frame */
    const vh = innerHeight, secs = $$(MENU_ON ? '#read-intro .sec' : '#read-intro .sec, #read-sections .sec').map(sec => [sec, sec.getBoundingClientRect()]);   // a section shown as a page is fully in
    placeEco();
    placeStory();
    placeDock();
    secs.forEach(([sec, r]) => {
      if (r.bottom < -vh || r.top > vh * 2) return;
      setVar(sec, '--enter', ST.clamp((vh * .98 - r.top) / (vh * .6)));
      setVar(sec, '--exit', ST.clamp((vh * .28 - r.bottom) / (vh * .28)));
      if (!MENU_ON) setVar(sec, '--prog', ST.clamp((r.top + r.height / 2 - vh / 2) / vh, -1.5, 1.5));
    });
  }
  function scrollToPath(path, instant) {
    if (MENU_ON) {   // the menu layout: a page (#about, #directions/labs …), else a section of the main page
      if (path[0] && path[0][0] === '@') { openPagePath(path); return; }
      if (isOff(path[0])) { openPagePath(['@' + SEC_PAGE[path[0]], ...(path[0] === 'focus' ? ['symbol'] : []), ...path.slice(1)]); return; }
      if (subIsOpen()) subClose(true);
    }
    /* a card on a section's main road (About): scroll to it and let it glow */
    const shown = path.length === 2 && document.getElementById(`show-${path[0]}-${path[1]}`);
    if (shown) {
      requestAnimationFrame(() => { measure(); scrollTo({ top: Math.max(0, shown.getBoundingClientRect().top + scrollY - innerHeight * .3), behavior: instant || ST.state.reduced ? 'instant' : 'smooth' }); if (instant) readScroll(); });
      shown.classList.remove('is-pulse'); void shown.offsetWidth; shown.classList.add('is-pulse');
      return;
    }
    const r = ST.resolve(path); if (!r) return;
    if (path.length === 1) { drawerClose(true); subClose(true); }
    const behavior = instant || ST.state.reduced ? 'instant' : 'smooth';
    if (path.length > 1) {
      /* a path opens as its sub-page; the main page goes to the top of its section underneath (Back returns there) */
      const sec = sections.find(x => x.id === path[0]), kid = sec && (sec.children || []).find(x => x.id === path[1]);
      if (kid) {
        measure();
        const header = $('.header').offsetHeight;
        scrollTo({ top: Math.max(0, tops[r.index] - header - 8), behavior: 'instant' });
        readScroll();
        subOpen({ kind: 'path', path: [path[0], path[1]] }, 'load');
        return;
      }
    }
    const header = $('.header').offsetHeight + (document.documentElement.classList.contains('map-strip') || (narrow.matches && mini === 'strip' && r.index > 0) ? STRIP_H : 0);
    scrollTo({ top: r.index === 0 ? 0 : Math.max(0, tops[r.index] - header - 8), behavior });
    if (instant) readScroll();
  }

  /* After the path chooser, each chapter runs directly into the next. The chip handoff completes the final chapter. */
  const AUTO = MENU_ON;
  const PATHS = ['student', 'researcher', 'engineer', 'org'];
  const PCOL = { student: '#b08a45', researcher: '#17262c', engineer: '#2f7b80', org: '#4a6b8a' };
  const PLINK = { student: ['#directions/academy', '#join/table', '#events/upcoming'], researcher: ['#get-involved/idea', '#directions/projects', '#join/research'],
    engineer: ['#events/propose', '#join/volunteer', '#join/table'], org: ['#join/partner', '#support/equipment', '#support/sponsorship'] };
  const SPEEDS = [.75, 1, 1.5, 2], BASE_SPEED = 1.45, LASTK = 13;
  const op = { k: 0, playing: false, speed: 1.5, persona: null, chosen: false, raf: 0, last: 0, chooserT: 0, choosing: true, arrivalFrame: 0, modal: null };
  try {
    const savedSpeed = Number(localStorage.getItem('st-op-speed'));
    if (SPEEDS.includes(savedSpeed)) op.speed = savedSpeed;
    const p = localStorage.getItem('st-path');
    if (p && (p === 'all' || PATHS.includes(p))) op.last = p;
  } catch (e) {}
  op.lastPath = op.last || 'all'; op.last = 0;
  const opPin = () => $('.choose .choose-pin');
  const opFilm = () => { const pin = opPin(); return pin && pin._film; };
  const pT = (p, k) => ST.text(`pth_${p}_${k}`);
  const opFinished = film => op.k === LASTK && film && !film.busy() && film.P() >= ST.story.length() - 1e-4;
  function opAt() {
    const ch = $('.choose');
    if (!ch || !on || subIsOpen() || map.expanded || document.documentElement.classList.contains('menu-open')) return null;
    const header = $('.header').offsetHeight, bounds = ch.getBoundingClientRect();
    return { top: bounds.top - header, bottom: bounds.bottom - header, y: scrollY + bounds.top - header, shown: innerHeight - bounds.top };
  }
  function opCancelArrival() {
    cancelAnimationFrame(op.arrivalFrame);
    op.arrivalFrame = 0;
  }
  function opArrive(target) {
    if (op.arrivalFrame) return;
    ST.stepCancel();
    ST.releaseHold();
    const from = scrollY, distance = target - from, start = performance.now();
    const duration = ST.clamp(200 + Math.abs(distance) * .24, 220, 440);
    const finish = () => {
      op.arrivalFrame = 0; op.arrivedY = scrollY; op.inPlace = performance.now(); op.prevTop = 0; opWake();
    };
    if (ST.state.reduced || Math.abs(distance) <= 2) {
      scrollTo({ top: target, behavior: 'instant' });
      finish();
      return;
    }
    const frame = now => {
      const a = opAt();
      if (!a) { opCancelArrival(); return; }
      const t = ST.clamp((now - start) / duration);
      // Start moving immediately. Never pull a native fling back to an earlier
      // animation frame. Resolve the final coordinate against the current header.
      const next = from + (a.y - from) * ST.easeOut(t);
      const top = t === 1 ? a.y : distance > 0 ? Math.max(scrollY, next) : Math.min(scrollY, next);
      scrollTo({ top, behavior: 'instant' });
      if (t < 1) op.arrivalFrame = requestAnimationFrame(frame);
      else finish();
    };
    op.arrivalFrame = requestAnimationFrame(frame);
  }
  function opHoldDialog(dialog) {
    const film = opFilm(), wasPaused = film?.paused();
    op.modal = dialog;
    film?.pause(true);
    document.documentElement.classList.add('op-gated');
    dialog.addEventListener('close', () => {
      if (op.modal !== dialog) return;
      op.modal = null;
      document.documentElement.classList.remove('op-gated');
      op.inPlace = op.lastIn = performance.now();
      if (dialog.returnValue !== 'skip' && !wasPaused && film === opFilm()) film?.pause(false);
      opWake();
    }, { once: true });
  }
  function opOpenDialog(dialog) {
    if (!dialog || op.modal || document.querySelector('dialog[open]')) return;
    dialog.returnValue = '';
    dialog.showModal();
    opHoldDialog(dialog);
  }
  function opShowSkip() {
    const dialog = document.getElementById('vp-story-skip');
    if (!dialog) return;
    dialog.querySelector('.vp-dialog-step').textContent = ST.text('opStep').replace('{n}', Math.min(op.k + 1, LASTK));
    opOpenDialog(dialog);
  }
  function opUI(pin) {
    if (!AUTO || pin.querySelector('.op-bar')) return;
    const T = ST.text, E = ST.esc, b = (o, l, c = '') => `<button type="button" class="${c}" data-op="${o}" aria-label="${E(l)}">`;
    const pathTitle = ST.pick(['Choose your path', 'Ընտրեք ձեր ուղին']);
    const pathHint = ST.pick(['Pick a role to start the story.', 'Ընտրեք դեր՝ պատմությունը սկսելու համար։']);
    const previous = ST.pick(['Previous', 'Նախորդը']);
    const navigation = ST.pick(['Story controls', 'Պատմության կառավարում']);
    const progress = ST.pick(['Chapter progress', 'Փուլի ընթացքը']);
    const roleLabel = ST.pick(['Change role', 'Փոխել դերը']);
    const skipTitle = ST.pick(['Skip the rest of the story?', 'Բաց թողնե՞լ պատմության մնացած մասը։']);
    const skipLine = ST.pick(['Jump to the interactive chip map.', 'Անցեք ինտերակտիվ չիպ-քարտեզին։']);
    const skipAction = ST.pick(['Skip the story', 'Բաց թողնել պատմությունը']);
    const roles = PATHS.map(p => `<button type="button" data-op-path="${p}" style="--pc:${PCOL[p]}"><i aria-hidden="true"></i><b>${E(pT(p, 'who'))}</b>${p !== 'org' ? `<span>${E(pT(p, 'name'))}</span>` : ''}</button>`).join('');
    pin.insertAdjacentHTML('beforeend', `
      <div class="op-choose"><h3>${E(pathTitle)}</h3><p class="op-p">${E(pathHint)}</p>
        <div class="op-opts">${roles}</div>
        <button type="button" class="op-all" data-op-path="all">${E(T('pathAll'))} →</button><p class="op-wait">${E(T('pathWait'))}</p></div>
      <div class="op-bar">
        ${b('prev', T('opPrev'), 'op-nb')}‹</button>
        <div class="op-chs">${Array.from({ length: 13 }, (_, k) => `<button type="button" data-op-k="${k}" title="${E(T('chp_' + k))}"><i><b></b></i><span>${E(T('chp_' + k))}</span></button>`).join('')}</div>
        ${b('next', T('opNext'), 'op-nb')}›</button>
      </div>
      <div class="op-info"><div class="vp-story-status"><span class="op-where"></span>
        <div class="vp-chapter-progress" role="progressbar" aria-label="${E(progress)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i aria-hidden="true"></i></div></div>
        <button type="button" class="vp-story-role" data-op="role" aria-label="${E(roleLabel)}" aria-haspopup="dialog" aria-controls="vp-story-roles"><span></span><i aria-hidden="true"></i></button>
        ${b('toggle', T('opPause'), 'vp-desktop-pause')}<i class="vp-playback-symbol" aria-hidden="true"></i><span class="vp-story-state"></span></button>
        <div class="op-spd" role="group" aria-label="${E(T('opSpeed'))}">${SPEEDS.map(v => `<button type="button" data-op-speed="${v}">${v}×</button>`).join('')}</div>
        ${b('speed', T('opSpeed'), 'op-mspd')}1×</button></div>
      <div class="op-segs" aria-hidden="true">${Array.from({ length: 13 }, () => '<span><b></b></span>').join('')}</div>
      <div class="vp-story-nav" role="group" aria-label="${E(navigation)}">
        ${b('prev', previous)}<span aria-hidden="true">‹</span>${E(previous)}</button>
        ${b('toggle', T('opPause'))}<span class="vp-story-state"></span></button>
        ${b('next', T('opNext'))}${E(T('opNext'))}<span aria-hidden="true">›</span></button>
      </div>
      <dialog id="vp-story-skip" class="vp-story-dialog vp-skip-dialog" aria-labelledby="vp-skip-title" aria-describedby="vp-skip-note">
        <div class="vp-dialog-content">
          <p class="vp-dialog-step"></p><h2 id="vp-skip-title">${E(skipTitle)}</h2>
          <p class="vp-dialog-copy" id="vp-skip-note">${E(skipLine)}</p>
          <div class="vp-dialog-actions"><button type="button" class="vp-dialog-primary" data-op="stay" autofocus>${E(T('gateStay'))}</button><button type="button" data-op="skipend">${E(skipAction)}</button></div>
        </div>
      </dialog>
      <dialog id="vp-story-roles" class="vp-story-dialog vp-role-dialog" aria-labelledby="vp-role-title">
        <div class="vp-dialog-content">
          <div class="vp-role-head"><h2 id="vp-role-title">${E(roleLabel)}</h2><button type="button" data-op="stay" aria-label="${E(T('close'))}">×</button></div>
          <div class="op-opts">${roles}</div>
          <button type="button" class="op-all" data-op-path="all">${E(T('pathEveryone'))}</button>
        </div>
      </dialog>`);
    pin.classList.add('op-root');
    document.querySelectorAll('body > .vp-story-dialog').forEach(dialog => { if (dialog.open) dialog.close(); dialog.remove(); });
    pin.querySelectorAll('.vp-story-dialog').forEach(dialog => {
      let pointerOnBackdrop = false;
      dialog.addEventListener('pointerdown', event => { pointerOnBackdrop = event.target === dialog; });
      dialog.addEventListener('click', event => { if (pointerOnBackdrop && event.target === dialog) dialog.close(); });
      document.body.append(dialog);
    });
    pin.insertAdjacentHTML('beforeend', `<div class="op-chiptitle"><p>${E(T('chipTitleK'))}</p><h4>${E(T('chipTitleT'))}</h4><span>${E(T('chipTitleH'))}</span></div>`);
    opText(pin);
    opWake();
  }
  function opText(pin) {
    pin = pin || opPin(); if (!pin) return;
    const p = op.persona, E = ST.esc, T = ST.text;
    const role = p ? pT(p, 'who') : ST.pick(['All roles', 'Ընդհանուր']);
    const switchRole = pin.querySelector('.vp-story-role');
    switchRole.querySelector('span').textContent = role;
    switchRole.setAttribute('aria-label', ST.pick(['Change role', 'Փոխել դերը']) + ' (' + role + ')');
    document.querySelectorAll('#vp-story-roles [data-op-path]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.opPath === (p || 'all')));
    });
    const fin = pin.querySelector('.story-card.is-final');
    /* what the chip beside the ending is: the map of the site */
    const chipNote = `<div class="op-chipnote"><span class="op-chipnote-i" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></span><p><strong>${E(T('chipNoteT'))}</strong>${E(T('chipNoteP'))}</p></div>`;
    if (fin) {
      if (!fin._orig) fin._orig = fin.innerHTML;
      fin.innerHTML = p ? `<p class="sc-k">${E(T('pathEnd'))}</p><h3 class="sc-t">${E(T('pathNext'))}${p !== 'org' ? ', ' + E(pT(p, 'name')) : ''}</h3>
          <div class="op-next" style="--pc:${PCOL[p]}">${PLINK[p].map((h, k) => `<a href="${h}" class="${k ? '' : 'is-main'}">${E(pT(p, 'n' + k))} <i aria-hidden="true">→</i></a>`).join('')}</div>
          ${chipNote}
          <p class="op-other">${E(T('pathOther'))}: ${PATHS.filter(q => q !== p).map(q => `<button type="button" data-op-path="${q}">${E(pT(q, 'who'))}</button>`).join(' · ')}</p>
          <p class="op-again"><button type="button" data-op="again">↺ ${E(T('opAgain'))}</button> · <span>${E(T('chooseRead'))} ↓</span></p>`
: fin._orig + chipNote + `<p class="op-again"><button type="button" data-op="again">↺ ${E(T('opAgain'))}</button> · <button type="button" data-op="choose">${E(T('pathAsk'))}</button></p>`;
    }
  }
  function opProgress(pin, film) {
    if (!film) return;
    const step = Math.min(op.k, LASTK - 1), stops = pin._stops ||= ST.story.rests();
    const from = step ? ST.film.timeOf(stops[step - 1]) : 0;
    const to = ST.film.timeOf(stops[step === LASTK - 1 ? LASTK : step]);
    const fraction = step ? ST.clamp((ST.film.timeOf(film.P()) - from) / (to - from)) : film.intro();
    const value = fraction.toFixed(4);
    const track = pin.querySelector('.vp-chapter-progress');
    const percent = String(Math.round(fraction * 100));
    if (pin.style.getPropertyValue('--vp-step-fill') !== value) pin.style.setProperty('--vp-step-fill', value);
    if (track.getAttribute('aria-valuenow') !== percent) track.setAttribute('aria-valuenow', percent);
  }
  /* the bar: where the story is, playing or not, the speed */
  function opPaint(pin) {
    const film = pin._film, finished = opFinished(film), step = Math.min(op.k, LASTK - 1);
    if (film && !film._op) { film._op = 1; film.speed(op.speed * BASE_SPEED, true); }
    pin.classList.toggle('op-choosing', op.choosing);
    pin.classList.toggle('op-chosen', op.chosen && !!op.persona);
    pin.classList.toggle('op-playing', op.playing);
    pin.classList.toggle('op-end', !!finished);
    document.documentElement.classList.toggle('op-at-end', !!finished);
    pin.querySelectorAll('.op-chs button, .op-segs > span').forEach((segment, i) => {
      const k = i % LASTK;
      segment.classList.toggle('is-done', k < step || !!finished);
      segment.classList.toggle('is-on', k === step && !finished);
    });
    opProgress(pin, film);
    /* where the steps go: under the drawing (computers: its box; phones: under the drawing's band) */
    const bx = pin._box, H = pin.clientHeight, W = pin.clientWidth, bar = pin.querySelector('.op-bar'), info = pin.querySelector('.op-info'), ch = pin.querySelector('.op-choose');
    if (W >= 900 && bx) {
      Object.assign(bar.style, { left: bx.l + 'px', top: (bx.t + bx.h + 14) + 'px', width: bx.w + 'px' });
      Object.assign(info.style, { left: bx.l + 'px', top: (bx.t + bx.h + 62) + 'px', width: bx.w + 'px' });
      ch.style.top = bx.t + 'px'; ch.style.maxHeight = '';
    } else if (film && film.bandBottom) {
      const bb = film.bandBottom(H, W);
      pin.querySelector('.op-segs').style.top = (bb + 8) + 'px'; info.style.top = (bb + 18) + 'px'; info.style.left = ''; info.style.width = '';
      ch.style.top = (bb + 14) + 'px'; ch.style.maxHeight = Math.max(76, H - bb - 26) + 'px';
    }
    // Once playback ends the final links belong to the document scroll. The
    // fixed drawing area stays the same size as the last frame of the film.
    let extra = 0;
    if (finished && W < 900) {
      const final = pin.querySelector('.story-card.is-final');
      extra = Math.max(0, final.offsetTop + final.offsetHeight + pin.querySelector('.vp-story-nav').offsetHeight + 42 - H);
    }
    const section = pin.parentElement;
    if ((section._extra || 0) !== extra) {
      section._extra = extra;
      section.style.setProperty('--final-space', extra + 'px');
      measure();
    }
    const T = ST.text;
    const where = finished ? T('opAllSeen') : T('opStep').replace('{n}', step + 1) + ' · ' + T('chp_' + step);
    const we = pin.querySelector('.op-where'); if (we.textContent !== where) we.textContent = where;
    /* the title over the chip at the end, at the top of the drawing's place */
    const ct = pin.querySelector('.op-chiptitle');
    if (ct) { if (W >= 900 && bx) Object.assign(ct.style, { left: bx.l + 'px', width: bx.w + 'px', top: (bx.t + 4) + 'px' }); else Object.assign(ct.style, { left: '', width: '', top: '' }); }
    opUpdateSpeedControls(pin);
    const playbackLabel = T(op.playing ? 'opPause' : 'opPlay');
    pin.querySelectorAll('[data-op="toggle"]').forEach(btn => {
      btn.disabled = !!finished;
      btn.classList.toggle('is-paused', !op.playing);
      btn.setAttribute('aria-label', playbackLabel);
      const state = btn.querySelector('.vp-story-state');
      if (state && state.textContent !== playbackLabel) state.textContent = playbackLabel;
    });
    pin.querySelectorAll('[data-op="prev"]').forEach(btn => { btn.disabled = op.k === 0; });
    pin.querySelectorAll('[data-op="next"]').forEach(btn => { btn.disabled = op.k >= LASTK; });
    /* an organisation's ending: a free contact on the chip's edge is its place */
    const pad = map && map.frame.querySelector('.cm-pad.is-free.is-partner');
    if (pad) pad.classList.toggle('is-yours', op.persona === 'org' && !!finished);
  }
  function opGo(k, manual = false) {
    const pin = opPin(), film = pin?._film;
    if (!film) return;
    const stops = pin._stops ||= ST.story.rests();
    if (op.k === LASTK && k < LASTK && opAt()?.top < -3) opArrive(opAt().y);
    op.k = k;
    if (manual && k === LASTK) {
      op.playing = false;
      op.choosing = false;
      op.chosen = true;
      film.seek(stops[k]);
    } else if (!k || (ST.state.reduced && !op.playing)) {
      film.seek(stops[k]);
      if (!k && op.playing) film.replayIntro();
    } else {
      // Autoplay includes the journey between stations. A manual jump lands
      // where the selected card is fully visible, then plays only that scene.
      if (manual) film.seek(ST.film.textP(k));
      film.playTo(stops[k]);
    }
    film.pause(!op.playing);
    pin.querySelectorAll('.story-card.is-open').forEach(c => c.classList.remove('is-open'));
    pin._storyKey = null;
    placeStory(); opWake();
  }
  function opReplay(k) {
    op.playing = !ST.state.reduced;
    opGo(k, true);
  }
  function opStep(delta) {
    if (delta < 0 && !op.k) return;
    if (!op.chosen || op.choosing) opChoose('all', true);
    // The chip reveal continues the last visible chapter, without a new number.
    const current = op.k === LASTK && !opFinished(opFilm()) ? LASTK - 1 : op.k;
    const k = current + delta;
    if (k >= 0 && k <= LASTK) opGo(k, true);
  }
  function opSetRole(p, remember) {
    op.persona = p === 'all' ? null : p;
    if (remember) try { localStorage.setItem('st-path', p); } catch (e) {}
    opText();
  }
  function opChoose(p, quiet) {
    const advance = !quiet && (op.k === 0 || op.k >= LASTK);
    op.chosen = true; op.choosing = false; op.chooserT = 0;
    opSetRole(p, !quiet);
    op.playing = !ST.state.reduced;
    opFilm()?.pause(false);
    if (advance) {
      if (op.k >= LASTK) opGo(0);
      opGo(1);
      return;
    }
    const pin = opPin(); if (pin) pin._storyKey = null; placeStory(); opWake();
  }
  function opReadChapter(index) {
    const entry = SITE_CONTENT.story?.film?.[index];
    if (!entry || op.modal || !ST.openTextSheet) return;
    const title = ST.pick(entry.title);
    const goals = (entry.goals || []).map(goal => [0, 1].map(lang => goal.when[lang] + ' — ' + goal.text[lang]));
    ST.openTextSheet(title, [entry.text, entry.more, ...goals].filter(Boolean));
    const dialog = document.getElementById('text-sheet');
    dialog.setAttribute('aria-label', title);
    dialog.returnValue = '';
    opHoldDialog(dialog);
  }
  function opVisible() { const pin = opPin(); if (!pin || document.hidden || subIsOpen() || map.expanded) return false; const r = pin.getBoundingClientRect(); return r.bottom > innerHeight * .45 && r.top < innerHeight * .5; }
  function opTick(now) {
    op.raf = 0;
    const dt = Math.min(.1, (now - (op.last || now)) / 1000); op.last = now;
    const pin = opPin(), film = pin && pin._film;
    if (!pin) return;
    const vis = opVisible();
    if (vis && film && !op.modal) {
      if (op.choosing && !ST.state.reduced && !op.chosen && !film.introBusy()) {
        op.chooserT += dt;
        if (op.chooserT > 9) opChoose(op.lastPath, true);
      } else if (op.playing && !film.busy() && !film.introBusy()) {
        if (op.k < LASTK) opGo(op.k + 1);
        else if (opFinished(film)) { op.playing = false; pin._storyKey = null; }
      }
      placeStory();
      opProgress(pin, film);
      if (!op.playing && !op.choosing && !film.busy() && !film.introBusy()) film.pause(true);
    }
    if (vis && !op.modal && !op.raf && ((op.choosing && !op.chosen && !ST.state.reduced) || op.playing || (film && !film.paused() && (film.busy() || film.introBusy())))) op.raf = requestAnimationFrame(opTick);
  }
  function opWake() { if (AUTO && !op.raf) { op.last = 0; op.raf = requestAnimationFrame(opTick); } }
  if (AUTO) {
    document.documentElement.classList.add('op-auto');
    document.addEventListener('click', e => {
      const pin = opPin(); if (!pin || !e.target.closest) return;
      const t = e.target.closest('[data-op],[data-op-path],[data-op-k],[data-op-speed]');
      const dialog = t?.closest('.vp-story-dialog');
      if (!t || !(pin.contains(t) || dialog === op.modal)) return;
      e.preventDefault();
      if (t.dataset.opPath) {
        if (dialog) { opSetRole(t.dataset.opPath, true); dialog.close(); return; }
        /* "Or follow another path" at the end: the drawing is the same for every role, so stay on this step and show the chosen role's next steps */
        if (t.closest('.op-other')) { opSetRole(t.dataset.opPath, true); pin._storyKey = null; placeStory(); opWake(); return; }
        opChoose(t.dataset.opPath);
        if (e.detail === 0) [...pin.querySelectorAll('[data-op="toggle"]')].find(btn => btn.getClientRects().length)?.focus({ preventScroll: true });
        return;
      }
      if (t.dataset.opK != null) { if (!op.chosen) opChoose('all', true); opReplay(+t.dataset.opK); return; }
      if (t.dataset.opSpeed) { opSpeed(+t.dataset.opSpeed); return; }
      const o = t.dataset.op;
      if (o === 'role') { opOpenDialog(document.getElementById('vp-story-roles')); return; }
      if (o === 'read-chapter') { opReadChapter(Number(t.dataset.chapter)); return; }
      if (o === 'stay') { dialog?.close(); return; }
      if (o === 'skipend') { dialog?.close('skip'); opGo(LASTK, true); return; }
      if (o === 'next' || o === 'prev') { opStep(o === 'next' ? 1 : -1); return; }
      else if (o === 'toggle') { op.playing = !op.playing; opFilm()?.pause(!op.playing); }
      else if (o === 'choose') { op.choosing = true; op.playing = false; op.chooserT = 0; op.chosen = true; }
      else if (o === 'again') { opReplay(0); }
      else if (o === 'speed') { const i = SPEEDS.indexOf(op.speed); opSpeed(SPEEDS[(i + 1) % SPEEDS.length]); }
      pin._storyKey = null; placeStory(); opWake();
    });
    document.addEventListener('keydown', e => {
      if (op.modal || (!op.arrivalFrame && !opVisible()) || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]'))) return;
      const k = e.key, pin = opPin();
      if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); opStep(k === 'ArrowRight' ? 1 : -1); return; }
      else if (k === '>' || k === '.') opSpeed(SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(op.speed) + 1)]);
      else if (k === '<' || k === ',') opSpeed(SPEEDS[Math.max(0, SPEEDS.indexOf(op.speed) - 1)]);
      else return;
      e.preventDefault(); if (pin) pin._storyKey = null; placeStory(); opWake();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { ST.filmWake?.(); opWake(); }
    });
    /* the page does not scroll past the story before its end: scrolling down asks first (Skip to the chip / Keep watching);
       coming down from the title above, the page stops with the story in its place */
    /* the scroll that brings the story into place (and the momentum of that same gesture) only stops it there; the
       question comes when the reader scrolls on again, with a new gesture, once the story has been in place a moment */
    const opBlock = (dy, freshTouch = false) => {
      const now = performance.now(), fresh = freshTouch || now - (op.lastIn || 0) > 200; op.lastIn = now;
      if (op.arrivalFrame) {
        if (dy < -3) { opCancelArrival(); return false; }
        return true;
      }
      if (!(dy > 0) || opFinished(opFilm())) return false;
      const a = opAt(); if (!a || a.bottom < innerHeight * .3) return false;
      op.prevTop = a.top;
      if (Math.abs(a.top) <= 3) {
        if (!op.inPlace) op.inPlace = now;
        if (fresh && now - op.inPlace > 220) opShowSkip();
        return true;
      }
      op.inPlace = 0;
      // Own the first downward gesture as soon as the full hero fits. Taller
      // heroes (landscape or enlarged text) can still be read to the bottom.
      if (a.top > 3 && a.shown + Math.max(dy, Math.min(100, innerHeight * .14)) >= -1) { opArrive(a.y); return true; }
      return false;
    };
    addEventListener('wheel', e => {
      if (op.modal || e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
      if (opBlock(delta)) {
        if (e.cancelable) e.preventDefault();
        else op.userT = performance.now();
      }
    }, { passive: false });
    addEventListener('scroll', () => {
      if (!op.userT || op.arrivalFrame || op.modal || performance.now() - op.userT > 900 || opFinished(opFilm())) return;
      const a = opAt(); if (!a) return;
      const prev = op.prevTop; op.prevTop = a.top;
      // A fling can continue after touchend. Settle it while the opening is still in view.
      if (prev != null && prev > a.top && ((a.top > 3 && a.shown > 64) || (prev > -3 && a.top < -3 && a.bottom > innerHeight * .3))) opArrive(a.y);
    }, { passive: true });
    let opTy = null, opTx = null, firstMove = false, heroDrag = false;
    addEventListener('touchstart', e => {
      op.userT = performance.now(); op.prevTop = opAt()?.top;
      opTy = e.touches.length === 1 ? e.touches[0].clientY : null;
      opTx = e.touches[0]?.clientX;
      firstMove = true; heroDrag = false;
    }, { passive: true });
    addEventListener('touchmove', e => {
      if (op.modal) return;
      op.userT = performance.now();
      /* a long text on a phone scrolls in its place; the page stays */
      const sc = e.target.closest && e.target.closest('.op-root .story-card.is-on, .op-choosing .op-choose');
      if (sc && sc.scrollHeight > sc.clientHeight + 4 && e.touches[0] && opTy != null) {
        const dy = opTy - e.touches[0].clientY;
        if ((dy > 0 && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1) || (dy < 0 && sc.scrollTop > 0)) return;
      }
      if (opTy == null || e.touches.length !== 1) return;
      const dy = opTy - e.touches[0].clientY;
      if (Math.abs(dy) <= 4 || Math.abs(dy) < Math.abs(e.touches[0].clientX - opTx)) return;
      // A tall translated hero may take more than one swipe to read. Track
      // that drag from its first cancelable move, before native momentum can
      // carry the page past the story. Leave other scrolling to the browser.
      if (firstMove && dy > 0 && e.cancelable && !opFinished(opFilm())) {
        const a = opAt();
        heroDrag = !!a && a.shown < -1 && !!e.target.closest('#overview');
      }
      const held = opBlock(dy, firstMove);
      if ((held || heroDrag) && e.cancelable) {
        e.preventDefault();
        if (!held) scrollBy({ top: dy, behavior: 'instant' });
      }
      if (heroDrag) opTy = e.touches[0].clientY;
      firstMove = false;
    }, { passive: false });
    addEventListener('keydown', e => {
      if (op.modal || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input,textarea,select,[contenteditable],button,a'))) return;
      if (['ArrowUp', 'PageUp', 'Home'].includes(e.key) || (e.key === ' ' && e.shiftKey)) { opCancelArrival(); return; }
      const dy = { PageDown: 600, ArrowDown: 80, ' ': 600, End: 9999 }[e.key];
      if (!dy || e.defaultPrevented) return;
      if (opBlock(dy, !e.repeat)) e.preventDefault();
    });
    addEventListener('scroll', opWake, { passive: true });
  }
  function opUpdateSpeedControls(pin) {
    pin.querySelectorAll('.op-spd button').forEach(btn => {
      const selected = Number(btn.dataset.opSpeed) === op.speed;
      btn.classList.toggle('is-on', selected);
      if (btn.getAttribute('aria-pressed') !== String(selected)) btn.setAttribute('aria-pressed', String(selected));
    });
    const mobile = pin.querySelector('.op-mspd'), speed = op.speed + '×';
    if (mobile.textContent !== speed) mobile.textContent = speed;
  }
  function opSpeed(v) {
    if (!SPEEDS.includes(v)) return;
    op.speed = v;
    try { localStorage.setItem('st-op-speed', String(v)); } catch (e) {}
    opFilm()?.speed(v * BASE_SPEED, true);
    const pin = opPin(); if (pin) opUpdateSpeedControls(pin);
  }

  /* ---------- view API ---------- */
  /* step-by-step scrolling: the opening story (one step per card: it lands on the chip, the connections, the contacts)
     and the ending (topology → I/O side → package → ecosystem). Durations: SITE_CONTENT.story.stepMs */
  const MS = () => Object.assign({ film: 2600, card: 700, connections: 1000, pads: 900, ending: 1100 }, (SITE_CONTENT.story || {}).stepMs || {});
  function storySteps() {
    const ch = $('.choose'), pin = ch && ch.firstElementChild; if (!pin || !ch.offsetHeight) return [];
    const header = $('.header').offsetHeight, top = ch.getBoundingClientRect().top + scrollY - header, span = ch.offsetHeight - pin.offsetHeight, len = ST.story.length(pin);
    return ST.story.rests().map(p => Math.round(top + (p / len) * span));
  }
  /* scroll ↔ story position */
  function storyMap() {
    const ch = $('.choose'), pin = ch && ch.firstElementChild; if (!pin || !ch.offsetHeight) return null;
    const header = $('.header').offsetHeight, top = ch.getBoundingClientRect().top + scrollY - header, span = ch.offsetHeight - pin.offsetHeight, len = ST.story.length(pin);
    return { pin, toP: y => (y - top) / span * len, toY: P => top + P / len * span };
  }
  /* the opening film plays step by step: a short scroll starts the next step, it plays to its end by itself
     (scrolling on meanwhile only makes it faster), then waits for the next scroll. Durations: story.stepMs.film */
  ST.stepRegion({
    enabled: () => on && !map.expanded && !AUTO,
    positions: storySteps,
    ms: () => MS().film,
    hold: true,
    /* from anywhere above, one scroll glides the page to the opening (however fast or often the visitor scrolls);
       once it is in place, its first animation plays */
    approach: true,
    arrive: () => {
      const sm = storyMap(), film = sm && sm.pin._film;
      if (!film || !film.arrive) return null;
      const d = film.arrive(), y0 = sm.toY(0); if (!d) return null;
      return { y: () => y0, done: d.done, hurry: d.hurry, reverse: d.reverse };
    },
    /* the film plays the step (js/bridge.js) and the page scrolls along with it; scrolling the other way while it
       plays turns it around at once, back to the step it came from (or on to the next one) */
    play: (fromY, toY) => {
      const sm = storyMap(), film = sm && sm.pin._film;
      if (!film || !film.playTo(sm.toP(toY))) return null;
      return {
        y: () => sm.toY(film.P()), done: () => !film.busy(), hurry: () => film.hurry(),
        reverse: dir => {
          const P = film.P(), rs = ST.story.rests();
          const t = dir < 0 ? [...rs].reverse().find(r => r < P - 1e-3) : rs.find(r => r > P + 1e-3);
          if (t != null) film.playTo(t);
        }
      };
    }
  });
  const ending = ST.stepRegion({
    layoutShift: 0,
    enabled: () => on && !map.expanded && !!outro && !!outro.firstElementChild,
    positions: () => {
      const header = $('.header').offsetHeight, top = outro.getBoundingClientRect().top + scrollY - header, span = outro.offsetHeight - outro.firstElementChild.offsetHeight;
      return [.05, .75].map(q => Math.round(top + q * span));
    },
    smoothEntry: AUTO,
    ms: () => MS().ending,
    holdEnd: true   /* the ecosystem is the last screen: scrolling on does not push it up under the header */
  });
  /* "Skip the intro": straight to the end of the opening film (the chip map and the two ways) */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.story-skip.is-2d'); if (!b || !on) return;
    e.preventDefault();
    if (AUTO) { opGo(LASTK, true); return; }
    const sm = storyMap(); if (!sm) return;
    if (ST.stepCancel) ST.stepCancel();
    if (ST.releaseHold) ST.releaseHold();
    if (sm.pin._film) sm.pin._film.stop();
    scrollTo({ top: Math.round(sm.toY(ST.story.length(sm.pin))), behavior: 'instant' });
  });
  function deskLabels() {
    const d = $('.map-dock'); if (!d || !d.querySelector('.dock-x')) return;
    d.querySelector('.dock-x').setAttribute('aria-label', ST.text('mapHide'));
    d.querySelector('.dock-oval').setAttribute('aria-label', ST.text('mapShow'));
    d.querySelector('.do-t').textContent = ST.text('chipMap');
    d.setAttribute('aria-label', ST.text('mapOpenMini'));
  }
  R.init = function () {
    main = $('#read-sections'); intro = $('#read-intro'); outro = $('#read-outro');
    map = new ST.ChipMap($('#chipmap'), { onSelect: path => { if (map.expanded) map.setExpanded(false); if (MENU_ON) chipGo(path); else R.go(path); } });
    R.map = map;
    const setExpanded = map.setExpanded.bind(map);
    map.setExpanded = on => {
      $('.map-dock')._flight?.cancel();
      setExpanded(on);
      if (!on) map.viewport.blur();
      requestAnimationFrame(placeDock);
    };
    /* phones: the strip and the badge */
    const dockEl = $('.map-dock');
    dockEl.insertAdjacentHTML('beforeend', `<div class="dock-strip" aria-hidden="true"><span class="ds-k"></span><b class="ds-t"></b></div>
      <button type="button" class="dock-min" data-ui-label="mapMinimize" aria-label="Minimise">_</button>
      <div class="dock-cap" aria-hidden="true"><i></i><span class="dc-t"></span><em>⤢</em></div>
      <button type="button" class="dock-x" aria-label="">×</button>
      <button type="button" class="dock-oval" aria-label=""><span class="do-chip" aria-hidden="true"></span><span class="do-t"></span></button>`);
    deskLabels();
    /* desktop: drag the card (it settles in the nearest corner), click it to open the map, × makes it an oval */
    dockEl.addEventListener('pointerdown', e => {
      /* the oval (the smallest): dragged from anywhere on it, a click opens the card again */
      const ov = dockEl.classList.contains('is-oval');
      if ((!dockEl.classList.contains('is-mini') && !ov) || e.button !== 0 || e.target.closest('.dock-x')) return;
      /* with pages, the small card is a map too: a module or a part opens its page here, without the big map;
         the card is moved, or opened big, from its frame around the chip */
      if (MENU_ON && !ov && e.target.closest('.cm-viewport, .cm-top-ui, .cm-controls')) return;   /* inside the chip: drag moves the map, a click opens */
      const r = dockEl.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, l0: r.left, t0: r.top, l: r.left, t: r.top, moved: false, id: e.pointerId, ov };
      dockEl.setPointerCapture(e.pointerId);
    });
    dockEl.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true; drag.l = drag.l0 + dx; drag.t = drag.t0 + dy; anim = null;
      dockEl.classList.add('is-drag'); placeDock();
    });
    const dragEnd = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null; dockEl.classList.remove('is-drag');
      if (!d.moved) { if (e.type === 'pointerup') { if (d.ov) setOval(false); else map.setExpanded(true); } return; }
      dockEl._dragged = performance.now();
      const cx = d.l + (d.ov ? OVAL_W : MINI_W) / 2, cy = d.t + (d.ov ? OVAL_H : MINI_H) / 2;
      corner = (cy < innerHeight / 2 ? 't' : 'b') + (cx < innerWidth / 2 ? 'l' : 'r');
      try { localStorage.setItem('st-map-corner', corner); } catch (e2) {}
      if (cur && !ST.state.reduced) anim = { from: { ...cur }, start: performance.now() };
      placeDock();
    };
    dockEl.addEventListener('pointerup', dragEnd); dockEl.addEventListener('pointercancel', dragEnd);
    dockEl.addEventListener('keydown', e => { if (dockEl.matches('.is-mini,.is-badge') && e.target === dockEl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); map.setExpanded(true); } });
    dockEl.querySelector('.dock-x').addEventListener('click', e => { e.stopPropagation(); setOval(true); });
    dockEl.querySelector('.dock-oval').addEventListener('click', e => { e.stopPropagation(); if (dockEl._dragged && performance.now() - dockEl._dragged < 400) return; setOval(false); });
    let lastTap = 0, tapT = 0;
    dockEl.addEventListener('click', e => {
      const badge = dockEl.classList.contains('is-badge'), strip = dockEl.classList.contains('is-strip');
      if (!badge && !strip) return;
      e.preventDefault(); e.stopPropagation();
      if (MENU_ON && subIsOpen()) { map.setExpanded(true); return; }
      if (e.target.closest('.dock-min')) { setMini('badge'); return; }
      if (strip) { map.setExpanded(true); return; }
      /* badge: one tap opens the full map, a double tap brings the strip back */
      const now = performance.now();
      if (now - lastTap < 320) { clearTimeout(tapT); lastTap = 0; setMini('strip'); return; }
      lastTap = now; tapT = setTimeout(() => { if (dockEl.classList.contains('is-badge')) map.setExpanded(true); }, 320);
    }, true);
    // Core applies the language immediately after init, rendering the page once.
    mapClass(); narrow.addEventListener('change', () => { mapClass(); if (on) { measure(); readScroll(); placeDock(); } });
    /* the sections' own clicks and hovers: on the main page, and in a page where a section is shown (the menu layout) */
    const onRoot = (type, fn) => document.addEventListener(type, e => { if (e.target.closest && e.target.closest('#read-sections, .secpage, .pgbody')) fn(e); });
    /* Events: pointing at a kind of event shows only its examples */
    onRoot('mouseover', e => {
      const ev2 = e.target.closest('.ev2'); if (!ev2) return;
      const k = e.target.closest('.ev2-kind'); if (k) evKind(ev2, k.dataset.kind); else if (!e.target.closest('.ev2-ring')) evKind(ev2, '');
    });
    onRoot('submit', e => { const f = e.target.closest('.wl'); if (f) { e.preventDefault(); joinSend(f); } });
    /* People behind SemiTec: pointing at a ring or its name lights both */
    onRoot('mouseover', e => {
      const box = (e.target.closest('.sec') || main).querySelector('.cm-rings'); if (!box) return;
      const t = e.target.closest('[data-ring]'), i = t && box.contains(t) ? t.dataset.ring : '';
      if (box.dataset.hot === i) return; box.dataset.hot = i;
      box.querySelectorAll('[data-ring]').forEach(el => el.classList.toggle('is-hot', el.dataset.ring === i));
    });
    /* Community: pointing at a group brightens its line to SemiTec */
    onRoot('mouseover', e => {
      const net = (e.target.closest('.sec') || main).querySelector('.cm-net'); if (!net) return;
      const cg = e.target.closest('.cm-g'), i = cg && net.contains(cg) ? cg.dataset.i : null;
      if (net.dataset.hot === (i || '')) return; net.dataset.hot = i || '';
      net.querySelectorAll('.cm-ln, .cm-g').forEach(el => el.classList.toggle('is-hot', el.dataset.i === i));
    });
    main.addEventListener('mouseleave', () => { const ev2 = main.querySelector('.ev2'); if (ev2) evKind(ev2, ''); });
    onRoot('focusin', e => { const k = e.target.closest('.ev2-kind'); if (k) evKind(k.closest('.ev2'), k.dataset.kind); });
    addEventListener('scroll', readScroll, { passive: true });
    let rt; addEventListener('resize', () => {
      dieFlight?.cancel();
      if (on) { ST.eco.layout(); placeDock(); }
      clearTimeout(rt);
      rt = setTimeout(() => {
        if (!on) return;
        measure(); readScroll(); placeDock();
        placeGroupPreview(sub.el?.querySelector('.og-layout'));
        syncVolunteerRail(sub.el?.querySelector('.exn-g'));
        syncSeriesRail(sub.el?.querySelector('.pe-series-rail'));
      }, 80);
    });
    // A late font swap can change the height of the hero by several lines.
    // Keep the story aligned only while the reader is still at its anchor.
    if (AUTO && 'ResizeObserver' in window) new ResizeObserver(() => {
      if (op.arrivalFrame || op.arrivedY == null || Math.abs(scrollY - op.arrivedY) > 2) return;
      const a = opAt();
      if (a && Math.abs(a.top) > 1) {
        scrollTo({ top: a.y, behavior: 'instant' });
        op.arrivedY = scrollY;
      }
    }).observe(intro);
    // Late event rows, metrics and web fonts can move the ending while
    // the reader is already there. Preserve its position relative to the
    // viewport, including when the gesture is still in progress.
    if (AUTO && 'ResizeObserver' in window) {
      let previous;
      const layout = new ResizeObserver(() => {
        const top = ending.positions()[0];
        const before = previous;
        previous = top;
        if (before == null || before === top || !on || subIsOpen() || map.expanded) return;
        if (scrollY < before - innerHeight * 1.1 || scrollY < innerHeight) return;
        ending.layoutShift += top - before;
        scrollTo({ top: scrollY + top - before, behavior: 'instant' });
        measure();
      });
      layout.observe(intro);
      layout.observe(main);
    }
    document.fonts && document.fonts.ready.then(() => { if (on) { measure(); readScroll(); } });
    outro.addEventListener('click', e => { if (e.target.closest('[data-top]')) { e.preventDefault(); scrollTo({ top: 0, behavior: ST.state.reduced ? 'instant' : 'smooth' }); history.replaceState(null, '', '#overview'); } });
    intro.addEventListener('click', e => { const m = e.target.closest('[data-media]'); if (m) ST.openMedia(m.dataset.media, m.dataset.mediaTitle); });
    onRoot('click', e => {
      const head = e.target.closest('.pc-head');
      const nb = e.target.closest('[data-news]');
      if (nb) { drawerOpen({ kind: 'news', idx: +nb.dataset.news }); return; }
      const xo = e.target.closest('[data-ex-open]');
      if (xo) { drawerOpen({ kind: 'example', idx: +xo.dataset.exOpen }); return; }
      const eo = e.target.closest('[data-ev-open]');
      if (eo) { const [kind, k] = eo.dataset.evOpen.split(':'); drawerOpen({ kind: 'event', when: kind, idx: +k }); return; }
      const sc = e.target.closest('.pc-show-card');
      if (sc && !e.target.closest('.psc-links a')) { drawerOpen({ kind: 'card', key: sc.closest('.pc-show').dataset.showKey, idx: +sc.dataset.show }); return; }
      const kb = e.target.closest('.ev2-kind');
      if (kb) { evKind(kb.closest('.ev2'), kb.closest('.ev2').dataset.kind === kb.dataset.kind ? '' : kb.dataset.kind); return; }
      const pk = e.target.closest('.sy-pill');
      if (pk) { symbolFocus(+pk.dataset.k); return; }
      if (e.target.closest('.sy-replay')) { symbolReplay(); return; }
      const cv = e.target.closest('.sy-canvas');
      if (cv && SY.art) { const r = cv.getBoundingClientRect(), k = SY.art.peakAt(e.clientX - r.left, e.clientY - r.top); if (k >= 0) symbolFocus(k); return; }
      if (e.target.closest('.pr-watch')) return;   /* the presentation opens through [data-deck] */
      const row = e.target.closest('[data-open-path]');
      if (row) { drawerOpen({ kind: 'path', path: row.dataset.openPath.split('/') }); return; }
      if (head) { const card = head.closest('.path-card'); setCard(card.dataset.path.split('/'), !card.classList.contains('is-open')); return; }
      const m = e.target.closest('[data-media]'); if (m) ST.openMedia(m.dataset.media, m.dataset.mediaTitle);
      const gb = e.target.closest('[data-give]');
      if (gb) { giveMode = gb.dataset.give; const panel = gb.closest('.give-panel'); panel.dataset.modeGive = giveMode; panel.querySelectorAll('[data-give]').forEach(b => b.setAttribute('aria-pressed', String(b === gb))); }
    });
    addEventListener('hashchange', () => {
      if (!on || ST.state.switching) return;
      if (sub.skipHash === location.hash) { sub.skipHash = null; return; } // popstate already restored the page and its controls
      const j = joinOf(location.hash); if (j) { ST.joinOpen(j.as, 'replace', j.groupId, j); return; }
      const g = giveOf(location.hash); if (g) { ST.giveOpen(g, 'replace'); return; }
      const ev = evOf(location.hash); if (ev) { ST.evOpen(ev, 'replace'); return; }
      const gv = govOf(location.hash); if (gv) { ST.govOpen(gv, 'replace'); return; }
      const p = ST.readHash(); if (!subQuietHash(p)) scrollToPath(p);
    });
  };
  /* where each step of the ending sits in its pinned scroll (used when switching views inside the ending) */
  const END_AT = [0, .05, .05, .05, .75];
  function scrollToEnd(stage) {
    const r = outro.getBoundingClientRect(), header = $('.header').offsetHeight;
    const stageH = outro.firstElementChild ? outro.firstElementChild.offsetHeight : innerHeight;
    scrollTo({ top: Math.round(r.top + scrollY - header + END_AT[stage] * (r.height - stageH)), behavior: 'instant' });
  }
  R.currentEnd = () => (state === 'left' ? endStage : 0);
  R.enter = function (path, from, end) {
    on = true;
    measure();
    if (end) { anim = null; dieFlight?.cancel(); ST.eco.snap(); scrollToEnd(end); }
    else if (path[0] === 'overview' && from === '3d' && ST.state.storyP != null) scrollToStory(ST.state.storyP);
    else scrollToPath(path, true);
    measure(); readScroll();
    snap = true; smooth = target; reveal(); map.resize(); map.setScroll(chipP()); reveal(); snap = false;
    /* an address of the join form (#join/<choice>): the page goes to Get involved and the form opens over it */
    const j = joinOf(location.hash);
    if (j) { scrollToPath(['support'], true); measure(); readScroll(); ST.joinOpen(j.as, 'load', j.groupId, j); }
    const g = !j && giveOf(location.hash);
    if (g) { scrollToPath(['donate'], true); measure(); readScroll(); ST.giveOpen(g, 'load'); }
    const ev = !j && !g && evOf(location.hash);                       // an event's address: the page opens over Events
    if (ev && (!MENU_ON || path[0] !== '@events')) { scrollToPath(['events'], true); measure(); readScroll(); ST.evOpen(ev, 'load'); }
    const gv = !j && !g && !ev && path[0] !== '@about' && govOf(location.hash);
    if (gv) { scrollToPath(['purpose'], true); measure(); readScroll(); ST.govOpen(gv, 'load'); }
  };
  /* a new language or the ERP's answer draws the page again and moves what lies under an open sub-page: keep its own section under it */
  R.afterRedraw = function () {
    if (!on || !sub.stack.length) return;
    const top = sub.stack[sub.stack.length - 1];
    const pathData = top.kind === 'path' && (['initiatives', 'impact'].includes(top.path[0]) ||
      ['governance', 'expertise', 'volunteers'].includes(top.path[1]));
    if (isEvE(top) || isJoin(top) || isGovE(top) || isGroupsPage(top) || isGive(top) ||
        (isSecE(top) && top.sid === 'events') || pathData) {
      const y = sub.el.scrollTop, focus = document.activeElement, groupId = focus?.dataset.groupPreview;
      const railScroll = sub.el.querySelector('.exn-g')?.scrollLeft;
      subRender(false);
      sub.el.scrollTop = y;
      const rail = sub.el.querySelector('.exn-g');
      if (rail && railScroll !== undefined) rail.scrollLeft = railScroll;
      if (groupId) [...sub.el.querySelectorAll('[data-group-preview]')].find(button => button.dataset.groupPreview === groupId)?.focus({ preventScroll: true });
      if (focus?.matches('[data-upcoming-search], [data-upcoming-filter]')) {
        const field = sub.el.querySelector(focus.hasAttribute('data-upcoming-search') ? '[data-upcoming-search]' : '[data-upcoming-filter]');
        field?.focus({ preventScroll: true });
        if (field && field.type === 'search') field.setSelectionRange(focus.selectionStart, focus.selectionEnd);
      }
    }
    const r = ST.resolve([subSecOf(sub.stack[sub.stack.length - 1])]); if (!r) return;
    measure(); scrollTo({ top: r.index === 0 ? 0 : Math.max(0, tops[r.index] - $('.header').offsetHeight - 8), behavior: 'instant' }); readScroll();
  };
  R.afterEnter = function (from) {
    const root = document.documentElement;
    root.classList.remove('intro-read', 'from-travel'); void root.offsetWidth;
    root.classList.add(from === '3d' ? 'from-travel' : 'intro-read');
    setTimeout(() => root.classList.remove('intro-read', 'from-travel'), 1600);
    if (from === '3d' && !endStage) { map.surface(index); map.rise(); }
    wake();
  };
  R.beforeLeave = function () {
    if (dockShown < .5 || endStage) return Promise.resolve();   /* map not on screen, or in the ending: just cross-fade */
    if (map.expanded) { map.expanded = false; map.frame.classList.remove('is-expanded'); document.documentElement.classList.remove('map-expanded'); map.resize(); }
    return map.dive(Math.max(0, index));
  };
  R.leave = function () { drawerClose(true); subClose(true); on = false; cancelAnimationFrame(raf); raf = 0; };
  R.currentPath = function () {
    if (openPath && drawer.el && drawer.el.classList.contains('is-open')) return [...openPath];
    const top = subIsOpen() && sub.stack.at(-1);
    if (isEditorial(top)) return ST.editorialHash(top).slice(1).split('/').map((part, i) => i ? decodeURIComponent(part) : '@' + part);
    if (openPath && subIsOpen()) return [...openPath];
    return [sections[Math.max(0, index)].id];
  };
  R.go = function (path) {
    if (ST.releaseHold) ST.releaseHold();
    const h = ST.pageHash(path); history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
    scrollToPath(path, false);
  };
  R.openMap = () => map.setExpanded(true);
  R.refreshData = function () {
    // Update only the data consumers. Keep the hero, running film, map camera,
    // contact letter, editorial filters and report drafts mounted.
    const events = main.querySelector('#events .evx');
    if (events) events.outerHTML = eventsPanel();
    const impact = main.querySelector('#impact .about-x');
    if (impact) {
      impact.querySelector('.impact-results')?.remove();
      impact.insertAdjacentHTML('beforeend', impactResultsHTML());
    }
    const letter = main.querySelector('.wl');
    if (letter) {
      const send = letter.querySelector('.jn-send');
      if (send && !letter.classList.contains('is-sent')) send.disabled = !ST.erp.ok;
      if (ST.erp.ok) letter.querySelector('.jn-note')?.remove();
    }
    // Observe only new rows, without restarting the directions animation.
    main.querySelectorAll('#events .evx, #events .evx .xs-rv, .impact-results').forEach(row => {
      if (rowIO) rowIO.observe(row); else row.classList.add('is-in');
    });
    map.text(true);
    // Only the Events panel has a data-driven menu preview.
    if (MENU_ON) {
      const item = MENU().find(item => item.slug === 'events');
      const panel = $('.topnav [data-pg="events"] .tn-panel');
      if (item && panel) panel.outerHTML = tnPanel(item);
    }
    if (on) { measure(); readScroll(); R.afterRedraw(); }
  };
  R.onLanguage = function () {
    if (!main) return;
    // Keep the timeline, speed and pause state on a language switch.
    const oldPin = AUTO && opPin(), film = oldPin?._film;
    const anchor = film && opAt();
    const wasAligned = anchor && (Math.abs(anchor.top) <= 3 || Math.abs(scrollY - op.arrivedY) <= 2);
    render(); map.text();
    if (film) {
      const pin = opPin();
      pin.querySelector('.fab-film').replaceWith(oldPin.querySelector('.fab-film'));
      pin._film = film;
      if (wasAligned) { scrollTo({ top: opAt().y, behavior: 'instant' }); op.arrivedY = scrollY; }
    }
    deskLabels();
    if (on) { measure(); readScroll(); reveal(); }
  };
})();
