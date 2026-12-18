// Dog Orbit — level data and slingshot physics.
// World coordinates run 0..100 across the square play area (y grows downward).
// Star owners: 'a' = Alfie (gold), 'j' = Junie (blue), 'z' = Zeke (red).
// Levels with `dogs: ['a','j','z']` are Zeke's three-dog levels, unlocked after level 12.

(function (root) {
  const LEVELS = [
    {
      type: 'constellation', name: 'Cheese Wedge', treat: 'cheese',
      intro: 'Tap the stars in number order. Gold stars are for Alfie, blue stars are for Junie. Tap a dog at the bottom to swap!',
      strokes: [
        { closed: true, pts: [[15, 58, 'a'], [85, 34, 'j'], [85, 64, 'a'], [15, 80, 'j']] },
      ],
    },
    {
      type: 'sling', name: 'First Flight', preview: 2.4,
      intro: 'Pull back and let go to launch! Alfie wants the moon cheese, Junie wants the tennis ball.',
      starts: { a: [14, 88], j: [86, 88] },
      planets: [{ x: 50, y: 48, r: 10, m: 16000, kind: 'tennis' }],
      rocks: [],
      treats: [{ x: 78, y: 18, owner: 'a', type: 'cheese' }, { x: 22, y: 18, owner: 'j', type: 'ball' }],
    },
    {
      type: 'lights', name: 'Sleepy Stars', n: 3, treat: 'ball',
      intro: 'Wake up every star! Alfie boops in a + shape. Tap a sleepy star to boop it.',
      scramble: [[4, 'a'], [0, 'a']],
    },
    {
      type: 'constellation', name: 'Space Bone', treat: 'cheese',
      intro: 'Join the stars to draw a giant bone. Swap dogs when the colour changes!',
      strokes: [
        {
          closed: true, pts: [
            [38, 44, 'a'], [62, 44, 'j'], [68, 31, 'j'], [82, 35, 'j'], [79, 50, 'j'], [82, 65, 'j'], [68, 69, 'j'],
            [62, 56, 'j'], [38, 56, 'a'], [32, 69, 'a'], [18, 65, 'a'], [21, 50, 'a'], [18, 35, 'a'], [32, 31, 'a'],
          ],
        },
      ],
    },
    {
      type: 'sling', name: 'Double Trouble', preview: 1.8,
      intro: 'Two planets pulling at once! Watch the dotted line.',
      starts: { a: [12, 90], j: [88, 90] },
      planets: [
        { x: 34, y: 44, r: 9, m: 14000, kind: 'cheese' },
        { x: 68, y: 60, r: 9, m: 14000, kind: 'purple' },
      ],
      rocks: [],
      treats: [{ x: 86, y: 14, owner: 'a', type: 'cheese' }, { x: 12, y: 12, owner: 'j', type: 'ball' }],
    },
    {
      type: 'lights', name: 'Starry Grid', n: 3, treat: 'cheese',
      intro: 'Junie boops in an X shape! Swap dogs to wake up every star.',
      scramble: [[4, 'j'], [1, 'a'], [8, 'a']],
    },
    {
      type: 'constellation', name: 'Paw Print', treat: 'ball',
      intro: 'Toes first, then the big paw pad!',
      strokes: [
        { closed: false, pts: [[24, 40, 'a']] },
        { closed: false, pts: [[40, 26, 'j']] },
        { closed: false, pts: [[60, 26, 'a']] },
        { closed: false, pts: [[76, 40, 'j']] },
        { closed: true, pts: [[36, 60, 'a'], [50, 50, 'j'], [64, 60, 'a'], [70, 74, 'j'], [50, 82, 'a'], [30, 74, 'j']] },
      ],
    },
    {
      type: 'sling', name: 'Asteroid Alley', preview: 1.4,
      intro: 'Bounce off the space rocks to sneak in!',
      starts: { a: [12, 90], j: [88, 90] },
      planets: [{ x: 50, y: 30, r: 10, m: 18000, kind: 'tennis' }],
      rocks: [
        { x: 22, y: 50, r: 5 }, { x: 36, y: 60, r: 4 }, { x: 50, y: 66, r: 5 }, { x: 64, y: 60, r: 4 }, { x: 78, y: 50, r: 5 },
      ],
      treats: [{ x: 50, y: 10, owner: 'a', type: 'cheese' }, { x: 50, y: 48, owner: 'j', type: 'ball' }],
    },
    {
      type: 'lights', name: 'Big Wake-Up', n: 4, treat: 'ball',
      intro: 'A bigger sky! Use both dogs. Press the bone for a hint.',
      scramble: [[5, 'a'], [10, 'j'], [3, 'j'], [12, 'a']],
    },
    {
      type: 'constellation', name: 'Tennis Ball Planet', treat: 'ball',
      intro: 'Draw the planet, then its ring.',
      strokes: [
        {
          closed: true, pts: [
            [50, 24, 'a'], [64, 30, 'a'], [70, 44, 'j'], [64, 58, 'j'], [50, 64, 'a'], [36, 58, 'a'], [30, 44, 'j'], [36, 30, 'j'],
          ],
        },
        { closed: false, pts: [[8, 52, 'j'], [22, 66, 'a'], [50, 73, 'j'], [78, 66, 'a'], [92, 52, 'j']] },
      ],
    },
    {
      type: 'sling', name: 'Gravity Maze', preview: 1.1,
      intro: 'Three planets! Bank off the walls if you need to.',
      starts: { a: [10, 90], j: [90, 90] },
      planets: [
        { x: 28, y: 34, r: 9, m: 13000, kind: 'purple' },
        { x: 72, y: 34, r: 9, m: 13000, kind: 'cheese' },
        { x: 50, y: 64, r: 8, m: 12000, kind: 'tennis' },
      ],
      rocks: [{ x: 50, y: 40, r: 4 }],
      treats: [{ x: 88, y: 10, owner: 'a', type: 'cheese' }, { x: 12, y: 10, owner: 'j', type: 'ball' }],
    },
    {
      type: 'constellation', name: 'Best Friends', treat: 'cheese', final: true, ending: 'cone',
      intro: 'One last constellation. Draw a big heart for Alfie and Junie!',
      strokes: [
        {
          closed: true, pts: [
            [50, 36, 'a'], [60, 26, 'a'], [74, 24, 'j'], [84, 34, 'j'], [82, 50, 'a'], [66, 66, 'a'],
            [50, 80, 'j'], [34, 66, 'j'], [18, 50, 'a'], [16, 34, 'a'], [26, 24, 'j'], [40, 26, 'j'],
          ],
        },
      ],
    },
    // ---------------- Zeke's Galaxy: three-dog levels ----------------
    {
      type: 'constellation', name: 'Zeke\'s Rocket', treat: 'meatball', dogs: ['a', 'j', 'z'],
      intro: 'Zeke is here! Red stars are Zeke\'s. Build a rocket with all three dogs.',
      strokes: [
        { closed: true, pts: [[50, 14, 'z'], [61, 30, 'z'], [61, 58, 'a'], [72, 74, 'a'], [58, 68, 'j'], [42, 68, 'j'], [28, 74, 'a'], [39, 58, 'a'], [39, 30, 'z']] },
        { closed: false, pts: [[50, 42, 'j']] },
      ],
    },
    {
      type: 'sling', name: 'Meatball Moon', preview: 2.0, dogs: ['a', 'j', 'z'],
      intro: 'Three treats, three dogs! Zeke wants the meteor meatball at the top.',
      starts: { a: [12, 90], j: [88, 90], z: [50, 90] },
      planets: [{ x: 50, y: 52, r: 11, m: 17000, kind: 'meatball' }],
      rocks: [],
      treats: [{ x: 84, y: 14, owner: 'a', type: 'cheese' }, { x: 16, y: 14, owner: 'j', type: 'ball' }, { x: 50, y: 12, owner: 'z', type: 'meatball' }],
    },
    {
      type: 'lights', name: 'Wake the Pack', n: 4, treat: 'meatball', dogs: ['a', 'j', 'z'],
      intro: 'Zeke is a big dog with a big boop: a whole square! Use all three dogs to wake every star.',
      scramble: [[5, 'z'], [3, 'a'], [14, 'j']],
    },
    {
      type: 'constellation', name: 'Space Kennel', treat: 'meatball', dogs: ['a', 'j', 'z'],
      intro: 'Draw a kennel for the pack, then its door.',
      strokes: [
        { closed: true, pts: [[50, 16, 'z'], [84, 44, 'z'], [72, 44, 'j'], [72, 78, 'j'], [28, 78, 'a'], [28, 44, 'a'], [16, 44, 'z']] },
        { closed: false, pts: [[42, 76, 'z'], [42, 58, 'z'], [58, 58, 'j'], [58, 76, 'j']] },
      ],
    },
    {
      type: 'sling', name: 'Triple Trouble', preview: 1.3, dogs: ['a', 'j', 'z'],
      intro: 'Three planets and some space rocks. Take turns!',
      starts: { a: [10, 90], j: [90, 90], z: [50, 90] },
      planets: [
        { x: 30, y: 30, r: 8, m: 12000, kind: 'purple' },
        { x: 70, y: 30, r: 8, m: 12000, kind: 'cheese' },
        { x: 50, y: 58, r: 9, m: 14000, kind: 'meatball' },
      ],
      rocks: [{ x: 20, y: 62, r: 4 }, { x: 80, y: 62, r: 4 }],
      treats: [{ x: 88, y: 48, owner: 'a', type: 'cheese' }, { x: 12, y: 48, owner: 'j', type: 'ball' }, { x: 50, y: 10, owner: 'z', type: 'meatball' }],
    },
    {
      type: 'constellation', name: 'Pack Star', treat: 'meatball', dogs: ['a', 'j', 'z'], final: true, ending: 'pack',
      intro: 'The last one! Draw a giant star together to reach the Meatball Nebula.',
      strokes: [
        { closed: true, pts: [[50, 14, 'a'], [58, 37, 'j'], [82, 37, 'z'], [63, 52, 'a'], [70, 76, 'j'], [50, 62, 'z'], [30, 76, 'a'], [37, 52, 'j'], [18, 37, 'z'], [42, 37, 'a']] },
      ],
    },
    // ---------------- Secret level: a three-stop tour of London ----------------
    {
      type: 'tour', name: 'London Tour', secret: true, london: true, dogs: ['a', 'j', 'z'], ending: 'sebbie',
      stages: [
        {
          type: 'constellation', name: 'Big Ben', treat: 'crumpet',
          intro: 'Secret level! First stop on the London tour: draw Big Ben in the stars.',
          strokes: [
            { closed: true, pts: [[50, 8, 'a'], [60, 24, 'a'], [60, 62, 'j'], [66, 80, 'j'], [34, 80, 'z'], [40, 62, 'z'], [40, 24, 'a']] },
            { closed: false, pts: [[50, 38, 'j']] },
          ],
        },
        {
          type: 'sling', name: 'London Eye', preview: 1.8,
          intro: 'Next stop: the London Eye! Fly round it to reach the crumpets.',
          starts: { a: [12, 90], j: [88, 90], z: [50, 90] },
          planets: [{ x: 50, y: 46, r: 12, m: 17000, kind: 'eye' }],
          rocks: [{ x: 24, y: 58, r: 4 }, { x: 76, y: 58, r: 4 }],
          treats: [{ x: 86, y: 14, owner: 'a', type: 'crumpet' }, { x: 14, y: 14, owner: 'j', type: 'crumpet' }, { x: 50, y: 8, owner: 'z', type: 'crumpet' }],
        },
        {
          type: 'lights', name: 'Tower Bridge', n: 3, treat: 'crumpet',
          intro: 'Last stop: switch on all the lights of Tower Bridge!',
          scramble: [[4, 'z'], [0, 'a'], [8, 'j']],
        },
      ],
    },
  ];

  // ---------- slingshot physics ----------
  const PHYS = {
    dt: 1 / 120,
    drag: 0.12,      // fraction of speed lost per second
    bounce: 0.6,
    maxT: 7,         // seconds before a flight gives up
    dogR: 4.5,       // collision radius of a dog
    treatR: 5,
    launchK: 3.4,    // speed per unit of pull
    maxPull: 24,
    minPull: 3,
    soft: 25,
  };

  function launchVelocity(pullX, pullY) {
    let d = Math.hypot(pullX, pullY);
    if (d < 1e-6) return { vx: 0, vy: 0 };
    const c = Math.min(d, PHYS.maxPull);
    return { vx: (-pullX / d) * c * PHYS.launchK, vy: (-pullY / d) * c * PHYS.launchK };
  }

  // Advance a body {x,y,vx,vy} one fixed step. Returns 'bump' when it bounced off something.
  function step(b, lvl) {
    const dt = PHYS.dt;
    let ax = 0, ay = 0;
    for (const p of lvl.planets) {
      const dx = p.x - b.x, dy = p.y - b.y;
      const d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1e-6;
      const f = p.m / (d2 + PHYS.soft);
      ax += (f * dx) / d; ay += (f * dy) / d;
    }
    b.vx += ax * dt; b.vy += ay * dt;
    const k = 1 - PHYS.drag * dt;
    b.vx *= k; b.vy *= k;
    b.x += b.vx * dt; b.y += b.vy * dt;
    let bumped = null;
    const bodies = lvl.planets.concat(lvl.rocks || []);
    for (const p of bodies) {
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
      const minD = p.r + PHYS.dogR * 0.7;
      if (d < minD) {
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= (1 + PHYS.bounce) * vn * nx; b.vy -= (1 + PHYS.bounce) * vn * ny; bumped = 'bump'; }
        b.x = p.x + nx * minD; b.y = p.y + ny * minD;
      }
    }
    const r = PHYS.dogR;
    if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * PHYS.bounce; bumped = 'wall'; }
    if (b.x > 100 - r) { b.x = 100 - r; b.vx = -Math.abs(b.vx) * PHYS.bounce; bumped = 'wall'; }
    if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy) * PHYS.bounce; bumped = 'wall'; }
    if (b.y > 100 - r) { b.y = 100 - r; b.vy = -Math.abs(b.vy) * PHYS.bounce; bumped = 'wall'; }
    return bumped;
  }

  // Simulate a full flight. Returns {hit, t, path?}.
  function simulate(lvl, start, pullX, pullY, target, keepPath) {
    const v = launchVelocity(pullX, pullY);
    const b = { x: start[0], y: start[1], vx: v.vx, vy: v.vy };
    const path = keepPath ? [] : null;
    let slow = 0;
    const steps = Math.round(PHYS.maxT / PHYS.dt);
    for (let i = 0; i < steps; i++) {
      step(b, lvl);
      if (path && i % 3 === 0) path.push([b.x, b.y]);
      if (target && Math.hypot(b.x - target.x, b.y - target.y) < PHYS.treatR + PHYS.dogR) return { hit: true, t: i * PHYS.dt, path };
      if (Math.hypot(b.vx, b.vy) < 4) { slow += PHYS.dt; if (slow > 0.6) break; } else slow = 0;
    }
    return { hit: false, path };
  }

  // Search launch pulls that reach this dog's treat. Coarse first, finer if needed.
  function findShots(lvl, owner, fine) {
    const start = lvl.starts[owner];
    const target = lvl.treats.find((t) => t.owner === owner);
    const out = [];
    const angSteps = fine ? 180 : 72;
    const pulls = fine ? [8, 10, 12, 14, 16, 18, 20, 22, 24] : [12, 16, 20, 24];
    for (let ai = 0; ai < angSteps; ai++) {
      const a = (ai / angSteps) * Math.PI * 2;
      for (const p of pulls) {
        const px = Math.cos(a) * p, py = Math.sin(a) * p;
        const r = simulate(lvl, start, px, py, target, false);
        if (r.hit) out.push({ px, py, t: r.t });
      }
    }
    return out;
  }

  const api = { LEVELS, PHYS, launchVelocity, step, simulate, findShots };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DO_LEVELS = api;
})(typeof window !== 'undefined' ? window : globalThis);
