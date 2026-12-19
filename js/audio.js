// Dog Orbit — synthesised sound: bleeps, barks, chomps and a gentle space music loop.
(function (root) {
  const PENTA = [0, 2, 4, 7, 9];
  const S = {
    ctx: null, master: null, sfx: null, music: null, muted: false, timer: null, step: 0, nextT: 0,

    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
      this.music = this.ctx.createGain(); this.music.gain.value = 0.16; this.music.connect(this.master);
      this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.startMusic();
    },

    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
    },

    tone(freq, dur, type = 'sine', vol = 0.25, when = 0, slideTo = null, dest = null) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + when;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest || this.sfx);
      o.start(t); o.stop(t + dur + 0.05);
    },

    noise(dur, freq, q = 1, vol = 0.3, when = 0, type = 'bandpass') {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + when;
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.sfx);
      src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
    },

    note(n) { const o = Math.floor(n / 5); return 523.25 * Math.pow(2, (PENTA[((n % 5) + 5) % 5] + 12 * o) / 12); },

    bleep(n = 0) { this.tone(this.note(n), 0.18, 'triangle', 0.22); this.tone(this.note(n) * 2, 0.12, 'sine', 0.06, 0.02); },
    boop() { this.tone(330, 0.12, 'sine', 0.2, 0, 220); },
    sparkle() { [0, 2, 4, 7].forEach((n, i) => this.tone(this.note(n + 5), 0.25, 'sine', 0.1, i * 0.05)); },
    whoosh() { this.noise(0.45, 600, 0.7, 0.25); this.tone(200, 0.4, 'sine', 0.08, 0, 600); },
    bump() { this.tone(160, 0.15, 'square', 0.08, 0, 90); },
    pop() { this.tone(500, 0.1, 'square', 0.12, 0, 1400); this.noise(0.12, 3000, 1, 0.25); },

    woof(dog) {
      if (!this.ctx) return;
      if (dog === 'finn') { // not a dog: a happy boingy "hoo-hoo!"
        this.tone(260, 0.16, 'sine', 0.3, 0, 620);
        this.tone(420, 0.2, 'triangle', 0.25, 0.17, 880);
        return;
      }
      const base = { alfie: 340, junie: 470, zeke: 230, sebbie: 400, babyjunie: 680 }[dog] || 340;
      for (let k = 0; k < 2; k++) {
        const t = this.ctx.currentTime + k * 0.2;
        const o = this.ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(base * 1.4, t);
        o.frequency.exponentialRampToValueAtTime(base * 0.55, t + 0.13);
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = base * 2.6; f.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(f); f.connect(g); g.connect(this.sfx);
        o.start(t); o.stop(t + 0.2);
        this.noise(0.08, base * 4, 2, 0.12, k * 0.2);
      }
    },

    chomp() { for (let i = 0; i < 3; i++) { this.noise(0.07, 900, 1.5, 0.35, i * 0.11, 'lowpass'); this.tone(140, 0.06, 'square', 0.05, i * 0.11, 90); } },
    win() { [0, 2, 4, 5, 7, 10].forEach((n, i) => this.tone(this.note(n), 0.3, 'triangle', 0.18, i * 0.09)); },
    fanfare() { [0, 4, 7, 10, 7, 10, 12].forEach((n, i) => { this.tone(this.note(n), 0.4, 'triangle', 0.2, i * 0.14); this.tone(this.note(n) / 2, 0.4, 'sine', 0.1, i * 0.14); }); },
    nope() { this.tone(260, 0.1, 'sine', 0.15); this.tone(220, 0.15, 'sine', 0.15, 0.1); },

    startMusic() {
      if (this.timer) return;
      const chords = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]]; // C Am F G in semitones from C
      const tempo = 0.24;
      this.nextT = this.ctx.currentTime + 0.1;
      this.timer = setInterval(() => {
        if (!this.ctx) return;
        while (this.nextT < this.ctx.currentTime + 0.3) {
          const bar = Math.floor(this.step / 8) % 4, s = this.step % 8;
          const ch = chords[bar];
          const semi = ch[[0, 1, 2, 1, 0, 2, 1, 2][s]] + (s >= 4 ? 12 : 0);
          const f = 392 * Math.pow(2, semi / 12);
          this.musicNote(f, tempo * 1.6, 'triangle', 0.35, this.nextT);
          if (s === 0) this.musicNote(98 * Math.pow(2, ch[0] / 12), tempo * 7, 'sine', 0.5, this.nextT);
          if (s === 0 && bar === 0 && Math.floor(this.step / 32) % 2 === 1) this.musicNote(1568, tempo * 4, 'sine', 0.12, this.nextT + tempo * 2);
          this.nextT += tempo; this.step++;
        }
      }, 80);
    },

    musicNote(freq, dur, type, vol, t) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.music); o.start(t); o.stop(t + dur + 0.05);
    },
  };
  root.SOUND = S;
})(window);
