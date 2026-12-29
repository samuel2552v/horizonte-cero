'use strict';
/* Todos contra todos: de 2 a 4 jugadores, gana el primero que llegue a la meta de puntos.
   Quien dispara decide si pegó (lo que ve es lo que vale) y quien recibe se resta la vida, así esquivar con impulso siempre sirve.
   El anfitrión lleva el reloj y los puntos, y se los manda a los demás cuatro veces por segundo. */
const Duelo = (() => {
  const M = { calor: [], tema: { sun: [1.25, .8, 1.7], ambU: [.14, .11, .25], ambD: [.07, .04, .1], acc: [.72, .16, 1], acc2: [.2, .85, 1], fog: [.026, .012, .04], disk: [.8, .4, 1], neb: [.3, .12, .5] } };
  const META = 10, T_JUEGO = 300, T_EXTRA = 60, T_CUENTA = 3.6, T_CAIDO = 2.6, PROT = 2, LILA = [.72, .16, 1];
  /* las armas están hechas para enemigos con mucha vida: entre jugadores pegan menos */
  const K = { aguja: .5, enjambre: .52, rompeolas: .5, meteoro: .42, arco: .36, lanza: .26 }, DA = [0, 0, 14, 7, 120, 5];
  const cosa = (x, z, w, y = 0) => ({ x, z, w, y, t: 0 }); /* w: arma; -1 es vida */
  const COSAS = [cosa(0, 0, 5, 3), cosa(23, 0, 2), cosa(-23, 0, 2), cosa(0, 23, 3), cosa(0, -23, 4), cosa(19, 19, -1), cosa(-19, 19, -1), cosa(-19, -19, -1), cosa(19, -19, -1)], VUELVE = c => c.w < 0 ? 14 : c.w === 5 ? 24 : 15;
  let fase = 0, t = 0, pts, cai, gana = -1, solos = false, env = 0, finT = 0, vuelve = 0, sinD = 0, racha = 0, disp = 0, asesino = -1, noVe = 0, mira = 0, avisos = [], feed = '';
  const golpes = new Map(), pelea = () => fase === 1 || fase === 2, nom = i => i === Net.me ? CFG.name || 'Tú' : Net.names[i] || 'Alguien', MAY = i => esc(nom(i).toUpperCase()), ids = () => [Net.me, ...Net.peers.keys()];
  M.on = () => S.mis === 'duelo'; M.peso = () => 1; M.cargado = () => false; M.blanco = () => null; M.golpe = M.onda = () => { }; M.choca = () => false; M.limpio = () => false; M.hecho = ''; M.saludo = ['TODOS CONTRA TODOS', `Gana quien llegue primero a ${META}`];
  M.dbg = () => ({ fase, t: Math.round(t), pts: [...pts], cai: [...cai], gana, racha });

  M.inicia = () => {
    pts = [0, 0, 0, 0]; cai = [0, 0, 0, 0]; fase = 0; t = T_CUENTA; gana = -1; solos = false; env = finT = vuelve = sinD = racha = noVe = mira = 0; asesino = -1; avisos = []; feed = ''; $('#feed').innerHTML = ''; golpes.clear(); for (const c of COSAS) c.t = 0; S.phase = 'fight'; Snd.int = 2;
    const L = [0, ...[1, 2, 3].filter(i => Net.names[i] !== undefined)], a = L.indexOf(Net.me) / Math.max(2, L.length) * TAU + .42; aparece(Math.cos(a) * 28, Math.sin(a) * 28); P.prot = 0; disp = S.shots;
  };
  function aparece(x, z) { Object.assign(P, { x, z, y: 0, vx: 0, vy: 0, vz: 0, yaw: yawTo(-x, -z), pitch: 0, down: false, hp: P.st.maxhp, inv: 0, prot: PROT, own: [true, true, false, false, false, false], w: 1, next: 1, prev: 0, sw: 0, cd: 0, altCd: 0, charge: 0, over: 0, dashC: P.st.dashN, hurtT: 0, tilt: 0 }); P.ammo = WEAPONS.map(w => w.start ?? Infinity); P.ammo[1] = P.maxAmmo(1); disp = S.shots; sinD = 0; }
  /* vuelve lejos de los demás y, si se puede, donde no lo vean */
  function renace() {
    const L = [...Net.peers.values()].filter(q => q.seen && !q.down); let b = null, bs = -1e9; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = i % 2 ? 24.5 : 30, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!World.free(x, z)) continue; const v = Math.min(60, ...L.map(q => Math.hypot(q.x - x, q.z - z) - (World.los(q.x, q.y + 1.6, q.z, x, 1.4, z) ? 14 : 0))) + rnd(8); if (v > bs) { bs = v; b = [x, z]; } }
    aparece(...(b || [0, 28])); FX.ring(P.x, .3, P.z, .5, 16, .5, LILA, 2.5); Snd.play('arm'); UI.msg('DE VUELTA', '', 'syn', .9);
  }

  /* ---------- los rivales entran en la lista de enemigos: así sirven todas las armas y la ayuda del celular ---------- */
  function rivales() {
    for (let i = E.length - 1; i >= 0; i--) if (!Net.peers.has(E[i].riv)) { E[i].dead = true; E.splice(i, 1); }
    for (const q of Net.peers.values()) {
      let e = E.find(o => o.riv === q.id); if (!e) { e = { k: 'rival', riv: q.id, r: .45, h: 1.8, hp: 100, hpm: 100, t: 0, hs: [], burn: 0, chill: 0, stun: 0, link: 0, flash: 0, bT: -9 }; e.aim = () => [e.x, e.y + 1.15, e.z]; E.push(e); }
      e.q = q; e.x = q.x; e.y = q.y; e.z = q.z; e.hp = q.hp; e.born = q.seen && !q.down && pelea() ? 0 : 1; e.kx = e.kz = e.stun = 0; e.hs = [[q.x, q.y + 1.78, q.z, .25, 1], [q.x, q.y + 1.22, q.z, .42], [q.x, q.y + .55, q.z, .34]];
    }
  }
  /* mis disparos: se juntan y salen con el siguiente paquete */
  const suma = id => { let g = golpes.get(id); if (!g) golpes.set(id, g = { d: 0, w: 0, b: 0, x: 0, z: 0 }); return g; };
  M.pega = (e, d, o) => {
    const q = e.q, gun = o.src === 'gun', boom = o.src === 'boom', x = o.x ?? e.x, y = o.y ?? e.y + 1.2, z = o.z ?? e.z; if (!pelea()) return 0;
    if (q.prot || q.dash) { if (!o.quiet && S.t - (e.nT || 0) > .3) { e.nT = S.t; FX.num(x, y, z, q.prot ? 'PROTEGIDO' : 'ESQUIVÓ', 'blk'); } if (gun) { S.hit = .12; S.hitK = 3; } return 0; }
    const id = WEAPONS[P.w].id, orbe = gun && o.dx === 0 && o.dy === 0 && o.dz === 0; d *= orbe ? .2 : gun ? K[id] : boom ? .42 : .32; if (gun && o.weak) d *= 1.5; if (P.over > 0) d *= 1.35;
    if (boom) { if (S.t - e.bT < .35) d *= .4; else e.bT = S.t; } d = Math.min(d, boom ? 48 : id === 'lanza' ? 125 : 62); /* varias explosiones seguidas no suman completas */
    if (gun && id === 'rompeolas') { if (e.rT !== S.t) { e.rT = S.t; e.rS = 0; } d = Math.min(d, 78 - e.rS); if (d <= 0) return 0; e.rS += d; } /* el doble cañón no tumba de un solo tiro */
    const g = suma(q.id); g.d += d; if (o.weak) g.w = 1; if (boom) g.b = 1; S.dmgOut += d; if (P.over <= 0) P.ult = Math.min(1, P.ult + d / 480); q.pin = S.t;
    if (gun) { S.hit = .14; S.hitK = o.weak ? 1 : 0; Snd.play(o.weak ? 'crit' : 'hit', null, .55, .035); }
    if (!o.quiet) { if (e.num && e.num.t < .13 && FX.nums.includes(e.num)) { e.num.v += d; e.num.t = Math.min(e.num.t, .02); if (o.weak) e.num.cls = 'wk'; } else { FX.num(x, y, z, d, o.weak ? 'wk' : ''); e.num = FX.nums[FX.nums.length - 1]; } } return d;
  };
  M.empuja = (e, x, z) => { if (!pelea() || e.q.prot || e.q.dash) return; const g = suma(e.riv); g.x += x; g.z += z; };
  M.vacia = () => { for (const [id, g] of golpes) Net.ev(['dg', id, +g.d.toFixed(1), g.w, g.b, +g.x.toFixed(1), +g.z.toFixed(1)]); golpes.clear(); };

  /* ---------- lo que llega de los demás ---------- */
  M.recibeGolpe = (de, d, w, b, x, z) => {
    if (!pelea() || S.mode !== 'play' || P.down || P.prot > 0 || P.inv > 0) return; const q = Net.peers.get(de); if (!q) return; d = clamp(d, 0, 300); P.hp -= d; S.dmgIn += d; sinD = 0; P.hurtT = Math.min(1, .35 + d / 45); FX.shake(.1 + d / 110); Snd.play('hurt', null, .7, .1); if (b) pushP(clamp(x, -14, 14), d > 14 ? 5 : 0, clamp(z, -14, 14));
    const n = S.inds.find(i => i.de === de); if (n) Object.assign(n, { x: q.x, z: q.z, t: 1.1 }); else S.inds.push({ x: q.x, z: q.z, t: 1.1, de }); if (P.hp > 0) return;
    P.down = true; P.hp = P.over = P.charge = P.zoom = 0; vuelve = T_CAIDO; asesino = de; Snd.play('dead'); FX.shake(.7); UI.msg('TE ELIMINÓ ' + MAY(de), `Le quedaban ${Math.max(1, q.hp)} de vida`, 'boss', 2); Net.ev(['dm', de]); M.cae(Net.me, de);
  };
  M.cae = (v, k) => {
    if (fase === 3 || v === k) return; if (v !== Net.me && Net.peers.has(v)) Net.desarma(Net.peers.get(v)); avisos.push({ v, k, t: 5 }); if (avisos.length > 4) avisos.shift(); if (v === Net.me) racha = 0;
    if (k === Net.me) { racha++; S.kills++; S.top = Math.max(S.top, racha); if (!P.down) { heal(25); P.healT = .35; } giveAmmo(.12); Snd.play('kill', null, 1); Snd.play('ok', null, .7); UI.msg('ELIMINASTE A ' + MAY(v), racha > 1 ? `Llevas ${racha} seguidos` : '', 'syn', 1.4); if (racha >= 5) Logros.duelo('campeon'); }
    if (Net.guest) return; if (pts[k] !== undefined) pts[k]++; if (cai[v] !== undefined) cai[v]++; revisa(); estado();
  };
  M.toma = i => { const c = COSAS[i]; if (c) c.t = VUELVE(c); };
  M.recibe = a => { const f = clamp(a[1] | 0, 0, 3); t = +a[2] || 0; gana = clamp(a[3] | 0, -1, 3); solos = !!a[4]; for (let i = 0; i < 4; i++) { pts[i] = clamp(a[5 + i] | 0, 0, 99); cai[i] = clamp(a[9 + i] | 0, 0, 99); } if (f !== fase) cambia(f); };
  const estado = () => { env = .25; Net.ev(['du', fase, +t.toFixed(1), gana, solos ? 1 : 0, ...pts, ...cai]); };

  /* ---------- reloj y ganador (solo el anfitrión) ---------- */
  const lideres = () => { const L = ids(), m = Math.max(...L.map(i => pts[i])); return L.filter(i => pts[i] === m); };
  function termina(g) { gana = g; cambia(3); estado(); Net.flush(); }
  function revisa() { const L = lideres(); if (pts[L[0]] >= META || fase === 2 && L.length === 1) termina(L.length === 1 ? L[0] : -1); }
  function anfitrion(dt) {
    if (!Net.peers.size && fase < 3) { solos = true; return termina(Net.me); }
    if (t <= 0) { if (fase === 0) { t = T_JUEGO; cambia(1); estado(); } else if (fase === 1) { const L = lideres(); if (L.length === 1) return termina(L[0]); t = T_EXTRA; cambia(2); estado(); } else if (fase === 2) return termina(-1); }
    if ((env -= dt) <= 0) estado();
  }
  function cambia(f) {
    fase = f; if (f === 1) { UI.msg('¡A PELEAR!', 'Las armas buenas están en los círculos', 'arm', 2); Snd.play('wave'); Snd.int = 3; disp = S.shots; } else if (f === 2) { UI.msg('EMPATE', 'El próximo punto gana', 'boss', 2.6); Snd.play('roar', null, .6); }
    else if (f === 3) { finT = 3.4; golpes.clear(); Shots.length = 0; Snd.int = 1; const yo = gana === Net.me; Snd.play(yo ? 'clear' : 'dead'); UI.msg(gana < 0 ? 'EMPATE' : yo ? 'GANASTE' : 'GANÓ ' + MAY(gana), solos ? 'Los demás se fueron' : gana < 0 ? 'Nadie rompió el empate' : `${pts[gana]} puntos`, yo ? 'arm' : 'boss', 3.4); if (yo && !solos) Logros.duelo('duelo'); }
  }

  M.tick = dt => {
    rivales(); t = Math.max(0, t - dt); S.score = pts[Net.me]; for (const c of COSAS) c.t = Math.max(0, c.t - dt);
    if (fase === 0) disp = S.shots; if (P.prot > 0) { P.prot = S.shots !== disp || P.sing > 0 && P.sing > P.st.singCd - .1 ? 0 : P.prot - dt; } /* disparar quita la protección */
    if (P.down) { const q = Net.peers.get(asesino); if (q && q.seen) { P.yaw = turnTo(P.yaw, yawTo(q.x - P.x, q.z - P.z), 5 * dt); P.pitch = damp(P.pitch, clamp(Math.atan2(q.y + 1 - eyeY(), Math.hypot(q.x - P.x, q.z - P.z)), -1, 1), 5, dt); } if (fase < 3 && (vuelve -= dt) <= 0) renace(); }
    else if (pelea()) {
      sinD += dt; if (sinD > 5) heal(9 * dt);
      for (const h of Holes) if (!h.mine && P.dashT <= 0) { const x = h.x - P.x, z = h.z - P.z, l = Math.hypot(x, z) || 1; if (l < h.r && Math.abs(h.y - P.y - 1) < h.r) { const k = Math.min(l, 6 * dt * (1 - .4 * l / h.r)); P.x += x / l * k; P.z += z / l * k; } }
      COSAS.forEach((c, i) => { if (c.t > 0 || Math.hypot(P.x - c.x, P.z - c.z) > 1.6 || Math.abs(P.y - c.y) > 1.8) return; if (c.w < 0) { if (P.hp >= P.st.maxhp) return; heal(45); P.healT = .35; Snd.play('heal'); } else { const m = P.maxAmmo(c.w), ya = P.own[c.w]; if (ya && P.ammo[c.w] >= m) return; P.own[c.w] = true; P.ammo[c.w] = Math.min(m, (ya ? P.ammo[c.w] : 0) + DA[c.w]); Snd.play('arm'); if (!ya) setGun(c.w); } M.toma(i); Net.ev(['dt', i]); FX.ring(c.x, c.y + .3, c.z, .5, 9, .4, c.w < 0 ? COL.grn : WEAPONS[c.w].col, 2); });
    }
    /* quién se ve: los nombres no se muestran a través de las paredes */
    if ((mira -= dt) <= 0) { mira = .12; let v = false; for (const q of Net.peers.values()) { q.ve = q.seen && !q.down && (World.los(P.x, eyeY(), P.z, q.x, q.y + 1.7, q.z) || World.los(P.x, eyeY(), P.z, q.x, q.y + .9, q.z)); if (q.ve && Math.abs(angDiff(P.yaw, yawTo(q.x - P.x, q.z - P.z))) < .9) v = true; } noVe = v ? 0 : noVe + .12; }
    for (let i = avisos.length - 1; i >= 0; i--) if ((avisos[i].t -= dt) <= 0) avisos.splice(i, 1); const h = avisos.map(a => `<div><b style="color:${CSSJ[a.k]}">${esc(nom(a.k))}</b> eliminó a <b style="color:${CSSJ[a.v]}">${esc(nom(a.v))}</b></div>`).join(''); if (h !== feed) { feed = h; $('#feed').innerHTML = h; }
    if (fase === 3) { if ((finT -= dt) <= 0) { S.ovl = false; endGame(gana === Net.me); } return; } if (!Net.guest) anfitrion(dt);
  };
  M.fin = win => { const L = ids().filter(i => i !== gana).map(i => pts[i]); return { t: gana < 0 ? 'EMPATE' : win ? 'GANASTE' : 'GANÓ ' + nom(gana).toUpperCase(), s: solos ? 'Te quedaste sin rivales.' : gana < 0 ? 'Se acabó el tiempo y nadie rompió el empate.' : `${win ? 'Llegaste' : nom(gana) + ' llegó'} a ${pts[gana]} ${pts[gana] === 1 ? 'punto' : 'puntos'}. ${L.length > 1 ? 'El segundo quedó con' : win ? 'Tu rival quedó con' : 'Quedaste con'} ${Math.max(0, ...L)}.` }; };
  const orden = () => ids().sort((a, b) => pts[b] - pts[a] || cai[a] - cai[b]);
  M.datos = () => [['Puntos', pts[Net.me]], ['Veces que caíste', cai[Net.me]]];
  M.tablaFin = () => `<table><tr><th></th><th>Jugador</th><th class="r">Puntos</th><th class="r">Caídas</th><th class="r">Daño hecho</th></tr>${orden().map((i, n) => { const q = Net.peers.get(i); return `<tr><td>${n + 1}</td><td style="color:${CSSJ[i]}">${esc(Logros.nombre(nom(i), q ? q.prem : Logros.prem()))}</td><td class="r">${pts[i]}</td><td class="r">${cai[i]}</td><td class="r">${fmt(q ? q.dmg : S.dmgOut)}</td></tr>`; }).join('')}</table>`;

  /* ---------- marcadores ---------- */
  M.tabla = () => orden().map(i => { const q = Net.peers.get(i); return `<div style="--c:${CSSJ[i]}" class="${i === Net.me ? 'yo' : ''}${(q ? q.down : P.down) ? ' ko' : ''}"><b>${esc(nom(i))}${i === Net.me && CFG.name ? ' (tú)' : ''}</b><span>${pts[i]}</span></div>`; }).join('');
  M.regreso = () => P.down && fase < 3 ? { t: `Vuelves en ${Math.max(1, Math.ceil(vuelve))}`, a: 1 - vuelve / T_CAIDO } : null;
  M.hud = () => {
    const yo = pts[Net.me], o = [...Net.peers.keys()].sort((a, b) => pts[b] - pts[a])[0], r = o === undefined ? 0 : pts[o], s = Math.ceil(t);
    return { t: fase === 0 ? `EMPIEZA EN ${Math.max(1, Math.min(3, s))}` : fase === 3 ? 'SE ACABÓ' : fase === 2 ? `EMPATE, ${s}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, s: fase === 2 ? 'El próximo punto gana' : !yo && !r ? `Gana quien llegue primero a ${META}` : yo > r ? `Vas ganando ${yo} a ${r}` : yo === r ? `Van empatados a ${yo}` : `${esc(nom(o))} va ganando ${r} a ${yo}`, a: yo / META, v: -1 };
  };
  M.letras = (c, W, H) => {
    const chico = H < 480 ? .82 : 1; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000b'; c.lineJoin = 'round';
    for (const o of COSAS) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (o.t > 0 || d > 18 || d < 2.5) continue; const p = R.project(o.x, o.y + 2.1, o.z); if (!p || p.w < .5 || p.x < 0 || p.x > W || !World.los(P.x, eyeY(), P.z, o.x, o.y + 1.3, o.z)) continue; const col = o.w < 0 ? '#54f08a' : '#f4efe6', n = o.w < 0 ? 'Vida' : WEAPONS[o.w].n; c.globalAlpha = clamp((18 - d) / 5, 0, .9); c.font = `600 ${clamp(19 - d * .3, 12, 17) * chico}px Bahnschrift,"Segoe UI",sans-serif`; c.fillStyle = col; c.strokeText(n, p.x, p.y); c.fillText(n, p.x, p.y); } c.globalAlpha = 1;
    let cerca = null; for (const q of Net.peers.values()) {
      if (!q.seen || q.down) continue; const d = Math.hypot(q.x - P.x, q.z - P.z); if (!cerca || d < cerca.d) cerca = { q, d }; if (!q.ve) continue; const p = R.project(q.x, q.y + 2.2, q.z); if (!p || p.w < .3) continue;
      c.font = `600 ${clamp(18 - d * .12, 12, 17) * chico}px Bahnschrift,"Segoe UI",sans-serif`; c.fillStyle = CSSJ[q.id]; const n = Logros.nombre(q.n, q.prem) + (q.prot ? ', protegido' : ''); c.strokeText(n, p.x, p.y - 8); c.fillText(n, p.x, p.y - 8); if (S.t - (q.pin || -9) < 4) { c.fillStyle = '#000a'; c.fillRect(p.x - 23, p.y - 3, 46, 5); c.fillStyle = CSSJ[q.id]; c.fillRect(p.x - 22, p.y - 2, 44 * clamp(q.hp / q.mhp, 0, 1), 3); } /* la vida solo se ve después de pegarle */
    }
    /* si lleva rato sin ver a nadie, una flecha señala al rival más cercano */
    if (cerca && noVe > 5 && !P.down && pelea()) { const q = cerca.q, a = angDiff(P.yaw, yawTo(q.x - P.x, q.z - P.z)), r = Math.min(W, H) * .33, x = W / 2 - Math.sin(a) * r, y = H / 2 - Math.cos(a) * r; c.save(); c.globalAlpha = Math.min(.85, (noVe - 5) * .8); c.translate(x, y); c.rotate(-a); c.fillStyle = CSSJ[q.id]; c.beginPath(); c.moveTo(0, -12); c.lineTo(10, 7); c.lineTo(0, 2); c.lineTo(-10, 7); c.fill(); c.restore(); }
  };

  /* ---------- misiles de los demás: persiguen a quien toca, no a quien los lanzó ---------- */
  const yoB = { dead: false, born: 0, hs: [], aim: () => [P.x, P.y + 1.1, P.z] };
  M.persigue = s => { let b = P.down ? null : yoB, bd = b ? hypot3(P.x - s.x, P.y + 1.1 - s.y, P.z - s.z) : 1e9; for (const e of E) if (alive(e) && e.riv !== s.de) { const d = hypot3(e.x - s.x, e.y + 1.1 - s.y, e.z - s.z); if (d < bd) { bd = d; b = e; } } return b; };
  /* a dónde conviene ir: lo usa el robot de pruebas */
  M.meta = () => { const d = q => Math.hypot(q.x - P.x, q.z - P.z), L = COSAS.filter(c => c.t <= 0 && !c.y && (c.w < 0 ? P.hp < 45 : !P.own.some((o, i) => o && i > 1))).sort((a, b) => d(a) - d(b))[0]; if (L) return { x: L.x, z: L.z, r: .8 }; const q = [...Net.peers.values()].filter(o => o.seen && !o.down).sort((a, b) => d(a) - d(b))[0]; return q ? { x: q.x, z: q.z, r: q.ve ? 11 : 1 } : null; };

  M.draw = tt => {
    const G = R.mesh; for (const c of COSAS) {
      const on = c.t <= 0, col = c.w < 0 ? COL.grn : WEAPONS[c.w].col, k = on ? 1 : .2, y = c.y + 1.25 + Math.sin(tt * 2.2 + c.x) * .1; R.layer(0); R.mat(2, .7); R.put(G.hex, FR.I, c.x, c.y + .07, c.z, 2.3, .14, 2.3, [.12, .12, .15], 0); R.layer(1); R.mat(7); R.put(G.ring, FR.I, c.x, c.y + .17, c.z, 1, 1, 1, col, 1.5 * k); R.layer(0);
      if (!on) { const u = 1 - c.t / VUELVE(c); R.layer(1); R.put(G.disc, FR.I, c.x, c.y + .16, c.z, u, 1, u, col, .2); R.layer(0); continue; }
      R.light(c.x, c.y + 1.6, c.z, 7, col[0] * 3, col[1] * 3, col[2] * 3); const F = FR.make(null, c.x, y, c.z, 0, tt * 1.5, 0);
      if (c.w < 0) { R.mat(3); R.put(G.box, F, 0, 0, 0, .7, .22, .22, col, 2); R.put(G.box, F, 0, 0, 0, .22, .7, .22, col, 2); }
      else { const l = c.w === 5 ? 1.2 : .8, a = c.w === 3 ? .34 : .16; R.mat(2, .7); R.put(G.box, F, 0, 0, .1, .2, .3, .8, [.11, .11, .13], 0); R.put(G.box, F, 0, -.22, .3, .12, .3, .16, [.1, .1, .12], 0); R.put(G.oct, F, 0, .04, -.3 - l / 2, a, l, a, [.34, .35, .39], 0, -Math.PI / 2); R.mat(3); for (const s of [-.11, .11]) R.put(G.box, F, s, .02, .1, .02, .1, .6, col, 2.6); R.put(G.oct, F, 0, .04, -.3 - l, a * 1.15, .05, a * 1.15, col, 2.2, -Math.PI / 2); }
    }
    R.layer(0); R.mat(0);
  };
  return M;
})();
MISIONES.duelo = Duelo;
