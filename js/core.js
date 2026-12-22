/* ==========================================================================
   Core — what both views share.
   • one content tree (content.js → SITE_CONTENT)
   • one header, one bottom section bar, one language, one "where am I" (path)
   • the mode switch and the transition between the two views
   Each view registers itself in ST.modes['2d'] / ST.modes['3d'] with:
     init()             once, at load
     enter(path, from)  show this view at `path` (synchronous; runs inside the view transition)
     leave()            stop work, hide
     beforeLeave(to)    optional Promise: an exit animation before the switch (dive / rise)
     afterEnter(from)   optional: the arrival animation after the switch
     currentPath()      e.g. ['events'] or ['events','upcoming']
     go(path)           navigate inside this view
     onLanguage(lang)   re-render text
     openMap()          header "Explore sections" button
   ========================================================================== */
(function () {
  const ST = window.ST = window.ST || {};
  const root = document.documentElement;
  const sections = SITE_CONTENT.sections;
  const LAST = sections.length - 1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  history.scrollRestoration = 'manual';

  const state = ST.state = {
    lang: 'en',
    mode: root.dataset.mode === '3d' ? '3d' : '2d',
    index: 0,
    path: ['overview'],
    reduced: reduced.matches,
    switching: false
  };
  ST.modes = ST.modes || {};

  /* ---------- small helpers shared by every file ---------- */
  ST.pick = v => Array.isArray(v) ? v[state.lang === 'hy' ? 1 : 0] : (v ?? '');
  ST.text = key => ST.pick(SITE_CONTENT.ui[key]).replace('{currentYear}', new Date().getFullYear());
  ST.pad = n => String(n).padStart(2, '0');
  ST.clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  ST.lerp = (a, b, t) => a + (b - a) * t;
  ST.smoothstep = t => t * t * (3 - 2 * t);
  ST.easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  ST.easeOut = t => 1 - Math.pow(1 - t, 3);
  /* hold near each stop, travel between them */
  ST.dwell = (t, hold = .18) => ST.smoothstep(ST.clamp((t - hold) / (1 - 2 * hold)));
  ST.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  ST.resolve = path => {
    const index = sections.findIndex(s => s.id === path[0]);
    if (index < 0) return null;
    let node = sections[index];
    for (const id of path.slice(1)) { node = (node.children || []).find(c => c.id === id); if (!node) return null; }
    return { index, node, path: [...path] };
  };
  /* section/card: a card on a section's main road (About) */
  ST.isShowcase = p => { const sec = p.length === 2 && sections.find(s => s.id === p[0]); return !!sec && [...(sec.showcase || []), ...(sec.cells || [])].some(c => c.id === p[1]); };
  /* the layout: pages with a menu (default), or ?layout=classic for the one long page; remembered in this browser */
  ST.menuLayout = (() => {
    const q = new URLSearchParams(location.search).get('layout');
    try { if (q) localStorage.setItem('st-layout', q); return (q || localStorage.getItem('st-layout')) !== 'classic'; } catch (e) { return q !== 'classic'; }
  })();
  ST.readHash = () => {
    try { const aliases = { hero: 'overview', about: 'purpose', ecosystem: 'focus', directions: 'initiatives', participate: 'support', partnerships: 'support/partner', 'support-us': 'donate', future: 'impact', contact: 'support/contact', 'interactive-lab': 'initiatives/academy', 'initiatives/interactive-lab': 'initiatives/academy', 'initiatives/library': 'initiatives/academy', audiences: 'people', 'initiatives/mentorship': 'initiatives/projects', 'initiatives/challenges': 'initiatives/projects' }; const hash = decodeURIComponent(location.hash.slice(1)); const raw = hash.split('/').filter(Boolean), pa = ST.pageAlias ? ST.pageAlias(raw) : raw; const p = pa !== raw ? pa : (aliases[hash] || (hash === 'get-involved' ? 'support' : hash)).split('/').filter(Boolean); return (p[0] && p[0][0] === '@') || ST.resolve(p) || ST.isShowcase(p) ? p : ['overview']; }
    catch (e) { return ['overview']; }
  };
  /* a tiny tween helper: ST.tween(ms, t => …) → Promise */
  ST.tween = (ms, step, ease = ST.easeInOut) => new Promise(resolve => {
    if (state.reduced || ms <= 0) { step(1); resolve(); return; }
    const start = performance.now();
    const f = now => { const t = ST.clamp((now - start) / ms); step(ease(t)); if (t < 1) requestAnimationFrame(f); else resolve(); };
    requestAnimationFrame(f);
  });

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  /* ---------- where we are (views call this) ---------- */
  ST.report = function (index, path) {
    const changed = index !== state.index;
    if (changed && state.ready && ST.sound) ST.sound.tick();
    state.index = index; if (path) state.path = [...path];
    $$('.chapter-nav #chapter-links a').forEach(a => { if (+a.dataset.index === index) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    const start = $('.start-link'); if (index === 0) start.setAttribute('aria-current', 'location'); else start.removeAttribute('aria-current');
    $('#nav-count').textContent = `${ST.pad(index)} / ${ST.pad(LAST)}`;
    const cur = $('#chapter-links [aria-current]'), links = $('#chapter-links');
    if (changed && cur && links.scrollWidth > links.clientWidth) links.scrollTo({ left: cur.offsetLeft - links.offsetLeft - 18, behavior: state.reduced ? 'instant' : 'smooth' });
  };
  ST.progress = f => { $('#progress-bar').style.transform = `scaleX(${ST.clamp(f)})`; };
  ST.go = path => { const m = ST.modes[state.mode]; if (m && m.go) m.go(path); };
  /* the image dialog is shared by both views */
  ST.openMedia = (id, title) => {
    const data = SITE_CONTENT.media[id]; if (!data) return;
    const img = $('#media-large'); img.src = data.src; img.alt = ST.pick(data.alt);
    $('#media-title').textContent = title || ST.pick(data.title);
    $('#media-caption').textContent = ST.pick(data.caption);
    $('#media-dialog').showModal();
  };

  /* ---------- events and memory (shared by both views) ----------
     Upcoming = date today or later. Past events are "written" into memory, oldest first,
     each cell addressed by year.month. ?today=YYYY-MM-DD in the URL previews another day. */
  ST.today = (() => {
    const q = new URLSearchParams(location.search).get('today');
    const d = q ? new Date(q + 'T00:00:00') : new Date(); if (isNaN(d)) return new Date();
    d.setHours(0, 0, 0, 0); return d;
  })();
  ST.events = () => {
    const rows = SITE_CONTENT.events || [];
    const all = rows.filter(e => e.date).map(e => ({ ...e, when: new Date(e.date + 'T12:00:00'), until: new Date((e.dateEnd || e.date) + 'T12:00:00') }))
      .filter(e => !isNaN(e.when)).sort((a, b) => a.when - b.when);
    /* an event of several days stays upcoming until its last day */
    const planned = rows.filter(e => !e.date && e.year >= ST.today.getFullYear()).sort((a, b) => a.year - b.year);
    return { upcoming: all.filter(e => e.until >= ST.today), past: all.filter(e => e.until < ST.today).reverse(), planned };
  };
  /* Focus Areas: upcoming events of the types a path lists in `eventTypes` (directions 4 and 5) */
  ST.pathEvents = node => {
    const types = (node.eventTypes || []).map(t => typeof t === 'string' ? t : t.type);
    return types.length ? ST.events().upcoming.filter(e => types.includes(e.type)).slice(0, 3) : null;
  };
  ST.pathEventsHTML = node => {
    const list = ST.pathEvents(node); if (!list) return '';
    return `<div class="path-events"><p class="pe-label">${ST.esc(ST.text('evOfPath'))}</p>${list.length
      ? `<ul>${list.map(e => `<li><time>${ST.esc(ST.fmtDate(e.when))}</time><span>${ST.esc(ST.pick(e.title))}${e.place ? ` · ${ST.esc(ST.pick(e.place))}` : ''}</span></li>`).join('')}</ul>`
      : `<p class="pe-none">${ST.esc(ST.text('evNoneYet'))}</p>`}</div>`;
  };

  /* The expo presentation (expo/), shown in a window: a path with `deck` plays its chapter,
     a section with deck "all" plays the whole story. */
  ST.deckHTML = node => node && node.deck
    ? `<button type="button" class="deck-btn" data-deck="${ST.esc(node.deck)}"><span class="deck-play" aria-hidden="true"></span><span>${ST.esc(ST.text(node.deck === 'all' ? 'deckFull' : 'deckWatch'))}</span></button>` : '';
  (() => {
    let dialog = null, frame = null;
    function open(chapter) {
      if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.className = 'deck-dialog';
        dialog.innerHTML = '<button type="button" class="deck-close">×</button><div class="deck-frame"><iframe allow="fullscreen" allowfullscreen></iframe></div><p class="deck-hint"></p>';
        document.body.append(dialog);
        frame = dialog.querySelector('iframe');
        dialog.querySelector('.deck-close').addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
        dialog.addEventListener('close', () => { frame.src = 'about:blank'; });
      }
      dialog.querySelector('.deck-close').setAttribute('aria-label', ST.text('deckClose'));
      dialog.querySelector('.deck-hint').textContent = ST.text('deckHint');
      frame.title = ST.text('deckWatch');
      const q = new URLSearchParams({ embed: '1', autoplay: '1', lang: state.lang });
      if (chapter !== 'all') q.set('chapter', chapter);
      frame.src = 'expo/index.html?' + q;
      dialog.showModal();
      setTimeout(() => frame.focus(), 300);
    }
    window.addEventListener('message', e => { if (dialog && dialog.open && e.data && e.data.expo === 'close') dialog.close(); });
    document.addEventListener('keydown', e => { const b = e.target.closest && e.target.closest('[data-deck][role="button"]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); open(b.dataset.deck); } }, true);
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-deck]');
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      open(b.dataset.deck);
    }, true);
  })();

  /* News: newest first; a date may be a day (YYYY-MM-DD) or only a month (YYYY-MM) */
  ST.news = () => (SITE_CONTENT.news || []).map(n => ({ ...n, when: new Date((n.date.length === 7 ? n.date + '-01' : n.date) + 'T12:00:00'), monthOnly: n.date.length === 7 }))
    .filter(n => !isNaN(n.when)).sort((a, b) => b.when - a.when);
  ST.fmtNewsDate = n => n.monthOnly ? new Intl.DateTimeFormat(state.lang === 'hy' ? 'hy-AM' : 'en-GB', { month: 'long', year: 'numeric' }).format(n.when) : ST.fmtDate(n.when);
  /* a news item or an event as a card that opens large (the same window as the other cards) */
  ST.newsCard = n => ({ id: n.id, title: n.title, intro: [ST.fmtNewsDate(n), ST.fmtNewsDate(n)], details: n.text || [], items: [], links: n.links || [], media: n.media, gallery: [n.media] });
  ST.eventCard = e => {
    const t = (SITE_CONTENT.eventTypes || {})[e.type] || {}, media = e.media || t.media;
    return { id: e.id, title: e.title, intro: [`${ST.fmtDate(e.when)} · ${ST.pick(e.place || '')}`, `${ST.fmtDate(e.when)} · ${ST.pick(e.place || '')}`], details: [e.text || e.recap || ['', '']].filter(Boolean), items: [], links: e.link ? [e.link] : [], media, gallery: e.photos || [media] };
  };
  ST.fmtDate = d => new Intl.DateTimeFormat(state.lang === 'hy' ? 'hy-AM' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  ST.address = d => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
  /* Memory banks: gallery (past events), projects, reports … one per section (SITE_CONTENT.memoryBanks).
     An item is "written" once its date has passed; cells are addressed year.month, oldest first. */
  ST.banks = () => SITE_CONTENT.memoryBanks || [];
  ST.bank = id => ST.banks().find(b => b.id === id) || ST.banks()[0];
  ST.bankFor = sectionId => ST.banks().find(b => b.section === sectionId);
  ST.memoryItems = bankId => {
    const bank = ST.bank(bankId); if (!bank) return [];
    if (bank.source === 'events') return ST.events().past.map(e => ({ ...e, summary: e.recap }));
    return (SITE_CONTENT.memory || []).filter(m => m.bank === bank.id)
      .map(m => ({ ...m, when: new Date(m.date + 'T12:00:00') }))
      .filter(m => !isNaN(m.when) && m.when < ST.today).sort((x, y) => x.when - y.when);
  };
  ST.memoryGridHTML = (bankId = 'gallery') => {
    const bank = ST.bank(bankId), items = ST.memoryItems(bank.id), size = Math.max(16, Math.ceil((items.length + 1) / 4) * 4);
    let html = '';
    for (let k = 0; k < size; k++) {
      const e = items[k];
      html += e
        ? `<button type="button" class="mem-cell is-on" data-mem="${bank.id}:${e.id}"><span class="mem-addr">${ST.address(e.when)}</span><span class="mem-title">${ST.esc(ST.pick(e.title))}</span></button>`
        : `<span class="mem-cell" title="${ST.esc(ST.text('memoryEmpty'))}"><span class="mem-addr">${k === items.length ? '▸' : '—'}</span></span>`;
    }
    const none = items.length ? '' : `<p class="mem-none">${ST.esc(ST.text('noProjects'))}</p>`;
    return `${none}<div class="mem-grid" data-bank-color="${bank.color || 'gold'}">${html}</div>`;
  };
  /* the memory view: one bank at a time, with a switch between banks */
  /* A product card opened large (both views): pick any slide (details, then each picture); links always shown */
  ST.openShowcase = (item, k = 0, n = 1) => {
    let dlg = document.querySelector('#show-dialog');
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'show-dialog'; dlg.className = 'show-dialog';
      document.body.append(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.sd-close,[data-inner]')) dlg.close(); });
      /* swipe left / right between slides on touch screens */
      let sx = null, sy = 0;
      dlg.addEventListener('touchstart', e => { if (!e.target.closest('.sd-view')) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
      dlg.addEventListener('touchend', e => {
        if (sx == null) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) dlg._go(dlg._cur + (dx < 0 ? 1 : -1));
      }, { passive: true });
      dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); dlg._go(dlg._cur + (e.key === 'ArrowRight' ? 1 : -1)); } });
    }
    const esc = ST.esc, P = ST.pick;
    const pics = (item.gallery || (item.media ? [item.media] : [])).map(id => [id, SITE_CONTENT.media[id]]).filter(x => x[1]);
    const slides = [`<div class="sd-slide sd-text"><p class="sd-lead">${esc(P(item.intro))}</p>${(item.details || []).map(t => `<p>${esc(P(t))}</p>`).join('')}${(item.items || []).length ? `<ul>${item.items.map(t => `<li>${esc(P(t))}</li>`).join('')}</ul>` : ''}</div>`,
      ...pics.map(([, m]) => `<figure class="sd-slide sd-pic"><img src="${esc(m.src)}" alt="${esc(P(m.alt))}"><figcaption><strong>${esc(P(m.title))}</strong>${m.caption ? ` · ${esc(P(m.caption))}` : ''}</figcaption></figure>`)];
    const tabs = [ST.text('showDetails'), ...pics.map(([, m]) => P(m.title))];
    dlg.innerHTML = `<div class="sd-box"><header class="sd-head"><span class="sd-kicker">${String(k + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}</span><h2>${esc(P(item.title))}</h2><button type="button" class="sd-close" aria-label="${esc(ST.text('close'))}">×</button></header>
      <nav class="sd-tabs" role="tablist">${tabs.map((t, i) => `<button type="button" role="tab" data-i="${i}">${esc(t)}</button>`).join('')}</nav>
      <div class="sd-view"><div class="sd-track">${slides.join('')}</div>
      <button type="button" class="sd-arrow sd-prev" aria-label="←">‹</button><button type="button" class="sd-arrow sd-next" aria-label="→">›</button></div>
      <p class="sd-links">${(item.links || []).map(l => l.href[0] === '#' ? `<a href="${esc(l.href)}" data-inner>${esc(P(l.label))} →</a>` : `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(P(l.label))} ↗</a>`).join('')}</p></div>`;
    const track = dlg.querySelector('.sd-track'), tabEls = [...dlg.querySelectorAll('.sd-tabs button')];
    dlg._go = i => { dlg._cur = (i + slides.length) % slides.length; track.style.transform = `translateX(${-dlg._cur * 100}%)`; tabEls.forEach((t, j) => { t.classList.toggle('on', j === dlg._cur); t.setAttribute('aria-selected', String(j === dlg._cur)); }); };
    tabEls.forEach(t => t.addEventListener('click', () => dlg._go(+t.dataset.i)));
    dlg.querySelector('.sd-prev').addEventListener('click', () => dlg._go(dlg._cur - 1));
    dlg.querySelector('.sd-next').addEventListener('click', () => dlg._go(dlg._cur + 1));
    dlg._go(0); if (!dlg.open) dlg.showModal();
  };
  /* a small reading window (phones, 3D): the page behind it does not scroll while it is open */
  ST.openTextSheet = (title, paragraphs) => {
    let dlg = document.querySelector('#text-sheet');
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'text-sheet'; dlg.className = 'text-sheet'; document.body.append(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.ts-close')) dlg.close(); });
    }
    dlg.innerHTML = `<div class="ts-box"><header><h2>${ST.esc(title)}</h2><button type="button" class="ts-close" aria-label="${ST.esc(ST.text('close'))}">×</button></header>
      <div class="ts-body">${(paragraphs || []).map(t => `<p>${ST.esc(ST.pick(t))}</p>`).join('')}</div></div>`;
    dlg.showModal(); dlg.querySelector('.ts-body').scrollTop = 0;
  };
  /* while any window is open, swiping outside its scrolling area does nothing (no journey behind it) */
  document.addEventListener('touchmove', e => {
    const open = document.querySelector('dialog[open]'); if (!open) return;
    if (!e.target.closest('.ts-body,.sd-slide,.sd-tabs,.route-map,#map-tree,.memory-grid,#memory-grid')) e.preventDefault();
  }, { passive: false });
  /* ---------- step-by-step scrolling (the opening story and the ending) ----------
     A region is a list of scroll positions (one per step). Inside it, one wheel gesture, swipe or key press moves
     exactly one step: the page glides to the next position while that step's animation plays, and further input is
     ignored until it has finished and the wheel has been quiet for a moment. Outside the region scrolling is normal.
     ST.stepRegion({ enabled: () => bool, positions: () => [scrollY…] (ascending), ms: (from, to) => duration,
                    play: (fromY, toY) => ({ y(), done(), hurry() }) — optional: the region plays the step itself,
                    hold: true — optional: a fling or fast swipe stops on a step instead of running through the region,
                    approach: true — optional: any downward gesture above the region glides to its first step (from
                      the top of the page too, however fast or often the visitor scrolls), and nothing else happens
                      on the way,
                    arrive: () => ({ y(), done(), hurry(), reverse(dir) }) — optional: played once the page has arrived
                      at the first step (the region's first animation); a played step may also have reverse(dir):
                      scrolling the other way turns it around at once instead of waiting for its end }) */
  const regions = [];
  let stepBusyUntil = 0, stepAnim = 0, touchY0 = null, touchDone = false;
  ST.stepRegion = r => { regions.push(r); return r; };
  ST.stepBusy = () => !!stepAnim || performance.now() < stepBusyUntil;
  /* stop a step that is playing (the visitor jumps somewhere else) */
  ST.stepCancel = () => { cancelAnimationFrame(stepAnim); stepAnim = 0; drive = null; entering = false; glideRate = 1; glideQueued = 0; };
  function regionAt(y, dir, deltaPx = 0) {
    for (const r of regions) {
      if (!r.enabled()) continue;
      const pos = r.positions(); if (!pos.length) continue;
      if (y >= pos[0] - 3 && y <= pos[pos.length - 1] + 3) return { r, pos };
      /* about to cross into the region with this gesture: stop at its first (or last) step instead */
      // See a large wheel delta before it crosses the package stop. A
      // smaller gesture still lets the reader reach the end of the letter.
      const lead = r.smoothEntry ? Math.max(innerHeight * .94, deltaPx + 24) : innerHeight * .6;
      if (dir > 0 && y < pos[0] && (r.approach || y >= pos[0] - lead)) return { r, pos, entering: pos[0] };
      if (dir < 0 && y > pos[pos.length - 1] && y < pos[pos.length - 1] + innerHeight * .6) return { r, pos, entering: pos[pos.length - 1] };
    }
    return null;
  }
  /* hurrying: a new swipe while a step plays means "faster" — the current step speeds up and the next one
     follows straight after it, also fast; the speed returns to normal once the visitor stops pushing */
  let glideRate = 1, glideQueued = 0, glideDir = 0;
  let drive = null, entering = false;
  /* input while a step plays: the same way makes it faster, the other way turns a played step around at once;
     while the page glides into a region nothing changes (the arrival always has the same, calm speed) */
  function during(dir) {
    if (entering) return;
    if (drive && dir !== glideDir && drive.reverse) { drive.reverse(dir); glideDir = dir; glideQueued = 0; return; }
    hurry(dir);
  }
  function hurry(dir) {
    if (dir !== glideDir) return;
    /* a played step (the film) gets faster, and still stops at its end: the next step waits for the next scroll */
    if (drive) { drive.hurry(); return; }
    glideRate = Math.min(4, glideRate * 1.8); glideQueued = dir;
  }
  /* the page follows a step the region plays itself ({ y(), done(), hurry(), reverse() }) */
  function follow(d) {
    drive = d; entering = false;
    const tick = () => {
      const done = drive.done();
      scrollTo({ top: Math.round(drive.y()), behavior: 'instant' });
      if (!done) { stepAnim = requestAnimationFrame(tick); return; }
      stepAnim = 0; drive = null; stepBusyUntil = performance.now() + 250; glideRate = 1;
      glideQueued = 0;
    };
    stepAnim = requestAnimationFrame(tick);
  }
  function glideTo(target, ms, r, opt = {}) {
    const from = scrollY, layoutStart = r?.layoutShift || 0; let el = 0, last = performance.now();
    glideDir = Math.sign(target - from);
    cancelAnimationFrame(stepAnim);
    /* a region can play its own step (r.play(from, to) → { y(), done(), hurry() }): the page follows it */
    const d = r && r.play ? r.play(from, target) : null;
    if (d) { follow(d); return; }
    drive = null; entering = !!opt.enter;
    const tick = now => {
      el += (now - last) * (entering ? 1 : glideRate); last = now;
      const t = state.reduced ? 1 : ST.clamp(el / ms);
      // A content resize above this step shifts both ends of its glide.
      const shift = (r?.layoutShift || 0) - layoutStart;
      let y = from + shift + (target - from) * (opt.smooth ? ST.easeOut(t) : ST.easeInOut(t));
      // A native scroll already in flight must never be pulled backward.
      if (opt.smooth) y = Math.max(scrollY, y);
      scrollTo({ top: Math.round(y), behavior: 'instant' });
      if (t < 1) { stepAnim = requestAnimationFrame(tick); return; }
      /* arrived in the region: its first animation plays (if it has one), the page stays */
      if (entering) {
        entering = false; glideQueued = 0; glideRate = 1;
        const a = opt.arrive && opt.arrive();
        if (a) { glideDir = 1; follow(a); return; }
        stepAnim = 0; stepBusyUntil = performance.now() + 350; return;
      }
      stepAnim = 0; stepBusyUntil = performance.now() + 200;
      const q = glideQueued; glideQueued = 0;
      if (q) { glideRate = Math.max(1.5, glideRate * .8); if (stepInput(q, q * innerHeight, true)) return; }
      glideRate = 1;
    };
    stepAnim = requestAnimationFrame(tick);
  }
  /* returns true when the input was taken by a region */
  /* a wheel event starts a new gesture when the wheel was quiet for a moment, or when it suddenly grows
     (a fresh swipe on top of the trackpad's fading inertia); inertia alone never starts the next step */
  let wheelLast = 0, wheelAbs = 0; ST.wheelFresh = true;
  addEventListener('wheel', e => {
    const now = performance.now(), a = Math.abs(e.deltaY);
    ST.wheelFresh = now - wheelLast > 160 || a > wheelAbs * 1.6 + 4;
    wheelLast = now; wheelAbs = a;
  }, { capture: true, passive: true });
  /* a page, a sub-page or the phone menu over the main page: the main page's steps sleep, so the wheel scrolls the page in front */
  const covered = () => { const c = document.documentElement.classList; return c.contains('sub-open') || c.contains('menu-open') || c.contains('drawer-open') || !!document.querySelector('dialog[open]'); };
  // Let long letters scroll inside the message field before the page moves.
  const scrollingField = (e, dy) => {
    const box = e.target.closest?.('textarea');
    return box && (dy > 0 ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0);
  };
  function stepInput(dir, deltaPx, fresh = true) {
    if (covered()) return false;
    if (stepAnim && entering && dir !== glideDir) { ST.stepCancel(); return false; }
    const y = scrollY, hit = regionAt(y, dir, deltaPx);
    if (!hit) return false;
    if (stepAnim) { if (fresh) during(dir); return true; }   // the current step is still playing: a new swipe speeds it up (or turns it around)
    if (performance.now() < stepBusyUntil && !fresh) { stepBusyUntil = performance.now() + 200; return true; }   // inertia of the last swipe
    if (hit.entering != null) {
      /* close to the region: take the gesture over at once and glide in, instead of letting the trackpad's
         momentum carry the page past the first step and then pulling it back */
      const d = Math.abs(hit.entering - y);
      if (hit.r.smoothEntry && dir > 0) {
        glideTo(hit.entering, ST.clamp(200 + d * .24, 220, 440), hit.r, { enter: true, smooth: true });
        return true;
      }
      glideTo(hit.entering, hit.r.approach ? Math.min(1500, Math.max(750, 500 + d * .45)) : Math.min(700, 250 + d * .6), null, { enter: !!hit.r.approach, arrive: dir > 0 && hit.r.arrive });
      return true;
    }
    const next = dir > 0 ? hit.pos.find(p => p > y + 3) : [...hit.pos].reverse().find(p => p < y - 3);
    if (next == null) return !!(dir > 0 && hit.r.holdEnd && y >= hit.pos[hit.pos.length - 1] - 3);   // leaving the region: normal scrolling again (unless it is the end of the page)
    glideTo(next, hit.r.ms(y, next), hit.r); return true;
  }
  addEventListener('wheel', e => {
    if (e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !regions.length || document.querySelector('dialog[open]')) return;
    if (Math.abs(e.deltaY) < 1 || scrollingField(e, e.deltaY)) return;
    const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (stepInput(Math.sign(px), px, ST.wheelFresh)) e.preventDefault();
  }, { passive: false });
  addEventListener('touchstart', e => { touchY0 = e.touches[0].clientY; touchDone = false; }, { passive: true });
  /* A fast swipe or fling (the phone keeps scrolling after the finger has left, and no event can stop that) must
     not carry the page through a region's steps: while the visitor is scrolling, a region with `hold` keeps the page
     on a step — it stops at the first step when the page comes in from above, at the last when it comes from below,
     and inside on the step it was on. Jumps the page makes itself (menu, links, "Skip the intro") are not held. */
  let userScroll = 0, holdY = scrollY;
  /* a phone's fling (the momentum after the finger has left) cannot be cancelled by an event, but it stops when the
     page briefly cannot scroll: without this it keeps pushing against the held step and the film jumps between frames */
  let flingStop = 0;
  const stopFling = () => {
    if (flingStop || !matchMedia('(pointer: coarse)').matches) return;
    const de = document.documentElement; de.style.overflow = 'hidden';
    flingStop = setTimeout(() => { de.style.overflow = ''; flingStop = 0; }, 80);
  };
  ST.releaseHold = () => { userScroll = 0; };   // the page is about to jump by itself (menu, links)
  ['touchmove', 'wheel'].forEach(t => addEventListener(t, () => { userScroll = performance.now(); }, { capture: true, passive: true }));
  addEventListener('touchend', () => { userScroll = performance.now(); }, { capture: true, passive: true });
  addEventListener('scroll', () => {
    const y = scrollY, prev = holdY; holdY = y;
    if (stepAnim || !userScroll || performance.now() - userScroll > 1800 || covered()) return;
    for (const r of regions) {
      if (!r.enabled()) continue;
      // A long touch fling may have started well above the ending. Stop
      // momentum as soon as the animation enters view, before the first stop.
      if (r.smoothEntry && y > prev && y > 0 && performance.now() - userScroll < 900) {
        const first = r.positions()[0];
        if (prev < first - innerHeight * .94 && y >= first - innerHeight * .94 && y < first - 3) {
          stopFling();
          stepInput(1, first - y);
          return;
        }
      }
      if (!r.hold) continue;
      const pos = r.positions(); if (!pos.length) continue;
      const a = pos[0], b = pos[pos.length - 1];
      if (!(y > a + 4 && y < b - 4)) continue;
      const at = prev <= a + 4 ? a : prev >= b - 4 ? b : pos.reduce((m, p) => Math.abs(p - prev) < Math.abs(m - prev) ? p : m, a);
      if (Math.abs(y - at) > 4) { stopFling(); scrollTo({ top: at, behavior: 'instant' }); holdY = at; userScroll = performance.now(); }   // held, and the fling stopped
      return;
    }
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (touchY0 == null || covered() || e.defaultPrevented || e.touches.length !== 1) return;
    const dy = touchY0 - e.touches[0].clientY, inside = regionAt(scrollY, Math.sign(dy) || 1);
    if (!inside) return;
    if (inside.r.smoothEntry && (!e.cancelable || scrollingField(e, dy))) return;
    if (touchDone) { e.preventDefault(); return; }
    if (stepAnim) { e.preventDefault(); if (Math.abs(dy) > 28) { touchDone = true; during(Math.sign(dy)); } return; }
    if (inside.r.smoothEntry && inside.entering != null && dy > 4) {
      if (stepInput(1, dy)) { touchDone = true; e.preventDefault(); }
      return;
    }
    if (Math.abs(dy) > 28) { if (stepInput(Math.sign(dy), dy * 3)) { touchDone = true; e.preventDefault(); } }
    else if (!inside.entering) e.preventDefault();
  }, { passive: false });
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target.closest && e.target.closest('input,textarea,select,[contenteditable],dialog'))) return;
    const dir = ['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey) ? 1 : ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey) ? -1 : 0;
    if (!dir || (e.key === ' ' && e.target.closest && e.target.closest('button,a'))) return;
    if (stepInput(dir, dir * innerHeight)) e.preventDefault();
  });
  ST.openMemory = (bankId = 'gallery') => {
    const bank = ST.bank(bankId), d = $('#memory-dialog');
    $('#memory-title').textContent = `${ST.text('memoryView')} · ${ST.pick(bank.title)}`;
    d.querySelector('.map-intro').textContent = ST.pick(bank.intro);
    $('#memory-banks').innerHTML = ST.banks().map(b => `<button type="button" data-bank="${b.id}" data-bank-color="${b.color || 'gold'}" aria-pressed="${b.id === bank.id}">${ST.esc(ST.pick(b.title))} <span>${ST.memoryItems(b.id).length}</span></button>`).join('');
    $('#memory-grid').innerHTML = ST.memoryGridHTML(bank.id);
    if (!d.open) d.showModal();
    ST.sound && ST.sound.blip('open');
  };
  ST.openMemoryItem = ref => {
    const [bankId, id] = ref.split(':'), e = ST.memoryItems(bankId).find(x => x.id === id); if (!e) return;
    const data = SITE_CONTENT.media[e.media] || {};
    const img = $('#media-large'); img.src = data.src || ''; img.alt = ST.pick(data.alt || '');
    $('#media-title').textContent = ST.pick(e.title);
    $('#media-caption').textContent = `${ST.fmtDate(e.when)}${e.place ? ' · ' + ST.pick(e.place) : ''} — ${ST.pick(e.summary)}`;
    $('#media-dialog').showModal();
    ST.sound && ST.sound.blip('read');
  };

  /* ---------- bottom section bar (one for both views) ---------- */
  function renderNav() {
    $('#chapter-links').innerHTML = sections.slice(1).map((s, k) =>
      `<a href="#${s.id}" data-index="${k + 1}" data-section="${s.id}"><span>${ST.pad(k + 1)}</span><span>${ST.esc(ST.pick(s.label))}</span></a>`).join('');
    const cur = $(`#chapter-links a[data-index="${state.index}"]`); if (cur) cur.setAttribute('aria-current', 'location');
  }

  /* ---------- language ---------- */
  function setLanguage(lang) {
    state.lang = lang; root.lang = lang;
    $$('[data-ui]').forEach(e => e.textContent = ST.text(e.dataset.ui));
    $$('[data-ui-label]').forEach(e => e.setAttribute('aria-label', ST.text(e.dataset.uiLabel)));
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    $('#brand-name').replaceChildren(document.createTextNode(SITE_CONTENT.brand.name), Object.assign(document.createElement('small'), { textContent: ST.pick(SITE_CONTENT.brand.subtitle) }));
    $('#brand-tagline').textContent = ST.pick(SITE_CONTENT.brand.tagline);
    $('.languages').setAttribute('aria-label', ST.text('language'));
    $('.chapter-nav').setAttribute('aria-label', ST.text('mainNav'));
    $('.start-link').setAttribute('aria-label', ST.text('home'));
    /* the opening (the animation) has its own place in the bar, named, before About */
    $('.start-link').innerHTML = `<span aria-hidden="true">◉</span><em class="start-t">${ST.esc(ST.text('navIntro'))}</em>`;
    renderNav();
    Object.values(ST.modes).forEach(m => m.onLanguage && m.onLanguage(lang));
    const cur = ST.modes[state.mode]; cur && cur.afterRedraw && cur.afterRedraw();
    ST.soundPaint && ST.soundPaint();
  }
  ST.setLanguage = setLanguage;

  /* ---------- switching views ---------- */
  function paintSwitch() {
    $$('.mode-switch [data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
  }
  ST.setMode = async function (m, opts = {}) {
    if (state.switching || m === state.mode || !ST.modes[m]) return;
    const from = ST.modes[state.mode], to = ST.modes[m], fromName = state.mode;
    const path = opts.path || (from.currentPath ? from.currentPath() : state.path);
    /* the ending after Connect (0 = not in it, 1 topology, 2 package, 3 ecosystem) is kept across the switch */
    const end = opts.path ? 0 : (from.currentEnd ? from.currentEnd() : 0);
    state.switching = true; root.classList.add('is-switching');
    /* inside the ending (topology / package / ecosystem) both views show the same picture: switch with a plain fade, no zoom */
    root.classList.toggle('switch-plain', end > 0 || !!(from.isPlain && from.isPlain() && !opts.path));
    ST.sound && ST.sound.sweep();
    try {
      if (!state.reduced && from.beforeLeave) await from.beforeLeave(m, path);
      const swap = () => {
        from.leave && from.leave();
        root.dataset.mode = state.mode = m;
        try { localStorage.setItem('st-mode', m); } catch (e) {}
        const url = new URL(location); url.searchParams.set('mode', m); url.hash = path.join('/'); history.replaceState(null, '', url);
        paintSwitch();
        to.enter(path, fromName, end);
      };
      if (document.startViewTransition && !state.reduced) {
        const vt = document.startViewTransition(swap);
        vt.ready.catch(() => {});
        await vt.updateCallbackDone;
        to.afterEnter && to.afterEnter(fromName, end);
        await vt.finished.catch(() => {});
      } else {
        root.classList.add('veil');
        await new Promise(r => setTimeout(r, state.reduced ? 0 : 260));
        swap();
        requestAnimationFrame(() => root.classList.remove('veil'));
        to.afterEnter && to.afterEnter(fromName, end);
      }
    } finally {
      state.switching = false; root.classList.remove('is-switching', 'switch-plain');
    }
  };

  /* ---------- the ERP (erp.semitec.org): the site reads the Open Groups, the published events, the people and the needs to fund from it, and its one
     form sends there. Until it answers, content.js stands in and the forms stay off. ?erp=<address> tries another ERP
     (for example one running on this computer), remembered for this tab. ---------- */
  ST.erp = (() => {
    let base = (SITE_CONTENT.erp && SITE_CONTENT.erp.base) || '';
    try {
      const q = new URLSearchParams(location.search).get('erp');
      if (q) sessionStorage.setItem('st-erp', q);
      base = sessionStorage.getItem('st-erp') || base;
      /* served by a local ERP at /visit/ (start.command): the page reads that same ERP */
      if (!q && /^\/visit(\/|$)/.test(location.pathname) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) base = location.origin;
    } catch (e) {}
    base = base.replace(/\/$/, '');
    /* an ERP on this computer (start.command): read it fresh, and follow its changes while the page is open */
    return { base, ok: false, groups: null, researchGroups: null, impact: null, groupsLoaded: false, local: /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base) };
  })();
  ST.erpUrl = p => ST.erp.base + '/api/site/' + p;
  function erpLoad() {
    if (!ST.erp.base || !window.fetch) return;
    const get = p => fetch(ST.erpUrl(p), { mode: 'cors', cache: ST.erp.local ? 'no-store' : 'default', signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
    /* photos and videos come from the ERP: their addresses get its base */
    const abs = u => (u && u.startsWith('/') ? ST.erp.base + u : u);
    const photo = ph => (ph && ph.url ? { ...ph, url: abs(ph.url) } : null);
    const groupFeed = path => get(path).then(rows => Array.isArray(rows) ? rows : null).catch(() => null);
    Promise.all([groupFeed('tables'), groupFeed('research-groups'), get('events').catch(() => null), get('people').catch(() => null), get('causes').catch(() => null),
      get('series').catch(() => null), get('proposals').catch(() => null), get('volunteering').catch(() => null), get('event-types').catch(() => null),
      groupFeed('impact')]).then(([tables, researchGroups, events, people, causes, series, proposals, vol, types, impact]) => {
      if (impact !== null) ST.erp.impact = impact;
      if (Array.isArray(causes) && causes.length) SITE_CONTENT.causes = causes;
      if (Array.isArray(people)) SITE_CONTENT.sitePeople = people.map(p => ({ ...p, photo: photo(p.photo) }));
      ST.erp.groups = tables;
      ST.erp.researchGroups = researchGroups;
      ST.erp.groupsLoaded = true;
      if (Array.isArray(events)) SITE_CONTENT.events = events.map(e => ({ ...e, photo: photo(e.photo), cover: abs(e.cover), gallery: (e.gallery || []).map(g => ({ ...g, url: abs(g.url) })),
        link: e.link ? { href: e.link, label: ['Registration', 'Գրանցում'] } : null }));
      if (Array.isArray(series)) SITE_CONTENT.series = series.map(x => ({ ...x, photo: photo(x.photo) }));
      if (Array.isArray(proposals)) SITE_CONTENT.proposals = proposals;
      if (vol && Array.isArray(vol.ways)) SITE_CONTENT.volunteerWays = vol.ways;
      /* the kinds of event as the Director keeps them in the ERP (Visit page › Events › Types); news stays the site's own */
      if (Array.isArray(types) && types.length) {
        const old = SITE_CONTENT.eventTypes || {}, next = { news: old.news };
        types.forEach(x => { next[x.code] = { ...(old[x.code] || {}), label: x.title, color: x.color, icon: x.icon, ring: x.ring, propose: x.propose }; });
        SITE_CONTENT.eventTypes = next; SITE_CONTENT.eventOrder = types.map(x => x.code);
      }
      ST.erp.ok = tables !== null || researchGroups !== null;
      // A feed response must never restart a film or replace a draft in the Blog.
      const mode = ST.modes[state.mode];
      if (mode?.refreshData) mode.refreshData();
      else setLanguage(state.lang);
      erpFollow();
    });
  }
  /* Local testing: a change saved in the ERP shows here by itself (no reload). The ERP's data version is asked every
     two seconds while the page is in view; not while someone types in a form on the page. */
  let erpVersion = null, erpTimer = 0;
  function erpFollow() {
    if (!ST.erp.local || erpTimer) return;
    const tick = () => {
      if (document.hidden) return;
      fetch(ST.erpUrl('version'), { cache: 'no-store' }).then(r => r.json()).then(({ v }) => {
        if (erpVersion === null) { erpVersion = v; return; }
        if (v === erpVersion) return;
        const f = document.activeElement;
        if (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.type !== 'radio' && f.type !== 'checkbox') return;   /* after the typing */
        erpVersion = v; erpLoad();
      }).catch(() => {});
    };
    tick(); erpTimer = setInterval(tick, 2000);
  }

  /* ---------- start ---------- */
  function init() {
    Object.values(ST.modes).forEach(m => m.init && m.init());
    setLanguage(state.lang);
    erpLoad();
    paintSwitch();
    const path = ST.readHash();
    state.path = path; state.index = Math.max(0, (ST.resolve(path) || ST.resolve([path[0]]) || { index: 0 }).index);
    ST.modes[state.mode].enter(path, null);
    ST.modes[state.mode].afterEnter && ST.modes[state.mode].afterEnter(null);
    ST.report(state.index, path); renderNav();

    document.addEventListener('click', e => {
      const mb = e.target.closest('.mode-switch [data-mode]'); if (mb) { ST.setMode(mb.dataset.mode); return; }
      const lb = e.target.closest('[data-lang]'); if (lb) { setLanguage(lb.dataset.lang); return; }
      const nav = e.target.closest('#chapter-links a'); if (nav) { e.preventDefault(); ST.go([nav.dataset.section]); return; }
      if (e.target.closest('.start-link, .brand')) { e.preventDefault(); ST.go(['overview']); return; }
      if (e.target.closest('#map-toggle')) { const m = ST.modes[state.mode]; m.openMap && m.openMap(); return; }
      const mem = e.target.closest('[data-mem]'); if (mem) { e.preventDefault(); ST.openMemoryItem(mem.dataset.mem); return; }
      const om = e.target.closest('[data-open-memory]'); if (om) { e.preventDefault(); ST.openMemory(om.dataset.openMemory || 'gallery'); return; }
      const bk = e.target.closest('#memory-banks [data-bank]'); if (bk) { ST.openMemory(bk.dataset.bank); return; }
      if (e.target.closest('#memory-close')) { $('#memory-dialog').close(); return; }
    });
    addEventListener('keydown', e => {
      if (e.target.closest('input,textarea,select,[contenteditable],dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'm' || e.key === 'M') ST.setMode(state.mode === '3d' ? '2d' : '3d');
      if (e.key === ']') ST.go([sections[Math.min(LAST, state.index + 1)].id]);
      if (e.key === '[') ST.go([sections[Math.max(0, state.index - 1)].id]);
    });
    reduced.addEventListener('change', () => { state.reduced = reduced.matches; });
    root.classList.add('is-ready'); state.ready = true;
  }
  /* js/db.js signals when the last script has run, so every view is registered by then. */
  document.addEventListener('st:scripts-ready', init);
})();
