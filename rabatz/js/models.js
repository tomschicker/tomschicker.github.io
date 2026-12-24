'use strict';
// Alle 3D-Modelle entstehen hier aus Grundformen. Builder verschmilzt sie zu einem Mesh pro Teil.

const col = h => new THREE.Color(h).convertSRGBToLinear();
const GEO = {
  sph: new THREE.SphereGeometry(1, 16, 12), lo: new THREE.SphereGeometry(1, 8, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16), cone: new THREE.ConeGeometry(1, 1, 14), spike: new THREE.ConeGeometry(1, 1, 5),
  box: new THREE.BoxGeometry(1, 1, 1), tor: new THREE.TorusGeometry(1, .28, 8, 20), thin: new THREE.TorusGeometry(1, .1, 6, 22),
  pot: new THREE.CylinderGeometry(1, .72, 1, 18), funnel: new THREE.CylinderGeometry(1, .45, 1, 16, 1, true),
};
// Retro-Grafik: weniger Ecken, Punktraster mit 32 Farbstufen, einrastende Eckpunkte
const Look = {
  retro: true, fine: { ...GEO },
  rough: { ...GEO, sph: new THREE.SphereGeometry(1, 8, 6), lo: new THREE.SphereGeometry(1, 5, 4), cyl: new THREE.CylinderGeometry(1, 1, 1, 8), cone: new THREE.ConeGeometry(1, 1, 7), spike: new THREE.ConeGeometry(1, 1, 4), tor: new THREE.TorusGeometry(1, .28, 4, 9), thin: new THREE.TorusGeometry(1, .12, 4, 9), pot: new THREE.CylinderGeometry(1, .72, 1, 9), funnel: new THREE.CylinderGeometry(1, .45, 1, 8, 1, true) },
  set(v) { this.retro = v; Object.assign(GEO, v ? this.rough : this.fine); document.documentElement.classList.toggle('retro', v); for (const m of [MAT, MAT2, MATGLOW]) this.mat(m); },
  mat(m) { const d = m.defines = m.defines || {}; if (!!d.RETRO === this.retro) return; if (this.retro) d.RETRO = 1; else delete d.RETRO; if (m === MAT || m === MAT2) m.flatShading = this.retro; m.needsUpdate = true; },
  scene(s) { s.traverse(o => o.material && this.mat(o.material)); },
  tex(t, px, rep) { if (!this.retro) return; const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(t.image, 0, 0, px, px); t.image = c; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 1; t.repeat.set(rep, rep); },
};
THREE.ShaderChunk.project_vertex += `
#ifdef RETRO
  if (gl_Position.w > 0.) { vec2 g = vec2(260., 195.); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * g + .5) / g * gl_Position.w; }
#endif
`;
THREE.ShaderChunk.premultiplied_alpha_fragment += `
#ifdef RETRO
  { vec2 q = mod(floor(gl_FragCoord.xy), 4.); vec2 a = mod(q, 2.), b = floor(q / 2.);
    float m1 = mod(2. * a.x + 3. * a.y, 4.), m2 = mod(2. * b.x + 3. * b.y, 4.);
    gl_FragColor.rgb = floor(gl_FragColor.rgb * 31. + (4. * m1 + m2 + .5) / 16.) / 31.; }
#endif
`;
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0 });
const MAT2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide });
const MATGLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  // grad: wie stark die Unterseite abgedunkelt wird
  add(geo, color, pos = [0, 0, 0], scl = 1, rot = [0, 0, 0], grad = .3) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const s = Array.isArray(scl) ? new THREE.Vector3(...scl) : new THREE.Vector3(scl, scl, scl);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s);
    const nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal;
    const v = new THREE.Vector3(), c = col(color), pts = [];
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pts.push(v.x, v.y, v.z); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
    for (let i = 0; i < P.count; i++) {
      this.p.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      const k = 1 - grad + grad * 1.25 * ((pts[i * 3 + 1] - lo) / (hi - lo || 1)); this.c.push(c.r * k, c.g * k, c.b * k);
    }
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh(mat = MAT) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = true; m.receiveShadow = true; return m; }
}
const H = Math.PI / 2;

// ---------- Tiere ----------
const PAL = {
  sau:   { fur: '#5b4333', belly: '#3f6590', head: '#6b4f3b', limb: '#c8402c', nose: '#c98d80' },
  dachs: { fur: '#6f7480', belly: '#2f3038', head: '#f4f0e6', limb: '#2b2c33', nose: '#1d1d22' },
  wasch: { fur: '#8d8478', belly: '#c9bda9', head: '#a59a8a', limb: '#4a443f', nose: '#1d1d22' },
  igel:  { fur: '#6b452a', belly: '#e8c79a', head: '#e8c79a', limb: '#c08e5c', nose: '#1d1d22' },
  maul:  { fur: '#46405e', belly: '#6a6288', head: '#4d4668', limb: '#ff9fae', nose: '#ff7f98' },
};

function eyes(b, y, z, gap, r = .13) {
  for (const s of [-1, 1]) {
    b.add(GEO.sph, '#ffffff', [s * gap, y, z], [r, r * 1.18, r * .8], [0, 0, 0], .05);
    b.add(GEO.lo, '#14141a', [s * (gap - .015), y - .01, z + r * .62], [r * .5, r * .62, r * .35], [0, 0, 0], 0);
    b.add(GEO.lo, '#ffffff', [s * gap + .03, y + .05, z + r * .9], r * .17, [0, 0, 0], 0);
  }
}

function makeCritter(sp, teamCol) {
  const P = PAL[sp], g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
  // Rumpf
  const b = new Builder();
  b.add(GEO.sph, P.fur, [0, .78, 0], [.58, .64, .52]);
  b.add(GEO.sph, P.belly, [0, .72, .13], [.45, .52, .43]);
  b.add(GEO.tor, teamCol, [0, 1.2, .02], [.37, .33, .42], [H, 0, 0], .15);
  b.add(GEO.box, teamCol, [.2, .98, .47], [.17, .42, .07], [-.12, 0, .22], .15);
  if (sp === 'wasch') for (let i = 0; i < 6; i++) b.add(GEO.sph, i % 2 ? '#35302d' : '#a59a8a', [Math.sin(i * .35) * .18, .38 + i * .16, -.52 - i * .13], [.2 - i * .008, .16, .2]);
  if (sp === 'dachs') b.add(GEO.sph, '#d8d2c4', [0, .5, -.55], [.14, .13, .26], [.5, 0, 0]);
  if (sp === 'maul') b.add(GEO.cone, '#ff9fae', [0, .42, -.6], [.07, .4, .07], [-1.9, 0, 0]);
  if (sp === 'igel') {
    const r = rng(5);
    for (let i = 0; i < 95; i++) {
      const a = Math.PI + (r() - .5) * 3.5, e = -.55 + r() * 1.75, ce = Math.cos(e), d = new THREE.Vector3(Math.sin(a) * ce, Math.sin(e), Math.cos(a) * ce);
      const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
      b.add(GEO.spike, i % 3 ? '#4b2f1e' : '#d9b98a', [d.x * .62, .82 + d.y * .66, d.z * .58], [.07, .42, .07], [q.x, q.y, q.z], .1);
    }
  }
  if (sp === 'sau') { // Latzhose, Träger, Borstenkamm, Quastenschwanz
    b.add(GEO.sph, '#3f6590', [0, .56, 0], [.6, .44, .54]); b.add(GEO.box, '#e8c65a', [0, .82, .55], [.2, .14, .05], [-.1, 0, 0], .1);
    for (const s of [-1, 1]) b.add(GEO.box, '#355880', [s * .25, 1.02, -.42], [.1, .5, .07], [.5, 0, s * .25]);
    for (let i = 0; i < 6; i++) b.add(GEO.spike, '#2e211a', [0, .82 + i * .09, -.56 + i * .035], [.07, .3, .07], [-1.1 + i * .1, 0, 0], .1);
    b.add(GEO.cyl, P.fur, [.05, .52, -.68], [.03, .34, .03], [.9, 0, .2]); b.add(GEO.spike, '#2e211a', [.1, .36, -.83], [.07, .2, .07], [2.6, 0, 0]);
  }
  rig.add(b.mesh());

  // Kopf
  const h = new Builder(), head = new THREE.Group(); head.position.set(0, 1.27, .04);
  h.add(GEO.sph, P.head, [0, .33, 0], [.5, .45, .47], [0, 0, 0], .2);
  if (sp === 'dachs') {
    h.add(GEO.sph, '#f4f0e6', [0, .2, .42], [.23, .19, .34], [.15, 0, 0], .2);
    for (const s of [-1, 1]) h.add(GEO.sph, '#26272d', [s * .25, .41, .0], [.15, .38, .5], [.1, s * .12, s * -.1], .1);
    for (const s of [-1, 1]) { h.add(GEO.sph, '#26272d', [s * .43, .62, -.08], .14); h.add(GEO.sph, '#f4f0e6', [s * .44, .66, -.04], .08); }
    h.add(GEO.sph, P.nose, [0, .26, .76], [.11, .09, .09], [0, 0, 0], .1);
    eyes(h, .4, .45, .2, .12);
  }
  if (sp === 'wasch') {
    h.add(GEO.sph, '#f1ebdf', [0, .2, .4], [.24, .17, .27], [.1, 0, 0], .2);
    for (const s of [-1, 1]) { h.add(GEO.sph, '#26231f', [s * .23, .33, .31], [.22, .15, .19], [0, s * .3, s * -.35], .1); h.add(GEO.sph, '#f1ebdf', [s * .24, .5, .33], [.18, .06, .1], [0, s * .3, s * -.35], .1); }
    for (const s of [-1, 1]) { h.add(GEO.cone, P.head, [s * .36, .77, -.05], [.17, .32, .1], [0, 0, s * -.35]); h.add(GEO.cone, '#35302d', [s * .36, .75, .01], [.1, .22, .08], [0, 0, s * -.35]); }
    h.add(GEO.sph, P.nose, [0, .26, .67], [.09, .075, .07], [0, 0, 0], .1);
    eyes(h, .35, .46, .21, .115);
  }
  if (sp === 'igel') {
    h.add(GEO.cone, P.head, [0, .23, .55], [.23, .55, .2], [H, 0, 0], .2);
    h.add(GEO.sph, P.nose, [0, .24, .83], .1, [0, 0, 0], .1);
    for (const s of [-1, 1]) { h.add(GEO.sph, '#c08e5c', [s * .44, .5, .08], [.13, .15, .08]); h.add(GEO.sph, '#f4a08a', [s * .33, .19, .34], [.1, .07, .06], [0, 0, 0], 0); }
    const r = rng(9);
    for (let i = 0; i < 46; i++) {
      const a = Math.PI + (r() - .5) * 3.9, e = -.2 + r() * 1.3, ce = Math.cos(e), d = new THREE.Vector3(Math.sin(a) * ce, Math.sin(e), Math.cos(a) * ce);
      const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
      h.add(GEO.spike, i % 3 ? '#4b2f1e' : '#d9b98a', [d.x * .5, .36 + d.y * .46, d.z * .47], [.06, .34, .06], [q.x, q.y, q.z], .1);
    }
    eyes(h, .4, .38, .19, .125);
  }
  if (sp === 'maul') {
    h.add(GEO.sph, '#6a6288', [0, .2, .36], [.27, .2, .28], [0, 0, 0], .2);
    h.add(GEO.sph, P.nose, [0, .27, .66], [.15, .12, .12], [0, 0, 0], .15);
    for (const s of [-1, 1]) { h.add(GEO.thin, '#ffd23a', [s * .2, .43, .43], [.18, .18, .3], [0, s * .2, 0], .1); h.add(GEO.sph, '#dff4ff', [s * .2, .43, .4], [.165, .165, .08], [0, s * .2, 0], .05); h.add(GEO.lo, '#14141a', [s * .18, .42, .48], [.05, .06, .03], [0, 0, 0], 0); }
    for (let i = -1; i < 2; i += 2) for (let k = 0; k < 3; k++) h.add(GEO.box, '#2a2538', [i * .3, .2 + k * .05, .5], [.3, .012, .012], [0, i * -.3, (k - 1) * .2 * i], 0);
  }
  if (sp === 'sau') { // langer Keilkopf, Hauer, Pinselohren, Strohhut
    h.add(GEO.cyl, '#7d5f48', [0, .2, .48], [.21, .62, .2], [H + .12, 0, 0], .25); h.add(GEO.cyl, P.nose, [0, .16, .8], [.19, .07, .165], [H + .12, 0, 0], .1);
    for (const s of [-1, 1]) { h.add(GEO.lo, '#3a241c', [s * .07, .17, .84], [.035, .05, .025], [0, 0, 0], 0); h.add(GEO.cone, '#fff4dc', [s * .23, .2, .62], [.05, .28, .05], [.25, 0, s * -.35], .1); h.add(GEO.sph, '#4a3428', [s * .48, .47, -.08], [.19, .1, .13], [0, 0, s * -.5]); h.add(GEO.spike, '#2e211a', [s * .68, .35, -.08], [.05, .16, .05], [0, 0, s * -2.2], 0); h.add(GEO.box, '#2e211a', [s * .19, .56, .4], [.2, .05, .06], [0, 0, s * .22], 0); }
    eyes(h, .43, .4, .19, .105);
    h.add(GEO.cyl, '#dcb75c', [0, .71, -.05], [.66, .05, .62], [-.1, 0, .05], .2); h.add(GEO.cyl, '#e8c878', [0, .86, -.06], [.35, .3, .33], [-.1, 0, .05], .2); h.add(GEO.cyl, teamCol, [0, .77, -.055], [.37, .09, .35], [-.1, 0, .05], .1);
    h.add(GEO.cyl, '#6f8f3a', [.36, 1, .02], [.02, .42, .02], [0, 0, -.5]); h.add(GEO.sph, '#d9b04a', [.46, 1.18, .02], [.05, .13, .05], [0, 0, -.5]);
  }
  // Kopfbedeckung aus dem Schuppen
  if (sp === 'dachs') { h.add(GEO.pot, '#c8623a', [0, .86, -.05], [.3, .38, .3], [Math.PI - .12, 0, .1], .3); h.add(GEO.cyl, '#dd7a4e', [0, .68, -.03], [.36, .11, .36], [-.12, 0, .1], .2); h.add(GEO.cone, '#59b030', [.05, 1.2, -.08], [.07, .34, .07], [.3, 0, -.4]); h.add(GEO.cone, '#7ccb3e', [-.06, 1.17, -.08], [.06, .28, .06], [0, 0, .5]); }
  if (sp === 'wasch') { h.add(GEO.cyl, '#aab4bd', [0, .74, -.04], [.52, .07, .5], [-.1, 0, -.08], .25); h.add(GEO.sph, '#c3ccd4', [0, .75, -.04], [.42, .14, .4], [-.1, 0, -.08], .25); h.add(GEO.thin, '#7d8891', [0, .91, -.05], [.13, .13, .4], [0, .3, 0], .1); }
  if (sp === 'igel') { h.add(GEO.sph, '#8d5a2b', [0, .68, .02], [.4, .24, .38], [-.05, 0, 0], .4); h.add(GEO.tor, '#a86f38', [0, .66, .02], [.36, .34, .22], [H - .05, 0, 0], .2); h.add(GEO.cyl, '#5e3a1b', [0, .97, 0], [.04, .2, .04], [.2, 0, .2]); }
  if (sp === 'maul') { h.add(GEO.sph, '#ffc629', [0, .6, -.03], [.47, .36, .47], [-.08, 0, 0], .2); h.add(GEO.cyl, '#ffd95c', [0, .6, .06], [.53, .05, .56], [-.08, 0, 0], .1); h.add(GEO.box, '#ffe48a', [0, .9, -.05], [.1, .12, .6], [-.08, 0, 0], .1); h.add(GEO.cyl, '#fff8d8', [0, .76, .4], [.1, .1, .1], [H, 0, 0], .1); }
  head.add(h.mesh()); rig.add(head);

  // Arme und Füße
  const arm = s => { const a = new Builder(), big = sp === 'maul'; a.add(GEO.sph, P.fur, [0, -.14, .06], [.15, .27, .16], [-.4, 0, 0]); a.add(GEO.sph, P.limb, [0, -.32, .2], big ? [.22, .12, .24] : [.14, .13, .15]); if (big) for (let k = -1; k < 2; k++) a.add(GEO.cone, '#fff2e0', [k * .1, -.33, .44], [.04, .15, .04], [H, 0, 0]); const p = new THREE.Group(); p.position.set(s * .53, 1.05, .08); p.add(a.mesh()); rig.add(p); return p; };
  const foot = s => { const m = new Builder().add(GEO.sph, P.limb, [0, .1, .1], [.2, .12, .31]).mesh(); m.position.set(s * .25, 0, 0); g.add(m); return m; };
  const hold = new THREE.Group(); hold.position.set(.42, .95, .35); rig.add(hold);
  g.userData = { rig, head, armL: arm(-1), armR: arm(1), footL: foot(-1), footR: foot(1), hold };
  return g;
}

// ---------- Geräte: Blickrichtung +z ----------
function gnome(b, x = 0, y = 0, z = 0, s = 1) {
  const a = (geo, c, p, sc, r, gr) => b.add(geo, c, [x + p[0] * s, y + p[1] * s, z + p[2] * s], sc.map(v => v * s), r, gr);
  a(GEO.cyl, '#3a5fa8', [0, .32, 0], [.27, .5, .23]); a(GEO.cyl, '#2b2118', [0, .3, 0], [.285, .08, .245]);
  a(GEO.sph, '#4d3a2a', [-.13, .06, .07], [.13, .09, .19]); a(GEO.sph, '#4d3a2a', [.13, .06, .07], [.13, .09, .19]);
  a(GEO.sph, '#f0b48c', [0, .72, 0], [.23, .21, .21]); a(GEO.sph, '#ffffff', [0, .58, .12], [.21, .26, .14]); a(GEO.sph, '#e88a6a', [0, .72, .22], [.06, .055, .06]);
  a(GEO.cone, '#2fa84f', [0, 1.08, -.02], [.25, .58, .25], [-.12, 0, .06]);
  for (const k of [-1, 1]) { a(GEO.lo, '#1a1a20', [k * .09, .78, .18], [.028, .035, .02]); a(GEO.sph, '#3a5fa8', [k * .27, .42, .06], [.09, .19, .1], [-.5, 0, 0]); }
}
const WMODEL = {
  kartoffel(b) { b.add(GEO.cyl, '#8b98a3', [0, 0, .25], [.13, 1.05, .13], [H, 0, 0]); b.add(GEO.funnel, '#6d7a85', [0, 0, .85], [.22, .28, .22], [H, 0, 0], .2); b.add(GEO.cyl, '#d9402f', [0, 0, .05], [.15, .12, .15], [H, 0, 0]); b.add(GEO.sph, '#b98a4a', [0, .03, .9], [.14, .12, .17]); b.add(GEO.box, '#7a4a26', [0, -.18, -.05], [.09, .28, .12], [.3, 0, 0]); },
  zwerg(b) { gnome(b, 0, -.25, .15, .62); },
  erbse(b) { b.add(GEO.box, '#8d5a2b', [0, -.06, -.2], [.12, .2, .55], [.12, 0, 0]); for (const s of [-1, 1]) b.add(GEO.cyl, '#5fae35', [s * .075, .04, .5], [.07, 1, .07], [H, 0, 0]); for (let i = 0; i < 4; i++) b.add(GEO.sph, '#a6e05a', [0, .12, .2 + i * .2], .075); },
  schaufel(b) { b.add(GEO.cyl, '#a9713a', [0, 0, .15], [.045, 1.1, .045], [H, 0, 0]); b.add(GEO.sph, '#97a4af', [0, 0, .92], [.21, .05, .32]); b.add(GEO.box, '#d9402f', [0, 0, -.42], [.26, .07, .08]); },
  moerser(b) { b.add(GEO.pot, '#4c5a3a', [0, 0, .3], [.3, .8, .3], [H, 0, 0]); b.add(GEO.tor, '#7d9150', [0, 0, .7], [.29, .29, .25]); b.add(GEO.sph, '#5d3a22', [0, 0, .68], [.24, .24, .16]); b.add(GEO.cone, '#8fd14a', [.05, .16, .78], [.06, .22, .05], [.6, 0, 0]); b.add(GEO.cyl, '#7a4a26', [0, -.26, .1], [.06, .3, .06]); },
  bienen(b) { for (let i = 0; i < 5; i++) b.add(GEO.tor, i % 2 ? '#e0a83a' : '#f2c04e', [0, -.18 + i * .12, .3], [.29 - i * i * .014, .29 - i * i * .014, .3], [H, 0, 0], .2); b.add(GEO.sph, '#d29a30', [0, .05, .3], [.27, .32, .27]); b.add(GEO.sph, '#3a2412', [0, -.1, .58], [.08, .1, .04]); b.add(GEO.sph, '#ffd23a', [.3, .3, .45], [.08, .06, .06]); b.add(GEO.sph, '#ffd23a', [-.34, .12, .5], [.08, .06, .06]); },
  rechen(b) { b.add(GEO.cyl, '#b77b3e', [0, 0, .2], [.045, 1.5, .045], [H, 0, 0]); b.add(GEO.box, '#d9402f', [0, 0, .95], [.6, .07, .07]); for (let i = -2; i < 3; i++) b.add(GEO.spike, '#c9d1d8', [i * .12, .11, .97], [.03, .2, .03]); },
  maeher(b) { b.add(GEO.sph, '#d9402f', [0, .02, .3], [.33, .2, .42]); b.add(GEO.box, '#2a2f36', [0, -.1, .3], [.6, .1, .72]); for (const x of [-1, 1]) for (const z of [0, .55]) b.add(GEO.cyl, '#1c1f24', [x * .33, -.12, z + .03], [.13, .1, .13], [0, 0, H]); for (const x of [-1, 1]) b.add(GEO.sph, '#fff6c0', [x * .13, .06, .67], .07); b.add(GEO.cyl, '#ffd23a', [0, .22, .2], [.06, .1, .06]); },
  tee(b) { b.add(GEO.sph, '#3fae8a', [0, 0, .25], [.3, .25, .3]); b.add(GEO.cyl, '#2f8c6c', [0, .22, .25], [.15, .06, .15]); b.add(GEO.sph, '#ffd23a', [0, .29, .25], .06); b.add(GEO.cyl, '#3fae8a', [0, .06, .62], [.055, .32, .055], [.9, 0, 0]); b.add(GEO.thin, '#2f8c6c', [0, .02, -.08], [.17, .17, .3], [0, H, 0]); b.add(GEO.sph, '#ffffff', [.22, .02, .4], [.07, .07, .05]); },
  blaeser(b) { b.add(GEO.sph, '#ff8a1c', [0, 0, 0], [.24, .24, .32]); b.add(GEO.cyl, '#2a2f36', [0, -.03, .55], [.1, .8, .1], [H, 0, 0]); b.add(GEO.funnel, '#2a2f36', [0, -.03, 1], [.17, .2, .17], [-H, 0, 0]); b.add(GEO.box, '#2a2f36', [0, .25, 0], [.07, .1, .3]); },
  kaffee(b) { b.add(GEO.cyl, '#ffffff', [0, 0, .25], [.2, .34, .2]); b.add(GEO.cyl, '#4a2a16', [0, .165, .25], [.17, .02, .17]); b.add(GEO.thin, '#ffffff', [.22, 0, .25], [.12, .12, .4]); b.add(GEO.cyl, '#d9402f', [0, -.03, .25], [.205, .1, .205]); },
};
function melon(b, z, s) { b.add(GEO.sph, '#3f9a3a', [0, 0, z], [s, s, s * 1.2]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.add(GEO.lo, '#1f5a2a', [Math.sin(a) * s * .9, Math.cos(a) * s * .9, z], [s * .16, s * .16, s * .85], [0, 0, 0], .1); } b.add(GEO.cyl, '#8d6a3a', [0, s * .2, z - s * 1.25], [.03, .16, .03], [H, 0, 0]); }
function snail(b, y, z, s) { b.add(GEO.sph, '#d9a35a', [0, y - .1 * s, z], [.2 * s, .13 * s, .5 * s]); b.add(GEO.sph, '#d9a35a', [0, y + .08 * s, z + .42 * s], [.16 * s, .2 * s, .16 * s]); b.add(GEO.tor, '#a83f6a', [0, y + .2 * s, z - .1 * s], [.27 * s, .27 * s, .5 * s], [0, H, 0]); b.add(GEO.sph, '#d8628f', [0, y + .2 * s, z - .1 * s], [.17 * s, .22 * s, .22 * s]); for (const k of [-1, 1]) { b.add(GEO.cyl, '#d9a35a', [k * .08 * s, y + .33 * s, z + .5 * s], [.025 * s, .26 * s, .025 * s]); b.add(GEO.lo, '#ffffff', [k * .08 * s, y + .48 * s, z + .52 * s], .07 * s); } }
function cucumber(b, z) { b.add(GEO.sph, '#4f9a30', [0, 0, z], [.17, .17, .62]); for (let i = 0; i < 6; i++) b.add(GEO.lo, '#9fd45a', [Math.sin(i * 2.1) * .16, Math.cos(i * 2.1) * .16, z - .35 + i * .14], .045); for (let i = 0; i < 3; i++) b.add(GEO.box, '#ffc629', [Math.sin(i * 2.09) * .2, Math.cos(i * 2.09) * .2, z - .5], [.05, .26, .28], [0, 0, -i * 2.09]); }
function root(b, z, s) { b.add(GEO.cone, '#e7dccb', [0, 0, z + .2 * s], [.24 * s, .85 * s, .24 * s], [H, 0, 0]); b.add(GEO.sph, '#a83f7a', [0, 0, z - .22 * s], [.25 * s, .25 * s, .2 * s]); for (let i = 0; i < 3; i++) b.add(GEO.tor, '#8a8f96', [0, 0, z + (.05 + i * .17) * s], [(.22 - i * .05) * s, (.22 - i * .05) * s, .12 * s], [.25, 0, 0]); for (let i = -1; i < 2; i++) b.add(GEO.sph, '#5fae35', [i * .11 * s, .03, z - .52 * s], [.07 * s, .05 * s, .24 * s], [0, i * -.4, 0]); }
function pepper(b, z, s) { for (let i = 0; i < 5; i++) b.add(GEO.sph, i % 2 ? '#e5392a' : '#d42a1c', [0, -.02 * i * i * s, z + (i * .16 - .25) * s], [(.17 - i * .025) * s, (.17 - i * .025) * s, .17 * s]); b.add(GEO.cyl, '#5fae35', [0, .03, z - .45 * s], [.05 * s, .2 * s, .05 * s], [H + .3, 0, 0]); }
function goose(b, y, z, s) { b.add(GEO.sph, '#ffffff', [0, y, z], [.3 * s, .28 * s, .48 * s]); b.add(GEO.cone, '#f2f2ee', [0, y + .12 * s, z - .5 * s], [.16 * s, .35 * s, .1 * s], [-1.1, 0, 0]); b.add(GEO.cyl, '#ffffff', [0, y + .38 * s, z + .36 * s], [.09 * s, .62 * s, .09 * s], [.2, 0, 0]); b.add(GEO.sph, '#ffffff', [0, y + .72 * s, z + .46 * s], [.14 * s, .14 * s, .18 * s]); b.add(GEO.cone, '#ff9f1c', [0, y + .7 * s, z + .7 * s], [.08 * s, .24 * s, .06 * s], [H, 0, 0]); for (const k of [-1, 1]) { b.add(GEO.lo, '#1a1a20', [k * .11 * s, y + .76 * s, z + .54 * s], .035 * s); b.add(GEO.sph, '#e6e8ea', [k * .28 * s, y + .05 * s, z - .05 * s], [.08 * s, .18 * s, .34 * s]); b.add(GEO.cyl, '#ff9f1c', [k * .13 * s, y - .34 * s, z], [.035 * s, .24 * s, .035 * s]); } b.add(GEO.box, '#2f7de1', [0, y + .2 * s, z + .33 * s], [.24 * s, .1 * s, .24 * s]); }
function giant(b, z, s) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.add(GEO.sph, i % 2 ? '#e0601a' : '#ff8a2a', [Math.sin(a) * s * .5, 0, z + Math.cos(a) * s * .5], [s * .46, s * .78, s * .58], [0, a, 0], .4); } b.add(GEO.cyl, '#4f7a2a', [0, s * .85, z], [s * .13, s * .4, s * .13], [.2, 0, .2]); b.add(GEO.sph, '#ffe27a', [s * .3, s * 1.08, z], s * .13, [0, 0, 0], 0); }
// Starrluftschiff, fliegt in Richtung +z
function makeZeppelin() {
  const g = new THREE.Group(), b = new Builder(), prof = [[-14, 0], [-12.6, 1.05], [-10, 2.05], [-6, 2.95], [-1, 3.35], [4, 3.3], [8, 2.85], [11, 2], [13, 1], [13.9, 0]], n = Look.retro ? 12 : 24;
  const hull = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(Math.max(p[1], .001), p[0])), n); b.add(hull, '#c9ced4', [0, 0, 0], 1, [H, 0, 0], .28);
  for (const [z, r] of [[-10, 2.05], [-6, 2.95], [-1, 3.35], [4, 3.3], [8, 2.85], [11, 2]]) b.add(new THREE.TorusGeometry(r + .02, .06, 4, n), '#8d949c', [0, 0, z], 1, [0, 0, 0], .3);
  for (let i = 0; i < 4; i++) { const a = i * H, x = Math.sin(a), y = Math.cos(a); b.add(GEO.box, '#9aa1a9', [x * 2.6, y * 2.6, -11.4], x ? [3.4, .16, 3.6] : [.16, 3.4, 3.6]); b.add(GEO.box, '#5d656e', [x * 2.7, y * 2.7, -13.6], x ? [3, .14, 1] : [.14, 3, 1]); }
  b.add(GEO.box, '#4a5058', [0, -3.75, 5], [1.5, 1.2, 4.6]); b.add(GEO.box, '#dfe8ec', [0, -3.6, 5.1], [1.56, .42, 4.1], [0, 0, 0], .05); for (let i = 0; i < 5; i++) b.add(GEO.box, '#4a5058', [0, -3.6, 3.4 + i * .85], [1.6, .46, .12]); b.add(GEO.box, '#4a5058', [0, -3.3, 5], [1.1, .7, 4]);
  b.add(GEO.box, '#5d4a38', [0, -3.5, -2.5], [1.3, .7, 3]); const props = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -6], [1, -6]]) { const X = x * 3.6, Y = -2.2; b.add(GEO.sph, '#5d656e', [X, Y, z], [.42, .42, .95]); b.add(GEO.box, '#5d656e', [x * 2.7, Y + .4, z], [1.7, .12, .2], [0, 0, x * -.45]); const p = new Builder().add(GEO.box, '#3a2f26', [0, 0, 0], [.16, 2.1, .06]).add(GEO.sph, '#8d949c', [0, 0, 0], .15).mesh(); p.position.set(X, Y, z - 1); g.add(p); props.push(p); }
  g.add(b.mesh()); g.userData.props = props; return g;
}
// ---------- Echte Waffen ----------
const ST = '#4b5158', SD = '#2f3338', WD = '#7c5230', OL = '#5c6640';
const tube = (b, c, r, l, x, y, z) => b.add(GEO.cyl, c, [x, y, z], [r, l, r], [H, 0, 0]);
function shell(b, c, s) { tube(b, c, .2 * s, .5 * s, 0, 0, 0); b.add(GEO.cone, SD, [0, 0, .42 * s], [.2 * s, .36 * s, .2 * s], [H, 0, 0]); for (let i = 0; i < 4; i++) b.add(GEO.box, SD, [Math.sin(i * H) * .2 * s, Math.cos(i * H) * .2 * s, -.34 * s], i % 2 ? [.22 * s, .04 * s, .26 * s] : [.04 * s, .22 * s, .26 * s]); tube(b, '#c9a23c', .205 * s, .07 * s, 0, 0, .12 * s); }
function pineapple(b, y, z, s) { b.add(GEO.sph, OL, [0, y, z], [.24 * s, .3 * s, .24 * s]); for (let k = -1; k < 2; k++) b.add(GEO.cyl, '#454d30', [0, y + k * .12 * s, z], [.245 * s, .025 * s, .245 * s]); b.add(GEO.cyl, ST, [0, y + .32 * s, z], [.09 * s, .12 * s, .09 * s]); b.add(GEO.box, '#8d949c', [.12 * s, y + .2 * s, z], [.04 * s, .34 * s, .08 * s], [0, 0, .35]); b.add(GEO.thin, '#c9a23c', [-.15 * s, y + .36 * s, z], [.09 * s, .09 * s, .2 * s]); }
function sticks(b, z, s) { for (const [x, y] of [[-.13, -.08], [.13, -.08], [0, .14]]) { tube(b, '#c8352a', .125 * s, .75 * s, x * s, y * s, z); tube(b, '#e8d8b0', .127 * s, .05 * s, x * s, y * s, z + .34 * s); } b.add(GEO.box, SD, [0, 0, z], [.56 * s, .46 * s, .1 * s]); b.add(GEO.cyl, '#e8d8b0', [0, .26 * s, z + .42 * s], [.02 * s, .3 * s, .02 * s], [.6, 0, 0]); b.add(GEO.lo, '#ffc629', [0, .38 * s, z + .5 * s], .06 * s, [0, 0, 0], 0); }
function bottle(b, z, s) { b.add(GEO.cyl, '#4c7a4a', [0, -.08 * s, z], [.17 * s, .42 * s, .17 * s]); b.add(GEO.cone, '#4c7a4a', [0, .2 * s, z], [.17 * s, .2 * s, .17 * s]); b.add(GEO.cyl, '#5f915c', [0, .32 * s, z], [.06 * s, .2 * s, .06 * s]); b.add(GEO.box, '#e8d8b0', [.03 * s, .45 * s, z], [.09 * s, .16 * s, .05 * s], [0, 0, -.3]); b.add(GEO.cone, '#ff8a1c', [.06 * s, .62 * s, z], [.08 * s, .24 * s, .08 * s], [0, 0, 0], 0); }
function charge(b, z, s) { b.add(GEO.cyl, OL, [0, 0, z], [.26 * s, .24 * s, .26 * s]); b.add(GEO.cyl, SD, [0, .14 * s, z], [.13 * s, .06 * s, .13 * s]); for (let i = 0; i < 4; i++) b.add(GEO.box, '#8d949c', [Math.sin(i * H) * .27 * s, -.02 * s, z + Math.cos(i * H) * .27 * s], [.1 * s, .18 * s, .1 * s]); b.add(GEO.lo, '#e5392a', [0, .19 * s, z], .05 * s, [0, 0, 0], 0); }
function disc(b, y, z, s) { b.add(GEO.cyl, OL, [0, y, z], [.42 * s, .16 * s, .42 * s]); b.add(GEO.cyl, SD, [0, y + .1 * s, z], [.17 * s, .08 * s, .17 * s]); for (let i = 0; i < 4; i++) b.add(GEO.box, '#454d30', [Math.sin(i * H) * .3 * s, y + .09 * s, z + Math.cos(i * H) * .3 * s], [.1 * s, .04 * s, .1 * s]); }
const stock = b => { b.add(GEO.box, WD, [0, -.05, -.12], [.1, .17, .55], [.14, 0, 0]); b.add(GEO.box, WD, [0, -.1, -.42], [.1, .26, .16]); };
Object.assign(WMODEL, {
  pistole(b) { b.add(GEO.box, ST, [0, .03, .32], [.1, .13, .52]); b.add(GEO.box, WD, [0, -.14, .13], [.095, .28, .14], [.25, 0, 0]); b.add(GEO.box, SD, [0, -.07, .27], [.03, .1, .16]); tube(b, SD, .035, .06, 0, .04, .6); },
  schrot(b) { stock(b); for (const x of [-.06, .06]) { tube(b, ST, .058, 1.05, x, .05, .62); tube(b, SD, .045, .04, x, .05, 1.15); } b.add(GEO.box, WD, [0, -.03, .55], [.15, .1, .42]); b.add(GEO.box, SD, [0, 0, .12], [.15, .16, .2]); },
  mg(b) { stock(b); b.add(GEO.box, ST, [0, .02, .2], [.17, .22, .55]); tube(b, SD, .1, .6, 0, .04, .75); tube(b, ST, .045, .3, 0, .04, 1.15); b.add(GEO.cyl, OL, [0, -.17, .25], [.17, .16, .17], [0, 0, H]); for (const s of [-1, 1]) b.add(GEO.cyl, SD, [s * .12, -.17, 1], [.025, .42, .025], [0, 0, s * .5]); },
  sniper(b) { stock(b); tube(b, ST, .042, 1.3, 0, .03, .8); tube(b, SD, .06, .14, 0, .03, 1.45); b.add(GEO.box, WD, [0, -.03, .38], [.1, .1, .6]); tube(b, SD, .062, .46, 0, .19, .16); tube(b, SD, .088, .1, 0, .19, .4); b.add(GEO.sph, '#8fd3ff', [0, .19, .45], [.07, .07, .02]); for (const z of [.04, .28]) b.add(GEO.box, SD, [0, .11, z], [.04, .1, .05]); b.add(GEO.box, ST, [.1, .04, .08], [.14, .03, .03]); },
  granatwerfer(b) { stock(b); tube(b, ST, .12, .62, 0, .04, .62); tube(b, SD, .135, .07, 0, .04, .94); b.add(GEO.cyl, OL, [0, -.03, .22], [.22, .28, .22], [H, 0, 0]); for (let i = 0; i < 5; i++) tube(b, '#c9a23c', .05, .3, Math.sin(i * 1.257) * .13, -.03 + Math.cos(i * 1.257) * .13, .22); b.add(GEO.box, WD, [0, -.2, .55], [.08, .2, .1]); },
  rakete(b) { tube(b, OL, .14, 1.45, 0, .1, .3); tube(b, SD, .17, .1, 0, .1, -.42); b.add(GEO.cone, '#c8352a', [0, .1, 1.2], [.13, .42, .13], [H, 0, 0]); b.add(GEO.box, WD, [0, -.12, .15], [.08, .26, .1]); b.add(GEO.box, SD, [0, .28, .35], [.04, .14, .16]); },
  granate(b) { pineapple(b, 0, .25, 1); }, dynamit(b) { sticks(b, .2, .95); }, mine(b) { disc(b, 0, .3, 1); },
  moersergr(b) { b.add(GEO.cyl, ST, [0, .1, .4], [.15, 1, .15], [.7, 0, 0]); b.add(GEO.cyl, SD, [0, .47, .7], [.17, .08, .17], [.7, 0, 0]); b.add(GEO.cyl, OL, [0, -.32, .05], [.36, .07, .36]); for (const s of [-1, 1]) b.add(GEO.cyl, SD, [s * .17, -.08, .62], [.03, .62, .03], [-.2, 0, s * .35]); },
  flammen(b) { for (const x of [-.13, .13]) b.add(GEO.cyl, '#a83a2a', [x, .02, -.15], [.12, .55, .12]); tube(b, ST, .05, .85, 0, -.02, .5); b.add(GEO.cone, SD, [0, -.02, .98], [.1, .2, .1], [-H, 0, 0]); b.add(GEO.lo, '#ffc629', [0, -.02, 1.1], [.07, .07, .12], [0, 0, 0], 0); b.add(GEO.box, WD, [0, -.17, .35], [.07, .24, .09]); },
  karabiner(b) { stock(b); tube(b, ST, .045, 1.15, 0, .04, .72); b.add(GEO.box, WD, [0, -.02, .52], [.1, .1, .8]); b.add(GEO.cyl, ST, [.1, .05, .12], [.03, .16, .03], [0, 0, H]); b.add(GEO.box, SD, [0, .11, 1.2], [.02, .07, .04]); },
  messer(b) { b.add(GEO.box, '#b9c2ca', [0, 0, .5], [.05, .14, .62]); b.add(GEO.cone, '#b9c2ca', [0, 0, .88], [.045, .2, .1], [H, 0, 0]); b.add(GEO.box, SD, [0, 0, .17], [.08, .28, .06]); b.add(GEO.cyl, WD, [0, 0, -.02], [.06, .34, .06], [H, 0, 0]); },
  revolver(b) { tube(b, ST, .05, .46, 0, .06, .46); b.add(GEO.cyl, SD, [0, .03, .17], [.11, .2, .11], [H, 0, 0]); b.add(GEO.box, WD, [0, -.16, .02], [.09, .3, .13], [.35, 0, 0]); b.add(GEO.box, SD, [0, .13, .02], [.03, .08, .06]); },
  mp(b) { b.add(GEO.box, ST, [0, .02, .25], [.12, .16, .62]); tube(b, SD, .05, .3, 0, .04, .68); b.add(GEO.box, SD, [0, -.24, .38], [.07, .38, .1], [-.12, 0, 0]); b.add(GEO.box, WD, [0, -.15, .05], [.08, .22, .11], [.25, 0, 0]); b.add(GEO.box, ST, [0, .02, -.2], [.05, .05, .4]); b.add(GEO.box, ST, [0, -.06, -.4], [.06, .22, .04]); },
  sturm(b) { stock(b); b.add(GEO.box, SD, [0, .02, .2], [.13, .19, .6]); tube(b, ST, .045, .75, 0, .05, .85); b.add(GEO.box, OL, [0, .02, .7], [.12, .13, .36]); b.add(GEO.box, ST, [0, -.22, .32], [.07, .34, .13], [-.25, 0, 0]); b.add(GEO.box, SD, [0, .19, .2], [.05, .07, .26]); },
  molotow(b) { bottle(b, .2, 1); }, haft(b) { charge(b, .2, 1); },
  panzerfaust(b) { tube(b, OL, .09, 1.2, 0, .1, .15); b.add(GEO.cone, '#8a7a4a', [0, .1, 1.05], [.24, .5, .24], [H, 0, 0]); b.add(GEO.cone, '#8a7a4a', [0, .1, .72], [.24, .22, .24], [-H, 0, 0]); b.add(GEO.box, SD, [0, .24, .3], [.04, .14, .05]); b.add(GEO.box, WD, [0, -.08, .1], [.07, .22, .09]); },
  streu(b) { shell(b, '#7a6a3a', 1.1); for (let i = 0; i < 6; i++) b.add(GEO.sph, '#c8352a', [Math.sin(i * 1.05) * .23, Math.cos(i * 1.05) * .23, -.02], .075); },
  artillerie(b) { b.add(GEO.box, OL, [0, -.05, .25], [.62, .42, .3]); b.add(GEO.box, SD, [0, .02, .42], [.46, .2, .04]); b.add(GEO.cyl, SD, [.24, .42, .2], [.02, .6, .02]); for (const x of [-.14, 0, .14]) b.add(GEO.cyl, '#c9a23c', [x, -.16, .43], [.045, .05, .045], [H, 0, 0]); b.add(GEO.cyl, SD, [-.36, .06, .25], [.07, .32, .07], [.3, 0, 0]); },
  gatling(b) { for (let i = 0; i < 6; i++) tube(b, ST, .04, 1.05, Math.sin(i * 1.047) * .11, .04 + Math.cos(i * 1.047) * .11, .82); for (const z of [.45, 1.2]) tube(b, SD, .19, .07, 0, .04, z); b.add(GEO.box, OL, [0, .02, .12], [.3, .32, .46]); b.add(GEO.cyl, '#c9a23c', [-.24, -.14, .12], [.17, .22, .17], [0, 0, H]); b.add(GEO.box, WD, [0, -.24, .02], [.09, .26, .12]); b.add(GEO.box, WD, [0, .27, .35], [.08, .08, .3]); },
  salve(b) { b.add(GEO.box, OL, [0, .08, .3], [.62, .42, 1]); for (const x of [-.2, 0, .2]) for (const y of [-.03, .19]) { tube(b, SD, .085, .04, x, y, .81); b.add(GEO.cone, '#c8352a', [x, y, .88], [.07, .18, .07], [H, 0, 0]); } b.add(GEO.box, WD, [0, -.24, .1], [.09, .28, .12]); },
  panzerb(b) { stock(b); tube(b, ST, .07, 1.6, 0, .03, .95); b.add(GEO.box, SD, [0, .03, 1.78], [.24, .13, .16]); b.add(GEO.box, OL, [0, .01, .3], [.17, .22, .7]); tube(b, SD, .075, .55, 0, .24, .18); tube(b, SD, .11, .12, 0, .24, .46); b.add(GEO.sph, '#ffd34d', [0, .24, .52], [.09, .09, .02]); for (const s of [-1, 1]) b.add(GEO.cyl, SD, [s * .16, -.2, 1.15], [.03, .5, .03], [0, 0, s * .5]); },
  luft(b) { planeParts(b, .16); }, bombe(b) { shell(b, SD, 1.25); },
  verband(b) { b.add(GEO.box, '#f4f1ea', [0, 0, .25], [.8, .55, .4]); b.add(GEO.box, '#2f9a55', [0, 0, .46], [.36, .12, .03], [0, 0, 0], 0); b.add(GEO.box, '#2f9a55', [0, 0, .46], [.12, .36, .03], [0, 0, 0], 0); b.add(GEO.thin, SD, [0, .3, .25], [.14, .12, .4]); },
});
function planeParts(b, s) { const a = (g, c, p, q, r, k) => b.add(g, c, p.map(v => v * s), q.map(v => v * s), r, k); a(GEO.sph, OL, [0, 0, 0], [.75, .8, 4.2]); a(GEO.box, OL, [0, -.25, .9], [11, .16, 1.7]); a(GEO.box, '#6f7a4c', [0, 1.5, 1], [9.4, .14, 1.5]); for (const x of [-3, 3]) a(GEO.box, WD, [x, .6, 1], [.1, 1.8, .1]); a(GEO.box, OL, [0, .15, -3.7], [3.6, .12, 1.1]); a(GEO.box, '#c9a23c', [0, .8, -3.8], [.12, 1.5, 1.1]); a(GEO.cyl, SD, [0, 0, 3.7], [.72, .7, .72], [H, 0, 0]); a(GEO.sph, '#a9c7d6', [0, .75, .2], [.45, .4, .7]); }
function makeBullet() { const b = new Builder(); tube(b, '#c98a3a', .07, .26, 0, 0, 0); b.add(GEO.cone, '#e0a85a', [0, 0, .21], [.07, .2, .07], [H, 0, 0]); tube(b, '#8a5a24', .073, .04, 0, 0, -.06); return b.mesh(); }
function makePlane() { const g = new THREE.Group(), b = new Builder(); planeParts(b, 1); g.add(b.mesh()); const p = new Builder().add(GEO.box, WD, [0, 0, 0], [.2, 3, .08]).mesh(); p.position.z = 4.2; g.add(p); g.userData.prop = p; return g; }
Object.assign(WMODEL, {
  gurke(b) { cucumber(b, .45); b.add(GEO.box, '#8d5a2b', [0, -.2, .25], [.12, .1, .9]); b.add(GEO.box, '#8d5a2b', [0, -.36, .05], [.09, .26, .12]); },
  schnecke(b) { snail(b, 0, .3, .9); }, melone(b) { melon(b, .35, .33); },
  tauben(b) { b.add(GEO.sph, '#8fa3b8', [0, 0, .3], [.22, .2, .36]); b.add(GEO.sph, '#5f7a8f', [0, .22, .55], .15); b.add(GEO.cone, '#ff9f1c', [0, .2, .74], [.05, .13, .05], [H, 0, 0]); for (const k of [-1, 1]) { b.add(GEO.sph, '#b9c8d6', [k * .3, .1, .25], [.3, .04, .2], [0, 0, k * .5]); b.add(GEO.lo, '#1a1a20', [k * .1, .26, .64], .035); } b.add(GEO.pot, '#c8623a', [0, -.32, .3], [.15, .2, .15]); b.add(GEO.cyl, '#dd7a4e', [0, -.22, .3], [.17, .06, .17]); },
  ruebe(b) { root(b, .4, 1); }, chili(b) { pepper(b, .35, 1); },
  pusteblume(b) { b.add(GEO.cyl, '#7fae4a', [0, 0, 0], [.05, .8, .05], [H, 0, 0]); b.add(GEO.sph, '#ffffff', [0, 0, .62], .33); for (let i = 0; i < 12; i++) b.add(GEO.spike, '#e4ecf2', [Math.sin(i * 2.4) * .34, Math.cos(i * 2.4) * .34, .62 + Math.sin(i * 1.7) * .18], .07); },
  gans(b) { goose(b, 0, .2, .72); },
  rohrpost(b) { b.add(GEO.cyl, '#c9843a', [0, 0, .3], [.2, .8, .2], [H, 0, 0]); for (const z of [-.08, .3, .68]) b.add(GEO.cyl, '#8a5a26', [0, 0, z], [.24, .1, .24], [H, 0, 0]); b.add(GEO.sph, '#ffffff', [0, 0, .78], [.17, .17, .1]); b.add(GEO.box, '#e5392a', [0, .23, .3], [.14, .06, .3]); },
  wall(b) { for (let y = 0; y < 3; y++) for (let i = 0; i < 3 - y; i++) b.add(GEO.sph, (i + y) % 2 ? '#a8987a' : '#8f8168', [(i - (2 - y) / 2) * .42, y * .22 - .2, .25], [.25, .14, .2]); },
  riese(b) { giant(b, .4, .42); },
  schlauch(b) { b.add(GEO.tor, '#2fa86a', [0, -.12, 0], [.26, .26, .3], [0, H, 0]); b.add(GEO.cyl, '#2fa86a', [0, 0, .35], [.06, .5, .06], [H, 0, 0]); b.add(GEO.cone, '#ffc629', [0, 0, .75], [.12, .35, .12], [-H, 0, 0]); b.add(GEO.cyl, '#ff8a1c', [0, 0, .55], [.09, .12, .09], [H, 0, 0]); },
});
function weaponModel(id) { const b = new Builder(); WMODEL[id](b); return b.mesh(MAT2); }
function projectileModel(id) {
  const b = new Builder();
  if (id === 'molotow') bottle(b, 0, 1.1); else if (id === 'haft') charge(b, 0, 1.15); else if (id === 'panzerfaust') { shell(b, '#8a7a4a', 1.2); } else if (id === 'streu') WMODEL.streu(b); else if (id === 'streuteil') { b.add(GEO.sph, '#7a6a3a', [0, 0, 0], .19); b.add(GEO.box, '#c8352a', [0, .02, 0], [.4, .06, .06]); } else if (id === 'artgranate') shell(b, ST, 1.05); else if (id === 'raketchen') { shell(b, OL, .75); b.add(GEO.cone, '#ff9f1c', [0, 0, -.45], [.11, .4, .11], [-H, 0, 0], 0); }
  else if (id === 'kartoffel') { b.add(GEO.sph, '#b98a4a', [0, 0, 0], [.3, .25, .38]); b.add(GEO.lo, '#8a6230', [.18, .12, .12], .05); b.add(GEO.lo, '#8a6230', [-.1, .2, -.1], .05); b.add(GEO.cone, '#8fd14a', [0, .28, .05], [.05, .2, .05]); }
  else if (id === 'zwerg') gnome(b, 0, -.5, 0, .85);
  else if (id === 'moerser') { b.add(GEO.sph, '#5d3a22', [0, 0, 0], .48); b.add(GEO.sph, '#7a5230', [.25, .2, .1], .22); b.add(GEO.sph, '#ff9f1c', [-.25, .15, .25], [.18, .06, .12], [.4, .3, 0]); b.add(GEO.cone, '#8fd14a', [0, .5, 0], [.09, .35, .06], [0, 0, .3]); }
  else if (id === 'bienen') WMODEL.bienen(b);
  else if (id === 'brummer') { b.add(GEO.sph, '#ffd23a', [0, 0, 0], [.2, .18, .28]); b.add(GEO.cyl, '#2a2118', [0, 0, 0], [.205, .07, .19], [H, 0, 0]); for (const s of [-1, 1]) b.add(GEO.sph, '#eaf7ff', [s * .2, .18, 0], [.18, .03, .1], [0, 0, s * .5], 0); }
  else if (id === 'granatwerfer') shell(b, OL, .8); else if (id === 'moersergr') shell(b, ST, 1.1); else if (id === 'rakete') { shell(b, OL, 1.05); b.add(GEO.cone, '#ff9f1c', [0, 0, -.62], [.15, .5, .15], [-H, 0, 0], 0); } else if (id === 'fliegerbombe') shell(b, SD, 1.2); else if (id === 'grossbombe') shell(b, SD, 2.6); else if (id === 'granate') pineapple(b, 0, 0, 1.15); else if (id === 'dynamit') sticks(b, 0, 1.1); else if (id === 'mine') disc(b, 0, 0, 1.25);
  else if (id === 'gurke') cucumber(b, 0); else if (id === 'schnecke') snail(b, 0, 0, .95); else if (id === 'melone') melon(b, 0, .4); else if (id === 'kern') b.add(GEO.lo, '#2a1a14', [0, 0, 0], [.12, .1, .2]);
  else if (id === 'ruebe') root(b, 0, 1.3); else if (id === 'chili') pepper(b, 0, 1.3); else if (id === 'pusteblume') WMODEL.pusteblume(b); else if (id === 'gans') goose(b, .28, 0, 1.15); else if (id === 'riese') giant(b, 0, .95);
  else if (id === 'schirmchen') { b.add(GEO.cyl, '#cfd8dd', [0, .3, 0], [.02, .7, .02]); b.add(GEO.cone, '#ffffff', [0, .72, 0], [.42, .22, .42], [Math.PI, 0, 0]); b.add(GEO.lo, '#7a5a34', [0, -.08, 0], [.08, .16, .08]); }
  else if (id === 'toepfchen') { b.add(GEO.pot, '#c8623a', [0, 0, 0], [.4, .6, .4]); b.add(GEO.cyl, '#dd7a4e', [0, .3, 0], [.47, .16, .47]); b.add(GEO.sph, '#6cb52d', [0, .5, 0], [.3, .25, .3]); b.add(GEO.sph, '#ff5c8a', [0, .75, 0], .17); }
  else if (id === 'maeher') WMODEL.maeher(b); else if (id === 'rechen') WMODEL.rechen(b);
  return b.mesh(MAT2);
}

// ---------- Requisiten ----------  r/h = Kollisionszylinder
const PROPS = {
  stumpf: { r: .5, h: 3.6, hp: 30, bits: '#3d332b', make(b, r) { const l = r() * .3 - .15, h = 2.6 + r() * 1.6; b.add(GEO.cyl, '#453a31', [0, h / 2, 0], [.27, h, .27], [l, 0, l]); b.add(GEO.spike, '#54473b', [-l * h * .5, h + .15, l * h * .5], [.27, .8, .27], [l, 0, l]); for (const s of [-1, 1]) b.add(GEO.cone, '#453a31', [s * .5, h * (.6 + s * .12), 0], [.1, 1.3, .1], [0, 0, s * -.95]); for (let i = 0; i < 3; i++) b.add(GEO.cone, '#3a3029', [Math.sin(i * 2.1) * .35, .12, Math.cos(i * 2.1) * .35], [.16, .7, .16], [Math.cos(i * 2.1) * 1.2, 0, -Math.sin(i * 2.1) * 1.2]); } },
  sandsack: { r: 1.35, h: 1.25, hp: 60, bits: '#8f8168', make(b) { for (let y = 0; y < 3; y++) for (let i = 0; i < 4 - y % 2; i++) b.add(GEO.sph, (i + y) % 2 ? '#8f8168' : '#7f725c', [(i - (3 - y % 2) / 2) * .78, .24 + y * .4, 0], [.47, .25, .42], [0, 0, 0], .4); } },
  draht: { r: 1.1, h: 1.2, hp: 15, bits: '#6a625a', make(b) { for (const s of [-1, 1]) { b.add(GEO.box, '#54473b', [s * 1, .6, 0], [.1, 1.5, .1], [.6, 0, 0]); b.add(GEO.box, '#54473b', [s * 1, .6, 0], [.1, 1.5, .1], [-.6, 0, 0]); } for (let i = 0; i < 5; i++) b.add(GEO.thin, '#7d756d', [-.8 + i * .4, .75, 0], [.4, .4, .3], [0, H + .25, 0], .1); } },
  mauer: { r: 1.7, h: 2.6, hp: 140, bits: '#827a70', make(b, r) { for (let y = 0; y < 5; y++) for (let i = 0; i < 5; i++) { if (y > 1 && r() < (y - 1) * .24) continue; b.add(GEO.box, ['#827a70', '#756d64', '#8d857a'][(i + y * 2) % 3], [(i - 2) * .66 + (y % 2 ? .16 : -.16), .27 + y * .52, 0], [.63, .49, .6], [0, 0, 0], .25); } for (let i = 0; i < 4; i++) b.add(GEO.box, '#756d64', [r() * 3 - 1.5, .16, .7 + r() * .5], [.45, .35, .4], [r(), r() * 3, 0]); } },
  fass: { r: .75, h: 1.6, hp: 12, boom: true, bits: '#7c4a34', make(b) { b.add(GEO.cyl, '#7c4a34', [0, .8, 0], [.66, 1.6, .66]); for (const y of [.12, .8, 1.48]) b.add(GEO.cyl, '#5e3a2b', [0, y, 0], [.71, .1, .71]); b.add(GEO.box, '#c9a23c', [0, 1.13, .64], [.4, .3, .06]); } },
  apfelbaum: { r: .7, h: 5.4, hp: 55, bits: '#8a9a4a', make(b, r) { b.add(GEO.cyl, '#6e5038', [0, 1.5, 0], [.34, 3.1, .34], [0, 0, .06]); for (const s of [-1, 1]) b.add(GEO.cyl, '#6e5038', [s * .55, 3, 0], [.14, 1.5, .14], [0, 0, s * -.8]); const c = pickR(r, [['#75803c', '#8c9446'], ['#9a7a36', '#b08a3c'], ['#5f7440', '#76884a']]); for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), d = i ? 1.15 : 0; b.add(GEO.lo, c[i % 2], [Math.sin(a) * d, 4.1 + (i % 3) * .5, Math.cos(a) * d], [1.25 + r() * .3, .95, 1.25], [r(), r() * 3, 0], .45); } for (let i = 0; i < 9; i++) { const a = i * 2.4; b.add(GEO.lo, '#c0392b', [Math.sin(a) * 2, 3.7 + (i % 4) * .38, Math.cos(a) * 2], .16, [0, 0, 0], .1); } } },
  heuballen: { r: 1.3, h: 2, hp: 40, bits: '#d9b65a', make(b) { b.add(GEO.cyl, '#cda84e', [0, 1, 0], [1.05, 1.9, 1.05], [0, 0, H], .4); for (const s of [-1, 1]) { b.add(GEO.cyl, '#e3c67a', [s * .97, 1, 0], [.8, .05, .8], [0, 0, H], .2); b.add(GEO.cyl, '#b08c3c', [s * 1, 1, 0], [.34, .05, .34], [0, 0, H], .1); b.add(GEO.cyl, '#8f6f2e', [s * .45, 1, 0], [1.08, .07, 1.08], [0, 0, H], .2); } } },
  busch: { r: .95, h: 1.3, hp: 15, bits: '#6f7a40', make(b, r) { const c = pickR(r, ['#66733c', '#7c7f42', '#5a6b46']); for (let i = 0; i < 4; i++) b.add(GEO.lo, c, [Math.sin(i * 1.7) * .5, .55 + (i % 2) * .22, Math.cos(i * 1.7) * .5], [.72, .62, .72], [0, i, 0], .45); for (let i = 0; i < 6; i++) b.add(GEO.lo, '#d8879a', [Math.sin(i) * .85, .6 + (i % 3) * .25, Math.cos(i) * .85], .1, [0, 0, 0], 0); } },
  holzstapel: { r: 1.35, h: 1.6, hp: 50, bits: '#9a7146', make(b) { for (let y = 0; y < 3; y++) for (let i = 0; i < 4 - y; i++) { const x = (i - (3 - y) / 2) * .58, h = .3 + y * .5; b.add(GEO.cyl, '#7d5a3a', [x, h, 0], [.29, 2, .29], [H, 0, 0], .3); for (const s of [-1, 1]) b.add(GEO.cyl, '#d8b27a', [x, h, s * 1.01], [.23, .03, .23], [H, 0, 0], .1); } } },
  vogelscheuche: { r: .5, h: 3.2, hp: 25, bits: '#a8553c', make(b) { b.add(GEO.cyl, '#7d5a3a', [0, 1.4, 0], [.09, 2.8, .09]); b.add(GEO.cyl, '#7d5a3a', [0, 2.1, 0], [.07, 2.5, .07], [0, 0, H]); b.add(GEO.box, '#a8553c', [0, 1.85, 0], [.85, 1.1, .4]); for (const s of [-1, 1]) { b.add(GEO.box, '#a8553c', [s * .75, 2.1, 0], [.75, .36, .34]); b.add(GEO.cone, '#d9b65a', [s * 1.25, 2.1, 0], [.16, .35, .16], [0, 0, s * H]); } b.add(GEO.box, '#e0c070', [.15, 1.7, .21], [.25, .25, .03]); b.add(GEO.sph, '#dcc48e', [0, 2.75, 0], [.36, .4, .36]); b.add(GEO.cone, '#5a4a62', [0, 3.3, 0], [.4, .6, .4], [0, 0, .15]); b.add(GEO.cyl, '#5a4a62', [0, 3.05, 0], [.6, .06, .6]); for (const s of [-1, 1]) b.add(GEO.box, '#2e211a', [s * .13, 2.8, .34], [.08, .08, .04], [0, 0, .78], 0); } },
  muehle: { r: 2.4, h: 8, hp: 260, bits: '#d8cdb4', make(b) { b.add(GEO.pot, '#d9cfb8', [0, 3.6, 0], [2.4, 7.2, 2.4], [Math.PI, 0, 0], .3); b.add(GEO.cone, '#8a4a38', [0, 8.2, 0], [2.1, 2.2, 2.1]); b.add(GEO.box, '#6e5038', [0, 1.1, 2.25], [1.1, 2.1, .25]); b.add(GEO.box, '#4a5a66', [0, 4.7, 2], [.7, .8, .25]); b.add(GEO.cyl, '#5a4030', [0, 7.2, 2.1], [.25, 1.1, .25], [H, 0, 0]); for (let i = 0; i < 4; i++) { const a = i * H + .4; b.add(GEO.box, '#6e5038', [Math.sin(a) * 2.6, 7.2 + Math.cos(a) * 2.6, 2.6], [.16, 5, .1], [0, 0, -a]); b.add(GEO.box, '#ece2c8', [Math.sin(a + .16) * 2.95, 7.2 + Math.cos(a + .16) * 2.95, 2.64], [.85, 3.6, .05], [0, 0, -a], .15); } } },
  salat: { r: 1.25, h: 1.3, hp: 25, bits: '#8fd14a', make(b, r) { for (let k = 0; k < 3; k++) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + k * .45, t = .35 + k * .38; b.add(GEO.sph, ['#4f9a30', '#7cc043', '#c0e87a'][k], [Math.sin(a) * (1.05 - k * .33), .45 + k * .25, Math.cos(a) * (1.05 - k * .33)], [.5, .62, .12], [-(1 - t) * .9, a, 0]); } b.add(GEO.sph, '#d9f29a', [0, .75, 0], [.5, .55, .5]); } },
  topf: { r: 1.35, h: 2.3, hp: 45, bits: '#c8623a', make(b, r) { b.add(GEO.pot, '#c8623a', [0, 1, 0], [1.25, 2, 1.25]); b.add(GEO.cyl, '#dd7a4e', [0, 2.05, 0], [1.42, .45, 1.42]); b.add(GEO.cyl, '#4a2d1a', [0, 2.27, 0], [1.2, .06, 1.2]); const c = pickR(r, ['#ff5c8a', '#ffffff', '#ffc629', '#e5392a']); for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.sin(a) * .7, z = Math.cos(a) * .7, h = 2.8 + r() * .8; b.add(GEO.cyl, '#4f9a30', [x, (h + 2.2) / 2, z], [.06, h - 2.2, .06]); for (let j = 0; j < 5; j++) b.add(GEO.sph, c, [x + Math.sin(j * 1.257) * .24, h, z + Math.cos(j * 1.257) * .24], [.19, .1, .19], [0, 0, 0], .1); b.add(GEO.sph, '#ffd23a', [x, h + .05, z], [.14, .1, .14]); b.add(GEO.sph, '#5fae35', [x * 1.35, 2.5, z * 1.35], [.35, .07, .18], [0, -a + H, .3]); } } },
  sonnenblume: { r: .4, h: 7.2, hp: 30, bits: '#ffc629', make(b, r) { b.add(GEO.cyl, '#5a9a2e', [0, 3.5, 0], [.2, 7, .2]); for (const [y, a] of [[1.8, .3], [3, 2.4], [4.3, 4.4]]) b.add(GEO.sph, '#6cb52d', [Math.sin(a) * .85, y, Math.cos(a) * .85], [.45, .09, .95], [-.45, a, 0]); const t = 1.15; b.add(GEO.cyl, '#5b341a', [0, 7.15, .32], [.88, .3, .88], [t, 0, 0]); b.add(GEO.sph, '#3c2110', [0, 7.2, .45], [.7, .2, .7], [t, 0, 0]); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, R = 1.25, x = Math.cos(a) * R, u = Math.sin(a) * R; b.add(GEO.sph, i % 2 ? '#ffc629' : '#ffdf5a', [x, 7.15 + u * Math.sin(t), .3 - u * Math.cos(t)], [.52, .07, .2], eul(t, a), .15); } } },
  pilz: { r: .75, h: 1.7, hp: 20, bits: '#f4ecd8', make(b, r) { const c = pickR(r, ['#d9402f', '#c98a4a', '#e8a23a']); b.add(GEO.cyl, '#f4ecd8', [0, .6, 0], [.26, 1.3, .26]); b.add(GEO.sph, '#e6dabd', [0, 1.15, 0], [.75, .1, .75]); b.add(GEO.sph, c, [0, 1.2, 0], [.95, .55, .95]); for (let i = 0; i < 7; i++) { const a = i * .9 + r(), e = .4 + r() * .8; b.add(GEO.sph, '#fff6e0', [Math.sin(a) * Math.cos(e) * .93, 1.2 + Math.sin(e) * .54, Math.cos(a) * Math.cos(e) * .93], [.13, .06, .13], [0, 0, 0], 0); } b.add(GEO.cyl, '#f4ecd8', [.6, .3, .4], [.12, .6, .12]); b.add(GEO.sph, c, [.6, .6, .4], [.36, .24, .36]); } },
  kuerbis: { r: 1.2, h: 1.6, hp: 12, boom: true, bits: '#ff8a1c', make(b) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.add(GEO.sph, i % 2 ? '#f57c14' : '#ff9a2e', [Math.sin(a) * .58, .8, Math.cos(a) * .58], [.52, .8, .66], [0, a, 0], .4); } b.add(GEO.cyl, '#5a7a2a', [0, 1.75, 0], [.13, .5, .13], [.25, 0, .2]); b.add(GEO.sph, '#4f9a30', [.5, 1.55, .3], [.5, .06, .4], [.2, 0, -.3]); for (let i = 0; i < 4; i++) b.add(GEO.sph, '#d9f25a', [Math.sin(i * 2) * .7, 1.62 + i * .13, Math.cos(i * 2) * .5], .07 + .02 * i, [0, 0, 0], 0); } },
  kanne: { r: 1.6, h: 2.5, hp: 70, bits: '#5f8f9c', make(b, r) { const c = '#4c9a8f'; b.add(GEO.cyl, c, [0, 1.15, 0], [1.3, 2.3, 1.05]); b.add(GEO.tor, '#6fbdb0', [0, 2.3, 0], [1.3, 1.05, .35], [H, 0, 0]); b.add(GEO.cyl, '#2f6f68', [0, 2.2, 0], [1.2, .1, .95]); b.add(GEO.cyl, c, [1.95, 1.6, 0], [.2, 2.3, .2], [0, 0, -.85]); b.add(GEO.cone, '#6fbdb0', [2.85, 2.4, 0], [.5, .6, .5], [0, 0, 2.3]); b.add(GEO.tor, '#6fbdb0', [-.9, 2, 0], [1.05, 1.15, .45], [0, 0, 0]); } },
  zwergstatue: { r: .9, h: 3.4, hp: 60, bits: '#3a5fa8', make(b) { b.add(GEO.cyl, '#b9b4a8', [0, .15, 0], [1.1, .3, 1.1]); gnome(b, 0, .25, 0, 2.5); } },
  kiste: { r: 1.15, h: 1.7, hp: 35, bits: '#b77b3e', make(b, r) { for (let i = 0; i < 3; i++) for (let s = 0; s < 4; s++) { const a = s * H; b.add(GEO.box, i % 2 ? '#b77b3e' : '#cc9050', [Math.sin(a) * .92, .32 + i * .53, Math.cos(a) * .92], [1.95, .45, .12], [0, a, 0]); } for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(GEO.box, '#8d5a2b', [x * .88, .85, z * .88], [.2, 1.7, .2]); for (let i = 0; i < 8; i++) b.add(GEO.sph, pickR(r, ['#e5392a', '#f0563a', '#ff8a5c']), [(i % 3 - 1) * .5, 1.45 + (i % 2) * .12, (Math.floor(i / 3) - 1) * .5], .34); } },
  laterne: { r: .3, h: 3, hp: 20, bits: '#ffd98a', make(b) { b.add(GEO.cyl, '#3a3240', [0, 1.4, 0], [.09, 2.8, .09]); b.add(GEO.cone, '#3a3240', [0, 3.75, 0], [.55, .45, .55]); b.add(GEO.cyl, '#3a3240', [0, 2.8, 0], [.42, .12, .42]); }, glow(b) { b.add(GEO.sph, '#ffcf6a', [0, 3.18, 0], [.38, .4, .38], [0, 0, 0], .1); } },
};
function pickR(r, a) { return a[Math.floor(r() * a.length)]; }
// Blütenblatt: erst um die Blütenachse drehen, dann kippen
function eul(t, a) { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(t, 0, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)))); return [e.x, e.y, e.z]; }
function makeProp(kind, r) {
  const g = new THREE.Group(), b = new Builder(); PROPS[kind].make(b, r); g.add(b.mesh());
  if (PROPS[kind].glow) { const l = new Builder(); PROPS[kind].glow(l); const m = l.mesh(MATGLOW); m.castShadow = false; g.add(m); }
  return g;
}
// Platzwart Schleich: Schnecke mit Dienstmütze, Schnurrbart und Klemmbrett
function makeWart() {
  const g = new THREE.Group(), b = new Builder(), sk = '#c9b27a';
  b.add(GEO.sph, sk, [0, .22, -.1], [.42, .22, 1.05]); b.add(GEO.sph, sk, [0, .62, .72], [.32, .52, .32]); b.add(GEO.sph, sk, [0, 1.08, .84], [.33, .29, .32]);
  b.add(GEO.sph, '#8a5a3c', [0, .82, -.32], [.42, .66, .68]); for (const s of [-1, 1]) { b.add(GEO.tor, '#b57a4c', [s * .33, .82, -.32], [.43, .43, .32], [0, H, 0]); b.add(GEO.sph, '#d9a26a', [s * .4, .82, -.32], [.1, .17, .17]); }
  for (const s of [-1, 1]) { b.add(GEO.cyl, sk, [s * .16, 1.42, .92], [.045, .5, .045], [.1, 0, s * -.15]); b.add(GEO.sph, '#ffffff', [s * .2, 1.68, .95], .13, [0, 0, 0], .05); b.add(GEO.lo, '#14141a', [s * .2, 1.67, 1.06], [.055, .07, .04], [0, 0, 0], 0); b.add(GEO.box, sk, [s * .2, 1.755, .99], [.28, .08, .22], [.2, 0, s * -.1], 0); b.add(GEO.sph, '#f4f0e6', [s * .13, .99, 1.13], [.17, .07, .08], [0, 0, s * -.35], .1); }
  b.add(GEO.cyl, '#2c4a7a', [0, 1.36, .78], [.31, .16, .3], [-.12, 0, 0]); b.add(GEO.cyl, '#365a92', [0, 1.47, .76], [.38, .07, .37], [-.12, 0, 0]); b.add(GEO.box, '#1c2c48', [0, 1.29, 1.08], [.42, .04, .24], [.25, 0, 0]); b.add(GEO.sph, '#ffc629', [0, 1.38, 1.09], [.07, .07, .04]);
  b.add(GEO.box, '#8d5a2b', [.42, .62, .98], [.42, .56, .05], [-.2, -.35, 0]); b.add(GEO.box, '#fffaf0', [.415, .61, 1.02], [.34, .44, .03], [-.2, -.35, 0], .05);
  g.add(b.mesh()); return g;
}
// General von Hinten: Truthahn mit Zweispitz, Monokel, Ordensbrust und Serviette
function makeGeneral() {
  const g = new THREE.Group(), b = new Builder(), sk = '#b8413a';
  for (let i = -4; i <= 4; i++) { const a = i * .3; b.add(GEO.sph, i % 2 ? '#7a4a2a' : '#a8703c', [Math.sin(a) * .95, 1.05 + Math.cos(a) * .85, -.55], [.2, .62, .07], [-.2, 0, -a]); b.add(GEO.sph, '#f0dfb8', [Math.sin(a) * 1.35, 1.05 + Math.cos(a) * 1.3, -.62], [.17, .16, .06], [-.2, 0, -a], .1); }
  b.add(GEO.sph, '#5a3824', [0, .95, 0], [.72, .74, .7]); b.add(GEO.sph, '#6b2d6e', [0, .88, .08], [.7, .62, .68]); b.add(GEO.box, '#f4f1ea', [0, 1.2, .66], [.5, .42, .06], [-.35, 0, .08]); b.add(GEO.sph, '#d8623a', [.1, 1.16, .73], [.07, .05, .02], [0, 0, 0], 0);
  for (let i = 0; i < 6; i++) { const x = -.42 + (i % 3) * .17, y = .92 - (i / 3 | 0) * .2; b.add(GEO.box, ['#2f7de1', '#e5392a', '#3fae8a'][i % 3], [x, y + .07, .72 - (i / 3 | 0) * .02], [.08, .1, .04], [0, 0, 0], 0); b.add(GEO.cyl, '#ffd23a', [x, y - .02, .75], [.065, .04, .065], [H, 0, 0], .1); }
  for (const s of [-1, 1]) { b.add(GEO.sph, '#ffd23a', [s * .62, 1.3, .05], [.24, .09, .24]); b.add(GEO.sph, '#6b2d6e', [s * .72, .92, .12], [.16, .42, .3], [0, 0, s * .2]); b.add(GEO.cyl, '#e8a23a', [s * .26, .14, .05], [.06, .34, .06]); b.add(GEO.sph, '#e8a23a', [s * .26, .05, .17], [.16, .05, .24]); }
  b.add(GEO.cyl, sk, [0, 1.62, .3], [.17, .62, .17], [.18, 0, 0]); b.add(GEO.sph, '#c95a4e', [0, 1.98, .4], [.3, .3, .32]); b.add(GEO.cone, '#f0b84a', [0, 1.94, .82], [.12, .36, .1], [H, 0, 0]); b.add(GEO.sph, '#e5392a', [.09, 1.76, .74], [.07, .2, .07], [0, 0, .15]);
  for (const s of [-1, 1]) { b.add(GEO.sph, '#ffffff', [s * .15, 2.06, .62], .1, [0, 0, 0], .05); b.add(GEO.lo, '#14141a', [s * .15, 2.05, .71], [.045, .055, .03], [0, 0, 0], 0); b.add(GEO.sph, '#f4f0e6', [s * .2, 1.84, .7], [.2, .06, .07], [0, 0, s * .4], .1); } b.add(GEO.thin, '#ffd23a', [.15, 2.06, .69], [.14, .14, .2]);
  b.add(GEO.sph, '#2a3a5c', [0, 2.3, .32], [.62, .26, .2]); b.add(GEO.sph, '#34486e', [0, 2.42, .3], [.36, .26, .17]); b.add(GEO.sph, '#ffd23a', [0, 2.34, .52], [.09, .11, .04]); b.add(GEO.sph, '#ffffff', [0, 2.72, .28], [.1, .22, .1]);
  g.add(b.mesh()); return g;
}
function makeCrate(type) {
  const b = new Builder(), g = new THREE.Group();
  if (type === 'vesper') { b.add(GEO.box, '#ffffff', [0, .4, 0], [1.1, .7, .75]); b.add(GEO.box, '#e5392a', [0, .42, 0], [1.13, .22, .78]); b.add(GEO.box, '#e5392a', [0, .42, 0], [.24, .72, .78]); b.add(GEO.thin, '#7d8891', [0, .78, 0], [.25, .22, .4]); }
  else if (type === 'duenger') { b.add(GEO.sph, '#efe3c2', [0, .5, 0], [.55, .6, .42]); b.add(GEO.cyl, '#efe3c2', [0, 1.05, 0], [.2, .2, .18]); b.add(GEO.tor, '#5fae35', [0, .98, 0], [.2, .18, .2], [H, 0, 0]); b.add(GEO.sph, '#5fae35', [0, .5, .36], [.3, .3, .1]); b.add(GEO.cone, '#ffffff', [0, .56, .46], [.13, .3, .05]); }
  else if (type === 'paket') { b.add(GEO.box, '#c79a62', [0, .45, 0], [1, .9, 1]); b.add(GEO.box, '#b14be0', [0, .45, 0], [.2, .93, 1.03]); b.add(GEO.box, '#b14be0', [0, .45, 0], [1.03, .93, .2]); for (const k of [-1, 1]) b.add(GEO.sph, '#d07af5', [k * .22, 1.02, 0], [.24, .14, .12], [0, 0, k * .4]); }
  else if (type === 'geraet') { for (let y = 0; y < 3; y++) b.add(GEO.box, y % 2 ? '#56703c' : '#647f46', [0, .2 + y * .36, 0], [1.5, .33, 1]); for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(GEO.box, '#3f522c', [x * .72, .57, z * .48], [.14, 1.16, .14]); for (const s of [-1, 1]) b.add(GEO.box, '#ffc629', [0, .56, .53], [.95, .13, .05], [0, 0, s * .6], 0); b.add(GEO.box, '#3f522c', [0, 1.16, 0], [1.6, .1, 1.1]); }
  else if (type === 'gold') { b.add(GEO.box, '#e0a81c', [0, .45, 0], [1.4, .85, .95]); b.add(GEO.cyl, '#ffd23a', [0, .88, 0], [.48, 1.42, .48], [0, 0, H]); for (const x of [-.5, .5]) b.add(GEO.box, '#8a5f12', [x, .62, 0], [.13, 1.5, 1.03]); b.add(GEO.box, '#fff3b0', [0, .75, .52], [.3, .34, .08]); }
  else { b.add(GEO.box, '#2f7de1', [0, .38, 0], [1.2, .65, .7]); b.add(GEO.box, '#1f5fb8', [0, .73, 0], [1.24, .14, .74]); b.add(GEO.box, '#ffc629', [0, .55, .37], [.22, .2, .06]); b.add(GEO.thin, '#ffc629', [0, .82, 0], [.3, .24, .5]); }
  g.add(b.mesh());
  const s = new Builder(); s.add(GEO.sph, '#7cc043', [0, 3, 0], [1.3, .5, 1.3]); for (let i = 0; i < 4; i++) { const a = i * H + .78; s.add(GEO.cyl, '#e8e2cc', [Math.sin(a) * .75, 1.85, Math.cos(a) * .75], [.02, 2.3, .02], [Math.cos(a) * .42, 0, -Math.sin(a) * .42], 0); }
  const chute = s.mesh(); g.add(chute); g.userData.chute = chute; return g;
}
function makeSign() { const b = new Builder(); b.add(GEO.cyl, '#8d5a2b', [0, .55, 0], [.07, 1.1, .07]); b.add(GEO.box, '#fffaf0', [0, 1.2, .05], [1.25, .62, .08], [0, 0, .06]); b.add(GEO.box, '#8d5a2b', [0, 1.2, 0], [1.37, .74, .07], [0, 0, .06]); b.add(GEO.cyl, '#e5392a', [-.25, 1.18, .12], [.17, .06, .2], [H, 0, 0]); b.add(GEO.thin, '#e5392a', [.0, 1.18, .12], [.1, .12, .3]); b.add(GEO.box, '#e5392a', [.3, 1.28, .11], [.3, .05, .03]); b.add(GEO.box, '#e5392a', [.3, 1.14, .11], [.3, .05, .03]); return b.mesh(); }

// Kleine Bilder für die Oberfläche: Porträts und Gerätesymbole
function renderIcons() {
  const out = {}, r = new THREE.WebGLRenderer({ alpha: true, antialias: !Look.retro, preserveDrawingBuffer: true });
  const px = Look.retro ? 68 : 200; r.setSize(px, px, false); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0, 0);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 50), sun = new THREE.DirectionalLight('#fff4dc', 1.25);
  sun.position.set(-3, 5, 6); sc.add(sun, new THREE.HemisphereLight('#ffffff', '#8a7a6a', .75));
  const shot = (k, o) => { sc.add(o); r.render(sc, cam); out[k] = r.domElement.toDataURL('image/png'); sc.remove(o); };
  cam.position.set(0, 1.75, 4.6); cam.lookAt(0, 1.32, 0);
  for (const t in TEAMS) { const c = makeCritter(t, TEAMS[t].col); c.rotation.y = -.42; shot(t, c); }
  { const c = makeWart(); c.rotation.y = -.4; cam.position.set(0, 1.35, 5.4); cam.lookAt(0, .95, .3); shot('wart', c); const g = makeGeneral(); g.rotation.y = -.35; cam.position.set(0, 2, 4.6); cam.lookAt(0, 1.75, .2); shot('general', g); }
  for (const w of WORDER) { const m = weaponModel(w), box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()).length(); m.position.copy(c).negate(); const g = new THREE.Group(); g.add(m); g.rotation.set(.35, w === 'zwerg' || w === 'bienen' || ['maeher', 'schnecke', 'melone', 'tauben', 'gans', 'wall', 'riese', 'granate', 'mine', 'verband', 'luft', 'dynamit', 'molotow', 'haft', 'artillerie', 'salve'].includes(w) ? .6 : 1.15, 0); g.scale.setScalar(1.75 / s); cam.position.set(0, 0, 3.7); cam.lookAt(0, 0, 0); shot(w, g); }
  r.dispose(); r.forceContextLoss(); return out;
}
