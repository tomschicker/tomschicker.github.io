'use strict';
// Klänge und Musik werden live erzeugt, es gibt keine Audiodateien.
const Snd = {
  on: true, music: true, ctx: null,
  // Safari erlaubt Ton erst nach einem fertigen Tippen (touchend/click). Darum lauscht wake() am Fenster auf jedes Tippen,
  // legt den Ton dort an und weckt ihn auch nach Anrufen, Sperrbildschirm oder App-Wechsel wieder auf.
  wake() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {} // spielt trotz Stummmodus
    if (!this.ctx) this.create(); const c = this.ctx; if (!c) return;
    if (c.state !== 'running') { const p = c.resume(); if (p && p.catch) p.catch(() => {}); const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); }
    if (!navigator.audioSession && navigator.maxTouchPoints > 0) this.keep(); // ältere iPads: stille Tonspur hebt den Stummmodus auf
  },
  keep() { if (!this.el) { const n = 4000, b = new Uint8Array(44 + n), d = new DataView(b.buffer), t = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); }; t(0, 'RIFF'); d.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); t(36, 'data'); d.setUint32(40, n, true); b.fill(128, 44); const a = this.el = document.createElement('audio'); a.src = 'data:audio/wav;base64,' + btoa(String.fromCharCode(...b)); a.loop = true; a.setAttribute('playsinline', ''); } if (this.el.paused) { const p = this.el.play(); if (p && p.catch) p.catch(() => {}); } },
  init() { if (this.ctx && this.ctx.state !== 'running') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } },
  create() { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); this.out = c.createDynamicsCompressor(); this.out.connect(c.destination); this.sfx = c.createGain(); this.sfx.gain.value = this.on ? .8 : 0; this.sfx.connect(this.out); this.mus = c.createGain(); this.mus.gain.value = this.music ? .16 : 0; this.mus.connect(this.out);
    const b = this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.beat = 0; this.next = c.currentTime + .1; setInterval(() => this.sched(), 60); },
  set(k, v) { this[k] = v; if (this.ctx) (k === 'on' ? this.sfx : this.mus).gain.value = v ? (k === 'on' ? .8 : .16) : 0; },
  tone(f0, f1, t, type = 'sine', v = .3, at = 0, bus) { if (!this.ctx) return; const c = this.ctx, s = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + t); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .008); g.gain.exponentialRampToValueAtTime(.001, s + t); o.connect(g).connect(bus || this.sfx); o.start(s); o.stop(s + t + .02); },
  noise(t, f, v = .4, q = .7, type = 'lowpass', at = 0, f1, bus) { if (!this.ctx) return; const c = this.ctx, s = c.currentTime + at, n = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.nb; n.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, s); if (f1) l.frequency.exponentialRampToValueAtTime(f1, s + t); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + t); n.connect(l).connect(g).connect(bus || this.sfx); n.start(s, Math.random() * .5); n.stop(s + t + .02); },
  boom(R) { this.noise(.9, 1600, .9, .5, 'lowpass', 0, 90); this.tone(130, 32, .5 + R * .03, 'sine', .8); this.noise(.5, 3000, .15, 1, 'bandpass', .12, 700); },
  thump() { this.tone(240, 60, .22, 'triangle', .6); this.noise(.12, 1200, .4); }, pop() { this.noise(.09, 2600, .5, 1, 'bandpass'); this.tone(500, 160, .07, 'square', .1); },
  gun(k) { const S = { pistole: [.16, 2600, .7, 260], schrot: [.42, 1500, 1, 150], mg: [.09, 2300, .5, 210], sniper: [.7, 2200, 1, 170], rakete: [.8, 900, .8, 120], karabiner: [.38, 2300, .9, 200], revolver: [.3, 1900, .95, 190], mp: [.07, 2700, .42, 250], sturm: [.1, 2400, .6, 220], gatling: [.06, 2100, .42, 190], panzerb: [1, 1500, 1.1, 110] }[k]; this.noise(S[0], S[1], S[2], .6, 'lowpass', 0, 180); this.tone(S[3], 45, Math.min(.25, S[0]), 'triangle', S[2] * .7); if (k === 'sniper' || k === 'panzerb') { this.noise(1.2, 700, .18, .5, 'lowpass', .12, 120); this.bolt(.42); } if (k === 'schrot') this.bolt(.35); },
  bolt(at = 0) { this.noise(.035, 3800, .28, 2, 'bandpass', at); this.noise(.04, 2600, .3, 2, 'bandpass', at + .11); }, heart() { this.tone(68, 44, .13, 'sine', .55); this.tone(60, 40, .12, 'sine', .35, .17); }, plane() { for (let i = 0; i < 16; i++) this.tone(120 + (i < 8 ? i * 3 : (16 - i) * 3), 104, .2, 'sawtooth', .02 + .1 * Math.sin(i / 15 * 3.14), i * .16); },
  bounce() { this.tone(420, 180, .09, 'triangle', .3); }, clang() { this.tone(900, 840, .5, 'square', .12); this.tone(1370, 1300, .6, 'sine', .25); this.noise(.06, 3000, .3); },
  splash() { this.noise(.7, 900, .6, .8, 'bandpass', 0, 2600); this.noise(.5, 500, .4, .7, 'lowpass', .15); }, step() { this.noise(.05, 700, .09, 1, 'bandpass'); }, jump() { this.tone(260, 520, .13, 'triangle', .2); },
  tick() { this.tone(1000, 900, .04, 'square', .08); }, ui() { this.tone(520, 700, .07, 'triangle', .2); }, blow(t) { this.noise(t, 700, .12, .8, 'bandpass', 0, 1000); },
  heal() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, .25, 'sine', .2, i * .08)); },
  tada() { [[392, 0], [392, .13], [523, .26], [659, .42]].forEach(([f, t]) => { this.tone(f, f, .26, 'square', .08, t); this.tone(f / 2, f / 2, .26, 'triangle', .18, t); }); },
  win() { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { this.tone(f, f, .28, 'square', .1, i * .14); this.tone(f / 2, f / 2, .28, 'triangle', .2, i * .14); }); }, lose() { [392, 370, 349, 294].forEach((f, i) => this.tone(f, f * .97, .4, 'sawtooth', .1, i * .3)); },
  // Eigene kleine Gartenpolka: Bass, Nachschlag, Klarinette
  sched() {
    if (!this.music || !this.ctx || this.ctx.state !== 'running') { if (this.ctx) this.next = this.ctx.currentTime + .1; return; }
    const c = this.ctx, st = .255, R = [146.8, 146.8, 196, 146.8, 110, 110, 146.8, 110, 146.8, 185, 196, 164.8, 220, 220, 146.8, 146.8];
    const M = [[7, -1, 5, 4], [0, 2, 4, -1], [5, 5, 9, 7], [4, -1, 2, -1], [2, 4, 5, 2], [-3, -1, 2, 4], [7, 4, 2, 0], [2, -1, -1, -1], [12, -1, 11, 9], [7, 5, 4, -1], [9, 7, 5, 9], [7, -1, 4, 7], [5, 4, 2, 5], [4, 2, -1, 2], [0, 4, 7, 4], [0, -1, -1, -1]];
    while (this.next < c.currentTime + .2) { const k = this.beat++, bar = (k >> 2) % 16, q = k % 4, at = this.next - c.currentTime, root = R[bar] / 2; if (q === 0) this.tone(root, root * .98, .22, 'triangle', .9, at, this.mus); if (q === 2) this.tone(root * .75, root * .74, .2, 'triangle', .7, at, this.mus); if (q % 2) { for (const m of [2, 2.52, 3]) this.tone(root * m, root * m, .08, 'square', .12, at, this.mus); this.noise(.04, 6000, .2, 1, 'highpass', at, 0, this.mus); }
      const n = M[bar][q]; if (n !== -1 && (k >> 6) % 3 !== 2) { const f = 293.7 * Math.pow(2, n / 12); this.tone(f, f, .2, 'square', .2, at, this.mus); } this.next += st; }
  },
};
for (const t of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(t, () => Snd.wake(), { capture: true, passive: true });
