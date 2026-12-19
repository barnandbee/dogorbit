// Dog Orbit — scenes, puzzles, input and game flow.
(() => {
  const { LEVELS, PHYS, step: physStep, simulate, findShots } = window.DO_LEVELS;
  const A = window.ART, SND = window.SOUND, TAU = Math.PI * 2;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');

  let W = 0, H = 0, DPR = 1, T = 0;
  const view = { ox: 0, oy: 0, S: 100 };
  const px = (x) => view.ox + (x * view.S) / 100;
  const py = (y) => view.oy + (y * view.S) / 100;
  const pl = (l) => (l * view.S) / 100;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const FIRST_GALAXY = 12; // levels 0..11 are Alfie & Junie's; 12..17 are Zeke's
  const LAST_MAIN = 17;    // finishing this completes the game
  const LONDON = 18;       // the secret London tour, which unlocks Sebbie

  // ---------- save data ----------
  const SAVE_KEY = 'dogorbit-v1';
  let prog = loadProg();
  function loadProg() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* ignore */ }
    if (!p || !Array.isArray(p.done)) p = { done: [] };
    return Object.assign({ cheese: 0, ball: 0, meat: 0, crumpet: 0, coneOff: false, muted: false, metZeke: false, sebbie: false, crew: null, walkBest: 0, sawWalk: false }, p);
  }
  function saveProg() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(prog)); } catch (e) { /* ignore */ } }
  const isUnlocked = (i) => i === 0 || prog.done.includes(i - 1) || prog.done.includes(i);
  const zekeUnlocked = () => prog.done.includes(FIRST_GALAXY - 1);
  const finishedGame = () => prog.done.includes(LAST_MAIN);
  const sebbieUnlocked = () => !!prog.sebbie;
  const walkUnlocked = () => sebbieUnlocked();
  // Space Walkies rewards: best distance unlocks new playable characters
  const BABY_AT = 300, FINN_AT = 600;
  const babyUnlocked = () => walkUnlocked() && (prog.walkBest || 0) >= BABY_AT;
  const finnUnlocked = () => walkUnlocked() && (prog.walkBest || 0) >= FINN_AT;
  function resetProgress() { prog.done = []; prog.coneOff = false; prog.metZeke = false; prog.sebbie = false; prog.crew = null; prog.sawWalk = false; saveProg(); applyCrew(); }

  // ---------- dogs ----------
  // Slots: 'a' (+ boop), 'j' (× boop), 'z' (square boop). KEYS says which dog fills each slot.
  const DEFAULT_CREW = { a: 'alfie', j: 'junie', z: 'zeke' };
  let KEYS = { ...DEFAULT_CREW };
  const dogs = {
    alfie: { id: 'alfie', name: 'Alfie', key: 'a', color: A.COLORS.a, x: 10, y: 92, tilt: 0, phase: 0, size: 1, cone: true, healed: false, anim: null, thrust: false, chomp: 0 },
    junie: { id: 'junie', name: 'Junie', key: 'j', color: A.COLORS.j, x: 90, y: 92, tilt: 0, phase: 2.1, size: 1, cone: false, anim: null, thrust: false, chomp: 0 },
    zeke: { id: 'zeke', name: 'Zeke', key: 'z', color: A.COLORS.z, x: 50, y: 92, tilt: 0, phase: 4.2, size: 1.12, cone: false, anim: null, thrust: false, chomp: 0 },
    sebbie: { id: 'sebbie', name: 'Sebbie', key: null, color: A.COLORS.s, x: 50, y: 92, tilt: 0, phase: 1.2, size: 1, cone: false, anim: null, thrust: false, chomp: 0 },
    babyjunie: { id: 'babyjunie', name: 'Baby Junie', key: null, color: A.COLORS.b, x: 50, y: 92, tilt: 0, phase: 3.3, size: 0.82, cone: false, anim: null, thrust: false, chomp: 0 },
    finn: { id: 'finn', name: 'Mr Finn', full: 'Mr Finn Boffington', key: null, color: A.COLORS.f, x: 50, y: 92, tilt: 0, phase: 5.1, size: 0.95, cone: false, anim: null, thrust: false, chomp: 0 },
  };
  const ALL = [dogs.alfie, dogs.junie, dogs.zeke, dogs.sebbie, dogs.babyjunie, dogs.finn];
  const DEEP = { alfie: A.COLORS.aDeep, junie: A.COLORS.jDeep, zeke: A.COLORS.zDeep, sebbie: A.COLORS.sDeep, babyjunie: A.COLORS.bDeep, finn: A.COLORS.fDeep };
  const PATSYM = { a: '+', j: '×', z: '⊞' };
  // round face pictures: Mr Finn's picture is his whole body, so he has a separate face crop
  const faceSrc = (id) => (id === 'finn' ? 'assets/finn_face.png' : `assets/${id}.png`);
  // the crew only changes once the whole game has been finished
  function applyCrew() {
    KEYS = finishedGame() && prog.crew ? { ...prog.crew } : { ...DEFAULT_CREW };
    for (const d of ALL) d.key = null;
    for (const k in KEYS) dogs[KEYS[k]].key = k;
  }
  const slotCol = (k) => dogs[KEYS[k]].color;
  const slotDeep = (k) => DEEP[KEYS[k]];
  const COLOR_WORD = { alfie: 'gold', junie: 'blue', zeke: 'red', sebbie: 'purple', babyjunie: 'pink', finn: 'green' };
  const SLOT_OF_NAME = { Alfie: 'a', Junie: 'j', Zeke: 'z' }, SLOT_OF_COLOR = { gold: 'a', blue: 'j', red: 'z' };
  // level text is written for the default crew; swap in whoever fills each slot
  function crewText(txt) {
    if (!txt || ['a', 'j', 'z'].every((k) => KEYS[k] === DEFAULT_CREW[k])) return txt;
    return txt.replace(/\b(Alfie|Junie|Zeke|[Gg]old|[Bb]lue|[Rr]ed)\b/g, (w) => {
      if (SLOT_OF_NAME[w]) return dogs[KEYS[SLOT_OF_NAME[w]]].name;
      const c = COLOR_WORD[KEYS[SLOT_OF_COLOR[w.toLowerCase()]]];
      return w[0] === w[0].toUpperCase() ? c[0].toUpperCase() + c.slice(1) : c;
    });
  }
  const UNLOCK = { zeke: () => zekeUnlocked(), sebbie: () => sebbieUnlocked(), babyjunie: () => babyUnlocked(), finn: () => finnUnlocked() };
  const unlockedDogs = () => ALL.filter((d) => !UNLOCK[d.id] || UNLOCK[d.id]());
  const dogByKey = (k) => dogs[KEYS[k]];
  let active = 'alfie';

  function home(k) {
    if (view.side) {
      const x = -((view.ox / 2) / view.S) * 100;
      const three = LEVEL && LEVEL.keys.length === 3;
      const yAt = (p) => ((p - view.oy) / view.S) * 100;
      if (k === 'a') return [x, yAt(Math.max(view.oy + 50, Math.min(H * 0.42, H - 230)))];
      if (k === 'j') return [100 - x, yAt(three ? Math.max(view.oy + 50, H * 0.22) : Math.max(view.oy + 50, Math.min(H * 0.42, H - 230)))];
      return [100 - x, yAt(Math.max(view.oy + 60, Math.min(H * 0.47, H - 330)))];
    }
    const y = clamp((view.bottomY || 100) - 17, 90, 116);
    return [{ a: 10, j: 90, z: 50 }[k], y];
  }

  function applyCone() {
    dogs.alfie.cone = !prog.coneOff;
    dogs.alfie.healed = !!prog.coneOff;
    dogs.alfie.conePop = null;
  }
  function stopDogs() {
    for (const d of ALL) { d.anim = null; d.tilt = 0; d.thrust = false; d.chomp = 0; }
  }

  function flyTo(dog, x, y, dur, cb) {
    dog.anim = { fx: dog.x, fy: dog.y, tx: x, ty: y, t: 0, dur, cb };
    dog.thrust = true;
  }

  function updateDog(dog, dt) {
    if (dog.anim) {
      const a = dog.anim;
      a.t += dt;
      const p = clamp(a.t / a.dur, 0, 1), e = ease(p);
      dog.x = lerp(a.fx, a.tx, e); dog.y = lerp(a.fy, a.ty, e);
      dog.tilt = clamp((a.tx - a.fx) * 0.012, -0.5, 0.5) * Math.sin(Math.PI * p);
      if (p >= 1) {
        dog.anim = null; dog.thrust = false; dog.tilt = 0;
        if (a.cb) a.cb();
      }
    }
    if (dog.chomp > 0) dog.chomp -= dt;
  }

  function drawDogAt(dog, r, opt = {}) {
    const still = !dog.anim && !opt.noBob;
    const bob = still ? Math.sin(T * 1.8 + dog.phase) * 0.7 : 0;
    A.drawDog(ctx, dog, px(dog.x), py(dog.y + bob), pl(r * dog.size), T, {
      active: opt.active, thrust: dog.thrust || opt.thrust, chomp: dog.chomp > 0, scale: opt.scale,
    });
  }

  // ---------- particles & bubbles ----------
  let parts = [];
  function sparks(x, y, color, n = 12, speed = 30) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = speed * (0.4 + Math.random() * 0.8);
      parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.7 + Math.random() * 0.4, max: 1.1, color, size: 0.6 + Math.random() * 0.8 });
    }
  }
  function crumbs(x, y, type, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = 15 + Math.random() * 25;
      parts.push({ kind: type, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 10, g: 30, life: 1 + Math.random() * 0.5, max: 1.5, size: 1 + Math.random(), rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 8 });
    }
  }
  function rainTreats(dt, types) {
    if (Math.random() < dt * 6) {
      const type = types[Math.floor(Math.random() * types.length)];
      parts.push({ kind: type, x: Math.random() * 100, y: -5, vx: (Math.random() - 0.5) * 6, vy: 10 + Math.random() * 10, g: 4, life: 6, max: 6, size: 1.5 + Math.random() * 1.5, rot: 0, vr: (Math.random() - 0.5) * 3 });
    }
    if (Math.random() < dt * 20) {
      parts.push({ kind: 'confetti', color: ['#ffc23d', '#5fd3ff', '#ff6b4a', '#ff6fb5', '#9cff6f', '#fff'][Math.floor(Math.random() * 6)], x: Math.random() * 100, y: -3, vx: (Math.random() - 0.5) * 8, vy: 8 + Math.random() * 8, g: 3, life: 6, max: 6, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10 });
    }
  }
  function updateParts(dt) {
    for (const p of parts) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.g) p.vy += p.g * dt;
      if (p.vr) p.rot += p.vr * dt;
      p.vx *= 1 - 0.8 * dt; if (!p.g) p.vy *= 1 - 0.8 * dt;
      p.life -= dt;
    }
    parts = parts.filter((p) => p.life > 0);
  }
  function drawParts() {
    for (const p of parts) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.5);
      if (p.kind === 'spark') {
        A.glow(ctx, px(p.x), py(p.y), pl(p.size * 2.2), p.color);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(p.x), py(p.y), pl(p.size * 0.35), 0, TAU); ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.translate(px(p.x), py(p.y)); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.fillRect(-pl(0.8), -pl(0.4), pl(1.6), pl(0.8));
      } else {
        A.drawTreat(ctx, p.kind, px(p.x), py(p.y), pl(p.size), p.rot);
      }
      ctx.restore();
    }
  }

  let bubbles = [];
  function say(dog, text, dur = 2.2) {
    bubbles = bubbles.filter((b) => b.dog !== dog);
    bubbles.push({ dog, text, t: dur });
  }
  function drawBubbles(r) {
    for (const b of bubbles) {
      const d = b.dog;
      const size = clamp(pl(3.4), 13, 22);
      ctx.save(); ctx.globalAlpha = clamp(b.t * 3, 0, 1);
      A.drawBubble(ctx, px(d.x), py(d.y - r * d.size * 1.35), b.text, size);
      ctx.restore();
    }
  }

  // ---------- UI ----------
  const ui = {
    top: $('topbar'), bar: $('dogbar'), toast: $('toast'), title: $('title'), win: $('win'), end: $('endPanel'), pack: $('packPanel'),
    btnAlfie: $('btnAlfie'), btnJunie: $('btnJunie'), btnZeke: $('btnZeke'), btnSebbie: $('btnSebbie'), btnBaby: $('btnBaby'), btnFinn: $('btnFinn'), btnHint: $('btnHint'), btnReset: $('btnReset'),
    btnMap: $('btnMap'), btnMute: $('btnMute'), lvlName: $('lvlName'), mapFoot: $('mapFoot'), btnGalaxy: $('btnGalaxy'),
    btnCrew: $('btnCrew'), crew: $('crewPanel'), seb: $('sebbiePanel'), walk: $('walkPanel'),
  };
  const BTN = { alfie: ui.btnAlfie, junie: ui.btnJunie, zeke: ui.btnZeke, sebbie: ui.btnSebbie, babyjunie: ui.btnBaby, finn: ui.btnFinn };
  const btnFor = (id) => BTN[id];
  function showUI({ top = false, bar = false, title = false, mapFoot = false }) {
    ui.top.classList.toggle('hidden', !top);
    ui.bar.classList.toggle('hidden', !bar);
    ui.title.classList.toggle('hidden', !title);
    ui.mapFoot.classList.toggle('hidden', !mapFoot);
    ui.win.classList.add('hidden');
    ui.end.classList.add('hidden');
    ui.pack.classList.add('hidden');
    ui.seb.classList.add('hidden');
    ui.crew.classList.add('hidden');
    ui.walk.classList.add('hidden');
    hideToast();
  }
  const ICON = {};
  const TREAT_NAME = { cheese: 'moon cheese', ball: 'tennis ball', meatball: 'meteor meatball', crumpet: 'crumpet' };
  function makeIcons() {
    for (const t of ['cheese', 'ball', 'meatball', 'crumpet']) {
      const c = document.createElement('canvas'); c.width = c.height = 96;
      const g = c.getContext('2d');
      if (t === 'cheese') A.drawCheese(g, 48, 52, 30, 0);
      else if (t === 'ball') A.drawBall(g, 48, 48, 22, 0);
      else if (t === 'meatball') A.drawMeatball(g, 56, 44, 26, 0, true);
      else A.drawCrumpet(g, 48, 52, 34, 0);
      ICON[t] = c.toDataURL();
    }
    document.querySelectorAll('img.ti').forEach((im) => (im.src = ICON[im.dataset.t]));
  }
  const iconHTML = (t) => `<img class="ti" src="${ICON[t]}" alt="${TREAT_NAME[t]}">`;
  function updateCounts() {
    $('cntCheese').textContent = prog.cheese;
    $('cntBall').textContent = prog.ball;
    $('cntMeat').textContent = prog.meat;
    $('meatCount').classList.toggle('hidden', !zekeUnlocked() && !prog.meat);
    $('cntCrumpet').textContent = prog.crumpet;
    $('crumpetCount').classList.toggle('hidden', !prog.crumpet);
    let stats = '';
    if (prog.cheese + prog.ball + prog.meat > 0) {
      stats = `Treats so far: ${iconHTML('cheese')} ${prog.cheese} &nbsp; ${iconHTML('ball')} ${prog.ball}`;
      if (prog.meat || zekeUnlocked()) stats += ` &nbsp; ${iconHTML('meatball')} ${prog.meat}`;
      if (prog.crumpet) stats += ` &nbsp; ${iconHTML('crumpet')} ${prog.crumpet}`;
    }
    $('titleStats').innerHTML = stats;
    $('btnPlay').textContent = prog.done.length ? 'Keep flying!' : 'Play';
    $('tagline').textContent = unlockedDogs().length > 4 ? "The whole crew's space treat adventure"
      : sebbieUnlocked() ? "Alfie, Junie, Zeke & Sebbie's space treat adventure"
      : zekeUnlocked() ? "Alfie, Junie & Zeke's space treat adventure" : "Alfie & Junie's space treat adventure";
  }
  let toastTimer = null;
  function toast(text, ms = 5500) {
    ui.toast.textContent = text;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, ms);
  }
  function hideToast() { ui.toast.classList.remove('show'); }
  function flash(el, cls = 'wiggle') {
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 900);
  }

  function setActive(id, quiet) {
    active = id;
    for (const k in BTN) BTN[k].classList.toggle('active', k === id);
    if (!quiet) { SND.woof(id); sparks(dogs[id].x, dogs[id].y, dogs[id].color, 8, 20); }
  }

  function setMuted(m) {
    prog.muted = m; saveProg();
    SND.setMuted(m);
    ui.btnMute.textContent = m ? '🔇' : '🔊';
    ui.btnMute.setAttribute('aria-label', m ? 'Sound off' : 'Sound on');
  }

  // ---------- layout ----------
  function layout() {
    const topH = !ui.top.classList.contains('hidden') ? ui.top.offsetHeight + 6 : 10;
    let botH = 10;
    const barOn = !ui.bar.classList.contains('hidden');
    const three = ui.bar.classList.contains('three');
    const walk = ui.bar.classList.contains('walk');
    const side = barOn && W > H * 1.2 && W >= 640 && (walk ? H < 600 : !three || H >= 600);
    if (ui.bar.classList.contains('side') !== side) ui.bar.classList.toggle('side', side);
    view.side = side;
    if (barOn && !side) botH = ui.bar.offsetHeight + 6;
    if (side) botH = Math.max(botH, H * 0.11);
    if (!ui.mapFoot.classList.contains('hidden')) botH = ui.mapFoot.offsetHeight + 6;
    if (scene && scene.square) { botH = Math.max(botH, scene.square(H)); }
    const sideW = side ? 2 * (Math.max(...ALL.map((d) => BTN[d.id].offsetWidth)) + 24) : 0;
    const availW = W - 16 - sideW, availH = Math.max(100, H - topH - botH);
    view.S = Math.min(availW, availH);
    view.ox = (W - view.S) / 2;
    view.oy = topH + (availH - view.S) / 2;
    view.bottomY = ((H - botH - view.oy) / view.S) * 100;
  }
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function drawFaceBadge(id, bx, by, br, col) {
    const im = A.imgs[id === 'finn' ? 'finnface' : id];
    ctx.save(); ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fillStyle = '#20184d'; ctx.fill(); ctx.clip();
    if (im && im.naturalWidth) { const h = br * 2.3, w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, bx - w / 2, by - h / 2, w, h); }
    ctx.restore();
    ctx.strokeStyle = col; ctx.lineWidth = pl(0.5); ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.stroke();
  }

  // =====================================================================
  // Puzzles
  // =====================================================================

  // ---------- 1. Constellation connect ----------
  function Constellation(lv) {
    const seq = [];
    lv.strokes.forEach((s) => {
      const start = seq.length;
      s.pts.forEach((p, i) => seq.push({ x: p[0], y: p[1], owner: p[2], first: i === 0, last: i === s.pts.length - 1, closed: s.closed, start, single: s.pts.length === 1, wig: 0, lit: 0 }));
    });
    const P = {
      kind: 'constellation', next: 0, lines: [], busy: false, done: false, hintT: 0,
      update(dt) {
        for (const s of seq) { if (s.wig > 0) s.wig -= dt; if (s.lit > 0) s.lit -= dt; }
        if (this.hintT > 0) this.hintT -= dt;
        for (const l of this.lines) l.t = Math.min(1, l.t + dt * 4);
      },
      starAt(w) {
        let best = -1, bd = 9;
        seq.forEach((s, i) => {
          const d = Math.hypot(s.x - w.x, s.y - w.y) - (i === this.next ? 2 : 0);
          if (d < bd) { bd = d; best = i; }
        });
        return best;
      },
      down(w) {
        if (this.busy || this.done) return false;
        const i = this.starAt(w);
        if (i < 0) return false;
        if (i < this.next) { sparks(seq[i].x, seq[i].y, '#fff', 5, 15); SND.bleep(i); return true; }
        if (i > this.next) {
          seq[i].wig = 0.4; SND.nope(); this.hintT = 1.6;
          return true;
        }
        const st = seq[i], dog = dogByKey(st.owner);
        if (dog.id !== active) {
          SND.nope(); st.wig = 0.4;
          say(dogs[active], `That's ${dog.name}'s star!`);
          flash(btnFor(dog.id));
          return true;
        }
        this.busy = true;
        flyTo(dog, st.x, st.y + 7, 0.45, () => {
          this.busy = false;
          st.lit = 0.6;
          if (!st.first) { const pr = seq[i - 1]; this.lines.push({ a: pr, b: st, t: 0 }); }
          if (st.last && st.closed && !st.single) this.lines.push({ a: st, b: seq[st.start], t: 0 });
          SND.bleep(i);
          sparks(st.x, st.y, dog.color, 12, 28);
          this.next++;
          if (this.next >= seq.length) { this.done = true; setTimeout(() => celebrate(), 450); }
          else {
            const nx = dogByKey(seq[this.next].owner);
            const teach = LEVEL.i === 0 || (LEVEL.i === FIRST_GALAXY && nx.key === 'z');
            if (nx.id !== active && teach && !this.told) {
              this.told = true;
              say(dog, `Your turn, ${nx.name}!`);
              flash(btnFor(nx.id), 'pulse');
            }
          }
        });
        return true;
      },
      hint() {
        if (this.done) return;
        this.hintT = 3;
        const st = seq[this.next], dog = dogByKey(st.owner);
        if (dog.id !== active) { say(dogs[active], `Swap to ${dog.name}!`); flash(btnFor(dog.id), 'pulse'); }
        else say(dog, `Star number ${this.next + 1}!`);
      },
      drawBelow() {
        ctx.save();
        ctx.setLineDash([pl(1), pl(1.6)]); ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = pl(0.5);
        lv.strokes.forEach((s) => {
          if (s.pts.length < 2) return;
          ctx.beginPath();
          s.pts.forEach((p, i) => (i ? ctx.lineTo(px(p[0]), py(p[1])) : ctx.moveTo(px(p[0]), py(p[1]))));
          if (s.closed) ctx.closePath();
          ctx.stroke();
        });
        ctx.restore();
        ctx.save(); ctx.lineCap = 'round';
        const glowAmt = this.done ? 1 + 0.5 * Math.sin(T * 6) : 1;
        for (const l of this.lines) {
          const ex = lerp(l.a.x, l.b.x, l.t), ey = lerp(l.a.y, l.b.y, l.t);
          ctx.strokeStyle = slotCol(l.b.owner); ctx.globalAlpha = 0.35; ctx.lineWidth = pl(2.6 * glowAmt);
          ctx.beginPath(); ctx.moveTo(px(l.a.x), py(l.a.y)); ctx.lineTo(px(ex), py(ey)); ctx.stroke();
          ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = pl(0.9);
          ctx.beginPath(); ctx.moveTo(px(l.a.x), py(l.a.y)); ctx.lineTo(px(ex), py(ey)); ctx.stroke();
        }
        ctx.restore();
      },
      drawAbove() {
        seq.forEach((s, i) => {
          const col = slotCol(s.owner), deep = slotDeep(s.owner);
          let r = 3.8;
          const wig = s.wig > 0 ? Math.sin(s.wig * 50) * 0.8 : 0;
          const x = px(s.x + wig), y = py(s.y);
          if (i < this.next) {
            A.glow(ctx, x, y, pl(6 + (s.lit > 0 ? s.lit * 8 : 0)), col, 0.8);
            ctx.fillStyle = '#fffbea'; ctx.strokeStyle = col;
            A.roundStar(ctx, x, y, pl(r), T * 0.5 + i);
            if (s.single) A.glow(ctx, x, y, pl(9), col, 0.5);
          } else {
            const isNext = i === this.next;
            if (isNext) {
              r *= 1.25 + 0.12 * Math.sin(T * 6);
              A.glow(ctx, x, y, pl(9), col, 0.7);
              ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = pl(0.4);
              const ring = (T * 1.2) % 1;
              ctx.globalAlpha = 1 - ring; ctx.beginPath(); ctx.arc(x, y, pl(4 + ring * 6), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
              if (this.hintT > 0) {
                ctx.strokeStyle = '#fff'; ctx.lineWidth = pl(0.7);
                ctx.beginPath(); ctx.arc(x, y, pl(7 + Math.sin(T * 10) * 1.2), 0, TAU); ctx.stroke();
              }
            }
            ctx.save(); ctx.globalAlpha = isNext ? 1 : 0.7;
            ctx.fillStyle = col; ctx.strokeStyle = deep;
            A.roundStar(ctx, x, y, pl(r), -Math.PI / 2);
            ctx.restore();
            ctx.fillStyle = '#1b1446';
            ctx.font = `800 ${Math.max(10, pl(isNext ? 3.4 : 2.7))}px "Baloo 2", system-ui, sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(String(i + 1), x, y + pl(0.5));
          }
        });
      },
    };
    return P;
  }

  // ---------- 2. Gravity slingshot ----------
  function Sling(lv, li) {
    const keys = Object.keys(lv.starts);
    const treats = lv.treats.map((t) => ({ ...t, eaten: false }));
    const flights = {}, eaten = {};
    for (const k of keys) {
      flights[k] = null; eaten[k] = false;
      const d = dogByKey(k); d.x = lv.starts[k][0]; d.y = lv.starts[k][1];
    }
    const nextHungry = (k) => {
      const i = keys.indexOf(k);
      for (let s = 1; s < keys.length; s++) { const o = keys[(i + s) % keys.length]; if (!eaten[o]) return dogByKey(o); }
      return null;
    };
    let lastBump = 0;
    const P = {
      kind: 'sling', aim: null, done: false, hintT: 0, hintShot: null, tutorial: li === 1, launched: 0,
      update(dt) {
        if (this.hintT > 0) this.hintT -= dt;
        for (const k of keys) {
          const f = flights[k];
          if (!f) continue;
          const dog = dogByKey(k);
          f.acc += dt;
          while (f.acc >= PHYS.dt && flights[k]) {
            f.acc -= PHYS.dt; f.t += PHYS.dt;
            const bump = physStep(f.b, lv);
            if (bump && T - lastBump > 0.12) { lastBump = T; SND.bump(); sparks(f.b.x, f.b.y, '#ddd', 4, 12); }
            dog.x = f.b.x; dog.y = f.b.y;
            dog.tilt = clamp(f.b.vx * 0.006, -0.6, 0.6);
            const tr = treats.find((t) => t.owner === k);
            if (!tr.eaten && Math.hypot(f.b.x - tr.x, f.b.y - tr.y) < PHYS.treatR + PHYS.dogR) { this.eat(k, tr); break; }
            for (const other of treats) {
              if (other.owner === k || other.eaten || f.saidOther) continue;
              if (Math.hypot(f.b.x - other.x, f.b.y - other.y) < PHYS.treatR + PHYS.dogR) {
                f.saidOther = true; say(dog, `That's ${dogByKey(other.owner).name}'s!`, 1.6);
              }
            }
            if (Math.hypot(f.b.vx, f.b.vy) < 4) f.slow += PHYS.dt; else f.slow = 0;
            if (f.slow > 0.6 || f.t > PHYS.maxT) this.miss(k);
          }
        }
      },
      eat(k, tr) {
        const dog = dogByKey(k);
        flights[k] = null; tr.eaten = true; eaten[k] = true;
        dog.tilt = 0; dog.thrust = false; dog.chomp = 0.8;
        flyTo(dog, tr.x, tr.y, 0.25);
        SND.chomp(); setTimeout(() => SND.woof(dog.id), 350);
        crumbs(tr.x, tr.y, tr.type, 10); sparks(tr.x, tr.y, dog.color, 14, 30);
        say(dog, { cheese: 'Moon cheese! Yum!', ball: 'My ball!', meatball: 'MEATBALL!', crumpet: 'Crumpet! Lovely!' }[tr.type]);
        if (keys.every((kk) => eaten[kk])) { this.done = true; setTimeout(() => celebrate(), 900); }
        else {
          const nx = nextHungry(k);
          setTimeout(() => {
            if (this.done || !eaten[dogs[active].key]) return;
            setActive(nx.id); say(nx, 'My turn!');
          }, 1000);
        }
      },
      miss(k) {
        const dog = dogByKey(k);
        flights[k] = null; dog.tilt = 0;
        say(dog, Math.random() < 0.5 ? 'Whoops! Again!' : 'Nearly!', 1.6);
        SND.boop();
        flyTo(dog, lv.starts[k][0], lv.starts[k][1], 0.9);
      },
      canAim() {
        const k = dogs[active].key;
        return !this.done && !flights[k] && !eaten[k] && !dogs[active].anim;
      },
      down(w) {
        const k = dogs[active].key;
        if (eaten[k]) {
          const o = nextHungry(k);
          if (o) { say(dogs[active], `I had mine! Tap ${o.name}`); flash(btnFor(o.id), 'pulse'); }
          return true;
        }
        if (!this.canAim()) return true;
        this.aim = { sx: w.x, sy: w.y, px: 0, py: 0 };
        return true;
      },
      move(w) {
        if (!this.aim) return;
        this.aim.px = w.x - this.aim.sx; this.aim.py = w.y - this.aim.sy;
      },
      up() {
        const a = this.aim; this.aim = null;
        if (!a || !this.canAim()) return;
        const d = Math.hypot(a.px, a.py);
        if (d < PHYS.minPull) { if (this.launched === 0) toast('Drag backwards away from where you want to go, then let go!', 3500); return; }
        const dog = dogs[active], k = dog.key;
        const v = window.DO_LEVELS.launchVelocity(a.px, a.py);
        flights[k] = { b: { x: dog.x, y: dog.y, vx: v.vx, vy: v.vy }, t: 0, acc: 0, slow: 0 };
        this.launched++; this.tutorial = false;
        SND.whoosh();
        sparks(dog.x, dog.y + 3, '#ffb347', 10, 25);
      },
      hint() {
        const k = dogs[active].key;
        if (eaten[k]) { const o = nextHungry(k); if (o) { flash(btnFor(o.id), 'pulse'); say(dogs[active], `Tap ${o.name}!`); } return; }
        let shots = findShots(lv, k, false);
        if (!shots.length) shots = findShots(lv, k, true);
        if (!shots.length) return;
        shots.sort((s1, s2) => s1.t - s2.t);
        this.hintShot = shots[0];
        this.hintT = 8;
        say(dogs[active], 'Pull like the arrow!');
      },
      drawBelow() {
        for (const p of lv.planets) A.drawPlanet(ctx, px(p.x), py(p.y), pl(p.r), p.kind, T);
        (lv.rocks || []).forEach((r, i) => A.drawRock(ctx, px(r.x), py(r.y), pl(r.r), i + 1));
        for (const t of treats) {
          if (t.eaten) continue;
          const bob = Math.sin(T * 2 + t.x) * 0.8;
          const col = slotCol(t.owner);
          ctx.save();
          ctx.strokeStyle = col; ctx.lineWidth = pl(0.6); ctx.setLineDash([pl(1.2), pl(1)]); ctx.lineDashOffset = -T * 10;
          ctx.beginPath(); ctx.arc(px(t.x), py(t.y + bob), pl(PHYS.treatR + 1), 0, TAU); ctx.stroke();
          ctx.restore();
          A.drawTreat(ctx, t.type, px(t.x), py(t.y + bob), pl(3.6), t.type === 'meatball' ? T : Math.sin(T + t.y) * 0.2);
          drawFaceBadge(KEYS[t.owner], px(t.x + 4.8), py(t.y - 4.2 + bob), pl(2.4), col);
        }
        for (const k of keys) {
          const s = lv.starts[k];
          ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = slotCol(k); ctx.lineWidth = pl(0.5);
          ctx.beginPath(); ctx.ellipse(px(s[0]), py(s[1] + 9.5), pl(5), pl(1.4), 0, 0, TAU); ctx.stroke(); ctx.restore();
        }
      },
      drawAbove() {
        const dog = dogs[active];
        if (this.hintT > 0 && this.hintShot && this.canAim()) {
          const h = this.hintShot, a = clamp(this.hintT, 0, 1);
          ctx.save(); ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(T * 6));
          ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = pl(0.8); ctx.setLineDash([pl(1.5), pl(1)]);
          const x1 = px(dog.x), y1 = py(dog.y), x2 = px(dog.x + h.px), y2 = py(dog.y + h.py);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.setLineDash([]);
          const ang = Math.atan2(y2 - y1, x2 - x1);
          ctx.beginPath(); ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - Math.cos(ang - 0.5) * pl(3), y2 - Math.sin(ang - 0.5) * pl(3));
          ctx.lineTo(x2 - Math.cos(ang + 0.5) * pl(3), y2 - Math.sin(ang + 0.5) * pl(3)); ctx.closePath(); ctx.fill();
          ctx.restore();
          const r = simulate(lv, [dog.x, dog.y], h.px, h.py, treats.find((t) => t.owner === dog.key), true);
          ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.35)';
          r.path.forEach((p, i) => { if (i % 3 === 0) { ctx.beginPath(); ctx.arc(px(p[0]), py(p[1]), pl(0.45), 0, TAU); ctx.fill(); } });
          ctx.restore();
        }
        if (this.tutorial && !this.aim && this.canAim()) {
          const p = (T * 0.7) % 1;
          const dx = (dog.key === 'a' ? -6 : 6) * ease(Math.min(1, p * 1.5)), dy = 8 * ease(Math.min(1, p * 1.5));
          ctx.save(); ctx.globalAlpha = p < 0.8 ? 1 : (1 - p) * 5;
          ctx.font = `${pl(6)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('👆', px(dog.x + dx), py(dog.y + dy + 3));
          ctx.restore();
        }
        if (this.aim && this.canAim()) {
          const a = this.aim;
          const d = Math.hypot(a.px, a.py), c = Math.min(d, PHYS.maxPull);
          if (d > 0.5) {
            const ux = a.px / d, uy = a.py / d;
            ctx.save();
            ctx.strokeStyle = dog.color; ctx.lineWidth = pl(1.1); ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(px(dog.x), py(dog.y)); ctx.lineTo(px(dog.x + ux * c * 0.6), py(dog.y + uy * c * 0.6)); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(dog.x + ux * c * 0.6), py(dog.y + uy * c * 0.6), pl(1.4), 0, TAU); ctx.fill();
            ctx.restore();
            if (d >= PHYS.minPull) {
              const previewT = this.hintT > 0 ? 4 : lv.preview;
              const v = window.DO_LEVELS.launchVelocity(a.px, a.py);
              const b = { x: dog.x, y: dog.y, vx: v.vx, vy: v.vy };
              const n = Math.round(previewT / PHYS.dt);
              ctx.save();
              for (let i = 0; i < n; i++) {
                physStep(b, lv);
                if (i % 7 === 0) {
                  ctx.globalAlpha = 0.95 * (1 - i / n);
                  ctx.fillStyle = '#fff';
                  ctx.beginPath(); ctx.arc(px(b.x), py(b.y), pl(0.75), 0, TAU); ctx.fill();
                }
              }
              ctx.restore();
            }
          }
        }
      },
    };
    return P;
  }

  // ---------- 3. Light the stars ----------
  const PAT = {
    a: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]],
    j: [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]],
    z: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]],
  };
  function Lights(lv) {
    const n = lv.n, sp = n === 3 ? 28 : 22, cx = 50, cy = 44;
    const cells = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) cells.push({ r, c, x: cx + (c - (n - 1) / 2) * sp, y: cy + (r - (n - 1) / 2) * sp, flip: 0 });
    let lit = cells.map(() => true);
    let need = new Set();
    const affected = (i, d) => {
      const out = []; const { r, c } = cells[i];
      for (const [dr, dc] of PAT[d]) { const rr = r + dr, c2 = c + dc; if (rr >= 0 && rr < n && c2 >= 0 && c2 < n) out.push(rr * n + c2); }
      return out;
    };
    const toggleNeed = (key) => (need.has(key) ? need.delete(key) : need.add(key));
    for (const [i, d] of lv.scramble) { affected(i, d).forEach((k) => (lit[k] = !lit[k])); toggleNeed(i + d); }
    const initLit = lit.slice(), initNeed = new Set(need);
    const starR = n === 3 ? 7 : 5.8;
    const P = {
      kind: 'lights', debugNeed: () => [...need], busy: false, done: false, press: -1, hover: -1, hintT: 0, hintKey: null, ripples: [],
      cellAt(w) {
        let best = -1, bd = sp * 0.5;
        cells.forEach((c, i) => { const d = Math.hypot(c.x - w.x, c.y - w.y); if (d < bd) { bd = d; best = i; } });
        return best;
      },
      update(dt) {
        for (const c of cells) if (c.flip > 0) c.flip = Math.max(0, c.flip - dt * 2.5);
        if (this.hintT > 0) this.hintT -= dt;
        for (const r of this.ripples) r.t += dt;
        this.ripples = this.ripples.filter((r) => r.t < 0.6);
      },
      down(w) {
        if (this.busy || this.done) return false;
        const i = this.cellAt(w);
        if (i < 0) return false;
        this.press = i; return true;
      },
      move(w) {
        const i = this.cellAt(w);
        if (this.press >= 0) this.press = i;
        this.hover = i;
      },
      up() {
        const i = this.press; this.press = -1;
        if (i < 0 || this.busy || this.done) return;
        const dog = dogs[active], c = cells[i];
        this.busy = true;
        flyTo(dog, c.x, c.y + starR + 4, 0.32, () => {
          affected(i, dog.key).forEach((k) => { lit[k] = !lit[k]; cells[k].flip = 1; });
          toggleNeed(i + dog.key);
          this.ripples.push({ x: c.x, y: c.y, t: 0, color: dog.color, d: dog.key });
          SND.bleep(lit.filter(Boolean).length);
          sparks(c.x, c.y, dog.color, 8, 22);
          if (this.hintKey && !need.has(this.hintKey)) this.hintT = 0;
          const h = home(dog.key);
          if (lit.every(Boolean)) {
            this.done = true; this.busy = false;
            flyTo(dog, h[0], h[1], 0.6);
            setTimeout(() => celebrate(), 500);
            return;
          }
          setTimeout(() => flyTo(dog, h[0], h[1], 0.4, () => { this.busy = false; }), 120);
        });
      },
      hint() {
        if (this.done) return;
        const list = [...need];
        if (!list.length) return;
        const mine = list.find((k) => k.endsWith(dogs[active].key));
        const key = mine || list[0];
        this.hintKey = key; this.hintT = 4;
        const d = dogByKey(key.slice(-1));
        if (d.id !== active) { say(dogs[active], `Swap to ${d.name}!`); flash(btnFor(d.id), 'pulse'); }
        else say(d, 'Boop the glowing one!');
      },
      reset() {
        if (this.busy || this.done) return;
        lit = initLit.slice(); need = new Set(initNeed);
        cells.forEach((c) => (c.flip = 1)); SND.boop();
      },
      drawBelow() {
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = pl(0.4);
        cells.forEach((c, i) => {
          if (c.c < n - 1) { ctx.beginPath(); ctx.moveTo(px(c.x), py(c.y)); ctx.lineTo(px(cells[i + 1].x), py(cells[i + 1].y)); ctx.stroke(); }
          if (c.r < n - 1) { ctx.beginPath(); ctx.moveTo(px(c.x), py(c.y)); ctx.lineTo(px(cells[i + n].x), py(cells[i + n].y)); ctx.stroke(); }
        });
        ctx.restore();
      },
      drawAbove() {
        const pi = this.press >= 0 ? this.press : (matchMedia('(hover: hover)').matches ? this.hover : -1);
        const prevSet = pi >= 0 && !this.busy && !this.done ? affected(pi, dogs[active].key) : [];
        cells.forEach((c, i) => {
          const on = lit[i];
          const s = 1 + Math.sin(c.flip * Math.PI) * 0.35;
          const x = px(c.x), y = py(c.y), r = pl(starR) * s;
          if (on) A.glow(ctx, x, y, r * 2.2, 'rgba(255,224,102,0.7)');
          ctx.fillStyle = on ? '#ffe066' : '#4b4f86';
          ctx.strokeStyle = on ? '#f0a500' : '#2c2f5e';
          A.roundStar(ctx, x, y, r, -Math.PI / 2 + Math.sin(T * 1.5 + i) * 0.06);
          ctx.strokeStyle = '#2a1a4a'; ctx.fillStyle = '#2a1a4a'; ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.lineCap = 'round';
          const ex = r * 0.2, ey = -r * 0.02;
          if (on) {
            ctx.beginPath(); ctx.arc(x - ex, y + ey, r * 0.07, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(x + ex, y + ey, r * 0.07, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.arc(x, y + r * 0.12, r * 0.16, 0.2, Math.PI - 0.2); ctx.stroke();
          } else {
            ctx.beginPath(); ctx.arc(x - ex, y + ey, r * 0.08, 0.1, Math.PI - 0.1); ctx.stroke();
            ctx.beginPath(); ctx.arc(x + ex, y + ey, r * 0.08, 0.1, Math.PI - 0.1); ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.font = `700 ${r * 0.45}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center';
            ctx.fillText('z', x + r * 0.75 + Math.sin(T * 2 + i) * 2, y - r * 0.6 - ((T + i) % 1.5) * 4);
          }
          if (prevSet.includes(i)) {
            ctx.save(); ctx.strokeStyle = dogs[active].color; ctx.lineWidth = pl(0.6); ctx.setLineDash([pl(1), pl(0.8)]); ctx.lineDashOffset = -T * 12;
            ctx.beginPath(); ctx.arc(x, y, pl(starR + 2.2), 0, TAU); ctx.stroke(); ctx.restore();
          }
        });
        for (const rp of this.ripples) {
          ctx.save(); ctx.globalAlpha = 1 - rp.t / 0.6; ctx.strokeStyle = rp.color; ctx.lineWidth = pl(1.2); ctx.lineCap = 'round';
          if (rp.d === 'z') {
            const half = sp * (0.3 + rp.t * 1.6);
            ctx.strokeRect(px(rp.x - half), py(rp.y - half), pl(half * 2), pl(half * 2));
          } else {
            const len = sp * (0.3 + rp.t * 1.6);
            for (const [dr, dc] of PAT[rp.d].slice(1)) {
              const l = Math.hypot(dr, dc);
              ctx.beginPath(); ctx.moveTo(px(rp.x), py(rp.y)); ctx.lineTo(px(rp.x + (dc / l) * len), py(rp.y + (dr / l) * len)); ctx.stroke();
            }
          }
          ctx.restore();
        }
        if (this.hintT > 0 && this.hintKey && need.has(this.hintKey)) {
          const i = parseInt(this.hintKey, 10), d = dogByKey(this.hintKey.slice(-1)), c = cells[i];
          ctx.save(); ctx.globalAlpha = clamp(this.hintT, 0, 1);
          ctx.strokeStyle = d.color; ctx.lineWidth = pl(1);
          ctx.beginPath(); ctx.arc(px(c.x), py(c.y), pl(starR + 3 + Math.sin(T * 8) * 1), 0, TAU); ctx.stroke();
          drawFaceBadge(d.id, px(c.x + starR + 2), py(c.y - starR - 1), pl(2.8), d.color);
          ctx.restore();
        }
      },
    };
    return P;
  }

  // =====================================================================
  // Scenes
  // =====================================================================
  let scene = null;
  function setScene(s, arg) { scene = s; if (s.enter) s.enter(arg); layout(); }

  // ---------- Title ----------
  const TitleScene = {
    enter() {
      showUI({ title: true });
      applyCone(); applyCrew(); updateCounts(); parts = []; bubbles = [];
      stopDogs();
    },
    crew() { return unlockedDogs(); },
    square(h) { return h * 0.22; },
    update() {
      const crew = this.crew();
      crew.forEach((d, i) => {
        const ang = T * 0.6 + (i * TAU) / crew.length;
        d.x = 50 + Math.cos(ang) * 22; d.y = 50 + Math.sin(ang) * 10;
        d.tilt = Math.sin(ang) * 0.15;
      });
    },
    draw() {
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.ellipse(px(50), py(54), pl(22), pl(10), 0, 0, TAU); ctx.stroke(); ctx.restore();
      A.drawBall(ctx, px(50), py(54), pl(6), T * 0.3);
      const order = this.crew().sort((a, b) => a.y - b.y);
      for (const d of order) drawDogAt(d, 9 + (d.y - 50) * 0.15, { thrust: true, noBob: true });
    },
    down() { },
  };

  // ---------- Galaxy map (two pages) ----------
  const PAGES = [
    { title: 'Galaxy Map', first: 0, last: 11, finalLabel: 'Treat Galaxy',
      nodes: [[14, 86], [36, 90], [60, 88], [84, 82], [82, 62], [60, 66], [36, 68], [15, 56], [22, 36], [44, 42], [70, 38], [55, 14]] },
    { title: "Zeke's Galaxy", first: 12, last: 18, finalLabel: 'Meatball Nebula',
      nodes: [[18, 84], [48, 88], [80, 76], [70, 50], [34, 54], [52, 22], [84, 24]] },
  ];
  const MapScene = {
    page: 0,
    enter(opts = {}) {
      showUI({ top: true, mapFoot: true });
      const cur = this.current();
      this.page = opts.page != null ? opts.page : (cur >= FIRST_GALAXY && zekeUnlocked() ? 1 : 0);
      const pg = PAGES[this.page];
      ui.lvlName.textContent = pg.title;
      ui.btnMap.textContent = '🏠'; ui.btnMap.setAttribute('aria-label', 'Home');
      ui.btnGalaxy.classList.toggle('hidden', !zekeUnlocked());
      ui.btnGalaxy.textContent = this.page === 0 ? "Zeke's Galaxy ➜" : '⬅ First galaxy';
      ui.btnCrew.classList.toggle('hidden', !finishedGame());
      applyCone(); applyCrew(); updateCounts(); parts = []; bubbles = [];
      stopDogs();
      // the crew floats next to the current planet on this page
      const idx = clamp(cur, pg.first, pg.last) - pg.first;
      const n = pg.nodes[idx];
      const secret = !!LEVELS[pg.first + idx].secret;
      const oy = secret ? -13 : n[1] < 30 ? 7 : -9;
      this.crew = (this.page === 1 ? ['a', 'j', 'z'] : ['a', 'j']).map(dogByKey);
      const offs = this.crew.length === 3 ? [-11, 0, 11] : [-9, 9];
      const nx = secret ? Math.min(n[0], 80) : n[0];
      this.crew.forEach((d, i) => { d.x = nx + offs[i]; d.y = n[1] + oy + (i === 1 && offs.length === 3 && !secret ? -5 : 0); });
      if (this.page === 1 && opts.meetZeke) {
        const z = dogs.zeke, tx = z.x, ty = z.y;
        if (!this.crew.includes(z)) return;
        z.x = 120; z.y = -20;
        flyTo(z, tx, ty, 1.6, () => { say(z, "Woof! I'm Zeke!", 2.6); SND.woof('zeke'); sparks(z.x, z.y, z.color, 20, 35); });
        toast('Zeke has joined the crew! He loves meteor meatballs.', 5000);
        prog.metZeke = true; saveProg();
      } else if (this.page === 1 && walkUnlocked() && !prog.sawWalk) {
        prog.sawWalk = true; saveProg();
        setTimeout(() => toast('One last secret: Space Walkies! Tap the comet planet.', 5000), 600);
      } else if (!prog.done.length) toast('Tap the glowing planet to start!', 4000);
    },
    current() {
      for (let i = 0; i < LEVELS.length; i++) if (!prog.done.includes(i)) return i;
      return LEVELS.length - 1;
    },
    update(dt) { for (const d of ALL) updateDog(d, dt); },
    draw() {
      const pg = PAGES[this.page], cur = this.current();
      ctx.save(); ctx.lineCap = 'round';
      const shown = (i) => !LEVELS[i].secret || isUnlocked(i);
      for (let k = 0; k < pg.nodes.length - 1; k++) {
        if (!shown(pg.first + k + 1)) continue;
        const a = pg.nodes[k], b = pg.nodes[k + 1];
        ctx.strokeStyle = prog.done.includes(pg.first + k) ? 'rgba(255,224,102,0.8)' : 'rgba(255,255,255,0.25)';
        ctx.lineWidth = pl(0.8); ctx.setLineDash([pl(1.2), pl(1.6)]);
        ctx.beginPath(); ctx.moveTo(px(a[0]), py(a[1])); ctx.lineTo(px(b[0]), py(b[1])); ctx.stroke();
      }
      ctx.restore();
      pg.nodes.forEach((nd, k) => {
        const i = pg.first + k;
        if (!shown(i)) return;
        const lv = LEVELS[i], done = prog.done.includes(i), open = isUnlocked(i), isCur = i === cur && !done;
        const x = px(nd[0]), y = py(nd[1]);
        const base = this.page === 1 ? 7 : 6;
        const r = pl(lv.final ? base + 1.5 : base) * (isCur ? 1 + 0.06 * Math.sin(T * 5) : 1);
        if (isCur) A.glow(ctx, x, y, r * 2.4, 'rgba(255,255,255,0.5)');
        if (done) A.glow(ctx, x, y, r * 1.8, 'rgba(255,224,102,0.4)');
        const col = lv.secret ? '#8a4fd8' : lv.type === 'constellation' ? '#6f5bd9' : lv.type === 'sling' ? '#d9488f' : '#2f9e8f';
        ctx.save(); ctx.globalAlpha = open ? 1 : 0.4;
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
        g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(1, '#1b1446');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = isCur ? '#fff' : done ? '#ffe066' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = pl(0.6); ctx.stroke();
        if (lv.secret) {
          A.drawCrumpet(ctx, x, y, r * 0.55, 0);
        } else if (lv.final) {
          if (lv.ending === 'pack') A.drawMeatball(ctx, x, y, r * 0.55, T * 0.5, false);
          else { ctx.fillStyle = '#ffe066'; ctx.strokeStyle = '#f0a500'; A.roundStar(ctx, x, y, r * 0.65, -Math.PI / 2); }
        } else if (done) {
          const icon = lv.type === 'sling' ? (lv.dogs ? 'meatball' : (i % 2 ? 'ball' : 'cheese')) : lv.treat;
          A.drawTreat(ctx, icon, x, y, r * 0.55, 0);
        } else {
          ctx.fillStyle = '#fff'; ctx.font = `800 ${r * 0.95}px "Baloo 2", system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + r * 0.08);
        }
        const bx = x + r * 0.78, by = y - r * 0.78, br = r * 0.34;
        ctx.fillStyle = '#1b1446'; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, br * 0.2); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
        if (lv.secret) { ctx.font = `800 ${br * 1.3}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', bx, by + br * 0.05); }
        else if (lv.type === 'constellation') { A.starPath(ctx, bx, by, br * 0.7); ctx.fill(); }
        else if (lv.type === 'sling') { ctx.beginPath(); ctx.arc(bx, by, br * 0.38, 0, TAU); ctx.fill(); ctx.lineWidth = br * 0.15; ctx.beginPath(); ctx.ellipse(bx, by, br * 0.75, br * 0.25, -0.4, 0, TAU); ctx.stroke(); }
        else { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { ctx.beginPath(); ctx.arc(bx + a * br * 0.38, by + b * br * 0.38, br * 0.12, 0, TAU); ctx.fill(); } }
        if (!open) { ctx.font = `${r * 0.7}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.9; ctx.fillText('🔒', x, y + r * 1.25); }
        ctx.restore();
        if (lv.secret) {
          ctx.save(); ctx.fillStyle = '#d9b8ff'; ctx.font = `800 ${Math.max(11, pl(3))}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center';
          ctx.fillText('Secret: London', x, y + r + pl(4.5)); ctx.restore();
        } else if (lv.final) {
          ctx.save(); ctx.fillStyle = '#ffe066'; ctx.font = `800 ${Math.max(11, pl(3))}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center';
          ctx.fillText(pg.finalLabel, x, y - r - pl(3.5)); ctx.restore();
        }
      });
      if (this.page === 1 && walkUnlocked()) {
        const [wx, wy] = WALK_NODE, x = px(wx), y = py(wy), r = pl(7) * (1 + 0.05 * Math.sin(T * 4));
        A.glow(ctx, x, y, r * 2.2, 'rgba(120,240,255,0.45)');
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
        g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#2fb6c9'); g.addColorStop(1, '#1b1446');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8ff3ff'; ctx.lineWidth = pl(0.6); ctx.stroke();
        A.drawComet(ctx, x + r * 0.1, y + r * 0.05, r * 0.32, T, 0, 1);
        ctx.save(); ctx.textAlign = 'center'; ctx.font = `800 ${Math.max(11, pl(3))}px "Baloo 2", system-ui, sans-serif`;
        ctx.fillStyle = '#8ff3ff'; ctx.fillText('Space Walkies', x, y - r - pl(2.5));
        if (prog.walkBest) { ctx.fillStyle = '#ffe066'; ctx.fillText(`Best ${prog.walkBest} m`, x, y + r + pl(4.5)); }
        const next = !babyUnlocked() ? BABY_AT : !finnUnlocked() ? FINN_AT : 0;
        if (next) { ctx.fillStyle = '#ff8fc8'; ctx.fillText(`${next} m: ? friend`, x, y + r + pl(prog.walkBest ? 8.3 : 4.5)); }
        ctx.restore();
      }
      for (const d of this.crew) drawDogAt(d, 3.8);
      drawParts();
      drawBubbles(3.8);
    },
    down(w) {
      const pg = PAGES[this.page];
      if (this.page === 1 && walkUnlocked() && Math.hypot(WALK_NODE[0] - w.x, WALK_NODE[1] - w.y) < 8.5) { SND.bleep(6); setScene(WalkiesScene); return; }
      for (let k = 0; k < pg.nodes.length; k++) {
        const nd = pg.nodes[k], i = pg.first + k;
        if (LEVELS[i].secret && !isUnlocked(i)) continue;
        if (Math.hypot(nd[0] - w.x, nd[1] - w.y) < 8.5) {
          if (isUnlocked(i)) { SND.bleep(k); startLevel(i); }
          else { SND.nope(); toast('Finish the planet before it to unlock this one!', 2500); }
          return;
        }
      }
    },
  };

  // ---------- Level ----------
  let LEVEL = null;
  function levelDogs() { return LEVEL.keys.map(dogByKey); }
  function makePuzzle(cur, i) {
    if (cur.type === 'constellation') return Constellation(cur);
    if (cur.type === 'sling') return Sling(cur, i);
    return Lights(cur);
  }
  function placeDogs() {
    const cur = LEVEL.cur;
    if (cur.type !== 'sling') for (const k of LEVEL.keys) { const h = home(k), d = dogByKey(k); d.x = h[0]; d.y = h[1]; }
    const first = cur.type === 'constellation' ? cur.strokes[0].pts[0][2] : 'a';
    setActive(KEYS[first], true);
  }
  function startLevel(i) {
    const lv = LEVELS[i];
    applyCrew();
    stopDogs();
    dogs.alfie.cone = true; dogs.alfie.healed = false; dogs.alfie.conePop = null;
    // Once the cone has come off for good, Alfie stays cone-free in Zeke's levels (and everywhere once the game is finished).
    if ((lv.dogs || finishedGame()) && prog.coneOff) { dogs.alfie.cone = false; dogs.alfie.healed = true; }
    parts = []; bubbles = [];
    const cur = lv.stages ? lv.stages[0] : lv;
    LEVEL = { i, lv, cur, stage: 0, got: [], keys: lv.dogs || ['a', 'j'], puzzle: null, state: 'play', ct: 0, treat: null };
    LEVEL.puzzle = makePuzzle(cur, i);
    setScene(LevelScene);
    placeDogs();
    toast(crewText(cur.intro), 6500);
  }
  function nextStage() {
    const L = LEVEL;
    L.stage++; L.cur = L.lv.stages[L.stage];
    stopDogs(); parts = []; bubbles = [];
    L.state = 'play'; L.ct = 0; L.treat = null;
    L.puzzle = makePuzzle(L.cur, L.i);
    LevelScene.enter();
    placeDogs();
    SND.whoosh();
    toast(crewText(L.cur.intro), 6000);
  }
  const stageTreats = (cur) => (cur.type === 'sling' ? cur.treats.map((t) => t.type) : [cur.treat]);

  function celebrate() {
    if (LEVEL.state !== 'play') return;
    LEVEL.state = 'celebrate'; LEVEL.ct = 0; LEVEL.events = {};
    SND.sparkle();
    if (LEVEL.cur.type !== 'sling') LEVEL.treat = { x: 50, y: 44, type: LEVEL.cur.treat, s: 0 };
  }

  const COUNT_KEY = { cheese: 'cheese', ball: 'ball', meatball: 'meat', crumpet: 'crumpet' };
  function finishLevel() {
    const { i, lv } = LEVEL;
    LEVEL.state = 'won';
    if (!prog.done.includes(i)) prog.done.push(i);
    const got = LEVEL.got;
    for (const t of got) prog[COUNT_KEY[t]]++;
    saveProg(); updateCounts();
    if (lv.ending === 'cone') { setTimeout(() => setScene(EndScene), 400); return; }
    if (lv.ending === 'pack') { setTimeout(() => setScene(PackEndScene), 400); return; }
    if (lv.ending === 'sebbie') { setTimeout(() => setScene(SebbieScene), 400); return; }
    const names = got.map((t) => TREAT_NAME[t]);
    const label = names.length === 1 ? `A ${names[0]}!` : `A ${names.slice(0, -1).join(', a ')} AND a ${names[names.length - 1]}!`;
    $('winTitle').textContent = ['Yum!', 'Woof woof!', 'Space-tastic!', 'Good dogs!'][i % 4];
    $('winText').textContent = label.charAt(0).toUpperCase() + label.slice(1);
    $('winTreat').innerHTML = got.map(iconHTML).join('');
    ui.win.classList.remove('hidden');
    hideToast();
    SND.win();
  }

  const LevelScene = {
    enter() {
      showUI({ top: true, bar: true });
      const { i, lv, cur, puzzle, keys } = LEVEL;
      ui.bar.classList.remove('walk', 'many');
      for (const d of ALL) { BTN[d.id].classList.remove('used'); BTN[d.id].querySelector('.nm').textContent = d.name; }
      ui.lvlName.textContent = lv.stages ? `London: ${cur.name} ${LEVEL.stage + 1}/${lv.stages.length}` : `${i + 1}. ${lv.name}`;
      ui.btnMap.textContent = '🗺️'; ui.btnMap.setAttribute('aria-label', 'Galaxy map');
      ui.btnReset.classList.toggle('hidden', !puzzle.reset);
      ui.bar.classList.toggle('showpat', cur.type === 'lights');
      ui.bar.classList.toggle('three', keys.length === 3);
      // one button per slot, showing whichever dog fills it
      for (const d of ALL) {
        const b = BTN[d.id], on = !!d.key && keys.includes(d.key);
        b.classList.toggle('hidden', !on);
        if (on) { b.dataset.slot = d.key; b.querySelector('.pat').textContent = PATSYM[d.key]; }
        else delete b.dataset.slot;
      }
    },
    update(dt) {
      const L = LEVEL, ds = levelDogs();
      L.puzzle.update(dt);
      if (L.state === 'celebrate') {
        L.ct += dt;
        const ev = L.events;
        const spots = ds.length === 3 ? [[-11, 5], [11, 5], [0, 12]] : [[-7, 5], [7, 5]];
        if (L.treat) {
          L.treat.s = Math.min(1, L.treat.s + dt * 2);
          if (L.ct > 0.8 && !ev.fly) {
            ev.fly = true;
            ds.forEach((d, k) => flyTo(d, L.treat.x + spots[k][0], L.treat.y + spots[k][1], 0.8));
          }
          if (L.ct > 1.7 && !ev.chomp) {
            ev.chomp = true; SND.chomp(); ds.forEach((d) => (d.chomp = 0.9));
            crumbs(L.treat.x, L.treat.y, L.treat.type, 14);
            ds.forEach((d, k) => setTimeout(() => SND.woof(d.id), 300 + k * 400));
          }
          if (ev.chomp) L.treat.s = Math.max(0, L.treat.s - dt * 1.6);
        } else if (!ev.fly) {
          ev.fly = true;
          const xs = ds.length === 3 ? [34, 66, 50] : [40, 60];
          ds.forEach((d, k) => flyTo(d, xs[k], k === 2 ? 58 : 50, 0.9));
          setTimeout(() => SND.woof(dogByKey('j').id), 500);
        }
        if (L.ct > 2.8 && !ev.done) {
          ev.done = true;
          L.got.push(...stageTreats(L.cur));
          if (L.lv.stages && L.stage < L.lv.stages.length - 1) nextStage();
          else finishLevel();
        }
      }
      for (const d of ds) updateDog(d, dt);
    },
    draw() {
      const L = LEVEL;
      if (L.lv.london) A.drawLondon(ctx, view.ox, py(Math.min(100, view.bottomY || 100)), view.S, T);
      L.puzzle.drawBelow();
      if (L.treat) {
        A.drawWormhole(ctx, px(L.treat.x), py(L.treat.y), pl(14) * L.treat.s, T, L.treat.s);
        A.drawTreat(ctx, L.treat.type, px(L.treat.x), py(L.treat.y), pl(6) * L.treat.s, L.treat.type === 'meatball' ? T : Math.sin(T * 2) * 0.2);
      }
      const r = 6;
      const order = levelDogs().sort((a, b) => (a.id === active) - (b.id === active));
      for (const d of order) drawDogAt(d, r, { active: d.id === active && L.state === 'play' });
      L.puzzle.drawAbove();
      drawParts();
      drawBubbles(r);
    },
    down(w) {
      const L = LEVEL;
      if (L.state !== 'play') return;
      // tapping another dog swaps to it (stars take priority in star puzzles)
      const other = levelDogs().find((d) => d.id !== active && Math.hypot(d.x - w.x, d.y + 2 - w.y) < 7 * d.size);
      if (L.puzzle.kind === 'sling') {
        if (other) { setActive(other.id); return; }
        L.puzzle.down(w); return;
      }
      if (L.puzzle.down(w)) return;
      if (other) setActive(other.id);
    },
    move(w) { if (LEVEL.puzzle.move) LEVEL.puzzle.move(w); },
    up(w) { if (LEVEL.puzzle.up) LEVEL.puzzle.up(w); },
  };

  // ---------- Ending 1: Alfie's cone comes off ----------
  const EndScene = {
    enter() {
      showUI({});
      this.t = 0; this.ev = {};
      dogs.alfie.cone = true; dogs.alfie.healed = false; dogs.alfie.conePop = null;
      flyTo(dogs.alfie, 38, 52, 1.2); flyTo(dogs.junie, 62, 52, 1.2);
      toast('You found every treat in the galaxy!', 3500);
      SND.fanfare();
    },
    update(dt) {
      this.t += dt;
      const t = this.t, ev = this.ev, al = dogs.alfie, ju = dogs.junie;
      if (t > 1.6 && !ev.junie) { ev.junie = true; say(ju, 'Alfie! Your cone is wobbling!', 2.4); SND.woof('junie'); }
      if (t > 2.2 && t < 4.2) {
        al.tilt = Math.sin(t * 28) * 0.1 * (t - 2.2);
        if (Math.random() < dt * 8) sparks(al.x + (Math.random() - 0.5) * 16, al.y + (Math.random() - 0.5) * 16, '#fff', 2, 10);
      }
      if (t > 4.2 && !ev.pop) {
        ev.pop = true; al.tilt = 0;
        al.conePop = { x: 0, y: 0, rot: 0, s: 1, a: 1, vx: 1.2, vy: -4.5, vr: 5 };
        al.healed = true;
        SND.pop(); setTimeout(() => SND.fanfare(), 150); setTimeout(() => SND.woof('alfie'), 500);
        sparks(al.x, al.y, '#fff', 30, 50); sparks(al.x, al.y, A.COLORS.a, 20, 40);
        say(al, 'CONE OFF! Woohoo!', 2.5);
      }
      if (al.conePop) {
        const c = al.conePop;
        c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 1.2 * dt; c.rot += c.vr * dt;
        c.s = Math.max(0.05, c.s - dt * 0.25); c.a = Math.max(0, c.a - dt * 0.35);
        if (c.a <= 0) { al.cone = false; al.conePop = null; }
      }
      if (t > 5.6) {
        if (!ev.zoom) { ev.zoom = true; al.anim = ju.anim = null; }
        const z = (t - 5.6) * 1.3;
        const pos = (zt) => [50 + Math.sin(zt) * 32, 48 + Math.sin(zt * 2) * 18];
        const p1 = pos(z), p2 = pos(z - 0.7);
        const b1 = pos(z + 0.02), b2 = pos(z - 0.68);
        al.x = p1[0]; al.y = p1[1]; ju.x = p2[0]; ju.y = p2[1];
        al.tilt = clamp((b1[0] - p1[0]) * 6, -0.5, 0.5); ju.tilt = clamp((b2[0] - p2[0]) * 6, -0.5, 0.5);
        al.thrust = ju.thrust = true;
        rainTreats(dt, ['cheese', 'ball']);
      }
      if (t > 7 && !ev.panel) {
        ev.panel = true;
        prog.coneOff = true; saveProg();
        ui.end.classList.remove('hidden');
      }
      updateDog(al, dt); updateDog(ju, dt);
    },
    draw() {
      drawDogAt(dogs.junie, 7, { noBob: this.t > 5.6 });
      drawDogAt(dogs.alfie, 7, { noBob: this.t > 5.6 });
      drawParts();
      drawBubbles(7);
    },
    down() { SND.woof(Math.random() < 0.5 ? 'alfie' : 'junie'); },
  };

  // ---------- Ending 2: the pack eats the giant meteor meatball ----------
  const PackEndScene = {
    enter() {
      showUI({});
      this.t = 0; this.ev = {}; this.ball = { s: 0, bite: 1 };
      const crew = [dogs.alfie, dogs.junie, dogs.zeke];
      dogs.alfie.cone = false; dogs.alfie.healed = true;
      [[24, 78], [76, 78], [50, 90]].forEach((p, k) => flyTo(crew[k], p[0], p[1], 1.2));
      toast('You reached the Meatball Nebula!', 3500);
      SND.fanfare();
    },
    update(dt) {
      this.t += dt;
      const t = this.t, ev = this.ev, crew = [dogs.alfie, dogs.junie, dogs.zeke];
      this.ball.s = Math.min(1, this.ball.s + dt * 0.8);
      if (t > 1.6 && !ev.say) { ev.say = true; say(dogs.zeke, "That's the BIGGEST meatball ever!", 2.6); SND.woof('zeke'); }
      if (t > 3.2 && !ev.fly) {
        ev.fly = true;
        [[30, 44], [70, 44], [50, 64]].forEach((p, k) => flyTo(crew[k], p[0], p[1], 0.9));
      }
      if (t > 4.2 && t < 6.2) {
        if (!ev.chomp) { ev.chomp = true; say(dogs.junie, 'CHOMP CHOMP!', 2); }
        this.ball.bite = Math.max(0, 1 - (t - 4.2) / 2);
        crew.forEach((d) => (d.chomp = 0.2));
        if (Math.random() < dt * 5) { SND.chomp(); crumbs(50 + (Math.random() - 0.5) * 14, 40 + (Math.random() - 0.5) * 14, 'meatball', 3); }
      }
      if (t > 6.2) {
        if (!ev.orbit) {
          ev.orbit = true; this.ball.bite = 0;
          crew.forEach((d) => (d.anim = null));
          SND.fanfare(); ['alfie', 'junie', 'zeke'].forEach((id, k) => setTimeout(() => SND.woof(id), 300 + k * 350));
          sparks(50, 44, '#fff', 30, 50);
        }
        const z = (t - 6.2) * 1.4;
        crew.forEach((d, k) => {
          const ang = z + (k * TAU) / 3;
          d.x = 50 + Math.cos(ang) * 30; d.y = 48 + Math.sin(ang) * 22;
          d.tilt = clamp(-Math.sin(ang) * 0.4, -0.5, 0.5); d.thrust = true;
        });
        rainTreats(dt, ['cheese', 'ball', 'meatball']);
      }
      if (t > 7.8 && !ev.panel) { ev.panel = true; ui.pack.classList.remove('hidden'); }
      for (const d of crew) updateDog(d, dt);
    },
    draw() {
      const b = this.ball;
      const r = 16 * b.s * (0.15 + 0.85 * b.bite);
      if (r > 0.5) {
        A.glow(ctx, px(50), py(44), pl(r * 2.2), 'rgba(255,120,40,0.5)');
        A.drawMeatball(ctx, px(50), py(44), pl(r), T * 0.3, false);
      }
      for (const d of [dogs.alfie, dogs.junie, dogs.zeke].sort((a, c) => a.y - c.y)) drawDogAt(d, 6.5, { noBob: this.t > 6.2 });
      drawParts();
      drawBubbles(6.5);
    },
    down() { SND.woof(['alfie', 'junie', 'zeke'][Math.floor(Math.random() * 3)]); },
  };


  // ---------- Space Walkies: one launch per dog, as far as the pack can go ----------
  const WK = window.DO_WALK, WP = WK.WP;
  const WALK_NODE = [16, 30];
  const WalkiesScene = {
    enter() {
      showUI({ top: true, bar: true });
      ui.bar.classList.remove('three', 'showpat');
      ui.bar.classList.add('walk');
      applyCone(); applyCrew(); updateCounts();
      stopDogs(); parts = []; bubbles = [];
      this.team = unlockedDogs();
      this.shotsMax = Math.min(4, this.team.length);
      ui.bar.classList.toggle('many', this.team.length > 4);
      this.used = []; this.shots = []; this.eaten = new Set(); this.got = {}; this.squash = {};
      this.pos = [WP.startX, WP.startY];
      this.cur = null; this.flight = null; this.aim = null; this.state = 'pick';
      this.camX = 0; this.lastBump = 0; this.shownDist = -1; this.launched = 0;
      for (const d of ALL) {
        const b = BTN[d.id];
        b.classList.toggle('hidden', !this.team.includes(d));
        b.classList.remove('used', 'active');
        delete b.dataset.slot;
        b.querySelector('.nm').textContent = d.name;
        d.anim = null; d.thrust = false; d.tilt = 0;
      }
      ui.btnMap.textContent = '🗺️'; ui.btnMap.setAttribute('aria-label', 'Galaxy map');
      ui.lvlName.textContent = 'Space Walkies';
      const goal = !babyUnlocked() ? `Reach ${BABY_AT} m to unlock a surprise friend!` : !finnUnlocked() ? `Reach ${FINN_AT} m to unlock another surprise friend!` : '';
      const pickTxt = this.team.length > 4 ? 'Pick any 4 of the crew: each one gets one go' : 'Each dog gets one go';
      toast(`Space Walkies! ${pickTxt}, starting where the last one stopped. ${prog.walkBest ? `Your best: ${prog.walkBest} m.` : ''} ${goal}`, 7500);
    },
    dist() {
      const x = this.flight ? this.flight.b.x : this.pos[0];
      return Math.max(0, Math.round(x - WP.startX));
    },
    pick(id) {
      if (this.state === 'fly' || this.state === 'done') { SND.woof(id); return; }
      if (this.used.includes(id)) { SND.nope(); toast(`${dogs[id].name} has had a go! Pick another dog.`, 2000); return; }
      hideToast();
      const d = dogs[id];
      this.cur = id; this.state = 'aim';
      d.x = this.pos[0]; d.y = this.pos[1]; d.anim = null; d.tilt = 0; d.thrust = false;
      setActive(id, true);
      sparks(d.x, d.y, d.color, 8, 20);
      say(d, WK.STYLE[id].label, 2.6);
      SND.woof(id);
    },
    down(w) {
      if (this.state === 'pick') {
        for (const d of this.team) if (!this.used.includes(d.id)) flash(BTN[d.id], 'pulse');
        if (this.used.length >= this.shotsMax) return;
        toast('Pick a dog at the bottom first!', 2000);
        return;
      }
      if (this.state !== 'aim') return;
      this.aim = { sx: w.x, sy: w.y, px: 0, py: 0 };
    },
    move(w) {
      if (!this.aim) return;
      this.aim.px = w.x - this.aim.sx; this.aim.py = w.y - this.aim.sy;
    },
    up() {
      const a = this.aim; this.aim = null;
      if (!a || this.state !== 'aim') return;
      if (Math.hypot(a.px, a.py) < WP.minPull) { if (!this.launched) toast('Drag backwards away from where you want to go, then let go!', 3500); return; }
      const d = dogs[this.cur];
      const v = WK.launchVelocity(a.px, a.py, WK.STYLE[this.cur]);
      this.flight = { b: { x: d.x, y: d.y, vx: v.vx, vy: v.vy, t: 0 }, acc: 0, from: this.pos[0] };
      this.state = 'fly'; this.launched++;
      SND.whoosh(); sparks(d.x, d.y + 3, '#ffb347', 10, 25);
    },
    eat(t, d) {
      this.eaten.add(t.id);
      prog[COUNT_KEY[t.type]]++; saveProg(); updateCounts();
      this.got[t.type] = (this.got[t.type] || 0) + 1;
      d.chomp = 0.5; SND.chomp(); crumbs(t.x, t.y, t.type, 8);
    },
    stop(ev) {
      const id = this.cur, d = dogs[id], f = this.flight;
      this.flight = null;
      d.thrust = false; d.tilt = 0;
      const gain = Math.round(f.b.x - f.from);
      this.pos = [f.b.x, f.b.y];
      this.shots.push({ id, x: f.b.x, y: f.b.y, gain });
      this.used.push(id);
      BTN[id].classList.add('used'); BTN[id].classList.remove('active');
      BTN[id].querySelector('.nm').textContent = `${gain} m`;
      if (ev.type === 'land') { SND.bump(); sparks(d.x, d.y, d.color, 12, 25); say(d, gain >= 150 ? 'Woohoo! What a walk!' : gain >= 60 ? 'Landed!' : 'Oops, short one!', 2); }
      else say(d, 'Phew, out of puff!', 2);
      setTimeout(() => SND.woof(id), 300);
      this.cur = null;
      if (this.used.length >= this.shotsMax) {
        this.state = 'done';
        for (const dd of this.team) if (!this.used.includes(dd.id)) BTN[dd.id].classList.add('used');
        setTimeout(() => this.finish(), 1600);
      }
      else {
        this.state = 'pick';
        const left = this.shotsMax - this.used.length;
        setTimeout(() => { if (this.state === 'pick' && scene === this) toast(left === 1 ? 'Last go! Who will it be?' : 'Who goes next? Pick a dog.', 2500); }, 1200);
      }
    },
    finish() {
      if (scene !== this) return;
      const total = Math.round(this.pos[0] - WP.startX);
      const best = total > (prog.walkBest || 0);
      const had = unlockedDogs().map((d) => d.id);
      if (best) { prog.walkBest = total; saveProg(); }
      const fresh = unlockedDogs().filter((d) => !had.includes(d.id));
      $('walkUnlock').innerHTML = fresh.map((d) => `<div class="unl" style="border-color:${d.color}"><img src="${faceSrc(d.id)}" alt=""><span><b>${d.full || d.name}</b> has joined the crew!</span></div>`).join('') +
        (fresh.length ? '<small class="unlnote">Fly with them here, or choose them with 🐾 Crew on the map.</small>' : '');
      $('walkUnlock').classList.toggle('hidden', !fresh.length);
      ui.walk.classList.toggle('unlocked', !!fresh.length);
      fresh.forEach((d, k) => setTimeout(() => SND.woof(d.id), 900 + k * 600));
      if (fresh.length) { applyCrew(); updateCounts(); }
      $('walkDist').textContent = `${total} m`;
      $('walkBest').textContent = best ? 'New best! 🏆' : `Your best: ${prog.walkBest} m`;
      $('walkDogs').innerHTML = this.shots.map((s) => `<span style="border-color:${dogs[s.id].color}"><img src="${faceSrc(s.id)}" alt=""><b>${dogs[s.id].name}</b><i>${s.gain} m</i></span>`).join('');
      const got = Object.keys(this.got);
      $('walkTreats').innerHTML = got.length ? 'Treats grabbed: ' + got.map((t) => `${iconHTML(t)} ${this.got[t]}`).join(' &nbsp; ') : 'Fly through treats to grab them!';
      hideToast();
      ui.walk.classList.remove('hidden');
      if (best) { SND.fanfare(); sparks(this.pos[0], this.pos[1], '#ffe066', 30, 50); } else SND.win();
    },
    update(dt) {
      for (const d of ALL) updateDog(d, dt);
      for (const k in this.squash) { this.squash[k] -= dt * 1.5; if (this.squash[k] <= 0) delete this.squash[k]; }
      const f = this.flight;
      if (f) {
        const d = dogs[this.cur], st = WK.STYLE[this.cur];
        f.acc += dt;
        while (f.acc >= WP.dt && this.flight) {
          f.acc -= WP.dt;
          const items = WK.near(f.b.x - 70, f.b.x + 70);
          const ev = WK.step(f.b, st, items);
          d.x = f.b.x; d.y = f.b.y;
          d.tilt = clamp(f.b.vx * 0.006, -0.6, 0.6); d.thrust = f.b.t < 0.5;
          for (const t of items.treats) {
            if (!this.eaten.has(t.id) && Math.hypot(t.x - f.b.x, t.y - f.b.y) < WP.treatR + WP.dogR * 0.8) this.eat(t, d);
          }
          if (!ev) continue;
          if (ev.type === 'comet') {
            this.squash[ev.c.id] = 1; SND.pop(); setTimeout(() => SND.bleep(7), 60);
            sparks(ev.c.x, ev.c.y, '#8ff3ff', 12, 40);
          } else if (ev.type === 'wall') {
            if (T - this.lastBump > 0.15) { this.lastBump = T; SND.bump(); }
          } else this.stop(ev);
        }
      }
      // camera keeps the dog about a third of the way across the screen
      const S = view.S;
      const focus = this.flight ? this.flight.b.x : this.pos[0];
      let target = focus - ((W * 0.32 - view.ox) * 100) / S;
      target = Math.max(0, target);
      this.camX += (target - this.camX) * Math.min(1, dt * (this.flight ? 6 : 3));
      this.camX = Math.max(this.camX, focus - ((W * 0.78 - view.ox) * 100) / S);
      const dist = this.dist();
      if (dist !== this.shownDist) { this.shownDist = dist; ui.lvlName.textContent = `Space Walkies: ${dist} m`; }
    },
    draw() {
      const S = view.S, ox0 = view.ox;
      view.ox = ox0 - (this.camX * S) / 100;
      const xa = (-view.ox / S) * 100, xb = ((W - view.ox) / S) * 100;
      // far-away specks drift slower than the course, so you can feel the speed
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.5)';
      const par = this.camX * 0.5;
      for (let c = Math.floor((xa - this.camX + par) / 12) - 1; c <= Math.ceil((xb - this.camX + par) / 12) + 1; c++) {
        const h = Math.sin(c * 127.1) * 43758.5453, fr = h - Math.floor(h);
        const sx = px(c * 12 + this.camX - par + fr * 10), sy = py(fr * 100);
        ctx.beginPath(); ctx.arc(sx, sy, pl(0.25 + fr * 0.3), 0, TAU); ctx.fill();
      }
      ctx.restore();
      // top and bottom edges (the dog bounces off these)
      ctx.save(); ctx.strokeStyle = 'rgba(143,243,255,0.25)'; ctx.lineWidth = pl(0.5); ctx.setLineDash([pl(2), pl(2)]);
      for (const yy of [0, 100]) { ctx.beginPath(); ctx.moveTo(0, py(yy)); ctx.lineTo(W, py(yy)); ctx.stroke(); }
      // distance markers every 50 m
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = `700 ${Math.max(10, pl(2.6))}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center';
      for (let m = Math.max(50, Math.ceil((xa - WP.startX) / 50) * 50); m + WP.startX <= xb; m += 50) {
        const x = px(m + WP.startX);
        ctx.beginPath(); ctx.moveTo(x, py(2)); ctx.lineTo(x, py(98)); ctx.stroke();
        ctx.fillText(`${m} m`, x, py(4.5));
      }
      ctx.restore();
      // best-distance flag
      if (prog.walkBest) {
        const bx = WP.startX + prog.walkBest;
        if (bx > xa - 5 && bx < xb + 5) {
          ctx.save(); ctx.strokeStyle = '#ffe066'; ctx.lineWidth = pl(0.5);
          ctx.beginPath(); ctx.moveTo(px(bx), py(98)); ctx.lineTo(px(bx), py(8)); ctx.stroke();
          ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.moveTo(px(bx), py(8)); ctx.lineTo(px(bx + 6), py(10.5)); ctx.lineTo(px(bx), py(13)); ctx.fill();
          ctx.font = `800 ${Math.max(10, pl(2.6))}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'left';
          ctx.fillText('Best', px(bx + 1), py(17)); ctx.restore();
        }
      }
      // unlock goals: a "?" until reached, then the friend's face
      for (const [m, id, ok] of [[BABY_AT, 'babyjunie', babyUnlocked()], [FINN_AT, 'finn', finnUnlocked()]]) {
        const gx = WP.startX + m;
        if (gx < xa - 8 || gx > xb + 8) continue;
        const col = dogs[id].color;
        ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = pl(0.5); ctx.setLineDash([pl(1.5), pl(1)]);
        ctx.beginPath(); ctx.moveTo(px(gx), py(98)); ctx.lineTo(px(gx), py(16)); ctx.stroke(); ctx.restore();
        if (ok) drawFaceBadge(id, px(gx), py(12), pl(3.2), col);
        else {
          ctx.save(); ctx.fillStyle = '#20184d'; ctx.strokeStyle = col; ctx.lineWidth = pl(0.6);
          ctx.beginPath(); ctx.arc(px(gx), py(12), pl(3.2), 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = col; ctx.font = `800 ${pl(4)}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('?', px(gx), py(12.3)); ctx.restore();
        }
      }
      // start pad
      if (xa < WP.startX + 10) {
        ctx.save(); ctx.strokeStyle = 'rgba(255,224,102,0.7)'; ctx.lineWidth = pl(0.6); ctx.setLineDash([pl(1.2), pl(1)]);
        ctx.beginPath(); ctx.ellipse(px(WP.startX), py(WP.startY + 7), pl(6), pl(1.6), 0, 0, TAU); ctx.stroke(); ctx.restore();
      }
      const items = WK.near(xa - 20, xb + 20);
      for (const p of items.planets) A.drawPlanet(ctx, px(p.x), py(p.y), pl(p.r), p.kind, T);
      items.comets.forEach((c) => A.drawComet(ctx, px(c.x), py(c.y), pl(c.r), T, this.squash[c.id] || 0, c.x * 0.1));
      for (const t of items.treats) {
        if (this.eaten.has(t.id)) continue;
        const bob = Math.sin(T * 2 + t.x) * 0.8;
        A.drawTreat(ctx, t.type, px(t.x), py(t.y + bob), pl(3), t.type === 'meatball' ? T : Math.sin(T + t.y) * 0.2);
      }
      // flags where each dog stopped
      this.shots.forEach((s, k) => {
        const last = k === this.shots.length - 1 && !this.cur;
        if (last) return;
        ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = pl(0.4);
        ctx.beginPath(); ctx.moveTo(px(s.x), py(s.y)); ctx.lineTo(px(s.x), py(s.y - 8)); ctx.stroke(); ctx.restore();
        drawFaceBadge(s.id, px(s.x), py(s.y - 10), pl(2.4), dogs[s.id].color);
        ctx.save(); ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.max(10, pl(2.4))}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(`${s.gain} m`, px(s.x), py(s.y - 13.5)); ctx.restore();
      });
      // the dog that just stopped stays put until the next one is picked
      if (!this.cur && this.shots.length) drawDogAt(dogs[this.shots[this.shots.length - 1].id], 5);
      if (this.cur) {
        const d = dogs[this.cur];
        if (this.aim && this.state === 'aim') {
          const a = this.aim, dd = Math.hypot(a.px, a.py), c = Math.min(dd, WP.maxPull);
          if (dd > 0.5) {
            const ux = a.px / dd, uy = a.py / dd;
            ctx.save(); ctx.strokeStyle = d.color; ctx.lineWidth = pl(1.1); ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(px(d.x), py(d.y)); ctx.lineTo(px(d.x + ux * c * 0.6), py(d.y + uy * c * 0.6)); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(d.x + ux * c * 0.6), py(d.y + uy * c * 0.6), pl(1.4), 0, TAU); ctx.fill();
            ctx.restore();
            if (dd >= WP.minPull) {
              const st = WK.STYLE[this.cur], v = WK.launchVelocity(a.px, a.py, st);
              const b = { x: d.x, y: d.y, vx: v.vx, vy: v.vy, t: 0 }, n = Math.round(1.1 / WP.dt);
              ctx.save(); ctx.fillStyle = '#fff';
              for (let i = 0; i < n; i++) {
                const ev = WK.step(b, st, WK.near(b.x - 70, b.x + 70));
                if (i % 7 === 0) { ctx.globalAlpha = 0.95 * (1 - i / n); ctx.beginPath(); ctx.arc(px(b.x), py(b.y), pl(0.7), 0, TAU); ctx.fill(); }
                if (ev && ev.type !== 'comet' && ev.type !== 'wall') break;
              }
              ctx.restore();
            }
          }
        }
        drawDogAt(d, 5, { active: this.state === 'aim', noBob: this.state === 'fly' });
      }
      drawParts();
      drawBubbles(5);
      view.ox = ox0;
    },
  };

  // ---------- Crew picker (after finishing the game) ----------
  function renderCrew() {
    const c = prog.crew || DEFAULT_CREW;
    document.querySelectorAll('#crewPanel .slot').forEach((el) => {
      const d = dogs[c[el.dataset.slot]];
      el.querySelector('img').src = faceSrc(d.id);
      el.querySelector('.nm').textContent = d.name;
      el.style.borderColor = d.color;
      el.style.boxShadow = `0 0 18px ${d.color}88`;
    });
    const bench = unlockedDogs().filter((d) => !Object.values(c).includes(d.id));
    $('crewBench').textContent = bench.length ? `Having a rest: ${bench.map((d) => d.name).join(', ')}` : '';
  }
  function openCrew() {
    if (!finishedGame()) return;
    if (!prog.crew) prog.crew = { ...DEFAULT_CREW };
    renderCrew();
    ui.crew.classList.remove('hidden');
  }
  function cycleCrew(slot) {
    const c = prog.crew, list = unlockedDogs().map((d) => d.id);
    const nextId = list[(list.indexOf(c[slot]) + 1) % list.length];
    const other = Object.keys(c).find((k) => c[k] === nextId);
    if (other) c[other] = c[slot];
    c[slot] = nextId;
    saveProg(); applyCrew(); renderCrew();
    SND.woof(nextId);
  }

  // ---------- Secret ending: Sebbie arrives on the Tube ----------
  const SebbieScene = {
    enter() {
      showUI({});
      this.t = 0; this.ev = {}; this.train = { x: -60 };
      this.crew = [dogs.alfie, dogs.junie, dogs.zeke];
      [[15, 76], [50, 90], [85, 76]].forEach((p, k) => flyTo(this.crew[k], p[0], p[1], 1));
      const s = dogs.sebbie; s.x = -40; s.y = 46; s.anim = null;
      toast('A train is coming from London...', 3000);
      prog.sebbie = true; saveProg();
    },
    update(dt) {
      this.t += dt;
      const t = this.t, ev = this.ev, s = dogs.sebbie;
      this.train.x = t < 2.4 ? lerp(-60, 50, ease(Math.min(1, t / 2.4))) : t < 7 ? 50 : lerp(50, 170, ease(Math.min(1, (t - 7) / 2)));
      if (t > 2.4 && !ev.mind) { ev.mind = true; say(this.crew[0], 'Mind the gap!', 2); SND.bleep(2); setTimeout(() => SND.bleep(0), 250); }
      if (t > 3.4 && !ev.out) {
        ev.out = true; s.x = 50; s.y = 46;
        flyTo(s, 50, 61, 1, () => { say(s, "Hiya! I'm Sebbie!", 3); SND.woof('sebbie'); sparks(s.x, s.y, s.color, 24, 40); });
      }
      if (t > 5.2 && !ev.cheer) { ev.cheer = true; this.crew.forEach((d, k) => setTimeout(() => SND.woof(d.id), k * 300)); SND.fanfare(); }
      if (t > 5.2) rainTreats(dt, ['crumpet', 'cheese', 'ball', 'meatball']);
      if (t > 7.4 && !ev.panel) { ev.panel = true; ui.seb.classList.remove('hidden'); }
      for (const d of [...this.crew, s]) updateDog(d, dt);
    },
    draw() {
      if (this.t > 3.4) drawDogAt(dogs.sebbie, 7);
      A.drawTube(ctx, px(this.train.x), py(44), pl(70));
      for (const d of this.crew) drawDogAt(d, 5.5);
      drawParts();
      drawBubbles(6);
    },
    down() { SND.woof('sebbie'); },
  };

  // =====================================================================
  // Input
  // =====================================================================
  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    return { x: ((x - view.ox) / view.S) * 100, y: ((y - view.oy) / view.S) * 100 };
  }
  let pointerId = null;
  canvas.addEventListener('pointerdown', (e) => {
    SND.init();
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (scene && scene.down) scene.down(toWorld(e));
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointerId !== null && e.pointerId !== pointerId) return;
    if (scene && scene.move) scene.move(toWorld(e));
  });
  const endPointer = (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (scene && scene.up) scene.up(toWorld(e));
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  const tap = (el, fn) => el.addEventListener('click', (e) => { SND.init(); fn(e); });
  const mapForLevel = () => setScene(MapScene, { page: LEVEL && LEVEL.i >= FIRST_GALAXY ? 1 : 0 });
  tap($('btnPlay'), () => { SND.bleep(4); setScene(MapScene); });
  tap(ui.btnMap, () => { SND.boop(); if (scene === MapScene) setScene(TitleScene); else if (scene === WalkiesScene) setScene(MapScene, { page: 1 }); else mapForLevel(); });
  tap(ui.btnMute, () => setMuted(!prog.muted));
  for (const id of Object.keys(BTN)) tap(BTN[id], () => { if (scene === WalkiesScene) WalkiesScene.pick(id); else if (active !== id) setActive(id); else SND.woof(id); });
  tap(ui.btnHint, () => { if (LEVEL && LEVEL.state === 'play') { SND.sparkle(); LEVEL.puzzle.hint(); } });
  tap(ui.btnReset, () => { if (LEVEL && LEVEL.puzzle.reset) LEVEL.puzzle.reset(); });
  tap($('btnNext'), () => { const n = LEVEL.i + 1; if (n < LEVELS.length) startLevel(n); else mapForLevel(); });
  tap($('btnWinMap'), mapForLevel);
  tap($('btnEndMap'), () => setScene(MapScene, { page: 0 }));
  tap($('btnMeetZeke'), () => setScene(MapScene, { page: 1, meetZeke: true }));
  tap($('btnPackMap'), () => setScene(MapScene, { page: 1 }));
  tap($('btnSecret'), () => startLevel(LONDON));
  tap($('btnSebMap'), () => setScene(MapScene, { page: 1 }));
  tap($('btnSebCrew'), () => { setScene(MapScene, { page: 1 }); openCrew(); });
  tap($('btnSebWalk'), () => { prog.sawWalk = true; saveProg(); setScene(WalkiesScene); });
  tap($('btnWalkMap'), () => setScene(MapScene, { page: 1 }));
  tap($('btnWalkAgain'), () => { SND.bleep(6); setScene(WalkiesScene); });
  tap(ui.btnCrew, () => openCrew());
  tap($('btnCrewDone'), () => { ui.crew.classList.add('hidden'); SND.sparkle(); setScene(MapScene, { page: MapScene.page }); });
  document.querySelectorAll('#crewPanel .slot').forEach((el) => tap(el, () => cycleCrew(el.dataset.slot)));
  tap(ui.btnGalaxy, () => { SND.whoosh(); setScene(MapScene, { page: MapScene.page === 0 ? 1 : 0 }); });
  tap($('btnRestart'), () => {
    if (confirm('Start the adventure again from planet 1? (Your treats stay in the bowl.)')) {
      resetProgress(); setScene(MapScene, { page: 0 });
    }
  });
  ui.toast.addEventListener('click', hideToast);

  window.addEventListener('resize', () => { resize(); layout(); });
  document.addEventListener('visibilitychange', () => { if (SND.ctx) document.hidden ? SND.ctx.suspend() : SND.ctx.resume(); });

  // =====================================================================
  // Loop
  // =====================================================================
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    layout();
    if (scene && scene.update) scene.update(dt);
    updateParts(dt);
    for (const b of bubbles) b.t -= dt;
    bubbles = bubbles.filter((b) => b.t > 0);
    A.drawBackground(ctx, W, H, T);
    if (scene) scene.draw();
    requestAnimationFrame(frame);
  }

  // debug/testing hook
  window.DOG_ORBIT = { startLevel, setScene, scenes: { TitleScene, MapScene, LevelScene, EndScene, PackEndScene, SebbieScene, WalkiesScene }, get level() { return LEVEL; }, prog: () => prog, dogs, view };

  resize();
  makeIcons();
  setMuted(!!prog.muted);
  A.loadImages([['alfie', 'assets/alfie.png'], ['junie', 'assets/junie.png'], ['zeke', 'assets/zeke.png'], ['sebbie', 'assets/sebbie.png'], ['babyjunie', 'assets/babyjunie.png'], ['finn', 'assets/finn.png'], ['finnface', 'assets/finn_face.png']], () => {
    applyCrew();
    setScene(TitleScene);
    requestAnimationFrame(frame);
  });
})();
