/* Dog Orbit: Space Walkies course and physics.
   The course is endless but always the same (seeded), built in chunks as the dog flies right.
   Planets pull with gravity and catch a dog that touches them (that's where it lands).
   Bouncy comets fling the dog off faster than it arrived. */
(function (root) {
  const WP = {
    dt: 1 / 120, drag: 0.16, brake: 2.5, dogR: 4.2, launchK: 3.4, maxPull: 24, minPull: 3,
    soft: 25, maxT: 9, maxV: 130, chunk: 46, firstX: 30, startX: 12, startY: 50, cometR: 2.8, treatR: 3.4,
  };

  // Each dog flies in its own way.
  const STYLE = {
    alfie: { power: 1, grav: 1, comet: 1.3, wall: 0.6, label: 'All-rounder' },
    junie: { power: 0.95, grav: 1.45, comet: 1.3, wall: 0.6, label: 'Light: bends round planets more' },
    zeke: { power: 1.25, grav: 0.65, comet: 1.2, wall: 0.55, label: 'Heavy: big power, bends less' },
    sebbie: { power: 1, grav: 1, comet: 1.65, wall: 0.85, label: 'Bouncy: super comet bounces' },
    babyjunie: { power: 0.9, grav: 1.7, comet: 1.35, wall: 0.65, size: 0.72, label: 'Tiny: squeezes through gaps, bends lots' },
    finn: { power: 1.05, grav: 0.9, comet: 1.45, wall: 0.9, drag: 0.09, size: 1.1, label: 'Floaty: hardly slows down' },
  };

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const KINDS = ['purple', 'tennis', 'cheese', 'meatball', 'purple', 'cheese', 'tennis'];
  const TREATS = ['cheese', 'ball', 'meatball', 'crumpet'];
  const cache = [];

  function chunk(i) {
    if (i < 0) return { planets: [], comets: [], treats: [] };
    if (cache[i]) return cache[i];
    const prev = chunk(i - 1);
    const R = rng(90210 + i * 7919);
    const x0 = WP.firstX + i * WP.chunk;
    const d = Math.min(1, i / 12);
    const c = { planets: [], comets: [], treats: [] };
    const allPlanets = () => prev.planets.concat(c.planets);
    const allComets = () => prev.comets.concat(c.comets);
    const free = (x, y, gapP, gapC) =>
      allPlanets().every((p) => Math.hypot(p.x - x, p.y - y) > p.r + gapP) &&
      allComets().every((k) => Math.hypot(k.x - x, k.y - y) > gapC);

    const nP = i === 0 ? 1 : 1 + (R() < 0.3 + 0.4 * d ? 1 : 0);
    for (let n = 0; n < nP; n++) {
      for (let tries = 0; tries < 30; tries++) {
        const r = 5 + R() * 4 + d * 4;
        const x = x0 + 8 + R() * (WP.chunk - 16), y = 18 + R() * 64;
        if (allPlanets().every((p) => Math.hypot(p.x - x, p.y - y) > p.r + r + 16)) {
          c.planets.push({ x, y, r, m: 110 * r * r, kind: KINDS[(i * 3 + n) % KINDS.length], id: `p${i}_${n}` });
          break;
        }
      }
    }
    const nC = 1 + (R() < 0.55 ? 1 : 0);
    for (let n = 0; n < nC; n++) {
      for (let tries = 0; tries < 30; tries++) {
        const x = x0 + 4 + R() * (WP.chunk - 8), y = 10 + R() * 80;
        if (free(x, y, 10, 12)) { c.comets.push({ x, y, r: WP.cometR, id: `c${i}_${n}` }); break; }
      }
    }
    const nT = 1 + (R() < 0.5 ? 1 : 0);
    for (let n = 0; n < nT; n++) {
      for (let tries = 0; tries < 30; tries++) {
        const x = x0 + 4 + R() * (WP.chunk - 8), y = 12 + R() * 76;
        if (free(x, y, 7, 8) && c.treats.every((t) => Math.hypot(t.x - x, t.y - y) > 10)) {
          c.treats.push({ x, y, type: TREATS[Math.floor(R() * TREATS.length)], id: `t${i}_${n}` });
          break;
        }
      }
    }
    cache[i] = c;
    return c;
  }

  // Everything between x0 and x1.
  function near(x0, x1) {
    const out = { planets: [], comets: [], treats: [] };
    const a = Math.max(0, Math.floor((x0 - WP.firstX) / WP.chunk)), b = Math.floor((x1 - WP.firstX) / WP.chunk);
    for (let i = a; i <= b; i++) {
      if (i < 0) continue;
      const c = chunk(i);
      out.planets.push(...c.planets); out.comets.push(...c.comets); out.treats.push(...c.treats);
    }
    return out;
  }

  function launchVelocity(pullX, pullY, st) {
    const d = Math.hypot(pullX, pullY);
    if (d < 1e-6) return { vx: 0, vy: 0 };
    const c = Math.min(d, WP.maxPull) * WP.launchK * st.power;
    return { vx: (-pullX / d) * c, vy: (-pullY / d) * c };
  }

  // One fixed step for body b {x,y,vx,vy,t}. Returns an event or null.
  function step(b, st, items) {
    const dt = WP.dt;
    let ax = 0, ay = 0;
    for (const p of items.planets) {
      const dx = p.x - b.x, dy = p.y - b.y;
      const d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1e-6;
      const f = (p.m * st.grav) / (d2 + WP.soft);
      ax += (f * dx) / d; ay += (f * dy) / d;
    }
    b.vx += ax * dt; b.vy += ay * dt;
    const k = 1 - (b.t > WP.maxT ? WP.brake : st.drag || WP.drag) * dt;
    const dr = WP.dogR * (st.size || 1);
    b.vx *= k; b.vy *= k;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.t += dt;
    let ev = null;
    for (const c of items.comets) {
      const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy) || 1e-6, minD = c.r + dr * 0.7;
      if (d < minD) {
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= (1 + st.comet) * vn * nx; b.vy -= (1 + st.comet) * vn * ny;
          const v = Math.hypot(b.vx, b.vy);
          if (v > WP.maxV) { b.vx *= WP.maxV / v; b.vy *= WP.maxV / v; }
          ev = { type: 'comet', c };
        }
        b.x = c.x + nx * minD; b.y = c.y + ny * minD;
      }
    }
    for (const p of items.planets) {
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
      if (d < p.r + dr * 0.7) {
        const nx = dx / d, ny = dy / d;
        b.x = p.x + nx * (p.r + dr * 0.8); b.y = p.y + ny * (p.r + dr * 0.8);
        b.vx = 0; b.vy = 0;
        return { type: 'land', p, nx, ny };
      }
    }
    const r = dr;
    if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * st.wall; ev = ev || { type: 'wall' }; }
    if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy) * st.wall; ev = ev || { type: 'wall' }; }
    if (b.y > 100 - r) { b.y = 100 - r; b.vy = -Math.abs(b.vy) * st.wall; ev = ev || { type: 'wall' }; }
    if (Math.hypot(b.vx, b.vy) < 3) { b.slow = (b.slow || 0) + dt; if (b.slow > 0.4) return { type: 'rest' }; } else b.slow = 0;
    return ev;
  }

  // Fly a whole shot (for tests and hints). Returns where it ended and how.
  function fly(start, pullX, pullY, st, keepPath) {
    const v = launchVelocity(pullX, pullY, st);
    const b = { x: start[0], y: start[1], vx: v.vx, vy: v.vy, t: 0 };
    const path = keepPath ? [] : null;
    for (let i = 0; i < 30 / WP.dt; i++) {
      const items = near(b.x - 70, b.x + 70);
      const ev = step(b, st, items);
      if (path && i % 4 === 0) path.push([b.x, b.y]);
      if (ev && (ev.type === 'land' || ev.type === 'rest')) return { x: b.x, y: b.y, end: ev.type, path };
    }
    return { x: b.x, y: b.y, end: 'rest', path };
  }

  root.DO_WALK = { WP, STYLE, chunk, near, launchVelocity, step, fly };
  if (typeof module !== 'undefined') module.exports = root.DO_WALK;
})(typeof window !== 'undefined' ? window : globalThis);
