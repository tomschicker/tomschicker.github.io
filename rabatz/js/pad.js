'use strict';
// Handys als Controller. iPad und Handys treffen sich unter einem vierstelligen Code.
// Jedes Gerät hält nur seinen eigenen Zustand aktuell (presence): Zähler und absolute Werte, damit verlorene Pakete nichts kaputt machen.
const Pad = {
  URL: 'https://claude.ai/artifact/Up7fZG5QZPnAw9X4AQF1xZ', room: null, code: '', slots: {}, seen: {}, mode: '',
  // In Claude läuft die Verbindung über "room". Auf einer eigenen Webadresse verbinden sich die Geräte direkt (WebRTC),
  // ein öffentlicher PeerJS-Dienst hilft nur beim Finden. Niemand braucht dafür ein Konto.
  PRE: 'rabatz-rabatte-v1-', cfg: undefined,
  get own() { return !(window.claude && window.claude.use) && /^https?:$/.test(location.protocol); },
  lib() { return window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => no(new Error('netz')); document.head.append(s); }); },
  async rtcRoom(code, role) {
    await this.lib(); const host = role === 'host', pre = this.PRE; return new Promise((ok, no) => {
      const C = new Map(), H = []; let mine = {}, dead = false, open = false, t = 0, hostC = null; const peer = host ? new Peer(pre + code, this.cfg) : new Peer(this.cfg);
      const snap = () => [{ peer: peer.id || '', sameTab: true, presence: mine }, ...[...C].map(([id, c]) => ({ peer: id, sameTab: false, presence: c.p }))], tell = () => { for (const [h] of H) h({ peers: snap() }); };
      const send = () => { if (!t) t = setTimeout(() => { t = 0; for (const c of C.values()) if (c.c.open) c.c.send(mine); }, 25); };
      const fail = m => { if (dead) return; dead = true; clearInterval(beat); clearTimeout(limit); peer.destroy(); if (!open) no(new Error(m || 'netz')); for (const [, e] of H) if (e) e({ code: 'upstream_error' }); };
      const limit = setTimeout(() => { if (!open) fail('netz'); }, 15000), room = { peers: snap, presence: async p => { mine = { ...mine, ...p }; send(); }, onPeers: (h, e) => { H.push([h, e]); setTimeout(() => h({ peers: snap() }), 0); }, leave: async () => { dead = true; clearInterval(beat); clearTimeout(limit); H.length = 0; peer.destroy(); } };
      const ready = () => { if (!open) { open = true; clearTimeout(limit); ok(room); } };
      const wire = c => { c.on('open', () => { if (host && C.size >= 6) { c.close(); return; } C.set(c.peer, { c, p: {}, at: performance.now() }); c.send(mine); if (!host) ready(); tell(); }); c.on('data', d => { const x = C.get(c.peer); if (!x || !d || typeof d !== 'object' || Array.isArray(d)) return; x.at = performance.now(); if (x.p !== d) { x.p = d; tell(); } }); const gone = () => { const x = C.get(c.peer); if (x && x.c === c) { C.delete(c.peer); tell(); } if (!host && !dead) setTimeout(join, 900); }; c.on('close', gone); c.on('error', gone); };
      const join = () => { if (!dead && !peer.destroyed) { if (peer.disconnected) peer.reconnect(); hostC = peer.connect(pre + code, { reliable: true }); wire(hostC); } };
      // Alle 700 ms ein Lebenszeichen; wer 6 Sekunden schweigt, gilt als weg
      const beat = setInterval(() => { send(); for (const [id, x] of C) if (performance.now() - x.at > 6000) { x.c.close(); C.delete(id); tell(); } }, 700);
      peer.on('open', () => { if (host) ready(); else if (!hostC) join(); }); peer.on('connection', c => { if (host) wire(c); else c.close(); }); peer.on('disconnected', () => setTimeout(() => { if (!dead && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500));
      peer.on('error', e => { if (e.type === 'unavailable-id') fail('belegt'); else if (e.type === 'peer-unavailable') { if (!open) fail('code'); else setTimeout(join, 2500); } else if (!open) fail('netz'); });
    });
  },
  async open(code, role) {
    if (this.own) { const n = await this.rtcRoom(code, role); if (role !== (this.mode === 'pad' ? 'pad' : 'host')) { n.leave(); throw new Error('weg'); } this.room = n; this.code = code; return n; }
    const w = window.claude, r = w && w.use ? await Promise.race([w.use('room'), new Promise(k => setTimeout(() => k(null), 15000))]) : null; if (!r) throw new Error('none');
    const n = await r.join('rabatz-' + code); if (role !== (this.mode === 'pad' ? 'pad' : 'host')) { n.leave().catch(() => {}); throw new Error('weg'); } // inzwischen wurde das Gerät zum Controller
    this.room = n; this.code = code; return n;
  },
  // ---------- iPad ----------
  has(slot) { return !!this.slots[slot]; },
  pads() { return this.room ? this.room.peers().filter(p => p.presence && p.presence.role === 'pad') : []; },
  async host(changed) {
    if (this.mode === 'host') { this.changed = changed; changed(); return; }
    let room; for (let k = 0; !room; k++) try { room = await this.open(String(1000 + Math.random() * 9000 | 0), 'host'); } catch (e) { if (e.message !== 'belegt' || k > 4) throw e; } this.mode = 'host'; this.changed = changed; await room.presence({ role: 'host' });
    room.onPeers(() => { const L = this.pads(); let ch = false; for (const s of [1, 2, 3, 4]) { if (this.slots[s] && !L.some(p => p.peer === this.slots[s] && p.presence.p === s)) { delete this.slots[s]; ch = true; } if (!this.slots[s]) { const q = L.find(p => p.presence.p === s); if (q) { this.slots[s] = q.peer; ch = true; } } } if (ch) { this.publish(true); if (this.changed) this.changed(); } }, () => { this.mode = ''; this.slots = {}; if (this.changed) this.changed(); });
    changed();
  },
  publish(now) {
    if (this.mode !== 'host') return; const t = performance.now(); if (!now && t < (this.next || 0)) return; this.next = t + 200; const u = G.cur, run = u && !Live.on && !G.over && !$q('#hud').hidden, me = run && !u.team.ai, am = {};
    if (me) for (const w in u.ammo) if (u.ammo[w] > 0) am[w] = u.ammo[w] === Infinity ? -1 : u.ammo[w];
    const s = { own: { ...this.slots }, teams: G.phase === 'title' ? null : G.teams.map(T => T.sp), slot: me ? u.team.i + 1 : 0, name: run ? u.name : '', hp: run ? u.hp : 0, lv: Live.on ? { 1: Live.state(1), 2: Live.state(2), 3: Live.state(3), 4: Live.state(4) } : null, phase: Live.on ? 'live' : Scene.on ? 'scene' : run ? G.phase : 'menu', w: G.weapon, am, sc: !!G.scoping, tm: run && G.phase === 'aim' ? Math.ceil(G.time) : 0, tgt: $q('#aim').hidden ? '' : $q('#aim').textContent }, j = JSON.stringify(s);
    if (j === this.lastJ) return; this.lastJ = j; this.room.presence(s).catch(() => {});
  },
  // Läuft vor jedem Bild: liest das Handy des Vereins, der dran ist
  tick() {
    if (this.mode !== 'host') return; this.publish(); const n = v => typeof v === 'number' && isFinite(v) ? v : 0;
    for (const p of this.pads()) {
      const s = p.presence.p; if (this.slots[s] !== p.peer) continue; const d = p.presence, o = this.seen[p.peer], c = { ax: n(d.ax), ay: n(d.ay), fc: n(d.fc), fd: d.fd === true, j: n(d.j), wn: n(d.wn), m: n(d.m), moved: !!(o && o.moved) }; this.seen[p.peer] = c; if (!o) continue;
      if (Live.on) { const q = G.units[s - 1]; if (!q || q.bot) continue; const k = q.ctl, z = 1 - .72 * (q.zoom || 0); k.mx = clamp(n(d.mx), -1, 1); k.my = clamp(n(d.my), -1, 1); k.dyaw += clamp(c.ax - o.ax, -400, 400) * .0066 * z; k.dpitch -= clamp(c.ay - o.ay, -400, 400) * .0056 * z; k.fd = c.fd; if (c.j !== o.j) k.jump = true; if (c.wn !== o.wn && typeof d.w === 'string') Live.select(q, d.w); continue; }
      if (Scene.on) { if (c.fc !== o.fc) Scene.tap(); if (c.j !== o.j) Scene.end(); continue; }
      if (G.phase === 'intro' && G.zep && G.zep.show && c.fc !== o.fc) G.t = 99; // Feuer überspringt den Anflug
      const u = G.cur; if (G.phase !== 'aim' || !u || u.team.ai || u.team.i + 1 !== s) { c.moved = false; continue; }
      const mx = clamp(n(d.mx), -1, 1), my = clamp(n(d.my), -1, 1); if (mx || my || c.moved) { In.mx = mx; In.my = my; c.moved = !!(mx || my); } // nur der eigene Finger hält an
      const z = G.scoping ? Cam.fov / Cam.base * 1.15 : 1; In.dyaw += clamp(c.ax - o.ax, -400, 400) * .0062 * z; In.dpitch -= clamp(c.ay - o.ay, -400, 400) * .0054 * z;
      if (c.wn !== o.wn && typeof d.w === 'string' && WEAPONS[d.w] && u.ammo[d.w] > 0 && !G.charging) { setWeapon(d.w); Snd.ui(); }
      if (c.m !== o.m) G.cam.map = !G.cam.map; if (c.j !== o.j) { if (G.scoping) G.scoping = G.breath = false; else In.jump = true; }
      const up = () => { if (G.charging) G.charge = clamp(n(d.pw), .02, 1); fireUp(); };
      if (c.fc !== o.fc) { G.cam.map = false; $q('#tray').hidden = true; fireDown(); if (!c.fd) up(); } else if (o.fd && !c.fd) up();
    }
  },
  hostScreen() {
    const K = UI.kit; K.sheet('Handys als Controller', '', '<p class="pw" id="pw">Verbindung wird aufgebaut …</p>');
    const draw = () => {
      const box = document.getElementById('pw') || document.getElementById('pbox'); if (!box) return;
      if (this.mode !== 'host') { box.textContent = 'Die Verbindung ist abgebrochen. Geh zurück und versuch es noch einmal.'; return; }
      const url = (this.own ? location.origin + location.pathname : this.URL) + '#c-' + this.code, q = qrcode(0, 'M'); q.addData(url); q.make(); const st = s => `<div class="pst ${this.has(s) ? 'ok' : ''}"><b>Spieler ${s}</b>${this.has(s) ? 'Handy verbunden' : 'Noch kein Handy'}</div>`;
      box.outerHTML = `<div id="pbox" class="pbox"><div class="qr">${q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div><div><h3>1. Code mit dem Handy scannen</h3><p>Oder das Spiel auf dem Handy öffnen, „Handys verbinden“ antippen und diese Zahl eingeben:</p><p class="code">${this.code}</p><p>${this.own ? 'Das Handy braucht nur Internet, keine App und kein Konto. Am besten sind alle im selben WLAN.' : 'Auf dem Handy musst du bei Claude angemeldet sein. Ein zweites Konto braucht eine Einladung zum Spiel.'}</p><h3>2. Spieler auswählen</h3><div class="psts">${[1, 2, 3, 4].map(st).join('')}</div><h3>3. Losspielen</h3><div class="go"><button class="big" data-pn>Partie einrichten</button><button data-ps>Saison</button></div></div></div>`;
      K.on('[data-pn]', () => K.quick(Math.max(1, ...[1, 2, 3, 4].filter(s => this.has(s))))); K.on('[data-ps]', K.season);
    };
    const pick = document.createElement('div'); pick.className = 'padpick'; pick.innerHTML = '<button id="pad-here">Dieses Gerät ist ein Controller</button>'; document.querySelector('#screen .head').append(pick); pick.firstChild.onclick = () => this.padScreen('');
    this.host(draw).catch(() => { const b = document.getElementById('pw'); if (b) b.textContent = this.own ? 'Keine Verbindung. Prüf das Internet und versuch es noch einmal.' : 'Handys lassen sich hier nicht verbinden. Das klappt nur, wenn du bei Claude angemeldet bist und das Spiel über seinen Link geöffnet ist.'; });
  },
  // ---------- Handy ----------
  fromHash() { const m = /^#c-(\d{4})$/.exec(location.hash); if (!m) return false; this.padScreen(m[1]); return true; },
  padScreen(code) {
    UI.halt = true; this.mode = 'pad'; if (this.room) { this.room.leave().catch(() => {}); this.room = null; } // eigenen Raum verlassen, falls schon einer offen war
    for (const s of ['#gl', '#hud', '#tags', '#screen', '#banner', '#scene', '#scope']) { const e = $q(s); if (e) e.style.display = 'none'; }
    const d = document.createElement('div'); d.id = 'pad'; document.body.append(d); this.el = d;
    const ask = msg => { d.innerHTML = `<div class="pjoin"><h2>Rabatz-Controller</h2><p id="pm"></p><input id="pcode" inputmode="numeric" maxlength="4" placeholder="Code" aria-label="Code vom iPad"><button class="big" id="pgo">Verbinden</button></div>`; $q('#pm').textContent = msg || 'Welche Zahl steht auf dem iPad?'; $q('#pgo').onclick = () => { const c = $q('#pcode').value.trim(); if (/^\d{4}$/.test(c)) go(c); else $q('#pm').textContent = 'Der Code hat vier Ziffern.'; }; };
    const go = async c => { d.innerHTML = '<div class="pjoin"><h2>Rabatz-Controller</h2><p>Verbinde mit dem iPad …</p></div>'; try { await this.open(c, 'pad'); this.choose(); } catch (e) { this.room = null; ask(e.message === 'none' ? 'Keine Verbindung möglich. Bist du bei Claude angemeldet?' : e.message === 'code' ? 'Unter dieser Zahl ist kein iPad zu finden. Stimmt der Code noch?' : 'Das hat nicht geklappt. Versuch es bitte noch einmal.'); } };
    if (code) go(code); else ask();
  },
  choose() {
    const d = this.el, r = this.room; this.st = { role: 'pad', p: 0, mx: 0, my: 0, ax: 0, ay: 0, fc: 0, fd: false, pw: 0, j: 0, w: '', wn: 0, m: 0 };
    d.innerHTML = `<div class="pjoin"><h2>Welcher Spieler bist du?</h2><p id="pm"></p>${[1, 2, 3, 4].map(s => `<button class="big p${s}" data-s="${s}">Spieler ${s}</button>`).join('')}</div>`;
    d.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { this.st.p = +b.dataset.s; r.presence(this.st).catch(() => {}); this.build(); });
    const upd = () => { const h = this.h = (r.peers().find(p => p.presence && p.presence.role === 'host') || {}).presence; const m = $q('#pm'); if (m) m.textContent = h ? 'iPad gefunden.' : 'Warte auf das iPad …'; if (this.draw) this.draw(); };
    r.onPeers(upd, () => { d.innerHTML = '<div class="pjoin"><h2>Verbindung getrennt</h2><p>Lade die Seite neu, um dich wieder zu verbinden.</p></div>'; }); upd();
  },
  build() {
    const d = this.el, S = this.st, send = p => { Object.assign(S, p); this.room.presence(p).catch(() => {}); }; d.dataset.s = S.p; let want = '';
    d.innerHTML = '<div class="pland"><header><b id="pn"></b><span id="ps"></span><i id="pt"></i></header><div id="pwps"></div><div id="pst"><u></u></div><div id="paim"><span>Hier wischen zum Zielen</span></div><button id="pmap">Karte</button><button id="pj">Hüpf</button><button id="pf"><s></s><span>Feuer</span></button></div>';
    // Hält man das Handy hochkant oder ist die Drehsperre an, liegt die Bedienung gedreht im Bild: Wischwege mitdrehen
    d.classList.add('play'); const at = e => innerHeight > innerWidth ? [e.clientY, -e.clientX] : [e.clientX, e.clientY], drag = (el, down, move, up) => { let id = null, o; el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; o = at(e); try { el.setPointerCapture(id); } catch (_) {} down && down(e); }); el.addEventListener('pointermove', e => { if (e.pointerId === id) { const n = at(e); o = move(n, o) || o; } }); const end = e => { if (e.pointerId === id) { id = null; up && up(); } }; for (const t of ['pointerup', 'pointercancel']) { el.addEventListener(t, end); addEventListener(t, end); } };
    const look = (k = 1) => (n, o) => { send({ ax: Math.round((S.ax + (n[0] - o[0]) * k) * 10) / 10, ay: Math.round((S.ay + (n[1] - o[1]) * k) * 10) / 10 }); return n; };
    drag($q('#paim'), null, look());
    const kn = $q('#pst u'), st = (x, y) => { kn.style.transform = `translate(${x * 40}px,${-y * 40}px)`; send({ mx: Math.round(x * 100) / 100, my: Math.round(y * 100) / 100 }); };
    drag($q('#pst'), e => { const b = $q('#pst').getBoundingClientRect(), R = innerHeight > innerWidth, x = e.clientX - b.left, y = e.clientY - b.top, u = R ? y : x, v = R ? b.width - x : y, W = R ? b.height : b.width, H = R ? b.width : b.height; kn.style.left = clamp(u, 60, W - 60) + 'px'; kn.style.top = clamp(v, 60, H - 60) + 'px'; }, (n, o) => { let x = (n[0] - o[0]) / 50, y = (o[1] - n[1]) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .14) x = y = 0; st(x, y); }, () => { st(0, 0); kn.style.left = kn.style.top = ''; });
    let t0 = 0, raf = 0; const ring = () => { if (!t0) return; $q('#pf s').style.height = Math.min(100, (performance.now() - t0) / 17) + '%'; raf = requestAnimationFrame(ring); };
    drag($q('#pf'), () => { t0 = performance.now(); send({ fc: S.fc + 1, fd: true }); ring(); }, (n, o) => look(this.h && this.h.phase === 'live' ? 1 : .5)(n, o), () => { const pw = Math.min(1, (performance.now() - t0) / 1700); t0 = 0; cancelAnimationFrame(raf); $q('#pf s').style.height = 0; send({ fd: false, pw: Math.round(pw * 1000) / 1000 }); });
    $q('#pj').addEventListener('pointerdown', () => send({ j: S.j + 1 })); 
    // Safari meldet "click" nur, wenn kein zweiter Finger aufliegt. Beim Laufen zählt deshalb das Aufsetzen und Abheben selbst
    const pickW = w => { this.want = [w, performance.now()]; send({ w, wn: S.wn + 1 }); };
    $q('#pmap').addEventListener('pointerdown', e => { e.preventDefault(); const h = this.h; if (!(h && h.phase === 'live')) { send({ m: S.m + 1 }); return; } const v = h.lv && h.lv[S.p]; if (!v || v.d) return; const L = WORDER.filter(w => v.am[w] && !['kaffee', 'blaeser', 'maeher'].includes(w)), cur = this.want && performance.now() - this.want[1] < 700 ? this.want[0] : v.w; if (L.length) pickW(L[(L.indexOf(cur) + 1) % L.length]); });
    let tap = null; $q('#pwps').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) tap = { id: e.pointerId, w: b.dataset.w, x: e.clientX, y: e.clientY }; });
    const tapEnd = e => { if (!tap || e.pointerId !== tap.id) return; const t = tap; tap = null; if (e.type === 'pointerup' && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 14) { this.tapAt = performance.now(); pickW(t.w); } this.draw(); }; $q('#pwps').addEventListener('click', e => { const b = e.target.closest('button'); if (b && performance.now() - (this.tapAt || 0) > 600) pickW(b.dataset.w); }); // Klick nur als Ersatz, etwa für Tastatur
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, tapEnd); this.tapping = () => !!tap;
    addEventListener('contextmenu', e => e.preventDefault()); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
    this.draw = () => {
      const h = this.h, me = this.room.peers().find(p => p.sameTab), own = h && me && h.own && h.own[S.p] === me.peer, lv = own && h.phase === 'live' && h.lv && h.lv[S.p], turn = lv ? true : own && h.slot === S.p && h.phase === 'aim', am = lv ? lv.am : h && h.am, wp = lv ? lv.w : h && h.w; d.classList.toggle('live', !!lv); d.classList.toggle('turn', !!turn);
      const T = h && Array.isArray(h.teams) && TEAMS[h.teams[S.p - 1]]; d.style.setProperty('--c', T ? T.col : '#2c7a3a'); $q('#pn').textContent = T ? T.name : 'Spieler ' + S.p;
      $q('#ps').textContent = !h ? 'Das iPad ist nicht da' : !own ? 'Spieler ' + S.p + ' ist schon vergeben' : lv ? (lv.d ? 'Feierabend, gleich geht es weiter' : `${String(lv.n)}, ${lv.hp | 0} Puste`) : h.phase === 'live' ? 'Du bist in dieser Partie nicht dabei' : h.phase === 'menu' ? 'Starte das Spiel auf dem iPad' : h.phase === 'scene' ? 'Zwischenszene: Feuer blättert, Hüpf überspringt' : turn ? `${String(h.name)}, ${h.hp | 0} Puste${h.tgt ? '. Ziel: ' + String(h.tgt) : ''}` : h.slot === S.p ? 'Gleich bist du dran' : `${String(h.name)} ist dran`;
      $q('#pt').textContent = lv ? (lv.pt | 0) + ' P' : turn ? h.tm | 0 : ''; $q('#pf span').textContent = h && h.phase === 'scene' ? 'Weiter' : turn && WEAPONS[wp] && WEAPONS[wp].kind === 'scope' && !h.sc ? 'Zielen' : 'Feuer'; $q('#pj').textContent = h && h.phase === 'scene' ? 'Skip' : h && h.sc ? 'Zurück' : 'Hüpf';
      const j = turn ? JSON.stringify([am, wp]) : ''; $q('#pmap').textContent = lv ? 'Waffe' : 'Karte'; if (j === want || this.tapping()) return; const box = $q('#pwps'), keep = box.scrollLeft, fresh = this.lastW !== wp; this.lastW = wp; want = j; box.textContent = ''; if (turn) for (const w of WORDER) if (am && am[w]) { const b = document.createElement('button'); b.textContent = WEAPONS[w].name + (am[w] > 0 ? ' ' + (am[w] | 0) : ''); if (w === wp) b.className = 'on'; b.dataset.w = w; b.style.setProperty('--r', RARITY[rarOf(w)].col); box.append(b); if (w === wp && fresh) requestAnimationFrame(() => b.scrollIntoView({ inline: 'center', block: 'nearest' })); } box.scrollLeft = keep;
    }; this.draw();
  },
};
const $q = s => document.querySelector(s);
