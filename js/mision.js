'use strict';
/* La Fundición: encender tres válvulas y defender el núcleo mientras carga.
   Quien crea la sala lleva el avance, los enemigos y la vida del núcleo; los demás reciben el estado cuatro veces por segundo. */
/* piezas que comparten todas las misiones: marcador que apunta a un lugar y barrida de enemigos */
const marcaMis = (c, W, H) => { const chico = H < 480 ? .8 : 1; return (x, y, z, t, col) => {
      const p = R.project(x, y, z), d = Math.round(Math.hypot(x - P.x, z - P.z)); if (d < 6) return; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#000c'; c.fillStyle = col; let X, Y;
      if (p && p.w > .3 && p.x > 50 && p.x < W - 50 && p.y > 0 && p.y < H - 40) { X = p.x; Y = Math.max(p.y, H * (Mision.techo || .15)); if (UI.hablando() && Math.abs(X - W / 2) < W * .32) Y = Math.max(Y, H * .23 + 105 * chico); }
      else { const a = angDiff(P.yaw, yawTo(x - P.x, z - P.z)); X = W / 2 - Math.sin(a) * W * .37; Y = H / 2 - Math.cos(a) * H * .27; c.save(); c.translate(X, Y); c.rotate(-a); c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 5); c.lineTo(-9, 5); c.fill(); c.restore(); Y += 24; }
      c.font = `600 ${16 * chico}px Bahnschrift,"Segoe UI",sans-serif`; c.strokeText(`${t}, ${d} m`, X, Y); c.fillText(`${t}, ${d} m`, X, Y);
}; };
const limpiaMis = () => { for (const e of E.slice()) if (!e.dead && e.k !== 'caja') { e.minor = true; e.born = 0; if (!e.hs.length) sph(e); die(e, { src: 'boom' }); } };
const Fundicion = (() => {
  const M = { tema: { sun: [1.9, .8, .4], ambU: [.17, .1, .09], ambD: [.12, .045, .02], acc: [1, .3, .05], acc2: [1, .72, .3], fog: [.05, .016, .008], disk: [1, .36, .12], neb: [.42, .13, .06] } };
  const nuc = M.nuc = { id: 9, x: 0, y: .5, z: 0, vx: 0, vy: 0, vz: 0, down: false, hp: 1, mhp: 1 }, VAL = [{ x: -21, z: -11 }, { x: 21, z: -11 }, { x: 0, z: 24 }], calor = M.calor = [], RADIO = 5, T_VAL = 32, T_NUC = 140, VIDA = 1100;
  /* un renglón por tramo: nivel (hace de oleada para vida y daño), tope de enemigos, segundos entre grupos y quiénes salen */
  const TRAMO = [
    { w: 3, cap: 4, cada: 6, k: { rastrero: 6, dron: 3 } }, { w: 4, cap: 5, cada: 5.6, k: { rastrero: 5, dron: 3, centinela: 3, bola: 1.5 } }, { w: 5, cap: 6, cada: 5.2, k: { rastrero: 5, dron: 3, centinela: 3, bola: 2, mortero: 1 } },
    { w: 7, cap: 7, cada: 4.8, k: { rastrero: 6, dron: 3, centinela: 3, bola: 2.5, mortero: 1 } }, { w: 9 }
  ];
  const LAVA = [1, .3, .03], ORO = [1, .62, .16], ROJO = [1, .07, .01];
  let prog, tramo, carga, spT, calT, env, brutos, golpeT, aviso, giro, sucio;
  M.foco = nuc; M.peso = () => 1; M.cargado = () => false; M.hecho = 'Válvula encendida'; M.saludo = ['LA FUNDICIÓN', 'Cuidado con el piso: avisa en naranja y luego quema'];
  M.on = () => S.mis === 'fundicion'; M.dbg = () => ({ tramo, prog: prog.map(v => +v.toFixed(2)), carga: +carga.toFixed(2), hp: Math.round(nuc.hp), calor: calor.length });
  M.limpio = () => !sucio; /* el núcleo nunca bajó de la mitad */
  const jefe = () => E.find(e => e.k === 'fundidor'), r2f = v => +v.toFixed(2);
  const lit = () => prog.filter(v => v >= 1).length, defiende = () => M.on() && tramo === 3;

  M.inicia = () => {
    prog = [0, 0, 0]; tramo = 0; carga = 0; spT = 0; calT = 7; env = 0; brutos = 0; golpeT = 0; aviso = 0; sucio = false; M.hpJefe = 1; giro = [0, 0, 0]; calor.length = 0; nuc.mhp = nuc.hp = VIDA; S.wave = TRAMO[0].w; S.pt = 3.2;
    P.own = [true, true, true, false, false, false]; P.ammo[1] = P.maxAmmo(1); P.ammo[2] = P.maxAmmo(2); P.y = .5; P.z = 9 + (Net.me > 1 ? 2 : 0);
  };

  /* ---------- el núcleo como blanco ---------- */
  M.blanco = e => { if (!defiende() || S.phase !== 'fight') return null; if (e.nuc === undefined) e.nuc = e.k === 'bruto' || Math.random() < .68; return e.nuc ? nuc : null; };
  M.golpe = d => { if (Net.guest || !defiende() || S.phase !== 'fight') return; nuc.hp = Math.max(0, nuc.hp - d * DIFF[S.diff].dmg); golpeT = .5; };
  M.choca = s => defiende() && Math.hypot(s.x - nuc.x, s.z - nuc.z) < 1.25 && s.y < 4.4;
  M.onda = (x, y, z, r, dmg) => { if (!defiende()) return; const d = Math.max(0, Math.hypot(x - nuc.x, z - nuc.z) - 1.1); if (d < r && y < 6) M.golpe(dmg * (1 - .5 * d / r)); };

  /* ---------- piso ardiente: avisa en naranja y luego quema a quien esté encima, enemigos incluidos ---------- */
  M.calienta = (x, z, r, w, b) => { calor.push({ x, z, r, w, b, W: w, B: b, y: World.ground(x, z, .7), tk: 0 }); Snd.play('lock', { x, z }, .35); };
  M.pon = (...a) => { a = a.map(r2f); Net.ev(['fz', ...a]); M.calienta(...a); };
  /* la armadura de El Fundidor cede: el piso que lo ablandó se apaga */
  M.ablanda = (x, z) => { for (const c of calor) if (Math.hypot(c.x - x, c.z - z) < c.r + 1.5) c.b = Math.min(c.b, .3); FX.boom(x, 3, z, 6, ORO); R.pulse(x, z, 2, 26); FX.shake(.5); Snd.play('roar', { x, z }, .8); UI.msg('¡ARMADURA BLANDA!', (Net.on ? 'Denle' : 'Dale') + ' al horno del pecho', 'syn', 1.7); drop('ammo', x + rnd(-3, 3), 3, z + rnd(-3, 3), .14); drop('hp', x + rnd(-3, 3), 3, z + rnd(-3, 3), 12); };
  function calienta() {
    if (tramo === 4) { const b = jefe(); if (b && calor.length < 5) { const q = Net.who(b.va) || P; M.pon(clamp(q.x + q.vx * .4, -20, 20), clamp(q.z + q.vz * .4, -20, 20), 3.8, 1.6, 6.5); } calT = 4.4; return; }
    const n = tramo + (S.diff ? 1 : 0), L = Net.vivos(), pon = (x, z, r) => { const l = Math.hypot(x, z); if (l > 32) { x *= 32 / l; z *= 32 / l; } M.pon(x, z, r, 1.7, 2.4 + tramo * .3); };
    const q = pick(L) || P; pon(q.x + q.vx * .5, q.z + q.vz * .5, tramo < 3 ? 2.9 : 3.8); if (n > 0) { const e = E.filter(o => !o.dead && !FOES[o.k].fly); const o = e.length ? pick(e) : null; if (o) pon(o.x + o.vx, o.z + o.vz, tramo < 3 ? 3.4 : 4.4); } if (n > 2) { const g = rnd(TAU), r = rnd(6, 15); pon(Math.cos(g) * r, Math.sin(g) * r, 4.4); }
    calT = Math.max(4, 7 - tramo * .7 - S.diff * .5);
  }
  function quema(dt) {
    for (let i = calor.length - 1; i >= 0; i--) {
      const c = calor[i]; if (c.w > 0) { c.w -= dt; if (c.w <= 0) { Snd.play('boom', c, .4); FX.ring(c.x, c.y + .1, c.z, 1, c.r * 3, .3, LAVA, 2); R.pulse(c.x, c.z, .5, 14); } continue; }
      c.b -= dt; if (c.b <= 0) { calor.splice(i, 1); continue; } for (let k = 0; k < 2; k++) if (Math.random() < .7) { const g = rnd(TAU), r = Math.sqrt(Math.random()) * c.r; FX.p(c.x + Math.cos(g) * r, c.y + .1, c.z + Math.sin(g) * r, rnd(-.5, .5), rnd(2, 5), rnd(-.5, .5), rnd(.35, .7), rnd(.1, .22), LAVA, 2.4); }
      const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < c.r && P.y < c.y + .35 && P.y < 1) hurtP(5, c.x, c.z);
      if ((c.tk -= dt) <= 0) { c.tk = .35; if (!Net.guest) for (const e of E.slice()) if (alive(e) && !e.boss && !FOES[e.k].fly && e.y < 1.2 && Math.hypot(e.x - c.x, e.z - c.z) < c.r) hurt(e, 14 + e.hpm * .1, { src: 'burn' }); }
    }
  }

  /* ---------- avance (solo quien simula la partida) ---------- */
  function sale() {
    const T = TRAMO[tramo], cap = (T.cap + (tramo === 3 ? carga * 2 : 0)) * (1 + .4 * (Net.n - 1)) * (S.diff ? 1.15 : 1); if (E.length >= cap) return;
    const def = tramo === 3, g = rnd(TAU), c = def ? [Math.cos(g) * 27, Math.sin(g) * 27] : Net.spot(13), n = Math.min(Math.ceil(cap - E.length), Math.floor(rnd(1.5, 3.1)));
    const nace = k => { let x, z, i = 0; do { x = c[0] + rnd(-4, 4); z = c[1] + rnd(-4, 4); } while (!World.free(x, z) && ++i < 10); if (!World.free(x, z)) [x, z] = World.spot(Math.random, P.x, P.z, 11); spawnFoe(k, x, z); };
    if (def && carga > .3 * (brutos + 1) && brutos < 2) { brutos++; nace('bruto'); }
    const K = Object.keys(T.k), s = K.reduce((a, k) => a + T.k[k], 0); for (let i = 0; i < n; i++) { let r = Math.random() * s, k = K[0]; for (const q of K) { r -= T.k[q]; if (r <= 0) { k = q; break; } } nace(k); }
  }
  const estado = () => Net.ev(['mi', tramo, ...prog.map(v => +v.toFixed(3)), Math.ceil(nuc.hp), +carga.toFixed(3), S.wave]);
  M.recibe = a => { tramo = clamp(a[1] | 0, 0, 4); for (let i = 0; i < 3; i++) prog[i] = clamp(+a[2 + i] || 0, 0, 1); const h = +a[5] || 0; if (h < nuc.hp) golpeT = .5; nuc.hp = h; carga = clamp(+a[6] || 0, 0, 1); S.wave = clamp(a[7] | 0, 1, 20); };
  function acaba(i) { estado(); Net.ev(['mt', i]); limpiaMis(); M.tramoFx(i); }
  function pierde() { Net.ev(['mp']); Net.flush(); M.cayo(); }

  M.tick = dt => {
    quema(dt); golpeT = Math.max(0, golpeT - dt); if (nuc.hp < nuc.mhp / 2) sucio = true; const j = jefe(); if (j) M.hpJefe = j.hp / j.hpm; const l = Math.hypot(P.x, P.z); if (l < 1.75 && P.y < 4) { const k = 1.75 / (l || 1); P.x = (P.x || .01) * k; P.z *= k; }
    if (defiende() && S.phase === 'fight') { const f = nuc.hp / nuc.mhp; if (f < (aviso ? .25 : .5) && aviso < 2) { aviso++; UI.msg('EL NÚCLEO ESTÁ DÉBIL', 'Quítale los enemigos de encima', 'boss', 2); Snd.play('lock'); } }
    if (Net.guest) return; if (Net.on && !Net.vivos().length) { Net.fin('over'); return gameOver(); }
    env -= dt; if (env <= 0) { env = .25; if (Net.on) estado(); }
    if (S.phase === 'inter') { S.pt -= dt; if (S.pt <= 0) { Net.ev(['mf', tramo]); M.arranca(tramo); } return; }
    if (S.phase === 'clear') { S.pt -= dt; if (S.pt > 0) return; S.sweep = false; if (tramo === 4) { Net.fin('win'); return endGame(true); } S.picks = tramo === 2 ? 2 : 1; tramo++; S.wave = TRAMO[tramo].w; estado(); return Net.on ? Net.ofrece() : offer(); }
    if (S.phase !== 'fight') return;
    if (tramo === 4) { if ((calT -= dt) <= 0) calienta(); if (!jefe() && !Dying.some(d => d.e.k === 'fundidor')) acaba(4); return; }
    if ((spT -= dt) <= 0) { sale(); spT = TRAMO[tramo].cada * rnd(.8, 1.2) / (1 + .4 * (Net.n - 1)); } if ((calT -= dt) <= 0) calienta();
    if (tramo < 3) for (let i = 0; i < 3; i++) { if (prog[i] >= 1) continue; const v = VAL[i], n = Net.vivos().filter(q => Math.hypot(q.x - v.x, q.z - v.z) < RADIO && q.y < 4).length; prog[i] = clamp(prog[i] + (n ? (1 + .5 * (n - 1)) / T_VAL : -.008) * dt, 0, 1); if (prog[i] >= 1) return acaba(i); }
    else { S.wave = 7 + Math.floor(carga * 1.99); if (nuc.hp <= 0) return pierde(); carga = Math.min(1, carga + dt / T_NUC); if (carga >= 1) return acaba(3); }
  };
  /* lo que ven todos al empezar y al terminar cada tramo */
  M.arranca = i => { tramo = i; S.phase = 'fight'; S.sweep = false; spT = 0; calT = Math.max(calT, 5); Snd.boss = false; Snd.int = i ? 3 : 2; if (i === 4) { calT = 3; Snd.boss = true; Snd.int = 3; Snd.play('roar'); UI.msg(FOES.fundidor.n, FOES.fundidor.sub, 'boss', 3.8); FX.shake(.6); if (!Net.guest) { World.load('horno'); spawnFoe('fundidor', 0, -13); } return; } Snd.play('wave'); if (i === 3) UI.msg('DEFIENDE EL NÚCLEO', 'Los enemigos van por él mientras carga', 'arm', 3.4); else UI.msg(['ENCIENDE LAS VÁLVULAS', 'FALTAN DOS VÁLVULAS', 'FALTA UNA VÁLVULA'][i], i ? 'Quédate en el círculo hasta que se llene' : 'Sigue la luz azul y quédate en el círculo', 'arm', 3.4); };
  M.tramoFx = i => {
    if (i < 3) prog[i] = 1; else carga = 1; S.phase = 'clear'; S.pt = i === 4 ? 1.5 : i === 3 ? 3 : 2; Snd.boss = false; S.sweep = true; Snd.int = 1; Snd.play('clear'); Shots.length = Zones.length = calor.length = 0; if (P.down) Net.revive(.5); else heal(25); const v = i < 3 ? VAL[i] : nuc; FX.boom(v.x, 2.5, v.z, i < 3 ? 6 : 12, ORO); FX.ring(v.x, 1, v.z, 1, 46, .8, ORO, 2.4); R.pulse(v.x, v.z, 2, 30);
    if (i < 3) { S.score += 2000; UI.msg('VÁLVULA ENCENDIDA', 'El vapor barrió a los enemigos', '', 2); } else if (i === 4) { S.score += 8000; UI.msg('LA FUNDICIÓN ES ' + (Net.on ? 'DE USTEDES' : 'TUYA'), 'El Fundidor cayó', 'arm', 2.4); } else { S.score += 5000; UI.msg('NÚCLEO ENCENDIDO', 'Algo enorme se despertó con el calor', 'arm', 3); }
  };
  M.cayo = () => { nuc.hp = 0; FX.boom(0, 2.5, 0, 14, LAVA); gameOver('EL NÚCLEO CAYÓ'); S.pt = 3.4; };
  /* después de elegir mejora */
  M.sigue = () => { S.phase = 'inter'; S.pt = tramo === 4 ? 3 : 2.2; giveAmmo(tramo === 4 ? .5 : .2); if (tramo === 4) { heal(P.st.maxhp * .5); World.load('horno'); Snd.play('charge'); } };
  M.fin = win => ({ t: win ? Net.on ? 'LO LOGRARON' : 'LO LOGRASTE' : 'FIN DE LA MISIÓN', s: win ? 'El Fundidor cayó y La Fundición volvió a encenderse.' : nuc.hp <= 0 ? `El núcleo cayó cuando iba en ${Math.floor(carga * 100)} %.` : tramo === 4 ? `El Fundidor aguantó con ${Math.ceil(100 * (M.hpJefe || 1))} % de vida.` : tramo === 3 ? `Cayeron defendiendo el núcleo, que iba en ${Math.floor(carga * 100)} %.`.replace('Cayeron', Net.on ? 'Cayeron' : 'Caíste') : `${Net.on ? 'Encendieron' : 'Encendiste'} ${lit()} de 3 válvulas.` });
  function cebo() { const b = jefe(); if (!b) return null; if (b.sof > 0) return { x: b.x, z: b.z, r: 11 }; const c = calor.filter(q => q.w > 0 || q.b > 1).sort((a, c) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(c.x - P.x, c.z - P.z))[0]; if (!c) return { x: b.x, z: b.z, r: 13 }; const l = Math.hypot(c.x - b.x, c.z - b.z) || 1, k = c.r + 3; return { x: c.x + (c.x - b.x) / l * k, z: c.z + (c.z - b.z) / l * k, r: 1 }; }
  /* a dónde conviene ir: lo usa el robot de pruebas */
  M.meta = () => tramo === 4 ? cebo() : tramo === 3 ? { x: nuc.x, z: nuc.z, r: 9 } : VAL.map((v, i) => ({ ...v, r: 3.6, p: prog[i], d: Math.hypot(v.x - P.x, v.z - P.z) })).filter(v => v.p < 1).sort((a, b) => b.p - a.p || a.d - b.d)[0];

  /* ---------- marcadores ---------- */
  M.hud = () => {
    if (tramo === 4) return { t: S.phase === 'espera' ? 'ESPERANDO A LOS DEMÁS' : 'EL FUNDIDOR', s: S.phase === 'espera' ? `Quedan ${Math.ceil(Net.pkT)} segundos para elegir` : S.phase === 'inter' ? 'Se está acercando' : 'Cayó', a: 1, v: -1 };
    const n = lit(), def = tramo === 3, v = VAL.findIndex((q, i) => prog[i] < 1 && Math.hypot(P.x - q.x, P.z - q.z) < RADIO && P.y < 4);
    return { t: S.phase === 'espera' ? 'ESPERANDO A LOS DEMÁS' : S.phase === 'inter' ? 'PREPÁRATE' : def ? 'DEFIENDE EL NÚCLEO' : 'ENCIENDE LAS VÁLVULAS', s: S.phase === 'espera' ? `Quedan ${Math.ceil(Net.pkT)} segundos para elegir` : def ? `Carga ${Math.floor(carga * 100)} %` : v >= 0 ? `Encendiendo, ${Math.floor(prog[v] * 100)} %` : `${n} de 3 encendidas`, a: def ? carga : v >= 0 ? prog[v] : n / 3, v: def ? nuc.hp / nuc.mhp : -1, g: golpeT > 0 };
  };
  M.letras = (c, W, H) => {
    if (P.down) return; const chico = H < 480 ? .8 : 1, marca = marcaMis(c, W, H);
    if (tramo === 4) {
      const b = jefe(); if (!b || b.born > 0) return; const so = b.sof > 0, w = 92 * chico, p = R.project(b.x, 7, b.z); if (UI.hablando()) return; marca(b.x, 7.4, b.z, b.va === Net.me ? 'Va por ti' : 'Va por ' + (Net.peers.get(b.va) || { n: 'otro' }).n, b.va === Net.me ? '#ff6a5d' : '#d8d3c9');
      if (p && p.w > .3 && p.x > 50 && p.x < W - 50) { const y = clamp(p.y + 12, H * .19, H - 60); c.fillStyle = '#000a'; c.fillRect(p.x - w / 2 - 1, y - 1, w + 2, 9); c.fillStyle = so ? '#fff0c2' : '#ff7a1a'; c.fillRect(p.x - w / 2, y, w * (so ? clamp(b.sof / 9, 0, 1) : b.heat), 7); c.font = `600 ${14 * chico}px Bahnschrift,"Segoe UI",sans-serif`; const t = so ? '¡Blando! Al pecho' : 'Armadura fría'; c.fillStyle = so ? '#fff0c2' : '#c9c4ba'; c.strokeText(t, p.x, y + 24); c.fillText(t, p.x, y + 24); } return;
    }
    if (tramo < 3) VAL.forEach((v, i) => { if (prog[i] < 1) marca(v.x, 5.4, v.z, 'Válvula', '#5cc8ff'); }); else if (S.phase !== 'clear') marca(0, 6.2, 0, golpeT > 0 ? 'Atacan el núcleo' : 'Núcleo', golpeT > 0 ? '#ff6a5d' : '#ffa63d');
  };

  /* ---------- dibujo ---------- */
  M.draw = t => {
    const K = R.mesh, D = [.1, .095, .1], G = [.2, .17, .15];
    /* cascadas de metal fundido alrededor de la plataforma */
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .52, F = FR.make(null, Math.cos(a) * 42, 0, Math.sin(a) * 42, 0, -a, 0); R.layer(0); R.mat(2, .5); R.put(K.box, F, 0, 17, 0, 5, 3, 7.5, D, 0); R.put(K.box, F, 3.5, 6, 0, 2, 26, 9, D, 0); R.mat(3); R.put(K.box, F, 0, -4, 0, .8, 40, 4.6, LAVA, 1.15); for (let k = 0; k < 4; k++) { const y = 15 - (t * 7 + k * 9 + i * 3) % 36; R.put(K.box, F, -.42, y, Math.sin(k * 5 + i) * 1.5, .1, 4, .9, ORO, 1.9); } }
    /* válvulas: la luz azul marca las que faltan */
    VAL.forEach((v, i) => {
      const on = prog[i] >= 1, u = prog[i], ya = !on && Math.hypot(P.x - v.x, P.z - v.z) < RADIO, c = on ? ORO : COL.cy, F = FR.make(null, v.x, 0, v.z, 0, Math.atan2(-v.x, -v.z), 0); giro[i] = u * 26;
      R.layer(0); R.mat(2, .7); R.put(K.oct, F, 0, 1.5, 0, 1.5, 3, 1.5, G, 0); R.put(K.hex, F, 0, 3.1, 0, 2.1, .35, 2.1, D, 0); for (const s of [-1, 1]) R.limb(K.oct, F, [s * .7, .4, 0], [s * 1.5, 3, -.5], .35, D); R.put(K.torus, F, 0, 1.9, .95, 1.7, 1.3, 1.7, [.5, .1, .05], 0, Math.PI / 2, 0, giro[i]); for (let k = 0; k < 3; k++) R.put(K.box, F, 0, 1.9, .95, 1.5, .11, .11, [.42, .09, .05], 0, 0, 0, giro[i] + k * TAU / 6);
      R.mat(3); R.put(K.ball, F, 0, 3.5, 0, .8, .8, .8, c, on ? 2.2 : 1 + .5 * Math.sin(t * 4)); R.seg(v.x, 3.5, v.z, v.x, on ? 34 : 26, v.z, on ? .5 : .24, 1, ...c, on ? .55 : .5); R.light(v.x, 3.6, v.z, 12, c[0] * 5, c[1] * 5, c[2] * 5);
      if (!on) { R.layer(1); R.mat(7); R.put(K.ring, FR.I, v.x, .1, v.z, RADIO, 1, RADIO, c, ya ? 1.8 : 1); if (u > 0) R.put(K.disc, FR.I, v.x, .08, v.z, RADIO * u, 1, RADIO * u, c, .28); } else R.seg(v.x, 3.5, v.z, 0, 2.8, 0, .14, 1, ...ORO, .7 + .25 * Math.sin(t * 6 + i));
    });
    /* núcleo */
    const e = tramo >= 3 ? .4 + carga * .6 : lit() / 3 * .35, f = nuc.hp / nuc.mhp, mal = golpeT > 0 && Math.sin(t * 40) > 0, c = mal ? COL.red : [1, .25 + .4 * f, .05 + .18 * f], r = 1.1 + e * 1.1 + Math.sin(t * 5) * .04;
    R.layer(0); R.mat(2, .7); R.put(K.hex, FR.I, 0, .85, 0, 3, .7, 3, G, 0); R.put(K.taper, FR.I, 0, 1.35, 0, 1.6, .5, 1.6, D, 0); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5; R.limb(K.box, FR.I, [Math.cos(a) * 1.35, .6, Math.sin(a) * 1.35], [Math.cos(a) * 1.55, 4, Math.sin(a) * 1.55], .24, D); }
    R.put(K.torus, FR.I, 0, 2.8, 0, 3, 1.4, 3, G, 0, t * (.4 + e), 0, .4); R.put(K.torus, FR.I, 0, 2.8, 0, 2.6, 1.2, 2.6, D, 0, .8, 0, t * (.6 + e * 1.4)); if (nuc.hp > 0) { R.mat(3); R.put(K.ball, FR.I, 0, 2.8, 0, r, r, r, c, .35 + e * 1.8); R.light(0, 3, 0, 9 + e * 9, c[0] * (2 + e * 7), c[1] * (2 + e * 7), c[2] * (2 + e * 7)); if (tramo >= 3) R.seg(0, 2.8, 0, 0, 3 + carga * 30, 0, .2 + carga * .5, 1, ...c, .7); }
    /* camino de la embestida */
    const b = jefe(); if (b && b.st === 'embiste' && b.at < .95) { const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), k = .5 + b.at; for (const s of [-1.7, 1.7]) R.seg(b.x - fz * s, .18, b.z + fx * s, b.x - fz * s + fx * 23, .18, b.z + fx * s + fz * 23, .16, 1, 1, .12, .03, 1.6 * k); }
    /* piso ardiente */
    R.layer(1); R.mat(7); for (const z of calor) { const y = z.y + .09; if (z.w > 0) { const u = 1 - z.w / z.W; R.put(K.ring, FR.I, z.x, y, z.z, z.r, 1, z.r, COL.amb, 1.5 + Math.sin(t * 22) * .6); R.put(K.disc, FR.I, z.x, y - .01, z.z, z.r * u, 1, z.r * u, COL.amb, .32); } else { const k = Math.min(1, z.b * 2); R.put(K.disc, FR.I, z.x, y, z.z, z.r, 1, z.r, ROJO, (.5 + .1 * Math.sin(t * 13 + z.x)) * k); R.put(K.ring, FR.I, z.x, y + .01, z.z, z.r, 1, z.r, ROJO, 1.6 * k); R.light(z.x, 1.4, z.z, z.r * 2.2, 3 * k, .35 * k, .04 * k); } }
    R.layer(0); R.mat(0);
  };
  return M;
})();
/* la misión que se está jugando: el resto del juego solo habla con esta */
let Mision = Fundicion;
