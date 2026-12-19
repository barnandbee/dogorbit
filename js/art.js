// Dog Orbit — drawing helpers. All sizes here are in canvas pixels.
(function (root) {
  const TAU = Math.PI * 2;
  const COLORS = {
    a: '#ffc23d', aDeep: '#e8970c',
    j: '#5fd3ff', jDeep: '#1c8fd6',
    z: '#ff6b4a', zDeep: '#c43d22',
    s: '#b47cff', sDeep: '#7a3fd1',
    b: '#ff8fc8', bDeep: '#d6509a',
    f: '#7fe36b', fDeep: '#3fa83a',
  };
  // per-dog face placement inside the helmet: image height and vertical offset (head radii)
  const FACE = { alfie: [2.15, 0.02], junie: [2.25, 0.08], zeke: [2.2, 0.08], sebbie: [2.12, 0.04], babyjunie: [2.05, 0.1] };
  const PAW = { alfie: '#b9ab9f', junie: '#3a3a44', zeke: '#c98a4a', sebbie: '#c98a4a', babyjunie: '#3a3a44' };

  const imgs = {};
  function loadImages(list, done) {
    let left = list.length;
    list.forEach(([key, src]) => {
      const im = new Image();
      im.onload = im.onerror = () => { if (--left === 0) done(); };
      im.src = src;
      imgs[key] = im;
    });
  }

  function starPath(ctx, x, y, r, points = 5, inner = 0.48, rot = -Math.PI / 2) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rr = i % 2 ? r * inner : r;
      const a = rot + (i * Math.PI) / points;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }

  function roundStar(ctx, x, y, r, rot) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = r * 0.35;
    starPath(ctx, x, y, r * 0.85, 5, 0.5, rot);
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  function glow(ctx, x, y, r, color, alpha = 1) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---------- background ----------
  let bgCache = null, bgKey = '';
  const farStars = [];
  for (let i = 0; i < 220; i++) farStars.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.3, p: Math.random() * TAU, s: Math.random() * 2 + 0.5 });

  function drawBackground(ctx, W, H, t) {
    const key = W + 'x' + H;
    if (key !== bgKey) {
      bgKey = key;
      bgCache = document.createElement('canvas');
      bgCache.width = Math.max(1, Math.round(W / 2)); bgCache.height = Math.max(1, Math.round(H / 2));
      const b = bgCache.getContext('2d');
      const w = bgCache.width, h = bgCache.height;
      const g = b.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0b0a2a'); g.addColorStop(0.55, '#16113f'); g.addColorStop(1, '#2a0f45');
      b.fillStyle = g; b.fillRect(0, 0, w, h);
      const blobs = [
        [0.2, 0.25, 0.55, 'rgba(120,60,200,0.35)'], [0.85, 0.15, 0.4, 'rgba(40,140,220,0.25)'],
        [0.7, 0.8, 0.6, 'rgba(220,70,160,0.22)'], [0.1, 0.9, 0.45, 'rgba(60,200,200,0.15)'],
      ];
      for (const [bx, by, br, c] of blobs) {
        const rr = br * Math.max(w, h);
        const gg = b.createRadialGradient(bx * w, by * h, 0, bx * w, by * h, rr);
        gg.addColorStop(0, c); gg.addColorStop(1, 'rgba(0,0,0,0)');
        b.fillStyle = gg; b.fillRect(0, 0, w, h);
      }
    }
    ctx.drawImage(bgCache, 0, 0, W, H);
    ctx.save();
    for (const s of farStars) {
      const a = 0.45 + 0.55 * Math.sin(t * s.s + s.p);
      ctx.globalAlpha = Math.max(0.1, a);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- treats ----------
  function drawCheese(ctx, x, y, s, rot = 0) {
    // A wedge of moon cheese, s = half-size
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    glow(ctx, 0, 0, s * 2, 'rgba(255,220,90,0.45)');
    ctx.lineJoin = 'round';
    ctx.lineWidth = s * 0.12;
    ctx.strokeStyle = '#a86b00';
    // side face
    ctx.fillStyle = '#f5b623';
    ctx.beginPath();
    ctx.moveTo(-s, -0.1 * s); ctx.lineTo(s, -0.6 * s); ctx.lineTo(s, 0.45 * s); ctx.lineTo(-s, 0.85 * s); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // top face
    ctx.fillStyle = '#ffd95a';
    ctx.beginPath();
    ctx.moveTo(-s, -0.1 * s); ctx.lineTo(s, -0.6 * s); ctx.lineTo(0.35 * s, -0.95 * s); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // craters
    ctx.fillStyle = '#d99510';
    for (const [cx, cy, cr] of [[-0.4, 0.3, 0.2], [0.35, 0.05, 0.16], [0.55, 0.3, 0.1], [-0.05, 0.5, 0.11], [0.3, -0.62, 0.09]]) {
      ctx.beginPath(); ctx.ellipse(cx * s, cy * s, cr * s, cr * s * 0.8, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawBall(ctx, x, y, r, rot = 0, ring = true) {
    // A tennis ball with a little planetary ring
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    glow(ctx, 0, 0, r * 2.2, 'rgba(210,255,80,0.4)');
    if (ring) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = r * 0.2;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.45, -0.35, Math.PI, TAU); ctx.stroke();
    }
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#f2ff7a'); g.addColorStop(1, '#a8d11a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip();
    ctx.strokeStyle = '#fffdf0'; ctx.lineWidth = r * 0.14;
    ctx.beginPath(); ctx.arc(-r * 1.25, 0, r * 0.9, -1.1, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 1.25, 0, r * 0.9, Math.PI - 1.1, Math.PI + 1.1); ctx.stroke();
    ctx.restore();
    if (ring) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = r * 0.2;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.45, -0.35, 0, Math.PI); ctx.stroke();
    }
    ctx.restore();
  }

  function drawMeatball(ctx, x, y, r, rot = 0, trail = true) {
    // A sizzling meteor meatball with a fiery tail
    ctx.save();
    ctx.translate(x, y);
    glow(ctx, 0, 0, r * 2.3, 'rgba(255,120,40,0.45)');
    if (trail) {
      ctx.save(); ctx.rotate(-0.7);
      const g = ctx.createLinearGradient(0, 0, -r * 3.2, 0);
      g.addColorStop(0, 'rgba(255,230,120,0.9)'); g.addColorStop(0.4, 'rgba(255,120,30,0.7)'); g.addColorStop(1, 'rgba(255,40,0,0)');
      ctx.fillStyle = g;
      const wob = Math.sin(rot * 9) * r * 0.08;
      ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.quadraticCurveTo(-r * 1.8, -r * 0.6 + wob, -r * 3.2, 0); ctx.quadraticCurveTo(-r * 1.8, r * 0.6 - wob, 0, r * 0.9); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#c9773f'); g.addColorStop(0.6, '#8a4520'); g.addColorStop(1, '#5a2810');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU, rr = r * (0.94 + 0.06 * Math.sin(i * 2.7));
      i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(70,30,10,0.55)';
    for (const [a, d, s] of [[0.3, 0.45, 0.16], [2.1, 0.55, 0.13], [3.6, 0.35, 0.15], [5.0, 0.6, 0.11], [1.2, 0.15, 0.1]]) {
      ctx.beginPath(); ctx.arc(Math.cos(a) * d * r, Math.sin(a) * d * r, s * r, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#5bbf4a';
    for (const [a, d] of [[0.9, 0.5], [2.8, 0.6], [4.4, 0.4], [5.7, 0.3]]) {
      ctx.fillRect(Math.cos(a) * d * r, Math.sin(a) * d * r, r * 0.12, r * 0.07);
    }
    ctx.fillStyle = 'rgba(255,220,180,0.55)';
    ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.25, r * 0.13, -0.6, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawCrumpet(ctx, x, y, r, rot = 0) {
    // A buttery crumpet: golden side, holey top, melting butter
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot * 0.3);
    glow(ctx, 0, 0, r * 2, 'rgba(255,200,90,0.4)');
    const ry = r * 0.55, th = r * 0.42;
    ctx.fillStyle = '#c47a2c';
    ctx.beginPath(); ctx.ellipse(0, th / 2, r, ry, 0, 0, Math.PI); ctx.lineTo(-r, -th / 2); ctx.ellipse(0, -th / 2, r, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,60,20,0.35)';
    ctx.beginPath(); ctx.ellipse(0, th / 2, r, ry, 0, 0, Math.PI); ctx.lineTo(-r, th / 2 - th * 0.35); ctx.ellipse(0, th / 2 - th * 0.35, r, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    const g = ctx.createRadialGradient(-r * 0.3, -th / 2 - ry * 0.3, r * 0.1, 0, -th / 2, r);
    g.addColorStop(0, '#ffe3a3'); g.addColorStop(1, '#e8b25e');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -th / 2, r, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(150,90,30,0.55)';
    for (const [hx, hy, hr] of [[-0.55, -0.1, 0.09], [-0.2, -0.35, 0.08], [0.2, -0.3, 0.1], [0.55, -0.05, 0.08], [-0.35, 0.3, 0.08], [0.1, 0.35, 0.09], [0.45, 0.35, 0.07], [-0.05, 0.02, 0.07], [0.7, 0.2, 0.06], [-0.7, 0.2, 0.06]]) {
      ctx.beginPath(); ctx.ellipse(hx * r, -th / 2 + hy * ry, hr * r, hr * r * 0.6, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#fff2a8'; ctx.strokeStyle = '#f2d36b'; ctx.lineWidth = r * 0.04;
    ctx.beginPath(); ctx.moveTo(-r * 0.25, -th / 2 - ry * 0.05); ctx.lineTo(r * 0.12, -th / 2 - ry * 0.35); ctx.lineTo(r * 0.38, -th / 2 - ry * 0.02); ctx.lineTo(r * 0.02, -th / 2 + ry * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawTreat(ctx, type, x, y, size, rot) {
    if (type === 'crumpet') drawCrumpet(ctx, x, y, size * 0.95, rot);
    else if (type === 'meatball') drawMeatball(ctx, x, y, size * 0.8, rot);
    else if (type === 'cheese') drawCheese(ctx, x, y, size, rot);
    else drawBall(ctx, x, y, size * 0.85, rot);
  }

  // ---------- planets & rocks ----------
  function drawPlanet(ctx, x, y, r, kind, t) {
    ctx.save();
    glow(ctx, x, y, r * 1.8, kind === 'purple' ? 'rgba(190,120,255,0.35)' : kind === 'cheese' ? 'rgba(255,210,80,0.3)' : 'rgba(200,255,80,0.3)');
    if (kind === 'meatball') {
      drawMeatball(ctx, x, y, r, t * 0.1, false);
      ctx.restore();
      return;
    }
    if (kind === 'eye') {
      // the London Eye: a slowly turning wheel with pods, on an A-frame leg
      ctx.strokeStyle = '#cfd8e8'; ctx.lineWidth = r * 0.1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - r * 0.55, y + r * 1.35); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.15, y + r * 1.35); ctx.stroke();
      ctx.lineWidth = r * 0.09; ctx.strokeStyle = '#eef3fb';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = r * 0.03; ctx.strokeStyle = 'rgba(220,230,245,0.7)';
      for (let i = 0; i < 16; i++) { const a = t * 0.15 + (i / 16) * TAU; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); }
      for (let i = 0; i < 16; i++) {
        const a = t * 0.15 + (i / 16) * TAU;
        ctx.fillStyle = i % 4 === 0 ? '#ff6fb5' : '#bfe6ff';
        ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08, r * 0.09, r * 0.065, a, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#eef3fb'; ctx.beginPath(); ctx.arc(x, y, r * 0.14, 0, TAU); ctx.fill();
      ctx.restore();
      return;
    }
    if (kind === 'tennis') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = r * 0.12;
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * 0.5, -0.3, Math.PI, TAU); ctx.stroke();
      drawBall(ctx, x, y, r, t * 0.15, false);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = r * 0.12;
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * 0.5, -0.3, 0, Math.PI); ctx.stroke();
    } else if (kind === 'cheese') {
      const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, '#fff0a0'); g.addColorStop(1, '#e0a21c');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(170,110,0,0.55)';
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
      const holes = [[-0.4, -0.2, 0.22], [0.3, 0.35, 0.28], [0.35, -0.45, 0.15], [-0.25, 0.5, 0.14], [0.75, -0.05, 0.12]];
      for (const [hx, hy, hr] of holes) {
        const ox = ((hx + t * 0.04 + 1.5) % 2.2) - 1.1;
        ctx.beginPath(); ctx.arc(x + ox * r, y + hy * r, hr * r, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else {
      const g = ctx.createLinearGradient(x, y - r, x, y + r);
      g.addColorStop(0, '#c59cff'); g.addColorStop(0.35, '#8a5cf0'); g.addColorStop(0.55, '#b07cff'); g.addColorStop(0.8, '#6a3cc8'); g.addColorStop(1, '#4a2496');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.ellipse(x + Math.sin(t * 0.3) * r * 0.3, y - r * 0.15, r * 0.5, r * 0.12, 0, 0, TAU); ctx.fill();
    }
    // shading
    const sh = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r * 1.05);
    sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(10,0,40,0.45)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // A bouncy comet: a jelly-like ball with a sparkly tail. squash (0..1) wobbles it after a bounce.
  function drawComet(ctx, x, y, r, t, squash = 0, seed = 0) {
    ctx.save();
    const ang = Math.PI * 0.85 + Math.sin(t * 0.7 + seed) * 0.12;
    const tx = Math.cos(ang), ty = Math.sin(ang);
    const tail = ctx.createLinearGradient(x, y, x + tx * r * 6, y + ty * r * 6);
    tail.addColorStop(0, 'rgba(120,240,255,0.75)'); tail.addColorStop(1, 'rgba(255,120,220,0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(x - ty * r * 0.9, y + tx * r * 0.9);
    ctx.quadraticCurveTo(x + tx * r * 3 - ty * r * 1.4, y + ty * r * 3 + tx * r * 1.4, x + tx * r * 6.5, y + ty * r * 6.5);
    ctx.quadraticCurveTo(x + tx * r * 3 + ty * r * 1.4, y + ty * r * 3 - tx * r * 1.4, x + ty * r * 0.9, y - tx * r * 0.9);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const f = ((t * 0.9 + i / 5 + seed) % 1);
      ctx.globalAlpha = 1 - f;
      ctx.fillStyle = i % 2 ? '#fff' : '#ffd1f4';
      ctx.beginPath(); ctx.arc(x + tx * r * (1.5 + f * 5) + Math.sin(i * 7 + seed) * r * 0.6, y + ty * r * (1.5 + f * 5) + Math.cos(i * 5) * r * 0.6, r * 0.14, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    glow(ctx, x, y, r * 2.6, 'rgba(120,240,255,0.45)');
    const wob = squash * Math.sin(t * 30);
    ctx.translate(x, y); ctx.scale(1 + wob * 0.25, 1 - wob * 0.25);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#8ff3ff'); g.addColorStop(0.8, '#36b8f0'); g.addColorStop(1, '#ff6fd0');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = r * 0.14;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, -2.4, -1.2); ctx.stroke();
    // springy ring so it reads as "bouncy"
    ctx.strokeStyle = 'rgba(255,111,208,0.9)'; ctx.lineWidth = r * 0.16; ctx.setLineDash([r * 0.35, r * 0.25]);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.25, t * 2, t * 2 + TAU); ctx.stroke();
    ctx.restore();
  }

  function drawRock(ctx, x, y, r, seed) {
    ctx.save();
    ctx.fillStyle = '#7d7891'; ctx.strokeStyle = '#4b4760'; ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const rr = r * (0.82 + 0.18 * Math.sin(seed * 7.3 + i * 2.1));
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5d5872';
    ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.1, r * 0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.3, y + r * 0.3, r * 0.14, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawWormhole(ctx, x, y, r, t, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let i = 6; i >= 1; i--) {
      const rr = (r * i) / 6;
      ctx.strokeStyle = `hsla(${(t * 80 + i * 40) % 360},90%,70%,${0.15 + 0.1 * i / 6})`;
      ctx.lineWidth = r * 0.12;
      ctx.beginPath(); ctx.arc(x, y, rr, t * (i % 2 ? 2 : -2), t * (i % 2 ? 2 : -2) + 4.5); ctx.stroke();
    }
    glow(ctx, x, y, r * 0.8, 'rgba(255,255,255,0.8)');
    ctx.restore();
  }

  // ---------- dogs ----------
  // dog: {id, img, color, cone, conePop?}; r = head radius in px
  function drawDog(ctx, dog, x, y, r, t, opt = {}) {
    const ph = dog.phase || 0;
    const wave = Math.sin(t * 3 + ph);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(dog.tilt || 0);
    const sc = opt.scale || 1;
    ctx.scale(sc, sc);

    if (opt.active) {
      glow(ctx, 0, r * 0.6, r * 3.1, { alfie: 'rgba(255,194,61,0.55)', junie: 'rgba(95,211,255,0.55)', zeke: 'rgba(255,107,74,0.55)', sebbie: 'rgba(180,124,255,0.55)', babyjunie: 'rgba(255,143,200,0.55)', finn: 'rgba(127,227,107,0.55)' }[dog.id]);
    }

    if (dog.id === 'finn') { drawFinn(ctx, dog, r, t, opt); ctx.restore(); return; }

    const furPaw = PAW[dog.id] || '#888';
    const suit = '#f4f6fb', suitLine = '#9aa3b8';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // jetpack + flame
    ctx.fillStyle = '#8d99ae'; ctx.strokeStyle = '#5c667a'; ctx.lineWidth = r * 0.06;
    roundRect(ctx, -r * 0.72, r * 0.75, r * 1.44, r * 1.15, r * 0.25); ctx.fill(); ctx.stroke();
    if (opt.thrust) {
      const fl = 0.7 + 0.3 * Math.sin(t * 40);
      for (const s of [-1, 1]) {
        const fx = s * r * 0.45, fy = r * 1.9;
        const g = ctx.createLinearGradient(fx, fy, fx, fy + r * 1.1 * fl);
        g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ff9f1c'); g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(fx - r * 0.16, fy); ctx.lineTo(fx + r * 0.16, fy); ctx.lineTo(fx, fy + r * 1.1 * fl); ctx.closePath(); ctx.fill();
      }
    }

    // legs
    for (const s of [-1, 1]) {
      const kick = Math.sin(t * 2.4 + ph + s) * r * 0.08;
      ctx.strokeStyle = suitLine; ctx.lineWidth = r * 0.42;
      ctx.beginPath(); ctx.moveTo(s * r * 0.3, r * 1.8); ctx.lineTo(s * r * 0.36 + kick, r * 2.35); ctx.stroke();
      ctx.strokeStyle = suit; ctx.lineWidth = r * 0.32;
      ctx.beginPath(); ctx.moveTo(s * r * 0.3, r * 1.8); ctx.lineTo(s * r * 0.36 + kick, r * 2.35); ctx.stroke();
      if (dog.id === 'alfie' && s === 1 && !dog.healed) {
        ctx.strokeStyle = '#7ee08a'; ctx.lineWidth = r * 0.36;
        ctx.beginPath(); ctx.moveTo(s * r * 0.33, r * 2.0); ctx.lineTo(s * r * 0.35 + kick * 0.8, r * 2.25); ctx.stroke();
        ctx.strokeStyle = '#4fb85e'; ctx.lineWidth = r * 0.05;
        ctx.beginPath(); ctx.moveTo(s * r * 0.17, r * 2.08); ctx.lineTo(s * r * 0.5, r * 2.08); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * r * 0.18, r * 2.18); ctx.lineTo(s * r * 0.52, r * 2.18); ctx.stroke();
      }
      ctx.fillStyle = furPaw;
      ctx.beginPath(); ctx.ellipse(s * r * 0.37 + kick, r * 2.45, r * 0.22, r * 0.17, 0, 0, TAU); ctx.fill();
    }
    // arms
    for (const s of [-1, 1]) {
      const swing = (s === 1 ? wave : -wave) * 0.25;
      const ex = s * r * (1.1 + 0.05 * swing), ey = r * (1.55 - swing);
      ctx.strokeStyle = suitLine; ctx.lineWidth = r * 0.38;
      ctx.beginPath(); ctx.moveTo(s * r * 0.6, r * 1.15); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = suit; ctx.lineWidth = r * 0.28;
      ctx.beginPath(); ctx.moveTo(s * r * 0.6, r * 1.15); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = furPaw;
      ctx.beginPath(); ctx.arc(ex, ey, r * 0.19, 0, TAU); ctx.fill();
    }
    // torso
    ctx.fillStyle = suit; ctx.strokeStyle = suitLine; ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.ellipse(0, r * 1.38, r * 0.72, r * 0.66, 0, 0, TAU); ctx.fill(); ctx.stroke();
    // badge
    ctx.fillStyle = dog.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.05;
    ctx.beginPath(); ctx.arc(-r * 0.25, r * 1.35, r * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    starPath(ctx, -r * 0.25, r * 1.35, r * 0.12); ctx.fill();
    // belt stripe
    ctx.strokeStyle = dog.color; ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.ellipse(0, r * 1.38, r * 0.7, r * 0.2, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    // collar ring
    ctx.fillStyle = '#c9d1e0'; ctx.strokeStyle = '#8d99ae'; ctx.lineWidth = r * 0.05;
    ctx.beginPath(); ctx.ellipse(0, r * 0.92, r * 0.78, r * 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();

    // Alfie's cone (drawn over the body, translucent, like the real one)
    if (dog.cone) {
      const cp = dog.conePop; // {x,y,rot,scale} offset when popping
      ctx.save();
      if (cp) { ctx.translate(cp.x * r, cp.y * r); ctx.rotate(cp.rot); ctx.scale(cp.s, cp.s); ctx.globalAlpha = cp.a; }
      drawCone(ctx, r);
      ctx.restore();
    }

    // face
    const im = imgs[dog.id];
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, r * 1.06, 0, TAU); ctx.clip();
    ctx.fillStyle = 'rgba(150,200,255,0.18)'; ctx.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
    if (im && im.complete && im.naturalWidth) {
      const fc = FACE[dog.id] || [2.2, 0];
      const h = r * fc[0];
      const w = h * (im.naturalWidth / im.naturalHeight);
      const bob = opt.chomp ? Math.sin(t * 30) * r * 0.05 : 0;
      ctx.drawImage(im, -w / 2, -h / 2 + r * fc[1] + bob, w, h);
    }
    ctx.restore();
    // helmet glass
    const hg = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.2, 0, 0, r * 1.15);
    hg.addColorStop(0, 'rgba(255,255,255,0.05)'); hg.addColorStop(0.8, 'rgba(170,220,255,0.08)'); hg.addColorStop(1, 'rgba(170,220,255,0.4)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = r * 0.08; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.92, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(r * 0.55, -r * 0.62, r * 0.07, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Mr Finn Boffington is a whole plush rectangle, so he floats inside a glass space bubble
  // instead of wearing a suit. Same footprint as a dog: roughly -1.2r..2.5r tall.
  function drawFinn(ctx, dog, r, t, opt) {
    const cy = r * 0.65, R = r * 1.85;
    // jetpack flame under the bubble
    if (opt.thrust) {
      const fl = 0.7 + 0.3 * Math.sin(t * 40);
      for (const s of [-1, 1]) {
        const fx = s * r * 0.4, fy = cy + R * 0.96;
        const g = ctx.createLinearGradient(fx, fy, fx, fy + r * 1.1 * fl);
        g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ff9f1c'); g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(fx - r * 0.16, fy); ctx.lineTo(fx + r * 0.16, fy); ctx.lineTo(fx, fy + r * 1.1 * fl); ctx.closePath(); ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(150,200,255,0.16)';
    ctx.beginPath(); ctx.arc(0, cy, R, 0, TAU); ctx.fill();
    const im = imgs.finn;
    if (im && im.complete && im.naturalWidth) {
      const h = R * 1.62, w = h * (im.naturalWidth / im.naturalHeight);
      const bob = opt.chomp ? Math.sin(t * 30) * r * 0.06 : 0;
      ctx.save();
      ctx.translate(0, cy + bob);
      ctx.rotate(Math.sin(t * 2.2 + (dog.phase || 0)) * 0.07);
      ctx.drawImage(im, -w / 2, -h / 2 + R * 0.04, w, h);
      ctx.restore();
    }
    const hg = ctx.createRadialGradient(-R * 0.3, cy - R * 0.35, R * 0.2, 0, cy, R * 1.05);
    hg.addColorStop(0, 'rgba(255,255,255,0.04)'); hg.addColorStop(0.8, 'rgba(170,220,255,0.07)'); hg.addColorStop(1, 'rgba(170,220,255,0.38)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, cy, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = r * 0.08; ctx.stroke();
    ctx.strokeStyle = dog.color; ctx.lineWidth = r * 0.12;
    ctx.beginPath(); ctx.arc(0, cy, R * 1.02, Math.PI * 0.3, Math.PI * 0.7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.arc(0, cy, R * 0.88, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(R * 0.5, cy - R * 0.6, r * 0.08, 0, TAU); ctx.fill();
  }

  // Alfie's cone: a translucent truncated cone, collar at the neck, wide rim facing out.
  // rim and collar ellipses [cx, cy, rx, ry], in head-radius units.
  // Seen from a little below, so the tapering outer wall shows under the rim.
  const CONE = { rim: [0, -0.5, 2.0, 1.22], neck: [0, 1.02, 0.72, 0.22] };
  function ellPts(e, r, n, off = 0) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU;
      out.push([(e[0] + Math.cos(a) * e[2]) * r, (e[1] + Math.sin(a) * e[3]) * r]);
    }
    return out;
  }
  function hull(pts) {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function ellPath(ctx, e, r) { ctx.beginPath(); ctx.ellipse(e[0] * r, e[1] * r, e[2] * r, e[3] * r, 0, 0, TAU); }
  function drawCone(ctx, r) {
    const rim = CONE.rim, neck = CONE.neck;
    // outer wall (convex hull of rim + collar)
    const h = hull(ellPts(rim, r, 48).concat(ellPts(neck, r, 24)));
    ctx.beginPath(); h.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
    const wg = ctx.createLinearGradient(-rim[2] * r, 0, rim[2] * r, 0);
    wg.addColorStop(0, 'rgba(165,180,205,0.85)'); wg.addColorStop(0.35, 'rgba(235,242,250,0.7)'); wg.addColorStop(0.6, 'rgba(250,252,255,0.62)'); wg.addColorStop(1, 'rgba(150,165,195,0.85)');
    ctx.fillStyle = wg; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = r * 0.05; ctx.stroke();
    // inside of the cone, seen through the rim: darker towards the neck
    ellPath(ctx, rim, r);
    const ig = ctx.createRadialGradient(neck[0] * r, neck[1] * r * 0.6, r * 0.6, rim[0] * r, rim[1] * r, Math.max(rim[2], rim[3]) * r);
    ig.addColorStop(0, 'rgba(120,135,165,0.55)'); ig.addColorStop(0.7, 'rgba(215,225,240,0.45)'); ig.addColorStop(1, 'rgba(250,252,255,0.6)');
    ctx.fillStyle = ig; ctx.fill();
    // ribs running from collar to rim
    ctx.save();
    ctx.beginPath(); h.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.clip();
    const N = 16, rp = ellPts(rim, r, N, 0.1), np = ellPts(neck, r, N, 0.1);
    for (let i = 0; i < N; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,0.45)' : 'rgba(120,135,165,0.35)';
      ctx.lineWidth = r * (i % 2 ? 0.05 : 0.035);
      ctx.beginPath(); ctx.moveTo(np[i][0], np[i][1]); ctx.lineTo(rp[i][0], rp[i][1]); ctx.stroke();
    }
    ctx.restore();
    // rolled rim
    ellPath(ctx, rim, r);
    ctx.strokeStyle = 'rgba(140,155,185,0.6)'; ctx.lineWidth = r * 0.22; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = r * 0.12; ctx.stroke();
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,1)'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(rim[0] * r, rim[1] * r, rim[2] * r, rim[3] * r, 0, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    ctx.restore();
    // collar edge with snap tabs
    ellPath(ctx, neck, r); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = r * 0.08; ctx.stroke();
    ctx.fillStyle = 'rgba(200,210,228,0.95)';
    for (const a of [0.55, 1.1, 2.05, 2.6]) {
      ctx.beginPath(); ctx.arc((neck[0] + Math.cos(a) * neck[2]) * r, (neck[1] + Math.sin(a) * neck[3]) * r, r * 0.07, 0, TAU); ctx.fill();
    }
    // the little label, on the outer wall
    const lx = (rim[0] + rim[2] * 0.55) * r, ly = (rim[1] + rim[3] * 0.62) * r;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(-0.35);
    ctx.fillStyle = '#fff'; ctx.fillRect(-r * 0.3, -r * 0.16, r * 0.6, r * 0.32);
    ctx.fillStyle = '#3a6ea5'; ctx.fillRect(r * 0.1, -r * 0.16, r * 0.2, r * 0.32);
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.05, r * 0.05, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---------- London ----------
  // A night skyline along the bottom of the play area, with the Thames below it.
  function drawLondon(ctx, x0, yBase, w, t) {
    const u = w / 100;
    ctx.save();
    ctx.fillStyle = 'rgba(12,10,40,0.85)';
    ctx.beginPath(); ctx.moveTo(x0, yBase);
    const line = [
      [0, -6], [4, -6], [4, -10], [7, -10], [7, -6],                          // houses
      [9, -6], [9, -24], [8.4, -24], [10, -31], [11.6, -24], [11, -24], [11, -6], // Big Ben
      [14, -6], [14, -12], [20, -12], [20, -6],                                   // Parliament
      [33, -6], [33, -9], [36, -9], [36, -14], [38, -18], [40, -14], [40, -9], [43, -9], [43, -6], // St Paul's
      [50, -6], [50, -10], [52, -10], [52, -6],
      [58, -6], [58, -11], [60, -11], [60, -16], [62, -16], [62, -11], [64, -11], [64, -6], // Tower Bridge left tower
      [70, -6], [70, -11], [72, -11], [72, -16], [74, -16], [74, -11], [76, -11], [76, -6], // right tower
      [82, -6], [86, -34], [90, -6],                                              // the Shard
      [95, -6], [95, -9], [100, -9], [100, 0],
    ];
    for (const [lx, ly] of line) ctx.lineTo(x0 + lx * u, yBase + ly * u);
    ctx.lineTo(x0, yBase); ctx.closePath(); ctx.fill();
    // St Paul's dome
    ctx.beginPath(); ctx.arc(x0 + 38 * u, yBase - 13 * u, 3 * u, Math.PI, TAU); ctx.fill();
    // Tower Bridge walkways
    ctx.fillRect(x0 + 62 * u, yBase - 14.5 * u, 8 * u, 1.2 * u);
    ctx.fillRect(x0 + 52 * u, yBase - 7 * u, 30 * u, 1.2 * u);
    // Big Ben clock
    ctx.fillStyle = 'rgba(255,236,160,0.95)';
    ctx.beginPath(); ctx.arc(x0 + 10 * u, yBase - 21 * u, 0.9 * u, 0, TAU); ctx.fill();
    // twinkling windows
    for (let i = 0; i < 40; i++) {
      const wx = (i * 37.7) % 100, wy = 2 + ((i * 13.3) % 7);
      if (Math.sin(t * 0.7 + i * 3.1) > 0.2) {
        ctx.fillStyle = 'rgba(255,220,130,0.8)';
        ctx.fillRect(x0 + wx * u, yBase - wy * u, 0.5 * u, 0.6 * u);
      }
    }
    // the Thames
    const g = ctx.createLinearGradient(0, yBase, 0, yBase + 8 * u);
    g.addColorStop(0, 'rgba(40,60,140,0.6)'); g.addColorStop(1, 'rgba(20,20,70,0)');
    ctx.fillStyle = g; ctx.fillRect(x0, yBase, w, 8 * u);
    ctx.strokeStyle = 'rgba(255,220,130,0.35)'; ctx.lineWidth = 0.3 * u;
    for (let i = 0; i < 6; i++) {
      const rx = x0 + ((i * 17 + t * 3) % 100) * u, ry = yBase + (1.5 + (i % 3) * 1.8) * u;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 4 * u, ry); ctx.stroke();
    }
    ctx.restore();
  }

  // A London Underground train carriage, s = length
  function drawTube(ctx, x, y, s) {
    const h = s * 0.3;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = '#e9edf3'; roundRect(ctx, -s / 2, -h / 2, s, h, h * 0.25); ctx.fill();
    ctx.fillStyle = '#d7262e'; roundRect(ctx, s / 2 - s * 0.14, -h / 2, s * 0.14, h, h * 0.25); ctx.fill();
    ctx.fillRect(-s / 2, h * 0.18, s, h * 0.14);
    ctx.fillStyle = '#1f4aa8'; ctx.fillRect(-s / 2, h * 0.32, s - s * 0.14, h * 0.1);
    ctx.fillStyle = '#2b3550';
    for (let i = 0; i < 5; i++) roundRect(ctx, -s / 2 + s * (0.05 + i * 0.16), -h * 0.32, s * 0.1, h * 0.36, h * 0.06), ctx.fill();
    ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(s / 2 - s * 0.04, h * 0.05, h * 0.07, 0, TAU); ctx.fill();
    // roundel
    const rx = -s * 0.1, ry = -h * 0.42;
    ctx.strokeStyle = '#d7262e'; ctx.lineWidth = h * 0.09;
    ctx.beginPath(); ctx.arc(rx, ry, h * 0.17, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#1f4aa8'; ctx.fillRect(rx - h * 0.28, ry - h * 0.05, h * 0.56, h * 0.1);
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(-s * 0.32, h / 2, h * 0.1, 0, TAU); ctx.arc(s * 0.3, h / 2, h * 0.1, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  function drawBubble(ctx, x, y, text, size, color = '#fff') {
    ctx.save();
    ctx.font = `700 ${size}px "Baloo 2", "Trebuchet MS", system-ui, sans-serif`;
    const w = ctx.measureText(text).width + size * 1.2, h = size * 1.7;
    let bx = x - w / 2;
    const W = ctx.canvas.width / (ctx.getTransform().a || 1);
    bx = Math.max(6, Math.min(W - w - 6, bx));
    const by = y - h - size * 0.6;
    ctx.fillStyle = color; ctx.strokeStyle = '#1b1446'; ctx.lineWidth = size * 0.12;
    roundRect(ctx, bx, by, w, h, h / 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - size * 0.4, by + h - 1); ctx.lineTo(x, by + h + size * 0.55); ctx.lineTo(x + size * 0.3, by + h - 1);
    ctx.fill();
    ctx.fillStyle = '#1b1446'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + w / 2, by + h / 2 + size * 0.05);
    ctx.restore();
  }

  root.ART = { COLORS, imgs, loadImages, starPath, roundStar, glow, drawBackground, drawCheese, drawBall, drawMeatball, drawCrumpet, drawLondon, drawTube, drawComet, drawTreat, drawPlanet, drawRock, drawWormhole, drawDog, drawBubble, roundRect, TAU };
})(window);
