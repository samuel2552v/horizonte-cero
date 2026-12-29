'use strict';
/* El Asalto: abrir tres cajas fuertes a bala, llevar cada núcleo al montacargas y escapar con el botín contra el reloj.
   Quien crea la sala decide quién lleva cada cosa, abre las puertas y cuenta el tiempo; los demás reciben el estado cuatro veces por segundo. */
FOES.caja = { n: 'Caja fuerte', hp: 3500, r: 1, h: 5.4, spd: 0, sc: 0, cost: 99, w: 999, wt: 0, dmg: 0, c: [.2, .21, .23], eye: COL.yel };
const Asalto = (() => {
  const ORO = [1, .72, .2], VERDE = [.15, 1, .6], ROJO = [1, .1, .06], RADIO = 4.2, T_PUERTA = 13, LISTA = 3, T_FUGA = () => [150, 135, 120][S.diff]; /* segundos para escapar */
  const ROBO = { sun: [1.2, 1.35, 1.25], ambU: [.1, .16, .16], ambD: [.06, .06, .05], acc: [1, .68, .16], acc2: [.15, .95, .65], fog: [.012, .024, .024], disk: [1, .74, .32], neb: [.1, .3, .27] };
  const FUGA = { sun: [1.7, .75, .6], ambU: [.17, .1, .1], ambD: [.1, .03, .03], acc: [1, .1, .06], acc2: [.15, 1, .6], fog: [.045, .01, .01], disk: [1, .34, .2], neb: [.4, .09, .09] };
  /* cajas: dónde está la puerta y hacia dónde mira */
  const CAJ = [{ x: 0, z: -25.2, yaw: Math.PI }, { x: -26.2, z: -6, yaw: -Math.PI / 2 }, { x: 26.2, z: -6, yaw: Math.PI / 2 }], SUBE = { x: 0, z: 25 }, INI = { x: -19, z: 25 }, FIN = { x: 16, z: -26 };
  const PUE = [{ x: 21, z: 19 }, { x: -25, z: 7 }, { x: 25, z: -7 }, { x: -21, z: -19 }], zona = i => i < 4 ? { x: PUE[i].x, z: PUE[i].z + 5 } : FIN;
  const TRAMO = [
    { w: 3, cap: 5, cada: 5.2, k: { rastrero: 6, dron: 3 } }, { w: 4, cap: 6, cada: 5, k: { rastrero: 5, dron: 3, centinela: 3, bola: 1 } }, { w: 5, cap: 7, cada: 4.6, k: { rastrero: 5, dron: 3, centinela: 3, bola: 2 } }, { w: 6, cap: 7, cada: 4, k: { rastrero: 6, dron: 2, centinela: 3, bola: 2 } }
  ];
  /* est: 0 dentro de la caja, 1 en el piso, 2 en manos de q, 3 guardado. El cuarto es el botín del escape */
  const cosa = (est, x = 0, z = 0) => ({ est, x, z, y: 0, q: 0, u: 1, ax: x, ay: 1, az: z, no: -1, nt: 0 });
  const M = { calor: [], nuc: null, acc: null, hecho: 'Núcleo guardado', saludo: ['EL ASALTO', 'Abre las cajas fuertes a bala: dale al seguro que brilla'] };
  let C = [], tramo = 0, puerta = 0, prog = 0, reloj = 150, spT = 0, env = 0, aviso = 0, sirena = 0, perdio = false, dicho = false, sube = 0, flujo = 0, habia = false;
  const EXTRA = 30; /* segundos de más si El Guardián tranca la salida */
  const jefe = () => E.find(e => e.k === 'guardian' && !e.dead);
  const r2f = v => +v.toFixed(2), quien = id => id === Net.me || !Net.on ? P : Net.peers.get(id), mia = () => C.find(c => c.est === 2 && c.q === Net.me), enMano = () => C.find(c => c.est === 2), caja = i => E.find(e => e.k === 'caja' && e.i === i && !e.dead), listos = () => C.slice(0, 3).filter(c => c.est === LISTA).length, mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  Object.defineProperty(M, 'tema', { get: () => tramo === 3 && S.phase !== 'clear' && World.id === 'fuga' ? FUGA : ROBO });
  /* a quién persiguen: al que lleva la carga */
  Object.defineProperty(M, 'foco', { get: () => { const c = enMano(), q = c && quien(c.q); return q && !q.down ? q : null; } });
  M.on = () => S.mis === 'asalto'; M.dbg = () => ({ tramo, puerta, prog: r2f(prog), reloj: Math.round(reloj), hp: listos(), carga: enMano() ? 1 : 0, C: C.map(c => c.est) }); M.CAJ = CAJ;
  M.golpe = M.onda = M.ablanda = M.calienta = () => { }; M.choca = () => false; M.limpio = () => false; M.distG = new Int16Array(World.dist.length);
  /* a quién persigue El Guardián: al que lleva el botín; si está en el piso se queda cuidándolo unos segundos */
  M.presa = (e, dt) => {
    const b = C[3], q = M.foco; let r; if (b.est === 1 && (e.cebo += dt) < 8) r = { x: b.x, y: 0, z: b.z }; else { if (q) e.cebo = Math.max(0, e.cebo - dt * 2); const o = q || Tg; r = { x: o.x, y: o.y, z: o.z, q: o }; }
    if ((flujo -= dt) <= 0) { flujo = .25; World.flow([{ x: r.x, y: 0, z: r.z }], M.distG); } return r;
  };
  M.peso = () => mia() ? .72 : 1; M.cargado = () => !!mia();
  M.blanco = e => { const f = M.foco; if (!f || S.phase !== 'fight') return null; if (e.nuc === undefined) e.nuc = Math.random() < .7; return e.nuc ? f : null; };

  M.inicia = () => {
    C = [cosa(0), cosa(0), cosa(0), cosa(0)]; CAJ.forEach((k, i) => { C[i].x = k.x - Math.sin(k.yaw) * 2.6; C[i].z = k.z - Math.cos(k.yaw) * 2.6; }); tramo = puerta = prog = spT = env = aviso = sirena = sube = flujo = 0; habia = false; reloj = T_FUGA(); perdio = dicho = false; M.acc = null; S.wave = TRAMO[0].w; S.pt = 3.2;
    P.own = [true, true, true, false, false, false]; P.ammo[1] = P.maxAmmo(1); P.ammo[2] = P.maxAmmo(2); P.z = 19 + (Net.me > 1 ? 2 : 0); P.y = 0;
    if (!Net.guest) CAJ.forEach((k, i) => { const h = FOES.caja.hp * DIFF[S.diff].hp * (Net.on ? 1 + .5 * (Net.n - 1) : 1); spawnFoe('caja', k.x, k.z, { i, yaw: k.yaw, born: 0, minor: true, hp: h, hpm: h }); });
  };

  /* ---------- la carga ---------- */
  function pon(i, est, x, z, q) {
    const c = C[i], v = c.est; if (v === est && c.q === q && (est === 2 || Math.hypot(c.x - x, c.z - z) < .1)) return; const o = v === 2 ? quien(c.q) : null; if (o) { c.ax = o.x; c.ay = o.y + 1.5; c.az = o.z; } else { c.ax = c.x; c.ay = 1.3; c.az = c.z; }
    c.est = est; c.x = x; c.z = z; c.q = q; c.u = est === 1 ? 0 : 1; c.y = est === 1 ? World.ground(x, z, 1) : 0;
    if (v === 0 && est === 1 && i < 3) { FX.boom(x, 2.4, z, 7, ORO); FX.shake(.5); R.pulse(x, z, 1.6, 26); Snd.play('thud', { x, z }, 1); UI.msg('CAJA ABIERTA', 'Recoge el núcleo y llévalo al montacargas', 'arm', 2.6); }
    if (est === 2) { Snd.play('arm', quien(q) || P, .7); if (q === Net.me) { if (!dicho) { dicho = true; UI.msg('LLEVAS EL NÚCLEO', 'Corres más lento, sin impulso, y van por ti', 'arm', 2.8); } } else if (Net.on && v === 1) UI.msg(esc((Net.names[q] || '').toUpperCase()) + (i < 3 ? ' LLEVA EL NÚCLEO' : ' LLEVA EL BOTÍN'), 'Cúbrelo', '', 1.8); }
    if (est === 1 && v === 2) Snd.play('jump', { x, z }, .7);
  }
  /* dónde cae al lanzarla: pasa por encima de lo bajito y frena en las paredes */
  function caida(x, z, dx, dz, max) { let b = [x, z]; for (let d = 0; d <= max; d += .5) { const a = x + dx * d, e = z + dz * d; if (Math.hypot(a, e) > 33 || World.blocks.some(q => World.top(q) > 2.2 && World.bot(q) < 2 && Math.abs(a - q.x) < q.w / 2 + .7 && Math.abs(e - q.z) < q.d / 2 + .7)) break; if (World.free(a, e)) b = [a, e]; } return b; }
  function suelta(c, o, dx, dz, max) { const b = caida(o.x, o.z, dx, dz, max), id = c.q; pon(C.indexOf(c), 1, r2f(b[0]), r2f(b[1]), 0); c.no = id; c.nt = max ? 1.1 : 0; estado(); }
  M.lanza = (id, dx, dz) => { if (Net.guest || S.mode === 'dead') return; const c = C.find(k => k.est === 2 && k.q === id), o = quien(id), l = Math.hypot(dx, dz); if (!c || !o || !(l > 0)) return; suelta(c, o, dx / l, dz / l, 9); };

  /* ---------- avance ---------- */
  const estado = () => { if (Net.on) Net.ev(['mi', tramo, S.wave, puerta, +prog.toFixed(3), r2f(reloj), ...C.flatMap(c => [c.est, r2f(c.x), r2f(c.z), c.q])]); };
  M.recibe = a => { const n = v => { v = +v; return v > -1e4 && v < 1e4 ? v : 0; }; tramo = clamp(a[1] | 0, 0, 3); S.wave = clamp(a[2] | 0, 1, 20); const p = clamp(a[3] | 0, 0, 4); while (puerta < p) abre(puerta++); prog = clamp(n(a[4]), 0, 1); reloj = clamp(n(a[5]), 0, 300); for (let i = 0; i < 4; i++) pon(i, clamp(a[6 + i * 4] | 0, 0, 3), n(a[7 + i * 4]), n(a[8 + i * 4]), clamp(a[9 + i * 4] | 0, 0, 3)); };
  function abre(i) { const b = World.blocks.find(q => q.puerta === i); if (b) { b.abre = true; World.grid(); } const p = PUE[i]; for (let k = 0; k < 3; k++) { drop('hp', p.x + rnd(-2, 2), 2, p.z + 3, 12); drop('ammo', p.x + rnd(-2, 2), 2, p.z + 3, .12); } Snd.play('clear', p, .8); FX.ring(p.x, 1, p.z, 1, 22, .6, VERDE, 2.4); R.pulse(p.x, p.z, 1.4, 24); UI.msg(i < 3 ? 'PUERTA ABIERTA' : 'ÚLTIMA PUERTA ABIERTA', i < 3 ? `${Net.on ? 'Les faltan' : 'Te faltan'} ${3 - i}` : jefe() ? `El Guardián tranca la salida. ${Net.on ? 'Túmbenlo' : 'Túmbalo'}: ${EXTRA} segundos más` : 'Corre a la luz verde', i === 3 && jefe() ? 'boss' : '', i === 3 && jefe() ? 3.2 : 1.8); }
  function sitio() { for (let k = 0; k < 60; k++) { const a = rnd(TAU), r = Math.sqrt(Math.random()) * 32, x = Math.cos(a) * r, z = Math.sin(a) * r, d = World.pasos(x, z); if (World.free(x, z) && d > 7 && d < 24) return [x, z]; } return null; }
  function sale(n0) {
    const T = TRAMO[tramo], cap = (jefe() ? puerta > 3 ? 1 : 2.6 : T.cap) * (1 + .4 * (Net.n - 1)) * (S.diff ? 1.15 : 1), hay = E.filter(e => e.k !== 'caja').length; if (hay >= cap && !n0) return;
    const c = tramo === 3 ? sitio() : Net.spot(13); if (!c) return; const n = n0 || Math.min(Math.ceil(cap - hay), Math.floor(rnd(1.5, 3.1)));
    const nace = k => { let x, z, i = 0, ok; do { x = c[0] + rnd(-3.5, 3.5); z = c[1] + rnd(-3.5, 3.5); ok = World.free(x, z) && World.pasos(x, z) < 900; } while (!ok && ++i < 12); if (!ok) [x, z] = c; spawnFoe(k, x, z); };
    const K = Object.keys(T.k), s = K.reduce((a, k) => a + T.k[k], 0); for (let i = 0; i < n; i++) { let r = Math.random() * s, k = K[0]; for (const q of K) { r -= T.k[q]; if (r <= 0) { k = q; break; } } nace(k); }
  }
  function acaba(i) { estado(); Net.ev(['mt', i]); limpiaMis(); M.tramoFx(i); }
  function carga(dt) {
    for (let i = 0; i < 4; i++) {
      const c = C[i]; c.nt -= dt;
      if (c.est === 0 && i < 3 && !caja(i) && S.phase === 'fight') { pon(i, 1, r2f(c.x), r2f(c.z), 0); estado(); }
      else if (c.est === 1 && c.u > .6) { for (const q of Net.vivos()) if (!(q.id === c.no && c.nt > 0) && Math.hypot(q.x - c.x, q.z - c.z) < 1.8 && Math.abs(q.y - c.y) < 2.4 && !C.some(k => k.est === 2 && k.q === q.id)) { pon(i, 2, c.x, c.z, q.id); estado(); break; } }
      else if (c.est === 2) { const o = quien(c.q); if (!o || o.down || o !== P && !o.seen) suelta(c, o && Math.abs(o.x) < 40 ? o : c, 0, 0, 0); }
    }
  }
  M.tick = dt => {
    sube = Math.max(0, sube - dt); for (const c of C) { c.u = Math.min(1, c.u + dt / .5); if (c.est === 2) { const o = quien(c.q); if (o) { c.x = o.x; c.z = o.z; } } } for (const b of World.blocks) if (b.abre) b.off = Math.max(-(b.h + .6), b.off - dt * 5);
    const yo = mia(); M.acc = yo && !P.down ? { t: yo === C[3] ? 'Lanzar el botín' : 'Lanzar el núcleo' } : null; if (yo && Input.hit.KeyF && !S.ovl && !P.down) { Input.hit.KeyF = false; const x = -Math.sin(P.yaw), z = -Math.cos(P.yaw); if (Net.guest) Net.ev(['lz', r2f(x), r2f(z)]); else M.lanza(Net.me, x, z); }
    const j = !!jefe(); if (habia && !j && S.phase === 'fight') { UI.msg('EL GUARDIÁN CAYÓ', puerta > 3 ? 'La salida quedó libre: corre con el botín' : 'Nadie los persigue. Sigan a la salida'.replace('Nadie los persigue. Sigan', Net.on ? 'Nadie los persigue. Sigan' : 'Nadie te persigue. Sigue'), 'arm', 3); spT = 7; Snd.boss = false; } habia = j;
    if (tramo === 3 && S.phase === 'fight') { if ((sirena -= dt) <= 0) { sirena = reloj < 30 ? 1 : 3; Snd.play('beep', null, reloj < 30 ? .6 : .3); } if (reloj < (aviso ? 15 : 45) && aviso < 2) { aviso++; UI.msg(aviso > 1 ? 'QUEDAN 15 SEGUNDOS' : 'QUEDAN 45 SEGUNDOS', 'La salida se está cerrando', 'boss', 1.8); Snd.play('lock'); } }
    if (Net.guest) return; if (Net.on && !Net.vivos().length) { Net.fin('over'); return gameOver(); }
    env -= dt; if (env <= 0) { env = .25; estado(); }
    if (S.phase === 'inter') { S.pt -= dt; if (S.pt <= 0) { Net.ev(['mf', tramo]); M.arranca(tramo); } return; }
    if (S.phase === 'clear') { S.pt -= dt; if (S.pt > 0) return; S.sweep = false; if (tramo === 3) { Net.fin('win'); return endGame(true); } S.picks = tramo === 2 ? 2 : 1; tramo++; S.wave = TRAMO[tramo].w; estado(); return Net.on ? Net.ofrece() : offer(); }
    if (S.phase !== 'fight') return; carga(dt);
    if ((spT -= dt) <= 0) { sale(); spT = TRAMO[tramo].cada * rnd(.8, 1.2) * (enMano() && tramo < 3 ? .75 : 1) / (1 + .4 * (Net.n - 1)); }
    if (tramo < 3) { for (let i = 0; i < 3; i++) { const c = C[i]; if (c.est !== 2 && c.est !== 1 || c.est === 1 && c.u < 1 || Math.hypot(c.x - SUBE.x, c.z - SUBE.z) > RADIO) continue; pon(i, LISTA, SUBE.x, SUBE.z, 0); return acaba(tramo); } return; }
    const b = C[3], z = zona(puerta), cerca = b.est !== 0 && Math.hypot(b.x - z.x, b.z - z.z) < RADIO + (puerta < 4 ? 1 : 0);
    if (puerta === 4) { if (cerca && !jefe()) { pon(3, LISTA, FIN.x, FIN.z, 0); return acaba(3); } } else { prog = clamp(prog + (cerca ? 1 / T_PUERTA : -.03) * dt, 0, 1); if (prog >= 1) { prog = 0; abre(puerta++); if (puerta === 4 && jefe()) reloj += EXTRA; estado(); if (puerta === 1) { Net.ev(['mg']); M.llega(); } spT = 2.5; World.flow(Net.vivos()); if (!jefe()) sale(2); } }
    reloj = Math.max(0, reloj - dt); if (reloj <= 0) { estado(); Net.ev(['mp']); Net.flush(); M.cayo(); }
  };
  /* entra por el fondo del túnel, por donde empezó el escape */
  M.llega = () => { Snd.boss = true; Snd.play('roar', null, .9); FX.shake(.6); UI.msg(FOES.guardian.n, FOES.guardian.sub, 'boss', 3.8); if (!Net.guest) { spawnFoe('guardian', INI.x, INI.z, { yaw: -Math.PI / 2 }); habia = true; } };
  M.arranca = i => { tramo = clamp(i, 0, 3); S.phase = 'fight'; S.sweep = false; spT = 0; Snd.boss = false; Snd.int = i ? 3 : 2; Snd.play('wave'); if (i === 3) { Snd.play('roar', null, .5); UI.msg('¡ESCAPA!', 'Lleva el botín a cada puerta antes de que se acabe el tiempo', 'boss', 3.4); } else UI.msg(['ABRE UNA CAJA FUERTE', 'FALTAN DOS NÚCLEOS', 'FALTA UN NÚCLEO'][i], i ? 'Escoge la caja que quieras' : 'Dispárale al seguro que brilla: va cambiando', 'arm', 3.4); };
  M.tramoFx = i => {
    S.phase = 'clear'; S.pt = i === 3 ? 2.4 : 2; S.sweep = true; Snd.boss = false; Snd.int = 1; Snd.play('clear'); Shots.length = Zones.length = 0; sube = 2; if (P.down) Net.revive(.5); else heal(25); const v = i < 3 ? SUBE : FIN; FX.boom(v.x, 2.5, v.z, i < 3 ? 6 : 12, i < 3 ? ORO : VERDE); FX.ring(v.x, 1, v.z, 1, 46, .8, i < 3 ? ORO : VERDE, 2.4); R.pulse(v.x, v.z, 2, 30);
    if (i < 3) { S.score += 2000; UI.msg('NÚCLEO GUARDADO', i < 2 ? '' : 'Saltó la alarma. Toca correr', i < 2 ? '' : 'boss', 2.2); } else { S.score += 6000 + Math.round(reloj) * 40; Logros.golpe(reloj); UI.msg('¡SE LLEVARON TODO!'.replace('SE LLEVARON', Net.on ? 'SE LLEVARON' : 'TE LLEVASTE'), `Sobraron ${Math.floor(reloj)} segundos`, 'arm', 2.6); }
  };
  M.cayo = () => { perdio = true; reloj = 0; FX.shake(1); gameOver('SE CERRÓ LA SALIDA'); S.pt = 3; };
  /* después de elegir mejora; el montacargas deja a todos en el túnel de escape */
  M.sigue = () => {
    S.phase = 'inter'; S.pt = tramo === 3 ? 3.6 : 2.2; giveAmmo(tramo === 3 ? .5 : .2); if (tramo !== 3) return; heal(P.st.maxhp * .4); World.load('fuga', true); Shots.length = Pick.length = 0; Object.assign(P, { x: INI.x + [0, -2, 2, 0][Net.me], z: INI.z + [0, 1, 1, 3][Net.me], y: 0, vx: 0, vy: 0, vz: 0, yaw: -Math.PI / 2, pitch: 0 }); R.post.fade = 1;
    for (let i = 0; i < 3; i++) C[i].est = LISTA; if (C[3].est === 0) Object.assign(C[3], cosa(1, -14, 25)); UI.msg('EL TÚNEL', 'El botín pesa: entre todos lo cuidan'.replace('entre todos lo cuidan', Net.on ? 'pásenselo si hace falta' : 'suéltalo si necesitas pelear'), 'arm', 3); Snd.play('charge');
  };
  M.fin = win => ({ t: win ? Net.on ? 'GOLPE PERFECTO' : 'GOLPE PERFECTO' : 'FIN DE LA MISIÓN', s: win ? `${Net.on ? 'Escaparon' : 'Escapaste'} con los tres núcleos y sobraron ${Math.floor(reloj)} segundos.` : perdio ? `Se acabó el tiempo en ${puerta < 4 ? `la puerta ${puerta + 1} de 4` : 'la recta final'}.` : tramo === 3 ? `${Net.on ? 'Cayeron' : 'Caíste'} escapando, con ${puerta} de 4 puertas abiertas.` : `${Net.on ? 'Guardaron' : 'Guardaste'} ${listos()} de 3 núcleos.` });
  /* a dónde conviene ir: lo usa el robot de pruebas */
  M.meta = () => {
    const c = mia(); if (tramo === 3) { const b = C[3], j = jefe(); if (puerta > 3 && j) return { x: clamp(j.x + Math.sin(j.yaw) * 7, -20, 20), z: clamp(j.z + Math.cos(j.yaw) * 7, -28, 28), r: 1.5 }; return c || b.est === 2 ? { ...zona(puerta), r: puerta < 4 ? 3 : .5 } : { x: b.x, z: b.z, r: .5 }; } if (c) return { ...SUBE, r: 1 }; const s = C.find((k, i) => i < 3 && k.est === 1); if (s) return { x: s.x, z: s.z, r: .5 };
    return CAJ.map((k, i) => ({ x: k.x - Math.sin(k.yaw) * 7, z: k.z - Math.cos(k.yaw) * 7, r: 2.5, h: (caja(i) || {}).hp })).filter(k => k.h > 0).sort((a, b) => a.h - b.h)[0];
  };

  /* ---------- marcadores ---------- */
  M.jefeT = b => b.k !== 'guardian' ? '' : 'EL GUARDIÁN: ' + (b.born > 0 ? 'viene por el botín' : b.st === 'aturde' ? 'aturdido, ¡dale!' : b.va < 0 ? 'cuida el botín, dale por la espalda' : b.va === Net.me ? 'va por ti' : 'va por ' + (Net.peers.get(b.va) || { n: 'otro' }).n);
  Object.defineProperty(M, 'techo', { get: () => jefe() ? .23 : .15 });
  M.hud = () => {
    const esp = S.phase === 'espera', n = listos(), yo = mia(); if (tramo === 3) return { t: esp ? 'ESPERANDO A LOS DEMÁS' : S.phase === 'inter' ? 'PREPÁRATE' : `ESCAPA: ${mmss(reloj)}`, s: esp ? `Quedan ${Math.ceil(Net.pkT)} segundos para elegir` : puerta > 3 ? jefe() ? 'El Guardián tranca la salida' : 'Corre a la salida' : prog > 0 ? `Abriendo la puerta ${puerta + 1}, ${Math.floor(prog * 100)} %` : `Lleva el botín a la puerta ${puerta + 1} de 4`, a: puerta > 3 ? 1 : prog, v: Math.min(1, reloj / T_FUGA()), g: reloj < 30 };
    let m = 0; if (!enMano()) for (let i = 0; i < 3; i++) { const e = caja(i); if (e) m = Math.max(m, 1 - e.hp / e.hpm); }
    return { t: esp ? 'ESPERANDO A LOS DEMÁS' : S.phase === 'inter' ? 'PREPÁRATE' : yo ? 'AL MONTACARGAS' : enMano() ? 'CUIDA AL QUE CARGA' : C.some((c, i) => i < 3 && c.est === 1) ? 'RECOGE EL NÚCLEO' : 'ABRE LAS CAJAS', s: esp ? `Quedan ${Math.ceil(Net.pkT)} segundos para elegir` : m > .01 && m < 1 ? `Caja al ${Math.floor(m * 100)} %` : `${n} de 3 núcleos`, a: m > .01 && m < 1 ? m : n / 3, v: -1 };
  };
  M.letras = (c, W, H) => {
    if (P.down || S.phase === 'clear') return; const marca = marcaMis(c, W, H), yo = mia(); if (tramo === 3) { const b = C[3], z = zona(puerta), j = jefe(); if (j && j.born <= 0 && Math.hypot(j.x - P.x, j.z - P.z) > 12) marca(j.x, 6.6, j.z, 'Guardián', '#ff6a5d'); if (puerta > 3 && j) return; if (b.est === 1) marca(b.x, b.y + 2.4, b.z, 'Botín', '#ffc04d'); else if (b.est === 2 && !yo) { const q = quien(b.q); if (q) marca(q.x, q.y + 3.4, q.z, 'Botín', '#ffc04d'); } marca(z.x, puerta < 4 ? 4.6 : 5, z.z, puerta < 4 ? 'Puerta ' + (puerta + 1) : 'Salida', '#54f08a'); return; }
    if (yo) return marca(SUBE.x, 5.4, SUBE.z, 'Montacargas', '#54f08a'); C.forEach((k, i) => { if (i > 2) return; if (k.est === 1) marca(k.x, k.y + 2.4, k.z, 'Núcleo', '#ffc04d'); else if (k.est === 2) { const q = quien(k.q); if (q) marca(q.x, q.y + 3.4, q.z, 'Núcleo', '#ffc04d'); } else if (k.est === 0 && !enMano() && Math.hypot(CAJ[i].x - P.x, CAJ[i].z - P.z) > 16) marca(CAJ[i].x, 6.4, CAJ[i].z, 'Caja fuerte', '#5cc8ff'); });
  };

  /* ---------- la puerta de la caja: tres seguros, solo el que brilla recibe todo el daño ---------- */
  const seguro = e => Math.floor((1 - e.hp / e.hpm) * 9) % 3, enPuerta = (k, r, a, f) => { const x = Math.cos(a) * r; return [k.x + Math.cos(k.yaw) * x - Math.sin(k.yaw) * f, 2.75 + Math.sin(a) * r, k.z - Math.sin(k.yaw) * x - Math.cos(k.yaw) * f]; };
  M.esferas = e => { const k = CAJ[e.i] || CAJ[0]; e.x = k.x; e.z = k.z; e.y = 0; e.yaw = k.yaw; e.hs = [[...enPuerta(k, 0, 0, 0), 1.15, 0, .55]]; for (let i = 0; i < 6; i++) e.hs.push([...enPuerta(k, 1.45, i * TAU / 6 + .5, -.1), .75, 0, .55]); e.hs.push([...enPuerta(k, 1.4, Math.PI / 2 + seguro(e) * TAU / 3, .35), .46, 1]); };
  M.puerta = (e, F) => {
    const K = R.mesh, n = seguro(e), g = (1 - e.hp / e.hpm) * 9, Q = [.2, .215, .24], D = [.09, .095, .11]; R.mat(2, .8); R.put(K.oct, F, 0, 2.75, 0, 4.5, .7, 4.5, Q, 0, Math.PI / 2); R.put(K.torus, F, 0, 2.75, -.3, 4.7, 2, 4.7, D, 0, Math.PI / 2); R.put(K.oct, F, 0, 2.75, -.36, 1.5, .4, 1.5, D, 0, Math.PI / 2); R.put(K.torus, F, 0, 2.75, -.72, 1.7, 1, 1.7, [.5, .36, .1], 0, Math.PI / 2, 0, g); for (let i = 0; i < 3; i++) R.put(K.box, F, 0, 2.75, -.72, 1.75, .13, .13, [.5, .36, .1], 0, 0, 0, g + i * TAU / 6);
    for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * TAU / 3, x = Math.cos(a) * 1.4, y = 2.75 + Math.sin(a) * 1.4, on = i === n; R.mat(2, .7); R.put(K.hex, F, x, y, -.42, .95, .3, .95, D, 0, Math.PI / 2); R.mat(3); R.put(K.ball, F, x, y, -.58, on ? .62 : .3, on ? .62 : .3, .24, on ? ORO : [.4, .06, .04], on ? 2.6 + Math.sin(e.t * 9) * .9 : .6); }
  };

  /* ---------- dibujo ---------- */
  function nucleo(F, k, t, botin) { const K = R.mesh; R.mat(2, .8); if (botin) { R.put(K.box, F, 0, 0, 0, 1.15 * k, .5 * k, .7 * k, [.16, .15, .13], 0); for (const s of [-1, 1]) R.put(K.box, F, s * .5 * k, 0, 0, .1 * k, .56 * k, .76 * k, [.5, .36, .1], 0); R.mat(3); for (let i = -1; i < 2; i++) R.put(K.gem, F, i * .3 * k, .36 * k, 0, .28 * k, .4 * k, .28 * k, ORO, 1.8, 0, t * 2 + i); return; } R.put(K.torus, F, 0, 0, 0, .95 * k, .5 * k, .95 * k, [.3, .28, .24], 0, t * 1.3, 0, .5); R.mat(3); R.put(K.gem, F, 0, 0, 0, .55 * k, .74 * k, .55 * k, ORO, 1.9, 0, t * 2); }
  M.draw = t => {
    const K = R.mesh, D = [.1, .105, .115], fuga = World.id === 'fuga', aro = (x, z, r, c, k, u = 0) => { R.layer(1); R.mat(7); R.put(K.ring, FR.I, x, .1, z, r, 1, r, c, k); if (u > 0) R.put(K.disc, FR.I, x, .08, z, r * u, 1, r * u, c, .3); R.layer(0); };
    /* puertas gigantes de bóveda alrededor de la plataforma */
    for (let i = 0; i < 6; i += fuga ? 2 : 1) { const a = i * TAU / 6 + .52; if ((Math.cos(a) * 47 - cam.x) * -Math.sin(cam.yaw) + (Math.sin(a) * 47 - cam.z) * -Math.cos(cam.yaw) < 0) continue; /* las de atrás no se ven */ const F = FR.make(null, Math.cos(a) * 47, 5, Math.sin(a) * 47, 0, -a - Math.PI / 2, 0); R.layer(0); R.mat(2, .7); R.put(K.oct, F, 0, 0, 0, 17, 2, 17, [.13, .135, .15], 0, Math.PI / 2); R.put(K.torus, F, 0, 0, 1, 18, 7, 18, D, 0, Math.PI / 2); R.put(K.torus, F, 0, 0, 1.6, 7, 3, 7, [.34, .25, .08], 0, Math.PI / 2, 0, t * .12 * (i % 2 ? 1 : -1)); for (let k = 0; k < 3; k++) R.put(K.box, F, 0, 0, 1.6, 7.4, .5, .5, [.34, .25, .08], 0, 0, 0, t * .12 * (i % 2 ? 1 : -1) + k * TAU / 6); R.mat(3); for (let k = 0; k < 8; k++) { const g = k * TAU / 8; R.put(K.ball, F, Math.cos(g) * 6.6, Math.sin(g) * 6.6, 1.2, .8, .8, .5, fuga ? ROJO : ORO, fuga ? 1 + Math.sin(t * 7 + i) : 1.2); } }
    if (!fuga) {
      /* cajas fuertes: marco, luces y lingotes; sin puerta se ve el hueco */
      CAJ.forEach((k, i) => { const F = FR.make(null, k.x, 0, k.z, 0, k.yaw, 0), on = C[i] && C[i].est === 0; R.mat(2, .7); for (const s of [-1, 1]) R.put(K.box, F, s * 3.05, 2.75, .05, .7, 5.5, .9, [.24, .175, .06], 0); R.put(K.box, F, 0, 5.4, .05, 6.8, .5, .9, [.24, .175, .06], 0); R.mat(3); for (const s of [-1, 1]) R.put(K.box, F, s * 3.05, 2.75, -.42, .16, 4.4, .04, on ? COL.cy : VERDE, 1.5); if (on) { R.seg(k.x, 6, k.z, k.x, 28, k.z, .22, 1, ...COL.cy, .45); R.light(k.x - Math.sin(k.yaw) * 3, 3, k.z - Math.cos(k.yaw) * 3, 9, 1.5, 1.4, 1.2); } else { R.put(K.ball, F, 0, 2.75, .12, 4.1, 4.1, .1, [0, 0, 0], 0); R.mat(2, .9); for (let q = 0; q < 6; q++) R.put(K.taper, F, (q % 3 - 1) * 1.1, .35 + Math.floor(q / 3) * .4, -.35, .9, .36, .5, [.75, .52, .14], .12); } });
      /* montacargas */
      const y = sube > 0 ? (1 - Math.abs(sube - 1)) * 3 : 0, ll = !!enMano(); R.mat(2, .7); R.put(K.hex, FR.I, SUBE.x, .1 + y, SUBE.z, 6.4, .3, 6.4, [.17, .18, .2], 0); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8; R.limb(K.box, FR.I, [SUBE.x + Math.cos(a) * 3.6, 0, SUBE.z + Math.sin(a) * 3.6], [SUBE.x + Math.cos(a) * 3.6, 9, SUBE.z + Math.sin(a) * 3.6], .34, D); } R.put(K.torus, FR.I, SUBE.x, 9, SUBE.z, 7.6, 3, 7.6, [.34, .25, .08], 0); R.seg(SUBE.x, 9, SUBE.z, SUBE.x, 40, SUBE.z, .1, 0, .4, .4, .4, .5);
      for (let i = 0, n = 0; i < 3; i++) if (C[i] && C[i].est === LISTA) { const a = n++ * TAU / 3; nucleo(FR.make(null, SUBE.x + Math.cos(a) * 1.5, 1 + y, SUBE.z + Math.sin(a) * 1.5, 0, 0, 0), 1, t + i); } aro(SUBE.x, SUBE.z, RADIO, VERDE, ll ? 1.8 + Math.sin(t * 6) * .6 : .6); if (ll) R.seg(SUBE.x, 1, SUBE.z, SUBE.x, 30, SUBE.z, .4, 1, ...VERDE, .6); R.light(SUBE.x, 3, SUBE.z, 11, .6, ll ? 5 : 2.4, ll ? 3 : 1.4);
    } else {
      /* puertas del túnel con franjas y luces de alarma */
      PUE.forEach((p, i) => { const b = World.blocks.find(q => q.puerta === i), of = b ? b.off : -9, act = i === puerta, c = i < puerta ? VERDE : act ? COL.amb : ROJO; if (of > -6) { const F = FR.make(null, p.x, of, p.z, 0, 0, 0); R.mat(3); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) R.put(K.box, F, -3 + k * 2, 3, s * .53, .34, 5, .03, k % 2 ? [.02, .02, .02] : ORO, k % 2 ? 0 : .6, 0, 0, .5); } R.mat(2, .6); for (const s of [-1, 1]) R.put(K.box, FR.I, p.x + s * 4.3, 3.4, p.z, .8, 6.8, 2, [.3, .22, .08], 0); R.mat(3); for (const s of [-1, 1]) for (const k of [-1, 1]) R.put(K.ball, FR.I, p.x + s * 4.3, 6.2, p.z + k * 1.05, .5, .5, .2, c, 1.6 + Math.sin(t * 8) * .8); if (act) { const z = zona(i); aro(z.x, z.z, RADIO + 1, VERDE, 1.4 + .5 * Math.sin(t * 5), prog); R.seg(z.x, 1, z.z, z.x, 30, z.z, .3, 1, ...VERDE, .5); } if (Math.abs(i - puerta) < 2) R.light(p.x, 5, p.z + 2, 11, c[0] * 5, c[1] * 5, c[2] * 4); });
      const j = jefe(), ya = puerta > 3 && !j; if (j && j.st === 'embiste' && j.at < .9) { const fx = -Math.sin(j.yaw), fz = -Math.cos(j.yaw); for (const s of [-1.6, 1.6]) R.seg(j.x - fz * s, .18, j.z + fx * s, j.x - fz * s + fx * 20, .18, j.z + fx * s + fz * 20, .16, 1, 1, .12, .03, 1 + j.at * 1.6); } aro(FIN.x, FIN.z, RADIO, j ? ROJO : VERDE, ya ? 2 : .5); R.mat(2, .7); R.put(K.torus, FR.make(null, FIN.x, 3, FIN.z - 3.6, 0, 0, 0), 0, 0, 0, 6.4, 4, 6.4, D, 0, Math.PI / 2); R.layer(1); R.mat(7); R.put(K.disc, FR.make(null, FIN.x, 3, FIN.z - 3.6, Math.PI / 2, 0, 0), 0, 0, 0, 2.5, 1, 2.5, VERDE, ya ? .8 + .2 * Math.sin(t * 6) : .12); R.layer(0); if (ya) { R.seg(FIN.x, 1, FIN.z, FIN.x, 34, FIN.z, .5, 1, ...VERDE, .8); R.light(FIN.x, 3, FIN.z, 14, .8, 7, 4); }
      /* luces giratorias de la alarma */
      if (S.phase === 'fight') for (let i = 0; i < 3; i++) { const x = [-12, 6, 0][i], z = [25, 13, 0][i], g = t * 4 + i * 2; R.light(x + Math.cos(g) * 4, 5, z + Math.sin(g) * 4, 12, 6, .5, .3); }
    }
    /* la carga */
    C.forEach((c, i) => {
      if (c.est !== 1 && c.est !== 2) return; const bo = i === 3; if (c.est === 2 && c.q === Net.me) { if (S.mode !== 'play' || P.down || P.zoom > .5) return; R.layer(2); nucleo(FR.make(FR.make(null, cam.x, cam.y, cam.z, cam.pitch, cam.yaw, cam.roll), -.27, -.3 + Math.sin(P.bob) * .012 * P.bobA, -.95, .25, .5, 0), bo ? .15 : .2, t, bo); R.layer(0); R.light(P.x, P.y + 1.4, P.z, 6, 3, 2, .5); return; }
      let x = c.x, y = c.y + 1.1 + Math.sin(t * 2.4 + i) * .14, z = c.z; if (c.est === 2) { const q = quien(c.q); if (!q) return; x = q.x; y = q.y + 2.65; z = q.z; } else if (c.u < 1) { x = lerp(c.ax, c.x, c.u); z = lerp(c.az, c.z, c.u); y = lerp(c.ay, y, c.u) + Math.sin(c.u * Math.PI) * 2; }
      nucleo(FR.make(null, x, y, z, 0, t * .9, 0), 1.15, t, bo); R.light(x, y, z, 8, 5, 3.4, .9); if (c.est === 1) { R.seg(x, y, z, x, y + 22, z, .26, 1, ...ORO, .6); aro(c.x, c.z, 1.8, ORO, 1.3 + .4 * Math.sin(t * 5)); }
    });
    R.layer(0); R.mat(0);
  };
  return M;
})();
/* El Guardián, jefe de El Asalto: persigue el botín por el túnel. Su escudo para las balas de frente; el punto débil está en la espalda.
   Si el botín está en el piso se va a cuidarlo, y si embiste contra una pared queda aturdido con el escudo abajo. */
FOES.guardian = { n: 'EL GUARDIÁN', sub: 'Su escudo para las balas: dale por la espalda', boss: 1, hp: 6500, r: 1.7, h: 5.6, spd: 4.6, sc: 8000, dmg: 24, c: [.17, .18, .21], eye: [1, .72, .2] };
BOSS.guardian = {
  init(e) { e.ph = 1; e.y = 0; e.born = 1.6; e.cd = 2.6; e.esc = 1; e.caido = 0; e.mazo = 0; e.va = 0; e.cebo = 0; e.lento = 0; e.guard = q => e.st !== 'aturde' && q.dx * -Math.sin(e.yaw) + q.dz * -Math.cos(e.yaw) < -.2; },
  upd(e, dt) {
    phaseCheck(e); const p = e.ph, B = Asalto.presa(e, dt), o = B.q, dx = B.x - e.x, dz = B.z - e.z, d = Math.hypot(dx, dz) || 1, ya = yawTo(dx, dz), lejos = World.pasos(e.x, e.z, Asalto.distG); e.va = o ? o.id || 0 : -1; e.cd -= dt; e.at += dt;
    const corre = e.st === 'embiste' && e.at > .9, ve = World.los(e.x, 2.6, e.z, B.x, 1.4, B.z), cx = e.x, cz = e.z, done = t => { e.st = ''; e.cd = t * (1.2 - p * .14); }; let sp = 0;
    if (!e.st) {
      if (d > (o ? 3.4 : 4.6)) sp = e.spd * (1 + p * .08) * (lejos > 24 ? 1.75 : 1); const D = sp && !(ve && d < 9) ? World.dir(e.x, e.z, Asalto.distG) : null, v = D || [dx / d, dz / d];
      e.yaw = turnTo(e.yaw, D ? yawTo(D[0], D[1]) : ya, (D ? 3.4 : 1.7 + p * .15) * dt); if (sp) { e.x += v[0] * sp * dt; e.z += v[1] * sp * dt; e.legs += sp * dt; }
      if (e.cd <= 0 && ve) { const c = o ? d : Math.min(...Net.vivos().map(q => Math.hypot(q.x - e.x, q.z - e.z)), 99); if (o ? d < 5.8 : c < 6) nextAtk(e, ['golpe']); else if (o && d < 19) nextAtk(e, p === 1 ? ['embiste'] : ['embiste', 'dispara', 'embiste']); }
    }
    switch (e.st) {
      case 'embiste': if (e.at < .75) e.yaw = turnTo(e.yaw, ya, 5 * dt); if (!e.n) { e.n = 1; Snd.play('charge', e, 1); } if (corre) { const s = 17 + p; e.x -= Math.sin(e.yaw) * s * dt; e.z -= Math.cos(e.yaw) * s * dt; e.legs += s * dt; if (Math.random() < dt * 30) FX.smoke(e.x, .4, e.z, 1, 1.6, .7, .6); if (e.at > 2.1) done(1.6); } break;
      case 'golpe': if (e.at < .6) e.yaw = turnTo(e.yaw, ya, 2.4 * dt); if (e.at > .8 && !e.n) { e.n = 1; const x = e.x - Math.sin(e.yaw) * 2.8, z = e.z - Math.cos(e.yaw) * 2.8; foeBoom(x, .6, z, 4.2, 17, COL.amb); addWave({ x, z, r: 1.5, sp: 13 + p, max: 17, dmg: 10, col: COL.amb }); Snd.play('thud', e, 1.1); FX.shake(.4, x, 0, z); } if (e.at > 1.7) done(1.5); break;
      case 'dispara': e.yaw = turnTo(e.yaw, ya, 1.6 * dt); e.k1 -= dt; if (e.at > .7 && e.k1 <= 0 && e.n < p + 1) { e.k1 = .55; e.n++; for (let i = -2; i < 3; i++) { const a = e.yaw + i * .17, r = 18; eShot(e.x - Math.sin(e.yaw) * 1.9, 2.8, e.z - Math.cos(e.yaw) * 1.9, e.x - Math.sin(a) * r, B.y + 1, e.z - Math.cos(a) * r, 14, 10, { r: .26, col: [1, .5, .08] }); } Snd.play('eshot', e, .9); } if (e.at > .9 + (p + 1) * .55) done(1.4); break;
      case 'aturde': if (e.at > 3) done(1); break;
    }
    const x = e.x, z = e.z; if (e.libre > 0) e.libre -= dt; else World.push(e, 1.5, 5, .62); e.bump = Math.hypot(e.x - x, e.z - z) > .02;
    if (corre && e.st && e.bump && Math.hypot(e.x - cx, e.z - cz) < 12 * dt) { e.st = 'aturde'; e.at = 0; FX.shake(.6, e.x, 0, e.z); Snd.play('thud', e, 1.3); FX.burst(e.x - Math.sin(e.yaw) * 1.8, 3, e.z - Math.cos(e.yaw) * 1.8, 16, COL.yel, 9, .06, .5, 10, 4); }
    /* si se traba en una esquina, la atraviesa */
    if (sp && Math.hypot(e.x - cx, e.z - cz) < sp * dt * .25) { if ((e.lento += dt) > 1.2) { e.lento = 0; e.libre = .5; } } else e.lento = Math.max(0, e.lento - dt);
    this.pose(e); this.local(e, dt);
  },
  local(e, dt) {
    const tu = e.st === 'aturde', c = e.st === 'embiste' && e.at > .9; e.esc = damp(e.esc ?? 1, tu ? 0 : 1, 9, dt); e.caido = damp(e.caido || 0, tu ? 1 : 0, 7, dt); e.mazo = damp(e.mazo || 0, e.st === 'golpe' ? e.at < .76 ? 1 : -1 : 0, e.at > .76 ? 26 : 8, dt);
    if (tu && Math.random() < dt * 14) FX.p(e.x + rnd(-1, 1), rnd(4, 5.4), e.z + rnd(-1, 1), rnd(-2, 2), rnd(0, 2), rnd(-2, 2), .5, .08, COL.yel, 3, 6);
    const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1; if (d > 2.4 || P.y > 5 || P.down) return; P.x = e.x + dx / d * 2.4; P.z = e.z + dz / d * 2.4; if (P.inv <= 0 && (c || !tu)) { hurtP(c ? 21 : 4, e.x, e.z); P.inv = Math.max(P.inv, 1); if (c) pushP(dx / d * 17, 6, dz / d * 17); }
  },
  pose(e) {
    const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), y = 3.1 - (e.caido || 0) * .5;
    e.hs = [[e.x, y, e.z, 1.2], [e.x, y - 1.6, e.z, .9], [e.x + fx * .1, y + 1.6, e.z + fz * .1, .6], [e.x - fx * 1.15, y + .15, e.z - fz * 1.15, .85, 1]]; e.aim = () => [e.x, y, e.z];
  },
  draw(e, mt, gl) {
    const M = R.mesh, ey = FOES.guardian.eye, Q = FOES.guardian.c, D = [.075, .08, .095], O = [.36, .26, .08], K = e.caido || 0, hy = 2 - K * .5, F = FR.make(null, e.x, 0, e.z, 0, e.yaw, 0), cor = e.st === 'embiste' && e.at > .9, B = FR.make(F, 0, hy + 1.15, 0, cor ? -.32 : -.38 * K, 0, Math.sin(e.legs * .8) * .04);
    for (const s of [-1, 1]) { const sw = Math.sin(e.legs * .8 + (s > 0 ? Math.PI : 0)) * .75 * (e.st && !cor ? .2 : 1), kn = [s * .95, hy * .56, -.45 + sw * .5], ft = [s * .95, .28 + Math.max(0, -sw) * .3, sw]; mt(.6); R.limb(M.box, F, [s * .65, hy, 0], kn, .66, D); R.limb(M.taper, F, kn, ft, .74, Q); R.put(M.box, F, ft[0], ft[1] - .05, ft[2] - .2, .9, .46, 1.35, D, 0); R.put(M.box, F, kn[0], kn[1], kn[2] - .3, .72, .7, .3, O, 0); }
    /* cuerpo como caja fuerte, con remaches dorados */
    mt(.65); R.put(M.hex, B, 0, -1, 0, 1.7, .7, 1.4, D, 0); R.put(M.oct, B, 0, .1, 0, 2.6, 2, 2.1, Q, 0); R.put(M.torus, B, 0, .95, 0, 2.5, 2, 2.1, O, 0); for (const s of [-1, 1]) { R.put(M.ball, B, s * 1.6, .85, 0, 1.35, 1.1, 1.35, Q, 0); R.put(M.torus, B, s * 1.6, .85, 0, 1.4, 1.2, 1.4, O, 0, 0, 0, .3 * s); }
    const H = FR.make(B, 0, 1.6, -.1, 0, Math.sin(e.t * 1.1) * .22, 0); R.put(M.hex, H, 0, 0, 0, 1.05, .95, 1.05, D, 0); R.put(M.cone, H, 0, .65, 0, 1.1, .45, 1.1, O, 0); gl(); R.put(M.box, H, 0, .05, -.5, .72, .16, .1, K > .5 ? COL.red : ey, 4);
    /* espalda: el núcleo que lo mueve es el punto débil */
    mt(.7); R.put(M.fat, B, 0, .1, 1, 1.7, 1.2, 1.7, O, 0, Math.PI / 2); gl(); const u = 2.6 + Math.sin(e.t * 7) * .8; R.put(M.ball, B, 0, .1, 1.05, 1.25, 1.25, .8, [.15, 1, .6], u); R.light(...FR.pt(B, 0, .1, 2), 9, .6, 4 + 3 * K, 2.2 + K);
    /* brazo del escudo: una puerta de bóveda */
    const s = e.esc ?? 1, E0 = [lerp(-2.2, -.7, s), lerp(-1.5, -.1, s), lerp(-.5, -1.75, s)]; mt(.6); R.limb(M.box, B, [-1.6, .7, 0], [lerp(-2.1, -1.7, s), lerp(-.6, .1, s), -.7], .55, D); R.limb(M.taper, B, [lerp(-2.1, -1.7, s), lerp(-.6, .1, s), -.7], E0, .5, Q);
    const V = FR.make(B, E0[0], E0[1], E0[2], 0, lerp(1.2, 0, s), lerp(.5, 0, s)); mt(.75); R.put(M.oct, V, 0, 0, -.2, 3.3, .38, 3.3, [.24, .25, .29], 0, Math.PI / 2); R.put(M.torus, V, 0, 0, -.25, 3.5, 2, 3.5, D, 0, Math.PI / 2); R.put(M.torus, V, 0, 0, -.5, 1.3, 1, 1.3, O, 0, Math.PI / 2, 0, e.t); for (let i = 0; i < 3; i++) R.put(M.box, V, 0, 0, -.5, 1.35, .11, .11, O, 0, 0, 0, e.t + i * TAU / 6); gl(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; R.put(M.ball, V, Math.cos(a) * 1.3, Math.sin(a) * 1.3, -.42, .24, .24, .14, e.st === 'dispara' ? COL.amb : ey, e.st === 'dispara' ? 5 : 1.8); }
    /* brazo del mazo */
    const m = e.mazo || 0, v = (a, c, g) => a + (m > 0 ? (c - a) * m : (g - a) * -m), el = [v(2, 2, 1.7), v(-.2, 1.7, .1), v(-.2, .3, -1.2)], ha = [v(1.9, 1.5, 1), v(-1.1, 2.7, -1.1), v(-1.1, .1, -2.2)], ca = [v(1.9, 1.2, .6), v(-1.4, 3.7, -2.4), v(-2.4, 1.2, -3.2)]; mt(.6); R.limb(M.box, B, [1.6, .7, 0], el, .55, D); R.limb(M.taper, B, el, ha, .55, Q); R.limb(M.oct, B, ha, ca, .2, O); R.put(M.hex, B, ...ca, 1, 1.3, 1, D, 0, 0, 0, 1.57); gl(); R.put(M.hex, B, ...ca, 1.04, .22, 1.04, ey, 2, 0, 0, 1.57);
  }
};
/* misiones que se pueden jugar desde el lobby */
const MISIONES = { fundicion: Fundicion, asalto: Asalto };
