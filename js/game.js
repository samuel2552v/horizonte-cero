'use strict';
/* Ciclo principal, oleadas, cámara y calidad adaptable */
const cam = { x: 0, y: 3, z: 26, yaw: 0, pitch: 0, roll: 0, fov: 1.2, gunFov: .95 };
S.queue = []; S.phase = 'inter'; S.pt = 0; S.slowT = 0; S.picks = 0; S.rr = 2;

function applyCfg() {
  P.sens = CFG.sens; P.fov = CFG.fov; Snd.vol = CFG.vol / 100; Snd.mvol = CFG.mus / 100; Snd.set(); store.set('cfg', CFG); const q = R.q; q.auto = CFG.q === 'auto'; q.shadows = CFG.q !== 'baja'; q.reflect = CFG.q !== 'baja'; q.bloom = true; FX.dens = CFG.q === 'baja' ? .5 : 1;
  if (CFG.q === 'auto') R.scale = clamp(R.scale, .5, 1); else R.scale = { baja: .62, media: .8, alta: 1 }[CFG.q];
}
function setSector(w) { const i = Math.floor((w - 1) / 5) % 3; S.sec = i; Snd.sector = i; }
function blendTheme(dt) { const a = R.theme, b = Lobby.on ? Lobby.tema : S.mis ? Mision.tema : SECTORS[S.sec || 0], k = 1 - Math.exp(-1.3 * dt); for (const n in b) if (n !== 'n') for (let i = 0; i < 3; i++) a[n][i] += (b[n][i] - a[n][i]) * k; const bo = E.some(e => e.boss); a.pulse = damp(a.pulse || 0, bo ? .5 : 0, 1, dt); }

function clearWorld() { E.length = Shots.length = Pick.length = Later.length = Zones.length = Holes.length = Lasers.length = Waves.length = Dying.length = 0; R.pulses.length = 0; FX.clear(); }
function startGame(seed, diff = CFG.diff, mis = '') {
  Lobby.sale(); S.mis = mis; document.body.classList.toggle('duelo', mis === 'duelo'); Mision = MISIONES[mis] || Fundicion;
  Logros.inicio(seed);
  Snd.init(); clearWorld(); S.seed = seed; if (!Net.on) S.base = seed ? hashStr(seed) : (Math.random() * 2 ** 32) >>> 0; S.diff = diff; S.ovl = false; Object.assign(S, { wave: 0, score: 0, show: 0, kills: 0, combo: 0, comboT: 0, rank: 0, shots: 0, hits: 0, dmgOut: 0, dmgIn: 0, run: 0, inds: [], queue: [], phase: 'inter', pt: 2.2, slowT: 0, picks: 0, rr: 2, endless: false, sweep: false, top: 0 });
  resetPlayer(); setSector(1); World.load(mis || 'orbita', true); if (mis) Mision.inicia(); Object.assign(R.post, { hurt: 0, low: 0, chroma: 0, over: 0, flash: 0, fade: 1 }); S.mode = 'play'; UI.show(null); Input.lock(); Snd.pause(false); Snd.boss = false; if (mis) UI.msg(...Mision.saludo, 'arm', 3); else UI.msg('HORIZONTE CERO', Net.on ? 'Si alguien cae, quédense a su lado para que reviva' : seed ? `Reto ${esc(Rec.nom(seed))}` : 'Sobrevive quince oleadas');
}
function toMenu() { Lobby.sale(); document.body.classList.remove('duelo'); S.mis = ''; Lobby.vino = false; Logros.guarda(); if ($('#panel').dataset.k === 'l') Logros.panel($('#panel')); Net.salir(); S.ovl = false; clearWorld(); S.mode = 'menu'; S.wave = 0; setSector(1); World.load('orbita', true); Input.unlock(); Snd.pause(false); Snd.int = 0; Snd.boss = false; Object.assign(R.post, { hurt: 0, low: 0, chroma: 0, over: 0, flash: 0, fade: 0 }); UI.show('menu'); UI.clear2d(); }
function pause() { if (S.mode !== 'play' && S.mode !== 'pick') return; if (Net.on || Lobby.on) { if (S.mode === 'play' && !S.ovl) { S.ovl = true; UI.pauseOpts(); UI.show('pause'); UI.clear2d(); Input.unlock(); } return; } S.was = S.mode; S.mode = 'pause'; UI.pauseOpts(); UI.show('pause'); Input.unlock(); Snd.pause(true); }
function resume() { if (S.ovl) { S.ovl = false; UI.show(null); return Input.lock(); } if (S.mode !== 'pause') return; S.mode = S.was; UI.show(S.mode === 'pick' ? 'pick' : null); Snd.pause(false); Input.lock(); }

/* ---------- oleadas ---------- */
function compose(w) {
  const rg = makeRng(S.base + w * 7919), L = []; let b = (6 + w * 2.7 + w * w * .11) * DIFF[S.diff].bud * Net.k(); const T = Object.keys(FOES).filter(k => FOES[k].wt && FOES[k].w <= w), nw = T.filter(k => FOES[k].w === w); for (const k of nw) for (let i = 0; i < 2; i++) { L.push({ k }); b -= FOES[k].cost; }
  const cnt = {}; while (b > .9 && L.length < 60 * Net.k()) { let s = 0; const ok = T.filter(k => FOES[k].cost <= b + .5 && !(k === 'tejedora' && cnt[k] >= 2) && !(k === 'bruto' && cnt[k] >= 1 + w / 5) && !(k === 'vigia' && cnt[k] >= 2 + w / 7)); if (!ok.length) break; for (const k of ok) s += FOES[k].wt; let r = rg() * s, k = ok[0]; for (const q of ok) { r -= FOES[q].wt; if (r <= 0) { k = q; break; } } cnt[k] = (cnt[k] || 0) + 1; const o = { k }; if (w >= 6 && rg() < .07 + w * .008) o.elite = rg.pick(ELITE); b -= FOES[k].cost * (o.elite ? 1.7 : 1); L.push(o); }
  for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rg() * (i + 1));[L[i], L[j]] = [L[j], L[i]]; } return L;
}
const bossFor = w => w % 5 ? null : ['coloso', 'serpiente', 'eclipse'][(w / 5 - 1) % 3];
function nextWave() { S.wave++; S.spT = .4; const b = bossFor(S.wave); Net.ola(b); S.queue = b ? [] : compose(S.wave); if (b) spawnFoe(b, 0, b === 'serpiente' ? -26 : -6); waveFx(b); }
function waveFx(b) {
  S.phase = 'fight'; S.sweep = false; S.t0 = S.run; Logros.ola(); if (b) { const f = FOES[b]; Snd.boss = true; Snd.int = 3; Snd.play('roar'); UI.msg(f.n, f.sub, 'boss', 3.6); FX.shake(.5); } else { Snd.boss = false; Snd.int = S.wave > 3 ? 3 : 2; Snd.play('wave'); UI.msg('OLEADA ' + S.wave, waveHint(S.wave)); }
}
const HINT = { 1: 'Los rastreros se agachan antes de saltar', 2: 'Los centinelas disparan en ráfaga: muévete de lado', 3: 'Los detonadores explotan y dañan a los suyos', 4: 'Los morteros marcan en el piso dónde caen', 6: 'El escudo del bruto solo cubre el frente', 7: 'La línea morada del vigía avisa el disparo', 8: 'Los divisores se parten en tres', 9: 'Mata primero a la tejedora: protege a las demás' };
const waveHint = w => HINT[w] || (w > 15 ? 'Modo infinito' : '');
function runWave(dt) {
  if (Net.guest) return; if (Net.on && !Net.vivos().length) { Net.fin('over'); return gameOver(); }
  if (S.phase === 'inter') { S.pt -= dt; if (S.pt <= 0) nextWave(); return; }
  if (S.phase === 'fight') {
    if (S.queue.length) { S.spT -= dt; const cap = Math.min(24, 7 + S.wave * .95) * (Net.on ? 1 + .22 * (Net.n - 1) : 1) * (S.diff ? 1.15 : 1); if (S.spT <= 0 && E.length < cap) { const n = Math.min(S.queue.length, 1 + Math.floor(rnd(1, 2.4 + S.wave * .16)), Math.ceil(cap - E.length)), c = Net.on ? Net.spot(13) : World.spot(Math.random, P.x, P.z, 13); for (let i = 0; i < n; i++) { const o = S.queue.pop(); let [x, z] = c; for (let q = 0; q < 8; q++) { x = c[0] + rnd(-4, 4); z = c[1] + rnd(-4, 4); if (World.free(x, z)) break; } if (!World.free(x, z)) [x, z] = c; spawnFoe(o.k, x, z, o.elite ? { elite: o.elite } : {}); } S.spT = rnd(1, 2) * clamp(1.3 - S.wave * .035, .55, 1.3) * (E.length < 3 ? .4 : 1); } }
    else if (!E.length && !Dying.length) { const T = S.run - S.t0, bonus = Math.round(Math.max(0, 90 - T) * 12 * S.wave / 50) * 50; S.score += bonus; if (Net.host) Net.ev(['c', bonus]); clearFx(bonus); }
  } else if (S.phase === 'clear') { S.pt -= dt; if (S.pt <= 0) { S.sweep = false; if (S.wave === 15 && !S.endless) { Net.fin('win'); return endGame(true); } S.picks = S.wave % 5 ? 1 : 2; if (!(S.wave % 5)) S.rr++; if (Net.on) Net.ofrece(); else offer(); } }
}
function clearFx(bonus) { Logros.superada(); S.phase = 'clear'; S.pt = 1.9; S.sweep = true; if (S.wave % 5) S.slowT = .45; Snd.int = 1; Snd.boss = false; Snd.play('clear'); UI.msg('OLEADA SUPERADA', bonus ? `Bono por rapidez: ${fmt(bonus)}` : '', '', 1.7); Shots.length = Lasers.length = Zones.length = Waves.length = 0; if (P.down) Net.revive(.4); }
const UNLOCK = { 1: 2, 2: 3, 3: 4, 5: 5 };
function offer() {
  S.mode = 'pick'; const rg = makeRng(S.base + S.wave * 104729 + S.picks * 31 + S.rr * 977 + Net.me * 15485863), L = [], boss = !(S.wave % 5); for (let n = 0; n < 3; n++) { const P2 = UPS.filter(u => (P.ups[u.id] || 0) < u.max && !L.includes(u) && !(u.id === 'nova' && S.wave < 3) && !(u.id === 'time' && Net.on)); if (!P2.length) break; let r = 0; const lk = 1 + S.wave * .06, W = [60, 29 * lk, 9 * lk * (boss ? 3 : 1), 2.4 * lk * (boss ? 4 : 1)]; if (boss) W[0] = 8; const rs = [0, 1, 2, 3].filter(i => P2.some(u => u.r === i)); let s = rs.reduce((a, i) => a + W[i], 0) * rg(); for (const i of rs) { s -= W[i]; r = i; if (s <= 0) break; } L.push(rg.pick(P2.filter(u => u.r === r))); }
  S.offer = L; if (!L.length) return Net.on ? Net.listo() : afterPick(); UI.show('pick'); UI.cards(L, S.picks); UI.clear2d();
}
function reroll() { if (S.mode !== 'pick' || S.rr < 1) return; S.rr--; Snd.play('dash'); offer(); }
function choose(i) { if (S.mode !== 'pick' || !S.offer[i]) return; const u = S.offer[i]; S.offer = []; Snd.play('ok'); addUp(u.id); if (--S.picks > 0) return offer(); if (Net.on) return Net.listo(); afterPick(); }
function afterPick() {
  S.mode = 'play'; UI.show(null); S.phase = 'inter'; S.pt = 3.4; heal(P.st.maxhp * .12); giveAmmo(.15); if (S.mis) return Mision.sigue(); const g = UNLOCK[S.wave]; if (g && !P.own[g]) { P.own[g] = true; P.ammo[g] = WEAPONS[g].start; UI.msg('ARMA NUEVA: ' + WEAPONS[g].n, Tac.on ? `Disparo alterno: ${WEAPONS[g].alt.toLowerCase()}` : `Tecla ${g + 1}. Clic derecho: ${WEAPONS[g].alt.toLowerCase()}`, 'arm', 3.2); Snd.play('arm'); setGun(g); }
  const w = S.wave + 1; if (Math.floor((w - 1) / 5) !== Math.floor((w - 2) / 5)) { setSector(w); UI.msg(SECTORS[S.sec].n, g ? `Arma nueva: ${WEAPONS[g].n}${Tac.on ? '' : `, tecla ${g + 1}`}` : 'Los enemigos se adaptan', 'arm', 3.2); } if (World.load(LAYOUT(w))) Snd.play('charge');
}
function goEndless() {
  if (Net.host) { if ([...Net.peers.values()].some(q => q.lob)) return UI.coopAviso('Alguien ya volvió al lobby. Vuelvan todos y empiecen otra.'); Net.puerta(false); }
  S.endless = true; S.picks = 2; S.rr++; Input.lock(); if (Net.on) { Net.fin('inf'); return Net.eligen(); } offer(); }

/* ---------- final ---------- */
function gameOver(t = 'CAÍSTE') { if (S.ovl) { S.ovl = false; UI.show(null); } S.mode = 'dead'; S.pt = 2.4; P.hp = 0; Snd.play('dead'); Snd.int = 0; Snd.boss = false; FX.shake(1); UI.msg(t, '', 'boss', 2.2); }
function endGame(win, motivo) {
  Logros.fin(); const lg = Logros.nuevos; const pr = Logros.premios; $('#eLog').classList.toggle('hide', !lg.length && !pr.length); $('#eLog').textContent = [lg.length ? (lg.length > 1 ? 'Logros nuevos: ' : 'Logro nuevo: ') + lg.map(l => l.n).join(', ') : '', pr.length ? (pr.length > 1 ? 'Premios nuevos: ' : 'Premio nuevo: ') + pr.map(l => l.n).join(', ') : ''].filter(Boolean).join('. ');
  S.mode = win ? 'win' : 'over'; Input.unlock(); Snd.int = 0; Snd.boss = false; const rec = store.get('rec', []), me = { name: CFG.name || 'Anónimo', score: S.score, wave: S.wave, diff: S.diff, seed: S.seed || '', id: Date.now() }, best = !rec.some(r => r.diff === S.diff && r.score >= S.score); /* récord propio en esta dificultad */ if (!window.BOT && !Net.on && !S.mis) { if (S.recId) { const i = rec.findIndex(r => r.id === S.recId); if (i >= 0 && !win && S.endless) rec.splice(i, 1); } rec.push(me); rec.sort((a, b) => b.score - a.score); store.set('rec', rec.slice(0, 40)); } S.recId = win ? me.id : 0;
  $('#eT').textContent = win ? 'ESCAPASTE' : best && !Net.on ? 'NUEVO RÉCORD' : 'FIN DE LA PARTIDA'; $('#eS').textContent = motivo || (win ? 'El Eclipse cayó y la plataforma sigue en pie.' : Net.on ? `Llegaron juntos a la oleada ${S.wave}.` : `Llegaste a la oleada ${S.wave}${S.seed ? ` del reto ${Rec.nom(S.seed)}` : ''}.`); if (S.mis && !motivo) { const f = Mision.fin(win); $('#eT').textContent = f.t; $('#eS').textContent = f.s; } const T = Math.floor(S.run);
  const du = S.mis === 'duelo'; $('#eSt').innerHTML = [...(du ? Duelo.datos() : [['Puntos', fmt(S.score)], ['Enemigos', fmt(S.kills)]]), ['Precisión', Math.min(100, Math.round(S.hits / Math.max(1, S.shots) * 100)) + ' %'], ['Tiempo', `${Math.floor(T / 60)}:${String(T % 60).padStart(2, '0')}`], ['Daño hecho', fmt(S.dmgOut)], ['Daño recibido', fmt(S.dmgIn)], ['Mejor racha', S.top], ...(du ? [] : [['Mejoras', Object.values(P.ups).reduce((a, b) => a + b, 0)]])].map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join(''); if (Net.on) $('#eTb').innerHTML = UI.equipoFin(); else if (S.mis) $('#eTb').innerHTML = ''; else UI.recs($('#eTb'), { d: S.diff, reto: S.seed || '', envio: !window.BOT && Rec.on() && S.score > 0 ? Rec.enviar({ ...me, t: S.run }) : null }); $('#eRet').classList.add('hide'); $('#retar').classList.toggle('hide', Net.on || !Rec.esDia(S.seed)); $('#endless').classList.toggle('hide', !win || Net.guest || !!motivo || !!S.mis); $('#again').classList.toggle('hide', Net.guest || !!motivo); $('#aLob').classList.toggle('hide', !Lobby.vino || !!motivo); $('#aLob').classList.toggle('go', Net.on); $('#again').classList.toggle('go', !Net.on); if (Net.host) Net.puerta(true); UI.show('end'); UI.clear2d();
}

/* ---------- ciclo ---------- */
function step(dt) {
  S.t += dt; Net.tick(dt); if (Net.on) S.stop = S.slowT = P.slowT = 0; const pl = S.mode === 'play' || S.mode === 'dead'; if (S.stop > 0) { S.stop -= dt; if (pl) dt *= .12; } S.slowT = Math.max(0, S.slowT - dt); const slow = S.slowT > 0, ref = P.slowT > 0, ov = P.over > 0; const tw = Net.on ? 1 : S.mode === 'dead' ? .3 : slow ? .3 : ov ? .4 : ref ? .35 : 1, tp = slow ? .45 : ref ? .85 : 1; S.tw = damp(S.tw, tw, 14, dt); S.tp = damp(S.tp, tp, 14, dt); Snd.slow = S.tw; const dw = dt * S.tw, dp = dt * S.tp;
  if (pl) {
    if (S.mode === 'play') { S.run += dt; updPlayer(dp); Logros.mira(); S.top = Math.max(S.top, S.combo); if (S.comboT > 0 && S.phase === 'fight') { S.comboT -= dt * (1 + S.rank * .13); if (S.comboT <= 0) { S.combo = S.rank = 0; } } } else { S.pt -= dt; P.landB = damp(P.landB, -1.25, 4, dt); P.tilt = damp(P.tilt, .5, 3, dt); if (S.pt <= 0) endGame(false); }
    if (S.mode === 'play' || S.mode === 'dead') { for (let i = Later.length - 1; i >= 0; i--) { Later[i].t -= dw; if (Later[i].t <= 0) { const f = Later[i].f; Later.splice(i, 1); f(); } } if (!Lobby.on && S.mis !== 'duelo') updFoes(dw); updShots(dp, dw); updHoles(dp); updPick(dp); for (let i = Zones.length - 1; i >= 0; i--) if ((Zones[i].t -= dw) <= 0) Zones.splice(i, 1); if (Lobby.on) Lobby.tick(dt); else if (S.mode === 'play') S.mis ? Mision.tick(dt) : runWave(dt); }
  }
  World.update(dt); if (World.t < 3.6 && Math.random() < .3) FX.shake(.03); FX.update(pl ? dt * lerp(S.tw, 1, .35) : dt); R.tick(dt); S.hit = Math.max(0, S.hit - dt); blendTheme(dt); Snd.beat = Math.max(0, Snd.beat - dt * 4);
  const p = R.post, low = S.mode === 'play' && !P.down && P.hp < P.st.maxhp * .3 ? 1 : 0; p.hurt = (P.hurtT || 0) * .8; p.low = damp(p.low, low * .5, 5, dt); p.chroma = damp(p.chroma, P.over > 0 ? .12 : 0, 6, dt); p.over = damp(p.over, P.over > 0 ? 1 : ref ? .5 : 0, 8, dt); p.flash = damp(p.flash, 0, 6, dt); p.fade = damp(p.fade, S.mode === 'dead' ? .55 : 0, S.mode === 'dead' ? 1.4 : 5, dt);
}
function camera(dt) {
  const t = S.t; if (S.mode === 'menu') { cam.x = Math.sin(t * .13) * 2.5; cam.z = 18; cam.y = 2.1 + Math.sin(t * .21) * .5; cam.yaw = .06 + Math.sin(t * .1) * .07; cam.pitch = .13; cam.roll = 0; cam.fov = 1.25; cam.gunFov = 0; return; }
  const s = FX.trauma * FX.trauma, n = k => Math.sin(t * 37 + k * 9) * .6 + Math.sin(t * 61 + k * 4) * .4; const vf = P.fov * Math.PI / 180, vert = 2 * Math.atan(Math.tan(vf / 2) / Math.max(1.2, innerWidth / innerHeight)); const kick = (P.dashT > 0 ? .13 : 0) + (P.over > 0 ? .05 : 0); cam.fk = damp(cam.fk || 0, kick, 12, dt); cam.x = P.x + n(1) * s * .22; cam.y = eyeY() + Math.sin(P.bob * 2) * .022 * P.bobA + n(2) * s * .22; cam.z = P.z + n(3) * s * .22; cam.yaw = P.yaw + n(4) * s * .04; cam.pitch = clamp(P.pitch + n(5) * s * .04, -1.55, 1.55); cam.roll = P.tilt + n(6) * s * .06; cam.fov = lerp(vert, .36, P.zoom) + cam.fk; cam.gunFov = S.mode === 'dead' || P.down || S.mode === 'over' || S.mode === 'win' ? 0 : .95;
}
function draw() {
  R.begin(); const t = S.t; World.draw(t, Snd.beat); if (S.mode !== 'menu') { if (Lobby.on) Lobby.draw(t); else { if (S.mis) Mision.draw(t); if (S.mis !== 'duelo') for (const e of E) drawFoe(e); } for (const D of Dying) drawFoe(D.e); drawShots(t); drawHaz(t); drawHoles(t); drawPick(t); drawAllies(t); Net.draw(t); if (cam.gunFov) drawGun(cam, t); } else demoFoes(t);
  FX.draw(); R.fx(); R.render(cam, t % 2000, Snd.beat); Snd.ear(cam.x, cam.z, cam.yaw);
}
/* desfile de enemigos detrás del menú */
const demo = []; function demoFoes(t) { if (!demo.length) ['bruto', 'centinela', 'rastrero', 'dron', 'vigia', 'rastrero', 'mortero', 'tejedora'].forEach((k, i) => demo.push({ k, i, y: FOES[k].fly ? 3.4 : 0, vx: 1, vz: 1, h: FOES[k].h, r: FOES[k].r, hs: [], born: 0, app: 1, flash: 0, stun: 0, chill: 0, link: 0, rec: 0, st: '' })); for (const e of demo) { e.x = -1.5 + e.i * 2.35; e.z = 8.5 - (e.i % 3) * 2.6 + Math.abs(e.i - 4) * .5; if (!FOES[e.k].fly) e.y = World.ground(e.x, e.z, 1); else e.y = 3.1 + Math.sin(t + e.i) * .4; e.t = t + e.i; e.legs = 1 + e.i; e.vx = e.vz = 0; e.yaw = yawTo(cam.x - e.x, cam.z - e.z) + Math.sin(t * .5 + e.i) * .25; drawFoe(e); } }

const Q = { acc: 0, n: 0, good: 0, cap: 1 };
function adapt(ms) {
  if (ms > 110) { Q.acc = Q.n = 0; return; } /* ventana tapada o en segundo plano */
  Q.acc += ms; Q.n++; if (Q.acc < 900) return; const a = Q.acc / Q.n; S.fps = 1000 / a; Q.acc = Q.n = 0; if (!R.q.auto || S.mode === 'pause') return;
  if (Tac.on && a > 24 && R.scale <= .5) { if (R.q.reflect) R.q.reflect = false; else R.q.shadows = false; } /* celulares justos: primero se van los reflejos y luego las sombras */
  if (a > 18.6 && R.scale > .5) { Q.cap = Math.max(.55, R.scale * .97); R.scale = Math.max(.5, R.scale * (a > 24 ? .8 : .9)); Q.good = 0; } else if (a < 17.3) { if (++Q.good > 9 && R.scale < Q.cap - .04) { R.scale = Math.min(Q.cap, R.scale * 1.06); Q.good = 4; } }
}
let lastT = 0;
function frame(now) {
  requestAnimationFrame(frame); const ms = Math.min(200, now - lastT); lastT = now; if (document.hidden) return; adapt(ms); tickFrame(Math.min(.05, ms / 1000));
}
function tickFrame(dt, oculto) {
  if (Tac.girar() && !Net.on) return Input.end(); if (window.BOT) window.BOT(dt); Tac.tick(dt); if (S.ovl) { Input.k = {}; Input.b = [false, false, false]; Input.end(); } if (S.mode === 'pause') { Input.end(); return; }
  if (S.mode === 'pick') { UI.cursor(Input); for (let i = 0; i < 3; i++) if (Input.hit['Digit' + (i + 1)]) choose(i); if (Input.hit.KeyR) reroll(); if (Input.hit.Escape) pause(); }
  else if (S.mode === 'play' && Input.hit.Escape && !Input.locked) pause();
  const n = dt > .026 ? 2 : 1; for (let i = 0; i < n; i++) { step(dt / n); if (i < n - 1) { Input.mx = Input.my = Input.wheel = 0; Input.hit = {}; Input.bHit = [false, false, false]; } } Input.end(); if (oculto) return; camera(dt); draw(); if ((S.mode === 'play' || S.mode === 'dead') && !S.ovl) UI.hud(dt, S.t);
}
(function boot() {
  try { R.scale = CFG.scale || (matchMedia('(pointer:coarse)').matches ? .65 : .85); R.init($('#c')); } catch (e) { $('#load').textContent = 'No se pudo iniciar: ' + e.message; console.error(e); return; }
  Input.init($('#c')); Input.onlock = l => { if (!l && (S.mode === 'play' || S.mode === 'pick')) pause(); }; addEventListener('mousedown', () => { if (S.mode === 'play' && !Input.locked && !S.ovl) Input.lock(); }); addEventListener('beforeunload', e => { if ((Net.live || Lobby.on) && Net.host && Net.peers.size && S.mode !== 'over') e.preventDefault(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && !window.BOT) pause(); });
  $('#c').addEventListener('webglcontextlost', e => { e.preventDefault(); const d = document.createElement('div'); d.id = 'load'; d.textContent = 'El equipo soltó la imagen del juego. Toca aquí para volver a cargar.'; d.onclick = () => location.reload(); document.body.append(d); pause(); });
  resetPlayer(); UI.init(); Tac.init(); applyCfg(); toMenu(); $('#load').remove(); UI.coopInit(); Rec.pendientes(); requestAnimationFrame(t => { lastT = t; frame(t); });
})();
