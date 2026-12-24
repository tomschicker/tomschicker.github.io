'use strict';
// Welt: Gelände (verformbar), Wasser, Kulisse, Requisiten, Partikel.

const K = 3; // Kartengröße: 3 = neunmal so viel Fläche wie anfangs
const N = 264, SIZE = 112 * K, CELL = SIZE / (N - 1), HALF = SIZE / 2;
const NONE = [];
const World = {
  scene: new THREE.Scene(), h: new Float32Array(N * N), props: [], water: 0, map: null, group: null,

  build(map) {
    const S = this.scene; if (this.group) { S.remove(this.group); this.group.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); }
    this.group = new THREE.Group(); S.add(this.group); this.map = map; this.props = []; this.index(); this.water = 0; this.waterGoal = 0;
    const r = rng(map.seed); this.r = r;
    this.makeNoise(r); this.shape(map); this.makeTerrain(map, r); this.makeSky(map, r); this.makeWater(map); this.scatter(map, r); this.makeGrass(map, r);
    FX.reset(this.group); Look.scene(S);
  },
  makeNoise(r) { const T = new Float32Array(1024); for (let i = 0; i < 1024; i++) T[i] = r() * 2 - 1; const at = (x, z) => T[((x * 57 + z * 131) % 1024 + 1024) % 1024];
    this.noise = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), u = smooth(0, 1, x - X), v = smooth(0, 1, z - Z); return lerp(lerp(at(X, Z), at(X + 1, Z), u), lerp(at(X, Z + 1), at(X + 1, Z + 1), u), v); }; },
  shape(map) {
    const n = this.noise, f = (x, z) => n(x * .06, z * .06) * 2.6 + n(x * .14 + 9, z * .14) * .9;
    const pits = []; if (map.bare) for (let i = 0; i < 200; i++) { const a = this.r() * 6.283, d = Math.sqrt(this.r()) * 38 * K; pits.push({ x: Math.sin(a) * d, z: Math.cos(a) * d, r: 2 + this.r() * 3.4 }); }
    const forms = {
      flach: (x, z) => 2.4 + f(x, z) + 3 * Math.exp(-((x - 14) ** 2 + (z + 12) ** 2) / 110) + 3.4 * Math.exp(-((x + 17) ** 2 + (z - 10) ** 2) / 130),
      kuppe: (x, z) => 2 + f(x, z) * .8 + 11 * Math.exp(-(x * x + z * z) / 210),
      furchen: (x, z) => 2.6 + f(x, z) + Math.sin(x * .75) * .5 * smooth(30, 20, Math.abs(z)) + 5 * Math.exp(-(x * x + (z - 24) ** 2) / 120) + 5 * Math.exp(-(x * x + (z + 24) ** 2) / 120),
      ring: (x, z) => { const d = Math.hypot(x, z); return 3 + f(x, z) - 7.5 * smooth(17, 9, d + n(x * .15, z * .15) * 2) + 3.2 * Math.exp(-((d - 26) ** 2) / 40) + 7 * Math.exp(-(d * d) / 22); },
      terrassen: (x, z) => { const t = 3.2 + (x * .5 + z * .5) * .13 + n(x * .05, z * .05) * 3, k = Math.floor(t / 2.8), q = t / 2.8 - k; return (k + smooth(.68, 1, q)) * 2.9 + 1.2 + n(x * .2, z * .2) * .25; },
      bach: (x, z) => { const d = x * .8 + z * .35 + Math.sin(z * .1) * 7, b = Math.exp(-((z - 14) ** 2) / 14) + Math.exp(-((z + 15) ** 2) / 14); return 3.4 + f(x, z) * 1.1 + 2.5 * smooth(8, 26, Math.abs(d)) - 6.4 * Math.exp(-(d * d) / 22) * (1 - .8 * b); },
      huegel: (x, z) => 3 + f(x, z) + 6.5 * Math.exp(-((x + 15) ** 2 + (z + 11) ** 2) / 90) + 7.5 * Math.exp(-((x - 17) ** 2 + (z - 6) ** 2) / 120) + 5 * Math.exp(-((x + 5) ** 2 + (z - 22) ** 2) / 80) - 5 * Math.exp(-((x - 2) ** 2 + (z + 1) ** 2) / 45),
      brache: (x, z) => { let y = 2.9 + n(x * .05, z * .05) * 1.7 + n(x * .3, z * .3) * .22; const g = Math.min(Math.abs(x - 13 - Math.sin(z * .16) * 3), Math.abs(x + 15 - Math.sin(z * .13 + 2) * 3), Math.abs(x - 40 - Math.sin(z * .11 + 1) * 4), Math.abs(x + 42 - Math.sin(z * .1) * 4), Math.abs(z - 62 - Math.sin(x * .1) * 5), Math.abs(z + 64 - Math.sin(x * .09 + 1) * 5), Math.abs(x - 96 - Math.sin(z * .07) * 6), Math.abs(x + 98 - Math.sin(z * .08 + 2) * 6), Math.abs(z - 112 - Math.sin(x * .06) * 6)); y -= 1.5 * smooth(1.9, 1, g) - .55 * Math.exp(-((g - 2.7) ** 2) / .5); for (const c of pits) { const d = Math.hypot(x - c.x, z - c.z) / c.r; if (d < 1.6) y += d < 1 ? -c.r * .42 * (1 - d * d) : .4 * (1.6 - d); } return Math.max(y, -.7); },
      tal: (x, z) => { const d = z + Math.sin(x * .09) * 8, b = Math.exp(-(x * x) / 16) + Math.exp(-((x - 23) ** 2) / 12) + Math.exp(-((x + 23) ** 2) / 12); return 3 + f(x, z) + 6 * smooth(7, 27, Math.abs(d)) - 5.6 * Math.exp(-(d * d) / 26) * (1 - .8 * b); },
      graben: (x, z) => { const d = x + Math.sin(z * .12) * 6; return 6 + f(x, z) - 8.2 * Math.exp(-(d * d) / 38) * (1 - .9 * Math.exp(-((z - 12) ** 2) / 12) - .9 * Math.exp(-((z + 16) ** 2) / 12)); },
    };
    const g = forms[map.shape];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF, d = Math.hypot(x, z) + n(x * .09, z * .09) * 5, m = smooth(48 * K, 38 * K, d);
      let y = map.bare ? g(x, z) : g(x / K, z / K) + n(x * .11 + 5, z * .11) * .7; if (map.shape !== 'ring' && map.shape !== 'graben' && !map.land) y = Math.max(y, .9);
      this.h[j * N + i] = lerp(-4, y, m);
    }
    this.h0 = this.h.slice(); this.scar = new Float32Array(N * N); for (const c of pits) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = Math.hypot(i * CELL - HALF - c.x, j * CELL - HALF - c.z); if (d < c.r) this.scar[j * N + i] = Math.max(this.scar[j * N + i], .55 * smooth(c.r, c.r * .4, d)); }
  },
  heightAt(x, z) {
    const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL; if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return -4;
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, h = this.h, k = j * N + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + N] * (1 - u) + h[k + N + 1] * u) * v;
  },
  slopeAt(x, z) { const e = .7; return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); },
  // Boden inklusive begehbarer Requisiten
  groundAt(x, z, y, R = .3) { let g = this.heightAt(x, z); for (const p of this.near(x, z)) if (p.r > .5 && y > p.top - .5 && p.top > g && Math.hypot(x - p.x, z - p.z) < p.r + R * .5) g = p.top; return g; },

  makeTerrain(map, r) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const s = r(); c.strokeStyle = s > .5 ? `rgba(255,255,255,${.25 + r() * .5})` : `rgba(120,120,110,${.15 + r() * .28})`; c.lineWidth = 1 + r() * 1.6; const x = r() * 256, y = r() * 256; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 7, y - 3 - r() * 7); c.stroke(); }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(20 * K, 20 * K); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4; Look.tex(tex, 64, 15 * K);
    const g = new THREE.PlaneGeometry(SIZE, SIZE, N - 1, N - 1).rotateX(-H); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * N * 3), 3));
    this.tg = g; this.pal = { a: col(map.grass), b: col(map.grass2), e: col(map.earth), s: col(map.night ? '#7d86b0' : map.bare ? '#635648' : map.land ? '#b9a272' : '#ecd9a4'), d: col('#3a2416') };
    // Beete: Rechtecke mit Reihen
    this.beds = []; for (let i = 0; i < (map.bare ? 0 : 26); i++) { const a = r() * 6.28, d = 8 + r() * 26 * K; this.beds.push({ x: Math.sin(a) * d, z: Math.cos(a) * d, w: 5 + r() * 4, l: 4 + r() * 3, a: r() * 3 }); }
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: .95 })); m.receiveShadow = true; m.castShadow = true; this.group.add(m); this.terrain = m; this.refresh(0, N - 1, 0, N - 1);
  },
  bedAt(x, z) { for (const b of this.beds) { const c = Math.cos(b.a), s = Math.sin(b.a), u = (x - b.x) * c + (z - b.z) * s, v = -(x - b.x) * s + (z - b.z) * c; if (Math.abs(u) < b.w && Math.abs(v) < b.l) return .75 + .25 * Math.sin(u * 2.6); } return 0; },
  refresh(i0, i1, j0, j1) {
    const P = this.tg.attributes.position, C = this.tg.attributes.color, q = new THREE.Color(), { a, b, e, s, d } = this.pal;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, y = this.h[k]; P.setY(k, y);
      const sl = this.slopeAt(x, z), t = this.noise(x * .22, z * .22) * .5 + .5; q.copy(a).lerp(b, t);
      const bed = this.bedAt(x, z); if (bed) q.lerp(e, bed);
      q.lerp(e, smooth(.75, 1.25, sl)); q.lerp(s, smooth(1.0, .35, y)); q.multiplyScalar(lerp(1, .45, smooth(-.2, -3, y)));
      if (this.scar[k]) q.lerp(d, clamp(this.scar[k], 0, .92));
      const l = .86 + clamp(y, 0, 12) * .025; C.setXYZ(k, q.r * l, q.g * l, q.b * l);
    }
    // Lichtrichtung nur im geänderten Ausschnitt neu rechnen, das spart auf großen Karten viel Zeit
    const M = this.tg.attributes.normal, h = this.h; for (let j = Math.max(0, j0 - 1); j <= Math.min(N - 1, j1 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(N - 1, i1 + 1); i++) { const k = j * N + i, nx = h[i ? k - 1 : k] - h[i < N - 1 ? k + 1 : k], nz = h[j ? k - N : k] - h[j < N - 1 ? k + N : k], l = Math.hypot(nx, 2 * CELL, nz); M.setXYZ(k, nx / l, 2 * CELL / l, nz / l); }
    P.needsUpdate = C.needsUpdate = M.needsUpdate = true; if (j1 - j0 > N - 3) this.tg.computeBoundingSphere();
  },
  crater(x, y, z, R) {
    const c = v => clamp(Math.round((v + HALF) / CELL), 0, N - 1), i0 = c(x - R * 1.6), i1 = c(x + R * 1.6), j0 = c(z - R * 1.6), j1 = c(z + R * 1.6);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i, d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z), hh = this.h[k];
      if (d < R && hh > y - R) { const depth = Math.sqrt(R * R - d * d) * .75; this.h[k] = Math.max(-3, Math.min(hh, Math.max(y - depth, hh - depth))); }
      else if (d < R * 1.45 && hh > -.5 && Math.abs(hh - y) < R) this.h[k] += .32 * (1 - (d - R) / (R * .45));
      this.scar[k] = Math.max(this.scar[k], smooth(R * 1.6, R * .7, d));
    }
    this.refresh(Math.max(0, i0 - 1), Math.min(N - 1, i1 + 1), Math.max(0, j0 - 1), Math.min(N - 1, j1 + 1)); this.trimGrass(x, z, R * 1.1);
    for (const p of this.props) if (Math.hypot(p.x - x, p.z - z) < R * 1.5) { const n = this.heightAt(p.x, p.z); if (n < p.y) { p.y = n; p.top = n + p.h; p.mesh.position.y = n; } }
  },

  makeSky(map, r) {
    const S = this.scene, G = this.group, g = new THREE.SphereGeometry(560, 24, 16), P = g.attributes.position, C = [], a = col(map.sky[0]), b = col(map.sky[1]), q = new THREE.Color();
    for (let i = 0; i < P.count; i++) { q.copy(b).lerp(a, smooth(0, .55, P.getY(i) / 560)); C.push(q.r, q.g, q.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    G.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
    S.fog = new THREE.Fog(b.getHex(), map.bare ? 50 : Look.retro ? 75 : 150, map.bare ? 310 : Look.retro ? 400 : 620); S.fog.color.copy(b); this.fog = [S.fog.near, S.fog.far];
    const sun = new THREE.DirectionalLight(col(map.sun), map.sunI * 1.9); sun.position.set(...map.sunDir).normalize().multiplyScalar(80); sun.castShadow = true;
    sun.shadow.mapSize.set(Look.retro ? 768 : 2048, Look.retro ? 768 : 2048); const c = sun.shadow.camera; c.left = c.bottom = -56; c.right = c.top = 56; this.sun = sun; this.sunD = sun.position.clone(); c.near = 10; c.far = 170; sun.shadow.bias = -.0006; sun.shadow.normalBias = .09;
    G.add(sun, sun.target, new THREE.HemisphereLight(col(map.sky[1]), col(map.earth), map.hemi * 1.9));
    // Sonne oder Mond
    const disc = new THREE.Mesh(new THREE.CircleGeometry(map.night ? 13 : 17, 40), new THREE.MeshBasicMaterial({ color: col(map.night ? '#f6f2da' : '#fff8dc'), fog: false })); disc.position.set(...map.sunDir).normalize().multiplyScalar(515); disc.lookAt(0, 0, 0); if (!map.bare) G.add(disc);
    if (map.night) { const p = []; for (let i = 0; i < 420; i++) { const t = r() * 6.28, e = .12 + r() * 1.3; p.push(Math.sin(t) * Math.cos(e) * 530, Math.sin(e) * 530, Math.cos(t) * Math.cos(e) * 530); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.7, fog: false }))); }
    // Wolken
    const cb = new Builder(), cc = map.night ? '#7f8fd0' : map.bare ? '#8d8a86' : '#ffffff'; for (let i = 0; i < 13; i++) { const t = i / 13 * 6.28 + r() * .4, R = 290 + r() * 100, y = 62 + r() * 60, s = 7 + r() * 8; for (let k = 0; k < 5; k++) cb.add(GEO.lo, cc, [Math.sin(t) * R + (k - 2) * s * .95 * Math.cos(t), y + (k % 2) * s * .25, Math.cos(t) * R - (k - 2) * s * .95 * Math.sin(t)], [s * (1.1 - Math.abs(k - 2) * .22), s * (.62 - Math.abs(k - 2) * .13), s * .8], [0, 0, 0], .16); }
    const cm = cb.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); cm.castShadow = cm.receiveShadow = false; G.add(cm); this.clouds = cm;
    // Ufer, Riesenzaun und Nachbargärten rahmen die Rabatte
    const bank = new THREE.Mesh(new THREE.RingGeometry(map.land ? 170 : 210, 570, 72).rotateX(-H), new THREE.MeshStandardMaterial({ color: col(map.grass2), roughness: 1 })); bank.position.y = 1.2; G.add(bank);
    if (map.land) { this.country(map, r); return; }
    const f = new Builder(), pc = map.night ? ['#8f9ad0', '#7f8ac4', '#9aa5da'] : ['#fffaf0', '#f3ead8', '#ffffff'];
    for (let i = 0; i < 168; i++) { const t = i / 168 * 6.283, h = 25 + (r() - .5) * 1.6, x = Math.sin(t) * 224, z = Math.cos(t) * 224, w = (r() - .5) * .05; f.add(GEO.box, pc[i % 3], [x, h / 2, z], [5.9, h, 1], [0, t, w], .35); f.add(GEO.spike, pc[i % 3], [x, h + 1.9, z], [4.1, 4, .7], [0, t, w], 0); if (i % 3 === 0) f.add(GEO.cyl, pc[1], [Math.sin(t) * 225.4, 17, Math.cos(t) * 225.4], [1.1, 26, 1.1], [0, t, H], .2); }
    const fm = f.mesh(); fm.castShadow = false; fm.receiveShadow = false; G.add(fm);
    const far = new Builder();
    for (let i = 0; i < 26; i++) { const t = i / 26 * 6.283 + r() * .2, R = 250 + r() * 45, x = Math.sin(t) * R, z = Math.cos(t) * R;
      if (i % 5 === 1) { const w = 26, wall = pickR(r, ['#e2694a', '#5fa7c9', '#f0c04a']); far.add(GEO.box, wall, [x, 24, z], [w, 48, w], [0, t, 0], .2); far.add(new THREE.CylinderGeometry(.01, 1, 1, 4), '#7d3a2c', [x, 58, z], [w * .92, 22, w * .92], [0, t + .785, 0], .2); far.add(GEO.box, map.night ? '#ffd98a' : '#dff4ff', [x - Math.sin(t) * 13.2, 36, z - Math.cos(t) * 13.2], [9, 10, .6], [0, t, 0], 0); far.add(GEO.box, '#ffffff', [x - Math.sin(t) * 13.6, 36, z - Math.cos(t) * 13.6], [.8, 10, .6], [0, t, 0], 0); }
      else { const h = 30 + r() * 24, c1 = pickR(r, map.night ? ['#2c5a62', '#254a5c'] : ['#5f9a3a', '#7fb445', '#4c8a46']); far.add(GEO.cyl, '#7a5230', [x, h * .3, z], [2, h * .6, 2]); for (let k = 0; k < 4; k++) far.add(GEO.lo, c1, [x + (r() - .5) * 17, h * (.72 + r() * .35), z + (r() - .5) * 17], 9 + r() * 6, [0, 0, 0], .35); } }
    const farM = far.mesh(); farM.castShadow = farM.receiveShadow = false; G.add(farM);
  },
  // Kulisse fürs weite Land: gestaffelte Hügel, Waldrand, ein Hof
  country(map, r) {
    const b = new Builder(), dark = map.hills;
    for (let l = 0; l < 3; l++) for (let i = 0; i < 20; i++) { const t = i / 20 * 6.283 + l * .2 + r() * .15, R = 218 + l * 55, w = 24 + l * 9 + r() * 8; b.add(GEO.sph, dark[l], [Math.sin(t) * R, -2, Math.cos(t) * R], [w, 13 + l * 13 + r() * 9, w * .8], [0, t, 0], .25); }
    for (let i = 0; i < (map.bare ? 0 : 70); i++) { const t = r() * 6.283, R = 176 + r() * 18, x = Math.sin(t) * R, z = Math.cos(t) * R, h = 5 + r() * 4; if (i % 3) b.add(GEO.cone, '#566a4a', [x, 1 + h * .6, z], [2.3, h * 1.2, 2.3], [0, r(), 0], .4); else { b.add(GEO.cyl, '#6e5038', [x, 2.6, z], [.4, 4, .4]); b.add(GEO.lo, '#8a8344', [x, h, z], [3, 2.6, 3], [0, r(), 0], .45); } }
    if (map.bare) { const m = b.mesh(); m.castShadow = m.receiveShadow = false; this.group.add(m); return; }
    const t = r() * 6.283, x = Math.sin(t) * 188, z = Math.cos(t) * 188; b.add(GEO.box, '#e2d6bc', [x, 4.5, z], [13, 7, 8], [0, t, 0]); b.add(new THREE.CylinderGeometry(1, 1, 1, 3), '#a0523c', [x, 9.6, z], [4.9, 14, 6.4], [0, t, H], .2); b.add(GEO.box, '#6e5038', [x - Math.sin(t) * 4.1, 3, z - Math.cos(t) * 4.1], [2.6, 4, .3], [0, t, 0]);
    const m = b.mesh(); m.castShadow = m.receiveShadow = false; this.group.add(m);
  },
  makeWater(map) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#d6d6d6'; c.fillRect(0, 0, 256, 256); c.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const x = this.r() * 256, y = this.r() * 256, w = 14 + this.r() * 30; for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { c.strokeStyle = `rgba(255,255,255,${.5 + (i % 5) * .1})`; c.lineWidth = 2 + i % 3; c.beginPath(); c.moveTo(x - w + ox, y + oy); c.quadraticCurveTo(x + ox, y - 7 + oy, x + w + ox, y + oy); c.stroke(); } }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16); t.encoding = THREE.sRGBEncoding; Look.tex(t, 64, 14);
    const m = new THREE.Mesh(new THREE.CircleGeometry(map.land ? 182 : 218, 64).rotateX(-H), new THREE.MeshStandardMaterial({ color: col(map.water), map: t, transparent: true, opacity: .84, roughness: Look.retro ? 1 : .45, metalness: 0 })); m.receiveShadow = true; this.group.add(m); this.waterM = m;
    const b = new Builder(); for (let i = 0; i < 34; i++) { const a = this.r() * 6.28, d = 152 + this.r() * (map.land ? 14 : 50), x = Math.sin(a) * d, z = Math.cos(a) * d, s = 1.4 + this.r() * 1.8; b.add(GEO.cyl, '#4c9a4a', [x, .06, z], [s, .1, s], [0, 0, 0], .1); if (i % 3 === 0) for (let k = 0; k < 8; k++) b.add(GEO.sph, k % 2 ? '#ff8fb8' : '#ffc0d8', [x + Math.sin(k * .785) * .5, .5, z + Math.cos(k * .785) * .5], [.22, .6, .16], [.5, k * .785, 0], .2); }
    const p = b.mesh(); p.castShadow = false; p.visible = !map.bare; this.group.add(p); this.pads = p;
  },
  scatter(map, r) {
    for (const kind in map.props) for (let i = 0; i < (kind === 'muehle' ? 4 : Math.round(map.props[kind] * 4.6)); i++) for (let t = 0; t < 30; t++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 38 * K, x = Math.sin(a) * d, z = Math.cos(a) * d, D = PROPS[kind], y = this.heightAt(x, z);
      if (y < 1 || this.slopeAt(x, z) > .55 || this.props.some(p => Math.hypot(p.x - x, p.z - z) < p.r + D.r + 1.6)) continue;
      const m = makeProp(kind, r); m.position.set(x, y - .06, z); m.rotation.y = kind === 'sonnenblume' ? Math.atan2(map.sunDir[0], map.sunDir[2]) + (r() - .5) * .7 : r() * 6.283; this.group.add(m);
      this.props.push({ kind, x, z, y, r: D.r, h: D.h, top: y + D.h, hp: D.hp, boom: D.boom, mesh: m }); break;
    }
    this.index();
  },
  makeGrass(map, r) {
    const b = new Builder(); for (let i = 0; i < 4; i++) b.add(GEO.spike, '#ffffff', [Math.sin(i * 1.6) * .13, .32, Math.cos(i * 1.6) * .13], [.055, .62 + (i % 2) * .22, .055], [Math.cos(i * 1.6) * .35, 0, -Math.sin(i * 1.6) * .35], .6);
    const fb = new Builder(); fb.add(GEO.cyl, map.land ? '#7d8444' : '#5fae35', [0, .35, 0], [.03, .7, .03]); for (let j = 0; j < 5; j++) fb.add(GEO.lo, '#ffffff', [Math.sin(j * 1.257) * .15, .72, Math.cos(j * 1.257) * .15], [.12, .05, .12], [0, 0, 0], .1); fb.add(GEO.lo, '#ffc629', [0, .75, 0], [.09, .07, .09], [0, 0, 0], .1);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), a = col(map.grass), g2 = col(map.grass2);
    const make = (geo, n, tint) => { const im = new THREE.InstancedMesh(geo, MAT, n); im.receiveShadow = true; im.pts = []; let k = 0; for (let t = 0; t < n * 4 && k < n; t++) { const A = this.arena, x = A ? A.x + (r() - .5) * 2.2 * A.R : (r() - .5) * 86 * K, z = A ? A.z + (r() - .5) * 2.2 * A.R : (r() - .5) * 86 * K, y = this.heightAt(x, z); if (y < 1.1 || this.slopeAt(x, z) > .8 || this.bedAt(x, z) > .3 && r() < .8) continue; const s = .5 + r() * .6; q.setFromAxisAngle(up, r() * 6.28); M.compose(new THREE.Vector3(x, y - .05, z), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(k, M); im.setColorAt(k, tint(c)); im.pts.push([x, z]); k++; } if (!k) { im.setColorAt(0, c.set('#ffffff')); im.visible = false; } im.count = k; im.frustumCulled = false; this.group.add(im); return im; };
    this.grass = [make(b.geo(), this.arena ? (map.bare ? 260 : 1500) : map.bare ? 1100 : 6000, c => c.copy(a).lerp(g2, r()).multiplyScalar(1.25)), make(fb.geo(), map.bare ? 1 : this.arena ? 190 : 850, c => c.set(pickR(r, map.land ? ['#d8503c', '#d8503c', '#8f9fd8', '#f0e6c8'] : ['#ffffff', '#ffd6e6', '#ffe9a0', '#d9c8ff'])))];
  },
  regrass() { for (const g of this.grass) { this.group.remove(g); g.geometry.dispose(); } this.makeGrass(this.map, rng(this.map.seed + 3)); Look.scene(this.group); },
  trimGrass(x, z, R) { const M = new THREE.Matrix4().makeScale(0, 0, 0); for (const im of this.grass) { let ch = false; im.pts.forEach((p, i) => { if (Math.hypot(p[0] - x, p[1] - z) < R) { im.setMatrixAt(i, M); ch = true; } }); if (ch) im.instanceMatrix.needsUpdate = true; } },
  addProp(kind, x, z, yaw) { const D = PROPS[kind], y = this.heightAt(x, z), m = makeProp(kind, this.r); m.position.set(x, y - .06, z); m.rotation.y = yaw; this.group.add(m); this.props.push({ kind, x, z, y, r: D.r, h: D.h, top: y + D.h, hp: D.hp, boom: D.boom, mesh: m }); this.index(); },
  // Schatten nur dort rechnen, wo die Kamera hinsieht
  focus(x, z) { const q = v => Math.round(v / 6) * 6; this.sun.target.position.set(q(x), 0, q(z)); this.sun.position.copy(this.sunD).add(this.sun.target.position); },
  // Requisiten nach Feldern sortiert, damit Kugeln und Tiere nur ihre Umgebung prüfen
  index() { this.cells = new Map(); for (const p of this.props) for (let a = Math.floor((p.x - p.r - 2.6) / 8); a <= Math.floor((p.x + p.r + 2.6) / 8); a++) for (let b = Math.floor((p.z - p.r - 2.6) / 8); b <= Math.floor((p.z + p.r + 2.6) / 8); b++) { const k = a * 1000 + b, L = this.cells.get(k); if (L) L.push(p); else this.cells.set(k, [p]); } },
  near(x, z) { return this.cells.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) || NONE; },
  killProp(p) { const i = this.props.indexOf(p); if (i < 0) return; this.props.splice(i, 1); this.index(); this.group.remove(p.mesh); FX.bits(p.x, p.y + p.h * .5, p.z, PROPS[p.kind].bits, 16, 7); },
  update(dt, t) { this.water += clamp(this.waterGoal - this.water, -dt * .4, dt * .4); this.waterM.position.y = this.water + Math.sin(t * .8) * .05; this.pads.position.y = this.water; this.waterM.material.map.offset.set(t * .006, t * .01); this.clouds.rotation.y = t * .003; },
};

// ---------- Partikel ----------
const FX = {
  max: 420, i: 0, p: [], rings: [],
  reset(group) {
    this.im = new THREE.InstancedMesh(GEO.lo, new THREE.MeshStandardMaterial({ roughness: 1 }), this.max); this.im.userData.keep = true; this.im.frustumCulled = false; this.p = Array.from({ length: this.max }, () => ({ l: 0 })); this.M = new THREE.Matrix4(); this.c = new THREE.Color(); for (let i = 0; i < this.max; i++) { this.im.setMatrixAt(i, this.M.makeScale(0, 0, 0)); this.im.setColorAt(i, this.c.set('#fff')); }
    group.add(this.im); this.group = group; this.rings = [];
  },
  add(x, y, z, vx, vy, vz, s, life, color, grav = 14, grow = 0) { const k = this.i = (this.i + 1) % this.max, o = this.p[k]; Object.assign(o, { x, y, z, vx, vy, vz, s, l: life, L: life, g: grav, w: grow }); this.im.setColorAt(k, this.c.copy(col(color))); this.im.instanceColor.needsUpdate = true; },
  bits(x, y, z, color, n, v) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); this.add(x, y, z, Math.sin(a) * v * u, v * (.4 + Math.random() * .9), Math.cos(a) * v * u, .1 + Math.random() * .2, .7 + Math.random() * .6, color); } },
  puff(x, y, z, color, n, s = .4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random() * 2; this.add(x + Math.sin(a) * .3, y, z + Math.cos(a) * .3, Math.sin(a) * u, .6 + Math.random() * 1.6, Math.cos(a) * u, s * (.6 + Math.random() * .7), .5 + Math.random() * .6, color, -.6, 1); } },
  boom(x, y, z, R, earth) {
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, e = Math.random() * 1.5, v = R * (1.6 + Math.random() * 1.5); this.add(x, y, z, Math.sin(a) * Math.cos(e) * v, Math.sin(e) * v * 1.2 + 2, Math.cos(a) * Math.cos(e) * v, .12 + Math.random() * R * .07, .8 + Math.random() * .8, i % 3 ? earth : '#8fd14a', 17); }
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, u = R * .9 * Math.random(); this.add(x + Math.sin(a) * u * .5, y + Math.random() * R * .4, z + Math.cos(a) * u * .5, Math.sin(a) * u, 1 + Math.random() * 3, Math.cos(a) * u, R * (.16 + Math.random() * .16) * (Live.on ? .55 : 1), .5 + Math.random() * .8, ['#fff3c4', '#ffc629', '#ff8a1c', '#e9e2d4', '#cfc6b6'][i % 5], -1, 1); }
    const m = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: '#fff2b8', transparent: true, opacity: .9 })); m.userData.keep = true; m.position.set(x, y, z); this.group.add(m); this.rings.push({ m, t: 0, R });
  },
  splash(x, z) { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, u = 1 + Math.random() * 3; this.add(x, World.water, z, Math.sin(a) * u, 5 + Math.random() * 6, Math.cos(a) * u, .1 + Math.random() * .2, 1.1, '#e6fbff', 16); } },
  update(dt) {
    for (let k = 0; k < this.max; k++) { const o = this.p[k]; if (o.l <= 0) continue; o.l -= dt; o.vy -= o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.g > 0) { const g = World.heightAt(o.x, o.z); if (o.y < g + .05) { o.y = g + .05; o.vy *= -.35; o.vx *= .6; o.vz *= .6; } } const f = o.l / o.L, s = o.l <= 0 ? 0 : o.w ? o.s * (1.5 - f * .5) * Math.min(1, f * 2.4) : o.s * Math.min(1, f * 3); this.M.makeScale(s, s, s); this.M.setPosition(o.x, o.y, o.z); this.im.setMatrixAt(k, this.M); }
    this.im.instanceMatrix.needsUpdate = true;
    this.rings = this.rings.filter(r => { r.t += dt; const u = r.t / .28; r.m.scale.setScalar(Math.max(.01, r.R * (.35 + .65 * Math.min(1, u)))); r.m.material.opacity = Math.max(0, .9 * (1 - u)); if (u >= 1) { this.group.remove(r.m); r.m.material.dispose(); return false; } return true; });
  },
};
