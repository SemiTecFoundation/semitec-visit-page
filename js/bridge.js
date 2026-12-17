/* ==========================================================================
   The opening: our mission, drawn on the page (2D canvas, no video). It replaces the rendered chip film
   (js/film.js) with the same interface, so js/story.js and the two views use it unchanged:
   ST.film = { attach, timeOf, pOf, textP, end, last, rests, … }.
   Nothing is there at first; the scene is built step by step, and the camera moves close to each new part:
     0  our mission: a student, a researcher and an engineer appear (played once the opening is in place: the
        "intro", before the first scroll)
     1  the Open Groups: industry engineers, researchers and lecturers (university chairs) sit around one table;
        what they discuss (challenges, gaps, solutions) goes up on the board, again and again
     2  01 SemiTec Academy rises (free self-learning): the board's solutions become courses; a student learns
     3  02 advanced labs rise: the student works part by part — computer, board, chip (microscope),
        oscilloscope; afterwards they keep working while the visitor reads, and finish the part they are on
        before they leave (or go back)
     4  03 event series rise: students, engineers and researchers at one table, a SemiTec moderator; students ask,
        engineers answer; the topics come from the Open Groups
     5  04 conferences and hackathons rise: engineers speak; problems reach the student; a team turns them into
        a first solution (a small chip)
     6  05 projects and papers rise: a researcher supervises; the project becomes a published paper (the medal:
        a scholarship); the student levels up into an engineer
     7  giving back: the engineer returns to the Academy to mentor a new student
     8  the loop: students keep climbing, engineers keep coming back to the table
     9  startups: the street goes on beyond the levels; the engineer and two students found a startup, a product
        "made in Armenia", a second one grows from a seed
    10  global companies: towers rise further along the street, the world's companies arrive (logos fly in),
        people walk in to work
    11  beyond the capital: the scene makes room for the map of Armenia; every region is connected with Yerevan
        (Gyumri, Vanadzor, Goris named), with labs, schools and companies and their people
    12  the chip: the map condenses into the chip's die and a package closes over it (SemiTec on its lid); it waits
        there for the next scroll
     then the package moves onto the page's chip map (DIE), the chip map comes in under it, and the lid and the
     package go: what is left is the page's own chip, its sections (see ST.film.reveal and js/story.js).
   No names: the people stand for students, researchers, lecturers and engineers, not for anyone in particular.
   ========================================================================== */
(function () {
  const ST = window.ST;
  const N = 13, OPEN = 1.4, TAIL = 1.4, END = N - 1 + OPEN, LAST = END + TAIL;
  const SECS = [4.6, 4.8, 10, 6, 6, 6, 5, 5, 6, 6, 6.5, 5.5];   // seconds of play of steps 1 … 12 (the labs take longer: four parts)
  const OPEN_S = 3.4, TAIL_S = 1.7, INTRO_S = 2.6, PART_S = 3.6;
  const CALM = 1.3;                                         // seconds at the start of a step (the text and the drawing change places) that are never hurried
  const FW = 1152, FH = 648;                                // the drawing's own frame (like the old film)
  const DIE = { l: .3387494683265686, t: .2820562720298767, w: .3225010633468628, h: .4356968104839325 };   // where the chip map lies at the end
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const seg = (P, a, b) => sm((P - a) / (b - a));
  const TAU = Math.PI * 2;

  /* ---- the levels: a staircase from the Academy (left) to projects and papers (right), built one by one ---- */
  const BASE = 618;
  const L = [
    { x0: 70, x1: 230, y: 570 },      // 01 SemiTec Academy
    { x0: 270, x1: 470, y: 488 },     // 02 advanced labs
    { x0: 510, x1: 680, y: 406 },     // 03 event series
    { x0: 720, x1: 960, y: 324 },     // 04 conferences, hackathons
    { x0: 1000, x1: 1120, y: 242 }    // 05 projects, papers
  ];
  const rise = (P, i) => seg(P, i + 1, i + 1.2);   // level i rises at the start of step i + 2
  const T = {
    en: {
      levels: [['01', 'SEMITEC ACADEMY', 'FREE · SELF-LEARNING'], ['02', 'ADVANCED LABS'], ['03', 'EVENT SERIES', 'Q&A WITH ENGINEERS'], ['04', 'CONFERENCES', 'HACKATHONS'], ['05', 'PROJECTS', 'PAPERS']],
      table: ['OPEN TABLE', 'ENGINEERS · RESEARCHERS · LECTURERS'],
      board: ['CHALLENGES', 'GAPS', 'SOLUTIONS'],
      topics: 'TOPICS',
      who: 'STUDENTS · RESEARCHERS · ENGINEERS · ORGANISATIONS', partner: 'PARTNER',
      street: ['STARTUPS', 'GLOBAL CHIP COMPANIES'], made: 'MADE IN ARMENIA',
      cities: ['YEREVAN', 'GYUMRI', 'VANADZOR', 'GORIS']
    },
    hy: {
      levels: [['01', 'ՍԵՄԻԹԵՔ ԱԿԱԴԵՄԻԱ', 'ԱՆՎՃԱՐ · ԻՆՔՆՈՒՐՈՒՅՆ'], ['02', 'ԺԱՄԱՆԱԿԱԿԻՑ', 'ԼԱԲՈՐԱՏՈՐԻԱՆԵՐ'], ['03', 'ՄԻՋՈՑԱՌՈՒՄՆԵՐԻ', 'ՇԱՐՔ'], ['04', 'ԳԻՏԱԺՈՂՈՎՆԵՐ', 'ՀԱՔԱԹՈՆՆԵՐ'], ['05', 'ՆԱԽԱԳԾԵՐ', 'ՀՈԴՎԱԾՆԵՐ']],
      table: ['ԲԱՑ ՍԵՂԱՆ', 'ԻՆԺԵՆԵՐՆԵՐ · ՀԵՏԱԶՈՏՈՂՆԵՐ · ԴԱՍԱԽՈՍՆԵՐ'],
      board: ['ԽՆԴԻՐՆԵՐ', 'ԲԱՑԵՐ', 'ԼՈՒԾՈՒՄՆԵՐ'],
      topics: 'ԹԵՄԱՆԵՐ',
      who: 'ՈՒՍԱՆՈՂՆԵՐ · ՀԵՏԱԶՈՏՈՂՆԵՐ · ԻՆԺԵՆԵՐՆԵՐ · ԿԱԶՄԱԿԵՐՊՈՒԹՅՈՒՆՆԵՐ', partner: 'ԳՈՐԾԸՆԿԵՐ',
      street: ['ՍՏԱՐՏԱՓՆԵՐ', 'ՀԱՄԱՇԽԱՐՀԱՅԻՆ ԸՆԿԵՐՈՒԹՅՈՒՆՆԵՐ'], made: 'ՍՏԵՂԾՎԱԾ Է ՀԱՅԱՍՏԱՆՈՒՄ',
      cities: ['ԵՐԵՎԱՆ', 'ԳՅՈՒՄՐԻ', 'ՎԱՆԱՁՈՐ', 'ԳՈՐԻՍ']
    }
  };
  /* the height of the floor at x: the level, or the stairs between two levels (four steps) */
  function floorY(x) {
    for (let i = 0; i < L.length; i++) {
      if (x <= L[i].x1 || i === L.length - 1) return L[i].y;
      const n = L[i + 1];
      if (x < n.x0) {
        const dx = (n.x0 - L[i].x1) / 4, dy = (L[i].y - n.y) / 4, u = (x - L[i].x1) / dx, j = Math.floor(u);
        return L[i].y - dy * (j + sm((u - j) * 3));
      }
    }
    return L[0].y;
  }

  /* ---- the places ---- */
  /* The Open Groups share one worktable and a board with one note per topic. */
  const BOARD = { x: 128, y: 40, w: 300, h: 84 };
  const RT = { cx: 270, cy: 236, rx: 132, ry: 30 };
  const SEATS = [-82, 0, 82].map(d => ({
    x: RT.cx + d,
    y: RT.cy - RT.ry * Math.sqrt(1 - (d / RT.rx) ** 2) + 13
  }));
  const FREE = { x: RT.cx + 168, y: RT.cy + 46 };              // the free chair: the engineer we follow takes it in "giving back"
  const noteAt = k => [BOARD.x + k * 100 + 50, BOARD.y + 49];
  /* 01 the Academy */
  const ACAD = { x: 128, y: 474, w: 92, h: 58 };
  /* 02 the labs: four places at the bench (computer, board, chip under the microscope, oscilloscope) */
  const BENCH = { x0: 280, x1: 468, y: 456 };
  const STA = [300, 346, 392, 421];
  /* 03 the event series: the topics, the moderator, one table */
  const SIGN = { x: 512, y: 326, w: 42, h: 38 };
  const MOD = 568;
  const STABLE = { x0: 586, x1: 680, y: 384 };
  const SER = { student: 598, hero: 623, eng: 649, res: 674 };
  /* 04 conferences and hackathons */
  const HTABLE = { x0: 748, x1: 828, y: 302 };
  const TEAMX = [768, 808], MENTOR = 734;
  const STAGE = { x0: 878, x1: 958, y: 312 };
  const SCREEN = { x: 874, y: 196, w: 82, h: 42 };
  const SPEAKER = 944;
  /* 05 projects and papers */
  const SUPER = 1096, PAPER = [1052, 146], MEDAL = [1082, 134];
  const TEACHER = 224, NEW_STUDENT = 98;
  const SPOTS = {
    student: [[506, 352, 50], [278, 84, 100], [128, 512, 72], [372, 436, 62], [623, 368, 46], [830, 288, 74], [1024, 204, 46], null, null, null, null, null, null],
    researcher: [[576, 346, 50], [270, 190, 42], [174, 503, 62], [488, 440, 42], [674, 368, 40], [904, 272, 42], [1096, 204, 42], null, null, null, null, null, null],
    engineer: [[646, 352, 50], [188, 198, 42], [174, 503, 62], [366, 446, 38], [649, 368, 40], [734, 286, 42], [1060, 204, 42], null, null, null, null, null, null],
    org: [[716, 360, 52], [270, 214, 118], [174, 503, 62], [376, 470, 44], [633, 380, 76], [788, 222, 52], [1052, 150, 40], null, null, null, [1440, 178, 120], null, null]
  };
  const WHO = [506, 576, 646, 716];                           // the mission: a student, a researcher, an engineer, an organisation
  const STOP = [98, null, SER.hero, 852, 1024];
  /* 9, 10 beyond the levels: the street of startups and the world's companies */
  const FOUNDER = 1140, TEAM2 = [1162, 1184];
  const TOWERS = [{ x0: 1440, x1: 1512, top: 64, c: 'teal' }, { x0: 1530, x1: 1590, top: 112, c: 'ink' }, { x0: 1606, x1: 1656, top: 150, c: 'slate' }];
  /* 11 the map of Armenia (Natural Earth 10 m, public domain, simplified; x, y scaled by the map's height) */
  const ARM = [[0.4916,0.0],[0.5033,0.0244],[0.5018,0.0382],[0.5332,0.0423],[0.5537,0.0609],[0.5541,0.0675],[0.5433,0.0753],[0.5122,0.074],[0.5129,0.0941],[0.5258,0.0993],[0.5286,0.0869],[0.5606,0.1137],[0.5892,0.1211],[0.6228,0.1125],[0.6219,0.1356],[0.6601,0.1708],[0.6794,0.1763],[0.6741,0.2024],[0.6658,0.2118],[0.6287,0.2296],[0.6085,0.2535],[0.6129,0.2806],[0.6308,0.2984],[0.6342,0.316],[0.6565,0.35],[0.6751,0.3675],[0.7484,0.409],[0.7621,0.4241],[0.7819,0.4221],[0.7991,0.4396],[0.7939,0.4734],[0.7659,0.5277],[0.6922,0.5213],[0.6722,0.5343],[0.6732,0.5441],[0.7246,0.5563],[0.7479,0.598],[0.7621,0.6123],[0.7991,0.6272],[0.8198,0.6605],[0.847,0.6751],[0.8636,0.6994],[0.9138,0.6889],[0.9304,0.7062],[0.9615,0.7065],[0.9706,0.7153],[0.9687,0.7273],[0.9605,0.7336],[0.9603,0.7516],[0.9333,0.7579],[0.9192,0.7748],[0.9235,0.7877],[0.9615,0.8103],[0.9685,0.8289],[0.9953,0.855],[0.9674,0.8678],[0.9373,0.8565],[0.93,0.8634],[0.9303,0.8761],[0.9565,0.8965],[0.9604,0.9101],[0.9551,0.964],[0.9674,0.9924],[0.9246,0.9749],[0.8973,0.9793],[0.8693,0.9972],[0.8484,1.0],[0.7924,0.8814],[0.7915,0.8601],[0.8011,0.841],[0.7296,0.7916],[0.7436,0.7591],[0.7417,0.7228],[0.7318,0.7124],[0.7158,0.7092],[0.6754,0.7191],[0.6277,0.7424],[0.6089,0.7271],[0.5894,0.7239],[0.5727,0.6967],[0.5553,0.708],[0.5375,0.7068],[0.5386,0.6687],[0.5121,0.6318],[0.5014,0.6264],[0.4679,0.6452],[0.4199,0.6542],[0.3939,0.6171],[0.3686,0.5988],[0.3644,0.6014],[0.3405,0.5592],[0.2786,0.5175],[0.2565,0.5139],[0.2188,0.5226],[0.209,0.5169],[0.1863,0.5282],[0.1485,0.5217],[0.0708,0.4864],[0.0668,0.4745],[0.0884,0.462],[0.0732,0.4379],[0.079,0.4334],[0.0741,0.4222],[0.0484,0.3894],[0.0582,0.3586],[0.0375,0.3348],[0.0625,0.3164],[0.0601,0.3105],[0.0668,0.3136],[0.0706,0.2952],[0.084,0.2796],[0.0816,0.2703],[0.0909,0.2527],[0.0882,0.2174],[0.069,0.1807],[0.0616,0.1471],[0.0393,0.1246],[0.0063,0.1103],[0.0,0.0758],[0.0397,0.0686],[0.0987,0.0751],[0.1331,0.0542],[0.1622,0.0536],[0.1954,0.0438],[0.2154,0.0463],[0.2329,0.0249],[0.2658,0.041],[0.2847,0.0318],[0.3193,0.0453],[0.3387,0.0345],[0.3497,0.0467],[0.369,0.0277],[0.3885,0.0338],[0.443,0.0336],[0.4427,0.0246],[0.4283,0.0132],[0.4344,0.007],[0.4767,0.0114]];
  const MAPH = 470, MAPT = 92, MAPW = MAPH * .9953, MAPL = (FW - MAPW) / 2;
  const geo = (lon, lat) => [MAPL + (lon - 43.440428) * Math.cos(40.2 * Math.PI / 180) / 2.426751 * MAPH, MAPT + (41.290452 - lat) / 2.426751 * MAPH];
  const OUTLINE = ARM.map(([x, y]) => [MAPL + x * MAPH, MAPT + y * MAPH]);
  /* the capital (0), the three towns the text names (1–3), and more towns in every region */
  const TOWNS = [[44.51, 40.18], [43.85, 40.79], [44.49, 40.81], [46.34, 39.51], [44.86, 40.74], [45.15, 40.88], [44.95, 40.55], [44.04, 40.15], [44.36, 40.30],
    [46.41, 39.21], [45.33, 39.76], [45.13, 40.36], [44.38, 41.0], [44.66, 41.10], [46.03, 39.52], [46.24, 38.92], [45.30, 40.14]].map(p => geo(...p));

  /* ---- the student we follow: where they are at P (X: the state of the labs, see attach) ---- */
  const LAB_ACTS = [[.36, .49], [.54, .66], [.71, .83], [.88, 1]];   // the first visit: the four parts of the labs (fractions of step 3)
  function hero(P, X) {
    const S1 = STA[X.labSt];
    let x = STOP[0], walking = false, act = -1;
    const walk = (a, b, from, to) => { if (P <= a) return false; if (P >= b) { x = to; return false; } x = lerp(from, to, (P - a) / (b - a)); walking = true; return true; };
    if (P < 2.12) x = STOP[0];
    else if (P < 2.36) walk(2.12, 2.36, STOP[0], X.labDone ? S1 : STA[0]);
    else if (P < 3 || (P === 3 && !X.idle)) {
      if (X.labDone || P >= 3) { x = S1; act = X.labSt; }
      else {
        const u = P - 2;
        x = STA[0]; act = 0;
        for (let i = 0; i < 4; i++) {
          const [a, b] = LAB_ACTS[i];
          if (u >= a && u <= b) { x = STA[i]; act = i; break; }
          if (i < 3 && u > b && u < LAB_ACTS[i + 1][0]) { x = lerp(STA[i], STA[i + 1], (u - b) / (LAB_ACTS[i + 1][0] - b)); walking = true; act = -1; break; }
          if (u > b) { x = STA[i]; act = i; }
        }
      }
    } else if (P === 3) {
      const d = X.idle;
      if (d.f < d.wf) { x = lerp(STA[d.from], STA[d.to], d.f / d.wf); walking = true; }
      else { x = STA[d.to]; act = d.to; }
    } else if (P < 4) { x = S1; act = P < 3.22 ? X.labSt : -1; walk(3.22, 3.75, S1, STOP[2]); }
    else if (P < 5) { x = STOP[2]; walk(4.22, 4.75, STOP[2], STOP[3]); }
    else if (P < 6) { x = STOP[3]; walk(5.22, 5.75, STOP[3], STOP[4]); }
    else if (P < 8) x = STOP[4];
    else { x = STOP[4]; walk(8.2, 8.7, STOP[4], FOUNDER); }
    return { x, y: floorY(x), walking, act };
  }

  /* the end: the map of Armenia condenses into the die: its outline becomes the die's edge, every town finds a cell
     (the capital takes the centre) */
  const die = { l: DIE.l * FW, t: DIE.t * FH, w: DIE.w * FW, h: DIE.h * FH };
  const TOWN_CELLS = (() => {
    const cols = 7, rows = 5, used = new Set(['3,2']), cell = (c, r) => [die.l + die.w * (c + .5) / cols, die.t + die.h * (r + .5) / rows];
    return TOWNS.map((p, i) => {
      if (!i) return [die.l + die.w / 2, die.t + die.h / 2];
      const fx = (p[0] - MAPL) / MAPW, fy = (p[1] - MAPT) / MAPH;
      let best = null, bd = 1e9;
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        if (used.has(c + ',' + r)) continue;
        const q = cell(c, r), d = Math.hypot(q[0] - (die.l + fx * die.w), q[1] - (die.t + fy * die.h));
        if (d < bd) { bd = d; best = [c, r]; }
      }
      used.add(best.join(',')); return cell(...best);
    });
  })();
  const RECT = (() => {
    const per = 2 * (die.w + die.h), n = OUTLINE.length, out = [];
    let s0 = 0, best = 1e9; OUTLINE.forEach((p, i) => { const v = p[0] + p[1]; if (v < best) { best = v; s0 = i; } });
    for (let i = 0; i < n; i++) {
      let d = ((i - s0 + n) % n) / n * per, x, y;
      if (d < die.w) { x = die.l + d; y = die.t; }
      else if ((d -= die.w) < die.h) { x = die.l + die.w; y = die.t + d; }
      else if ((d -= die.h) < die.w) { x = die.l + die.w - d; y = die.t + die.h; }
      else { d -= die.w; x = die.l; y = die.t + die.h - d; }
      out[i] = [x, y];
    }
    return out;
  })();
  /* a trace like on a chip, from the capital to a town: along x, a 45° corner, then along y */
  function route(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], cc = Math.min(Math.abs(dx), Math.abs(dy)) * .5;
    const P = [a, [a[0] + (dx - Math.sign(dx) * cc), a[1]], [a[0] + dx, a[1] + Math.sign(dy) * cc], b];
    let Ln = 0; const acc = [0]; for (let i = 1; i < P.length; i++) { Ln += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); acc.push(Ln); }
    return { P, acc, L: Ln };
  }
  function along(r, f) {
    const d = clamp(f) * r.L; let i = 1; while (i < r.acc.length - 1 && r.acc[i] < d) i++;
    const a = r.P[i - 1], b = r.P[i], k = (d - r.acc[i - 1]) / Math.max(1e-6, r.acc[i] - r.acc[i - 1]);
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  }
  const ROUTES = TOWNS.map(p => route(TOWNS[0], p));

  /* colours of the view: the paper of the 2D page or the dark board of the 3D view */
  function palette() {
    const dark = document.documentElement.dataset.mode === '3d';
    return dark
      ? { ink: '241,238,230', gold: '234,200,131', teal: '110,190,190', slate: '150,172,214', host: '214,178,112', paper: '7,20,25', fill: .06, dark }
      : { ink: '20,38,44', gold: '176,138,69', teal: '47,123,128', slate: '74,96,138', host: '128,92,42', paper: '244,242,234', fill: .05, dark };
  }
  const mix = (a, b, t) => { const A = a.split(',').map(Number), B = b.split(',').map(Number); return A.map((v, i) => Math.round(lerp(v, B[i], t))).join(','); };
  const quad = (a, cp, b, t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * cp[0] + t * t * b[0], u * u * a[1] + 2 * u * t * cp[1] + t * t * b[1]]; };

  /* the camera: close on what each step is about, then wider as the scene grows (and the whole frame for the
     gathering into the die, which must lie exactly on the chip map) */
  const FULL = { x: 576, y: 324, s: 1 };
  const CAMS = [FULL, { x: 262, y: 186, s: 1.55 }, { x: 210, y: 455, s: 1.65 }, { x: 380, y: 447, s: 1.85 },
    { x: 595, y: 350, s: 1.8 }, { x: 835, y: 275, s: 1.75 }, { x: 1010, y: 222, s: 1.75 }, { x: 177, y: 478, s: 1.9 }, FULL,
    { x: 1240, y: 212, s: 1.7 }, { x: 1440, y: 178, s: 1.35 }, FULL];
  /* phones: the drawing fills the top half of the screen, so the camera comes close to the part each step is about
     (the whole frame only at the very end, where the drawing must lie on the chip map) */
  const CAMS_PH = [{ x: 611, y: 400, s: 1.3 }, { x: 280, y: 175, s: 1.45 }, { x: 165, y: 495, s: 1.6 }, { x: 375, y: 455, s: 1.55 }, { x: 600, y: 375, s: 1.6 },
    { x: 845, y: 270, s: 1.5 }, { x: 1060, y: 205, s: 1.6 }, { x: 168, y: 494, s: 1.65 }, { x: 628, y: 272, s: .61 }, { x: 1240, y: 212, s: 1.6 }, { x: 1440, y: 178, s: 1.4 }, FULL];
  function camAt(P, ph) {
    const C = ph ? CAMS_PH : CAMS;
    if (P <= 0) return C[0];
    if (P >= C.length - 1) return C[C.length - 1];
    const s = Math.ceil(P), a = C[s - 1], b = C[s];
    // Follow the engineer back down the stairs until they reach the Academy.
    const k = seg(P, s - 1, s === 7 ? 6.72 : s - .45);
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), s: lerp(a.s, b.s, k) };
  }
  /* everything at story position P (below 0: the first animation, -1 … 0), with the clock for the life in between */
  function paint(c, P, clock, X) {
    const cam = camAt(P, X && X.ph);
    c.save(); c.translate(FW / 2, FH / 2); c.scale(cam.s, cam.s); c.translate(-cam.x, -cam.y);
    scene(c, P, clock, X);
    if (X && X.spot && X.spot.a > .01) {   /* the path being followed: the rest of the drawing steps back */
      const { x, y, r, a } = X.spot, col = palette();
      const g = c.createRadialGradient(x, y, r * .8, x, y, r + 48);
      g.addColorStop(0, `rgba(${col.paper},0)`); g.addColorStop(1, `rgba(${col.paper},${(.72 * a).toFixed(3)})`);
      c.fillStyle = g; c.fillRect(-3000, -3000, 8000, 8000);
      c.setLineDash([4, 5]); c.strokeStyle = `rgba(${col.gold},${(.55 * a).toFixed(3)})`; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, r + 6, 0, TAU); c.stroke(); c.setLineDash([]);
    }
    c.restore();
  }
  function scene(c, P, clock, X) {
    const col = palette(), rgba = (rgb, a) => `rgba(${rgb},${clamp(a).toFixed(3)})`;
    const tx = T[(document.documentElement.lang || 'en').startsWith('hy') ? 'hy' : 'en'];
    const K = seg(P, 11, 11.45);                   // the map condensing into the die
    const SA = 1 - seg(P, 10.05, 10.4);            // the whole story makes room for the map of Armenia
    c.lineJoin = 'round'; c.lineCap = 'round';
    const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
    const line = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    const glow = (x, y, r, rgb, a) => { if (a <= .005) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(rgb, a)); g.addColorStop(1, rgba(rgb, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    const label = (txt, x, y, a, align = 'left', rgb = col.ink, size = 11.5) => {
      if (a <= .01) return;
      c.font = `600 ${size}px "DM Sans", "Noto Sans Armenian", Arial, sans-serif`; c.textAlign = align; c.textBaseline = 'alphabetic';
      if ('letterSpacing' in c) c.letterSpacing = '1.3px';
      c.fillStyle = rgba(rgb, a); c.fillText(txt, x, y);
      if ('letterSpacing' in c) c.letterSpacing = '0px';
    };
    const dashed = (pts, a, rgb = col.gold, dash = [4, 6], w = 1.5) => {
      if (a <= .01 || pts.length < 2) return;
      c.setLineDash(dash); c.lineDashOffset = -clock * 12; c.strokeStyle = rgba(rgb, a); c.lineWidth = w;
      c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.setLineDash([]);
    };
    const arc = (a, b, lift, f = 1, n = 36) => { const cp = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - lift], out = []; for (let i = 0; i <= n; i++) out.push(quad(a, cp, b, i / n * f)); return out; };
    /* a speech bubble: '?' (a question), '…' (talking) or a bulb (an answer, an idea) */
    function bubble(x, y, kind, a, rgb) {
      const A = a * SA; if (A <= .02) return;
      c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(col.ink, A * .55); c.lineWidth = 1.2;
      rr(x - 11, y - 9, 22, 18, 6); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x - 3, y + 8.5); c.lineTo(x, y + 14); c.lineTo(x + 3, y + 8.5); c.fill();
      if (kind === '?') { c.fillStyle = rgba(rgb, A); c.font = '700 12px "DM Sans", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, y + 1); c.textBaseline = 'alphabetic'; }
      else if (kind === 'bulb') { c.fillStyle = rgba(rgb, A); c.beginPath(); c.arc(x, y - 1.5, 4.2, 0, TAU); c.fill(); c.strokeStyle = rgba(rgb, A); c.lineWidth = 1.5; line(x - 2.2, y + 4.5, x + 2.2, y + 4.5); }
      else [-5, 0, 5].forEach((d, i) => { c.fillStyle = rgba(rgb, A * (.5 + .5 * Math.sin(clock * 8 - i))); c.beginPath(); c.arc(x + d, y, 1.8, 0, TAU); c.fill(); });
    }
    /* a person, standing: head, body, legs; o = { s, rgb, a, face, walk, pack, badge, coat, arm, hero, glowA, clip } */
    function person(x, y, o) {
      const a = o.a == null ? 1 : o.a; if (a <= .01) return;
      const s = (o.s || 1) * 1.22, f = o.face || 1;
      const A = a * SA; if (A <= .01) return;
      if (o.hero) glow(x, y - 26 * s, 40 * s, col.gold, .2 * A);
      if (o.glowA) glow(x, y - 26 * s, 34 * s, col.gold, o.glowA * A);
      const sw = o.walk != null ? Math.sin(o.walk) * 4.2 * s : 0;
      if (o.pack > .01) { c.fillStyle = rgba(o.rgb, A * .6 * o.pack); rr(x - f * 9.5 * s - 3.5 * s, y - 30 * s, 7 * s, 15 * s, 2.5 * s); c.fill(); }
      c.strokeStyle = rgba(o.rgb, A); c.lineWidth = 4.4 * s;
      line(x - 3.4 * s, y - 15 * s, x - 3.4 * s + sw, y - 2.2 * s);
      line(x + 3.4 * s, y - 15 * s, x + 3.4 * s - sw, y - 2.2 * s);
      torso(x, y - 13 * s, s, o, A, f, 22);
    }
    /* a person sitting at a table: only what shows above it */
    function bust(x, base, o) {
      const a = o.a == null ? 1 : o.a; if (a <= .01) return;
      const s = (o.s || 1) * 1.22;
      const A = a * SA; if (A <= .01) return;
      if (o.glowA) glow(x, base - 14 * s, 30 * s, col.gold, o.glowA * A);
      torso(x, base, s, o, A, o.face || 1, 19);
    }
    /* the body from its base up: a coat (researchers) is light with a dark outline and an open collar */
    function torso(x, base, s, o, A, f, hgt) {
      const top = base - hgt * s + (hgt === 22 ? 3 * s : 0);
      if (o.coat) {
        c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(o.rgb, A); c.lineWidth = 1.6;
        rr(x - 9 * s, top, 18 * s, base - top + (hgt === 22 ? 4 * s : 0), [7.5 * s, 7.5 * s, 2 * s, 2 * s]); c.fill(); c.stroke();
        c.lineWidth = 1.3; line(x - 3 * s, top + 1 * s, x, top + 7 * s); line(x + 3 * s, top + 1 * s, x, top + 7 * s);
        c.fillStyle = rgba(col.teal, A); c.fillRect(x + f * 3 * s, top + 9 * s, 2.4 * s, 4 * s);   // a pen in the pocket
      } else {
        /* Tailored silhouette, with a collar and a soft highlight to distinguish the
           people at a glance while keeping the role colours from the original story. */
        const grad = c.createLinearGradient(x - 9 * s, top, x + 9 * s, base);
        grad.addColorStop(0, rgba(mix(o.rgb, col.paper, .28), A)); grad.addColorStop(1, rgba(o.rgb, A));
        c.fillStyle = grad; c.beginPath(); c.moveTo(x - 4 * s, top); c.quadraticCurveTo(x - 10 * s, top + s, x - 10 * s, top + 8 * s); c.lineTo(x - 8 * s, base); c.lineTo(x + 8 * s, base); c.lineTo(x + 10 * s, top + 8 * s); c.quadraticCurveTo(x + 10 * s, top + s, x + 4 * s, top); c.closePath(); c.fill();
        c.strokeStyle = rgba(col.paper, A * .65); c.lineWidth = 1.1 * s; line(x - 3 * s, top + s, x, top + 5 * s); line(x, top + 5 * s, x + 3 * s, top + s);
      }
      if (o.arm) {
        c.strokeStyle = rgba(o.coat ? o.rgb : o.rgb, A); c.lineWidth = 3.6 * s; const t = o.arm === 'up' ? [x + f * 14 * s, top - 13 * s] : [x + f * 20 * s, top + 2 * s];
        line(x + f * 6 * s, top + 5 * s, t[0], t[1]);
      }
      if (o.clip) { c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(o.rgb, A); c.lineWidth = 1.2; rr(x + f * 5 * s, top + 6 * s, 8 * s * f, 10 * s, 1.5); c.fill(); c.stroke(); }
      c.fillStyle = rgba(mix(o.rgb, col.paper, .25), A); c.beginPath(); c.ellipse(x, top - 9.5 * s, 6.5 * s, 7.5 * s, 0, 0, TAU); c.fill();
      c.strokeStyle = rgba(col.paper, A * .9); c.lineWidth = 1.3; c.stroke();
      c.fillStyle = rgba(o.rgb, A); c.beginPath(); c.ellipse(x, top - 14 * s, 6.1 * s, 3.6 * s, 0, Math.PI, TAU); c.fill();
      if (o.badge > .01) {
        c.save(); c.translate(x + f * 2.5 * s, top + 7.5 * s); c.rotate(Math.PI / 4);
        c.fillStyle = rgba(col.gold, A * o.badge); c.fillRect(-3.2 * s, -3.2 * s, 6.4 * s, 6.4 * s);
        c.strokeStyle = rgba(col.paper, A * o.badge); c.lineWidth = 1; c.strokeRect(-3.2 * s, -3.2 * s, 6.4 * s, 6.4 * s); c.restore();
      }
    }
    const engineer = (x, y, face, a, extra = {}) => person(x, y, Object.assign({ s: 1.12, rgb: col.ink, a, face, badge: 1 }, extra));
    const student = (x, y, face, a, extra = {}) => person(x, y, Object.assign({ s: .96, rgb: col.gold, a, face, pack: 1 }, extra));
    const industry = (x, y, face, a, extra = {}) => person(x, y, Object.assign({ s: 1.05, rgb: col.teal, a, face }, extra));
    const researcher = (x, y, face, a, extra = {}) => person(x, y, Object.assign({ s: 1.05, rgb: col.ink, a, face, coat: true }, extra));
    const headY = (y, s) => y - 54.5 * 1.22 * s;   // where the head of a standing person of size s is
    /* an organisation: a small building with a flag (a company, a university, a public body) */
    function building(x, y, a, s = 1) {
      const A = a * SA; if (A <= .01) return;
      const w = 30 * s, h = 46 * s;
      c.fillStyle = rgba(col.slate, A); rr(x - w / 2, y - h, w, h, [3 * s, 3 * s, 0, 0]); c.fill();
      c.fillStyle = rgba(col.paper, A * .95);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) c.fillRect(x - w / 2 + 5 * s + k * 7.5 * s, y - h + 6 * s + r * 9 * s, 4.5 * s, 5 * s);
      c.fillRect(x - 3.5 * s, y - 10 * s, 7 * s, 10 * s);
      c.strokeStyle = rgba(col.slate, A); c.lineWidth = 1.4; line(x, y - h, x, y - h - 14 * s);
      c.fillStyle = rgba(col.gold, A); c.beginPath(); c.moveTo(x, y - h - 14 * s); c.lineTo(x + 10 * s, y - h - 11 * s); c.lineTo(x, y - h - 8 * s); c.closePath(); c.fill();
    }
    /* a partner's plate: what an organisation brought (on a bench, over a table) */
    function plate(x, y, a, txt) {
      const A = a * SA; if (A <= .01) return;
      c.font = '700 7px "DM Sans", "Noto Sans Armenian", Arial, sans-serif'; const w = c.measureText(txt).width + 22;
      c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(col.slate, A); c.lineWidth = 1.2; rr(x - w / 2, y - 6, w, 12, 2); c.fill(); c.stroke();
      c.fillStyle = rgba(col.slate, A); c.fillRect(x - w / 2 + 4, y - 3, 6, 6);
      c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, x - w / 2 + 14, y + .5); c.textBaseline = 'alphabetic';
    }
    /* small things: a note (board), a problem card, a course card, a brief, a topic, a solution chip, a paper, a medal */
    function note(x, y, kind, a, s = 1) {
      const A = a * SA; if (A <= .01) return;
      const w = 24 * s, h = 16 * s, fill = kind === 0 ? col.teal : kind === 2 ? col.gold : col.paper;
      c.fillStyle = rgba(fill, A); c.strokeStyle = rgba(kind === 0 ? col.teal : col.gold, A); c.lineWidth = 1.3;
      rr(x - w / 2, y - h / 2, w, h, 2.5 * s); c.fill(); c.stroke();
      c.strokeStyle = rgba(kind === 1 ? col.gold : col.paper, A * .9); c.lineWidth = 1.4;
      line(x - w / 2 + 5 * s, y - 2 * s, x + w / 2 - 5 * s, y - 2 * s); line(x - w / 2 + 5 * s, y + 3 * s, x + 2 * s, y + 3 * s);
    }
    function card(x, y, a, s = 1) {
      const A = a * SA; if (A <= .01) return;
      c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(col.teal, A); c.lineWidth = 1.5;
      rr(x - 11 * s, y - 8 * s, 22 * s, 16 * s, 3 * s); c.fill(); c.stroke();
      c.fillStyle = rgba(col.teal, A); c.font = `700 ${11 * s}px "DM Sans", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, y + .5); c.textBaseline = 'alphabetic';
    }
    function course(x, y, a) {
      const A = a * SA; if (A <= .01) return;
      c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(col.gold, A); c.lineWidth = 1.4;
      rr(x - 9, y - 7, 18, 14, 2.5); c.fill(); c.stroke();
      c.fillStyle = rgba(col.gold, A); c.beginPath(); c.moveTo(x - 3, y - 4); c.lineTo(x + 4, y); c.lineTo(x - 3, y + 4); c.closePath(); c.fill();
    }
    function brief(x, y, a, rgb = col.teal) {
      const A = a * SA; if (A <= .01) return;
      c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(rgb, A); c.lineWidth = 1.4;
      rr(x - 8, y - 10, 16, 20, 2); c.fill(); c.stroke();
      c.strokeStyle = rgba(rgb, A * .8); c.lineWidth = 1.2; line(x - 4, y - 4, x + 4, y - 4); line(x - 4, y, x + 4, y); line(x - 4, y + 4, x + 1, y + 4);
    }
    function chip(x, y, a, s = 1) {
      const A = a * SA; if (A <= .01) return; const h = 9 * s;
      glow(x, y, 26 * s, col.gold, .35 * A);
      c.strokeStyle = rgba(col.gold, A); c.lineWidth = 1.6;
      for (let j = -1; j <= 1; j++) { const o = j * 5 * s; line(x + o, y - h, x + o, y - h - 4 * s); line(x + o, y + h, x + o, y + h + 4 * s); line(x - h, y + o, x - h - 4 * s, y + o); line(x + h, y + o, x + h + 4 * s, y + o); }
      c.fillStyle = rgba(col.gold, A); c.fillRect(x - h, y - h, h * 2, h * 2);
      c.fillStyle = rgba(col.paper, A * .9); c.fillRect(x - h * .4, y - h * .4, h * .8, h * .8);
    }
    function paper(x, y, a) {
      const A = a * SA; if (A <= .01) return;
      glow(x, y, 34, col.gold, .25 * A);
      c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(col.ink, A * .85); c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x - 13, y - 17); c.lineTo(x + 6, y - 17); c.lineTo(x + 13, y - 10); c.lineTo(x + 13, y + 17); c.lineTo(x - 13, y + 17); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = rgba(col.gold, A); c.lineWidth = 2; line(x - 8, y - 9, x + 3, y - 9);
      c.strokeStyle = rgba(col.ink, A * .5); c.lineWidth = 1.2; [-2, 3, 8, 13].forEach((d, j) => line(x - 8, y + d, x + (j === 3 ? 2 : 8), y + d));
    }
    function medal(x, y, a) {
      const A = a * SA; if (A <= .01) return;
      glow(x, y, 22, col.gold, .3 * A);
      c.strokeStyle = rgba(col.teal, A); c.lineWidth = 3; line(x - 5, y - 16, x - 2, y - 6); line(x + 5, y - 16, x + 2, y - 6);
      c.fillStyle = rgba(col.gold, A); c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill();
      c.strokeStyle = rgba(col.paper, A); c.lineWidth = 1.3; c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.stroke();
    }
    /* ---- 0 · the mission: a student, a researcher and an engineer (the first animation), then they make room ---- */
    {
      const out = 1 - seg(P, .02, .3);
      const ins = [0, 1, 2, 3].map(j => seg(P, -.95 + j * .19, -.55 + j * .19) * out);
      if (ins[0] > 0) {
        const y0 = 400;
        student(WHO[0], y0, 1, ins[0], { s: 1.3 });
        researcher(WHO[1], y0 - 6, 1, ins[1], { s: 1.36 });
        industry(WHO[2], y0, -1, ins[2], { s: 1.36 });
        building(WHO[3], y0, ins[3], 1.25);
        label(tx.who, 611, 436, .8 * Math.min(...ins) * SA, 'center', col.gold, 11);
      }
    }

    /* ---- 1 · the Open Groups ---- */
    const tb = seg(P, .15, .55);
    const roundTableFocus = 1 - .78 * seg(P, 1.1, 1.9) + .55 * seg(P, 7.15, 7.8);
    const tbA = tb * SA * roundTableFocus;
    {
      if (tbA > .01) {
        const b = BOARD;
        c.fillStyle = rgba(col.paper, tbA); c.strokeStyle = rgba(col.ink, tbA * .7); c.lineWidth = 1.4;
        rr(b.x, b.y, b.w, b.h, 4); c.fill(); c.stroke();
        c.strokeStyle = rgba(col.ink, tbA * .18); c.lineWidth = 1;
        line(b.x + 100, b.y + 8, b.x + 100, b.y + b.h - 8); line(b.x + 200, b.y + 8, b.x + 200, b.y + b.h - 8);
        tx.board.forEach((t, j) => label(t, b.x + j * 100 + 50, b.y + 17, tbA * .75, 'center', j === 0 ? col.teal : col.gold, 8.5));
      }
      SEATS.forEach((seat, j) => bust(seat.x, seat.y, {
        s: 1.42, rgb: [col.teal, col.ink, col.slate][j], coat: j === 1,
        a: roundTableFocus * seg(P, .19 + j * .06, .41 + j * .06),
        face: j === 2 ? -1 : 1
      }));
      if (tbA > .01) {
        const { cx, cy, rx, ry } = RT;
        c.fillStyle = rgba(col.ink, tbA * .10);
        c.beginPath(); c.ellipse(cx, cy + 60, 110, 8, 0, 0, TAU); c.fill();
        c.strokeStyle = rgba(col.ink, tbA * .65); c.lineWidth = 5;
        line(cx - 82, cy + 20, cx - 87, cy + 56);
        line(cx + 82, cy + 20, cx + 87, cy + 56);
        c.fillStyle = rgba(col.teal, tbA);
        c.beginPath(); c.ellipse(cx, cy + 8, rx, ry, 0, 0, TAU); c.fill();
        c.fillStyle = rgba(mix(col.paper, col.teal, .19), tbA);
        c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.fill();
        const sharedNote = 1 - seg(P, .44, .61);
        note(cx, cy + 1, 1, tbA * sharedNote, 1.25);
      }
      const chair = (x, y, a) => {
        const A = a * SA; if (A <= .01) return;
        c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(col.ink, A * .6); c.lineWidth = 1.4;
        line(x - 9, y + 4, x - 11, y + 26); line(x + 9, y + 4, x + 11, y + 26);
        rr(x - 13, y - 14, 26, 18, 4); c.fill(); c.stroke();
      };
      chair(FREE.x, FREE.y, tb * roundTableFocus);
      label(tx.table[0], RT.cx, RT.cy + 84, tbA * .9, 'center', col.gold, 10.5);
      label(tx.table[1], RT.cx, RT.cy + 100, tbA * .85, 'center', col.ink, 11);
    }
    /* Place one note per topic. Only the shared idea moves from the table to the board. */
    for (let j = 0; j < 3; j++) {
      const [x, y] = noteAt(j);
      const place = seg(P, .5 + j * .11, .66 + j * .11);
      if (j === 1 && place < 1) {
        const point = quad([RT.cx, RT.cy + 1], [RT.cx - 38, (RT.cy + y) / 2], [x, y], place);
        note(point[0], point[1], j, tbA * seg(P, .48, .61), 1.25);
      } else {
        note(x, y, j, tbA * place, 1.25);
      }
    }

    /* ---- the levels rise, one per step ---- */
    {
      c.save(); c.beginPath(); c.rect(0, 0, FW, BASE + 1); c.clip();
      L.forEach((l, i) => {
        const r = rise(P, i); if (r <= 0) return;
        const dy = (1 - r) * (BASE - l.y + 10), pv = L[i - 1];
        c.save(); c.translate(0, dy);
        c.beginPath();
        if (pv) {
          c.moveTo(pv.x1, pv.y);
          const dx = (l.x0 - pv.x1) / 4, sy = (pv.y - l.y) / 4;
          for (let j = 1; j <= 4; j++) { c.lineTo(pv.x1 + dx * (j - 1), pv.y - sy * j); c.lineTo(pv.x1 + dx * j, pv.y - sy * j); }
        } else { c.moveTo(l.x0, l.y); }
        c.lineTo(l.x1, l.y);
        c.strokeStyle = rgba(col.ink, .20 * SA * r);
        c.lineWidth = 2;
        c.stroke();
        const width = l.x1 - l.x0;
        const active = 1 - seg(Math.abs(P - i - 2), .2, 1);
        c.fillStyle = rgba(mix(col.paper, col.teal, .12 + active * .14), SA * r);
        rr(l.x0, l.y, width, 51, 7); c.fill();
        c.strokeStyle = rgba(col.teal, (.28 + .34 * active) * SA * r);
        c.lineWidth = 1.3; c.stroke();
        tx.levels[i].forEach((t, j) => label(t, l.x0 + 12, l.y + 18 + j * 15, (j ? .85 : .6) * r * SA, 'left', j ? col.ink : col.gold, j ? (i === 4 ? 10 : 10.5) : 10));
        c.restore();
      });
      c.restore();
    }
    const propA = i => rise(P, i) * SA;
    const h = hero(P, X);

    /* ---- 9, 10 · beyond the levels: the street goes on; startups, then the world's companies ---- */
    const ext = seg(P, 8.0, 8.35);
    if (ext > 0 && SA > .01) {
      const y = L[4].y, x1 = lerp(L[4].x1, 1790, ext);
      c.fillStyle = rgba(mix(col.paper, col.teal, .12), SA);
      rr(L[4].x1 - 7, y, x1 - L[4].x1 + 7, 51, 7); c.fill();
      c.strokeStyle = rgba(col.teal, .35 * SA); c.lineWidth = 1.3; c.stroke();
      label(tx.street[0], 1140, y + 18, .85 * SA * ext, 'left', col.ink, 10.5);
      label(tx.street[1], 1440, y + 18, .85 * SA * seg(P, 9.05, 9.3), 'left', col.ink, 10.5);
      /* a building that grows from the street; its windows light up */
      const building = (x0, x1b, top, g, rgb, lit) => {
        if (g <= 0) return; const A = SA, t = lerp(y, top, g);
        c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(rgb, A); c.lineWidth = 1.6;
        rr(x0, t, x1b - x0, y - t, [3, 3, 0, 0]); c.fill(); c.stroke();
        const cols = Math.max(1, Math.floor((x1b - x0 - 8) / 14)), rows = Math.max(0, Math.floor((y - t - 26) / 15));
        for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
          const on = (r * 7 + k * 3) % 10 < lit * 10;
          c.fillStyle = rgba(on ? col.gold : rgb, A * (on ? .85 : .14)); c.fillRect(x0 + 7 + k * 14, t + 8 + r * 15, 8, 9);
        }
        c.fillStyle = rgba(rgb, A * .8); c.fillRect((x0 + x1b) / 2 - 5, y - 16, 10, 16);
      };
      /* 9 · the startup: a small office grows, an idea above it; a product made in Armenia; a second one from a seed */
      const s1 = seg(P, 8.45, 8.7);
      building(1200, 1272, 182, s1, col.gold, seg(P, 8.6, 9));
      if (s1 > .9) {
        const bx = 1236, by = 164 + Math.sin(clock * 2) * 2, A = SA * seg(P, 8.65, 8.8);
        glow(bx, by, 22, col.gold, .35 * A);
        c.fillStyle = rgba(col.gold, A); c.beginPath(); c.arc(bx, by - 2, 6, 0, TAU); c.fill();
        c.strokeStyle = rgba(col.gold, A); c.lineWidth = 2; line(bx - 3, by + 7, bx + 3, by + 7);
      }
      const pr = seg(P, 8.75, 8.9) * SA;
      if (pr > .01) {
        c.strokeStyle = rgba(col.ink, pr * .7); c.lineWidth = 1.4; line(1284, y - 16, 1306, y - 16); line(1288, y - 16, 1288, y); line(1302, y - 16, 1302, y);
        c.fillStyle = rgba(col.paper, pr); c.strokeStyle = rgba(col.gold, pr); rr(1286, y - 34, 18, 17, 2); c.fill(); c.stroke();
        c.fillStyle = rgba(col.gold, pr); c.fillRect(1291, y - 29, 8, 8);
        label(tx.made, 1295, y + 36, pr * .9, 'center', col.gold, 8.5);
      }
      const seed = seg(P, 8.55, 8.75), s2 = seg(P, 8.85, 9.05);
      if (seed > 0 && s2 < 1) {
        const A = SA * (1 - s2), hgt = 22 * seed;
        c.strokeStyle = rgba(col.teal, A); c.lineWidth = 2; line(1352, y, 1352, y - hgt);
        c.fillStyle = rgba(col.teal, A); c.beginPath(); c.ellipse(1346, y - hgt * .7, 6 * seed, 3 * seed, -.5, 0, TAU); c.ellipse(1358, y - hgt * .9, 6 * seed, 3 * seed, .5, 0, TAU); c.fill();
      }
      building(1326, 1380, 202, s2, col.teal, seg(P, 9, 9.4));
      /* the team that founds it: the engineer we follow and two students */
      TEAM2.forEach((x, j) => { const w = seg(P, 8.25 + j * .05, 8.75 + j * .05); student(lerp(990 + j * 12, x, w), floorY(lerp(990 + j * 12, x, w)), 1, seg(P, 8.2, 8.35), { s: .92, walk: w > 0 && w < 1 ? lerp(990, x, w) / 9 : null, arm: P > 8.85 && P < 9.25 && j ? 'up' : null }); });
      /* 10 · the world's companies: towers rise, their logos come from far away, people go to work there */
      TOWERS.forEach((tw, j) => {
        const g = seg(P, 9.15 + j * .1, 9.5 + j * .1);
        building(tw.x0, tw.x1, tw.top, g, col[tw.c], seg(P, 9.4 + j * .1, 9.9));
        const fly = seg(P, 9.4 + j * .08, 9.65 + j * .08);
        if (fly > 0) {
          const gx = lerp(2000, (tw.x0 + tw.x1) / 2, fly), gy = lerp(30 + j * 40, tw.top - 14, fly) - Math.sin(fly * Math.PI) * 40, A = SA;
          c.fillStyle = rgba(col.paper, A); c.strokeStyle = rgba(col[tw.c], A); c.lineWidth = 1.5;
          c.beginPath(); c.arc(gx, gy, 9, 0, TAU); c.fill(); c.stroke();
          c.lineWidth = 1; c.beginPath(); c.ellipse(gx, gy, 4, 9, 0, 0, TAU); c.stroke(); line(gx - 9, gy, gx + 9, gy);
        }
      });
      const crane = seg(P, 9.1, 9.25) * (1 - seg(P, 9.7, 9.9)) * SA;
      if (crane > .01) {
        c.strokeStyle = rgba(col.ink, crane * .6); c.lineWidth = 1.5;
        line(1694, y, 1694, 40); line(1640, 44, 1720, 44); line(1694, 40, 1660, 44);
        const hx = 1650 + Math.sin(clock) * 6; line(hx, 44, hx, 70 + Math.sin(clock * 1.3) * 6);
      }
      const go = seg(P, 9.6, 9.9);
      if (go > 0) for (let j = 0; j < 4; j++) {
        const u = (clock * .05 + j / 4) % 1, x = lerp(1150, 1470, u), g2 = j % 2;
        person(x, y, { s: 1, rgb: g2 ? col.ink : col.gold, badge: g2, pack: g2 ? 0 : 1, face: 1, walk: x / 9, a: go * seg(u, 0, .08) * (1 - seg(u, .9, 1)) });
      }
    }

    /* ---- 01 SemiTec Academy: the board's solutions become courses ---- */
    {
      const a = propA(0), s = ACAD;
      if (a > .01) {
        c.strokeStyle = rgba(col.ink, a * .7); c.lineWidth = 1.4;
        line(s.x + 14, s.y + s.h, s.x + 10, L[0].y); line(s.x + s.w - 14, s.y + s.h, s.x + s.w - 10, L[0].y);
        c.fillStyle = rgba(col.paper, a); rr(s.x, s.y, s.w, s.h, 4); c.fill(); c.stroke();
        c.fillStyle = rgba(col.ink, a * .85); rr(s.x, s.y, s.w, 12, [4, 4, 0, 0]); c.fill();
        c.fillStyle = rgba(col.gold, a); c.fillRect(s.x + 6, s.y + 3.5, 5, 5);
        c.fillStyle = rgba(col.paper, a * .8); c.fillRect(s.x + 15, s.y + 5, 28, 2);
        const tiles = 6 * seg(P, 1.35, 1.85);
        for (let j = 0; j < 6; j++) {
          const x = s.x + 6 + (j % 3) * 28, y = s.y + 17 + Math.floor(j / 3) * 20, on = clamp(tiles - j);
          c.strokeStyle = rgba(j % 3 === 1 ? col.teal : col.gold, a * (.35 + .65 * on)); c.lineWidth = 1.2; rr(x, y, 24, 16, 2.5); c.stroke();
          if (on > 0) {
            c.fillStyle = rgba(j % 3 === 1 ? col.teal : col.gold, a * on);
            if (j % 3 === 0) { c.beginPath(); c.moveTo(x + 9, y + 4); c.lineTo(x + 16, y + 8); c.lineTo(x + 9, y + 12); c.closePath(); c.fill(); }
            else if (j % 3 === 1) { c.fillRect(x + 5, y + 5, 14, 2); c.fillRect(x + 5, y + 9, 9, 2); }
            else { c.fillRect(x + 8, y + 4, 8, 8); }
          }
        }
      }
      const transfer = seg(P, 1.28, 1.56);
      if (transfer > 0 && transfer < 1) {
        const point = quad(noteAt(2), [BOARD.x - 32, 330], [s.x + 26, s.y + 26], transfer);
        course(point[0], point[1], Math.sin(transfer * Math.PI));
      }
    }

    /* ---- 02 advanced labs: the projects come from the Open Groups (the bench is drawn in front of the student) ---- */
    const labA = propA(1);
    const transferBrief = seg(P, 2.24, 2.48);
    if (transferBrief > 0 && transferBrief < 1) {
      const point = quad(noteAt(0), [430, 220], [366, BENCH.y - 30], transferBrief);
      brief(point[0], point[1], Math.sin(transferBrief * Math.PI));
    }

    /* ---- 03 event series: the topics (from the Open Groups), the moderator, the people at one table ---- */
    const serA = propA(2);
    {
      const a = serA, s = SIGN;
      if (a > .01) {
        c.strokeStyle = rgba(col.ink, a * .7); c.lineWidth = 1.4; line(s.x + s.w / 2, s.y + s.h, s.x + s.w / 2, L[2].y);
        c.fillStyle = rgba(col.paper, a); rr(s.x, s.y, s.w, s.h, 3); c.fill(); c.stroke();
        label(tx.topics, s.x + s.w / 2, s.y + 10, a * .9, 'center', col.gold, 7);
        [col.teal, col.gold, col.slate].forEach((rgb, j) => {
          const on = .5 + .5 * Math.sin(clock * 1.3 - j * 1.4);
          c.fillStyle = rgba(rgb, a * (.45 + .55 * on)); rr(s.x + 5, s.y + 14 + j * 7.5, s.w - 10, 5, 2); c.fill();
        });
      }
      const transfer = seg(P, 3.26, 3.5);
      if (transfer > 0 && transfer < 1) {
        const point = quad(noteAt(1), [480, 170], [s.x + s.w / 2, s.y + 20], transfer);
        brief(point[0], point[1], Math.sin(transfer * Math.PI), col.gold);
      }
      /* the moderator (SemiTec) and the people at the table */
      const qa = seg(P, 3.78, 3.95);
      const n = Math.floor(clock / 2.6), f = clock / 2.6 - n;
      person(MOD, L[2].y, { s: 1.05, rgb: col.host, a: seg(P, 3.05, 3.3), face: 1, clip: true, arm: qa > .5 && f > .36 && f < .52 ? 'point' : null });
      student(SER.student, L[2].y, 1, seg(P, 3.1, 3.35), { s: .92 });
      industry(SER.eng, L[2].y, -1, seg(P, 3.12, 3.38), { s: .98 });
      researcher(SER.res, L[2].y, -1, seg(P, 3.16, 3.42), { s: .98 });
    }

    /* ---- 04 conferences and hackathons ---- */
    {
      const a = propA(3), s = SCREEN;
      if (a > .01) {
        c.fillStyle = rgba(col.ink, .08 * a); c.fillRect(STAGE.x0, STAGE.y, STAGE.x1 - STAGE.x0, L[3].y - STAGE.y);
        c.strokeStyle = rgba(col.ink, a * .6); c.lineWidth = 1.3; c.strokeRect(STAGE.x0, STAGE.y, STAGE.x1 - STAGE.x0, L[3].y - STAGE.y);
        c.fillStyle = rgba(col.paper, a); rr(s.x, s.y, s.w, s.h, 3); c.fill(); c.stroke();
        [.45, .7, .35, .85].forEach((hh, j) => { c.fillStyle = rgba(col.teal, a * .75); c.fillRect(s.x + 10 + j * 11, s.y + s.h - 8 - hh * 26, 7, hh * 26); });
        c.fillStyle = rgba(col.teal, a); c.font = '700 17px "DM Sans", Arial, sans-serif'; c.textAlign = 'center'; c.fillText('?', s.x + s.w - 14, s.y + 29);
        line(s.x + s.w / 2, s.y + s.h, s.x + s.w / 2, s.y + s.h + 6);
      }
      industry(SPEAKER, STAGE.y, -1, seg(P, 4.2, 4.4), { arm: P > 4.38 && P < 6.4 ? 'point' : null });
      const talk = seg(P, 4.38, 4.5) * (1 - seg(P, 5.2, 5.4)) + seg(P, 6.6, 6.9) * .9;
      if (talk > 0) for (let j = 0; j < 3; j++) {
        const r = 8 + j * 7 + (clock * 10) % 7; c.strokeStyle = rgba(col.teal, talk * SA * (1 - r / 30)); c.lineWidth = 1.4;
        c.beginPath(); c.arc(SPEAKER - 8, STAGE.y - 52, r, Math.PI * .8, Math.PI * 1.2); c.stroke();
      }
      const pa = propA(3);
      if (pa > .01) { c.fillStyle = rgba(col.paper, pa); c.strokeStyle = rgba(col.ink, pa * .7); c.lineWidth = 1.3; c.beginPath(); c.moveTo(898, STAGE.y); c.lineTo(902, STAGE.y - 22); c.lineTo(914, STAGE.y - 22); c.lineTo(916, STAGE.y); c.closePath(); c.fill(); c.stroke(); }
      const team = seg(P, 4.3, 4.6);
      student(TEAMX[0] - lerp(40, 0, team), L[3].y, 1, team, { walk: team < 1 ? clock * 7 : null });
      student(TEAMX[1] - lerp(60, 0, team), L[3].y, -1, team, { walk: team < 1 ? clock * 7 : null });
      industry(MENTOR, L[3].y, 1, seg(P, 4.35, 4.6), { arm: P > 4.6 && P < 6.4 ? 'point' : null });
    }

    /* ---- 05 projects and papers: a researcher supervises, an engineer from industry helps with the topic ---- */
    researcher(SUPER, L[4].y, -1, seg(P, 5.3, 5.5), { arm: P > 5.5 && P < 6 ? 'point' : null });
    industry(1060, L[4].y, -1, seg(P, 5.35, 5.55), { s: .98, arm: P > 5.6 && P < 6.2 ? 'point' : null });
    /* the labs: a researcher helps the students at the bench */
    researcher(488, floorY(488), -1, seg(P, 2.3, 2.6) * (1 - seg(K, 0, .3)), { s: .98, arm: P > 2.6 && P < 3.4 ? 'point' : null });
    /* the conference: a researcher presents beside the engineer on the stage */
    researcher(904, STAGE.y, -1, seg(P, 4.25, 4.45), { s: .96 });

    /* ---- the student we follow ---- */
    const up = seg(P, 5.82, 5.97);                 // the level-up into an engineer
    const inA = seg(P, 1.25, 1.5) * (1 - seg(P, 6.15, 6.28) + seg(P, 8.2, 8.43));
    const asking = P >= 3.78 && P < 4.22 && Math.floor(clock / 2.6) % 2 === 0;
    if (up > 0 && up < 1) { const r = 24 + up * 46; c.strokeStyle = rgba(col.gold, (1 - up) * .8 * SA); c.lineWidth = 2; c.beginPath(); c.arc(h.x, h.y - 32, r, 0, TAU); c.stroke(); }
    const hx = P < 1.5 ? lerp(74, STOP[0], inA) : h.x, hs = lerp(1.08, 1.2, up);
    person(hx, floorY(hx), {
      hero: true, a: inA, s: hs, rgb: mix(col.gold, col.ink, up), face: 1, pack: 1 - up, badge: up,
      walk: h.walking || (inA > 0 && inA < 1) ? hx / 9 : null,
      arm: P > 8.85 && P < 9.25 ? 'up' : h.act >= 0 ? 'point' : (asking && clock / 2.6 % 1 < .4 ? 'up' : null)
    });
    /* the lab bench, in front of the student: the computer (with the Academy), the board, the microscope, the oscilloscope;
       the place the student works at comes alive */
    if (labA > .01) {
      const a = labA, b = BENCH, act = P > 1.9 && P < 3.3 ? h.act : -1;
      c.fillStyle = rgba(col.paper, a); c.strokeStyle = rgba(col.ink, a * .7); c.lineWidth = 1.4;
      rr(b.x0, b.y, b.x1 - b.x0, 7, 2); c.fill(); c.stroke();
      line(b.x0 + 8, b.y + 7, b.x0 + 8, L[1].y); line(b.x1 - 8, b.y + 7, b.x1 - 8, L[1].y);
      /* the computer: code appears while the student types */
      c.strokeStyle = rgba(col.ink, a * .8); c.lineWidth = 1.4; line(300, b.y - 1, 334, b.y - 1);
      c.fillStyle = rgba(col.paper, a); c.beginPath(); c.moveTo(304, b.y - 2); c.lineTo(306, b.y - 26); c.lineTo(332, b.y - 26); c.lineTo(330, b.y - 2); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = rgba(col.gold, a); c.fillRect(309, b.y - 23, 5, 4);
      const lines = act === 0 ? 1 + Math.floor((clock * 3) % 4) : 2;
      for (let j = 0; j < lines; j++) { c.fillStyle = rgba(j % 2 ? col.teal : col.ink, a * .6); c.fillRect(309 + (j % 2) * 3, b.y - 17 + j * 3.5, 12 + ((j * 7) % 6), 1.6); }
      /* the board (FPGA): its lights run while the student works on it; a cable to the computer */
      c.strokeStyle = rgba(col.ink, a * .45); c.lineWidth = 1.2; c.beginPath(); c.moveTo(331, b.y - 3); c.quadraticCurveTo(342, b.y - 1, 352, b.y - 4); c.stroke();
      c.fillStyle = rgba(col.teal, a * .85); rr(352, b.y - 7, 30, 6, 1.5); c.fill();
      c.fillStyle = rgba(col.ink, a); c.fillRect(358, b.y - 10, 8, 4);
      for (let j = 0; j < 3; j++) { const on = act === 1 ? (Math.floor(clock * 6) + j) % 3 === 0 : j === 0; c.fillStyle = rgba(on ? col.gold : col.paper, a); c.beginPath(); c.arc(371 + j * 4, b.y - 4, 1.5, 0, TAU); c.fill(); }
      /* the microscope, and what it shows: the chip, close */
      c.strokeStyle = rgba(col.teal, a); c.lineWidth = 2;
      line(396, b.y - 1, 412, b.y - 1); line(407, b.y - 1, 402, b.y - 20); line(402, b.y - 20, 410, b.y - 27); line(397, b.y - 11, 406, b.y - 13);
      if (act === 2) {
        const zx = 404, zy = b.y - 56, r = 17;
        c.strokeStyle = rgba(col.ink, a * .6); c.lineWidth = 1; line(406, b.y - 27, zx, zy + r);
        c.fillStyle = rgba(col.paper, a); c.strokeStyle = rgba(col.ink, a * .8); c.lineWidth = 1.4; c.beginPath(); c.arc(zx, zy, r, 0, TAU); c.fill(); c.stroke();
        c.save(); c.beginPath(); c.arc(zx, zy, r - 2, 0, TAU); c.clip();
        c.strokeStyle = rgba(col.gold, a * .9); c.lineWidth = 1.2;
        for (let j = -3; j <= 3; j++) { line(zx - r, zy + j * 5 + Math.sin(clock) * 1.5, zx + r, zy + j * 5 + Math.sin(clock) * 1.5); }
        c.strokeStyle = rgba(col.teal, a * .9); for (let j = -2; j <= 2; j++) line(zx + j * 7, zy - r, zx + j * 7, zy + r);
        c.restore();
      }
      /* the oscilloscope: the signal moves while the student measures */
      const o = { x: 434, y: b.y - 34, w: 30, h: 33 };
      c.fillStyle = rgba(col.paper, a); rr(o.x, o.y, o.w, o.h, 3); c.fill(); c.strokeStyle = rgba(col.ink, a * .8); c.lineWidth = 1.4; c.stroke();
      c.strokeStyle = rgba(col.teal, a); c.lineWidth = 1.3; c.beginPath();
      for (let i = 0; i <= 20; i++) { const x = o.x + 3 + i * (o.w - 12) / 20, y = o.y + o.h / 2 + Math.sin(i / 20 * TAU * 2 + (act === 3 ? clock * 5 : 0)) * (act === 3 ? 8 : 2.5); i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
      c.fillStyle = rgba(col.gold, a); c.beginPath(); c.arc(o.x + o.w - 5, o.y + 9, 2, 0, TAU); c.arc(o.x + o.w - 5, o.y + 19, 2, 0, TAU); c.fill();
      plate(b.x0 + 96, b.y + 16, a * seg(P, 2.4, 2.7), tx.partner);   // the boards and the instruments come from a partner
    }

    /* the event series table, in front of the people; a question and its answer, again and again */
    if (serA > .01) {
      const a = serA, t = STABLE;
      c.fillStyle = rgba(col.paper, a); c.strokeStyle = rgba(col.ink, a * .7); c.lineWidth = 1.4;
      rr(t.x0, t.y, t.x1 - t.x0, 7, 2); c.fill(); c.stroke();
      line(t.x0 + 8, t.y + 7, t.x0 + 8, L[2].y); line(t.x1 - 8, t.y + 7, t.x1 - 8, L[2].y);
      c.fillStyle = rgba(col.gold, a * .8); c.beginPath(); c.arc(SER.student + 6, t.y - 2, 2.6, 0, TAU); c.arc(SER.res - 6, t.y - 2, 2.6, 0, TAU); c.fill();
      const qa = seg(P, 3.78, 3.95);
      if (qa > 0) {
        const n = Math.floor(clock / 2.6), f = clock / 2.6 - n;
        const who = n % 2 === 0 && P < 4.22 ? [h.x, hs] : [SER.student, .92];
        const ans = n % 3 === 2 ? [SER.res, .98] : [SER.eng, .98];
        if (f < .42) bubble(who[0], headY(L[2].y, who[1]) - 22, '?', qa * Math.sin(f / .42 * Math.PI), col.gold);
        else if (f > .46) bubble(ans[0], headY(L[2].y, ans[1]) - 22, f < .7 ? '…' : 'bulb', qa * Math.sin((f - .46) / .54 * Math.PI), col.teal);
      }
    }

    /* ---- the problems: from the screen to the student, to the hackathon table, into a first solution;
            the solution grows into the project at the top, and the project into a paper ---- */
    {
      const fly = seg(P, 4.78, 4.88), toTable = seg(P, 4.88, 4.93), merge = seg(P, 4.92, 4.98);
      const tcx = (HTABLE.x0 + HTABLE.x1) / 2, tcy = HTABLE.y - 16;
      for (let j = 0; j < 3; j++) {
        if (fly <= 0) break;
        const f = seg(fly, j * .2, .6 + j * .2);
        const over = [h.x + (j - 1) * 25, h.y - 112 + Math.sin(clock * 2 + j) * 2];
        let x = lerp(SCREEN.x + 20 + j * 18, over[0], f), y = lerp(SCREEN.y + 22, over[1], f) - Math.sin(f * Math.PI) * 30;
        if (toTable > 0) { x = lerp(over[0], tcx + (j - 1) * 6, toTable); y = lerp(over[1], tcy, toTable) - Math.sin(toTable * Math.PI) * 20; }
        card(x, y, f * (1 - merge), 1 - merge * .4);
      }
      if (merge > 0) {
        const go = seg(P, 5.35, 5.6), pp = seg(P, 5.6, 5.72);
        const x = lerp(tcx, PAPER[0], go), y = lerp(tcy, PAPER[1], go) - Math.sin(go * Math.PI) * 70;
        chip(x, y, merge * (1 - pp), .9 + .5 * sm(merge));
        paper(PAPER[0], PAPER[1] - pp * 6 + (pp >= 1 ? Math.sin(clock * 1.5) * 2 : 0), pp);
        medal(MEDAL[0], MEDAL[1], seg(P, 5.72, 5.82));
      }
    }
    /* the hackathon table, in front of the team, with a timer */
    {
      const a = propA(3), t = HTABLE;
      if (a > .01) {
        c.fillStyle = rgba(col.paper, a); c.strokeStyle = rgba(col.ink, a * .7); c.lineWidth = 1.4;
        rr(t.x0, t.y, t.x1 - t.x0, 7, 2); c.fill(); c.stroke();
        line(t.x0 + 8, t.y + 7, t.x0 + 8, L[3].y); line(t.x1 - 8, t.y + 7, t.x1 - 8, L[3].y);
        TEAMX.forEach(x => { c.strokeStyle = rgba(col.ink, a * .8); line(x - 7, t.y - 1, x + 7, t.y - 1); line(x - 5, t.y - 1, x - 7, t.y - 10); });
        const cx = 818, cy = t.y - 12; c.fillStyle = rgba(col.paper, a); c.strokeStyle = rgba(col.ink, a * .7); c.lineWidth = 1.3;
        c.beginPath(); c.arc(cx, cy, 8, 0, TAU); c.fill(); c.stroke(); line(cx - 2.5, cy - 11, cx + 2.5, cy - 11);
        const ang = -Math.PI / 2 + (P > 4.3 ? clock * 1.5 : 0); c.strokeStyle = rgba(col.gold, a); line(cx, cy, cx + Math.cos(ang) * 6, cy + Math.sin(ang) * 6);
        /* the challenge comes from a partner: its plate hangs over the table */
        const pa = a * seg(P, 4.35, 4.6); c.strokeStyle = rgba(col.slate, pa * SA * .6); c.lineWidth = 1; line(t.x0 + 14, 200, t.x0 + 14, 214); line(t.x1 - 14, 200, t.x1 - 14, 214);
        plate((t.x0 + t.x1) / 2, 220, pa, tx.partner);
      }
    }

    /* One mentor and one new student make the return to the Academy visible. */
    {
      const arrive = seg(P, 6.15, 6.68), leave = 1 - seg(P, 8.2, 8.43);
      if (arrive > 0 && leave > 0) {
        const x = lerp(STOP[4], TEACHER, arrive);
        engineer(x, floorY(x), -1, seg(P, 6.15, 6.28) * leave, {
          walk: arrive < 1 ? x / 9 : null,
          arm: arrive === 1 ? 'point' : null
        });
        const studentIn = seg(P, 6.58, 6.85);
        student(lerp(76, NEW_STUDENT, studentIn), L[0].y, 1, studentIn, {
          walk: studentIn < 1 ? studentIn * 7 : null
        });
      }
    }

    /* ---- the loop: students keep climbing, engineers keep coming back to the Open Groups ---- */
    {
      const loop = seg(P, 7.1, 7.6);
      if (loop > 0) {
        const a = [STOP[4] - 20, L[4].y - 96], b = [FREE.x + 14, FREE.y - 70];
        const pts = arc(a, b, 110, loop, 50);
        dashed(pts, .5 * loop * SA, col.gold, [2, 7], 2);
        if (loop > .95) { const p = pts[pts.length - 1], q = pts[pts.length - 3], ang = Math.atan2(p[1] - q[1], p[0] - q[0]); c.fillStyle = rgba(col.gold, .8 * SA); c.beginPath(); c.moveTo(p[0] + Math.cos(ang) * 8, p[1] + Math.sin(ang) * 8); c.lineTo(p[0] + Math.cos(ang + 2.4) * 8, p[1] + Math.sin(ang + 2.4) * 8); c.lineTo(p[0] + Math.cos(ang - 2.4) * 8, p[1] + Math.sin(ang - 2.4) * 8); c.closePath(); c.fill(); }

      }
    }

    /* ---- 11 · beyond the capital: the map of Armenia; every region connected with Yerevan; then the map condenses
            into the die, where the chip map lies ---- */
    const MA = seg(P, 10.25, 10.6) * (1 - seg(P, 11.8, 11.95));   // hidden once the package is closed
    if (MA > 0) {
      const g = K;   // 0 … 1 into the die
      c.beginPath();
      OUTLINE.forEach((p, i) => { const q = g > 0 ? [lerp(p[0], RECT[i][0], g), lerp(p[1], RECT[i][1], g)] : p; i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); });
      c.closePath();
      c.fillStyle = rgba(col.ink, (col.fill * MA) + g * .04); c.fill();
      c.strokeStyle = rgba(col.ink, (.42 + g * .3) * MA); c.lineWidth = 1.6; c.stroke();
      const at = i => g > 0 ? [lerp(TOWNS[i][0], TOWN_CELLS[i][0], g), lerp(TOWNS[i][1], TOWN_CELLS[i][1], g)] : TOWNS[i];
      const tr = 1 - seg(g, 0, .22);
      /* the traces from the capital, one town after another */
      TOWNS.forEach((p, i) => {
        if (!i) return;
        const f = seg(P, 10.4 + i * .022, 10.62 + i * .022), r = ROUTES[i];
        if (f <= 0 || tr <= 0) return;
        c.strokeStyle = rgba(i <= 3 ? col.gold : col.teal, (i <= 3 ? .78 : .23) * MA * tr); c.lineWidth = i <= 3 ? 2 : 1.4;
        c.beginPath(); c.moveTo(r.P[0][0], r.P[0][1]);
        const d = f * r.L; for (let k = 1; k < r.P.length; k++) { if (r.acc[k] <= d) c.lineTo(r.P[k][0], r.P[k][1]); else { const q = along(r, f); c.lineTo(q[0], q[1]); break; } }
        c.stroke();
      });
      /* the towns: a lab, a school or a company in each, and their people */
      TOWNS.forEach((p0, i) => {
        const on = i ? seg(P, 10.55 + i * .022, 10.7 + i * .022) : seg(P, 10.3, 10.45);
        if (on <= 0) return;
        const p = at(i), big = i <= 3, A = MA * on, rgb = !i ? col.gold : big ? col.gold : [col.teal, col.slate, col.gold][i % 3];
        if (big) glow(p[0], p[1], 24, rgb, .16 * A * tr);
        c.fillStyle = rgba(rgb, A); c.beginPath();
        if (!i) c.rect(p[0] - 7, p[1] - 7, 14, 14); else c.arc(p[0], p[1], big ? 5.5 : 2.8, 0, TAU);
        c.fill(); c.strokeStyle = rgba(col.paper, A); c.lineWidth = 1.2; c.stroke();
        if (i <= 3 && tr > 0) label(tx.cities[i], p[0] + (i === 3 ? -12 : 12), p[1] + (i === 2 ? -12 : i === 0 ? 22 : -10), A * tr * .9, i === 3 ? 'right' : 'left', i ? col.ink : col.gold, i ? 9.5 : 10.5);
      });
      if (g > .55) {
        const a = seg(g, .55, 1) * .5; c.strokeStyle = rgba(col.ink, .18 * a); c.lineWidth = .8;
        for (let x = 1; x < 12; x++) { const X2 = die.l + die.w * x / 12; line(X2, die.t, X2, die.t + die.h); }
        for (let y = 1; y < 9; y++) { const Y = die.t + die.h * y / 9; line(die.l, Y, die.l + die.w, Y); }
      }
    }

    /* ---- the chip: a package closes over the die (SemiTec on its lid), then the lid comes off again and the die
            is left, exactly where the chip map takes over ---- */
    const pk = seg(P, 11.5, 11.8), lid = seg(P, 11.62, 11.9), lift = seg(P, END - .55, END - .2), off = seg(P, END - .45, END - .15);
    if (pk > 0 && off < 1) {
      const body = col.dark ? '34,58,64' : '24,44,51', A = 1 - off;
      const m = 26 * sm(pk), R = { l: die.l - m, t: die.t - m, w: die.w + 2 * m, h: die.h + 2 * m };
      /* the leads, on every side */
      c.strokeStyle = rgba(col.gold, .9 * pk * A); c.lineWidth = 3;
      const n = 12, len = 9 * pk;
      for (let i = 0; i < n; i++) {
        const fx = R.l + R.w * (i + .5) / n, fy = R.t + R.h * (i + .5) / n;
        line(fx, R.t, fx, R.t - len); line(fx, R.t + R.h, fx, R.t + R.h + len);
        line(R.l, fy, R.l - len, fy); line(R.l + R.w, fy, R.l + R.w + len, fy);
      }
      glow(R.l + R.w / 2, R.t + R.h / 2, R.w * .8, col.gold, .12 * pk * A);
      c.fillStyle = rgba(body, pk * A); rr(R.l, R.t, R.w, R.h, 10); c.fill();
      c.strokeStyle = rgba(col.gold, .55 * pk * A); c.lineWidth = 1.4; c.stroke();
      /* the lid with the name; it lifts and goes */
      if (lid > 0) {
        const lA = lid * (1 - lift), dy = -90 * lift, inset = 14;
        c.save(); c.translate(0, dy);
        c.fillStyle = rgba(body, lA); c.strokeStyle = rgba(col.gold, .8 * lA); c.lineWidth = 1.6;
        rr(R.l + inset, R.t + inset, R.w - 2 * inset, R.h - 2 * inset, 8); c.fill(); c.stroke();
        const cx = R.l + R.w / 2, cy = R.t + R.h / 2;
        /* the mark: two mountains (gold and copper over the dark one) */
        c.fillStyle = rgba(col.gold, lA); c.beginPath(); c.moveTo(cx - 34, cy - 22); c.lineTo(cx - 12, cy - 56); c.lineTo(cx + 10, cy - 22); c.closePath(); c.fill();
        c.fillStyle = rgba('201,124,74', lA); c.beginPath(); c.moveTo(cx - 14, cy - 22); c.lineTo(cx + 8, cy - 50); c.lineTo(cx + 34, cy - 22); c.closePath(); c.fill();
        c.font = '600 34px "DM Sans", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.fillStyle = rgba('244,242,234', lA); c.fillText('SemiTec', cx, cy + 20);
        label('FOUNDATION', cx, cy + 42, lA * .85, 'center', col.gold, 10);
        c.fillStyle = rgba(col.gold, lA); c.beginPath(); c.arc(R.l + inset + 16, R.t + R.h - inset - 16, 5, 0, TAU); c.fill();   // pin 1
        c.restore();
      }
    }
  }

  /* ---- the clock: story position ↔ seconds ---- */
  const KN = (() => { const k = [[0, 0]]; let t = 0; for (let s = 1; s < N; s++) { t += SECS[s - 1]; k.push([s, t]); } k.push([END, t + OPEN_S], [LAST, t + OPEN_S + TAIL_S]); return k; })();
  function timeOf(P) { if (P <= 0) return 0; for (let i = 1; i < KN.length; i++) if (P <= KN[i][0]) { const a = KN[i - 1], b = KN[i]; return a[1] + (b[1] - a[1]) * (P - a[0]) / (b[0] - a[0]); } return KN[KN.length - 1][1]; }
  function pOf(t) { if (t <= 0) return 0; for (let i = 1; i < KN.length; i++) if (t <= KN[i][1]) { const a = KN[i - 1], b = KN[i]; return a[0] + (b[0] - a[0]) * (t - a[1]) / (b[1] - a[1]); } return KN[KN.length - 1][0]; }
  /* each step's text comes in when its work begins */
  const textP = s => s - .72;

  function attach(holder) {
    const cv = document.createElement('canvas'); cv.className = 'film-canvas bridge-canvas'; holder.append(cv);
    const c = cv.getContext('2d');
    /* intro: the first animation (0 … 1), played once the opening is in place; idir: its direction while it plays.
       The labs: labDone (the first visit has shown all four parts), labSt (the place the student works at),
       idle (at rest in the labs the student keeps working, one part after another; idleT counts its seconds) */
    const st = { side: 0, sideNow: 0, align: null, raf: 0, P: 0, T: 0, dir: 0, rate: 1, last: 0, seen: true, intro: 0, idir: 0, irate: 1, heading: 0,
      labDone: false, labSt: 3, idleOn: false, idleT: 0, idleBase: 3, speed: 1, persona: null, spotOn: 0 };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* the part the student is on while working in the labs at rest: k-th part, from one place to the next */
    function idlePart() {
      const k = Math.floor(st.idleT / PART_S), f = st.idleT / PART_S - k;
      const from = (st.idleBase + Math.max(0, k - 1)) % 4, to = (st.idleBase + k) % 4;
      const wf = k === 0 ? 0 : Math.min(.6, Math.abs(STA[to] - STA[from]) / (45 * PART_S));
      return { k, f, from: k === 0 ? to : from, to, wf };
    }
    const spotAt = P => {
      const S = st.persona && SPOTS[st.persona]; if (!S) return null;
      const k = clamp(Math.round(P), 0, S.length - 1), v = S[k]; if (!v) return null;
      return { x: v[0], y: v[1], r: v[2], a: 1 - clamp((Math.abs(P - k) - .08) / .3) };
    };
    const ctx = () => { const sp = spotAt(st.P > .001 ? st.P : 0); if (sp) sp.a *= st.spotOn; return { labDone: st.labDone, labSt: st.labSt, idle: st.idleOn && st.P === 3 ? idlePart() : null, ph: st.ph, spot: sp }; };
    /* phones (under 600 px): the drawing takes the top half of the screen, wider than the screen and centred on what
       each step is about; while a text is open ("Read more") it becomes a lower band so it stays in view */
    const BAND_TOP = 34, band = H => H * (st.reading ? .26 : st.compact ? .53 : .5);
    function place(W, H) {
      /* a little larger than before (Dec 2026): on desktops it reaches from just under the title to the foot of the screen */
      st.ph = W < 600;
      if (st.ph && !st.align) { const s = band(H) / FH; st.sNow = st.sNow ? lerp(st.sNow, s, .18) : s; return { x: (W - FW * st.sNow) / 2, y: BAND_TOP, s: st.sNow }; }
      if (st.ph) { const s = band(H) / FH, normal = { x: (W - FW * s) / 2, y: BAND_TOP, s }, sa = st.align.w / (DIE.w * FW), al = { x: st.align.l - DIE.l * FW * sa, y: st.align.t - DIE.t * FH * sa, s: sa }, k = st.align.k;
        return { x: lerp(normal.x, al.x, k), y: lerp(normal.y, al.y, k), s: lerp(normal.s, al.s, k) }; }
      /* the opening that plays by itself (computers): the drawing keeps one place on the left, given by the page */
      if (st.box && W >= 900) {
        const b = st.box, s = Math.min(b.w / FW, b.h / FH), normal = { x: b.l + (b.w - FW * s) / 2, y: b.t + (b.h - FH * s) / 2, s };
        if (!st.align) return normal;
        const sa = st.align.w / (DIE.w * FW), al = { x: st.align.l - DIE.l * FW * sa, y: st.align.t - DIE.t * FH * sa, s: sa }, k = st.align.k;
        return { x: lerp(normal.x, al.x, k), y: lerp(normal.y, al.y, k), s: lerp(normal.s, al.s, k) };
      }
      const phone = W < 900, top = phone ? 96 : 112, bottom = phone ? H - top - H * .36 : 18;
      const s = Math.min(W * (phone ? 1 : .7) / FW, (H - top - bottom) / FH), w = FW * s, h = FH * s;
      const normal = { x: ST.clamp((W - w) / 2 - (phone ? 0 : st.sideNow * W * .17), 0, Math.max(0, W - w)), y: top + (phone ? (H - top - bottom - h) / 2 : 0), s };
      if (!st.align) return normal;
      const sa = st.align.w / (DIE.w * FW), al = { x: st.align.l - DIE.l * FW * sa, y: st.align.t - DIE.t * FH * sa, s: sa }, k = st.align.k;
      return { x: lerp(normal.x, al.x, k), y: lerp(normal.y, al.y, k), s: lerp(normal.s, al.s, k) };
    }
    function draw() {
      st.raf = 0;
      if (!cv.isConnected) return;
      const now = performance.now(), dt = Math.min(.1, (now - (st.last || now)) / 1000); st.last = now;
      if (st.dir && st.P === 3 && st.idleOn) {
        /* leaving the labs: the student first finishes the part they are on */
        /* (a little faster, without a cut: the student stays where this part ends and walks on from there) */
        const cur = idlePart(), end = (cur.k + 1) * PART_S - 1e-3;
        st.idleT = Math.min(end, st.idleT + dt * Math.max(2.5, st.rate));
        if (st.idleT >= end - 1e-6) { st.labSt = cur.to; st.idleOn = false; st.idleT = 0; }
      } else if (st.dir) {
        /* the start of a step, where the text and the drawing change places, keeps its calm speed (going forward: just
           after a rest; going back: just before one, and while the text goes); walking is never fast either */
        const fl = Math.floor(st.P + 1e-6), into = timeOf(st.P) - timeOf(fl);
        const calm = st.P < N - 1 && into < CALM;   // the first (or, going back, the last) 1.3 s of a step
        /* scrolling on (either way) makes the whole step faster, except the moment the text and the drawing change places */
        /* asked for a step further on (the next pressed again, a later chapter chosen): it goes through the steps in
           between faster, the further it has to go the faster, so it soon reaches the one asked for */
        const gap = Math.abs(st.T - st.P), catchUp = gap > 1.02 ? Math.min(12, 2.5 + (gap - 1) * 3.5) : st.rush ? 3 : 1;
        const rate = (calm && catchUp === 1 ? 1 : st.rate) * st.speed * catchUp;
        const t = timeOf(st.P) + dt * rate * st.dir, Tt = timeOf(st.T);
        if ((Tt - t) * st.dir <= 0) { st.P = st.T; st.dir = 0; st.rate = 1; st.rush = false; } else st.P = pOf(t);
      }
      if (st.P >= 3 - 1e-6 && !st.labDone && st.P >= 3) st.labDone = true;
      if (st.P === 3 && !st.dir && !st.idleOn) { st.idleOn = true; st.idleT = 0; st.idleBase = st.labSt; }
      if (st.idleOn && st.P === 3 && !st.dir && st.seen && !reduce) st.idleT += dt;
      if (st.P !== 3 && !st.dir) st.idleOn = false;
      if (st.idir) {
        st.intro = clamp(st.intro + dt / INTRO_S * st.irate * st.idir * st.speed);
        if ((st.idir > 0 && st.intro >= 1) || (st.idir < 0 && st.intro <= 0)) { st.idir = 0; st.irate = 1; }
      }
      if (st.P > .02) st.intro = 1;
      st.sideNow += (st.side - st.sideNow) * .1;
      const spotT = st.persona ? 1 : 0; st.spotOn += (spotT - st.spotOn) * .12; if (Math.abs(spotT - st.spotOn) < .005) st.spotOn = spotT;
      const r = holder.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height)), p = place(W, H);
      const w = FW * p.s, h = FH * p.s, cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      Object.assign(cv.style, { left: p.x.toFixed(2) + 'px', top: p.y.toFixed(2) + 'px', width: w.toFixed(2) + 'px', height: h.toFixed(2) + 'px' });
      c.setTransform(cw / FW, 0, 0, ch / FH, 0, 0); c.clearRect(0, 0, FW, FH);
      paint(c, st.P > .001 ? st.P : st.intro - 1, reduce ? 0 : now / 1000, ctx());
      const alive = !reduce && st.seen && st.P < END - .05 && !document.documentElement.classList.contains('sub-open');   // a page in front: the film rests
      const sizing = st.ph && !st.align && Math.abs(st.sNow - band(H) / FH) > 1e-3;
      if (st.dir || st.idir || Math.abs(st.side - st.sideNow) > .002 || alive || sizing || st.spotOn !== (st.persona ? 1 : 0)) st.raf = requestAnimationFrame(draw);
    }
    const kick = () => { if (!st.raf) { st.last = 0; st.raf = requestAnimationFrame(draw); } };
    ST.filmWake = kick;   // the page in front closed: the film plays on
    if ('IntersectionObserver' in window) new IntersectionObserver(es => {
      st.seen = es.some(e => e.isIntersecting);
      if (st.seen) kick(); else if (st.P < .02 && !st.idir) st.intro = 0;
    }).observe(holder);
    kick();
    const startIntro = () => { if (st.intro < 1 && st.idir <= 0 && st.P < .02) { st.idir = 1; st.irate = reduce ? 40 : 1; kick(); } };
    return {
      set(P, side, align, ready) {
        st.side = side || 0; st.align = align;
        if (!st.dir) { const r = Math.round(P); st.P = Math.abs(P - r) < .03 && r <= N - 1 ? r : P; }
        if (ready && !st.idir && st.intro === 0) startIntro();
        kick();
      },
      arrive() {
        if (st.P > .02) { st.intro = 1; return null; }
        startIntro();
        return {
          done: () => !st.idir,
          hurry: () => { st.irate = Math.min(4, st.irate * 1.7); },
          reverse: dir => { st.idir = dir > 0 ? 1 : -1; st.irate = 1; kick(); }
        };
      },
      playTo(P, rush) {
        st.rush = !!rush;
        if (Math.abs(timeOf(P) - timeOf(st.P)) < 1e-4) return false;
        const d = Math.sign(P - st.P);
        if (d !== st.dir) st.rate = 1;
        st.T = P; st.dir = d; st.heading = d; st.intro = 1; st.idir = 0; kick(); return true;
      },
      hurry() { if (st.dir) st.rate = Math.min(4, st.rate * 1.7); },
      stop() { st.dir = 0; st.rate = 1; st.intro = 1; st.idir = 0; },
      busy: () => !!st.dir,
      /* the way the story last moved (1 on, -1 back): going back, the drawing moves aside before the earlier text comes */
      heading: () => st.heading,
      bandBottom: (H, W) => (W || innerWidth) < 600 ? BAND_TOP + band(H) : 96 + H * .36,
      reading(on) { if (!!on !== !!st.reading) { st.reading = !!on; kick(); } },
      compact(on) { if (!!on !== !!st.compact) { st.compact = !!on; kick(); } },
      /* the opening plays by itself (menu layout): its speed, and the path being followed (null: everyone) */
      speed(v) { st.speed = v || 1; },
      box(b) { const k = b ? [b.l, b.t, b.w, b.h].map(Math.round).join() : ''; if (k !== st.boxK) { st.boxK = k; st.box = b; kick(); } },
      persona(p) { st.persona = p || null; kick(); },
      intro: () => st.intro, introBusy: () => !!st.idir,
      P: () => st.P,
      meta: { width: FW, height: FH, die: DIE }
    };
  }
  /* the hand-over to the chip map (P relative to the end): the drawing moves onto the chip map, then the chip map comes in under the package */
  const reveal = { align: [-.95, -.65], map: [-.55, -.3] };
  ST.film = { attach, timeOf, pOf, textP, reveal, end: () => END, last: () => LAST, rests: () => [...Array(N).keys(), LAST] };
})();
