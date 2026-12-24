'use strict';
// Kampf: Einheiten, Physik, Zugfolge, Geschosse, Computergegner, Kamera.

const GRAV = 18, TURN = 55, V3 = THREE.Vector3;
const In = { mx: 0, my: 0, fire: false, jump: false, dyaw: 0, dpitch: 0 };
const AIR = [8, 150]; // Reichweite von Taubenpost und Rohrpost
const G = { fires: [], zep: null, units: [], teams: [], proj: [], traps: [], crates: [], cur: null, phase: 'title', t: 0, time: 0, pitch: .5, charge: 0, round: 0, weapon: DEFAULT, shake: 0, scope: 0, scoping: false, breath: false, breathT: 0, cam: { p: new V3(0, 30, 60), l: new V3(), mode: 'title' }, speed: 1, over: false };

// ---------- Aufbau ----------
function newUnit(team, d) {
  const C = CLASSES[d.cls], lv = d.lvl || 0, m = makeCritter(team.sp, TEAMS[team.sp].col), hp = Math.round(C.hp[lv] * (team.hpMul || 1));
  const u = { team, name: d.name, cls: d.cls, lvl: lv, ref: d, sp: team.sp, hp, max: hp, shown: hp, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, air: false, alive: true, mesh: m, walk: 0, speed: 10 * C.speed, fuel: 0, kills: 0, hurtT: 0 };
  u.ammo = Object.assign({}, BASE, C.kit[lv]); World.group.add(m); G.units.push(u); team.units.push(u); return u;
}
function startBattle(cfg) {
  World.build(cfg.map); Object.assign(G, { fires: [], zep: null, burned: false, units: [], teams: [], proj: [], traps: [], crates: [], cur: null, round: 0, goldDone: false, goldAt: cfg.teams.length * 2 + 1 + Math.floor(Math.random() * cfg.teams.length * 3), zepWait: 0, zepBag: null, zepLast: -1, over: false, turnNo: 0, cfg, stats: { shots: 0, hits: 0 }, seaMsg: false });
  cfg.teams.forEach((t, i) => { const team = { ...t, i, units: [], idx: -1 }; G.teams.push(team); t.squad.forEach(d => newUnit(team, d)); });
  const r = rng(cfg.map.seed * 7 + (cfg.salt || 0)), a0 = r() * 6.28;
  G.teams.forEach((T, i) => T.units.forEach(u => {
    for (let k = 0; k < 400; k++) { const n = G.teams.length, a = a0 + i * 6.283 / n + (r() - .5) * (n > 2 ? 3.4 / n : 1.7), d = 26 + r() * Math.min(38 * K - 30, 26 + T.units.length * 7), x = Math.sin(a) * d, z = Math.cos(a) * d, y = World.heightAt(x, z), gap = k < 250 ? 7 : 3;
      if (y < 1.2 || World.slopeAt(x, z) > .7 || World.props.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 1.3) || G.units.some(o => o !== u && o.y > 0 && Math.hypot(o.x - x, o.z - z) < gap)) continue; u.x = x; u.y = y; u.z = z; break; }
    u.yaw = Math.atan2(-u.x, -u.z); place(u);
  }));
  for (let i = 0; i < 2 * G.teams.length; i++) dropCrate(true);
  UI.battle(); G.phase = 'pause'; G.cam.mode = 'over'; Scene.intro(cfg, () => nextTurn(0));
}
function place(u) { u.mesh.position.set(u.x, u.y, u.z); u.mesh.rotation.y = u.yaw; }
const alive = T => T.units.filter(u => u.alive);
const dirOf = (yaw, p) => new V3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));

// ---------- Zugfolge ----------
function nextTurn(first) {
  if (checkEnd()) return;
  let ti = first !== undefined ? first : 0, wrap = first !== undefined; if (first === undefined && G.cur) { ti = G.cur.team.i; do { ti = (ti + 1) % G.teams.length; if (!ti) wrap = true; } while (!alive(G.teams[ti]).length); } const T = G.teams[ti]; // ausgeschiedene Vereine überspringen
  do { T.idx = (T.idx + 1) % T.units.length; } while (!T.units[T.idx].alive);
  const u = G.cur = T.units[T.idx]; G.turnNo++; G.goldT = 2; if (wrap) G.round++; u.picked = 0;
  G.units.forEach(q => { q.boostOn = false; }); G.burned = false; G.quip = null; G.said2 = false; G.hurry = false; for (const f of G.fires) f.turns--; G.fires = G.fires.filter(f => f.turns > 0); G.zepWait = (G.zepWait || 0) - 1; if (G.turnNo > 1 && G.zepWait <= 0 && Math.random() < .45) { G.zepWait = 3; startZep(); } // im Schnitt etwa jeder vierte Zug
  if (G.round >= 14) { World.waterGoal += .22; if (!G.seaMsg) { G.seaMsg = true; UI.toast('Der Nachbar hat den Hahn aufgelassen: Das Wasser steigt!'); } }
  G.scoping = false; G.scope = 0; G.breath = false; G.burst = G.bullet = null; G.aimT = G.zoomT = 0; G.charge = 0; G.charging = false; G.pitch = .5; setWeapon(DEFAULT); G.time = TURN; G.ai = null; G.lastHit = false; In.fire = false; In.mx = In.my = 0;
  const e = nearestEnemy(u); if (e) u.yaw = Math.atan2(e.x - u.x, e.z - u.z);
  G.phase = 'intro'; G.t = 0; G.cam.mode = 'unit'; UI.turn(u);
  if (G.cfg.hotseat && !Pad.has(u.team.i + 1)) { G.phase = 'handover'; UI.handover(u, () => { G.phase = 'intro'; G.t = 0; }); }
}
function beginAim() { G.phase = 'aim'; say(G.cur, 'start', .8); if (G.cur.team.ai) G.ai = { t: 0, st: 'think', walked: 0 }; UI.controls(!G.cur.team.ai); }
function endAction() { if (Live.on || G.phase === 'settle' || G.phase === 'pause') return; G.phase = 'settle'; G.t = 0; G.charging = false; UI.controls(false); }
function checkEnd() {
  const L = G.teams.filter(T => alive(T).length); if (L.length > 1) return false;
  G.over = true; G.phase = 'over'; G.winner = L[0] || null; G.t = 0; if (G.winner) { G.cur = alive(G.winner)[0]; say(G.cur, 'win', 1); } G.cam.mode = 'over'; UI.controls(false); const run = G.cfg; setTimeout(() => { if (G.cfg !== run || G.phase !== 'over') return; Scene.outro(G.winner, () => { G.phase = 'over'; UI.result(G.winner); }); }, G.noScene ? 1900 : 1500); return true;
}
function nearestEnemy(u) { let b = null, d = 1e9; for (const o of G.units) if (o.alive && o.team !== u.team) { const q = Math.hypot(o.x - u.x, o.z - u.z); if (q < d) { d = q; b = o; } } return b; }
const PRIO = { start: 1, fire: 3, hurt: 2, miss: 2, self: 4, friend: 4, kill: 6, out: 7, wet: 7, win: 9, tread: 5, rake: 5, heal: 3, hurry: 1 };
function say(u, k, p = 1) { if (Math.random() > p) return; speak(u, k, { prio: PRIO[k] || 3 }); }
// Beim Schießen mal ein Spruch zur Waffe, mal ein eigener
function sayFire(u) { say(u, COMMON[G.weapon] && Math.random() < .5 ? G.weapon : 'fire', .8); }

// ---------- Waffen ----------
function setWeapon(id) { const u = G.cur; if (!u || !(u.ammo[id] > 0)) return; G.weapon = id; G.scoping = false; const h = u.mesh.userData.hold; while (h.children.length) { const c = h.children[0]; h.remove(c); c.geometry.dispose(); } h.add(weaponModel(id)); UI.weapon(); }
function muzzle(u, d) { return new V3(u.x + d.x * .95, u.y + 1.25 + d.y * .95, u.z + d.z * .95); }
function useAmmo(id) { const u = G.cur; if (u.ammo[id] !== Infinity) u.ammo[id]--; }
function shoot(power) {
  const u = G.cur, id = G.weapon, W = WEAPONS[id]; if (!(u.ammo[id] > 0) || W.kind === 'jet') return;
  if (W.kind === 'tele' || W.kind === 'wall') { extra(u, id, W, power); return; } useAmmo(id); G.stats.shots++; G.lastHit = false; G.shooter = u; u.boostOn = !!u.boost; u.boost = false;
  const d = dirOf(u.yaw, G.pitch), o = muzzle(u, d); G.phase = 'flight'; G.t = 0; G.charging = false; UI.controls(false); u.recoil = 1; if (W.kind !== 'scope') G.scoping = false;
  if (W.kind === 'arc' || W.kind === 'bounce') { launch(id, o, d.multiplyScalar(lerp(W.vmin, W.vmax, power)), u); if (W.snd) Snd.gun(W.snd); else Snd.thump(); FX.puff(o.x, o.y, o.z, '#f4efe2', 8, .3); sayFire(u); }
  else if (W.kind === 'air') { const t = airTarget(u, power), f = dirOf(u.yaw, 0); sayFire(u); Snd.blow(.6); const L = W.n || 5; if (W.sub && !W.noPlane) startPlane(t, f); const sc = () => (Math.random() - .5) * (W.scatter || 0); for (let i = 0; i < L; i++) launch(W.sub || 'toepfchen', new V3(t.x + sc() + f.x * ((i - (L - 1) / 2) * (W.scatter ? .8 : 3.4) - 3), Math.max(0, World.heightAt(t.x, t.z)) + 26 + i * 6, t.z + sc() + f.z * ((i - (L - 1) / 2) * (W.scatter ? .8 : 3.4) - 3)), new V3(f.x * 1.8, -4, f.z * 1.8), u); }
  else if (W.kind === 'pellet') { if (W.wet) Snd.splash(); else if (W.snd) { Snd.gun(W.snd); flash(o, d); } else { Snd.pop(); setTimeout(() => Snd.pop(), 50); } for (let i = 0; i < W.n; i++) pellet(u, o, dirOf(u.yaw + (Math.random() - .5) * (W.spread || .11), G.pitch + (Math.random() - .5) * (W.spread || .11) * .75), W); G.cam.mode = 'unit'; }
  else if (W.kind === 'burst') { G.burst = { n: W.n, t: 0, W, u }; G.cam.mode = 'unit'; if (!W.flame) sayFire(u); }
  else if (W.kind === 'scope') { const s = scopeRay(u); Snd.gun(W.snd); flash(s.o, s.d); G.kick = 1; sayFire(u); G.bullet = { u, W, o: s.o, d: s.d, len: rayLen(u, s.o, s.d, W.range), s: 0, t: -.16, m: makeBullet() }; }
  else if (W.kind === 'melee') { u.swing = 1; Snd.jump(); const f = dirOf(u.yaw, 0); let n = 0; for (const e of G.units) if (e !== u && e.alive) { const dx = e.x - u.x, dz = e.z - u.z, q = Math.hypot(dx, dz); if (q < 3 && Math.abs(e.y - u.y) < 2.2 && (dx * f.x + dz * f.z) / (q || 1) > .4) { hurt(e, W.dmg, u); push(e, f.x * W.knock, 7.5, f.z * W.knock); n++; } } for (const p of World.props.slice()) if (Math.hypot(p.x - u.x - f.x, p.z - u.z - f.z) < p.r + 1.4) hitProp(p, 30, u); if (n) Snd.clang(); }
  else if (W.kind === 'trap') { const x = u.x + Math.sin(u.yaw) * 1.7, z = u.z + Math.cos(u.yaw) * 1.7, m = projectileModel(id); m.position.set(x, World.heightAt(x, z) + .12, z); m.rotation.set(0, u.yaw + Math.PI, 0); World.group.add(m); G.traps.push({ id, x, z, m, arm: 1.6, owner: u, safe: u }); Snd.bounce(); }
  else if (W.kind === 'mower') { const x = u.x + Math.sin(u.yaw) * 1.5, z = u.z + Math.cos(u.yaw) * 1.5; const p = launch(id, new V3(x, World.heightAt(x, z) + .3, z), new V3(), u); p.yaw = u.yaw; sayFire(u); }
  else if (W.kind === 'heal') { let b = u; for (const e of u.team.units) if (e.alive && Math.hypot(e.x - u.x, e.z - u.z) < 5 && e.max - e.hp > b.max - b.hp) b = e; heal(b, W.heal); say(u, 'heal', .8); }
  else if (W.kind === 'rest') { heal(u, W.heal); }
}
// Geräte, die den Zug nicht beenden
function extra(u, id, W, power) {
  G.charging = false; G.charge = 0;
  if (W.kind === 'tele') { const t = airTarget(u, power), g = World.heightAt(t.x, t.z); if (g < World.water + .4) { UI.toast('Dort ist nur Wasser.'); return; } FX.puff(u.x, u.y + 1, u.z, '#ffffff', 16, .4); u.x = t.x; u.z = t.z; u.y = World.groundAt(t.x, t.z, 60) + 2.5; u.vx = u.vy = u.vz = 0; u.air = true; FX.puff(u.x, u.y, u.z, '#ffffff', 16, .4); Snd.tone(300, 1200, .35, 'sine', .25); }
  else { const x = u.x + Math.sin(u.yaw) * 2.6, z = u.z + Math.cos(u.yaw) * 2.6; if (World.heightAt(x, z) < World.water + .2 || World.props.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 1) || G.units.some(q => q !== u && q.alive && Math.hypot(q.x - x, q.z - z) < 1.9)) { UI.toast('Hier ist kein Platz für den Wall.'); return; } World.addProp('sandsack', x, z, u.yaw); FX.puff(x, World.heightAt(x, z) + .5, z, '#b8a988', 12, .3); Snd.bounce(); }
  useAmmo(id); if (u.ammo[id] > 0) UI.weapon(); else setWeapon(DEFAULT);
}
function airTarget(u, pw) { const d = lerp(AIR[0], AIR[1], pw); return { x: u.x + Math.sin(u.yaw) * d, z: u.z + Math.cos(u.yaw) * d }; }
function heal(u, n) { const k = Math.min(n, u.max - u.hp); u.hp += k; UI.float(u, '+' + k, '#c8ff8a'); Snd.heal(); FX.puff(u.x, u.y + 1, u.z, '#b9f27a', 12, .2); }
function launch(id, o, v, owner) { const p = { id, W: WEAPONS[id], x: o.x, y: o.y, z: o.z, vx: v.x, vy: v.y, vz: v.z, t: 0, owner, m: projectileModel(id) }; p.m.position.copy(o); World.group.add(p.m); G.proj.push(p); G.cam.mode = 'proj'; return p; }
// Ein Schritt Flugbahn. Wird auch von Vorschau und Computergegner benutzt.
function advance(p, dt) {
  p.t += dt; const W = p.W; if (p.stuck) return p.t > W.fuse ? 'hit' : null; p.vy -= GRAV * (W.g || 1) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  if (p.y < World.water) return 'water'; if (Math.abs(p.x) > 212 || Math.abs(p.z) > 212) return 'water'; if (W.apex && p.t > .35 && p.vy < 0) return 'hit';
  if (W.sticky) { // bleibt an Boden, Requisiten und Tieren hängen
    if (p.y < World.heightAt(p.x, p.z) + .25 || World.near(p.x, p.z).some(q => p.y < q.top + .1 && p.y > q.y - 1 && Math.hypot(p.x - q.x, p.z - q.z) < q.r + .25) || G.units.some(u => u.alive && (u !== p.owner || p.t > .35) && Math.abs(p.y - u.y - .95) < 1.15 && Math.hypot(p.x - u.x, p.z - u.z) < .9)) { p.stuck = p.bounced = true; p.vx = p.vy = p.vz = 0; p.y = Math.max(p.y, World.heightAt(p.x, p.z) + .25); }
    return p.t > W.fuse ? 'hit' : null;
  }
  if (W.kind === 'bounce') {
    const g = World.heightAt(p.x, p.z) + .3; if (p.y < g) { const e = .5, nx = World.heightAt(p.x - e, p.z) - World.heightAt(p.x + e, p.z), nz = World.heightAt(p.x, p.z - e) - World.heightAt(p.x, p.z + e), l = Math.hypot(nx, 1, nz), a = nx / l, b = 1 / l, c = nz / l, d = p.vx * a + p.vy * b + p.vz * c; p.y = g; if (d < 0) { p.vx -= 1.45 * d * a; p.vy -= 1.45 * d * b; p.vz -= 1.45 * d * c; p.vx *= .8; p.vz *= .8; p.vy *= .95; if (d < -2.5) p.bounced = true; } }
    for (const q of World.near(p.x, p.z)) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < q.r + .3 && p.y < q.top && p.y > q.y - 1) { if (p.y > q.top - .5 && p.vy < 0) { p.y = q.top; p.vy *= -.45; } else { const a = dx / (d || 1), c = dz / (d || 1), k = p.vx * a + p.vz * c; p.x = q.x + a * (q.r + .31); p.z = q.z + c * (q.r + .31); if (k < 0) { p.vx -= 1.5 * k * a; p.vz -= 1.5 * k * c; } } } }
    return p.t > W.fuse ? 'hit' : null;
  }
  if (p.y < World.heightAt(p.x, p.z) + .1) return 'hit';
  for (const q of World.near(p.x, p.z)) if (p.y < q.top && p.y > q.y - 1 && Math.hypot(p.x - q.x, p.z - q.z) < q.r + .15) return 'hit';
  for (const u of G.units) if (u.alive && (u !== p.owner || p.t > .35) && Math.abs(p.y - u.y - .95) < 1.15 && Math.hypot(p.x - u.x, p.z - u.z) < .85) return 'hit';
  return null;
}
// Zielrichtung im Zielfernrohr, mit Schwanken
function scopeRay(u) { const d = dirOf(u.yaw + (G.swx || 0), G.pitch + (G.swy || 0)); return { d, o: new V3(u.x + d.x * .9, u.y + 1.72, u.z + d.z * .9) }; }
function rayLen(u, o, d, R) { let i = 0; for (; i < R; i += .35) { const x = o.x + d.x * i, y = o.y + d.y * i, z = o.z + d.z * i; if (y < World.heightAt(x, z) || G.units.some(e => e !== u && e.alive && Math.abs(y - e.y - .95) < 1.05 && Math.hypot(x - e.x, z - e.z) < .8) || World.near(x, z).some(p => y < p.top && y > p.y && Math.hypot(x - p.x, z - p.z) < p.r)) break; } return i; }
// Die Kamera reitet auf der Kugel mit, bis sie einschlägt: langsam aus dem Lauf, schnell durch die Mitte, Zeitlupe vor dem Ziel
function stepBullet(dt) {
  const B = G.bullet; if (!B) return; B.t += dt; if (B.t < 0) return; if (!B.cut) { B.cut = true; G.scoping = false; G.scope = 0; World.group.add(B.m); G.shake = 0; Snd.noise(1.1, 900, .16, .8, 'bandpass', 0, 2600); }
  const T = clamp(B.len / 42, 1, 2.7), k = Math.min(1, B.t / T), e = k < .8 ? smooth(0, 1, k / .8) * .9 : .9 + (k - .8) / .2 * .1; B.s = B.len * e; B.p = B.o.clone().addScaledVector(B.d, B.s); B.m.position.copy(B.p); B.m.lookAt(B.p.clone().add(B.d)); B.m.rotateZ(G.clock * 22);
  if (Math.random() < dt * 40) FX.add(B.p.x - B.d.x, B.p.y - B.d.y, B.p.z - B.d.z, (Math.random() - .5) * .8, (Math.random() - .5) * .8, (Math.random() - .5) * .8, .05, .5, '#f4f1ea', 0, 1);
  if (k >= 1) { World.group.remove(B.m); G.bullet = null; const s = Math.max(0, B.len - 1.1); pellet(B.u, B.o.clone().addScaledVector(B.d, s), B.d, B.W); G.cam.mode = 'at'; G.cam.at = B.p.clone(); G.cam.d = [B.d.x, B.d.z]; G.t = 0; G.boomT = 0; }
}
function flash(o, d) { for (let i = 0; i < 7; i++) FX.add(o.x + d.x * .7, o.y + d.y * .7, o.z + d.z * .7, d.x * 7 * Math.random() + Math.random() - .5, d.y * 7 * Math.random() + Math.random(), d.z * 7 * Math.random() + Math.random() - .5, .12 + Math.random() * .16, .1 + Math.random() * .22, pick(['#fff3c4', '#ffc629', '#b8b2a8']), 0, 1); }
function stepBurst(dt) {
  const B = G.burst; if (!B) return; if (!B.u.alive || G.phase !== 'flight') { G.burst = null; return; } B.t -= dt; const W = B.W, u = B.u;
  while (B.t <= 0 && B.n > 0) {
    B.t += W.gap; B.n--; const k = 1 - B.n / W.n, d = dirOf(u.yaw + (Math.random() - .5) * (W.spread || 0) * (1 + k), G.pitch + (Math.random() - .5) * (W.spread || 0) * (1 + k)), o = muzzle(u, d); u.recoil = .6;
    if (W.rocket) { Snd.gun(W.snd); flash(o, d); launch('raketchen', o, d.multiplyScalar(40), u); continue; }
    if (!W.flame) { Snd.gun(W.snd); flash(o, d); pellet(u, o, d, W); G.shake = Math.max(G.shake, .12); continue; }
    if (B.n % 3 === 0) Snd.noise(.22, 900, .35, .7, 'bandpass', 0, 500); for (let i = 0; i < 4; i++) { const v = 13 + Math.random() * 6; FX.add(o.x, o.y, o.z, d.x * v + (Math.random() - .5) * 3, d.y * v + Math.random() * 1.5, d.z * v + (Math.random() - .5) * 3, .3 + Math.random() * .4, .4 + Math.random() * .25, pick(['#ffd23a', '#ff8a1c', '#e5392a', '#ff8a1c']), 3, 1); }
    for (const e of G.units) if (e !== u && e.alive) { const x = e.x - o.x, y = e.y + .9 - o.y, z = e.z - o.z, D = Math.hypot(x, y, z); if (D < W.range && (x * d.x + y * d.y + z * d.z) / (D || 1) > .93) hurt(e, W.dmg, u); }
    if (!B.n) { const D = 6; G.fires.push({ x: u.x + d.x * D, z: u.z + d.z * D, r: 3.6, turns: 4 }); }
  }
  if (B.n <= 0) { G.burst = null; G.t = Math.min(G.t, .2); }
}
function startPlane(t, f) { const m = makePlane(), a = Math.atan2(f.x, f.z), y = Math.max(0, World.heightAt(t.x, t.z)) + 33; if (G.plane) World.group.remove(G.plane.m); m.rotation.y = a; World.group.add(m); G.plane = { m, f, x: t.x - f.x * 38, z: t.z - f.z * 38, y, s: 0 }; Snd.plane(); }
function stepPlane(dt) { const q = G.plane; if (!q) return; q.x += q.f.x * 46 * dt; q.z += q.f.z * 46 * dt; q.s += 46 * dt; q.m.position.set(q.x, q.y + q.s * .03, q.z); q.m.rotation.z = Math.sin(G.clock * 3) * .06; q.m.userData.prop.rotation.z += dt * 40; if (q.s > 190) { World.group.remove(q.m); G.plane = null; } }
// Zielfernrohr: anlegen, schwanken, Atem anhalten
function stepScope(dt) {
  const u = G.cur; if (G.scoping && (!u || u.air || WEAPONS[G.weapon].kind !== 'scope' || (G.phase !== 'aim' && !(G.phase === 'flight' && G.t < .62)))) { G.scoping = false; if (G.scope > .5) Snd.bolt(); }
  const was = G.scope; G.scope = clamp(G.scope + (G.scoping ? dt / .6 : -dt / .32), 0, 1); if (was < 1 && G.scope === 1) Snd.tick();
  if (G.breath) { G.breathT += dt; if ((G.breathT * 1.5 | 0) !== ((G.breathT - dt) * 1.5 | 0)) Snd.heart(); } else G.breathT = 0;
  // Der Arm wird müde: ruhig in den ersten Sekunden, nach etwa zwölf Sekunden kaum noch zu halten. Absetzen erholt langsam
  const up = G.scoping && G.scope === 1; G.aimT = up ? (G.aimT || 0) + dt : Math.max(0, (G.aimT || 0) - dt * 1.5); G.zoomT = up ? (G.zoomT || 0) + dt : 0; G.tired = smooth(1.5, 12, G.aimT);
  const w = lerp(.4, 3.4, G.tired) * (G.breath ? (G.breathT < 2.4 ? lerp(1, .25, smooth(0, .5, G.breathT)) : lerp(.25, 1.5, smooth(2.4, 4, G.breathT))) : 1), t = G.clock * (1 + G.tired * .5); G.steady = w; G.swx = (Math.sin(t * 1.1) + Math.sin(t * 2.3) * .4) * .0075 * w; G.swy = (Math.sin(t * 1.7 + 1) + Math.sin(t * .8) * .5) * .006 * w; G.kick = Math.max(0, (G.kick || 0) - dt * 3.2);
}
function pellet(u, o, d, W) {
  let i = 0; for (; i < W.range; i += .35) { const x = o.x + d.x * i, y = o.y + d.y * i, z = o.z + d.z * i; if (i % 2 < .35) FX.add(x, y, z, d.x * 6, d.y * 6, d.z * 6, .07, .16, W.wet ? '#bdeaff' : W.snd ? '#ffe9a0' : '#a6e05a', 0);
    const e = G.units.find(e => e !== u && e.alive && Math.abs(y - e.y - .95) < 1.05 && Math.hypot(x - e.x, z - e.z) < .8); if (e) { const head = W.head && y - e.y > 1.35; if (head) { UI.toast('Kopftreffer!'); Snd.clang(); } hurt(e, Math.max(1, Math.round(W.dmg * (head ? 1.5 : 1) * (W.kind === 'scope' ? 1 : lerp(1, .5, i / W.range)))), u); push(e, d.x * W.knock, 1.2, d.z * W.knock); FX.bits(x, y, z, W.wet ? '#bdeaff' : W.snd ? '#fff3c4' : '#a6e05a', 3, 4); return; }
    const p = World.near(x, z).find(p => y < p.top && y > p.y && Math.hypot(x - p.x, z - p.z) < p.r); if (p) { hitProp(p, W.dmg, u); FX.bits(x, y, z, PROPS[p.kind].bits, 3, 4); return; }
    if (y < World.heightAt(x, z)) { FX.bits(x, y + .1, z, World.map.earth, 3, 3); return; } }
}
function hitProp(p, dmg, by) { if (p.dead) return; p.hp -= dmg; if (p.hp > 0) return; p.dead = true; World.killProp(p); if (p.boom) setTimeout(() => { if (World.map) explode(p.x, p.y + .7, p.z, { r: 5, dmg: 36, knock: 13 }, by); }, 130); }
function explode(x, y, z, W, by) {
  World.crater(x, y, z, W.r * .62 * (W.dig || 1)); if (W.fire) G.fires.push({ x, z, r: 4.2, turns: W.fire + 1 }); FX.boom(x, y + .3, z, W.r, World.map.earth); Snd.boom(W.r); G.shake = Math.max(G.shake, W.r * .13); G.boomT = 0; G.cam.at = new V3(x, y, z);
  for (const u of G.units) if (u.alive) { const dx = u.x - x, dy = u.y + .9 - y, dz = u.z - z, d = Math.hypot(dx, dy, dz); if (d > W.r + .8) continue; const k = clamp(1.15 - d / (W.r + .8), 0, 1), h = Math.hypot(dx, dz) || 1; hurt(u, Math.max(1, Math.round(W.dmg * k)), by); push(u, dx / h * W.knock * k, W.knock * .62 * k + 2, dz / h * W.knock * k); }
  for (const p of World.props.slice()) if (Math.hypot(p.x - x, p.z - z) < W.r * .75 + p.r && y < p.top + W.r * .5 && y > p.y - W.r) hitProp(p, W.dmg, by);
  for (const c of G.crates.slice()) if (c.type !== 'gold' && Math.hypot(c.x - x, c.y - y, c.z - z) < W.r * .7) { G.crates.splice(G.crates.indexOf(c), 1); World.group.remove(c.m); FX.bits(c.x, c.y + .5, c.z, '#c79a62', 12, 6); if (c.type === 'paket') setTimeout(() => explode(c.x, c.y + .4, c.z, { r: 3.4, dmg: 24, knock: 12 }, by), 160); }
  for (const t of G.traps.slice()) if (Math.hypot(t.x - x, t.z - z) < W.r * .7) { World.group.remove(t.m); G.traps.splice(G.traps.indexOf(t), 1); }
}
function push(u, x, y, z) { u.vx += x; u.vy = Math.max(u.vy, 0) + y; u.vz += z; u.air = true; u.y += .06; }
function hurt(u, n, by) {
  if (!u.alive || Live.on && (u.safeT > 0 || G.over)) return; if (Live.on) { if (by && by.boostOn && by !== u) n *= 1.5; n = Math.max(1, Math.round(n * Live.DMG)); u.hp = Math.max(0, u.hp - n); u.hurtT = .35; Live.hurtBy(u, n, by); return; } if (by && by.boostOn && by !== u) n = Math.round(n * 1.6); u.hp = Math.max(0, u.hp - n); u.hurtT = .5; u.pend = (u.pend || 0) + n; clearTimeout(u.pt); u.pt = setTimeout(() => { UI.float(u, '-' + u.pend, '#ff5a4a'); u.pend = 0; }, 90);
  if (by && by !== u && by.team !== u.team) { G.lastHit = true; if (!u.hitBy) by.team.dealt = (by.team.dealt || 0) + n; } if (by === u) G.selfHit = true; if (u.hp > 0 && by !== u) setTimeout(() => u.alive && say(u, 'hurt', .6), 500); if (u.hp <= 0 && by && by !== u) { by.kills++; u.killer = by; } if (by && by !== u && by.team === u.team && !G.said2) { G.said2 = true; setTimeout(() => by.alive && say(by, 'friend'), 700); }
}
function goHome(u, wet) {
  if (Live.on) { Live.out(u, wet); return; }
  if (!u.alive) return; u.alive = false; u.hp = 0; speak(u, wet ? 'wet' : 'out', { prio: 7 }); const by = u.killer; if (by && by.alive && by.team !== u.team) G.quip = { u: by, t: 0 }; FX.puff(u.x, u.y + .8, u.z, '#ffffff', 26, .55); World.group.remove(u.mesh); UI.bars();
  if (!wet) { const s = makeSign(); s.position.set(u.x, World.groundAt(u.x, u.z, u.y + 1), u.z); s.rotation.y = Math.atan2(G.cam.p.x - u.x, G.cam.p.z - u.z); World.group.add(s); u.sign = s; }
}
// Kisten liegen weit auseinander: gap ist der Mindestabstand zur nächsten
const apart = (x, z, gap) => !G.crates.some(c => Math.hypot((c.tx === undefined ? c.x : c.tx) - x, (c.tz === undefined ? c.z : c.tz) - z) < gap);
function dropCrate(quiet) { for (let k = 0; k < 160; k++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 37 * K, x = Math.sin(a) * d, z = Math.cos(a) * d; if (!apart(x, z, k < 110 ? 48 : 30) || G.units.some(u => u.alive && Math.hypot(u.x - x, u.z - z) < 12)) continue; if (spawnCrate(x, z, quiet ? World.heightAt(x, z) : 34)) { const c = G.crates[G.crates.length - 1]; c.m.userData.chute.visible = !quiet; return; } } }

// ---------- Schritt pro Einheit ----------
function stepUnit(u, dt) {
  if (!u.alive) return; const ud = u.mesh.userData, me = u === G.cur && G.phase === 'aim';
  let wx = 0, wz = 0, mv = 0;
  if (me && !G.charging && !G.scoping && (In.mx || In.my)) { const s = Math.sin(G.camYaw), c = Math.cos(G.camYaw), l = Math.min(1, Math.hypot(In.mx, In.my)); wx = (s * In.my - c * In.mx); wz = (c * In.my + s * In.mx); const q = Math.hypot(wx, wz) || 1; wx = wx / q * l; wz = wz / q * l; mv = l; }
  if (me && In.jump && !u.air) { u.vy = 7.6; u.vx = wx * u.speed; u.vz = wz * u.speed; u.air = true; u.y += .05; Snd.jump(); } if (me) In.jump = false;
  if (me && G.jetting && u.fuel > 0) { u.fuel -= dt; if (!u.air) { u.air = true; u.y += .06; } u.vy = Math.min(7.5, u.vy + (GRAV + 15) * dt); u.vx = lerp(u.vx, wx * 11, dt * 2.5); u.vz = lerp(u.vz, wz * 11, dt * 2.5); FX.add(u.x, u.y + .3, u.z, (Math.random() - .5) * 3, -6, (Math.random() - .5) * 3, .16, .4, '#e8f0d0', 0, 1); if (Math.random() < dt * 9) Snd.blow(.2); }
  if (u.air) {
    if (me && mv && !G.jetting) { u.vx = lerp(u.vx, wx * u.speed, dt * 1.5); u.vz = lerp(u.vz, wz * u.speed, dt * 1.5); }
    u.vy -= GRAV * dt; u.x += u.vx * dt; u.y += u.vy * dt; u.z += u.vz * dt; bump(u, true);
    const g = World.groundAt(u.x, u.z, u.y); if (u.y <= g && u.vy <= 0 || u.y < g - .3) { const v = -u.vy; u.y = g; if (v > 17 && !(me && G.weapon === 'blaeser')) hurt(u, Math.round((v - 17) * 2.2), u); const sp = Math.hypot(u.vx, u.vz); if (v > 7) { FX.puff(u.x, u.y + .1, u.z, '#d8cdb8', 5, .2); u.squash = 1; } if (v > 6 && sp > 5) { u.vy = v * .3; u.vx *= .55; u.vz *= .55; } else { const sl = World.slopeAt(u.x, u.z); u.vy = 0; if (sp > 1.6 && !me) { u.vx *= 1 - 7 * dt; u.vz *= 1 - 7 * dt; } else if (sl < 1.7) { u.air = false; u.vx = u.vz = 0; } else slide(u, dt); } }
  } else if (mv) {
    const st = u.speed * dt, ok = (x, z) => { const a = World.groundAt(x, z, u.y), h = World.heightAt(x, z); return h > World.water - .15 && a - u.y < st * 1.7 + .02; };
    let nx = u.x + wx * st, nz = u.z + wz * st; if (!ok(nx, nz)) { if (ok(nx, u.z)) nz = u.z; else if (ok(u.x, nz)) nx = u.x; else { nx = u.x; nz = u.z; } } u.x = nx; u.z = nz; bump(u);
    u.face = Math.atan2(wx, wz); u.walk += dt * 11; if (Math.sin(u.walk) * Math.sin(u.walk - dt * 11) < 0) Snd.step(); const g = World.groundAt(u.x, u.z, u.y + .3); if (u.y - g > .7) { u.air = true; u.vx = wx * u.speed; u.vz = wz * u.speed; u.vy = 0; } else u.y = g;
  } else { const g = World.groundAt(u.x, u.z, u.y + .3); if (u.y - g > .4) u.air = true; else u.y = g; if (World.slopeAt(u.x, u.z) > 2.3 && World.heightAt(u.x, u.z) > u.y - .2) { u.air = true; slide(u, dt); } }
  if (u.y < World.water - .55) { FX.splash(u.x, u.z); Snd.splash(); goHome(u, true); if (u === G.cur) endAction(); return; }
  // Harkenfallen und Kisten
  for (const t of G.traps) if (t.arm <= 0 && Math.abs(u.y - World.heightAt(t.x, t.z)) < 1 && Math.hypot(t.x - u.x, t.z - u.z) < 1.15) { G.traps.splice(G.traps.indexOf(t), 1); World.group.remove(t.m); if (t.id === 'mine') { Snd.tick(); say(u, 'tread'); explode(t.x, World.heightAt(t.x, t.z) + .3, t.z, WEAPONS.mine, t.owner); if (u === G.cur) endAction(); break; } Snd.clang(); FX.bits(u.x, u.y + 1.4, u.z, '#ffd23a', 12, 6); hurt(u, WEAPONS.rechen.dmg, t.owner); push(u, -Math.sin(u.face || u.yaw) * 7, WEAPONS.rechen.knock * .8, -Math.cos(u.face || u.yaw) * 7); setTimeout(() => u.alive && say(u, 'rake'), 300); if (u === G.cur) endAction(); break; }
  for (const c of G.crates) if (Math.abs(c.y - u.y) < 1.8 && Math.hypot(c.x - u.x, c.z - u.z) < 1.5) { if ((u.picked || 0) >= 2) { if (u === G.cur && !u.full && !Live.on) { u.full = true; setTimeout(() => { u.full = false; }, 4000); UI.toast('Hände voll! Mehr als zwei Kisten pro Zug kannst du nicht tragen.'); } break; } u.picked = (u.picked || 0) + 1; G.crates.splice(G.crates.indexOf(c), 1); World.group.remove(c.m); openCrate(u, c); break; }
  // Pose
  const aim = u === G.cur && (G.phase === 'aim' || G.phase === 'flight' || G.phase === 'intro'), want = aim && (!mv || Live.on) ? u.yaw : mv ? u.face : u.yaw; if (mv && !aim) u.yaw = want; let dy = want - u.mesh.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); u.mesh.rotation.y += dy * Math.min(1, dt * 14);
  u.mesh.position.set(u.x, u.y, u.z); const w = mv ? Math.sin(u.walk) : 0, T = G.clock + u.x; ud.footL.position.set(-.25, mv ? Math.max(0, w) * .22 : 0, w * .28); ud.footR.position.set(.25, mv ? Math.max(0, -w) * .22 : 0, -w * .28);
  u.squash = Math.max(0, (u.squash || 0) - dt * 4); u.recoil = Math.max(0, (u.recoil || 0) - dt * 3); u.swing = Math.max(0, (u.swing || 0) - dt * 2.6); u.hurtT = Math.max(0, u.hurtT - dt);
  const br = Math.sin(T * 2.6) * .018, sq = 1 - u.squash * .22 + br; ud.rig.scale.set(2 - sq, sq, 2 - sq); ud.rig.position.y = mv ? Math.abs(w) * .09 : 0; ud.rig.rotation.set(u.air ? clamp(-u.vy * .02, -.3, .3) + u.hurtT : -u.recoil * .18, 0, mv ? w * .07 : 0); ud.head.rotation.set(aim ? -G.pitch * .3 : Math.sin(T * .9) * .06, aim ? 0 : Math.sin(T * .55) * .45, u.hurtT ? Math.sin(G.clock * 40) * .2 : 0);
  if (aim) { ud.hold.visible = true; ud.hold.rotation.set(-G.pitch + (u.swing ? -1.6 + (1 - u.swing) * 3.2 : 0), 0, 0); ud.hold.position.z = .35 - u.recoil * .22; ud.armR.rotation.x = -1.15 - G.pitch * .6; ud.armL.rotation.set(-1.05 - G.pitch * .5, 0, .45); } else { ud.hold.visible = false; ud.armR.rotation.x = mv ? -w * .6 : u.air ? -2.4 : 0; ud.armL.rotation.set(mv ? w * .6 : u.air ? -2.4 : 0, 0, 0); }
}
// ---------- Zeppelin, Nachschub und Feuer ----------
function spawnCrate(x, z, y, type) {
  if (World.heightAt(x, z) < World.water + 1 || World.slopeAt(x, z) > .7 || World.props.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 1)) return false;
  const bag = Object.keys(CRATES).flatMap(t => Array(CRATES[t].p).fill(t)); type = type || pick(bag); const m = makeCrate(type); World.group.add(m); G.crates.push({ x, z, y, type, m });
  if (G.crates.length > 22) { const o = G.crates.splice(G.crates.findIndex(c => c.type !== 'gold'), 1)[0]; World.group.remove(o.m); FX.puff(o.x, o.y + .5, o.z, '#ffffff', 8, .3); } return true;
}
const ZEP_SHOW = 7.2; // so lange bleibt die Kamera beim Zeppelin
function startZep() {
  if (G.zep) World.group.remove(G.zep.m);
  // Lostopf: Jeder Verein kommt einmal dran, bevor neu gemischt wird. So wird nie einer bevorzugt
  if (!G.zepBag || !G.zepBag.length) { G.zepBag = G.teams.map((_, i) => i); for (let i = G.zepBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [G.zepBag[i], G.zepBag[j]] = [G.zepBag[j], G.zepBag[i]]; } if (G.zepBag[0] === G.zepLast) G.zepBag.push(G.zepBag.shift()); } while (G.zepBag.length > 1 && !alive(G.teams[G.zepBag[0]]).length) G.zepBag.shift(); G.zepLast = G.zepBag.shift(); if (!alive(G.teams[G.zepLast]).length) G.zepLast = G.teams.findIndex(T => alive(T).length);
  const T = G.teams[G.zepLast], o = pick(alive(T)), a = Math.random() * 6.283, dx = Math.sin(a), dz = Math.cos(a), m = makeZeppelin(); m.rotation.y = a; m.scale.setScalar(1.35); World.group.add(m);
  G.zep = { m, dx, dz, x: o.x - dx * 58, z: o.z - dz * 58, y: Math.max(26, World.heightAt(o.x, o.z) + 22), tx: o.x, ty: o.y, tz: o.z, s: 0, left: 8, n: 0, next: 38, spots: zepSpots(o), show: true, team: G.zepLast }; UI.toast(`Ein Zeppelin fliegt zu ${TEAMS[T.sp].name}!`, 4500);
}
// Landeplätze: im Kreis verteilt, 14 bis 75 Schritt vom Tier entfernt und mindestens 26 voneinander
function zepSpots(o) {
  const L = [], a0 = Math.random() * 6.283; for (let i = 0; i < 8; i++) for (let k = 0; k < 240; k++) { const a = k < 90 ? a0 + i * 2.4 + (Math.random() - .5) * (.5 + k * .06) : Math.random() * 6.283, d = k < 90 ? (i ? 26 + i * 6 : 14) + Math.random() * (10 + k * .3) : 18 + Math.random() * 72, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d, gap = k < 160 ? 26 : 19; if (World.heightAt(x, z) < World.water + 1.2 || World.slopeAt(x, z) > .65 || World.props.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 1.3) || !apart(x, z, gap) || L.some(q => Math.hypot(q.x - x, q.z - z) < gap)) continue; L.push({ x, z }); break; }
  return L;
}
function stepCrates(dt) {
  for (const c of G.crates) { const g = c.wx === undefined ? World.groundAt(c.x, c.z, 60) : World.groundAt(c.tx, c.tz, 60); if (c.y > g + .01) { if (c.wx !== undefined) { const n = Math.min(1, Math.hypot(c.tx - c.x, c.tz - c.z) / (Math.hypot(c.wx, c.wz) * dt || 1)); c.x += c.wx * dt * n; c.z += c.wz * dt * n; } c.y = Math.max(g, c.y - dt * 6.5); if (c.y <= g && c.tx !== undefined) { c.x = c.tx; c.z = c.tz; c.wx = undefined; } c.m.rotation.z = Math.sin(G.clock * 2) * .13; if (c.y <= g) { c.m.rotation.z = 0; c.m.userData.chute.visible = false; Snd.bounce(); } } else c.y = g; if (g < World.water && c.y <= World.water + .1) { FX.splash(c.x, c.z); World.group.remove(c.m); G.crates.splice(G.crates.indexOf(c), 1); break; } c.m.position.set(c.x, c.y, c.z); }
}
function stepZep(dt) {
  const q = G.zep; if (!q) return; const v = (q.show ? 12.5 : 20) * dt; q.x += q.dx * v; q.z += q.dz * v; q.s += v; q.m.position.set(q.x, q.y + Math.sin(G.clock * .9) * .4, q.z); q.m.rotation.z = Math.sin(G.clock * .7) * .03; for (const p of q.m.userData.props) p.rotation.z += dt * 24;
  q.hum = (q.hum || 0) - dt; if (q.hum < 0 && !G.over) { q.hum = .24; Snd.tone(74, 70, .3, 'sawtooth', .06); }
  if (!q.spoke && !q.show && G.phase === 'aim') { q.spoke = true; if (Math.random() < .55) radio(); }
  // Acht Kisten, die ersten beiden sind Waffenkisten. Der Wind trägt sie am Schirm weit auseinander
  if (q.left > 0 && q.s > q.next) { const g = q.spots[8 - q.left]; if (g) { const y = q.y - 6, type = q.n < 2 ? 'geraet' : null; if (spawnCrate(g.x, g.z, y, type)) { const c = G.crates[G.crates.length - 1], T = Math.max(1, (y - World.groundAt(g.x, g.z, 60)) / 6.5); c.tx = g.x; c.tz = g.z; c.x = q.x; c.z = q.z; c.wx = (g.x - q.x) / T; c.wz = (g.z - q.z) / T; q.n++; Snd.jump(); } } q.left--; q.next = q.s + 4.6; }
  if (q.s > 260) { World.group.remove(q.m); G.zep = null; }
}
function stepFires(dt) { for (const f of G.fires) { if (Math.random() > dt * 34) continue; const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * f.r, x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d, y = World.heightAt(x, z); if (y > World.water) FX.add(x, y + .15, z, 0, 2 + Math.random() * 2, 0, .22 + Math.random() * .3, .5 + Math.random() * .4, pick(['#ff8a1c', '#ffc629', '#e5392a', '#5a5048']), -1, 1); } }
function burn() { let n = 0; for (const u of G.units) if (u.alive && u.hp > 0 && G.fires.some(f => Math.hypot(f.x - u.x, f.z - u.z) < f.r && u.y - World.heightAt(f.x, f.z) < 3)) { hurt(u, 12, null); n++; } if (n) Snd.noise(.5, 1800, .3, .8, 'bandpass'); return n; }
const rarTag = w => `${WEAPONS[w].name.replace(/\u00AD/g, '')} (${RARITY[rarOf(w)].name})`;
function give(u, w, n = amountOf(w)) { u.ammo[w] = (u.ammo[w] || 0) + n; const c = RARITY[rarOf(w)]; for (let i = 0; i < 10 + rarOf(w) * 7; i++) FX.add(u.x, u.y + 1.2, u.z, (Math.random() - .5) * 5, 3 + Math.random() * 4, (Math.random() - .5) * 5, .12 + rarOf(w) * .03, .9, c.col, 9); if (rarOf(w) > 3) Snd.win(); else if (rarOf(w) > 2) Snd.tada(); else Snd.heal(); UI.weapon(); return (n > 1 ? n + ' × ' : '') + rarTag(w); }
function openCrate(u, c) {
  if (c.type === 'vesper') heal(u, 35);
  else if (c.type === 'geraet') { const w = rollWeapon(); UI.toast(`${u.name} findet ${give(u, w)}`, 3400, RARITY[rarOf(w)].col); }
  else if (c.type === 'gold') { const w = pick(TIERS[4]); UI.toast(`${u.name} öffnet die Goldkiste: ${give(u, w)}!`, 4500, RARITY[4].col); }
  else if (c.type === 'duenger') { u.boost = true; UI.toast(`Dünger! Der nächste Angriff von ${u.name} macht mehr Schaden.`); Snd.heal(); FX.puff(u.x, u.y + 1, u.z, '#8fd14a', 16, .25); }
  else { // Überraschungskiste: vier von zehn knallen, eine von acht ist legendär, sonst zwei Gartengeräte
    const z = Math.random(); if (z < .4) { UI.toast('Die Überraschung war eine Bombe!', 3000, '#c8352a'); explode(c.x, c.y + .3, c.z, { r: 3.8, dmg: 36, knock: 14 }, null); if (u === G.cur && G.phase === 'aim') endAction(); }
    else if (z < .525) { const w = pick(LEGEND); UI.toast(`Volltreffer! ${u.name} findet ${give(u, w, 1)}!`, 4500, RARITY[4].col); }
    else { const a = pick(LOOTG), b = pick(LOOTG); give(u, a, 1); UI.toast(`${u.name} findet ${WEAPONS[a].name} und ${give(u, b, 1)}`, 3400, RARITY[Math.max(rarOf(a), rarOf(b))].col); }
  }
}
// Die eine Goldkiste der Partie: landet möglichst gleich weit von allen entfernt
function dropGold() {
  let b = null; for (let k = 0; k < 260; k++) { const A = Live.on ? Live.arena : { x: 0, z: 0, R: 34 * K }, a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * A.R * .9, x = A.x + Math.sin(a) * d, z = A.z + Math.cos(a) * d; if (World.heightAt(x, z) < World.water + 1.6 || World.slopeAt(x, z) > .6 || World.near(x, z).some(p => Math.hypot(p.x - x, p.z - z) < p.r + 1.5)) continue; const L = G.teams.map(T => Math.min(...alive(T).map(u => Math.hypot(u.x - x, u.z - z)), 999)).filter(v => v < 999), lo = Math.min(...L), hi = Math.max(...L), q = -(hi - lo) - (lo < 14 ? 40 : 0) - lo * .12; if (!b || q > b.q) b = { x, z, q }; }
  if (!b || !spawnCrate(b.x, b.z, World.heightAt(b.x, b.z) + 34, 'gold')) return false; G.goldDone = true; Snd.tada(); const t = 'Die Goldkiste kommt! Es gibt sie nur ein einziges Mal.'; if (Live.on) for (const u of G.units) Live.say(u, t, true); else UI.toast(t, 5000, RARITY[4].col); return true;
}
function slide(u, dt) { const e = .6, gx = World.heightAt(u.x - e, u.z) - World.heightAt(u.x + e, u.z), gz = World.heightAt(u.x, u.z - e) - World.heightAt(u.x, u.z + e), l = Math.hypot(gx, gz) || 1; u.vx = clamp(u.vx + gx / l * 14 * dt, -9, 9); u.vz = clamp(u.vz + gz / l * 14 * dt, -9, 9); }
function bump(u, air) {
  for (const p of World.near(u.x, u.z)) { const dx = u.x - p.x, dz = u.z - p.z, d = Math.hypot(dx, dz), R = p.r + .5; if (d < R && u.y < p.top - .45 && u.y > p.y - 2) { const a = dx / (d || 1), c = dz / (d || 1); u.x = p.x + a * R; u.z = p.z + c * R; if (air) { const k = u.vx * a + u.vz * c; if (k < 0) { u.vx -= 1.4 * k * a; u.vz -= 1.4 * k * c; } } } }
  if (!air) for (const o of G.units) if (o !== u && o.alive) { const dx = u.x - o.x, dz = u.z - o.z, d = Math.hypot(dx, dz); if (d < 1.1 && Math.abs(o.y - u.y) < 1.6) { u.x = o.x + dx / (d || 1) * 1.1; u.z = o.z + dz / (d || 1) * 1.1; } }
}
function stepProj(dt) {
  for (const p of G.proj.slice()) {
    if (p.W.kind === 'mower') { p.t += dt; if (p.W.seek) { let e = null, D = 1e9; for (const q of G.units) if (q.alive && q.team !== p.owner.team) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < D) { D = d; e = q; } } if (e) { const w = Math.atan2(e.x - p.x, e.z - p.z) - p.yaw; p.yaw += clamp(Math.atan2(Math.sin(w), Math.cos(w)), -3 * dt, 3 * dt); } if (Math.random() < dt * 3) Snd.tone(330, 250, .14, 'sawtooth', .16); } p.x += Math.sin(p.yaw) * p.W.speed * dt; p.z += Math.cos(p.yaw) * p.W.speed * dt; const g = World.heightAt(p.x, p.z), rise = g + .3 - p.y; p.y = g + .3; if (p.W.seek) for (const q of World.props) { const ax = p.x - q.x, az = p.z - q.z, d = Math.hypot(ax, az), R = q.r + .75; if (d < R && q.top > p.y) { p.x = q.x + ax / (d || 1) * R; p.z = q.z + az / (d || 1) * R; p.yaw += 2.6 * dt; } } p.m.rotation.set(clamp(-rise / (p.W.speed * dt), -.8, .8), p.yaw, 0, 'YXZ'); p.m.position.set(p.x, p.y, p.z); if (Math.random() < .6) FX.add(p.x, p.y + .3, p.z, (Math.random() - .5) * 4, 4, (Math.random() - .5) * 4, .1, .5, '#8fd14a'); if (!p.W.seek && (p.t * 14 | 0) % 2) Snd.tone(90, 110, .05, 'sawtooth', .06);
      const hit = G.units.some(u => u.alive && (u !== p.owner || p.t > .6) && Math.abs(u.y - p.y) < 1.5 && Math.hypot(u.x - p.x, u.z - p.z) < 1.2) || !p.W.seek && World.props.some(q => q.top > p.y && Math.hypot(q.x - p.x, q.z - p.z) < q.r + .5); if (hit || p.t > p.W.life || rise > (p.W.seek ? 1.2 : .55)) boomProj(p); else if (g < World.water - .1) sink(p); continue; }
    let res = null; for (let k = 0; k < 2 && !res; k++) res = advance(p, dt / 2);
    if (p.bounced) { p.bounced = false; Snd.bounce(); FX.puff(p.x, p.y - .2, p.z, '#d8cdb8', 3, .15); }
    p.m.position.set(p.x, p.y, p.z); if (p.id === 'brummer') p.m.rotation.y = Math.atan2(p.vx, p.vz); else if (p.id === 'gurke' || p.W.nose) p.m.rotation.set(-Math.atan2(p.vy, Math.hypot(p.vx, p.vz)), Math.atan2(p.vx, p.vz), 0, 'YXZ'); else if (!p.stuck) { p.m.rotation.x += dt * 7; p.m.rotation.z += dt * 3; } if (Math.random() < .5) FX.add(p.x, p.y, p.z, 0, .4, 0, .11, .45, '#f7f1e2', 0, 1);
    if (res === 'hit') boomProj(p); else if (res === 'water') sink(p);
  }
}
function rmProj(p) { G.proj.splice(G.proj.indexOf(p), 1); World.group.remove(p.m); p.m.geometry.dispose(); }
function sink(p) { rmProj(p); FX.splash(p.x, p.z); Snd.splash(); G.boomT = 0; G.cam.at = new V3(p.x, 0, p.z); }
function boomProj(p) { rmProj(p); explode(p.x, p.y, p.z, p.W, p.owner); if (p.W.split) for (let i = 0; i < p.W.split; i++) { const a = i / p.W.split * 6.283 + Math.random() * .6, s = 3 + Math.random() * 4.5; const q = launch(p.W.sub || 'brummer', new V3(p.x, p.y + 1, p.z), p.W.apex ? new V3(p.vx * .3 + Math.sin(a) * s * .8, 1 + Math.random() * 3, p.vz * .3 + Math.cos(a) * s * .8) : new V3(Math.sin(a) * s, 8 + Math.random() * 4, Math.cos(a) * s), p.owner); q.t = -.2; } }

// ---------- Computergegner ----------
function planShot(u) {
  let best = null; const err = u.team.err;
  const opts = ['panzerfaust', 'streu', 'molotow', 'haft', 'rakete', 'moersergr', 'granate', 'granatwerfer', 'riese', 'ruebe', 'chili', 'moerser', 'bienen', 'gurke', 'schnecke', 'melone', 'zwerg', 'kartoffel'].filter(w => u.ammo[w] > 0), P = [.2, .42, .65, .85, 1.08], C = { x: u.x, z: u.z };
  const rate = (x, y, z, W) => { let s = 0; for (const o of G.units) if (o.alive) { const d = Math.hypot(o.x - x, o.y + .9 - y, o.z - z); if (d > W.r + .8) continue; const dm = Math.min(o.hp, W.dmg * clamp(1.15 - d / (W.r + .8), 0, 1)); s += o === u ? -dm * 1.8 : o.team === u.team ? -dm * 1.3 : dm + (dm >= o.hp ? 25 : 0); } return s; };
  const foes = G.units.filter(e => e.alive && e.team !== u.team).sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z)).slice(0, 5);
  for (const e of foes) {
    const yaw = Math.atan2(e.x - C.x, e.z - C.z), D = Math.hypot(e.x - C.x, e.z - C.z);
    for (const w of opts) for (const p of P) { const W = WEAPONS[w], d = dirOf(yaw, p), o = muzzle(u, d), R = D - .95 * Math.cos(p), h = e.y + .6 - o.y, q = 2 * Math.cos(p) ** 2 * (R * Math.tan(p) - h); if (q <= 0) continue; const v = Math.sqrt(GRAV * (W.g || 1) * R * R / q);
      for (const k of W.kind === 'bounce' && !W.sticky ? [.7, .82, .94] : [1]) { const pw = (v * k - W.vmin) / (W.vmax - W.vmin); if (pw < 0 || pw > 1) continue; const s = { W, x: o.x, y: o.y, z: o.z, vx: d.x * v * k, vy: d.y * v * k, vz: d.z * v * k, t: 0, owner: u }; let r = null, n = 0; while (!(r = advance(s, .035)) && n++ < 220); if (r !== 'hit') continue; const sc = rate(s.x, s.y, s.z, W.split ? { r: 5.5, dmg: 52 } : W) - (u.ammo[w] === Infinity ? 0 : 5) + Math.random() * 4; if (!best || sc > best.sc) best = { sc, w, yaw, p, pw }; } }
    const sky = ['artillerie', 'luft', 'tauben'].find(w => u.ammo[w] > 0); if (sky && D > 18 && D < AIR[1] - 3 && !u.team.units.some(f => f.alive && Math.hypot(f.x - e.x, f.z - e.z) < 9)) { const sc = 30 + Math.random() * 14; if (!best || sc > best.sc) best = { sc: sc + rarOf(sky) * 5, w: sky, yaw, p: .4, pw: (D - AIR[0]) / (AIR[1] - AIR[0]) }; }
    if (u.ammo.gans > 0 && D > 7 && D < 45) { const sc = 24 + Math.random() * 16; if (!best || sc > best.sc) best = { sc, w: 'gans', yaw, p: .1, pw: 0 }; }
    if (D < 2.8 && Math.abs(e.y - u.y) < 2) { const kn = u.ammo.messer > 0, sc = (kn ? 48 : 36) + Math.random() * 8 + (e.hp <= (kn ? 46 : 30) ? 25 : 0); if (!best || sc > best.sc) best = { sc, w: kn ? 'messer' : 'schaufel', yaw, p: .1, pw: 0 }; }
    else if (D < 115) {
      const p = Math.atan2(e.y + .95 - (u.y + 1.5), D), d = dirOf(yaw, p), o = { x: u.x + d.x, y: u.y + 1.5, z: u.z + d.z }; let ok = true;
      for (let i = 1; i < D - 1.8; i += .5) { const x = o.x + d.x * i, y = o.y + d.y * i, z = o.z + d.z * i; if (y < World.heightAt(x, z) + .1 || World.near(x, z).some(q => y < q.top && Math.hypot(q.x - x, q.z - z) < q.r + .15) || G.units.some(a => a !== u && a !== e && a.alive && Math.abs(a.y + .9 - y) < 1.1 && Math.hypot(a.x - x, a.z - z) < 1)) { ok = false; break; } }
      if (ok) for (const [w, far, val] of [['flammen', 8, 62], ['gatling', 55, 95 * (1 - D / 110)], ['salve', 60, 80], ['panzerb', 115, 78], ['schrot', 13, 54 * (1 - D / 30)], ['sturm', 70, 48 * (1 - D / 160)], ['mg', 34, 44 * (1 - D / 90)], ['mp', 26, 42 * (1 - D / 60)], ['sniper', 115, 40], ['revolver', 40, 34 * (1 - D / 110)], ['karabiner', 80, 30 * (1 - D / 200)], ['pistole', 34, 20 * (1 - D / 90)], ['erbse', 15, 36 * (1 - D / 26)]]) if (u.ammo[w] > 0 && D < far) { const sc = Math.min(val, e.hp) + (e.hp <= val ? 24 : 0) + Math.random() * 6; if (!best || sc > best.sc) best = { sc, w, yaw, p, pw: 0 }; }
    }
  }
  const aid = u.ammo.verband > 0 ? 'verband' : 'tee'; if (u.ammo[aid] > 0) { const f = u.team.units.filter(o => o.alive && Math.hypot(o.x - u.x, o.z - u.z) < 5).sort((a, b) => a.hp - a.max - b.hp + b.max)[0]; if (f && f.max - f.hp > 38 && (!best || best.sc < 45)) best = { sc: 45, w: aid, yaw: u.yaw, p: .1, pw: 0 }; }
  const trap = u.ammo.mine > 0 ? 'mine' : 'rechen'; if (u.ammo[trap] > 0 && (!best || best.sc < 9)) best = { sc: 9, w: trap, yaw: u.yaw, p: .1, pw: 0 };
  if (best && best.w !== aid) { const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; best.yaw += g() * err * .55; best.pw = clamp(best.pw * (1 + g() * err * .75), 0, 1); }
  return best;
}
function stepAI(dt) {
  const u = G.cur, A = G.ai; A.t += dt; In.mx = In.my = 0; G.camYaw = u.yaw;
  if (A.st === 'think' && !A.shop && A.t > .5) { A.shop = true; const c = G.crates.filter(c => World.heightAt(c.x, c.z) > World.water + .5).sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0]; if (c && Math.hypot(c.x - u.x, c.z - u.z) < 48 && (u.picked || 0) < 2 && Math.random() < .75) { A.st = 'walk'; A.t = 0; A.off = 0; A.lx = u.x; A.lz = u.z; A.goal = c; A.fetch = c; } }
  else if (A.st === 'think' && A.t > .7) { A.plan = planShot(u); if (A.plan && A.plan.sc > (A.walked > 5 ? 3 : 15) || A.walked > 9) { A.st = A.plan ? 'aim' : 'rest'; A.t = 0; if (A.plan) setWeapon(A.plan.w); } else { A.st = 'walk'; A.t = 0; A.off = 0; A.lx = u.x; A.lz = u.z; A.goal = G.crates.find(c => c.y < 20 && Math.hypot(c.x - u.x, c.z - u.z) < 22) || nearestEnemy(u); } }
  else if (A.st === 'walk') { const g = A.goal, yaw = Math.atan2(g.x - u.x, g.z - u.z) + A.off, dy = Math.atan2(Math.sin(yaw - u.yaw), Math.cos(yaw - u.yaw)); u.yaw += dy * Math.min(1, dt * 5); G.camYaw = u.yaw; In.my = 1; A.walked += dt; A.chk = (A.chk || 0) + dt; if (A.chk > .5) { A.chk = 0; if (Math.hypot(u.x - A.lx, u.z - A.lz) < 1.1) { A.off = (Math.random() < .5 ? -1 : 1) * (.9 + Math.random() * .9); In.jump = Math.random() < .6; } else A.off *= .4; A.lx = u.x; A.lz = u.z; } if (A.fetch ? !G.crates.includes(A.fetch) || A.t > 6 : A.t > 2.4 || Math.hypot(g.x - u.x, g.z - u.z) < 2.3) { if (A.fetch) { A.fetch = null; A.walked = Math.min(A.walked, 3); } A.st = 'think'; A.t = .3; } }
  else if (A.st === 'aim') { const P = A.plan, dy = Math.atan2(Math.sin(P.yaw - u.yaw), Math.cos(P.yaw - u.yaw)), k = Math.min(1, dt * 5); u.yaw += dy * k; G.pitch += (P.p - G.pitch) * k; if (A.t > 1.15) { u.yaw = P.yaw; G.pitch = P.p; const W = WEAPONS[P.w]; if (W.vmax) { G.charging = true; A.st = 'charge'; G.charge = 0; } else shoot(0); } }
  else if (A.st === 'charge') { G.charge = Math.min(A.plan.pw, G.charge + dt / 1.5); if (G.charge >= A.plan.pw) shoot(A.plan.pw); }
  else if (A.st === 'rest') { setWeapon('kaffee'); shoot(0); }
}

// ---------- Spielschritt ----------
function fireDown() { if (Live.on) { if (Live.touch) Live.touch.ctl.fd = true; return; } if (G.phase !== 'aim' || G.cur.team.ai) return; const W = WEAPONS[G.weapon]; if (W.kind === 'jet') { if (G.cur.fuel <= 0) { if (!(G.cur.ammo.blaeser > 0)) return; G.cur.ammo.blaeser--; G.cur.fuel = W.fuel; UI.weapon(); } G.jetting = true; } else if (G.cur.air && G.cur.y - World.groundAt(G.cur.x, G.cur.z, G.cur.y) > .5) { UI.toast('Erst landen, dann schießen.'); return; } else if (W.kind === 'scope') { if (!G.scoping) { G.scoping = true; G.pitch = clamp(G.pitch, -.4, .5); if (G.pitch > .35) G.pitch = .02; Snd.bolt(); } else if (G.scope >= 1) { G.breath = true; G.breathT = 0; } } else if (W.vmax) { G.charging = true; G.charge = 0; } else shoot(0); }
function fireUp() { if (Live.on) { if (Live.touch) Live.touch.ctl.fd = false; return; } G.jetting = false; if (G.breath) { if (G.phase === 'aim' && G.scoping) shoot(0); G.breath = false; return; } if (G.phase === 'aim' && G.charging && !G.cur.team.ai) shoot(G.charge); }
function step(dt) {
  G.clock = (G.clock || 0) + dt; G.t += dt; const u = G.cur;
  if (G.phase === 'intro' && G.t > (G.zep && G.zep.show ? ZEP_SHOW : 1.5)) { if (G.zep) G.zep.show = false; beginAim(); }
  Scene.step(dt); stepZep(dt); stepFires(dt); stepBurst(dt); stepPlane(dt); stepBullet(dt); stepScope(dt);
  if (G.phase === 'aim') {
    if (!G.goldDone && G.turnNo >= G.goldAt && (G.goldT -= dt) <= 0 && !dropGold()) G.goldT = 1;
    if (u.team.ai) stepAI(dt); else { u.yaw -= In.dyaw; G.pitch = clamp(G.pitch + In.dpitch, -.5, 1.35); G.camYaw = u.yaw; }
    if (G.phase === 'aim') { const o = Math.ceil(G.time); if (!G.charging) G.time -= dt; if (!u.team.ai && Math.ceil(G.time) < o && G.time < 6) Snd.tick(); if (!u.team.ai && !G.hurry && G.time < 14) { G.hurry = true; say(u, 'hurry', .5); } if (G.charging && !u.team.ai) { G.charge += dt / 1.7; if (G.charge >= 1) { G.charge = 1; shoot(1); } } if (G.time <= 0) { UI.toast('Zeit um!'); endAction(); } if (!u.alive) endAction(); }
    if (u.fuel <= 0) G.jetting = false;
  } In.dyaw = In.dpitch = 0;
  if (G.phase !== 'aim') { G.jetting = false; if (u) u.fuel = 0; }
  if (G.phase === 'flight' && G.t > 25) { G.burst = G.bullet = null; for (const p of G.proj.slice()) rmProj(p); }
  if (G.phase === 'flight' && !G.proj.length && !G.burst && !G.bullet && G.t > (WEAPONS[G.weapon].kind === 'scope' ? 1 : .7)) endAction();
  for (const q of G.units) stepUnit(q, dt); stepProj(dt);
  for (const t of G.traps) t.arm -= dt;
  stepCrates(dt);
  G.boomT = (G.boomT || 0) + dt;
  if (G.phase === 'settle') { const busy = G.proj.length || G.units.some(q => q.alive && q.air) || G.boomT < 1 || Talk.busy() && Talk.prio > 5; if (G.quip && !Talk.busy() && G.boomT > .5) { const q = G.quip; G.quip = null; if (q.u.alive) { say(q.u, 'kill', .85); return; } } if (busy && G.t < 9) return; if (!G.burned) { G.burned = true; if (burn()) { G.boomT = 0; return; } } const out = G.units.find(q => q.alive && q.hp <= 0); if (out) { G.cam.mode = 'at'; G.cam.at = new V3(out.x, out.y + 1, out.z); if (!G.outT) G.outT = G.clock; if (G.clock - G.outT > .7) { G.outT = 0; goHome(out); G.boomT = 0; } return; }
    if (G.shooter === u && u.alive && !G.said) { G.said = true; if (G.selfHit) say(u, 'self'); else if (!G.lastHit && G.shotKind) say(u, 'miss', .75); } if (G.t > 1.4) { G.said = false; G.selfHit = false; G.shotKind = null; G.shooter = null; nextTurn(); } }
  if (G.phase === 'flight') G.shotKind = WEAPONS[G.weapon].vmax;
}

// ---------- Kamera und Zielhilfe ----------
const Cam = new THREE.PerspectiveCamera(58, 1, .1, 1250);
const Arc = { n: 26, build() { this.m = new THREE.InstancedMesh(GEO.lo, new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), this.n); this.m.frustumCulled = false; World.scene.add(this.m); this.M = new THREE.Matrix4(); },
  update() { const u = G.cur, W = WEAPONS[G.weapon], on = G.phase === 'aim' && u && !u.team.ai && W.kind !== 'melee' && W.kind !== 'heal' && W.kind !== 'rest' && W.kind !== 'jet' && W.kind !== 'trap' && W.kind !== 'wall' && W.kind !== 'scope'; this.m.visible = !!on; if (!on) return;
    const d = dirOf(u.yaw, W.kind === 'mower' ? 0 : G.pitch), o = muzzle(u, d), pw = G.charging ? G.charge : .45, v = lerp(W.vmin || 0, W.vmax || 0, pw), s = { W, x: o.x, y: o.y, z: o.z, vx: d.x * v, vy: d.y * v, vz: d.z * v, t: 0, owner: u }; let dead = false; const at = (W.kind === 'air' || W.kind === 'tele') && airTarget(u, G.charging ? G.charge : .45);
    for (let i = 0; i < this.n; i++) { if (at) { s.x = at.x; s.z = at.z; s.y = Math.max(World.water, World.heightAt(at.x, at.z)) + .3 + i * .7; } else if (W.vmax) { if (!dead) for (let k = 0; k < 2; k++) if (advance(s, .028)) { dead = true; break; } } else { s.x = o.x + d.x * i * .9; s.z = o.z + d.z * i * .9; s.y = W.kind === 'mower' ? World.heightAt(s.x, s.z) + .4 : o.y + d.y * i * .9; if ((W.kind === 'pellet' || W.kind === 'burst') && s.y < World.heightAt(s.x, s.z)) dead = true; } const z = dead ? 0 : (Look.retro ? .19 : .13) * (1 - i / this.n * .6); this.M.makeScale(z, z, z); this.M.setPosition(s.x, s.y, s.z); this.m.setMatrixAt(i, this.M); } this.m.instanceMatrix.needsUpdate = true; } };
function updateCam(dt) {
  const c = G.cam, p = new V3(), l = new V3(), u = G.cur; let k = 5;
  if (G.phase === 'scene') k = Scene.cam(p, l);
  else if (G.phase === 'title') { const a = G.clock * .07 + 2.2; p.set(Math.sin(a) * 34, 15, Math.cos(a) * 34); l.set(0, 4, 0); k = 2; const g = World.heightAt(p.x, p.z) + 5; p.y = Math.max(p.y, g); }
  else if (c.map) { p.set(Math.sin(G.camYaw || 0) * -44 * K, 62 * K, Math.cos(G.camYaw || 0) * -44 * K); l.set(0, 0, 0); }
  else if (G.phase === 'intro' && G.zep && G.zep.show) { // erst neben dem Rumpf, dann vom Boden beim Abwurf zusehen
    const q = G.zep, sx = q.dz, sz = -q.dx;
    if (G.t < 2.7) { p.set(q.x + q.dx * 21 + sx * 25, q.y - 5, q.z + q.dz * 21 + sz * 25); l.set(q.x + q.dx * 2, q.y - 1, q.z + q.dz * 2); k = q.cut1 ? 9 : 1e4; q.cut1 = true; }
    else { p.set(q.tx + q.dx * 25 + sx * 21, q.ty + 6.5, q.tz + q.dz * 25 + sz * 21); l.set(lerp(q.tx, q.x, .55), q.ty + 11, lerp(q.tz, q.z, .55)); k = q.cut2 ? 5 : 1e4; q.cut2 = true; }
  }
  else if (G.bullet && G.bullet.p) { const B = G.bullet, r = new V3(-B.d.z, 0, B.d.x).normalize(), n = B.s / B.len, a = lerp(.5, 1.25, n); p.copy(B.p).addScaledVector(B.d, -lerp(1.9, 3.6, n)).addScaledVector(r, a).add(new V3(0, .45 + n * .3, 0)); l.copy(B.p).addScaledVector(B.d, 7); k = B.seen ? 34 : 1e4; B.seen = true; }
  else if (c.mode === 'over') { const a = G.clock * .25, q = u || { x: 0, y: 3, z: 0 }; p.set(q.x + Math.sin(a) * 9, q.y + 5, q.z + Math.cos(a) * 9); l.set(q.x, q.y + 1.2, q.z); }
  else if (c.mode === 'proj' && G.proj.length) { const q = G.proj[0], s = Math.hypot(q.vx, q.vz) || 1, mo = q.W.kind === 'mower', dx = mo ? Math.sin(q.yaw) : q.vx / s, dz = mo ? Math.cos(q.yaw) : q.vz / s; if (s > 1.5 || mo) c.d = [dx, dz]; const d = c.d || [dx, dz]; p.set(q.x - d[0] * 11, q.y + 5, q.z - d[1] * 11); l.set(q.x, q.y, q.z); k = 6; c.at = l.clone(); }
  else if ((c.mode === 'proj' || c.mode === 'at') && c.at) { const a = c.at, d = c.d || [0, 1]; p.set(a.x - d[0] * 12, a.y + 7.5, a.z - d[1] * 12); l.copy(a); k = 3; }
  else if (u) { const y = u.yaw, pt = G.pitch, z = G.phase === 'intro' ? 1.35 : 1, D = 8 * z, cp = clamp(pt * .62, -.35, .62), d = dirOf(y, cp), rx = -Math.cos(y), rz = Math.sin(y), side = 1.3; p.set(u.x - d.x * D + rx * side, u.y + 4.7 * z - d.y * D * .55, u.z - d.z * D + rz * side); l.set(u.x + d.x * 9 + rx * side, u.y + .7 + Math.sin(pt) * 5.2, u.z + d.z * 9 + rz * side); k = 11; }
  if (!c.map && G.phase !== 'title') { // Hindernisse zwischen Tier und Kamera
    if (u && c.mode === 'unit') { const o = new V3(u.x, u.y + 1.9, u.z); let f = 1; for (let i = 1; i <= 10; i++) { const t = i / 10, x = lerp(o.x, p.x, t), y = lerp(o.y, p.y, t), z = lerp(o.z, p.z, t); if (World.props.some(q => y < q.top + .6 && y > q.y && Math.hypot(x - q.x, z - q.z) < q.r + .45) || World.heightAt(x, z) > y - .3) { f = Math.max(.3, t - .1); break; } } p.lerpVectors(o, p, f); }
    p.y = Math.max(p.y, World.heightAt(p.x, p.z) + .8, World.water + .7); }
  // Kamera fährt vom Rücken ans Auge und zoomt durchs Zielfernrohr
  const z = c.map || !u ? 0 : smooth(0, 1, G.scope); let fov = Cam.base || 56;
  if (z > 0 && G.phase !== 'title') { const s = scopeRay(u); s.d.y += G.kick * .035; const e = s.o.clone(), f = s.o.clone().addScaledVector(s.d, 30); p.lerp(e, z); l.lerp(f, z); k = lerp(k, 60, z); fov = lerp(fov, lerp(24, 6.5, smooth(0, 3.2, G.zoomT || 0)), z * z); } // erst grob, dann stetig näher heran
  for (const q of G.units) q.mesh.visible = !(q === u && G.scope > .45); if (Math.abs(Cam.fov - fov) > .01) { Cam.fov = fov; Cam.updateProjectionMatrix(); }
  const F = World.scene.fog; if (F) { F.near = c.map ? 400 : World.fog[0]; F.far = c.map ? 900 : World.fog[1]; } // Übersicht ohne Dunst
  const q = 1 - Math.exp(-k * dt); c.p.lerp(p, q); c.l.lerp(l, q); Cam.position.copy(c.p); for (const o of World.props) o.mesh.visible = c.map || G.phase === 'title' || !(Math.hypot(o.x - c.p.x, o.z - c.p.z) < o.r + 2.4 && c.p.y < o.top + 2 && c.p.y > o.y - 1); /* nichts direkt vor der Linse */ G.shake = Math.max(0, G.shake - dt * 1.6); if (G.shake && !UI.calm) { Cam.position.x += (Math.random() - .5) * G.shake; Cam.position.y += (Math.random() - .5) * G.shake; } Cam.lookAt(c.l); if (c.map || G.phase === 'title') World.focus(0, 0); else World.focus(c.l.x, c.l.z);
}
