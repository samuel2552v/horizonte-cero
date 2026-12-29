'use strict';
/* En línea: salas, sincronización y compañeros.
   Quien crea la sala simula enemigos y oleadas. Cada quien simula su propio jugador, sus disparos y el daño que recibe,
   así que moverse, apuntar y esquivar responden al instante aunque haya retraso. */
const CASA = 'https://horizonte-cero.onrender.com', AFUERA = location.protocol === 'file:' || /\.netlify\.app$/.test(location.hostname); /* fuera de servidor.js, las salas se conectan a CASA */
const NET_V = 4, COLJ = [COL.amb, COL.cy, COL.grn, COL.mag], CSSJ = ['#ffa63d', '#5cc8ff', '#54f08a', '#ff5c9a'];
const Net = (() => {
  const N = { on: false, host: false, guest: false, me: 0, code: '', names: [], peers: new Map(), n: 1, loot: 1, live: false, rdy: new Set(), kd: {}, pkT: 0 };
  let ws = null, acc = 0, ev = [], fx = [], hits = new Map(), byId = new Map(), nid = 1, seq = 0, clk = null, lastH = 0, espera = null;
  const f = v => { v = +v; return v > -1e7 && v < 1e7 ? v : 0; }, r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10, COLS = Object.values(COL), ci = c => { const i = COLS.indexOf(c); return i < 0 ? c.map(r2) : i; }, cd = i => Array.isArray(i) ? [f(i[0]), f(i[1]), f(i[2])] : COLS[i] || COL.red;

  /* ---------- conexión ---------- */
  N.enlace = () => (location.protocol === 'file:' ? CASA + '/' : location.origin + location.pathname) + '#' + N.code;
  N.url = () => AFUERA ? CASA.replace('http', 'ws') + '/sala' : (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/sala';
  N.probar = async () => { if (AFUERA) { fetch(CASA + '/salud', { mode: 'no-cors', cache: 'no-store' }).catch(() => {}); return true; } /* de una vez lo despierta */ try { const r = await fetch('/salud', { cache: 'no-store' }); return r.ok && (await r.json()).juego === 'horizonte-cero'; } catch (e) { return false; } };
  N.abrir = (o, aviso, t0 = Date.now()) => {
    N.salir(); let w; try { w = ws = new WebSocket(N.url()); } catch (e) { return aviso('No se pudo abrir la conexión.'); } let abrio = false; aviso('Conectando…', true); clearTimeout(espera); espera = setTimeout(() => { if (ws === w && !abrio) aviso('El servidor está despertando. Puede tardar un minuto…', true); }, t0 < Date.now() - 1000 ? 0 : 3500);
    w.onopen = () => { abrio = true; clearTimeout(espera); w.send(JSON.stringify({ ...o, n: CFG.name || 'Piloto', v: NET_V })); };
    w.onmessage = e => { if (ws === w) try { recibe(e.data, aviso); } catch (x) { console.error(x); } };
    w.onclose = () => { clearTimeout(espera); if (ws !== w) return; if (!abrio && AFUERA && Date.now() - t0 < 80000) { aviso('El servidor está despertando. Puede tardar un minuto…', true); espera = setTimeout(() => { if (ws === w) N.abrir(o, aviso, t0); }, 2500); return; } ws = null; if (!abrio) aviso('No se pudo conectar con el servidor. Prueba de nuevo.'); else if (N.on) perdida('Se cortó la conexión.'); };
  };
  N.salir = () => { const w = ws; ws = null; clearTimeout(espera); if (w) w.close(); apagar(); };
  function apagar() { N.on = N.host = N.guest = N.live = false; N.me = 0; P.id = 0; N.n = 1; N.loot = 1; N.code = ''; N.names = []; N.peers.clear(); ev = []; fx = []; hits.clear(); byId.clear(); if (clk) { clk.terminate(); clk = null; } }
  function perdida(m) { const jugando = N.live && ['play', 'pick', 'dead'].includes(S.mode), fin = S.mode === 'win' || S.mode === 'over'; const w = ws; ws = null; if (w) w.close(); if (Lobby.on) { toMenu(); UI.sala(m); } else if (jugando) { S.ovl = false; endGame(false, m); apagar(); } else { apagar(); if (fin) UI.coopFin(m); else UI.sala(m); } }
  const ctl = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  N.puerta = a => { if (N.host) ctl({ t: 'puerta', a }); };
  function lista(js) { N.names = []; for (const j of js) N.names[j.i] = String(j.n); for (const id of [...N.peers.keys()]) if (!N.names[id]) N.peers.delete(id); for (const j of js) if (j.i !== N.me && !N.peers.has(j.i)) N.peers.set(j.i, nuevo(j.i)); for (const [i, q] of N.peers) q.n = N.names[i]; }
  const nuevo = id => ({ id, n: '', x: 0, y: 0, z: 11, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, mhp: 100, w: 1, down: false, rv: 0, r: .45, h: 1.8, legs: 0, u: 1, seen: false, drones: 0, blades: 0, dmg: 0, T: null, lob: false, log: 0, skin: 0, prem: 0 });
  function recibe(m, aviso) {
    if (m[0] !== '{') { const de = m.charCodeAt(0) - 48, o = JSON.parse(m.slice(1)); if (N.on && N.names[de] !== undefined && de !== N.me) paquete(de, o); return; }
    const o = JSON.parse(m); if (o.t === 'sala') { N.on = true; N.me = P.id = o.yo; N.host = o.yo === 0; N.guest = !N.host; N.code = o.c; lista(o.js); Lobby.entra(); }
    else if (o.t === 'lista') { const ya = N.names.slice(); lista(o.js); N.yo(); Snd.play('ok'); if (Lobby.on) for (const j of o.js) if (ya[j.i] === undefined) UI.msg(esc(N.names[j.i].toUpperCase()) + ' ENTRÓ', '', '', 1.8); }
    else if (o.t === 'sale') { const n = N.names[o.i]; lista(o.js); N.rdy.delete(o.i); if (N.live || Lobby.on) UI.msg(esc(n.toUpperCase()) + ' SALIÓ', '', '', 1.8); }
    else if (o.t === 'cerrada') perdida('El anfitrión salió de la partida.');
    else if (o.t === 'no') { const w = ws; ws = null; if (w) w.close(); aviso(o.m); }
  }

  /* ---------- envío: un paquete cada 66 ms ---------- */
  N.ev = a => { if (N.on) ev.push(a); }; N.fx = a => { if (N.on && fx.length < 40) fx.push(a); };
  N.flush = () => {
    if (!N.on) return; acc = 0; if (!ws || ws.readyState !== 1) { ev = []; fx = []; hits.clear(); return; } const o = { q: ++seq };
    if (Lobby.on) { o.l = 1; hits.clear(); } else if (S.mis === 'duelo') Duelo.vacia(); /* en el lobby solo viajan posiciones y efectos */
    if (N.live || Lobby.on) {
      o.p = [r2(P.x), r2(P.y), r2(P.z), r1(P.vx), r1(P.vy), r1(P.vz), r2(P.yaw % TAU), r2(P.pitch), Math.max(0, Math.ceil(P.hp)), P.st.maxhp, P.w, (P.down ? 1 : 0) | (P.ground ? 2 : 0) | (P.dashT > 0 ? 4 : 0) | (P.over > 0 ? 8 : 0) | (P.prot > 0 ? 16 : 0), Math.round(P.rv * 100), P.ups.drone || 0, P.ups.blades || 0, Math.round(S.dmgOut)];
      if (N.host && N.live && S.mis !== 'duelo') { o.s = E.filter(e => !e.dead).map(foto); o.g = [S.score, S.kills, S.combo, r1(S.comboT), S.rank, S.queue.length, N.kd]; }
      if (hits.size) { o.h = [...hits].map(([e, h]) => [e.id, r1(h.d), h.f, r1(h.kx), r1(h.kz), r1(h.dx), r1(h.dz)]); hits.clear(); }
    }
    if (fx.length) { o.f = fx; fx = []; } if (ev.length) { o.e = ev; ev = []; } ws.send('*' + JSON.stringify(o));
  };
  const foto = e => {
    const a = [e.id, Math.round(e.x * 50), Math.round(e.y * 50), Math.round(e.z * 50), Math.round(e.yaw % TAU * 100), Math.ceil(e.hp), (e.stun > 0 ? 1 : 0) | (e.chill > 0 ? 2 : 0) | (e.burn > 0 ? 4 : 0) | (e.link > 0 ? 8 : 0) | (e.weakT > 0 ? 16 : 0)]; if (e.st || e.boss) a.push(e.st, Math.round(e.at * 50));
    if (e.st === 'mira') a.push(r1(e.ax), r1(e.ay), r1(e.az)); else if (e.k === 'coloso') a.push(r2(e.up)); else if (e.k === 'serpiente') a.push(r2(e.dir[0]), r2(e.dir[1]), r2(e.dir[2])); else if (e.k === 'eclipse') a.push(e.armor || 1); else if (e.k === 'guardian') a.push(e.va); else if (e.k === 'fundidor') a.push(r2(e.heat), r2(e.sof), e.va || 0); return a;
  };

  /* ---------- daño del invitado: se junta y lo aplica el anfitrión ---------- */
  const golpe = e => { let h = hits.get(e); if (!h) hits.set(e, h = { d: 0, f: 0, kx: 0, kz: 0, dx: 0, dz: 0 }); return h; };
  N.flag = (e, b) => { if (N.guest) golpe(e).f |= b; }; N.kn = (e, x, z) => { const h = golpe(e); h.kx += x; h.kz += z; };
  N.hit = (e, d, o) => { const h = golpe(e); h.d += d; if (o.dx !== undefined) { h.dx = o.dx; h.dz = o.dz; } if (o.src === 'boom') h.f |= 8; };
  function aplica(de, [id, d, b, kx, kz, dx, dz]) {
    const e = E.find(q => q.id === id); if (!e || e.dead || e.born > 0) return; d = Math.max(0, f(d)); if (b & 4) e.chill = e.burn = 0; if (b & 1) { e.burn = 3; e.bby = de; } if (b & 2) e.chill = 2.6; if (!e.boss) { e.kx = (e.kx || 0) + f(kx); e.kz = (e.kz || 0) + f(kz); }
    e.hp -= d; e.flash = Math.min(.8, (e.flash || 0) + (e.boss ? .12 : .4)); if (e.hp <= 0) die(e, { by: de, dx: f(dx), dz: f(dz), src: b & 8 ? 'boom' : '' });
  }

  /* ---------- objetivos ---------- */
  N.who = id => id === 9 ? Mision.nuc : id === N.me || !N.on ? P : N.peers.get(id) || P;
  N.vivos = () => { const L = P.down ? [] : [P]; for (const q of N.peers.values()) if (q.seen && !q.down) L.push(q); return L; };
  N.target = (e, dt) => {
    let t = e.tp === undefined ? null : e.tp === N.me ? P : N.peers.get(e.tp); e.tt = (e.tt || 0) - dt; if (t && !t.down && (e.tt > 0 || e.boss && e.st || e.st === 'carga' || e.st === 'salto')) return t; const L = N.vivos(); if (!L.length) return t || P;
    if (e.boss) { t = pick(L); e.tt = rnd(4, 7); } else { let b = 1e9; for (const q of L) { const d = Math.hypot(q.x - e.x, q.z - e.z) - (q.id === e.tp ? 3 : 0); if (d < b) { b = d; t = q; } } e.tt = rnd(.5, 1); } e.tp = t.id; return t;
  };
  N.spot = min => { let s; for (let i = 0; i < 14; i++) { const t = pick(N.vivos()) || P; s = World.spot(Math.random, t.x, t.z, min); if (N.vivos().every(q => Math.hypot(q.x - s[0], q.z - s[1]) > min * .8)) break; } return s; };

  /* ---------- recepción ---------- */
  function paquete(de, o) {
    const q = N.peers.get(de); if (!q) return; const anf = de === 0 && N.guest;
    if (Array.isArray(o.e)) for (const a of o.e) { if (a[0] === 'yo') { q.log = a[1] & (1 << LOGROS.length) - 1; q.prem = a[3] & 31; q.skin = clamp(a[2] | 0, 0, LOGROS.length); } else if (anf && HOST[a[0]]) { if (!Lobby.on || EN_LOBBY.has(a[0])) HOST[a[0]](a); } else if (S.mis === 'duelo' && !Lobby.on && PAR[a[0]]) PAR[a[0]](a, de); else if (N.host && INV[a[0]]) INV[a[0]](a, de); }
    q.lob = !!o.l; if (q.lob !== Lobby.on || !N.live && !Lobby.on) { q.seen = false; return; } /* uno en el lobby y otro mirando resultados no se ven */
    if (Array.isArray(o.p)) { const p = o.p.map(f), n = { x: p[0], y: p[1], z: p[2], yaw: p[6], pitch: p[7] }; const du = S.mis === 'duelo'; if (!q.seen || Math.hypot(q.x - n.x, q.z - n.z) > 12 || du && q.down && !(p[11] & 1)) Object.assign(q, n); q.A = { x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: q.pitch }; q.T = n; q.u = 0; q.seen = true; q.vx = p[3]; q.vy = p[4]; q.vz = p[5]; q.hp = p[8]; q.mhp = p[9] || 1; q.w = clamp(p[10] | 0, 0, 5); if (p[11] & 1 && !q.down && !du) { UI.msg(esc(q.n.toUpperCase()) + ' CAYÓ', 'Quédate a su lado tres segundos para revivir', 'boss', 2.2); Snd.play('dead', q, .5); } q.down = !!(p[11] & 1); q.ground = !!(p[11] & 2); q.dash = !!(p[11] & 4); q.over = !!(p[11] & 8); q.prot = !!(p[11] & 16); q.rv = p[12] / 100; q.drones = clamp(p[13] | 0, 0, 3); q.blades = clamp(p[14] | 0, 0, 3); q.dmg = p[15]; }
    if (N.host && Array.isArray(o.h)) for (const h of o.h) aplica(de, h);
    if (Array.isArray(o.f)) for (const a of o.f) if (FXR[a[0]]) FXR[a[0]](a, q);
    if (anf && Array.isArray(o.s)) mundo(o.s, o.g);
  }
  const RES = { rastrero: { salto: 'leap' }, bola: { arma: 'beep' }, centinela: { rafaga: 'beep' }, bruto: { golpe: 'charge' }, vigia: { mira: 'lock' }, coloso: { laser: 'charge', sum: 'roar' }, serpiente: { dive: 'roar' }, eclipse: { cross: 'charge', sum: 'roar', pull: 'sing' }, fundidor: { embiste: 'charge', sum: 'roar' }, guardian: { embiste: 'charge', aturde: 'thud' } };
  function mundo(L, g) {
    if (Array.isArray(g)) { [S.score, S.kills, S.combo, S.comboT] = g.map(f); const r = clamp(g[4] | 0, 0, RANKS.length - 1); if (r > S.rank) { Snd.play('rank'); UI.rank(); } S.rank = r; S.queue = { length: f(g[5]) }; N.kd = g[6] || {}; S.top = Math.max(S.top, S.combo); }
    const vis = new Set(); for (const a of L) {
      const e = byId.get(a[0]); if (!e) continue; vis.add(e); const [, x, y, z, yw, hp, b, st = '', at = 0] = a; e.A = [e.x, e.y, e.z, e.yaw]; e.T = [f(x) / 50, f(y) / 50, f(z) / 50, f(yw) / 100]; e.u = 0; if (Math.hypot(e.x - e.T[0], e.z - e.T[2]) > 14) e.A = e.T; e.hp = f(hp); e.stun = b & 1 ? .2 : 0; e.chill = b & 2 ? .2 : 0; e.burn = b & 4 ? .2 : 0; e.link = b & 8 ? .2 : 0;
      if (st !== e.st) { e.st = String(st); const s = RES[e.k] && RES[e.k][e.st]; if (s) Snd.play(s, e, .8); } e.at = f(at) / 50;
      if (st === 'mira') { e.ax = f(a[9]); e.ay = f(a[10]); e.az = f(a[11]); } else if (e.k === 'coloso') e.up = f(a[9]); else if (e.k === 'serpiente') e.dirT = [f(a[9]), f(a[10]), f(a[11])]; else if (e.k === 'eclipse') { e.armor = f(a[9]); e.weakT = b & 16 ? 1 : 0; } else if (e.k === 'guardian') e.va = f(a[9]); else if (e.k === 'fundidor') { e.heat = f(a[9]); e.sof = f(a[10]); e.va = f(a[11]); e.armor = e.sof > 0 ? 1 : FRIA; }
    }
    for (const e of E) if (!vis.has(e) && e.t0 === undefined) { e.dead = true; byId.delete(e.id); }
  }
  /* avisos del anfitrión */
  const EN_LOBBY = new Set(['st', 'lb', 'inf']);
  const HOST = {
    lb(a) { Lobby.pon(clamp(a[1] | 0, 0, 9), a[2] | 0, a[3] | 0, clamp(a[4] | 0, 0, 2), clamp(a[5] | 0, 0, PORTALES.length - 1)); },
    du(a) { if (S.mis === 'duelo') Duelo.recibe(a); }, mi(a) { if (S.mis) Mision.recibe(a); }, mf(a) { if (S.mis) Mision.arranca(clamp(a[1] | 0, 0, 4)); }, mt(a) { if (S.mis) Mision.tramoFx(clamp(a[1] | 0, 0, 4)); }, ml(a) { if (S.mis) Mision.ablanda(f(a[1]), f(a[2])); }, mp() { if (S.mis) Mision.cayo(); }, mg() { if (S.mis === 'asalto') Mision.llega(); }, fz(a) { if (S.mis) Mision.calienta(...a.slice(1, 6).map(f)); },
    st(a) { S.base = a[1] >>> 0; N.arranca(clamp(a[2] | 0, 0, 2), Object.hasOwn(MISIONES, a[3]) ? a[3] : ''); },
    n(a) { const k = String(a[2]); if (!FOES[k]) return; const own = a[9] ? byId.get(a[9]) : null, e = spawnFoe(k, f(a[3]), f(a[4]), { y: f(a[5]), born: f(a[7]), minor: !!a[10], own, i: a[11] | 0 }); e.id = a[1]; e.hp = e.hpm = f(a[6]) || 1; if (a[8]) { e.elite = ELITE[a[8] - 1]; if (e.elite.id === 'bli') e.armor = .55; } e.T = e.A = [e.x, e.y, e.z, e.yaw]; e.u = 1; byId.set(e.id, e); },
    k(a) { const e = byId.get(a[1]); if (!e || e.dead) return; byId.delete(e.id); e.dead = true; e.born = 0; if (!e.hs.length && !e.boss) sph(e); dieFx(e, { dx: f(a[3]), dz: f(a[4]), src: a[5] ? 'boom' : '' }, a[2] === N.me); },
    s(a) { const s = { x: f(a[1]), y: f(a[2]), z: f(a[3]), vx: f(a[4]), vy: f(a[5]), vz: f(a[6]), dmg: f(a[7]), r: f(a[8]), life: f(a[9]), col: cd(a[10]), grav: f(a[11]), splash: f(a[12]), home: f(a[13]), trail: a[14], lob: a[15], tp: a[16], team: 1, t: 0 }; Shots.push(s); if (s.lob) { zona(s); Snd.play('meteoro', s, .5); } else Snd.play('eshot', s, .65, .06); },
    W(a) { Waves.push({ x: f(a[1]), z: f(a[2]), r: f(a[3]), sp: f(a[4]), max: f(a[5]), dmg: f(a[6]), col: cd(a[7]) }); Snd.play('thud', { x: a[1], z: a[2] }, 1); FX.shake(.5, f(a[1]), 0, f(a[2])); R.pulse(f(a[1]), f(a[2]), 1.6, 18); },
    L(a) { Lasers.push({ x: f(a[1]), z: f(a[2]), y: f(a[3]), yaw: f(a[4]), w: f(a[5]), warn: f(a[6]), life: f(a[7]), spin: f(a[8]), dmg: f(a[9]), off: f(a[10]), own: byId.get(a[11]), col: cd(a[12]) }); },
    Z(a) { Zones.push({ x: f(a[1]), y: f(a[2]), z: f(a[3]), r: f(a[4]), t: f(a[5]), max: f(a[5]) || 1, col: cd(a[6]) }); },
    x(a) { explode(f(a[1]), f(a[2]), f(a[3]), f(a[4]), f(a[5]), 1, cd(a[6])); }, v(a) { snipeFx(a[1].map(f), a[2].map(f), f(a[3])); },
    g(a) { if (a[1] === N.me && S.mode === 'play') { hurtP(f(a[2]), f(a[3]), f(a[4])); if (a[5] || a[6] || a[7]) pushP(f(a[5]), f(a[6]), f(a[7])); } },
    ph(a) { const e = byId.get(a[1]); if (e) phaseFx(e, a[2] | 0); }, co(a) { const e = byId.get(a[1]); if (e) coreFx(e); },
    w(a) { S.wave = a[1] | 0; waveFx(a[2] && FOES[a[2]] ? a[2] : null); }, c(a) { clearFx(f(a[1])); }, pk(a) { S.picks = a[1] | 0; S.rr = a[2] ? S.rr + 1 : S.rr; S.sweep = false; N.eligen(); }, go() { N.sigue(); },
    win() { endGame(true); }, over() { gameOver(); }, inf() { if (Lobby.on) N.arranca(S.diff); goEndless(); }
  };
  /* todos contra todos: estos avisos van entre jugadores, sin pasar por el anfitrión */
  const PAR = { dg(a, de) { if (a[1] === N.me) Duelo.recibeGolpe(de, f(a[2]), a[3], a[4], f(a[5]), f(a[6])); }, dm(a, de) { Duelo.cae(de, clamp(a[1] | 0, 0, 3)); }, dt(a) { Duelo.toma(a[1] | 0); } };
  /* avisos de los invitados */
  const INV = { o() { racha(); }, rd(a, de) { N.rdy.add(de); }, lz(a, de) { if (S.mis && Mision.lanza) Mision.lanza(de, f(a[1]), f(a[2])); } };
  /* lo que hacen los demás: solo se ve, el daño lo manda cada quien */
  const FXR = {
    b(a, q) { const w = WEAPONS[a[1]] || WEAPONS[0], b = [f(a[2]), f(a[3]), f(a[4])], m = canon(q), kc = Logros.de(q, w); if (w.id === 'arco') FX.bolt(m, b, kc, .07, .1, .45); else { FX.beam(m, b, a[5] ? .1 : w.id === 'lanza' ? .16 : .035, w.id === 'lanza' ? .45 : .08, kc, 1.6); FX.burst(...b, 3, kc, 6, .045, .3, 10, 3); } FX.light(...m, 7, kc, 5, .06); Snd.play(a[5] ? 'carga' : w.id, q, w.id === 'arco' ? .3 : .45, .05); q.kick = 1; },
    p(a, q) { const s = { x: f(a[1]), y: f(a[2]), z: f(a[3]), vx: f(a[4]), vy: f(a[5]), vz: f(a[6]), r: f(a[7]), grav: f(a[8]), life: Math.min(8, f(a[9])), col: cd(a[10]), home: f(a[11]), bounce: a[12] | 0, orb: a[13], sing: a[14], trail: a[15], smoke: a[16], dmg: 0, team: 0, t: 0, vis: 1, de: q.id }; Shots.push(s); Snd.play(s.orb ? 'over' : s.sing ? 'dash' : 'meteoro', s, .4); },
    x(a) { FX.boom(f(a[1]), f(a[2]), f(a[3]), clamp(f(a[4]), 0, 25), cd(a[5])); }, o(a) { Holes.push({ x: f(a[1]), y: f(a[2]), z: f(a[3]), t: 0, L: 2.3, r: clamp(f(a[4]), 1, 20), mine: false }); Snd.play('sing', { x: f(a[1]), z: f(a[3]) }, 1); }
  };
  N.beam = (w, h, carga) => { if (N.on) N.fx(['b', w, r1(h.x), r1(h.y), r1(h.z), carga ? 1 : 0]); };
  N.tiro = s => {
    if (!N.on) return; if (s.team) { if (N.host) N.ev(['s', r2(s.x), r2(s.y), r2(s.z), r2(s.vx), r2(s.vy), r2(s.vz), s.dmg, s.r, r2(s.life), ci(s.col), s.grav, s.splash || 0, s.home || 0, s.trail ? 1 : 0, s.lob ? 1 : 0, s.tp]); }
    else N.fx(['p', r2(s.x), r2(s.y), r2(s.z), r2(s.vx), r2(s.vy), r2(s.vz), s.r, s.grav, s.life, ci(s.col), s.home || 0, s.bounce || 0, s.orb ? 1 : 0, s.sing ? 1 : 0, s.trail ? 1 : 0, s.smoke ? 1 : 0]);
  };
  function zona(s) { const T = s.life - .5, x = s.x + s.vx * T, z = s.z + s.vz * T; Zones.push({ x, y: World.ground(x, z, 20), z, r: s.splash, t: T, max: T, col: s.col }); }
  N.nace = e => { if (!e.id) e.id = nid++; if (N.host) N.ev(['n', e.id, e.k, r2(e.x), r2(e.z), r2(e.y), Math.ceil(e.hpm), r2(e.born), e.elite ? ELITE.indexOf(e.elite) + 1 : 0, e.own ? e.own.id : 0, e.minor ? 1 : 0, e.i || 0]); };
  N.muere = (e, o) => { const by = o.by ?? N.me; if (!e.minor) N.kd[by] = (N.kd[by] || 0) + 1; if (N.host) N.ev(['k', e.id, by, r1(o.dx || 0), r1(o.dz || 0), o.src === 'boom' ? 1 : 0]); return by === N.me; };

  /* ---------- lobby ---------- */
  N.yo = () => N.ev(['yo', Logros.mascara(), Logros.puesto(), Logros.prem()]); /* mis trofeos y el color de mis armas, para que los demás los vean */
  N.lobby = () => { N.live = false; ev = []; fx = []; hits.clear(); byId.clear(); N.rdy.clear(); for (const q of N.peers.values()) q.seen = q.down = false; N.puerta(true); N.yo(); reloj(); };
  /* con la pestaña tapada el navegador frena el juego: este reloj lo mantiene andando para los demás */
  function reloj() { if (!clk) try { clk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); clk.onmessage = () => { const t = performance.now(), d = Math.min(.2, (t - lastH) / 1000); lastH = t; if (document.hidden && (N.live || Lobby.on) && !window.BOT) for (let r = d; r > .001; r -= .05) tickFrame(Math.min(.05, r), true); }; } catch (e) { } }

  /* ---------- partida ---------- */
  N.empezar = (mis = '') => { if (!N.host) return; if (mis === 'duelo' && !N.peers.size) return UI.coopAviso('Necesitas al menos un rival en la sala.'); S.base = (Math.random() * 2 ** 32) >>> 0; N.puerta(false); ev = []; N.ev(['st', S.base, CFG.diff, mis]); N.arranca(CFG.diff, mis); N.flush(); };
  N.arranca = (diff, mis = '') => {
    ev = N.host ? ev : []; fx = []; hits.clear(); byId.clear(); nid = 1; N.live = true; N.rdy.clear(); N.kd = {}; for (const q of N.peers.values()) Object.assign(q, nuevo(q.id), { n: q.n, log: q.log, skin: q.skin, prem: q.prem }); N.cuenta(); startGame('', diff, mis); if (mis !== 'duelo') P.x = [0, -3, 3, 6][N.me]; Input.lock(); reloj();
  };
  N.cuenta = () => { N.n = 1 + N.peers.size; N.loot = 1 / N.k(); }; N.k = () => 1 + .6 * (N.n - 1); /* más jugadores: más enemigos; el botín por enemigo baja igual */
  N.ola = b => { if (N.on) { N.cuenta(); N.ev(['w', S.wave, b || 0]); } };
  N.ofrece = () => { N.ev(['pk', S.picks, S.wave % 5 ? 0 : 1]); N.eligen(); }; N.eligen = () => { S.phase = 'pick'; N.pkT = 45; N.rdy.clear(); S.ovl = false; offer(); };
  N.listo = () => { S.mode = 'play'; S.phase = 'espera'; UI.show(null); if (N.host) N.rdy.add(N.me); else N.ev(['rd']); if (!Input.locked && !window.BOT) Input.lock(); };
  N.sigue = () => { if (S.mode === 'pick') { const L = S.offer.slice(); while (S.picks-- > 0 && L.length) addUp(L.splice(Math.floor(Math.random() * L.length), 1)[0].id); S.offer = []; } S.picks = 0; afterPick(); };
  N.fin = t => { if (N.host) { N.ev([t]); N.flush(); } };

  N.tick = dt => {
    if (!N.live && !Lobby.on) return; for (const q of N.peers.values()) if (q.T) { q.u = Math.min(1.6, q.u + dt / .075); const u = Math.min(1.25, q.u), ox = q.x, oz = q.z; q.x = lerp(q.A.x, q.T.x, u); q.y = Math.max(0, lerp(q.A.y, q.T.y, u)); q.z = lerp(q.A.z, q.T.z, u); q.yaw = q.A.yaw + angDiff(q.A.yaw, q.T.yaw) * Math.min(1, u); q.pitch = lerp(q.A.pitch, q.T.pitch, Math.min(1, u)); q.legs += Math.min(1, Math.hypot(q.x - ox, q.z - oz)); q.kick = Math.max(0, (q.kick || 0) - dt * 8); }
    N.pkT = Math.max(0, N.pkT - dt); if (N.host && N.live && S.phase !== 'fight' && (S.mode === 'pick' || S.phase === 'espera') && (N.pkT <= 0 || N.rdy.has(0) && [...N.peers.keys()].every(i => N.rdy.has(i)))) { N.ev(['go']); N.sigue(); }
    acc += dt; if (acc >= .066) N.flush();
  };
  /* copias de los enemigos en el computador de los invitados */
  N.copias = dt => {
    for (const e of E.slice()) {
      if (e.dead) continue; const g = FOES[e.k]; e.u = Math.min(1.5, e.u + dt / .075); const u = Math.min(1.15, e.u), ox = e.x, oz = e.z; e.x = lerp(e.A[0], e.T[0], u); e.y = lerp(e.A[1], e.T[1], u); e.z = lerp(e.A[2], e.T[2], u); e.yaw = e.A[3] + angDiff(e.A[3], e.T[3]) * Math.min(1, u);
      if (e.born > 0) { e.born -= dt; e.hs.length = 0; if (e.born <= 0) { FX.burst(e.x, e.y + e.h / 2, e.z, 14, g.eye, 7, .06, .4, 3, 3); FX.light(e.x, e.y + 1, e.z, 9, g.eye, 8, .2); } continue; }
      const mv = Math.hypot(e.x - ox, e.z - oz); e.t += dt; e.app = Math.min(1, e.app + dt * 2.2); e.flash = Math.max(0, e.flash - dt * 5); e.rec = Math.max(0, e.rec - dt * 6); if (dt > 0) { e.vx = damp(e.vx, (e.x - ox) / dt, 10, dt); e.vz = damp(e.vz, (e.z - oz) / dt, 10, dt); } e.legs += mv; if (e.k === 'bola') { e.roll = (e.roll || 0) + mv * 1.5; e.bp = (e.bp || 0) - dt; const d = Math.hypot(P.x - e.x, P.z - e.z); if (d < 14 && e.bp <= 0) { e.bp = clamp(d / 26, .1, .5); Snd.play('beep', e, .45, .05); } }
      const c = aimAt(e); if (e.burn > 0 && Math.random() < dt * 40) FX.p(c[0] + rnd(-e.r, e.r), c[1] + rnd(-.5, .5), c[2] + rnd(-e.r, e.r), 0, 3, 0, .45, .16, COL.amb, 1.8); if (e.chill > 0 && Math.random() < dt * 14) FX.p(c[0] + rnd(-e.r, e.r), c[1] + rnd(-.6, .6), c[2] + rnd(-e.r, e.r), 0, -.6, 0, .6, .05, COL.ice, 2);
      if (e.k === 'tejedora') e.links = E.filter(o => o !== e && !o.dead && o.link > 0 && Math.hypot(o.x - e.x, o.z - e.z) < 18).slice(0, 4); if (e.dirT) e.dir = e.dir.map((v, i) => damp(v, e.dirT[i], 12, dt));
      if (e.boss) { BOSS[e.k].pose(e); BOSS[e.k].local(e, dt); } else sph(e);
    }
  };

  /* ---------- compañeros en pantalla ---------- */
  const canon = q => { const c = Math.cos(q.pitch), d = [-Math.sin(q.yaw) * c, Math.sin(q.pitch), -Math.cos(q.yaw) * c], r = [Math.cos(q.yaw), -Math.sin(q.yaw)]; return [q.x + d[0] * .95 + r[0] * .24, q.y + 1.32 + d[1] * .95, q.z + d[2] * .95 + r[1] * .24]; };
  N.draw = t => { for (const q of N.peers.values()) if (q.seen && !(q.down && S.mis === 'duelo')) { piloto(q, t); if (q.dash && q.prem & 5) Logros.estela(q, 3, q.prem & 4); } };
  /* deshace a un rival eliminado */
  N.desarma = q => { if (!q.seen) return; const cap = [], d = q.down; q.down = false; R.capture(cap); piloto(q, S.t); R.capture(null); q.down = d; for (const m in R.mesh) for (const l of [0, 1]) R.mesh[m].b[l].n = 0; FX.shatter(cap, q.x, q.y + 1, q.z, 1.2); FX.burst(q.x, q.y + 1.1, q.z, 30, COLJ[q.id], 10, .08, .6, 12, 4); FX.light(q.x, q.y + 1, q.z, 10, COLJ[q.id], 12, .22); R.pulse(q.x, q.z, .7, 15); Snd.play('kill', q, .9); };
  function piloto(q, t) {
    const M = R.mesh, C = COLJ[q.id], du = S.mis === 'duelo', G = du ? C.map(v => .1 + v * .62) : [.34, .35, .39], /* contra otros el traje va del color de cada quien, para verlos de lejos */ K = [.09, .09, .11], mt = g => R.mat(2, g ?? .5), gl = () => R.mat(3), w = WEAPONS[q.w], kc = Logros.de(q, w); R.layer(0); R.fx();
    const F = q.down ? FR.make(null, q.x, q.y + .28, q.z, -Math.PI / 2 + .1, q.yaw, 0) : FR.make(null, q.x, q.y, q.z, 0, q.yaw, 0), sp = q.down ? 0 : Math.hypot(q.vx, q.vz), mv = clamp(sp / 7, 0, 1), ph = q.legs * 1.7, a = Math.sin(ph), air = !q.ground && !q.down, hy = .92 + Math.abs(Math.cos(ph)) * .05 * mv, B = FR.make(F, 0, hy, 0, q.dash ? -.5 : -.1 * mv, 0, a * .03 * mv);
    for (const s of [-1, 1]) { const g = air ? s * .5 : a * s * mv, ft = [s * .17, air ? .22 + s * .08 : Math.max(0, Math.cos(ph) * s) * .22 * mv, -g * .45], kn = [s * .19, .5 + ft[1] * .5, -g * .22 - .14]; mt(.5); R.limb(M.box, F, [s * .14, hy, 0], kn, .17, K, 0, .19); R.limb(M.taper, F, kn, [ft[0], ft[1] + .08, ft[2] + .06], .15, G); R.put(M.box, F, ft[0], ft[1] + .06, ft[2] - .04, .16, .12, .34, K, 0); gl(); R.put(M.box, F, kn[0], kn[1], kn[2] - .08, .09, .1, .04, C, 1.6); }
    mt(.6); R.put(M.box, B, 0, .02, 0, .34, .2, .24, K, 0); R.put(M.taper, B, 0, .38, 0, .62, .58, .42, G, 0, Math.PI); R.put(M.box, B, 0, .42, .24, .36, .44, .16, K, 0); for (const s of [-1, 1]) R.put(M.ball, B, s * .37, .58, 0, .27, .27, .3, C.map(v => v * .5), 0);
    const H = FR.make(B, 0, .86, 0, q.down ? 0 : clamp(q.pitch, -.7, .7), 0, 0); R.put(M.ball, H, 0, 0, 0, .34, .38, .38, G, 0); gl(); R.put(M.ball, H, 0, .01, -.09, .29, .15, .24, C, q.down ? .4 : 2.6); R.put(M.hex, B, 0, .42, -.21, .13, .04, .13, C, 2.2, Math.PI / 2); for (const s of [-1, 1]) R.put(M.box, B, s * .1, .42, .325, .05, .32, .02, C, q.dash ? 6 : 1.8); if (du && !q.down) { for (const s of [-1, 1]) R.put(M.box, B, s * .33, .3, 0, .03, .5, .3, C, 1.5); R.light(q.x, q.y + 1.3, q.z, 5, C[0] * 3, C[1] * 3, C[2] * 3); }
    if (!q.down) { const W = FR.make(B, .2, .42, -.1, q.pitch, 0, 0), z = (q.kick || 0) * .07; mt(.5); R.limb(M.box, B, [.38, .52, 0], [.36, .28, -.2], .11, K); R.limb(M.box, B, [-.38, .52, 0], [-.06, .32, -.42], .11, K); mt(.7); R.put(M.box, W, 0, 0, -.3 + z, .1, .15, .5, K, 0); R.put(M.oct, W, 0, .02, -.68 + z, q.w === 3 ? .17 : .08, q.w === 5 ? .75 : .4, q.w === 3 ? .17 : .08, G, 0, -Math.PI / 2); gl(); R.put(M.box, W, .055, .01, -.3 + z, .01, .05, .34, kc, 2.4); R.put(M.box, W, -.055, .01, -.3 + z, .01, .05, .34, kc, 2.4); if (q.dash) for (let i = 0; i < 2; i++) FX.p(q.x + rnd(-.4, .4), q.y + rnd(.3, 1.6), q.z + rnd(-.4, .4), -q.vx * .2, 0, -q.vz * .2, .25, .05, C, 2, 0, 0, .08); }
    if (q.over) { R.layer(1); R.mat(4); R.put(M.ball, FR.I, q.x, q.y + .95, q.z, 1.7, 2.3, 1.7, COL.cy, .8); }
    if (q.prot) { R.layer(1); R.mat(4); R.put(M.ball, FR.I, q.x, q.y + .95, q.z, 1.6, 2.2, 1.6, COL.wht, .6); }
    if (q.down) { const p = .6 + .4 * Math.sin(t * 5); R.seg(q.x, q.y + .4, q.z, q.x, q.y + 9, q.z, .22, 1, ...C, .9 * p); R.light(q.x, q.y + 1, q.z, 7, C[0] * 4 * p, C[1] * 4 * p, C[2] * 4 * p); R.layer(1); R.mat(7); R.put(M.ring, FR.I, q.x, q.y + .08, q.z, 3, 1, 3, C, 1.2); if (q.rv > 0) R.put(M.disc, FR.I, q.x, q.y + .07, q.z, 3 * q.rv, 1, 3 * q.rv, COL.grn, .5); }
    drawBlades(q, 2 * q.blades, t); for (let i = 0; i < q.drones; i++) { const g = q.yaw + (i - (q.drones - 1) / 2) * 1.1 + Math.PI * .15; drawDrone({ x: q.x + Math.sin(g) * 1.7, y: q.y + 2.5 + Math.sin(t * 2 + i) * .15, z: q.z + Math.cos(g) * 1.7, yaw: q.yaw }); } R.layer(0); R.fx();
  }
  /* revive solo: alguien en pie se queda cerca tres segundos */
  N.caido = dt => { if (S.mis === 'duelo') return; let n = 0; for (const q of N.peers.values()) if (q.seen && !q.down && Math.hypot(q.x - P.x, q.z - P.z) < 3 && Math.abs(q.y - P.y) < 2.6) n++; P.rv = clamp(P.rv + (n ? n * dt / 3 : -dt / 5), 0, 1); if (P.rv >= 1) N.revive(.5); };
  N.revive = k => { P.down = false; P.rv = 0; P.hp = P.st.maxhp * k; P.inv = 2.5; Snd.play('arm'); FX.ring(P.x, P.y + .3, P.z, .5, 16, .5, COL.grn, 2.5); UI.msg('DE VUELTA', '', 'syn', 1.2); };
  N.byId = byId; N.dbg = () => ({ ev: ev.length, ids: byId.size }); return N;
})();
