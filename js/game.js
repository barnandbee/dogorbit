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

  // ---------- save data ----------
  const SAVE_KEY = 'dogorbit-v1';
  let prog = loadProg();
  function loadProg() {
    try {
      const p = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (p && Array.isArray(p.done)) return p;
    } catch (e) { /* ignore */ }
    return { done: [], cheese: 0, ball: 0, coneOff: false, muted: false };
  }
  function saveProg() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(prog)); } catch (e) { /* ignore */ } }
  const isUnlocked = (i) => i === 0 || prog.done.includes(i - 1) || prog.done.includes(i);

  // ---------- dogs ----------
  const dogs = {
    alfie: { id: 'alfie', name: 'Alfie', key: 'a', color: A.COLORS.a, x: 10, y: 92, tilt: 0, phase: 0, cone: true, healed: false, anim: null, thrust: false, chomp: 0 },
    junie: { id: 'junie', name: 'Junie', key: 'j', color: A.COLORS.j, x: 90, y: 92, tilt: 0, phase: 2.1, cone: false, anim: null, thrust: false, chomp: 0 },
  };
  const dogByKey = (k) => (k === 'a' ? dogs.alfie : dogs.junie);
  function home(k) {
    if (view.side) {
      const x = -((view.ox / 2) / view.S) * 100;
      const yPx = Math.max(view.oy + 50, Math.min(H * 0.42, H - 230));
      return [k === 'a' ? x : 100 - x, ((yPx - view.oy) / view.S) * 100];
    }
    const y = clamp((view.bottomY || 100) - 17, 90, 116);
    return [k === 'a' ? 10 : 90, y];
  }
  let active = 'alfie';

  function applyCone() {
    dogs.alfie.cone = !prog.coneOff;
    dogs.alfie.healed = !!prog.coneOff;
    dogs.alfie.conePop = null;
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
    A.drawDog(ctx, dog, px(dog.x), py(dog.y + bob), pl(r), T, {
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
      A.drawBubble(ctx, px(d.x), py(d.y - r * 1.35), b.text, size);
      ctx.restore();
    }
  }

  // ---------- UI ----------
  const ui = {
    top: $('topbar'), bar: $('dogbar'), toast: $('toast'), title: $('title'), win: $('win'), end: $('endPanel'),
    btnAlfie: $('btnAlfie'), btnJunie: $('btnJunie'), btnHint: $('btnHint'), btnReset: $('btnReset'),
    btnMap: $('btnMap'), btnMute: $('btnMute'), lvlName: $('lvlName'), mapFoot: $('mapFoot'),
  };
  function showUI({ top = false, bar = false, title = false, mapFoot = false }) {
    ui.top.classList.toggle('hidden', !top);
    ui.bar.classList.toggle('hidden', !bar);
    ui.title.classList.toggle('hidden', !title);
    ui.mapFoot.classList.toggle('hidden', !mapFoot);
    ui.win.classList.add('hidden');
    ui.end.classList.add('hidden');
    hideToast();
  }
  const ICON = {};
  function makeIcons() {
    for (const t of ['cheese', 'ball']) {
      const c = document.createElement('canvas'); c.width = c.height = 96;
      const g = c.getContext('2d');
      if (t === 'cheese') A.drawCheese(g, 48, 52, 30, 0); else A.drawBall(g, 48, 48, 22, 0);
      ICON[t] = c.toDataURL();
    }
    document.querySelectorAll('img.ti').forEach((im) => (im.src = ICON[im.dataset.t]));
  }
  const iconHTML = (t) => `<img class="ti" src="${ICON[t]}" alt="${t === 'cheese' ? 'moon cheese' : 'tennis ball'}">`;
  function updateCounts() {
    $('cntCheese').textContent = prog.cheese;
    $('cntBall').textContent = prog.ball;
    $('titleStats').innerHTML = prog.cheese + prog.ball > 0 ? `Treats so far: ${iconHTML('cheese')} ${prog.cheese} &nbsp; ${iconHTML('ball')} ${prog.ball}` : '';
    $('btnPlay').textContent = prog.done.length ? 'Keep flying!' : 'Play';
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
  const btnFor = (id) => (id === 'alfie' ? ui.btnAlfie : ui.btnJunie);

  function setActive(id, quiet) {
    active = id;
    ui.btnAlfie.classList.toggle('active', id === 'alfie');
    ui.btnJunie.classList.toggle('active', id === 'junie');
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
    const side = barOn && W > H * 1.2 && W >= 640;
    if (ui.bar.classList.contains('side') !== side) ui.bar.classList.toggle('side', side);
    view.side = side;
    if (barOn && !side) botH = ui.bar.offsetHeight + 6;
    if (side) botH = Math.max(botH, H * 0.11);
    if (!ui.mapFoot.classList.contains('hidden')) botH = ui.mapFoot.offsetHeight + 6;
    if (scene && scene.square) { botH = Math.max(botH, scene.square(H)); }
    const sideW = side ? 2 * (ui.btnAlfie.offsetWidth + 24) : 0;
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
            const nx = seq[this.next];
            if (dogByKey(nx.owner).id !== active && LEVEL.i === 0 && !this.toldSwap) {
              this.toldSwap = true;
              say(dog, `Your turn, ${dogByKey(nx.owner).name}!`);
              flash(btnFor(dogByKey(nx.owner).id), 'pulse');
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
        // faint guide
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
        // drawn lines
        ctx.save(); ctx.lineCap = 'round';
        const glowAmt = this.done ? 1 + 0.5 * Math.sin(T * 6) : 1;
        for (const l of this.lines) {
          const ex = lerp(l.a.x, l.b.x, l.t), ey = lerp(l.a.y, l.b.y, l.t);
          const col = l.b.owner === 'a' ? A.COLORS.a : A.COLORS.j;
          ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.lineWidth = pl(2.6 * glowAmt);
          ctx.beginPath(); ctx.moveTo(px(l.a.x), py(l.a.y)); ctx.lineTo(px(ex), py(ey)); ctx.stroke();
          ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = pl(0.9);
          ctx.beginPath(); ctx.moveTo(px(l.a.x), py(l.a.y)); ctx.lineTo(px(ex), py(ey)); ctx.stroke();
        }
        ctx.restore();
      },
      drawAbove() {
        seq.forEach((s, i) => {
          const col = s.owner === 'a' ? A.COLORS.a : A.COLORS.j;
          const deep = s.owner === 'a' ? A.COLORS.aDeep : A.COLORS.jDeep;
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
    const treats = lv.treats.map((t) => ({ ...t, eaten: false }));
    const flights = { a: null, j: null };
    const eaten = { a: false, j: false };
    dogs.alfie.x = lv.starts.a[0]; dogs.alfie.y = lv.starts.a[1];
    dogs.junie.x = lv.starts.j[0]; dogs.junie.y = lv.starts.j[1];
    let lastBump = 0;
    const P = {
      kind: 'sling', aim: null, done: false, hintT: 0, hintShot: null, tutorial: li === 1, launched: 0,
      update(dt) {
        if (this.hintT > 0) this.hintT -= dt;
        for (const k of ['a', 'j']) {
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
            const other = treats.find((t) => t.owner !== k);
            if (!other.eaten && !f.saidOther && Math.hypot(f.b.x - other.x, f.b.y - other.y) < PHYS.treatR + PHYS.dogR) {
              f.saidOther = true; say(dog, `That's ${dogByKey(other.owner).name}'s!`, 1.6);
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
        say(dog, tr.type === 'cheese' ? 'Moon cheese! Yum!' : 'My ball!');
        if (eaten.a && eaten.j) { this.done = true; setTimeout(() => celebrate(), 900); }
        else {
          const other = k === 'a' ? 'junie' : 'alfie';
          setTimeout(() => { if (!this.done && active !== other) { setActive(other); say(dogs[other], 'My turn!'); } }, 1000);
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
          const o = k === 'a' ? 'junie' : 'alfie';
          say(dogs[active], `I had mine! Tap ${dogs[o].name}`); flash(btnFor(o), 'pulse');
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
        if (eaten[k]) { const o = k === 'a' ? 'junie' : 'alfie'; flash(btnFor(o), 'pulse'); say(dogs[active], `Tap ${dogs[o].name}!`); return; }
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
          const col = t.owner === 'a' ? A.COLORS.a : A.COLORS.j;
          ctx.save();
          ctx.strokeStyle = col; ctx.lineWidth = pl(0.6); ctx.setLineDash([pl(1.2), pl(1)]); ctx.lineDashOffset = -T * 10;
          ctx.beginPath(); ctx.arc(px(t.x), py(t.y + bob), pl(PHYS.treatR + 1), 0, TAU); ctx.stroke();
          ctx.restore();
          A.drawTreat(ctx, t.type, px(t.x), py(t.y + bob), pl(3.6), Math.sin(T + t.y) * 0.2);
          // owner badge
          const im = A.imgs[t.owner === 'a' ? 'alfie' : 'junie'];
          const bx = px(t.x + 4.8), by = py(t.y - 4.2 + bob), br = pl(2.4);
          ctx.save(); ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fillStyle = '#20184d'; ctx.fill(); ctx.clip();
          if (im.naturalWidth) { const h = br * 2.3, w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, bx - w / 2, by - h / 2, w, h); }
          ctx.restore();
          ctx.strokeStyle = col; ctx.lineWidth = pl(0.5); ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.stroke();
        }
        // launch pads
        for (const k of ['a', 'j']) {
          const s = lv.starts[k];
          ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = k === 'a' ? A.COLORS.a : A.COLORS.j; ctx.lineWidth = pl(0.5);
          ctx.beginPath(); ctx.ellipse(px(s[0]), py(s[1] + 9.5), pl(5), pl(1.4), 0, 0, TAU); ctx.stroke(); ctx.restore();
        }
      },
      drawAbove() {
        const dog = dogs[active];
        // hint arrow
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
          // the matching flight path, faint
          const r = simulate(lv, [dog.x, dog.y], h.px, h.py, treats.find((t) => t.owner === dog.key), true);
          ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.35)';
          r.path.forEach((p, i) => { if (i % 3 === 0) { ctx.beginPath(); ctx.arc(px(p[0]), py(p[1]), pl(0.45), 0, TAU); ctx.fill(); } });
          ctx.restore();
        }
        // tutorial: animated drag hint
        if (this.tutorial && !this.aim && this.canAim()) {
          const p = (T * 0.7) % 1;
          const hx = dog.x, hy = dog.y;
          const dx = (dog.key === 'a' ? -6 : 6) * ease(Math.min(1, p * 1.5)), dy = 8 * ease(Math.min(1, p * 1.5));
          ctx.save(); ctx.globalAlpha = p < 0.8 ? 1 : (1 - p) * 5;
          ctx.font = `${pl(6)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('👆', px(hx + dx), py(hy + dy + 3));
          ctx.restore();
        }
        // aiming band + preview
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
  function Lights(lv) {
    const n = lv.n, sp = n === 3 ? 28 : 22, cx = 50, cy = 44;
    const cells = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) cells.push({ r, c, x: cx + (c - (n - 1) / 2) * sp, y: cy + (r - (n - 1) / 2) * sp, flip: 0 });
    const PAT = { a: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]], j: [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]] };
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
          affected(i, dog.key).forEach((k, j) => { lit[k] = !lit[k]; cells[k].flip = 1; });
          toggleNeed(i + dog.key);
          this.ripples.push({ x: c.x, y: c.y, t: 0, color: dog.color, d: dog.key });
          SND.bleep(lit.filter(Boolean).length);
          sparks(c.x, c.y, dog.color, 8, 22);
          if (this.hintKey && !need.has(this.hintKey)) this.hintT = 0;
          if (lit.every(Boolean)) {
            this.done = true; this.busy = false;
            { const h = home(dog.key); flyTo(dog, h[0], h[1], 0.6); }
            setTimeout(() => celebrate(), 500);
            return;
          }
          setTimeout(() => {
            { const h = home(dog.key); flyTo(dog, h[0], h[1], 0.4, () => { this.busy = false; }); }
          }, 120);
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
        // soft grid links
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = pl(0.4);
        cells.forEach((c, i) => {
          if (c.c < n - 1) { ctx.beginPath(); ctx.moveTo(px(c.x), py(c.y)); ctx.lineTo(px(cells[i + 1].x), py(cells[i + 1].y)); ctx.stroke(); }
          if (c.r < n - 1) { ctx.beginPath(); ctx.moveTo(px(c.x), py(c.y)); ctx.lineTo(px(cells[i + n].x), py(cells[i + n].y)); ctx.stroke(); }
        });
        ctx.restore();
      },
      drawAbove() {
        // preview of pattern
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
          // face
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
        // ripples showing the shape of the boop
        for (const rp of this.ripples) {
          ctx.save(); ctx.globalAlpha = 1 - rp.t / 0.6; ctx.strokeStyle = rp.color; ctx.lineWidth = pl(1.2); ctx.lineCap = 'round';
          const len = sp * (0.3 + rp.t * 1.6);
          const dirs = PAT[rp.d].slice(1);
          for (const [dr, dc] of dirs) {
            const l = Math.hypot(dr, dc);
            ctx.beginPath(); ctx.moveTo(px(rp.x), py(rp.y)); ctx.lineTo(px(rp.x + (dc / l) * len), py(rp.y + (dr / l) * len)); ctx.stroke();
          }
          ctx.restore();
        }
        // hint marker
        if (this.hintT > 0 && this.hintKey && need.has(this.hintKey)) {
          const i = parseInt(this.hintKey, 10), d = dogByKey(this.hintKey.slice(-1)), c = cells[i];
          ctx.save(); ctx.globalAlpha = clamp(this.hintT, 0, 1);
          ctx.strokeStyle = d.color; ctx.lineWidth = pl(1);
          ctx.beginPath(); ctx.arc(px(c.x), py(c.y), pl(starR + 3 + Math.sin(T * 8) * 1), 0, TAU); ctx.stroke();
          const im = A.imgs[d.id];
          const bx = px(c.x + starR + 2), by = py(c.y - starR - 1), br = pl(2.8);
          ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fillStyle = '#20184d'; ctx.fill();
          ctx.save(); ctx.clip();
          if (im.naturalWidth) { const h = br * 2.3, w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, bx - w / 2, by - h / 2, w, h); }
          ctx.restore();
          ctx.stroke();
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
  function setScene(s) { scene = s; if (s.enter) s.enter(); layout(); }

  // ---------- Title ----------
  const TitleScene = {
    enter() {
      showUI({ title: true });
      applyCone(); updateCounts(); parts = []; bubbles = [];
      dogs.alfie.anim = dogs.junie.anim = null;
    },
    square(h) { return h * 0.22; },
    update(dt) {
      const ang = T * 0.6;
      dogs.alfie.x = 50 + Math.cos(ang) * 22; dogs.alfie.y = 50 + Math.sin(ang) * 10;
      dogs.junie.x = 50 + Math.cos(ang + Math.PI) * 22; dogs.junie.y = 50 + Math.sin(ang + Math.PI) * 10;
      dogs.alfie.tilt = Math.sin(ang) * 0.15; dogs.junie.tilt = Math.sin(ang + Math.PI) * 0.15;
    },
    draw() {
      // orbit ring
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.ellipse(px(50), py(54), pl(22), pl(10), 0, 0, TAU); ctx.stroke(); ctx.restore();
      A.drawBall(ctx, px(50), py(54), pl(6), T * 0.3);
      const order = [dogs.alfie, dogs.junie].sort((a, b) => a.y - b.y);
      for (const d of order) drawDogAt(d, 9 + (d.y - 50) * 0.15, { thrust: true, noBob: true });
    },
    down() { },
  };

  // ---------- Galaxy map ----------
  const NODES = [[14, 86], [36, 90], [60, 88], [84, 82], [82, 62], [60, 66], [36, 68], [15, 56], [22, 36], [44, 42], [70, 38], [55, 14]];
  const MapScene = {
    enter() {
      showUI({ top: true, mapFoot: true });
      ui.lvlName.textContent = 'Galaxy Map';
      ui.btnMap.textContent = '🏠'; ui.btnMap.setAttribute('aria-label', 'Home');
      applyCone(); updateCounts(); parts = []; bubbles = [];
      const cur = this.current();
      const n = NODES[cur];
      const oy = n[1] < 30 ? 6 : -9;
      dogs.alfie.x = n[0] - 9; dogs.alfie.y = n[1] + oy; dogs.junie.x = n[0] + 9; dogs.junie.y = n[1] + oy;
      dogs.alfie.anim = dogs.junie.anim = null; dogs.alfie.tilt = dogs.junie.tilt = 0;
      if (!prog.done.length) toast('Tap the glowing planet to start!', 4000);
    },
    current() {
      for (let i = 0; i < LEVELS.length; i++) if (!prog.done.includes(i)) return i;
      return LEVELS.length - 1;
    },
    update() { },
    draw() {
      const cur = this.current();
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 0; i < NODES.length - 1; i++) {
        const a = NODES[i], b = NODES[i + 1];
        ctx.strokeStyle = prog.done.includes(i) ? 'rgba(255,224,102,0.8)' : 'rgba(255,255,255,0.25)';
        ctx.lineWidth = pl(0.8); ctx.setLineDash([pl(1.2), pl(1.6)]);
        ctx.beginPath(); ctx.moveTo(px(a[0]), py(a[1])); ctx.lineTo(px(b[0]), py(b[1])); ctx.stroke();
      }
      ctx.restore();
      NODES.forEach((nd, i) => {
        const lv = LEVELS[i], done = prog.done.includes(i), open = isUnlocked(i), isCur = i === cur && !done;
        const x = px(nd[0]), y = py(nd[1]);
        const r = pl(lv.final ? 7.5 : 6) * (isCur ? 1 + 0.06 * Math.sin(T * 5) : 1);
        if (isCur) A.glow(ctx, x, y, r * 2.4, 'rgba(255,255,255,0.5)');
        if (done) A.glow(ctx, x, y, r * 1.8, 'rgba(255,224,102,0.4)');
        const col = lv.type === 'constellation' ? '#6f5bd9' : lv.type === 'sling' ? '#d9488f' : '#2f9e8f';
        ctx.save(); ctx.globalAlpha = open ? 1 : 0.4;
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
        g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(1, '#1b1446');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = isCur ? '#fff' : done ? '#ffe066' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = pl(0.6); ctx.stroke();
        if (lv.final) {
          ctx.fillStyle = '#ffe066'; ctx.strokeStyle = '#f0a500';
          A.roundStar(ctx, x, y, r * 0.65, -Math.PI / 2);
        } else if (done) {
          A.drawTreat(ctx, lv.type === 'sling' ? (i % 2 ? 'ball' : 'cheese') : lv.treat, x, y, r * 0.55, 0);
        } else {
          ctx.fillStyle = '#fff'; ctx.font = `800 ${r * 0.95}px "Baloo 2", system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + r * 0.08);
        }
        // type badge
        const bx = x + r * 0.78, by = y - r * 0.78, br = r * 0.34;
        ctx.fillStyle = '#1b1446'; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, br * 0.2); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
        if (lv.type === 'constellation') { A.starPath(ctx, bx, by, br * 0.7); ctx.fill(); }
        else if (lv.type === 'sling') { ctx.beginPath(); ctx.arc(bx, by, br * 0.38, 0, TAU); ctx.fill(); ctx.lineWidth = br * 0.15; ctx.beginPath(); ctx.ellipse(bx, by, br * 0.75, br * 0.25, -0.4, 0, TAU); ctx.stroke(); }
        else { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { ctx.beginPath(); ctx.arc(bx + a * br * 0.38, by + b * br * 0.38, br * 0.12, 0, TAU); ctx.fill(); } }
        if (!open) { ctx.font = `${r * 0.7}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.9; ctx.fillText('🔒', x, y + r * 1.25); }
        ctx.restore();
        if (lv.final) {
          ctx.save(); ctx.fillStyle = '#ffe066'; ctx.font = `800 ${Math.max(11, pl(3))}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center';
          ctx.fillText('Treat Galaxy', x, y - r - pl(3.5)); ctx.restore();
        }
      });
      drawDogAt(dogs.alfie, 3.8); drawDogAt(dogs.junie, 3.8);
      drawParts();
    },
    down(w) {
      for (let i = 0; i < NODES.length; i++) {
        const nd = NODES[i];
        if (Math.hypot(nd[0] - w.x, nd[1] - w.y) < 8.5) {
          if (isUnlocked(i)) { SND.bleep(i); startLevel(i); }
          else { SND.nope(); toast('Finish the planet before it to unlock this one!', 2500); }
          return;
        }
      }
    },
  };

  // ---------- Level ----------
  let LEVEL = null;
  function startLevel(i) {
    const lv = LEVELS[i];
    dogs.alfie.anim = dogs.junie.anim = null; dogs.alfie.tilt = dogs.junie.tilt = 0;
    dogs.alfie.thrust = dogs.junie.thrust = false;
    dogs.alfie.cone = true; dogs.alfie.healed = false; dogs.alfie.conePop = null;
    parts = []; bubbles = [];
    let puzzle;
    if (lv.type === 'constellation') puzzle = Constellation(lv);
    else if (lv.type === 'sling') puzzle = Sling(lv, i);
    else puzzle = Lights(lv);
    LEVEL = { i, lv, puzzle, state: 'play', ct: 0, treat: null };
    setScene(LevelScene);
    if (lv.type !== 'sling') {
      const ha = home('a'), hj = home('j');
      dogs.alfie.x = ha[0]; dogs.alfie.y = ha[1]; dogs.junie.x = hj[0]; dogs.junie.y = hj[1];
    }
    const first = lv.type === 'constellation' ? lv.strokes[0].pts[0][2] : 'a';
    setActive(first === 'a' ? 'alfie' : 'junie', true);
    toast(lv.intro, 6500);
  }

  function celebrate() {
    if (LEVEL.state !== 'play') return;
    LEVEL.state = 'celebrate'; LEVEL.ct = 0; LEVEL.events = {};
    SND.sparkle();
    if (LEVEL.lv.type !== 'sling') LEVEL.treat = { x: 50, y: 44, type: LEVEL.lv.treat, s: 0 };
  }

  function finishLevel() {
    const { i, lv } = LEVEL;
    LEVEL.state = 'won';
    if (!prog.done.includes(i)) prog.done.push(i);
    let label;
    if (lv.type === 'sling') { prog.cheese++; prog.ball++; label = 'Moon cheese AND a planet tennis ball!'; }
    else if (lv.treat === 'cheese') { prog.cheese++; label = 'A big chunk of moon cheese!'; }
    else { prog.ball++; label = 'A planet tennis ball!'; }
    saveProg(); updateCounts();
    if (lv.final) { setTimeout(() => setScene(EndScene), 400); return; }
    $('winTitle').textContent = ['Yum!', 'Woof woof!', 'Space-tastic!', 'Good dogs!'][i % 4];
    $('winText').textContent = label;
    $('winTreat').innerHTML = lv.type === 'sling' ? iconHTML('cheese') + iconHTML('ball') : iconHTML(lv.treat);
    ui.win.classList.remove('hidden');
    hideToast();
    SND.win();
  }

  const LevelScene = {
    enter() {
      showUI({ top: true, bar: true });
      const { i, lv, puzzle } = LEVEL;
      ui.lvlName.textContent = `${i + 1}. ${lv.name}`;
      ui.btnMap.textContent = '🗺️'; ui.btnMap.setAttribute('aria-label', 'Galaxy map');
      ui.btnReset.classList.toggle('hidden', !puzzle.reset);
      ui.bar.classList.toggle('showpat', lv.type === 'lights');
    },
    update(dt) {
      const L = LEVEL;
      L.puzzle.update(dt);
      if (L.state === 'celebrate') {
        L.ct += dt;
        const ev = L.events;
        if (L.treat) {
          L.treat.s = Math.min(1, L.treat.s + dt * 2);
          if (L.ct > 0.8 && !ev.fly) {
            ev.fly = true;
            flyTo(dogs.alfie, L.treat.x - 7, L.treat.y + 5, 0.8); flyTo(dogs.junie, L.treat.x + 7, L.treat.y + 5, 0.8);
          }
          if (L.ct > 1.7 && !ev.chomp) {
            ev.chomp = true; SND.chomp(); dogs.alfie.chomp = dogs.junie.chomp = 0.9;
            crumbs(L.treat.x, L.treat.y, L.treat.type, 14);
            setTimeout(() => SND.woof('alfie'), 300); setTimeout(() => SND.woof('junie'), 700);
          }
          if (ev.chomp) L.treat.s = Math.max(0, L.treat.s - dt * 1.6);
        } else if (!ev.fly) {
          ev.fly = true;
          flyTo(dogs.alfie, 40, 50, 0.9); flyTo(dogs.junie, 60, 50, 0.9);
          setTimeout(() => SND.woof('junie'), 500);
        }
        if (L.ct > 2.8 && !ev.done) { ev.done = true; finishLevel(); }
      }
      updateDog(dogs.alfie, dt); updateDog(dogs.junie, dt);
    },
    draw() {
      const L = LEVEL;
      L.puzzle.drawBelow();
      if (L.treat) {
        A.drawWormhole(ctx, px(L.treat.x), py(L.treat.y), pl(14) * L.treat.s, T, L.treat.s);
        A.drawTreat(ctx, L.treat.type, px(L.treat.x), py(L.treat.y), pl(6) * L.treat.s, Math.sin(T * 2) * 0.2);
      }
      const r = 6;
      const order = active === 'alfie' ? [dogs.junie, dogs.alfie] : [dogs.alfie, dogs.junie];
      for (const d of order) drawDogAt(d, r, { active: d.id === active && L.state === 'play' });
      L.puzzle.drawAbove();
      drawParts();
      drawBubbles(r);
    },
    down(w) {
      const L = LEVEL;
      if (L.state !== 'play') return;
      // tapping the other dog swaps (before puzzle, except constellation/lights stars take priority)
      const other = active === 'alfie' ? dogs.junie : dogs.alfie;
      const onOther = Math.hypot(other.x - w.x, other.y + 2 - w.y) < 7;
      if (L.puzzle.kind === 'sling') {
        if (onOther) { setActive(other.id); return; }
        L.puzzle.down(w); return;
      }
      if (L.puzzle.down(w)) return;
      if (onOther) setActive(other.id);
    },
    move(w) { if (LEVEL.puzzle.move) LEVEL.puzzle.move(w); },
    up(w) { if (LEVEL.puzzle.up) LEVEL.puzzle.up(w); },
  };

  // ---------- Ending ----------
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
        ui.end.classList.add('hidden');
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
        if (Math.random() < dt * 6) {
          const type = Math.random() < 0.5 ? 'cheese' : 'ball';
          parts.push({ kind: type, x: Math.random() * 100, y: -5, vx: (Math.random() - 0.5) * 6, vy: 10 + Math.random() * 10, g: 4, life: 6, max: 6, size: 1.5 + Math.random() * 1.5, rot: 0, vr: (Math.random() - 0.5) * 3 });
        }
        if (Math.random() < dt * 20) {
          parts.push({ kind: 'confetti', color: ['#ffc23d', '#5fd3ff', '#ff6fb5', '#9cff6f', '#fff'][Math.floor(Math.random() * 5)], x: Math.random() * 100, y: -3, vx: (Math.random() - 0.5) * 8, vy: 8 + Math.random() * 8, g: 3, life: 6, max: 6, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10 });
        }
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
  tap($('btnPlay'), () => { SND.bleep(4); setScene(MapScene); });
  tap(ui.btnMap, () => { SND.boop(); setScene(scene === MapScene ? TitleScene : MapScene); });
  tap(ui.btnMute, () => setMuted(!prog.muted));
  tap(ui.btnAlfie, () => { if (active !== 'alfie') setActive('alfie'); else SND.woof('alfie'); });
  tap(ui.btnJunie, () => { if (active !== 'junie') setActive('junie'); else SND.woof('junie'); });
  tap(ui.btnHint, () => { if (LEVEL && LEVEL.state === 'play') { SND.sparkle(); LEVEL.puzzle.hint(); } });
  tap(ui.btnReset, () => { if (LEVEL && LEVEL.puzzle.reset) LEVEL.puzzle.reset(); });
  tap($('btnNext'), () => { const n = LEVEL.i + 1; if (n < LEVELS.length) startLevel(n); else setScene(MapScene); });
  tap($('btnWinMap'), () => setScene(MapScene));
  tap($('btnEndMap'), () => setScene(MapScene));
  tap($('btnEndAgain'), () => { prog.done = []; prog.coneOff = false; saveProg(); setScene(MapScene); });
  tap($('btnRestart'), () => {
    if (confirm('Start the adventure again from planet 1? (Your treats stay in the bowl.)')) {
      prog.done = []; prog.coneOff = false; saveProg(); setScene(MapScene);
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
  window.DOG_ORBIT = { startLevel, setScene, scenes: { TitleScene, MapScene, LevelScene, EndScene }, get level() { return LEVEL; }, prog: () => prog, dogs, view };

  resize();
  makeIcons();
  setMuted(!!prog.muted);
  A.loadImages([['alfie', 'assets/alfie.png'], ['junie', 'assets/junie.png']], () => {
    setScene(TitleScene);
    requestAnimationFrame(frame);
  });
})();
