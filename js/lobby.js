'use strict';
/* Lobby: plataforma tranquila donde se junta la sala antes de jugar. Sirve también para quien juega solo.
   El anfitrión lleva la cuenta regresiva y se la avisa a los demás; todo lo demás (muñecos, colores, trofeos) es de cada quien. */
const PORTALES = [
  { id: 'clasico', n: 'HORIZONTE CERO', d: 'Quince oleadas y tres jefes', p: 'Recompensa: logros y colores de armas', x: -19.5, z: -13.5, c: [1, .36, .05], abierto: true },
  { id: 'fundicion', n: 'LA FUNDICIÓN', d: 'Válvulas, núcleo y un jefe: El Fundidor', p: 'Misión corta, de 6 a 8 minutos', x: -6.6, z: -20.5, c: [1, .16, .03], abierto: true, mis: 'fundicion' },
  { id: 'asalto', n: 'EL ASALTO', d: 'Roba tres núcleos y escapa de El Guardián', p: 'Misión corta, de 5 a 8 minutos', x: 7.6, z: -20.5, c: [.12, 1, .6], abierto: true, mis: 'asalto' },
  { id: 'duelo', n: 'TODOS CONTRA TODOS', d: 'Pelea contra tus amigos, gana quien llegue a 10', p: 'De 2 a 4 jugadores, 5 minutos', x: 20, z: -14.5, c: [.6, .1, 1], abierto: true, mis: 'duelo', min: 2 }
];
FOES.muneco = { n: 'Muñeco', hp: 1e6, r: .6, h: 2.1, spd: 0, sc: 0, cost: 99, w: 999, wt: 0, dmg: 0, c: [.3, .3, .34], eye: COL.amb };
const Lobby = (() => {
  const L = { on: false, vino: false, acc: null, st: { c: 0, din: 0, tot: 1, dif: 0, p: 0 } }, RADIO = 3.1, TEMA = { sun: [1.15, 1.05, 1.5], ambU: [.13, .16, .27], ambD: [.06, .05, .08], acc: [.35, .62, 1], acc2: [1, .55, .15], fog: [.018, .018, .034], disk: [1, .62, .28], neb: [.2, .18, .44] };
  const MESA = { x: -11.5, z: 2 }, COLOR = { x: 13.5, z: 2 }, MURO = 26.35, DIF = [COL.grn, COL.amb, COL.red];
  let seg = null, destino = 0, fuerza = false, clave = '', rep = 0, mira = null;
  L.tema = TEMA;
  const faltan = p => !!p && !!p.min && 1 + Net.peers.size < p.min; /* portales que piden más de un jugador */
  const en = q => PORTALES.find(p => p.abierto && Math.hypot(q.x - p.x, q.z - p.z) < RADIO && q.y < 4);

  L.entra = () => {
    Snd.init(); Snd.pause(false); Snd.boss = false; Snd.int = 0; clearWorld(); setSector(1); L.on = L.vino = true; seg = null; fuerza = false; clave = ''; L.acc = mira = null; L.st = { c: 0, din: 0, tot: 1, dif: CFG.diff, p: 0 };
    Object.assign(S, { wave: 0, score: 0, show: 0, combo: 0, comboT: 0, rank: 0, queue: [], phase: 'lobby', slowT: 0, stop: 0, inds: [], picks: 0, seed: '', ovl: false, sweep: false, endless: false, recId: 0 });
    resetPlayer(); World.load('lobby', true); P.own = P.own.map(() => true); P.god = true; P.x = [1, -3, 5, -7][Net.me]; P.z = 12; P.y = 9; P.ground = false; P.yaw = 0;
    Object.assign(R.post, { hurt: 0, low: 0, chroma: 0, over: 0, flash: .5, fade: 0 }); if (Net.on) Net.lobby();
    [[-24, -6], [-24, 0], [-24, 6]].forEach(([x, z], i) => E.push({ k: 'muneco', mun: 1, i, x, z, x0: x, z0: z, y: i === 2 ? 2.2 : 0, vx: 0, vy: 0, vz: 0, yaw: -Math.PI / 2, hp: 1e6, hpm: 1e6, r: .6, h: 2.1, born: 0, app: 1, t: 0, st: '', at: 0, hs: [], flash: 0, stun: 0, burn: 0, chill: 0, link: 0, dps: 0, sum: 0, tm: 0, ver: 0 }));
    S.mis = ''; S.mode = 'play'; document.body.classList.remove('duelo'); document.body.classList.add('lob'); UI.show(null); Input.lock();
    if (Net.on) UI.msg('SALA ' + Net.code, Net.host ? 'Pásales este código a tus amigos' : 'Entren todos al mismo portal para empezar', 'arm', 4); else UI.msg('LOBBY', 'Entra a un portal para empezar', '', 3);
  };
  L.sale = () => { L.on = false; L.acc = null; document.body.classList.remove('lob'); };

  /* ---------- cuenta regresiva: la lleva el anfitrión o quien juega solo ---------- */
  L.pon = (c, din, tot, dif, p) => { const a = L.st.c; L.st = { c, din, tot, dif, p }; if (!L.on) return; if (c && c !== a) { UI.msg(String(c), PORTALES[p].n + (PORTALES[p].min ? '' : ', ' + DIFF[dif].n.toLowerCase()), 'arm', 1.2); Snd.play('beep'); } else if (!c && a) UI.msg('CUENTA DETENIDA', Net.on ? 'Falta gente en el portal' : 'Te saliste del portal', '', 1.6); };
  function cuenta(dt) {
    /* vale el portal con más gente; si hay empate, el del anfitrión */
    const L2 = [...Net.peers.values()], yo = en(P), cu = PORTALES.map(p => L2.filter(q => q.lob && q.seen && en(q) === p).length + (yo === p ? 1 : 0)), tot = L2.length + 1; if (!yo) fuerza = false; const des = yo && (fuerza || cu[PORTALES.indexOf(yo)] === Math.max(...cu)) ? PORTALES.indexOf(yo) : cu.indexOf(Math.max(...cu)), din = cu[des]; if (des !== destino) { destino = des; seg = null; }
    const va = !faltan(PORTALES[des]) && (fuerza || din === tot && !(Net.on && tot < 2)); seg = va ? (seg ?? 3) - dt : null;
    if (va && seg <= 0) { fuerza = false; seg = null; const m = PORTALES[des].mis || ''; return Net.on ? Net.empezar(m) : startGame('', CFG.diff, m); }
    const c = va ? Math.ceil(seg) : 0, k = [c, din, tot, CFG.diff, des].join(); rep -= dt; if (k !== clave || rep <= 0) { if (k !== clave) L.pon(c, din, tot, CFG.diff, des); clave = k; rep = 1.5; if (Net.host) Net.ev(['lb', c, din, tot, CFG.diff, des]); }
  }

  /* ---------- cosas que se usan de cerca ---------- */
  const cerca = (o, r) => Math.hypot(P.x - o.x, P.z - o.z) < r && P.y < 3;
  function acciones() {
    L.acc = null; if (cerca(COLOR, 2.6)) L.acc = { t: 'Cambiar el color de tus armas', f: () => UI.color() };
    else if (cerca(MESA, 2.6)) { if (!Net.guest) L.acc = { t: 'Cambiar la dificultad', f: () => { UI.dif((CFG.diff + 1) % 3); Snd.play('ok'); } }; }
    else if (!Net.on && faltan(en(P))) L.acc = { t: 'Crear una sala para invitar amigos', f: () => { toMenu(); $('#bCoop').click(); } };
    else if (!Net.guest && Net.on && en(P) && !faltan(en(P)) && !L.st.c) L.acc = { t: L.st.tot < 2 ? 'Empezar solo, sin récord' : 'Empezar sin esperar a los demás', f: () => { fuerza = true; } };
    if (L.acc && Input.hit.KeyF && !S.ovl) { Input.hit.KeyF = false; L.acc.f(); }
  }
  function munecos(dt) {
    for (const e of E) {
      e.t += dt; const d = e.hpm - e.hp; e.hp = e.hpm; e.sum += d; if (d > 0) e.ver = 3; e.ver = Math.max(0, e.ver - dt); e.tm += dt; if (e.tm >= 1) { e.dps = e.sum / e.tm; e.sum = e.tm = 0; }
      for (const c of ['flash', 'burn', 'chill', 'stun']) e[c] = Math.max(0, e[c] - dt * (c === 'flash' ? 5 : 1)); e.kx = e.kz = 0; const z = e.i === 1 ? e.z0 + Math.sin(e.t * 1.1) * 3.4 : e.z0; e.x = damp(e.x, e.x0, 5, dt); e.z = e.i === 1 && e.stun <= 0 ? z : damp(e.z, z, 5, dt); e.y = damp(e.y, e.i === 2 ? 2.4 + Math.sin(e.t * 1.6) * .7 : 0, 6, dt);
      e.yaw = turnTo(e.yaw, yawTo(P.x - e.x, P.z - e.z), 4 * dt); e.hs = [[e.x, e.y + 1.95, e.z, .3, 1], [e.x, e.y + 1.2, e.z, .52], [e.x, e.y + .6, e.z, .3]];
    }
  }
  L.tick = dt => {
    P.hp = P.st.maxhp; WEAPONS.forEach((w, i) => { P.ammo[i] = P.maxAmmo(i); }); if (P.over <= 0) P.ult = Math.min(1, P.ult + dt * .07); munecos(dt); acciones(); if (!Net.guest) cuenta(dt);
  };

  /* ---------- dibujo ---------- */
  const jugadores = () => { const v = [null, null, null, null], yo = { id: Net.me, n: CFG.name || 'Tú', log: Logros.mascara(), prem: Logros.prem() }; if (!Net.on) return [null, yo, null, null]; v[Net.me] = yo; for (const q of Net.peers.values()) v[q.id] = q; return v; };
  const joya = (k, i) => [MURO - .3, 3.6 - Math.floor(i / 5) * .95, (k - 1.5) * 4.7 + (i % 5 - 2) * .8];
  function portal(p, t) {
    const M = R.mesh, a = Math.atan2(1 - p.x, 6 - p.z), F = FR.make(null, p.x, 3.05, p.z, 0, a, 0), on = p.abierto, k = on ? 1 : .22, va = L.st.c && PORTALES[L.st.p] === p, v = on && va ? 3 : 1, C = p.c;
    R.layer(0); R.mat(2, .7); R.put(M.torus, F, 0, 0, 0, 6.1, 5, 6.1, [.13, .13, .16], 0, Math.PI / 2); for (let i = 0; i < 8; i++) { const g = i * TAU / 8 + TAU / 16; R.put(M.box, F, Math.cos(g) * 2.92, Math.sin(g) * 2.92, 0, .62, .34, .8, [.1, .1, .13], 0, 0, 0, g); }
    R.mat(3); for (let i = 0; i < 8; i++) { const g = i * TAU / 8 + TAU / 16; R.put(M.box, F, Math.cos(g) * 2.92, Math.sin(g) * 2.92, .41, .3, .08, .02, C, (on ? 2.4 : .5) + (on ? Math.sin(t * 3 * v - i) : 0), 0, 0, g); }
    R.put(M.ball, F, 0, 0, 0, 4.9, 4.9, .12, [0, 0, 0], 0); R.layer(1); R.mat(7);
    R.put(M.ring, F, 0, 0, .1, 2.45, 1, 2.45, C, k * 1.1, Math.PI / 2); if (!on) R.put(M.ring, F, 0, 0, .1, 1.5, 1, 1.5, C, k, Math.PI / 2);
    else { R.put(M.ring, F, 0, 0, .11, .72, 1, .72, COL.wht, .9, Math.PI / 2); const q = (r, g) => { const x = Math.cos(g) * r, y = Math.sin(g) * r; return [F[0] * x + F[1] * y + F[2] * .12 + F[3], F[4] * x + F[5] * y + F[6] * .12 + F[7], F[8] * x + F[9] * y + F[10] * .12 + F[11]]; }; /* remolino que cae hacia el centro */
      for (let b = 0; b < 5; b++) { let o = null; for (let i = 0; i < 13; i++) { const u = i / 12, h = q(.72 + 1.65 * u, b * TAU / 5 + t * 1.5 * v + (1 - u) * (1 - u) * 3.4); if (o) R.seg(...o, ...h, .05 + .13 * u, 0, ...C, .5 + 1.3 * (1 - u)); o = h; } } }
    R.put(M.ring, FR.I, p.x, .4, p.z, RADIO, 1, RADIO, C, k * (1.2 + .4 * Math.sin(t * 3))); if (on) { R.put(M.disc, FR.I, p.x, .39, p.z, RADIO, 1, RADIO, C, va ? .3 : .1); if (Math.random() < .5) { const g = rnd(TAU), r = rnd(1.4, 2.5); FX.p(p.x + Math.cos(g) * r * Math.cos(a), 3.05 + Math.sin(g) * r, p.z - Math.cos(g) * r * Math.sin(a), -Math.cos(g) * r, -Math.sin(g) * r, 0, .8, .06, C, 2.4); } }
    R.layer(0); R.light(p.x + Math.sin(a) * 2, 3, p.z + Math.cos(a) * 2, on ? 15 : 8, C[0] * 6 * k, C[1] * 6 * k, C[2] * 6 * k);
  }
  function muneco(e, t) {
    const M = R.mesh, F = FR.make(null, e.x + (e.stun > 0 ? Math.sin(t * 50) * .05 : 0), e.y, e.z, 0, e.yaw, 0), c = [.24, .25, .3], g = e.chill > 0 ? COL.ice : e.burn > 0 ? COL.amb : COL.cy; R.layer(0); R.fx(Math.min(.3, e.flash * .4), 0);
    R.mat(2, .5); if (e.i !== 2) { R.put(M.hex, FR.I, e.x, .08, e.z, 1.3, .16, 1.3, [.12, .12, .15], 0); R.put(M.oct, F, 0, .42, 0, .14, .8, .14, [.16, .16, .19], 0); } else R.put(M.cone, F, 0, .45, 0, .5, .7, .5, [.16, .16, .19], 0, Math.PI);
    R.put(M.taper, F, 0, 1.2, 0, .95, .95, .5, c, 0, Math.PI); R.put(M.box, F, 0, 1.5, 0, 1.5, .16, .2, [.16, .16, .19], 0); R.put(M.ball, F, 0, 1.95, 0, .5, .54, .5, c, 0);
    R.mat(3); R.put(M.torus, F, 0, 1.22, -.25, .52, .3, .52, g, 1.6, Math.PI / 2); R.put(M.ball, F, 0, 1.22, -.25, .14, .14, .06, g, 2.4); R.put(M.ball, F, 0, 1.96, -.18, .3, .2, .2, COL.amb, 2.6); R.fx();
  }
  L.draw = t => {
    const M = R.mesh; for (const p of PORTALES) portal(p, t); for (const e of E) muneco(e, t);
    /* mesas: dificultad y color */
    const gema = (o, c, k) => { R.layer(0); R.mat(2, .8); R.put(M.gem, FR.I, o.x, 1.85 + Math.sin(t * 1.7 + k) * .08, o.z, .42, .56, .42, c, .75, 0, t * .9, .2); R.light(o.x, 2.1, o.z, 6, c[0] * 2.4, c[1] * 2.4, c[2] * 2.4); R.layer(1); R.mat(7); R.put(M.ring, FR.I, o.x, .05, o.z, 1.5, 1, 1.5, c, .8); R.layer(0); };
    gema(MESA, DIF[L.st.dif], 0); gema(COLOR, Logros.color(WEAPONS[P.w]), 2);
    /* muro de trofeos: una columna por jugador, las joyas apagadas son logros que le faltan */
    jugadores().forEach((q, k) => { if (!q) return; for (let i = 0; i < LOGROS.length; i++) { const [x, y, z] = joya(k, i), si = q.log >> i & 1; if (si) R.mat(3); else R.mat(2, .3); R.put(M.gem, FR.I, x, y, z, si ? .5 : .34, si ? .5 : .34, si ? .5 : .34, si ? Logros.tono(LOGROS[i]) : [.13, .13, .16], si ? 1.3 : 0, 0, t * (si ? .8 : 0) + i, 0); } R.mat(3); R.put(M.box, FR.I, MURO, 4.45, (k - 1.5) * 4.7, .06, .05, 3.6, COLJ[q.id], 1.8); });
    R.mat(0);
  };

  /* ---------- letreros ---------- */
  L.letras = (c, W, H) => {
    const chico = H < 480 ? .72 : 1; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000c'; c.lineJoin = 'round';
    const pon = (x, y, z, filas, lejos = 60, base = 520) => { const p = R.project(x, y, z), d = Math.hypot(x - P.x, z - P.z); if (!p || p.w < .6 || d > lejos || p.x < -200 || p.x > W + 200) return; let s = clamp(base / p.w, 15, 32) * chico, Y = p.y; c.globalAlpha = clamp((lejos - d) / 5, 0, 1); for (const [t, col, k] of filas) { if (!t) continue; c.font = `600 ${Math.max(11, s * k)}px Bahnschrift,"Segoe UI",sans-serif`; c.strokeText(t, p.x, Y); c.fillStyle = col; c.fillText(t, p.x, Y); Y += s * 1.05 * Math.max(.72, k); } c.globalAlpha = 1; };
    /* en pantallas chicas solo el portal que se mira muestra su descripción, para que no se monten */
    const mirado = chico < 1 ? PORTALES.map(p => [p, Math.abs(angDiff(P.yaw, yawTo(p.x - P.x, p.z - P.z)))]).sort((a, b) => a[1] - b[1])[0][0] : null;
    if (!UI.hablando()) for (const p of PORTALES) { const t = [p.n, p.abierto ? '#ffa63d' : '#a9a7ad', 1], todo = !mirado || mirado === p; pon(p.x, mirado && !todo ? 6.5 : 7.6, p.z, todo ? [t, [p.d, '#f4efe6', .66], [p.p, '#c9c4ba', .58]] : [t]); }
    if (!Net.guest || (Net.peers.get(0) || {}).lob) pon(MESA.x, 2.75, MESA.z, [['Dificultad', '#c9c4ba', .7], [DIFF[L.st.dif].n, ['#54f08a', '#ffa63d', '#ff6a5d'][L.st.dif], .95]], 26, 300); pon(COLOR.x, 2.75, COLOR.z, [['Color de armas', '#f4efe6', .8]], 24, 300);
    for (const e of E) if (e.ver > 0 && e.dps > 0) pon(e.x, e.y + 2.75, e.z, [[fmt(e.dps) + ' de daño por segundo', '#5cc8ff', .75]], 40, 300);
    jugadores().forEach((q, k) => { if (!q) return; let n = 0; for (let i = 0; i < LOGROS.length; i++) n += q.log >> i & 1; pon(MURO - .3, 4.7, (k - 1.5) * 4.7, [[Logros.nombre(q.n, q.prem), CSSJ[q.id], .9]], 30, 330); pon(MURO - .3, .9, (k - 1.5) * 4.7, [[`${n} de ${LOGROS.length}`, '#c9c4ba', .7]], 20, 330); });
    /* al mirar una joya de cerca dice qué logro es */
    if (MURO - P.x < 12 && Math.abs(P.z) < 13) { const d = look(), o = [P.x, eyeY(), P.z]; let b = null, bs = .992; jugadores().forEach((q, k) => { if (q) for (let i = 0; i < LOGROS.length; i++) { const j = joya(k, i), x = j[0] - o[0], y = j[1] - o[1], z = j[2] - o[2], l = hypot3(x, y, z), v = (x * d[0] + y * d[1] + z * d[2]) / l; if (v > bs) { bs = v; b = LOGROS[i]; } } }); if (b) { c.font = `600 ${19 * chico}px Bahnschrift,"Segoe UI",sans-serif`; c.strokeText(b.n, W / 2, H * .5 + 48); c.fillStyle = '#ffa63d'; c.fillText(b.n, W / 2, H * .5 + 48); c.font = `${15 * chico}px Bahnschrift,"Segoe UI",sans-serif`; c.strokeText(b.d, W / 2, H * .5 + 70); c.fillStyle = '#f4efe6'; c.fillText(b.d, W / 2, H * .5 + 70); } }
  };
  L.titulo = () => L.st.c ? 'EMPIEZA EN ' + L.st.c : 'LOBBY';
  L.sub = () => { const h = Net.peers.get(0); return Net.guest && h && !h.lob ? 'El anfitrión todavía no llega' : faltan(en(P)) ? 'Aquí necesitas al menos un rival' : !Net.on ? 'Entra a un portal para empezar' : L.st.tot < 2 ? 'Esperando a tus amigos' : `${L.st.din} de ${L.st.tot} en el portal`; };
  L.lista = () => Net.on ? `<small>Sala</small><b class="cod">${Net.code}</b>${[0, 1, 2, 3].filter(i => Net.names[i] !== undefined).map(i => { const q = Net.peers.get(i); return `<div style="--c:${CSSJ[i]}"><b>${esc(Net.names[i])}</b>${i === Net.me ? ' (tú)' : q && !q.lob ? ' viene en camino' : ''}</div>`; }).join('')}` : '';
  return L;
})();
