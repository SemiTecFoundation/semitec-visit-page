/* ==========================================================================
   The opening story, shared by both views.
     0  the empty chip floats in the middle, with the SemiTec Foundation name
     1  it moves aside; on the right, the foundation at a glance (numbers, what's next)
     2… one card per group of sections (SITE_CONTENT.story.groups) introduces them; each flies into the chip and becomes its block
     …  the connections, then the edge contacts (partners, supporters, free)
     last 2D: the two ways to explore · 3D: start the journey
   html(mode) builds the screen, apply(root, P, map, phone) shows step P (fractional) and returns
   where the chip floats (relative to root). 2D drives P by the scroll (mode-read.js), the 3D view by
   the wheel, touch and keys before its journey begins (mode-signal.js).
   ========================================================================== */
(function () {
  const ST = window.ST, sections = SITE_CONTENT.sections;
  /* groups of sections from SITE_CONTENT.story.groups (ids); any section on the chip but not in a group gets its own */
  function storyGroups() {
    const on = storySections(), byId = id => on.find(s => s.id === id), used = new Set(), out = [];
    for (const g of (SITE_CONTENT.story || {}).groups || []) { const list = g.map(byId).filter(Boolean).filter(s => !used.has(s.id)); if (list.length) { list.forEach(s => used.add(s.id)); out.push(list); } }
    on.filter(s => !used.has(s.id)).forEach(s => out.push([s]));
    return out;
  }
  const storySections = () => sections.slice(1).filter(s => CHIP_LAYOUT && buildChipLayout(sections, CHIP_LAYOUT, SITE_CONTENT.partners || []).blocks[s.id]);
  /* which side each text stands on (the drawing takes the other): the first on the left; from the Open Groups on the
     right; from the map of Armenia (step 11) to the end on the left again */
  const MAP_STEP = 11;
  /* the two ways (the last card) stand on the right: the chip moves aside to the left */
  function storySide(k, n) { if (ST.menuLayout) return 1;   /* plays by itself: the text always on the right */
    return k === n - 1 || (k >= 1 && k < Math.min(MAP_STEP, n - 1)) ? 1 : -1; }
  const filmBrief = [
    ['SemiTec helps students, researchers, and engineers build semiconductor skills in Armenia.', 'ՍեմիԹեքն օգնում է Հայաստանի ուսանողներին, հետազոտողներին ու ինժեներներին զարգացնել կիսահաղորդչային ոլորտի հմտությունները։'],
    ['In Open Groups, engineers, researchers, and educators decide what students need to learn next.', 'Բաց խմբերում ինժեներները, հետազոտողներն ու դասախոսները միասին որոշում են, թե ուսանողներն ինչ պետք է սովորեն հաջորդիվ։'],
    ['Learn at your own pace with free courses, labs, and projects from SemiTec Academy.', 'Սովորեք ձեր տեմպով ՍեմիԹեք ակադեմիայի անվճար դասընթացների, լաբորատոր աշխատանքների և նախագծերի միջոցով։'],
    ['Students turn theory into practice by programming boards, studying chips, and measuring real signals.', 'Ուսանողները գործնականում կիրառում են տեսությունը՝ ծրագրավորելով տախտակներ, ուսումնասիրելով չիպեր և չափելով իրական ազդանշաններ։'],
    ['Students ask engineers and researchers about their work, career choices, and how the industry operates.', 'Ուսանողներն ինժեներներին ու հետազոտողներին հարցնում են նրանց աշխատանքի, մասնագիտական ընտրության և ոլորտի մասին։'],
    ['Conferences introduce students to industry problems. At hackathons, teams build solutions with mentors.', 'Գիտաժողովներում ուսանողները ծանոթանում են ոլորտի խնդիրներին, իսկ հաքաթոններում մենթորների հետ լուծումներ են մշակում։'],
    ['Students work with engineers and researchers on real projects, with support to publish their findings.', 'Ուսանողներն ինժեներների ու հետազոտողների հետ աշխատում են իրական նախագծերի վրա և աջակցություն ստանում արդյունքները հրապարակելու համար։'],
    ['Specialists return to teach courses, mentor students, and guide new projects.', 'Մասնագետները վերադառնում են՝ դասավանդելու, ուսանողներին ուղղորդելու և նոր նախագծեր ղեկավարելու։'],
    ['Each generation shares what it learned and improves the courses, labs, and projects for the next.', 'Յուրաքանչյուր սերունդ կիսվում է իր փորձով և բարելավում դասընթացները, լաբորատոր աշխատանքներն ու նախագծերը հաջորդ սերնդի համար։'],
    ['Ideas from labs and classrooms can become startups and products made in Armenia.', 'Լաբորատորիաներում ու լսարաններում ծնված գաղափարները կարող են դառնալ ստարտափներ և Հայաստանում ստեղծված արտադրանք։'],
    ['A strong engineering community can attract global semiconductor companies to build teams in Armenia.', 'Ինժեներների ուժեղ համայնքը կարող է խթանել, որ համաշխարհային կիսահաղորդչային ընկերությունները թիմեր ստեղծեն Հայաստանում։'],
    ['Labs and programs can give students in every region access to the same tools, courses, and mentors.', 'Լաբորատորիաներն ու ծրագրերը կարող են Հայաստանի բոլոր մարզերի ուսանողներին հասանելի դարձնել նույն գործիքները, դասընթացներն ու մենթորներին։'],
    ['Choose a module on the chip map to explore a section of the SemiTec website.', 'Ընտրեք չիպ-քարտեզի մոդուլը՝ ՍեմիԹեքի կայքի համապատասխան բաժինը բացելու համար։']
  ];
  function storyCards(mode) {
    /* the foundation's story, one text per step of the film (SITE_CONTENT.story.film), then the two ways on */
    const concise = mode === '2d' && ST.menuLayout;
    const fullLabel = ST.pick(['Read more', 'Կարդալ ավելին']);
    const cards = ((SITE_CONTENT.story || {}).film || []).map((it, i) => `<article class="story-card" data-card="film" data-i="${i}">
        <p class="sc-k">${ST.esc(ST.pick(it.kicker))}</p>
        <h3 class="sc-t">${ST.esc(ST.pick(it.title))}</h3>
        ${concise ? `<p class="sc-p">${ST.esc(ST.pick(filmBrief[i] || it.text))}</p>
        <button type="button" class="vp-chapter-details" data-op="read-chapter" data-chapter="${i}">${ST.esc(fullLabel)}</button>` : `
        <p class="sc-p">${ST.esc(ST.pick(it.text))}</p>${it.more ? `
        <p class="sc-p sc-more">${ST.esc(ST.pick(it.more))}</p>
        <button type="button" class="sc-more-btn" aria-expanded="false"><span class="sc-more-o">${ST.esc(ST.text('storyMore'))} +</span><span class="sc-more-c">${ST.esc(ST.text('storyLess'))} −</span></button>` : ''}${(it.goals || []).length ? `
        <dl class="sc-goals">${it.goals.map(g => `<div><dt>${ST.esc(ST.pick(g.when))}</dt><dd>${ST.esc(ST.pick(g.text))}</dd></div>`).join('')}</dl>` : ''}`}</article>`);
    cards.push(mode === '3d' ? `<article class="story-card is-final" data-card="final">
        <p class="sc-k">${ST.esc(ST.text('storyJourneyKicker'))}</p><h3 class="sc-t">${ST.esc(ST.text('storyJourneyTitle'))}</h3>
        <p class="sc-p">${ST.esc(ST.text('choose3dNote'))}</p>
        <div class="choose-options">
          <button type="button" class="choose-opt is-3d story-start"><span class="ms-icon ms-3d" aria-hidden="true"></span><span><strong>${ST.esc(ST.text('storyStart'))} ↓</strong><small>${ST.esc(ST.text('storyStartNote'))}</small></span></button>
        </div></article>` : `<article class="story-card is-final" data-card="final">
        <p class="sc-k">${ST.esc(ST.text('chooseKicker'))}</p><h3 class="sc-t">${ST.esc(ST.text('chooseTitle'))}</h3>
        <div class="choose-options">
          <div class="choose-opt"><span class="scroll-mouse" aria-hidden="true"><i></i></span><span><strong>${ST.esc(ST.text('chooseRead'))} ↓</strong><small>${ST.esc(ST.text('chooseReadNote'))}</small></span></div>
        </div></article>`);
    /* in turn on the left and on the right of the film; the last one (the two ways) on the right of the chip */
    return cards.map((c, k) => c.replace('class="story-card', `class="story-card ${storySide(k, cards.length) > 0 ? 'is-right' : 'is-left'}`)).join('');
  }

  let last = -1;
  /* "Read more" / "Show less" on a step whose whole text does not fit beside the film */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.sc-more-btn'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const card = b.closest('.story-card'), root = card.closest('.choose-pin,.intro-root'), open = !card.classList.contains('is-open');
    if (open && card._openOK === false && ST.openTextSheet) {
      /* too long to open beside the film (a small phone): the whole text in the reading window */
      const it = ((SITE_CONTENT.story || {}).film || [])[+card.dataset.i]; if (!it) return;
      ST.openTextSheet(ST.pick(it.title), [it.text, it.more, ...(it.goals || []).map(g => [0, 1].map(l => g.when[l] + ' — ' + g.text[l]))].filter(Boolean));
      return;
    }
    card.classList.toggle('is-open', open); b.setAttribute('aria-expanded', String(open));
    if (root && root._apply) ST.story.apply(root, ...root._apply);
  }, true);
  ST.story = {
    html(mode) {
      const landing = mode === '2d' && ST.menuLayout;
      return `<div class="story-head">${landing ? '' : `<p class="sec-eyebrow"><span class="sec-rule" aria-hidden="true"></span><span>${ST.esc(ST.text('fabKicker'))}</span></p>`}
          <h2 class="choose-title">${ST.esc(ST.text('fabTitle'))}</h2></div>
        <div class="fab-film" aria-hidden="true"></div>
        <div class="choose-stage" aria-hidden="true"></div>
        <div class="story-cards">${storyCards(mode)}</div>
        <p class="story-hint"><span class="scroll-mouse" aria-hidden="true"><i></i></span><span class="sh-long">${ST.esc(ST.text('fabScroll2'))}</span><span class="sh-short">${ST.esc(ST.text('fabScrollShort'))}</span></p>${mode === '3d' ? '' : `
        <button type="button" class="story-skip is-2d">${ST.esc(ST.text('storySkip'))} →</button>`}`;
    },
    /* step s of the film rests at P = s (0 the mountains … the closed package); then the package opens and the camera
       looks down at the die (the film ends at E = ST.film.end()), the chip map comes in and the two ways appear;
       length() is the end of the opening, rests() the places a step stops */
    length() { return ST.film ? ST.film.last() : 15; },
    rests() { return ST.film ? ST.film.rests() : [...Array(13).keys(), 15]; },
    /* The foundation's story beside a rendered film (js/film.js), played one step at a time. The text has no frame: it stands in
       the free space beside the film, right and left in turn, and the film moves to the other side. In the last
       frames the camera looks straight down at the finished die; the film is then scaled so that die lies exactly
       on the chip map's die, the map fades in over it and tilts up: one object from the film to the page. */
    apply(root, P, map, phone) {
      root._apply = [P, map, phone];
      const cards = root._cards ||= [...root.querySelectorAll('.story-card')], n = cards.length;
      const pr = root.getBoundingClientRect(), W = pr.width, H = pr.height;
      const fixed = !phone && root.classList.contains('op-root');   /* plays by itself: the drawing left, the text right */
      const headH = phone ? 96 : fixed ? 64 : 124, pad = phone ? 12 : W * .04;
      let mid = phone ? { l: pad, t: headH - 8, w: W - 2 * pad, h: H * .4 } : { l: W * .22, t: headH, w: W * .56, h: H - headH - 60 };
      let aside = phone ? { l: pad, t: headH - 8, w: W - 2 * pad, h: H * .36 } : { l: pad, t: headH, w: W * .54 - pad, h: H - headH - 40 };
      if (fixed) {
        /* the drawing's place: about 60% of the width, 16:9, with the steps under it; the group centred in the height */
        const w0 = W * .6 - pad, h0 = Math.min(w0 * 9 / 16, H - headH - 120), w = h0 * 16 / 9;
        const t = Math.max(headH, Math.round((H - (h0 + 96)) / 2 + 18));
        mid = aside = { l: pad, t, w, h: h0 };
        root._box = mid;
      }
      const E = ST.film ? ST.film.end() : 13.6;   // the film's last frame
      const shift = ST.smoothstep(ST.clamp((P - (E + .4)) / .55));
      const cr = { l: ST.lerp(mid.l, aside.l, shift), t: ST.lerp(mid.t, aside.t, shift), w: ST.lerp(mid.w, aside.w, shift), h: ST.lerp(mid.h, aside.h, shift) };
      root.style.setProperty('--shift', shift.toFixed(3));
      const sideOf = k => storySide(k, n);
      /* step s plays from P = s-1 to s: first the move to the next station, then the work; its text (card s) is on
         from the end of the move (ST.film.textP) until the next step starts */
      const textIn = s => s === 0 ? -1 : ST.film ? ST.film.textP(s) : s - .7;
      const steps = n - 1, blockAt = x => x > steps - 1 ? n - 1 : Math.max(0, Math.ceil(x - .001));
      /* the film */
      const holder = root.querySelector('.fab-film');
      if (!root._film && ST.film) root._film = ST.film.attach(holder);
      let align = null;
      const RV = (ST.film && ST.film.reveal) || { align: [-.3, 0], map: [-.15, .05] };
      const k = ST.smoothstep(ST.clamp((P - (E + RV.align[0])) / (RV.align[1] - RV.align[0])));
      if (k > 0 && P < E + .14 && map && map.frame) {
        const world = map.frame.querySelector('.cm-world'), r = world && world.getBoundingClientRect();
        if (r && r.width) align = { l: r.left - pr.left, t: r.top - pr.top, w: r.width, h: r.height, k };
      }
      /* in place (the opening pinned under the header): the film may play its first animation */
      /* going back, the drawing moves to the earlier step's side as soon as this step's text has gone, so the earlier
         text never comes in over the drawing */
      let side = sideOf(blockAt(P));
      if (root._film && root._film.heading && root._film.heading() < 0) { const s = blockAt(P); if (s > 0 && P < textIn(s) - .12) side = sideOf(s - 1); }
      if (root._film && root._film.box) root._film.box(fixed ? mid : null);
      if (root._film) root._film.set(P, phone || fixed || P > steps - 1 ? 0 : side, align, pr.top < 160 && pr.bottom > H * .6);
      holder.style.opacity = (1 - ST.clamp((P - (E + .02)) / .12)).toFixed(3);
      /* the chip map: flat and still under the film's last frame, then it fades in over it and tilts up */
      if (map && map.frame) {
        map.frame.style.opacity = P < E + RV.map[0] ? '0' : P >= E + RV.map[1] ? '' : ST.clamp((P - (E + RV.map[0])) / (RV.map[1] - RV.map[0])).toFixed(3);
        /* until it is there, the (invisible) chip map takes no clicks: nothing in the opening leads anywhere */
        map.frame.classList.toggle('is-asleep', P < E + .3);
        const tilt = phone && ST.menuLayout ? 0 : ST.smoothstep(ST.clamp((P - (E + .15)) / .45));
        if (map.storyTilt !== tilt) { map.storyTilt = tilt; map.frame.classList.toggle('is-flat', tilt < .99); if (map.applyFollow) map.applyFollow(); if (map.wake) map.wake(); }
      }
      /* every text fits between the title (on phones: the film) and the bottom of the free space — above
         "Skip the intro" and the bottom bar: centred there, and made a little smaller when it is too tall */
      const navEl = document.querySelector('.chapter-nav'), skipEl = root.querySelector('.story-skip') || (root.parentElement && root.parentElement.querySelector('.story-skip'));
      const nr = navEl ? navEl.getBoundingClientRect() : null, sr = skipEl ? skipEl.getBoundingClientRect() : null;
      const sTop = sr && sr.height ? sr.top - pr.top : H;   /* "Skip the intro" counts only where it stands under the text, not in the drawing's corner */
      const controls = phone ? root.querySelector('.vp-story-nav') : null;
      const controlTop = controls?.offsetHeight ? controls.getBoundingClientRect().top - pr.top : H;
      const lowest = Math.min(H, nr && nr.height && nr.top < innerHeight ? nr.top - pr.top : H, sTop > H * .55 ? sTop : H, controlTop) - (phone ? 10 : 18);
      /* small phones: the drawing fills the top half; a text opened with "Read more" makes it a lower band */
      const small = phone && W < 600;
      /* phones, when it plays by itself: the whole text in the free space under the steps, no "Read more"; a long one scrolls in its place */
      const full = small && root.classList.contains('op-root');
      root.classList.toggle('is-full', full);
      if (root._film && root._film.compact) root._film.compact(full);   /* a lower drawing band leaves the text more room */
      const reading = !full && small && cards.some(c => c.classList.contains('is-open') && c.classList.contains('is-on'));
      if (root._film && root._film.reading) root._film.reading(reading);
      const highest = phone ? (root._film && root._film.bandBottom ? root._film.bandBottom(H, W) : 96 + H * .36) + (small ? 14 : 8) + (root.classList.contains('op-root') ? 52 : 0) : fixed ? mid.t : headH + 14;
      root.classList.toggle('is-small', small);
      /* phones: the scroll hint (before the first step) stands in the free strip at the foot of the film, so it
         meets neither the first text nor "Skip the intro" */
      const hintNode = root.querySelector('.story-hint');
      if (hintNode) { hintNode.style.top = phone ? Math.round(highest - 6 - hintNode.offsetHeight) + 'px' : ''; hintNode.style.bottom = phone ? 'auto' : ''; }
      /* a step whose whole text does not fit there shows its first paragraph and "Read more"; opened, the text
         rises over the film (on phones) and is shown whole on a plain background */
      const key = W + '|' + H + '|' + document.documentElement.lang;
      const headEl = root.querySelector('.story-head'), titleB = headEl ? headEl.getBoundingClientRect().bottom - pr.top : headH;
      const fit = card => {
        const more = card.querySelector('.sc-more'), goals = card.querySelector('.sc-goals');
        if (more && card._mk !== key) {
          /* heights of the whole text, without the second paragraph, and without the goals too */
          const was = card.className; card.classList.remove('is-brief', 'is-brief2', 'is-open');
          card._h0 = card.offsetHeight; card.classList.add('is-brief'); card._h1 = card.offsetHeight;
          card.classList.add('is-brief2'); card._h2 = card.offsetHeight; card.className = was; card._mk = key;
        }
        const open = card.classList.contains('is-open'), top0 = open && phone && !small ? titleB + 18 : highest;
        const room = Math.max(60, lowest - top0), roomC = Math.max(60, lowest - highest);
        /* small phones: every step shows its title and two lines first, the rest behind "Read more" */
        if (full) {
          card.classList.remove('has-brief', 'is-brief', 'is-brief2', 'is-open');
          const room = Math.max(80, lowest - highest);
          if (card._room !== room) { card._room = room; card.style.maxHeight = room + 'px'; }
          card.classList.toggle('is-scrolled', card.scrollTop > 4);
          card.classList.toggle('has-over', card.scrollHeight > card.clientHeight + 4 && card.scrollTop + card.clientHeight < card.scrollHeight - 4);
          if (card._top !== Math.round(highest)) { card._top = Math.round(highest); card.style.top = card._top + 'px'; card.style.marginTop = '0px'; }
          card.style.transformOrigin = '0 0';
          return 1;
        }
        if (card._room != null) { card._room = null; card.style.maxHeight = ''; card.classList.remove('has-over'); }
        const lvl = small && more ? (goals ? 2 : 1) : !more || card._h0 * .9 <= roomC ? 0 : !goals || card._h1 * .85 <= roomC ? 1 : 2;
        card._openOK = small || !more || card._h0 * .85 <= Math.max(60, lowest - (phone ? titleB + 18 : highest));
        card.classList.toggle('has-brief', lvl > 0);
        card.classList.toggle('is-brief', lvl > 0 && !open);
        card.classList.toggle('is-brief2', lvl > 1 && !open);
        const h = card.offsetHeight;
        const k = h > room ? Math.max(.62, room / h) : 1;
        const top = top0;   /* every text starts at the top of the free space, level with the top of the drawing */
        if (card._top !== Math.round(top)) { card._top = Math.round(top); card.style.top = card._top + 'px'; card.style.marginTop = '0px'; }
        card.style.transformOrigin = card.classList.contains('is-right') && !phone ? '100% 0' : '0 0';
        return k;
      };
      /* the text: each comes in as its step's work begins and stays until the next step starts */
      cards.forEach((card, k) => {
        let op, y;
        if (k === n - 1) { op = ST.clamp((P - (E + .5)) / .4); y = (1 - op) * 24; }
        else {
          const ti = textIn(k), inn = ST.smoothstep(ST.clamp((P - (ti - .12)) / .12)), out = ST.smoothstep(ST.clamp((P - k) / .06));
          op = inn * (1 - out); y = (1 - inn) * 18 - out * 18;
        }
        // Only the incoming and outgoing cards need layout. Leave the others
        // inert without forcing style and height calculations for every step.
        if (!op && card.inert && card.style.opacity === '0') return;
        if (!op) card.scrollTop = 0;
        const f = op ? fit(card) : 1;
        card.style.opacity = op.toFixed(3);
        card.style.transform = `translateY(${y.toFixed(1)}px)` + (f < .999 ? ` scale(${f.toFixed(3)})` : '');
        if (op < .5 && card.classList.contains('is-open')) { card.classList.remove('is-open'); const b = card.querySelector('.sc-more-btn'); if (b) b.setAttribute('aria-expanded', 'false'); }
        card.classList.toggle('is-on', op > .5);
        if (card.inert !== (op < .5)) card.inert = op < .5;
      });
      if (map && map.setStory && map.built !== 1) map.setStory({ blocks: Array((ST.chipModules || sections).length).fill(1), route: 1, pads: 1 });
      const s = Math.floor(P);
      if (s !== last) { if (last >= 0 && ST.sound) ST.sound.tick(); last = s; }
      root.classList.toggle('is-ready', P >= E + .4);
      const skip = root.querySelector('.story-skip.is-2d');
      if (skip) { const o = 1 - ST.clamp((P - (E - .2)) / .4); skip.style.opacity = o.toFixed(3); skip.style.pointerEvents = o < .5 ? 'none' : ''; if (skip.tabIndex !== (o < .5 ? -1 : 0)) skip.tabIndex = o < .5 ? -1 : 0; }
      const hint = root.querySelector('.story-hint'); if (hint) hint.style.opacity = (1 - ST.clamp(P / .4)).toFixed(3);
      return cr;
    }
  };
})();
