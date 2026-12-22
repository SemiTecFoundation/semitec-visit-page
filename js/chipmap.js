/* ==========================================================================
   ChipMap — the interactive foundation map used by the 2D reading view.
   The same CSS-3D die can be seen from the top (flat) or tilted (3D).
   • follows the page while you read (camera flies block → block)
   • drag / swipe to move, Ctrl/⌘+scroll, pinch or +/− to zoom,
     double-click to zoom in, arrows / + / − / 0 on the keyboard
   • any manual move switches to "Free view"; "Follow page" (or reaching the
     next section) brings the camera back
   • the floorplan is generated from content.js (js/chiplayout.js): equal tiles,
     submenus as cells, the power unit (Support) along the bottom feeding every tile
   • zooming in reveals the cell names
   • minimap + full-screen mode for exploring
   ========================================================================== */
(function () {
  /* About's classic view combines its paths with the mission and vision on its main road. */
  const cellsOf = s => s.id === 'purpose' ? [...(s.showcase || []), ...(s.children || [])]
    : s.children?.length ? s.children : s.showcase?.length ? s.showcase : s.cells || [];
  const ST = window.ST;
  /* the chip's blocks. The long page: one block per section. With pages (the menu layout): one module for the main page
     (its sections as cells) and one for each page of the menu (its parts as cells), Support as the power unit. */
  const SEC = SITE_CONTENT.sections, SX = id => SEC.find(x => x.id === id) || {};
  function chipModules() {
    const T = k => SITE_CONTENT.ui[k] || [k, k], kids = id => (SX(id).children || []).filter(k => k.id !== 'join');
    const lab = (id, k) => ({ id: k.id, title: k.title, short: k.short || k.title });
    const governance = kids('purpose').filter(k => k.id === 'governance').map(k => ({
      ...lab('purpose', k), kids: [['founders', 'pgFounders'], ['board', 'pgBoard'], ['director', 'pgDirector']].map(([id, title]) => ({ id, title: T(title) }))
    }));
    return [
      { id: 'chip', label: SITE_CONTENT.brand.name ? [SITE_CONTENT.brand.name, SITE_CONTENT.brand.name] : ['SemiTec', 'SemiTec'] },
      { id: 'main', label: T('mainPage'), children: ['initiatives', 'events', 'impact', 'support'].map(id => ({ id, title: SX(id).label, short: SX(id).label })) },
      { id: 'about', label: SX('purpose').label, children: [{ id: 'who', title: T('cmWho'), short: T('cmWho') }, ...(SX('purpose').showcase || []).slice(0, 2).map(c => ({ id: c.id, title: c.title, short: c.title })), { id: 'symbol', title: T('aboutStory'), short: SX('focus').label }, ...governance] },
      { id: 'directions', label: SX('initiatives').label, children: kids('initiatives').map(k => lab('initiatives', k)) },
      { id: 'events', label: SX('events').label, children: [['upcoming', 'cmUp'], ['past', 'cmPast'], ['series', 'evSeries'], ['one-time', 'cmOne'], ['propose', 'evPropose']].map(([id, k]) => ({ id, title: T(k), short: T(k), dots: id === 'upcoming' || id === 'past' ? id : null, kids: id === 'series' ? 'series' : null })) },
      { id: 'community', label: SX('people').label, children: kids('people').map(k => lab('people', k)) },
      { id: 'transparency', label: SX('transparency').label, children: kids('transparency').map(k => lab('transparency', k)) },
      { id: 'get-involved', label: SX('support').label, children: kids('support').map(k => lab('support', k)) },
      { id: 'blog', label: T('edBlog'), children: ST.editorialCategories.map(id => ({ id, title: ST.editorialLabel(id) })) },
      { id: 'publications', label: T('edPublications') },
      { id: 'support', label: SX('donate').label, children: kids('donate').map(k => ({ ...lab('donate', k), kids: k.id === 'financial' ? [['once', 'cmOnce'], ['monthly', 'cmMonthly']].map(([id, t]) => ({ id, title: T(t) })) : null })) }
    ];
  }
  const sections = ST.menuLayout ? chipModules() : SEC;
  ST.chipModules = sections;
  /* with pages: the modules are as big as their parts need, the main page runs down the left side, the signal leaves it
     along the middle lane to every page's module, Support (the power unit) spans the bottom */
  function menuLayout(partners) {
    const base = buildChipLayout(sections, { ...CHIP_LAYOUT, columns: 4, power: 'support' }, partners);
    const R = {
      main: [34, 36, 196, 540],
      about: [246, 36, 234, 190], directions: [496, 36, 216, 190], events: [728, 36, 238, 190],
      community: [246, 248, 198, 176], transparency: [460, 248, 232, 176], 'get-involved': [708, 248, 258, 176],
      blog: [246, 446, 360, 130], publications: [622, 446, 344, 130]
    };
    const blocks = {};
    Object.entries(R).forEach(([id, [x, y, w, h]]) => {
      blocks[id] = { x, y, w, h, row: y < 220 ? 0 : y < 410 ? 1 : 2, kind: 'tile' };
    });
    blocks.support = { x: 34, y: 604, w: 932, h: 118, row: 3, kind: 'power' };
    const lanes = [237, 435, 590];
    const center = ({ x, y, w, h }) => [x + w / 2, y + h / 2];
    const route = Object.keys(R).slice(1).reduce((d, id) => {
      const block = blocks[id], [x, y] = center(block), lane = lanes[block.row];
      return d + `V${lane}H${x}V${y}V${lane}`;
    }, `M${center(blocks.main)[0]} ${lanes[0]}`);
    const rails = ['main', 'blog', 'publications'].map(id => {
      const b = blocks[id];
      return `M${b.x + b.w - 22} 604V${b.y + b.h}`;
    });
    return {
      ...base, blocks, route: route + `H500V${center(blocks.support)[1]}`,
      quiet: [base.quiet[0], ...lanes.map(y => `M34 ${y}H966`)], rails
    };
  }
  const L = ST.menuLayout ? menuLayout(SITE_CONTENT.partners || [])
    : buildChipLayout(sections, CHIP_LAYOUT, SITE_CONTENT.partners || []);
  /* where each part sits in its module (x, y, w, h as parts of the module's inner box), and where its own parts go */
  const GEO = {
    main: { initiatives: [0, 0, 1, .22], events: [0, .26, 1, .22], impact: [0, .52, 1, .22], support: [0, .78, 1, .22] },
    about: { mission: [0, 0, .48, .21], vision: [.52, 0, .48, .21], who: [0, .25, .48, .21], symbol: [.52, .25, .48, .21], governance: [0, .51, 1, .49] },
    directions: { academy: [0, 0, 1, .17], labs: [0, .2075, 1, .17], projects: [0, .415, 1, .17], hackathons: [0, .6225, 1, .17], meetings: [0, .83, 1, .17] },
    events: { upcoming: [0, 0, .48, .34], past: [.52, 0, .48, .34], series: [0, .38, 1, .28], 'one-time': [0, .7, .48, .3], propose: [.52, .7, .48, .3] },
    community: { 'open-table': [0, 0, 1, .29], 'research-groups': [0, .35, 1, .29], volunteers: [0, .7, 1, .29] },
    transparency: { commitment: [0, 0, 1, .22], governance: [0, .26, 1, .22], reports: [0, .52, 1, .22], resources: [0, .78, 1, .22] },
    'get-involved': { students: [0, 0, .48, .28], professionals: [0, .36, .48, .28], researchers: [0, .72, .48, .28], partner: [.52, 0, .48, .28], idea: [.52, .36, .48, .28], contact: [.52, .72, .48, .28] },
    blog: { news: [0, 0, .31, 1], updates: [.345, 0, .31, 1], reports: [.69, 0, .31, 1] },
    support: { expertise: [0, 0, .235, 1], equipment: [.255, 0, .235, 1], sponsorship: [.51, 0, .2, 1], financial: [.73, 0, .27, 1] }
  };
  /* the third level: inside its part (x0, y0, x1, y1 as parts of the part); deeper levels are not drawn */
  const KID_AREA = { governance: [.01, .43, .99, .94], financial: [.01, .45, .99, .94] };
  // Compact bilingual captions for the floorplan only. Keep full page names on
  // the links, including the names of individual events and series.
  const captions = {
    'about/who': ['Who we are', 'Ով ենք մենք'], 'about/mission': ['Mission', 'Առաքելություն'],
    'about/vision': ['Vision', 'Տեսլական'], 'about/symbol': ['Our symbol', 'Խորհրդանիշ'],
    'about/governance/board': ['Board', 'Խորհուրդ'],
    'directions/labs': ['University labs', 'Լաբորատորիաներ'],
    'directions/projects': ['Research projects', 'Նախագծեր'],
    'directions/hackathons': ['Hackathons & conferences', 'Հաքաթոններ և գիտաժողովներ'],
    'directions/meetings': ['Meetings & lectures', 'Հանդիպումներ'],
    'events/upcoming': ['Upcoming', 'Առաջիկա'], 'events/past': ['Past', 'Անցած'],
    'events/one-time': ['One-time', 'Միանվագ'], 'events/propose': ['Propose event', 'Առաջարկել'],
    'transparency/resources': ['Resource use', 'Ռեսուրսների օգտագործում'],
    'get-involved/students': ['Students', 'Ուսանողներ'],
    'get-involved/professionals': ['Professionals', 'Մասնագետներ'],
    'get-involved/researchers': ['Researchers', 'Հետազոտողներ'],
    'get-involved/partner': ['Partners', 'Գործընկերներ'],
    'get-involved/idea': ['Suggest an idea', 'Առաջարկել գաղափար'],
    'support/equipment': ['Equipment', 'Սարքավորումներ']
  };
  const pc = v => (v * 100).toFixed(2) + '%';
  const NS = 'http://www.w3.org/2000/svg';
  const FOLLOW_ZOOM = 1.9, DIVE_ZOOM = 3.6, MIN_Z = .75, MAX_Z = 5;

  /* ---------- route geometry (pure maths) ---------- */
  function buildRoute(d) {
    const tok = d.match(/[MHV]|-?\d+(\.\d+)?/g), pts = [];
    let x = 0, y = 0, cmd = 'M';
    for (let k = 0; k < tok.length; k++) {
      const t = tok[k];
      if (/[MHV]/.test(t)) { cmd = t; continue; }
      if (cmd === 'M') { x = +t; y = +tok[++k]; } else if (cmd === 'H') x = +t; else y = +t;
      pts.push({ x, y });
    }
    const acc = [0];
    for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
    const total = acc[acc.length - 1];
    const at = L0 => {
      const Lc = ST.clamp(L0, 0, total); let k = 1;
      while (k < acc.length - 1 && acc[k] < Lc) k++;
      const f = (Lc - acc[k - 1]) / (acc[k] - acc[k - 1] || 1);
      return { x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f, y: pts[k - 1].y + (pts[k].y - pts[k - 1].y) * f };
    };
    const checkpoints = [0]; let cursor = 0;
    sections.slice(1).forEach(s => {
      const b = L.blocks[s.id]; if (!b) { checkpoints.push(cursor); return; }
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2; let best = Infinity, bestL = cursor;
      for (let l = cursor; l <= total; l += 2) { const q = at(l), dd = (q.x - cx) ** 2 + (q.y - cy) ** 2; if (dd < best) { best = dd; bestL = l; } }
      checkpoints.push(bestL); cursor = bestL + 1;
    });
    const distanceAt = p => { const i0 = Math.floor(p), i1 = Math.min(checkpoints.length - 1, i0 + 1); return ST.lerp(checkpoints[i0], checkpoints[i1], ST.dwell(p - i0)); };
    return { total, at, distanceAt };
  }
  function stop(i, zoom) {
    const s = sections[i], b = s && L.blocks[s.id];
    if (i <= 0 || !b) return { x: L.width / 2, y: L.height / 2, z: 1 };
    return { x: b.x + b.w / 2, y: b.kind === 'power' ? b.y + b.h * .15 : b.y + b.h / 2, z: b.kind === 'power' ? Math.max(1, zoom * .62) : zoom };
  }
  /* page position (0…8) → camera, with dwell easing and a small zoom-out mid-flight */
  function cameraAt(p) {
    const i0 = Math.floor(p), i1 = Math.min(sections.length - 1, i0 + 1), t = ST.dwell(p - i0);
    const a = stop(i0, FOLLOW_ZOOM), b = stop(i1, FOLLOW_ZOOM);
    const dip = i0 > 0 && i1 !== i0 ? Math.sin(t * Math.PI) * .35 : 0;
    return { x: ST.lerp(a.x, b.x, t), y: ST.lerp(a.y, b.y, t), z: ST.lerp(a.z, b.z, t) - dip };
  }

  /* The chip's other side (the partners' step of the ending): its I/O contacts — the same pads, mirrored as on a
     real chip turned over — with every partner's and supporter's name fixed next to its contact, + on the free ones,
     and a field of solder balls in the middle. Drawn in die units on the chip's underside. */
  function underHTML() {
    const W = L.width, H = L.height, list = SITE_CONTENT.partners || [];
    const mirror = { left: 'right', right: 'left', top: 'top', bottom: 'bottom' };
    let balls = '';
    for (let y = 120; y <= H - 120; y += 44) for (let x = 120; x <= W - 120; x += 44) balls += `<circle cx="${x}" cy="${y}" r="9"/>`;
    const pads = L.pads.map(p => {
      const side = mirror[p.side], x = W - p.x - p.w, y = p.y, cx = x + p.w / 2, cy = y + p.h / 2;
      const who = list.find(q => q.id === p.id);
      const href = p.kind === 'supporter' ? '#donate' : (p.free ? '#support/partner' : '#people/partners');
      const tip = p.free ? '+ ' + ST.text(p.kind === 'supporter' ? 'becomeSupporter' : 'becomePartner') : ST.pick(who.name);
      let label = '';
      if (who) {
        const name = ST.esc(ST.pick(who.name));
        if (side === 'top') label = `<path d="M${cx} ${y}V${y - 26}"/><text transform="translate(${cx + 4} ${y - 32}) rotate(-38)">${name}</text>`;
        else if (side === 'bottom') label = `<path d="M${cx} ${y + p.h}V${y + p.h + 26}"/><text transform="translate(${cx + 4} ${y + p.h + 44}) rotate(38)">${name}</text>`;
        else if (side === 'left') label = `<path d="M${x} ${cy}H${x - 30}"/><text x="${x - 38}" y="${cy + 7}" text-anchor="end">${name}</text>`;
        else label = `<path d="M${x + p.w} ${cy}H${x + p.w + 30}"/><text x="${x + p.w + 38}" y="${cy + 7}">${name}</text>`;
      }
      return `<a class="bk-pad is-${p.kind}${p.free ? ' is-free' : ''}" href="${href}" data-under="${p.id}"><title>${ST.esc(tip)}</title>
        <rect x="${x}" y="${y}" width="${p.w}" height="${p.h}" rx="3"/>${p.free ? `<text class="bk-plus" x="${cx}" y="${cy + 7}" text-anchor="middle">+</text>` : ''}${label}</a>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <rect class="bk-sub" x="0" y="0" width="${W}" height="${H}" rx="6"/><rect class="bk-ring" x="14" y="14" width="${W - 28}" height="${H - 28}" rx="4"/>
      <g class="bk-balls">${balls}</g>
      <g class="bk-mid"><text class="bk-k" x="${W / 2}" y="${H / 2 - 18}" text-anchor="middle">I/O · ${ST.esc(ST.text('partnersKicker').toUpperCase())}</text>
        <text class="bk-l" x="${W / 2}" y="${H / 2 + 22}" text-anchor="middle"><tspan class="is-partner">■</tspan> ${ST.esc(ST.text('partnerKind'))}   <tspan class="is-supporter">■</tspan> ${ST.esc(ST.text('supporterKind'))}   <tspan class="is-free">+</tspan> ${ST.esc(ST.text('freePad'))}</text></g>
      ${pads}</svg>`;
  }

  class ChipMap {
    constructor(frame, opts = {}) {
      this.frame = frame; this.onSelect = opts.onSelect || (() => {});
      this.route = buildRoute(L.route);
      this.view = 'tilt';                         // 'tilt' (3D) or 'top'
      try { const v = localStorage.getItem('st-map-view'); if (v === 'top' || v === 'tilt') this.view = v; } catch (e) {}
      this.cam = { x: L.width / 2, y: L.height / 2, z: 1, tilt: this.view === 'tilt' ? 1 : 0, dive: 0, flip: 0 };
      this.tgt = { ...this.cam };
      this.p = 0; this.index = 0; this.following = true; this.expanded = false;
      this.pointers = new Map(); this.moved = 0; this.raf = 0; this.last = 0; this.anim = false;
      this.build(); this.bind(); this.resize();   // Core calls text() when it applies the initial language.
    }

    /* ---------- DOM ---------- */
    build() {
      const f = this.frame;
      /* supporters' names (the copper pads on the near edges) are drawn flat on the screen just outside the chip's
         edge and follow it in every view, so the chip's side wall or the pads never cover them. Real supporters,
         plus one free pad per edge with "+ Become a supporter". */
      const supLabels = L.pads.filter(p => !p.free);   /* every partner and supporter; free pads show a + and a tip on hover */
      this.supPads = supLabels;
      f.classList.add('chipmap');
      f.innerHTML = `
        <div class="cm-viewport" tabindex="0" role="application" data-ui-label="mapCaption">
          <div class="cm-world">
            <div class="cm-plate" aria-hidden="true"></div>
            <div class="cm-side cm-side-front" aria-hidden="true"></div><div class="cm-side cm-side-right" aria-hidden="true"></div>
            <div class="cm-surface" aria-hidden="true"></div>
            <svg class="cm-nets" viewBox="0 0 ${L.width} ${L.height}" aria-hidden="true">
              <g class="cm-quiet">${L.quiet.map(d => `<path d="${d}"/>`).join('')}</g>
              <g class="cm-wires">${L.wires.map(d => `<path d="${d}"/>`).join('')}</g>
              <g class="cm-rails">${L.rails.map(d => `<path d="${d}"/>`).join('')}</g>
              <path class="cm-flow" d="${L.route}"/><path class="cm-draw" d="${L.route}" pathLength="1"/><path class="cm-active" d="${L.route}"/>
              <circle class="cm-halo" r="16"/><circle class="cm-signal" r="5"/>
            </svg>
            <div class="cm-brand" aria-hidden="true"><img src="assets/logo.png" alt=""><span><strong>SEMITEC</strong><em class="cm-brand-sub"></em></span></div>
            <div class="cm-die-label" aria-hidden="true"><strong>SEMITEC</strong><span>EDUCATION · SCIENCE · TECHNOLOGY</span></div>
            <div class="cm-blocks"></div>
            <div class="cm-under">${underHTML()}</div>
            <div class="cm-pads">${L.pads.map(p => `<button type="button" class="cm-pad cm-pad-${p.side} is-${p.kind}${p.free ? ' is-free' : ''}" data-pad="${p.id}" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px"><span></span></button>`).join('')}</div>
          </div>
          <div class="cm-sup-labels"><svg class="cm-sup-lines" aria-hidden="true"></svg>${supLabels.map(p => `<button type="button" class="cm-sup-label is-${p.kind}${p.free ? ' is-free' : ''}" data-pad="${p.id}"></button>`).join('')}<div class="cm-pad-tip" hidden><b></b><small></small></div></div>
        </div>
        <div class="cm-top-ui">
          <div class="cm-caption"><i class="status-light"></i><span data-ui="mapCaption"></span></div>
          <div class="cm-status" data-state="follow">
            <span class="cm-status-dot"></span><span class="cm-status-text"></span>
            <button type="button" class="cm-follow"><span data-ui="mapRecenter"></span> ⌖</button>
          </div>
        </div>
        <div class="cm-controls">
          <div class="cm-view" role="group">
            <button type="button" data-view="top" data-ui="mapTop"></button><button type="button" data-view="tilt" data-ui="map3d"></button>
          </div>
          <div class="cm-zoom">
            <button type="button" class="cm-in" data-ui-label="zoomIn">+</button>
            <span class="cm-zval">100%</span>
            <button type="button" class="cm-out" data-ui-label="zoomOut">−</button>
          </div>
          <button type="button" class="cm-expand" data-ui-label="expand"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5"/></svg></button>
        </div>
        <svg class="cm-minimap" viewBox="-20 -20 ${L.width + 40} ${L.height + 40}" aria-hidden="true">
          <rect class="mm-die" x="0" y="0" width="${L.width}" height="${L.height}" rx="10"/>
          <g class="mm-blocks"></g><polygon class="mm-view" points="0,0"/>
        </svg>
        <div class="cm-pad-card" hidden><button type="button" class="cm-pad-close" aria-label="Close">×</button><span class="cm-pad-kind"></span><strong class="cm-pad-name"></strong><p class="cm-pad-note"></p><div class="cm-pad-links"></div></div>
        <div class="cm-hint" aria-live="polite"></div>
        <p class="cm-help" data-ui="mapHelp"></p>`;
      this.viewport = f.querySelector('.cm-viewport');
      this.world = f.querySelector('.cm-world');
      this.net = f.querySelector('.cm-active');
      this.signal = f.querySelector('.cm-signal'); this.halo = f.querySelector('.cm-halo');
      this.net.style.strokeDasharray = `${this.route.total} ${this.route.total}`;
      this.status = f.querySelector('.cm-status'); this.zval = f.querySelector('.cm-zval');
      this.mmView = f.querySelector('.mm-view'); this.hint = f.querySelector('.cm-hint');
      this.blocks = [];
      const box = f.querySelector('.cm-blocks'), mm = f.querySelector('.mm-blocks');
      sections.forEach((s, i) => {
        const b = L.blocks[s.id]; if (!i || !b) return;
        const el = document.createElement('div');
        el.className = 'cm-block' + (b.kind === 'power' ? ' cm-power' : ''); el.dataset.index = i; el.dataset.mod = s.id; el.style.setProperty('--i', i);
        Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
        el.innerHTML = `<button type="button" class="cm-top" data-path="${s.id}">
            <span class="cm-num">${ST.pad(i)} /</span>${b.kind === 'power' ? '<b class="cm-kicker"></b>' : ''}<span class="cm-name"></span></button>
          <div class="cm-cells${cellsOf(s).length > 4 && !ST.menuLayout ? ' is-dense' : ''}">${ST.menuLayout ? '' : cellsOf(s).map(c => `<button type="button" data-path="${s.id}/${c.id}"><span></span>${c.children && c.children.length ? `<em>+${c.children.length}</em>` : ''}</button>`).join('')}</div>`;
        /* no archive bits on the blocks: they overlapped the path cells (the archive is in the section itself) */
        box.append(el); this.blocks.push({ el, i, s });
        const r = document.createElementNS(NS, 'rect');
        Object.entries({ x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, 'data-index': i }).forEach(([k, v]) => r.setAttribute(k, v));
        mm.append(r);
      });
      this.mmRects = [...mm.children];
      this.padEls = [...f.querySelectorAll('.cm-pad')];
      this.supLayer = f.querySelector('.cm-sup-labels'); this.supLines = f.querySelector('.cm-sup-lines'); this.supEls = [...f.querySelectorAll('.cm-sup-label')]; this.tip = f.querySelector('.cm-pad-tip');
      this.drawPath = f.querySelector('.cm-draw');
      this.built = -1;
    }
    /* the menu layout's parts: each where GEO puts it; the third level inside it (cells, or squares for single events) */
    cellsHTML(s) {
      const g = GEO[s.id] || {}, out = [];
      this.kidLabels = this.kidLabels || {};
      cellsOf(s).forEach(c => {
        const [x, y, w, h] = g[c.id] || [0, 0, 1, 1], path = `${s.id}/${c.id}`;
        out.push(`<button type="button" class="cm-cell${c.dots || c.kids ? ' has-children' : ''}" data-path="${path}" style="left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(h)}"><span></span></button>`);
        const kids = Array.isArray(c.kids) ? c.kids.slice(0, 4) : [];
        if (c.dots || c.kids === 'series') {
          // A series title is unbounded. Use the same labelled contact pads as events.
          const items = c.dots ? ST.events()[c.dots] : SITE_CONTENT.series;
          (items || []).slice(0, c.dots ? 6 : 10).forEach((e, k) => {
            const key = `${path}/${e.slug}`;
            this.kidLabels[key] = e.title || e.name;
            out.push(`<button type="button" class="cm-dot" data-path="${ST.esc(key)}" style="left:calc(${pc(x)} + ${7 + k * 15}px);top:calc(${pc(y + h)} - 15px)"></button>`);
          });
        }
        if (kids.length) {
          const [a, b, c2, d] = KID_AREA[c.id] || [.03, .45, .97, .9];
          const edges = c.id === 'governance' ? [0, .4, .72, 1] : kids.map((_, i) => i / kids.length).concat(1);
          kids.forEach((k, n) => { this.kidLabels[`${path}/${k.id}`] = k.title;
            out.push(`<button type="button" class="cm-kid" data-path="${path}/${k.id}" style="left:${pc(x + w * (a + edges[n] * (c2 - a) + .01))};top:${pc(y + h * b)};width:${pc(w * ((edges[n + 1] - edges[n]) * (c2 - a) - .02))};height:${pc(h * (d - b))}"><span></span></button>`); });
        }
      });
      return out.join('');
    }
    /* The opening build-up (b 0…1, scroll-scrubbed by mode-read.js): the section blocks appear one by
       one in reading order, then the connections (signal route, bus lanes, power rails), then the
       bond pads around the edge — partners, supporters and the free contacts. b = 1 is the normal map. */
    setBuild(b) {
      b = ST.clamp(b);
      if (Math.abs(b - this.built) < 1e-4) return;
      this.built = b;
      const f = this.frame, set = (el, k, v) => el.style.setProperty(k, v.toFixed(3));
      f.classList.toggle('is-building', b < 1);
      const n = this.blocks.length;
      this.blocks.forEach(({ el }, k) => set(el, '--show', ST.clamp((b - (.02 + k * .32 / Math.max(1, n - 1))) / .08)));
      set(f, '--lbl', ST.clamp((b - .38) / .06));
      const t = ST.clamp((b - .45) / .2);
      this.drawPath.style.strokeDashoffset = (1 - t).toFixed(4);
      set(f, '--drawn', 1 - ST.clamp((b - .66) / .06));
      set(f, '--conn', ST.clamp((b - .6) / .08));
      set(f, '--rail', ST.clamp((b - .6) / .1));
      set(f, '--sig', ST.clamp((b - .66) / .06));
      const m = this.padEls.length;
      this.padEls.forEach((el, k) => set(el, '--show', ST.clamp((b - (.7 + k * .17 / Math.max(1, m - 1))) / .04)));
      set(f, '--wire', ST.clamp((b - .72) / .16));
      return b < .44 ? 1 : b < .7 ? 2 : 3;
    }
    /* the opening story: which blocks are built (0…1 each, by section index), the signal route and the edge pads */
    setStory({ blocks, route, pads }) {
      const key = blocks.map(v => v.toFixed(2)).join() + route.toFixed(3) + pads.toFixed(3);
      if (key === this.storyKey) return; this.storyKey = key;
      const f = this.frame, set = (el, k, v) => el.style.setProperty(k, v.toFixed(3));
      this.built = route >= 1 && pads >= 1 && this.blocks.every(({ i }) => blocks[i] >= 1) ? 1 : .5;
      f.classList.toggle('is-building', this.built < 1);
      /* a block that has not landed yet (or a pad not yet shown) is not a link */
      this.blocks.forEach(({ el, i }) => {
        const pending = (blocks[i] || 0) < .95;
        set(el, '--show', blocks[i] || 0);
        el.classList.toggle('is-gone', (blocks[i] || 0) < .01);   /* Safari does not fade the 3D faces with the block's opacity: hide it outright */
        if (pending !== el.classList.contains('is-pending')) {
          el.classList.toggle('is-pending', pending); el.inert = pending;
          el.querySelectorAll('[data-path]').forEach(x => { if (pending) x.setAttribute('tabindex', '-1'); else x.removeAttribute('tabindex'); });
        }
      });
      this.storyPads = pads;
      /* the edge contacts are not links (nor hover tips) until they are on the chip */
      const padsPending = pads < .95;
      if (padsPending !== f.classList.contains('pads-pending')) {
        f.classList.toggle('pads-pending', padsPending);
        f.querySelectorAll('.cm-pad,.cm-sup-label').forEach(x => { if (padsPending) x.setAttribute('tabindex', '-1'); else x.removeAttribute('tabindex'); });
        if (padsPending && this.tipPad) { this.tipPad = null; this.draw(); }
        if (padsPending) this.showPad(null);
      }
      /* the name and logo on the empty chip fade away as the first section lands on it */
      const first = this.blocks.length ? blocks[this.blocks[0].i] || 0 : 1;
      set(f, '--brand', 1 - ST.smoothstep(ST.clamp(first)));
      set(f, '--lbl', ST.clamp(route * 3));
      this.drawPath.style.strokeDashoffset = (1 - ST.clamp(route / .75)).toFixed(4);
      set(f, '--drawn', 1 - ST.clamp((route - .8) / .2));
      set(f, '--conn', ST.clamp((route - .6) / .4));
      set(f, '--rail', ST.clamp((route - .7) / .3));
      set(f, '--sig', ST.clamp((route - .8) / .2));
      const m = this.padEls.length;
      this.padEls.forEach((el, k) => set(el, '--show', ST.clamp((pads - k * .7 / Math.max(1, m - 1)) / .3)));
      set(f, '--wire', ST.clamp((pads - .2) / .6));
      this.draw();
    }
    /* a block's rectangle on the screen (for the story cards that fly into it) */
    blockRect(i) {
      const b = L.blocks[(sections[i] || {}).id]; if (!b || !this.W) return null;
      const v = this.viewport.getBoundingClientRect();
      const pts = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y]) => this.project(x, y));
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y), l = Math.min(...xs), t = Math.min(...ys);
      return { l: v.left + l, t: v.top + t, w: Math.max(...xs) - l, h: Math.max(...ys) - t };
    }
    /* the opening: the chip is a fixed object — no drag, zoom or keys (its blocks can still be clicked) */
    setLocked(on) {
      if (on === !!this.locked) return;
      this.locked = on; this.frame.classList.toggle('is-locked', on);
      if (on) { this.following = true; this.paintStatus(); }
      this.applyFollow(); this.wake();
    }
    /* the ending (v 0…1, scroll-scrubbed): the camera blends from following the page to the whole chip in top view */
    setOutro(v) {
      v = ST.clamp(v);
      if (Math.abs(v - (this.outro || 0)) < 1e-4) return;
      this.outro = v;
      if (v > 0 && !this.following) { this.following = true; this.paintStatus(); if (this.padId) this.showPad(null); }
      if (this.following) this.applyFollow();
      this.wake();
    }
    text(eventsOnly = false) {
      const label = (btn, name) => {
        const full = ST.pick(name);
        if (btn.firstElementChild) btn.firstElementChild.textContent = ST.pick(captions[btn.dataset.path]) || full;
        btn.title = full;
        btn.setAttribute('aria-label', full);
      };
      this.blocks.forEach(({ el, s }) => {
        if (eventsOnly && s.id !== 'events') return;
        el.querySelector('.cm-name').textContent = ST.pick(s.label);
        if (ST.menuLayout) {
          /* the events and series come from the ERP after the map is built: draw the parts again with them */
          const box = el.querySelector('.cm-cells'), html = this.cellsHTML(s);
          if (box._markup !== html) { box.innerHTML = html; box._markup = html; const k = this.cellKey, sk = this.seenKey; this.cellKey = this.seenKey = undefined; this.setCell(k); this.setSeen(sk ? sk.split('|') : []); }
          el.querySelectorAll('.cm-cells .cm-cell').forEach((btn, k) => { const c = cellsOf(s)[k]; label(btn, c.title || c.short); });
          el.querySelector('.cm-top').title = ST.pick(s.label);
          el.querySelectorAll('.cm-cells .cm-kid, .cm-cells .cm-dot').forEach(btn => { const t = this.kidLabels[btn.dataset.path]; if (t) label(btn, t); });
        } else el.querySelectorAll('.cm-cells button').forEach((btn, k) => btn.firstElementChild.textContent = ST.pick(cellsOf(s)[k].short || cellsOf(s)[k].title));   // short names fit the chip
        const kick = el.querySelector('.cm-kicker'); if (kick) kick.textContent = ST.text('powerUnit');
        el.querySelector('.cm-top').setAttribute('aria-label', ST.pick(s.label));
      });
      if (eventsOnly) return;
      this.frame.querySelector('.cm-brand-sub').textContent = ST.pick(SITE_CONTENT.brand.subtitle);
      this.frame.querySelectorAll('.cm-pad[data-pad]').forEach(el => {
        if (el.classList.contains('is-free')) { const sup = el.classList.contains('is-supporter'); el.firstElementChild.textContent = '+ ' + ST.text(sup ? 'becomeSupporter' : 'becomePartner'); el.setAttribute('aria-label', `${ST.text('freePad')}: ${ST.text(sup ? 'becomeSupporter' : 'becomePartner')}`); return; }
        const p = (SITE_CONTENT.partners || []).find(q => q.id === el.dataset.pad);
        el.firstElementChild.textContent = ST.pick(p.name);
        el.setAttribute('aria-label', `${ST.text(p.kind === 'supporter' ? 'supporterKind' : 'partnerKind')}: ${ST.pick(p.name)}`);
      });
      this.supEls.forEach(el => {
        const p = (SITE_CONTENT.partners || []).find(q => q.id === el.dataset.pad);
        el.textContent = p ? ST.pick(p.name) : '+ ' + ST.text(el.classList.contains('is-supporter') ? 'becomeSupporter' : 'becomePartner');
      });
      const under = this.frame.querySelector('.cm-under'); if (under) under.innerHTML = underHTML();
      if (this.padId) this.showPad(this.padId);
      this.paintStatus(); this.paintView();
    }
    /* a small card for a partner / supporter pad */
    showPad(id) {
      this.padId = id;
      this.frame.querySelectorAll('[data-pad]').forEach(el => el.classList.toggle('is-open', el.dataset.pad === id));
      if (!id) { this.padCard.hidden = true; return; }
      const c = this.padCard;
      if (id.startsWith('free-')) {   /* a free contact: invite the visitor to take it */
        const sup = id.startsWith('free-supporter');
        c.dataset.kind = sup ? 'supporter' : 'partner';
        c.querySelector('.cm-pad-kind').textContent = ST.text('freePad');
        c.querySelector('.cm-pad-name').textContent = ST.text(sup ? 'freeSupporterTitle' : 'freePartnerTitle');
        c.querySelector('.cm-pad-note').textContent = ST.text('freeNote');
        c.querySelector('.cm-pad-links').innerHTML = `<a href="#" data-path="${sup ? 'donate' : 'support/partner'}">${ST.esc(ST.text(sup ? 'becomeSupporter' : 'becomePartner'))} →</a>`;
        c.hidden = false; return;
      }
      const p = (SITE_CONTENT.partners || []).find(q => q.id === id); if (!p) return;
      c.dataset.kind = p.kind;
      c.querySelector('.cm-pad-kind').textContent = ST.text(p.kind === 'supporter' ? 'supporterKind' : 'partnerKind');
      c.querySelector('.cm-pad-name').textContent = ST.pick(p.name);
      c.querySelector('.cm-pad-note').textContent = ST.text('padsNote');
      c.querySelector('.cm-pad-links').innerHTML =
        (p.url ? `<a href="${ST.esc(p.url)}" target="_blank" rel="noopener">${ST.esc(ST.text('visitSite'))} ↗</a>` : '') +
        `<a href="#people/partners" data-path="${p.kind === 'supporter' ? 'donate' : 'people/partners'}">${ST.esc(p.kind === 'supporter' ? ST.pick(SEC.find(s => s.id === 'donate')?.label || ['Support', 'Աջակցել']) : ST.text('openPartners'))} →</a>`;
      c.hidden = false;
    }

    /* ---------- input ---------- */
    bind() {
      const v = this.viewport, f = this.frame;
      const up = e => up2(e);
      v.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (this.mini && !this.expanded && !ST.menuLayout) return;   /* the small card is the dock's: a press there opens or moves it */
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.pointers.size === 1) this.moved = 0;
        if (this.pointers.size === 2) this.pinch = this.pinchState();
      });
      v.addEventListener('pointermove', e => {
        const p = this.pointers.get(e.pointerId); if (!p) return;
        /* a press that ended somewhere else (the dock took the pointer, or it opened full window) is no drag */
        if (e.pointerType === 'mouse' && !e.buttons) { up(e); return; }
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        p.x = e.clientX; p.y = e.clientY;
        if (this.locked) { this.moved += Math.abs(dx) + Math.abs(dy); return; }
        if (this.pointers.size === 1) {
          this.moved += Math.abs(dx) + Math.abs(dy);
          if (this.moved > 5) {
            if (!v.hasPointerCapture(e.pointerId)) try { v.setPointerCapture(e.pointerId); } catch (err) {}
            v.classList.add('is-dragging'); this.free(); this.panBy(dx, dy, true, ...this.offset(e.clientX, e.clientY));
          }
        } else if (this.pointers.size === 2 && this.pinch) {
          const now = this.pinchState();
          this.free(); this.moved = 99;
          this.zoomAt(now.cx, now.cy, now.d / this.pinch.d, true);
          this.panBy(now.cx - this.pinch.cx, now.cy - this.pinch.cy, true, ...this.offset(now.cx, now.cy));
          this.pinch = now;
        }
      });
      const up2 = e => {
        this.pointers.delete(e.pointerId); this.pinch = this.pointers.size === 2 ? this.pinchState() : null;
        if (!this.pointers.size) v.classList.remove('is-dragging');
      };
      v.addEventListener('pointerup', up2); v.addEventListener('pointercancel', up2);
      /* free pads: a tip on hover says what they are */
      v.addEventListener('pointerover', e => { if (this.frame.classList.contains('pads-pending')) return; const pad = e.target.closest('.cm-pad.is-free'); const id = pad ? pad.dataset.pad : null; if (id !== this.tipPad) { this.tipPad = id; this.draw(); } });
      v.addEventListener('pointerleave', () => { if (this.tipPad) { this.tipPad = null; this.draw(); } });
      v.addEventListener('click', e => {
        if (this.moved > 5) { e.preventDefault(); e.stopPropagation(); return; }
        const pending = e.target.closest('.is-pending'); if (pending) { e.preventDefault(); e.stopPropagation(); return; }
        if (this.storyPads != null && this.storyPads < .95 && e.target.closest('[data-pad],[data-under]')) { e.preventDefault(); e.stopPropagation(); return; }
        const under = e.target.closest('[data-under]'); if (under) { e.preventDefault(); this.showPad(under.dataset.under); return; }
        const pad = e.target.closest('[data-pad]'); if (pad) { this.showPad(pad.dataset.pad); return; }
        const b = e.target.closest('[data-path]'); if (b) this.onSelect(b.dataset.path.split('/'));
      }, true);
      v.addEventListener('dblclick', e => { if (this.locked || e.target.closest('[data-path]')) return; this.free(); this.zoomAt(e.clientX, e.clientY, 1.8); });
      v.addEventListener('wheel', e => {
        if (this.locked) return;   /* the page scrolls on */
        if (this.expanded || (this.mini && ST.menuLayout) || e.ctrlKey || e.metaKey) {   /* with pages the small card zooms too */
          e.preventDefault(); this.free();
          const k = e.ctrlKey && Math.abs(e.deltaY) < 40 ? .012 : .0025;   // trackpad pinch arrives as ctrl+wheel
          this.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * k));
        } else this.flashHint(ST.text('zoomHint'));
      }, { passive: false });
      v.addEventListener('keydown', e => {
        if (this.locked) return;
        const step = 70, map = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
        if (map[e.key]) { e.preventDefault(); this.free(); this.panBy(...map[e.key]); }
        else if (e.key === '+' || e.key === '=') { this.free(); this.zoomBy(1.35); }
        else if (e.key === '-' || e.key === '_') { this.free(); this.zoomBy(1 / 1.35); }
        else if (e.key === '0') this.follow();
      });
      f.querySelector('.cm-in').addEventListener('click', () => { this.free(); this.zoomBy(1.4); });
      f.querySelector('.cm-out').addEventListener('click', () => { this.free(); this.zoomBy(1 / 1.4); });
      f.querySelector('.cm-follow').addEventListener('click', () => this.follow());
      this.padCard = f.querySelector('.cm-pad-card');
      f.querySelector('.cm-pad-close').addEventListener('click', () => this.showPad(null));
      this.padCard.addEventListener('click', e => { const a = e.target.closest('[data-path]'); if (a) { e.preventDefault(); this.showPad(null); this.onSelect(a.dataset.path.split('/')); } });
      f.querySelector('.cm-expand').addEventListener('click', () => this.setExpanded(!this.expanded));
      f.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => this.setView(b.dataset.view)));
      /* minimap: click or drag to move the camera there */
      const mm = f.querySelector('.cm-minimap');
      const mmMove = e => {
        const r = mm.getBoundingClientRect(), vb = mm.viewBox.baseVal;
        this.free();
        this.tgt.x = ST.clamp(vb.x + (e.clientX - r.left) / r.width * vb.width, 0, L.width);
        this.tgt.y = ST.clamp(vb.y + (e.clientY - r.top) / r.height * vb.height, 0, L.height);
        this.wake();
      };
      mm.addEventListener('pointerdown', e => { mm.setPointerCapture(e.pointerId); mmMove(e); mm.onpointermove = mmMove; });
      mm.addEventListener('pointerup', () => { mm.onpointermove = null; });
      addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (this.padId) this.showPad(null); else if (this.expanded) this.setExpanded(false); });
      new ResizeObserver(() => { this.resize(); }).observe(v);
    }
    pinchState() {
      const [a, b] = [...this.pointers.values()];
      return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)) };
    }

    /* ---------- camera maths ---------- */
    /* the tilted chip is drawn a little smaller and looked at slightly below its centre, so it sits well in the frame */
    scaleOf(c = this.cam) { return this.fit * (1 - .14 * c.tilt) * c.z; }
    lookY(c = this.cam) { return c.y + 40 * c.tilt; }
    angles(c = this.cam) { return { rx: (c.tilt * 50 + c.dive * 24) * Math.PI / 180, rz: (c.tilt * -22 - c.dive * 8) * Math.PI / 180 + (c.spin || 0) }; }
    /* exact inverse of the world transform: a screen offset (px from the viewport centre) → chip-space offset.
       forward: v = Rz·(w−c);  rotateX: y' = v.y·cos a, z' = v.y·sin a;  perspective d: × d/(d−z');  then × s */
    unproject(ox, oy, c = this.cam) {
      const s = this.scaleOf(c), d = 1500, { rx, rz } = this.angles(c);
      const X = ox / s, Y = oy / s, ca = Math.cos(rx), sa = Math.sin(rx);
      const vy = Y * d / Math.max(1, d * ca + Y * sa), vx = X * (d - vy * sa) / d;
      return { x: vx * Math.cos(-rz) - vy * Math.sin(-rz), y: vx * Math.sin(-rz) + vy * Math.cos(-rz) };
    }
    /* forward projection: a chip point → px in the viewport (the inverse of unproject) */
    project(wx, wy, c = this.cam) {
      const s = this.scaleOf(c), d = 1500, { rx, rz } = this.angles(c);
      const dx = wx - c.x, dy = wy - this.lookY(c);
      const vx = dx * Math.cos(rz) - dy * Math.sin(rz), vy = dx * Math.sin(rz) + dy * Math.cos(rz);
      const y2 = vy * Math.cos(rx), z2 = vy * Math.sin(rx), f = d / Math.max(1, d - z2);
      return { x: this.W / 2 + s * vx * f, y: this.H / 2 + s * y2 * f };
    }
    placeSupporters(s) {
      /* names show when the chip is close enough to read them, and always in the ending (topology and the turn) */
      const on = !this.expanded && this.cam.flip < .02 && (s > .82 || this.showcase || (this.outro || 0) > .99) && !(this.built >= 0 && this.built < .9);
      this.supLayer.classList.toggle('is-on', on);
      this.placeTip();
      if (!on) return;
      let lines = '';
      const placed = [], count = {};
      const sizes = this.supEls.map(el => [el.offsetWidth || 90, el.offsetHeight || 16]);
      this.supPads.forEach((p, k) => {
        const el = this.supEls[k], i = count[p.side] = (count[p.side] ?? -1) + 1;
        /* staggered distances; the near edges (bottom, right) go further out in the 3D view, past the side wall */
        const far = 46 + (i % 3) * 34, wall = 30 * this.cam.tilt;   /* (while the chip turns every edge gets the extra room) */
        const anchor = { top: [p.x + p.w / 2, p.y], bottom: [p.x + p.w / 2, p.y + p.h], left: [p.x, p.y + p.h / 2], right: [p.x + p.w, p.y + p.h / 2] }[p.side];
        const all = this.showcase ? wall : 0;
        const spot = { top: [p.x + p.w / 2, -far - all], bottom: [p.x + p.w / 2, L.height + far + wall], left: [-34 - all, p.y + p.h / 2], right: [L.width + 34 + wall, p.y + p.h / 2] }[p.side];
        const a = this.project(...anchor), b = this.project(...spot);
        const [w, h] = sizes[k];
        let r = p.side === 'top' ? { l: b.x - w / 2, t: b.y - h - 2, w, h } : p.side === 'bottom' ? { l: b.x - w / 2, t: b.y + 2, w, h }
          : p.side === 'left' ? { l: b.x - 4 - w, t: b.y - h / 2, w, h } : { l: b.x + 4, t: b.y - h / 2, w, h };
        /* never on top of another name: step away from the chip until the spot is free */
        const step = p.side === 'top' ? -(h + 2) : h + 2;
        for (let n = 0; n < 12 && placed.some(q => r.l < q.l + q.w + 4 && q.l < r.l + r.w + 4 && r.t < q.t + q.h + 2 && q.t < r.t + r.h + 2); n++) r.t += step;
        placed.push(r);
        el.style.transform = `translate(${r.l.toFixed(1)}px,${r.t.toFixed(1)}px)`;
        const end = p.side === 'top' ? [r.l + w / 2, r.t + h] : p.side === 'bottom' ? [r.l + w / 2, r.t] : p.side === 'left' ? [r.l + w, r.t + h / 2] : [r.l, r.t + h / 2];
        lines += `<path class="is-${p.kind}" d="M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${end[0].toFixed(1)} ${end[1].toFixed(1)}"/>`;
      });
      if (this.lastLines !== lines) { this.lastLines = lines; this.supLines.innerHTML = lines; }
    }
    placeTip() {
      const p = this.tipPad && !this.expanded ? L.pads.find(q => q.id === this.tipPad) : null;
      this.tip.hidden = !p; if (!p) return;
      const sup = p.kind === 'supporter';
      this.tip.dataset.kind = p.kind;
      this.tip.firstElementChild.textContent = '+ ' + ST.text(sup ? 'becomeSupporter' : 'becomePartner');
      this.tip.lastElementChild.textContent = ST.text('freePad');
      const a = this.project(p.x + p.w / 2, p.y + p.h / 2), w = this.tip.offsetWidth, h = this.tip.offsetHeight;
      this.tip.style.transform = `translate(${(a.x - w / 2).toFixed(1)}px,${(a.y - h - 14).toFixed(1)}px)`;
    }
    /* the partners' step in the ending: the chip, as a 3D object, turns over to its I/O side (and back) */
    setFocus(on) { if (on === !!this.focusBlock) return; this.focusBlock = on; if (on && !this.following) this.follow(); else this.applyFollow(); this.wake(); }
    /* desktop: the small chip in a corner shows the whole chip, flat, with the current block lit */
    setMini(on) { if (on === !!this.mini) return; this.mini = on; this.frame.classList.toggle('is-mini', on); if (on) this.follow(); else this.applyFollow(); this.wake(); }
    setFlip(on) { this.tgt.flip = on ? 1 : 0; if (on && this.padId) this.showPad(null); if (!this.following) this.follow(); this.wake(); }
    /* the package step: back to the front, top view, whole chip — then it shrinks into the package */
    setPacking(on) {
      if (on === !!this.packing) return;
      this.packing = on; this.frame.classList.toggle('is-packing', on);
      if (on) { this.tgt.flip = 0; this.follow(); } else this.applyFollow();
      this.wake();
    }
    /* the partners' turn in the ending: the chip turns slowly in the 3D view with every partner's and supporter's
       name around its edges. The turn is timed from a shared start, so both views show the same angle. */
    setShowcase(on) {
      if (on === !!this.showcase) return;
      this.showcase = on;
      if (on) {
        if (!ST.state.switching || ST.state.spinStart == null) ST.state.spinStart = performance.now();
        this.following = true; this.paintStatus(); if (this.padId) this.showPad(null);
      }
      this.applyFollow(); this.wake();
    }
    /* move the map with the pointer: the chip point under the finger stays under the finger */
    panBy(dx, dy, immediate, ax = 0, ay = 0) {
      const a = this.unproject(ax - dx, ay - dy, this.tgt), b = this.unproject(ax, ay, this.tgt);
      this.tgt.x = ST.clamp(this.tgt.x - (b.x - a.x), 0, L.width); this.tgt.y = ST.clamp(this.tgt.y - (b.y - a.y), 0, L.height);
      if (immediate) { this.cam.x = this.tgt.x; this.cam.y = this.tgt.y; }
      this.wake();
    }
    offset(clientX, clientY) { const r = this.viewport.getBoundingClientRect(); return [clientX - r.left - r.width / 2, clientY - r.top - r.height / 2]; }
    zoomAt(clientX, clientY, factor, immediate) {
      const r = this.viewport.getBoundingClientRect(), ox = clientX - r.left - r.width / 2, oy = clientY - r.top - r.height / 2;
      const z0 = this.tgt.z, z1 = ST.clamp(z0 * factor, MIN_Z, MAX_Z);
      const w0 = this.unproject(ox, oy, this.tgt), w1 = this.unproject(ox, oy, { ...this.tgt, z: z1 });
      this.tgt.z = z1;
      this.tgt.x = ST.clamp(this.tgt.x + w0.x - w1.x, 0, L.width); this.tgt.y = ST.clamp(this.tgt.y + w0.y - w1.y, 0, L.height);
      if (immediate) Object.assign(this.cam, { x: this.tgt.x, y: this.tgt.y, z: this.tgt.z });
      this.wake();
    }
    zoomBy(f) { const r = this.viewport.getBoundingClientRect(); this.zoomAt(r.left + r.width / 2, r.top + r.height / 2, f); }

    /* ---------- modes of the camera ---------- */
    free() { if (this.following) { this.following = false; this.paintStatus(); } }
    follow() { this.following = true; this.paintStatus(); this.applyFollow(); this.wake(); }
    applyFollow() {
      if (this.expanded && !this.following) return;
      /* phones (strip / badge): the current block fills the little frame, and the camera moves block to block */
      if (this.mini && !this.expanded) {
        const b = this.pageFocus != null && L.blocks[(sections[this.pageFocus] || {}).id];
        if (b && this.W) Object.assign(this.tgt, { x: b.x + b.w / 2, y: b.y + b.h / 2, z: Math.min(.9 * this.W / b.w, .9 * this.H / b.h) / this.fit, tilt: 0 });
        else Object.assign(this.tgt, { x: L.width / 2, y: L.height / 2, z: 1, tilt: 0 });
        return;
      }
      if (this.focusBlock && this.W) {
        const fitOf = i => { const b = L.blocks[(sections[i] || {}).id]; if (!b) return { x: L.width / 2, y: L.height / 2, z: 1 };
          return { x: b.x + b.w / 2, y: b.y + b.h / 2, z: Math.min(.88 * this.W / b.w, .88 * this.H / b.h) / this.fit }; };
        const i0 = Math.floor(this.p), i1 = Math.min(sections.length - 1, i0 + 1), t = ST.dwell(this.p - i0), a = fitOf(i0), b = fitOf(i1);
        Object.assign(this.tgt, { x: ST.lerp(a.x, b.x, t), y: ST.lerp(a.y, b.y, t), z: ST.lerp(a.z, b.z, t), tilt: 0 });
        return;
      }
      if (this.showcase) { Object.assign(this.tgt, { x: L.width / 2, y: L.height / 2, z: .9, tilt: 1 }); return; }
      if (this.locked) { const st = this.storyTilt == null ? 1 : this.storyTilt; Object.assign(this.tgt, { x: L.width / 2, y: L.height / 2 - 30 * st, z: ST.menuLayout && innerWidth < 900 ? 1.03 : .9, tilt: st }); return; }   /* the opening object (the film's last frames set it flat: storyTilt) */
      /* the ending shows the whole chip; Top / 3D still applies (except while it goes into the package: top view) */
      const c = cameraAt(this.p), o = ST.smoothstep(this.outro || 0), v = this.packing ? 0 : (this.locked || this.view === 'tilt') ? 1 : 0;
      Object.assign(this.tgt, { x: ST.lerp(c.x, L.width / 2, o), y: ST.lerp(c.y, L.height / 2, o), z: ST.lerp(c.z, 1, o), tilt: v });
    }
    setView(v) {
      this.view = v; this.tgt.tilt = v === 'tilt' ? 1 : 0;
      try { localStorage.setItem('st-map-view', v); } catch (e) {}
      this.paintView(); this.wake();
    }
    paintView() { this.frame.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === (this.expanded && this.tgt.tilt === 0 ? 'top' : this.view)))); }
    paintStatus() {
      this.status.dataset.state = this.following ? 'follow' : 'free';
      this.status.querySelector('.cm-status-text').textContent = ST.text(this.following ? 'mapFollow' : 'mapFree');
    }
    flashHint(msg) {
      this.hint.textContent = msg; this.hint.classList.add('is-on');
      clearTimeout(this.hintT); this.hintT = setTimeout(() => this.hint.classList.remove('is-on'), 1400);
    }

    /* with pages: the module of the page in front (null: the main page), and the part being read ('module/cell') */
    setPage(i) { if (i === this.pageFocus) return; this.pageFocus = i; this.frame.classList.toggle('on-page', i != null); this.applyFollow(); this.wake(); }
    setCell(key) {
      if (key === this.cellKey) return; this.cellKey = key;
      this.frame.querySelectorAll('.cm-cells button').forEach(b => { b.classList.toggle('is-sub', b.dataset.path === key); b.classList.toggle('is-in', !!key && key.startsWith(b.dataset.path + '/')); });
      const mod = key && key.split('/')[0];
      this.blocks.forEach(b => b.el.classList.toggle('is-lit', b.s.id === mod));
      this.frame.classList.toggle('has-lit', !!mod);
    }
    setSeen(keys) {
      const k = (keys || []).join('|'); if (k === this.seenKey) return; this.seenKey = k;
      const set = new Set(keys || []);
      this.frame.querySelectorAll('.cm-cells button').forEach(b => b.classList.toggle('is-seen', set.has(b.dataset.path)));
    }
    /* the page tells the map where the reader is (0…8, fractional) */
    setScroll(p) { if (p === this.p) return; this.p = p; if (this.following) this.applyFollow(); this.wake(); }
    setActive(i) {
      if (i === this.index) return;
      this.index = i;
      if (this.padId) this.showPad(null);
      this.blocks.forEach(b => b.el.classList.toggle('is-active', b.i === i));
      if (!this.following && !this.expanded && !this.pointers.size) this.follow();   // a new section brings the camera back
    }

    /* ---------- transitions with the 3D journey ---------- */
    /* dive into the active block before the 3D view takes over */
    dive(index) {
      this.free(); this.anim = true;
      const from = { ...this.cam }, to = { ...stop(Math.max(1, index), DIVE_ZOOM), tilt: 1, dive: 1 };
      return ST.tween(700, t => { for (const k in to) this.cam[k] = ST.lerp(from[k], to[k], t); Object.assign(this.tgt, this.cam); this.draw(); }, t => t * t * t)
        .then(() => { this.anim = false; });
    }
    /* coming back from 3D: start inside the block, then rise to the reading view */
    surface(index) {
      const dive = { ...stop(Math.max(1, index), DIVE_ZOOM), tilt: 1, dive: 1 };
      Object.assign(this.cam, dive); Object.assign(this.tgt, dive); this.draw();
    }
    rise() {
      this.following = true; this.paintStatus(); this.anim = true;
      const from = { ...this.cam };
      return ST.tween(1100, t => {
        const c = cameraAt(this.p), to = { x: c.x, y: c.y, z: c.z, tilt: this.view === 'tilt' ? 1 : 0, dive: 0 };
        for (const k in to) this.cam[k] = ST.lerp(from[k], to[k], t);
        Object.assign(this.tgt, this.cam); this.draw();
      }, ST.easeOut).then(() => { this.anim = false; this.wake(); });
    }

    // Rasterize the die once. The closing sequence only moves this bitmap,
    // so its flight never changes the interactive map's camera or layout.
    diePreview() {
      if (this.preview) return this.preview;
      const image = document.createElement('canvas');
      image.className = 'eco-die-flight';
      image.setAttribute('aria-hidden', 'true');
      image.width = 1080; image.height = 820;
      const c = image.getContext('2d');
      c.fillStyle = '#10272d';
      c.fillRect(0, 0, 1080, 820);
      c.translate(40, 30);
      c.lineWidth = 3;
      c.strokeStyle = '#609899';
      c.strokeRect(0, 0, 1000, 760);
      c.strokeStyle = '#467e80';
      c.stroke(new Path2D(L.route));
      for (const { x, y, w, h, kind } of Object.values(L.blocks)) {
        const power = kind === 'power';
        c.fillStyle = power ? '#564426' : '#214449';
        c.strokeStyle = power ? '#eac883' : '#5c9697';
        c.fillRect(x, y, w, h);
        c.strokeRect(x, y, w, h);
        c.fillStyle = power ? '#382f1e' : '#142e32';
        for (let u = 14; u + 30 < w; u += 38) {
          for (let v = 15; v + 24 < h; v += 34) c.fillRect(x + u, y + v, 30, 24);
        }
      }
      c.fillStyle = '#eac883';
      for (let x = 30; x < 1000; x += 60) for (const y of [-18, 762]) c.fillRect(x, y, 22, 16);
      for (let y = 36; y < 750; y += 60) for (const x of [-18, 1002]) c.fillRect(x, y, 16, 22);
      document.body.append(image);
      this.preview = image;
      return image;
    }

    setExpanded(on) {
      if (on === this.expanded) return;
      this.pointers.clear(); this.pinch = null; this.moved = 0; this.viewport.classList.remove('is-dragging');
      // Keep the live map available to hit testing. A document-wide view
      // transition replaces it with a snapshot while WebKit composites it.
      this.expanded = on; this.frame.classList.toggle('is-expanded', on);
      document.documentElement.classList.toggle('map-expanded', on);
      const b = this.frame.querySelector('.cm-expand'); b.dataset.uiLabel = on ? 'collapse' : 'expand'; b.setAttribute('aria-label', ST.text(b.dataset.uiLabel));
      if (on && ST.menuLayout) {
        // Always open on the complete floorplan, independent of the corner card's zoom.
        this.free();
        Object.assign(this.tgt, { x: L.width / 2, y: L.height / 2, z: 1, tilt: 0 });
        Object.assign(this.cam, this.tgt);
        this.paintView();
      }
      this.resize();
      if (on) this.viewport.focus({ preventScroll: true }); else this.follow();
    }

    /* ---------- drawing ---------- */
    resize() {
      /* layout size, not the on-screen box: the 3D intro's dive scales the stage with a CSS transform */
      const v = this.viewport, r = v.getBoundingClientRect();
      this.W = v.offsetWidth || r.width; this.H = v.offsetHeight || r.height;
      this.fit = Math.max(.05, Math.min(this.W / 1080, this.H / 820));
      if (this.following && (this.focusBlock || this.locked || this.mini)) { this.applyFollow(); this.wake(); }
      this.draw();
    }
    wake() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.tick(t)); } }
    tick(now) {
      this.raf = 0;
      const dt = Math.max(0, Math.min(64, now - this.last)); this.last = now;
      const k = ST.state.reduced ? 1 : 1 - Math.pow(1 - .14, dt / 16.67);
      let busy = false;
      /* the turn: follow the shared clock while showing the partners; afterwards settle on the nearest full turn */
      const TURN = Math.PI * 2;
      if (this.showcase) { this.tgt.spin = (now - ST.state.spinStart) / 1000 * TURN / 26; if (ST.state.switching || ST.state.reduced) this.cam.spin = this.tgt.spin; busy = true; }
      else if (this.cam.spin) { this.tgt.spin = Math.round(this.cam.spin / TURN) * TURN; }
      if (this.tgt.spin != null && !this.anim) {
        const d = this.tgt.spin - (this.cam.spin || 0);
        if (Math.abs(d) > .0005) { this.cam.spin = (this.cam.spin || 0) + d * k * .6; busy = true; }
        else { this.cam.spin = this.tgt.spin; if (!this.showcase) this.cam.spin = this.tgt.spin = 0; }
      }
      if (!this.anim) for (const key of ['x', 'y', 'z', 'tilt', 'dive', 'flip']) {
        const d = this.tgt[key] - this.cam[key];
        if (Math.abs(d) > (key === 'x' || key === 'y' ? .02 : .0004)) { this.cam[key] += d * k; busy = true; } else this.cam[key] = this.tgt[key];
      }
      this.draw();
      if (busy) this.wake();
    }
    draw() {
      if (!this.W) return;
      const c = this.cam, s = this.scaleOf(c), cy = this.lookY(c), { rx, rz } = this.angles(c);
      const flat = c.tilt < .002 && c.dive < .002 && !c.spin && c.flip < .0005;   // pure top view: a plain 2D transform keeps text sharp when zoomed
      this.world.style.transform = `translate(${(this.W / 2).toFixed(1)}px,${(this.H / 2).toFixed(1)}px) scale(${s.toFixed(4)})` +
        (flat ? '' : ` perspective(1500px) rotateX(${(rx * 180 / Math.PI).toFixed(2)}deg) rotateZ(${(rz * 180 / Math.PI).toFixed(2)}deg)`) +
        ` translate(${(-c.x).toFixed(1)}px,${(-cy).toFixed(1)}px)` +
        (c.flip > .0005 ? ` translate3d(${L.width / 2}px,${L.height / 2}px,-15px) rotateY(${(c.flip * 180).toFixed(2)}deg) translate3d(${-L.width / 2}px,${-L.height / 2}px,15px)` : '');
      this.frame.classList.toggle('is-flat', flat);
      this.frame.classList.toggle('is-under', c.flip > .5);   /* past half-way the I/O side faces you */
      this.frame.style.setProperty('--tilt', c.tilt.toFixed(3));
      this.frame.style.setProperty('--inv', (1 / s).toFixed(3));
      /* level of detail: when blocks are big enough on screen, show their paths */
      this.frame.classList.toggle('lod-detail', s >= .75);
      const zoom = Math.round(c.z * 100) + '%';
      if (this.zval.textContent !== zoom) this.zval.textContent = zoom;
      /* blocks rise as the reader approaches them */
      const pi = sections.findIndex(sc => sc.id === L.power);
      this.blocks.forEach(b => {
        const near = ST.clamp(1 - Math.abs(this.p - b.i) * 1.4);
        let lift = (4 + 26 * ST.smoothstep(near)) * c.tilt + 2;
        /* the power unit runs along the front edge: raised, it covered the sides of the blocks rising behind it
           (Impact, Community, Transparency), so it stays flat until the reader reaches Support itself */
        if (b.i === pi && this.p < pi - .35) lift = 2;
        b.el.style.setProperty('--near', near.toFixed(3));
        b.el.style.setProperty('--lift', lift.toFixed(2) + 'px');
      });
      this.mmRects.forEach(r => r.classList.toggle('is-active', +r.dataset.index === this.index));
      this.frame.style.setProperty('--power', (pi > 0 ? ST.clamp(1 - Math.abs(this.p - pi) * 1.4) : 0).toFixed(3));
      /* signal along the trace — always tied to the page, not the camera */
      const dist = this.route.distanceAt(this.p), q = this.route.at(dist);
      this.net.style.strokeDashoffset = (this.route.total - dist).toFixed(1);
      this.signal.setAttribute('cx', q.x); this.signal.setAttribute('cy', q.y);
      this.halo.setAttribute('cx', q.x); this.halo.setAttribute('cy', q.y);
      /* minimap viewport (approximate in 3D view) */
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => { const w = this.unproject(sx * this.W / 2, sy * this.H / 2); return `${(c.x + w.x).toFixed(0)},${(cy + w.y).toFixed(0)}`; });
      this.mmView.setAttribute('points', pts.join(' '));
      this.frame.classList.toggle('is-zoomed', c.z > 1.12);
      this.placeSupporters(s);
    }
  }
  ST.ChipMap = ChipMap;
  ST.chipCameraAt = cameraAt;
})();
