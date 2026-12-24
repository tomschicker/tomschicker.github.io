'use strict';
// Zwischenszenen vor und nach jeder Partie. Die Texte stehen in lines.js
// wer: a/b = Sprecher der Vereine, a2/b2 = Kollegen, s = Platzwart, t = Titel. Nach der Partie ist a immer der Gewinner.
// Aktionen: hop, laugh, shake, faint, up, run, enter, crate, boom, soot, splash, zep, prop=… ; mit "b:hop" für jemand anderen


const SCENE_PROPS = {
  radies(b) { b.add(GEO.sph, '#d8274e', [0, .25, 0], [.36, .4, .36]); b.add(GEO.cone, '#fff4f4', [0, -.22, 0], [.1, .4, .1], [Math.PI, 0, 0]); for (let i = -1; i < 2; i++) b.add(GEO.sph, '#5fae35', [i * .2, .85, 0], [.13, .36, .05], [0, 0, i * -.45]); },
  kuchen(b) { b.add(GEO.cyl, '#ffffff', [0, 0, 0], [.62, .05, .62]); b.add(GEO.cyl, '#d8a05a', [0, .16, 0], [.5, .28, .5]); b.add(GEO.cyl, '#fff4e4', [0, .33, 0], [.52, .1, .52]); for (let i = 0; i < 7; i++) b.add(GEO.sph, '#e5392a', [Math.sin(i * .9) * .36, .43, Math.cos(i * .9) * .36], .09); b.add(GEO.cyl, '#8fd3ff', [0, .52, 0], [.035, .3, .035]); b.add(GEO.lo, '#ffc629', [0, .72, 0], [.05, .09, .05], [0, 0, 0], 0); },
  kanne(b) { const g = '#f0b429', l = '#ffd95c'; b.add(GEO.cyl, g, [0, .35, 0], [.42, .7, .36]); b.add(GEO.tor, l, [0, .7, 0], [.42, .36, .2], [H, 0, 0]); b.add(GEO.cyl, g, [.62, .48, 0], [.07, .78, .07], [0, 0, -.9]); b.add(GEO.cone, l, [.95, .72, 0], [.17, .2, .17], [0, 0, 2.2]); b.add(GEO.tor, l, [-.3, .62, 0], [.34, .36, .2]); b.add(GEO.sph, '#fff6d0', [.12, .42, .35], [.12, .14, .03], [0, 0, 0], 0); },
  plan(b) { b.add(GEO.box, '#f6ecd2', [0, .35, 0], [1.3, .9, .04]); b.add(GEO.cyl, '#8d5a2b', [0, .82, 0], [.045, 1.45, .045], [0, 0, H]); b.add(GEO.cyl, '#8d5a2b', [0, -.12, 0], [.045, 1.45, .045], [0, 0, H]); b.add(GEO.thin, '#e5392a', [-.3, .42, .04], [.18, .18, .1]); b.add(GEO.box, '#2f7de1', [.2, .4, .04], [.5, .05, .02], [0, 0, .5], 0); for (const s of [-1, 1]) b.add(GEO.box, '#e5392a', [.38, .24, .04], [.26, .05, .02], [0, 0, s * .78], 0); },
};

const Scene = {
  on: false,
  // Ebene Stelle suchen, an der niemand im Weg steht
  spot() {
    let best = null; for (let k = 0; k < 260; k++) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 34 * K, x = Math.sin(a) * d, z = Math.cos(a) * d, y = World.heightAt(x, z); if (y < World.water + 1.3) continue; let v = 0;
      for (let i = 0; i < 12; i++) for (const R of [2.5, 5.5]) { const h = World.heightAt(x + Math.sin(i * .5236) * R, z + Math.cos(i * .5236) * R); v += Math.abs(h - y) * (R < 3 ? 1.6 : .7) + (h < World.water + .5 ? 6 : 0); }
      for (const p of World.props) { const q = Math.hypot(p.x - x, p.z - z); if (q < 9) v += (9 - q) * 3; } for (const u of G.units) if (u.alive) { const q = Math.hypot(u.x - x, u.z - z); if (q < 9) v += (9 - q) * 5; } for (const c of G.crates) if (Math.hypot(c.x - x, c.z - z) < 5) v += 9;
      if (!best || v < best.v) best = { x, z, y, v };
    } return best || { x: 0, z: 0, y: World.heightAt(0, 0) };
  },
  play(lines, A, B, done) {
    if (G.noScene) { done(); return; }
    const P = this.p = this.spot(), T = (t, lead) => { const L = t.units.filter(u => u.alive), l = L.length ? L : t.units; return [l[0], l[1] || t.units.find(u => u !== l[0]) || l[0]]; }, a = T(A), b = T(B);
    this.done = done; this.lines = lines; this.i = -1; this.on = true; this.act = {}; this.extra = []; this.t = 0; this.side = 1; G.phase = 'scene'; G.cam.map = false; G.cam.mode = 'scene';
    // Blickwinkel mit freier Sicht wählen
    let bw = 1e9; for (let i = 0; i < 12; i++) { const w = i * .5236, h = World.heightAt(P.x + Math.sin(w) * 11, P.z + Math.cos(w) * 11), c = Math.max(0, h - P.y) * 3 + World.props.filter(q => { const dx = q.x - P.x, dz = q.z - P.z, f = dx * Math.sin(w) + dz * Math.cos(w); return f > 0 && f < 13 && Math.abs(dx * Math.cos(w) - dz * Math.sin(w)) < 4; }).length * 4; if (c < bw) { bw = c; this.w = w; } }
    const add = (k, sp, name, right, back, team) => { const m = sp === 'wart' ? makeWart() : sp === 'general' ? makeGeneral() : makeCritter(sp, TEAMS[sp].col), q = this.at(right, back); World.group.add(m); const face = this.w + (right < 0 ? .95 : right > 0 ? -.95 : 0); this.act[k] = { k, m, sp, name, x: q.x, z: q.z, right, back, yaw: face, face, y: 0, hop: 0, laugh: 0, shake: 0, fall: 0, down: 0, sq: 0, off: 0, soot: 0 }; m.rotation.y = face; };
    add('a', a[0].sp, a[0].name, -1.7, 0); add('a2', a[1].sp, a[1] === a[0] ? NAMES[a[0].sp][5] : a[1].name, -3.4, -.9); add('b', b[0].sp, b[0].name, 1.7, 0); add('b2', b[1].sp, b[1] === b[0] ? NAMES[b[0].sp][5] : b[1].name, 3.4, -.9);
    if (lines.some(l => l[0] === 's' || /s:/.test(l[2] || ''))) { add('s', 'wart', 'Platzwart Schleich', 0, -1.5); if (lines.some(l => l[0] === 's' && /enter/.test(l[2] || ''))) this.act.s.off = 9; }
    const G1 = lines.findIndex(l => l[0] === 'g' || /g:/.test(l[2] || '')); if (G1 >= 0) add('g', 'general', 'General von Hinten', 0, .7);
    Snd.tada(); UI.scene(true); this.next();
  },
  at(right, back) { const s = Math.sin(this.w), c = Math.cos(this.w); return { x: this.p.x + c * right + s * back, z: this.p.z - s * right + c * back }; },
  next() {
    if (!this.on) return; const l = this.lines[++this.i]; if (!l) { this.end(); return; } this.t = 0; this.n = 0; this.cutTo(l);
    if (l[0] === 't') { UI.sceneLine(null, l[1], l[2]); this.len = 0; this.hold = 2.3; return; }
    const A = this.act[l[0]]; for (const s of (l[2] || '').split(' ').filter(Boolean)) { const [w, x] = s.includes(':') ? s.split(':') : [l[0], s]; this.do(this.act[w] || this.act.a, x); }
    this.len = l[1].length; this.hold = l[1] ? 1.5 + l[1].length * .024 : 1.7; UI.sceneLine(A || null, A ? A.name : '', '', !l[1]);
  },
  do(A, x) {
    if (x === 'hop') A.hop = 1.5; else if (x === 'laugh') A.laugh = 1.8; else if (x === 'shake') A.shake = 1; else if (x === 'faint') { A.down = 1; Snd.tone(500, 90, .5, 'triangle', .25); } else if (x === 'up') A.down = 0; else if (x === 'run') A.run = 1; else if (x === 'enter') A.enter = true; else if (x === 'soot') A.soot = 3;
    else if (x === 'zep') { if (G.zep) World.group.remove(G.zep.m); const m = makeZeppelin(), dx = Math.cos(this.w), dz = -Math.sin(this.w); m.rotation.y = Math.atan2(dx, dz); World.group.add(m); G.zep = { m, dx, dz, x: this.p.x - dx * 30 - dz * -14, z: this.p.z - dz * 30 + dx * -14, y: this.p.y + 21, s: 0, left: 0, next: 0, show: false }; }
    else if (x === 'boom') { const q = this.at(2.2, -2.6), y = World.heightAt(q.x, q.z); FX.boom(q.x, y + .8, q.z, 4.5, World.map.earth); Snd.boom(5); G.shake = .7; for (const k in this.act) this.act[k].hop = Math.max(this.act[k].hop, .5); }
    else if (x === 'splash') { const y = World.heightAt(A.x, A.z); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28; FX.add(A.x, y + 1.9, A.z, Math.sin(a) * 2.5, 2 + Math.random() * 4, Math.cos(a) * 2.5, .1 + Math.random() * .16, 1, '#bfeaff', 14); } Snd.splash(); A.shake = 1; }
    else if (x === 'crate') { const m = makeCrate('geraet'); World.group.add(m); this.extra.push({ m, A, y: 9, v: 0 }); }
    else if (x.startsWith('prop=')) { const b = new Builder(); SCENE_PROPS[x.slice(5)](b); if (A.item) A.m.remove(A.item); const m = A.item = b.mesh(MAT2); m.scale.setScalar(A.sp === 'wart' ? .9 : .72); m.position.set(0, A.sp === 'wart' ? 1.8 : A.sp === 'general' ? .75 : .52, A.sp === 'wart' ? .1 : A.sp === 'general' ? 1 : .85); A.m.add(m); Snd.heal(); }
  },
  tap() { if (!this.on || this.t < .15) return; if (this.n < this.len) { this.n = this.len; UI.sceneText(this.lines[this.i][1]); this.t = Math.max(this.t, .3); } else this.next(); },
  end() { if (!this.on) return; this.on = false; for (const k in this.act) World.group.remove(this.act[k].m); for (const e of this.extra) World.group.remove(e.m); if (G.zep) { World.group.remove(G.zep.m); G.zep = null; } UI.scene(false); const d = this.done; this.done = null; d(); },
  step(dt) {
    if (!this.on) return; this.t += dt; const l = this.lines[this.i];
    if (this.n < this.len) { const o = this.n | 0; this.n = UI.calm ? this.len : Math.min(this.len, this.n + dt * (l[0] === 's' ? 19 : 38)); if ((this.n | 0) !== o) UI.sceneText(l[1].slice(0, this.n)); if (this.n >= this.len) this.t = 0; } else if (this.t > this.hold && !this.extra.some(e => !e.hit)) { this.next(); return; }
    const talk = this.n < this.len ? l[0] : '';
    for (const k in this.act) { const A = this.act[k], m = A.m, T = G.clock * 1.0 + A.right, d = m.userData; for (const q of ['hop', 'laugh', 'shake', 'soot', 'sq']) A[q] = Math.max(0, A[q] - dt * (q === 'sq' ? 1.6 : 1)); A.fall += (A.down - A.fall) * Math.min(1, dt * 7); if (A.enter) A.off = Math.max(0, A.off - dt * 2.6); if (A.run) A.run += dt * 8;
      const q = this.at(A.right + (A.run ? A.run * Math.sign(A.right || 1) : 0) - A.off, A.back); A.x = q.x; A.z = q.z; const y = World.heightAt(q.x, q.z), hp = A.hop ? Math.abs(Math.sin(A.hop * 8.4)) * .75 : 0; m.position.set(q.x, y + hp, q.z); m.rotation.y = A.run ? this.w + Math.sign(A.right || 1) * H : A.enter && A.off > 0 ? this.w + H : A.face + (A.shake ? Math.sin(G.clock * 26) * .16 : 0);
      if (A.soot && Math.random() < dt * 12) FX.puff(q.x, y + 1.5, q.z, '#3a3632', 1, .3);
      if (A.sp === 'general') { const t = talk === k; m.rotation.z = t ? Math.sin(G.clock * 11) * .05 : 0; m.scale.set(1, 1 + (t ? Math.abs(Math.sin(G.clock * 12)) * .05 : Math.sin(T * 2) * .015) + (A.laugh ? Math.abs(Math.sin(G.clock * 15)) * .08 : 0), 1); continue; }
      if (A.sp === 'wart') { m.scale.set(1, 1 + Math.sin(T * 3) * .02 + (talk === k ? Math.sin(G.clock * 9) * .04 : 0), 1); continue; }
      const t = talk === k, L = A.laugh ? Math.abs(Math.sin(G.clock * 15)) * .07 : 0, s = 1 - A.sq * .45 + L + Math.sin(T * 2.6) * .018; d.hold.visible = false; d.rig.scale.set(2 - s, s, 2 - s); d.rig.rotation.x = -A.fall * 1.5 - (A.laugh ? .16 : 0); d.rig.position.y = A.fall * .35; d.head.rotation.set(t ? Math.sin(G.clock * 13) * .11 : 0, t ? Math.sin(G.clock * 3.1) * .16 : Math.sin(T * .6) * .2, A.shake ? Math.sin(G.clock * 22) * .2 : 0);
      const w = A.run ? Math.sin(A.run * 4) : 0; d.footL.position.z = w * .3; d.footR.position.z = -w * .3; if (A.item) { d.armL.rotation.set(-1.3, 0, .3); d.armR.rotation.set(-1.3, 0, -.3); } else { d.armL.rotation.set(hp ? -2.5 : t ? -.7 + Math.sin(G.clock * 7) * .5 : 0, 0, 0); d.armR.rotation.set(hp ? -2.5 : t ? -.9 + Math.sin(G.clock * 6 + 1) * .6 : 0, 0, 0); }
    }
    for (const e of this.extra) { const A = e.A, g = World.heightAt(A.x, A.z), top = g + 1.95; if (!e.hit) { e.v += 16 * dt; e.y -= e.v * dt; if (g + e.y < top) { e.hit = true; e.t = 0; A.sq = 1; Snd.clang(); Snd.bounce(); G.shake = .3; FX.puff(A.x, top, A.z, '#e8dcc0', 14, .35); } e.m.position.set(A.x, g + e.y, A.z); } else { e.t += dt; e.m.userData.chute.visible = false; const r = Math.min(1, e.t * 1.5); e.m.position.set(A.x + Math.sin(this.w) * r * 1.4, lerp(top, g, r * r) + Math.sin(r * 3.14) * .8, A.z + Math.cos(this.w) * r * 1.4); e.m.rotation.z = r * 6.28; } }
  },
  cutTo(l) { this.shot = l[3] || (l[0] === 't' ? 'title' : 'close'); this.who = this.act[l[0]] || null; this.side = -this.side; this.cut = true;
    // Steht etwas im Bild, andere Seite oder Totale nehmen
    const p = new THREE.Vector3(), q = new THREE.Vector3(), see = () => { this.cam(p, q); this.cut = true; p.y = Math.max(p.y, World.heightAt(p.x, p.z) + .8); for (let i = 1; i < 12; i++) { const t = i / 13, x = lerp(p.x, q.x, t), y = lerp(p.y, q.y, t), z = lerp(p.z, q.z, t); if (y < World.heightAt(x, z) + .15 || World.props.some(o => y < o.top + .3 && y > o.y && Math.hypot(o.x - x, o.z - z) < o.r + .4)) return false; } return true; };
    if (this.shot === 'close' && !see()) { this.side = -this.side; if (!see()) this.shot = 'wide'; } if (this.shot === 'wide' && !see()) this.side = -this.side; },
  cam(p, l) {
    const P = this.p, w = this.w, t = UI.calm ? 0 : Math.min(6, this.t + (this.n >= this.len ? this.len / 38 : 0)), A = this.who; let k = 6;
    const put = (yaw, dist, h, tx, ty, tz) => { p.set(tx + Math.sin(yaw) * dist, ty + h, tz + Math.cos(yaw) * dist); l.set(tx, ty, tz); };
    if (this.shot === 'title') put(w + .5 - this.t * .06, 17 - this.t * 1.1, 6.5, P.x, P.y + 1.4, P.z); else if (this.shot === 'low') { put(w + .15, 8.5, -.6, P.x, P.y + 1.4, P.z); l.y += 5.5; } else if (this.shot === 'wide' || !A) put(w + this.side * .16, 9.8 - t * .22, 1.5, P.x, P.y + 1.35, P.z);
    else { const y = World.heightAt(A.x, A.z) + (A.sp === 'wart' ? 1.05 : 1.45); put(A.face * .55 + w * .45 + this.side * .22, (A.sp === 'wart' ? 4.4 : 4.1) - t * .12, .35, A.x, y, A.z); }
    if (this.cut) { this.cut = false; k = 1e4; } return k;
  },
  intro(cfg, done) { const T = G.teams; if (cfg.seen) { done(); return; } cfg.seen = true; this.play(cfg.season ? SCENES.intro[cfg.stage] || pick(SCENES.quick) : pick(SCENES.quick), T[0], T[1], done); },
  outro(w, done) { const T = G.teams, c = G.cfg; if (!w) { this.play(pick(SCENES.draw), T[0], T[1], done); return; } const L = T.find(t => t !== w); this.play(c.season ? (w === T[0] ? SCENES.win[c.stage] : pick(SCENES.lose)) : pick(SCENES.quickEnd), w, L, done); },
};
