'use strict';
/* Estado general, daño, proyectiles, explosiones y objetos */
const S = { mode: 'menu', t: 0, wave: 0, score: 0, kills: 0, combo: 0, comboT: 0, rank: 0, best: 0, diff: 0, tw: 1, tp: 1, hit: 0, hitK: 0, stop: 0, rng: Math.random, shots: 0, hits: 0, dmgOut: 0, dmgIn: 0, run: 0, inds: [] };
const E = [], Shots = [], Pick = [], Later = [], Zones = [];
const later = (t, f) => Later.push({ t, f });
const inRange = (e, x, y, z) => hypot3(e.x - x, e.y + e.h / 2 - y, e.z - z);
const alive = e => !e.dead && e.born <= 0;

function near(x, y, z, r, not) { let b = null, bd = r; for (const e of E) { if (!alive(e) || e === not || (not && not.has && not.has(e))) continue; const c = e.aim ? e.aim() : [e.x, e.y + e.h / 2, e.z], d = hypot3(c[0] - x, c[1] - y, c[2] - z); if (d < bd) { bd = d; b = e; } } return b; }
const aimAt = e => e.aim ? e.aim() : [e.x, e.y + e.h * .5, e.z];

function hurt(e, d, o = {}) {
  if (e.dead || e.born > 0 || S.mode === 'dead') return 0; if (e.riv !== undefined) return Duelo.pega(e, d, o);
  const gun = o.src === 'gun', st = P.st, x = o.x ?? e.x, y = o.y ?? e.y + e.h / 2, z = o.z ?? e.z;
  if (e.guard && o.dx !== undefined && e.guard(o)) { Snd.play('clank', e, .7, .05); FX.burst(x, y, z, 5, COL.yel, 7, .04, .25, 8, 3); if (gun) { S.hit = .12; S.hitK = 3; } FX.num(x, y, z, 'BLOQUEO', 'blk'); return 0; }
  d *= P.mul; if (o.part) d *= o.part; if (e.link > 0) d *= .35; if (e.armor) d *= e.armor;
  let crit = false; const pc = o.pc ?? 1; if (o.weak) d *= 1.7 * st.head; if ((gun || o.src === 'drone') && Math.random() < st.crit) { crit = true; d *= st.critM; }
  if (e.chill > 0 && o.weak) d *= 1.2;
  e.hp -= d; S.dmgOut += d; e.flash = Math.min(.8, (e.flash || 0) + (e.boss ? .12 : .4)); e.last = { x: (o.dx || 0), z: (o.dz || 0) };
  if (gun && e.k === 'fundidor' && !(e.sof > 0)) { Snd.play('clank', e, .35, .09); if (Math.random() < .3) FX.burst(x, y, z, 3, COL.yel, 6, .04, .2, 8, 3); }
  if (gun && o.weak && e.k !== 'caja') Logros.debil();
  if (gun) { S.hit = .14; S.hitK = o.weak || crit ? 1 : 0; Snd.play(o.weak || crit ? 'crit' : 'hit', null, .55, .035); if (o.knock && !e.boss) { const k = o.knock / (1 + e.hpm / 90); knock(e, o.dx * k, o.dz * k); } }
  if (!P.over) P.ult = Math.min(1, P.ult + d / (2300 + S.wave * 340) * st.ult);
  if (!o.quiet) { if (e.num && e.num.t < .13 && !crit && FX.nums.includes(e.num)) { e.num.v += d; e.num.t = Math.min(e.num.t, .02); if (o.weak) e.num.cls = 'wk'; } else { FX.num(x, y, z, d, crit ? 'cr' : o.weak ? 'wk' : o.src === 'burn' ? 'bn' : e.k === 'fundidor' && !(e.sof > 0) ? 'blk' : ''); if (!crit) e.num = FX.nums[FX.nums.length - 1]; } }
  if (gun) {
    if (Math.random() < st.burn * pc) { e.burn = 3; e.bby = Net.me; Net.flag(e, 1); if (P.syn.burnchill && e.chill > 0) { e.chill = 0; e.burn = 0; Net.flag(e, 4); later(.02, () => explode(...aimAt(e), 4.2, 90, 0, COL.ice)); } }
    if (Math.random() < st.chill * pc) { if (e.chill <= 0) Snd.play('freeze', e, .5, .1); e.chill = 2.6; Net.flag(e, 2); }
    if (Math.random() < st.shock * pc || (crit && P.syn.shockcrit && Math.random() < .3 + pc)) chain(e, 34, 3);
  }
  if (st.exec && !e.boss && e.hp < e.hpm * .12 * st.exec) { e.hp = 0; if (Net.guest) d = 1e6; }
  if (e.mun) return d; /* muñeco del lobby: aguanta todo */
  if (Net.guest) { Net.hit(e, d, o); e.hp = Math.max(1, e.hp); return d; }
  if (e.hp <= 0) die(e, o); return d;
}
const knock = (e, x, z) => { if (e.riv !== undefined) return Duelo.empuja(e, x, z); if (Net.guest) return Net.kn(e, x, z); e.kx = (e.kx || 0) + x; e.kz = (e.kz || 0) + z; };
function chain(e, d, n, skip) {
  const seen = skip || new Set([e]); let a = aimAt(e); Snd.play('zap', e, .5, .06);
  for (let i = 0; i < n; i++) { const t = near(a[0], a[1], a[2], 9, seen); if (!t) break; seen.add(t); const b = aimAt(t); FX.bolt(a, b, COL.ice, .07, .16, .6); hurt(t, d, { src: 'chain' }); a = b; } FX.light(...a, 8, COL.ice, 6, .14);
}
function die(e, o) {
  if (e.dead || Net.guest) return; e.dead = true;
  if (!e.minor) {
    S.kills++; S.combo++; S.comboT = 4.6; const r0 = S.rank; while (S.rank < RANKS.length - 1 && S.combo >= RANKS[S.rank + 1].at) S.rank++; if (S.rank > r0) { Snd.play('rank'); UI.rank(); }
  }
  const pts = Math.round(FOES[e.k].sc * (e.elite ? 2 : 1) * RANKS[S.rank].m * DIFF[S.diff].sc / 10) * 10; S.score += pts;
  dieFx(e, o, Net.muere(e, o)); if (e.boss) return; if (e.onDie) e.onDie(e); if (e.elite && e.elite.id === 'exp') { const c = aimAt(e); later(.12, () => foeBoom(...c, 4.5, 24, COL.amb)); }
}
/* lo que se ve y lo que gana cada jugador cuando cae un enemigo */
function dieFx(e, o, mine) {
  if (mine) Logros.cae(e);
  const c = aimAt(e), d = hypot3(c[0] - P.x, c[1] - P.y - 1, c[2] - P.z); if (mine && P.st.steal) heal(P.st.steal);
  if (e.boss) { bossDeath(e); return; }
  const cap = []; R.capture(cap); drawFoe(e, true); R.capture(null); for (const m in R.mesh) for (const l of [0, 1]) R.mesh[m].b[l].n = 0; FX.shatter(cap, c[0], c[1], c[2], o.src === 'boom' ? 1.9 : 1.1, (o.dx || 0) * 16, (o.dz || 0) * 16);
  FX.burst(c[0], c[1], c[2], 18, FOES[e.k].eye || COL.red, 9, .07, .5, 12, 4, (o.dx || 0) * .5, .2, (o.dz || 0) * .5); FX.light(c[0], c[1], c[2], 9, COL.amb, 9, .16); R.pulse(c[0], c[2], .55, 13); Snd.play('kill', { x: c[0], z: c[2] }, .8, .03); S.stop = Math.max(S.stop, .022);
  if (mine && P.st.boom && Math.random() < P.st.boom) later(.08, () => explode(c[0], c[1], c[2], 4 * P.st.splash, 70, 0, COL.amb));
  if (!e.minor) { const close = d < 7.5; if (Math.random() < ((close ? .75 : .2) + (P.hp < P.st.maxhp * .35 ? .22 : 0)) * Net.loot) drop('hp', ...c, close ? 9 : 7); if (Math.random() < (.46 + (e.elite ? .5 : 0)) * Net.loot) drop('ammo', ...c, .09); if (e.elite) drop('hp', ...c, 20); }
}
function drop(k, x, y, z, v) { const a = rnd(TAU); Pick.push({ k, x, y, z, v, vx: Math.cos(a) * 3, vy: 5, vz: Math.sin(a) * 3, t: 0 }); }
function heal(v) { if (!P.down) P.hp = Math.min(P.st.maxhp, P.hp + v); }

/* disparo instantáneo; atraviesa y rebota según las mejoras */
function hitscan(ox, oy, oz, dx, dy, dz, dmg, o = {}) {
  const w = World.ray(ox, oy, oz, dx, dy, dz, o.max || 120), L = []; for (const e of E) {
    if (!alive(e)) continue; let bt = 1e9, bs = null; for (const s of e.hs) { const px = s[0] - ox, py = s[1] - oy, pz = s[2] - oz, b = px * dx + py * dy + pz * dz; const r = s[3] + (o.fat || .06), c = px * px + py * py + pz * pz - r * r; if (b < 0 && c > 0) continue; const D = b * b - c; if (D < 0) continue; const t = Math.max(0, b - Math.sqrt(D)) - (s[4] ? .55 : 0); if (t < bt) { bt = t; bs = s; } } if (bs && bt < w.t) L.push([bt, e, bs]);
  }
  L.sort((a, b) => a[0] - b[0]); let n = 1 + (o.all ? 99 : P.st.pierce), end = w.t, hit = false;
  for (const [t, e, s] of L) { const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t; hit = true; hurt(e, dmg, { x, y, z, dx, dy, dz, weak: s[4], part: s[5], src: 'gun', pc: o.pc, knock: o.knock }); FX.burst(x, y, z, 4, o.col || COL.amb, 6, .045, .3, 10, 3, -dx * .6, .2, -dz * .6); if (--n <= 0) { end = t; }
    if (!o.noRic && (P.syn.ricopierce || Math.random() < P.st.rico)) { let a = [x, y, z], sk = new Set([e]); for (let i = 0; i < (P.syn.ricopierce ? 2 : 1); i++) { const q = near(...a, 14, sk); if (!q) break; sk.add(q); const b = aimAt(q); FX.beam(a, b, .045, .1, o.col || COL.yel, 1.6); hurt(q, dmg * .6, { x: b[0], y: b[1], z: b[2], src: 'chain' }); a = b; } }
    if (n <= 0) break; }
  const x = ox + dx * end, y = oy + dy * end, z = oz + dz * end;
  if (end === w.t && w.n && !o.quiet) { FX.burst(x, y, z, 5, o.col || COL.amb, 6, .04, .35, 14, 2.5, w.n[0] * .8, w.n[1] * .8, w.n[2] * .8); if (Math.random() < .3) FX.smoke(x, y, z, 1, .6, .25, .5); }
  return { x, y, z, hit, t: end };
}
function explode(x, y, z, r, dmg, team, col = COL.amb, o = {}) {
  FX.boom(x, y, z, r, col);
  if (team === 0) { if (Net.on) Net.fx(['x', +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), +r.toFixed(1), Math.max(0, Object.values(COL).indexOf(col))]); for (const e of E.slice()) { if (!alive(e)) continue; let b = 1e9; for (const s of e.hs) b = Math.min(b, hypot3(s[0] - x, s[1] - y, s[2] - z) - s[3]); if (b < r) { const c = aimAt(e), l = Math.hypot(c[0] - x, c[2] - z) || 1; hurt(e, dmg * (1 - .55 * clamp(b / r, 0, 1)), { src: 'boom', dx: undefined }); if (!e.boss) { const k = 13 * (1 - Math.max(0, b) / r) / (1 + e.hpm / 160); knock(e, (c[0] - x) / l * k, (c[2] - z) / l * k); } } }
    const d = hypot3(P.x - x, P.y + .9 - y, P.z - z); if (d < r && o.self !== false && !P.down) { const k = (1 - d / r) * 15; P.vx += (P.x - x) / (d + .3) * k; P.vz += (P.z - z) / (d + .3) * k; P.vy = Math.max(P.vy, k * .95); P.ground = false; } }
  else { if (!Net.guest) Mision.onda(x, y, z, r, dmg); const d = Math.max(0, hypot3(P.x - x, P.y + .9 - y, P.z - z) - .4); if (d < r) hurtP(dmg * (1 - .5 * d / r), x, z); if (o.ff && !Net.guest) for (const e of E.slice()) if (alive(e) && !e.boss && e !== o.ff && inRange(e, x, y, z) < r) hurt(e, 70, { src: 'boom' }); }
}
const foeBoom = (x, y, z, r, dmg, col, o) => { if (Net.host) Net.ev(['x', x, y, z, r, dmg, Math.max(0, Object.values(COL).indexOf(col))]); explode(x, y, z, r, dmg, 1, col, o); };
const racha = () => { S.combo = Math.max(0, S.combo - 3); S.rank = 0; while (S.rank < RANKS.length - 1 && S.combo >= RANKS[S.rank + 1].at) S.rank++; };
function hurtP(d, x, z) {
  if (P.inv > 0 || S.mode !== 'play' || P.god || P.down) return; d *= DIFF[S.diff].dmg * (1 + .04 * (S.wave - 1)); P.hp -= d; S.dmgIn += d; P.inv = .28; P.hurtT = Math.min(1, .45 + d / 45); FX.shake(.22 + d / 90); Snd.play('hurt', null, .8, .1);
  S.inds.push({ x, z, t: 1.1 }); if (Net.guest) Net.ev(['o']); else racha();
  if (P.st.thorn) { FX.ring(P.x, P.y + .8, P.z, .5, 30, .35, COL.red, 2); for (const e of E.slice()) if (alive(e) && inRange(e, P.x, P.y + 1, P.z) < 8) hurt(e, 90 * P.st.thorn, { src: 'thorn' }); }
  if (P.st.time && P.timeCd <= 0) { P.timeCd = 12; P.slowT = 2; }
  if (P.hp <= 0) { if (P.st.rev && !P.revUsed) { P.revUsed = true; P.hp = P.st.maxhp; P.inv = 2.5; R.post.flash = .8; explode(P.x, P.y + 1, P.z, 14, 260, 0, COL.yel, { self: false }); UI.msg('SEGUNDA OPORTUNIDAD', 'Esta vez que no te toquen'); } else if (Net.on) goDown(); else gameOver(); }
}
/* en cooperativo quien cae espera a que lo levanten */
function goDown() { P.down = true; P.rv = 0; P.hp = 0; P.over = 0; P.charge = 0; P.inv = 0; Snd.play('dead'); FX.shake(.8); UI.msg('CAÍSTE', 'Revives si alguien se queda a tu lado', 'boss', 3); }

/* ---------- proyectiles ---------- */
function shoot(o) { const s = { r: .18, life: 6, team: 1, col: COL.red, dmg: 10, grav: 0, t: 0, tp: Tg.id, ...o }; Shots.push(s); Net.tiro(s); }
function eShot(x, y, z, tx, ty, tz, sp, dmg, o = {}) { const dx = tx - x, dy = ty - y, dz = tz - z, l = hypot3(dx, dy, dz) || 1; shoot({ x, y, z, vx: dx / l * sp, vy: dy / l * sp, vz: dz / l * sp, dmg, r: .24, ...o }); }
/* tiro parabólico que cae en un punto en T segundos */
function lob(x, y, z, tx, tz, T, dmg, r, col = COL.amb) { const g = 18, ty = World.ground(tx, tz, 20); shoot({ x, y, z, vx: (tx - x) / T, vz: (tz - z) / T, vy: (ty - y + .5 * g * T * T) / T, grav: g, dmg, r: .32, splash: r, col, life: T + .5, lob: 1 }); Zones.push({ x: tx, y: ty, z: tz, r, t: T, max: T, col }); }
function updShots(dtP, dtW) {
  for (let i = Shots.length - 1; i >= 0; i--) {
    const s = Shots[i]; if (!s) continue; /* un jefe al morir vacía la lista */ const dt = s.team ? dtW : dtP; s.t += dt; s.life -= dt; let dead = s.life <= 0, boom = dead && s.splash;
    if (s.home && s.t > .12) { const h = s.team ? Net.who(s.tp) : 0, T = s.team ? { c: [h.x, h.y + 1.1, h.z] } : (s.tg && alive(s.tg) ? { c: aimAt(s.tg) } : (s.tg = s.vis && S.mis === 'duelo' ? Duelo.persigue(s) : near(s.x, s.y, s.z, 40)) ? { c: aimAt(s.tg) } : null); if (T) { const sp = hypot3(s.vx, s.vy, s.vz), dx = T.c[0] - s.x, dy = T.c[1] - s.y, dz = T.c[2] - s.z, l = hypot3(dx, dy, dz) || 1, k = 1 - Math.exp(-s.home * dt); s.vx = lerp(s.vx, dx / l * sp, k); s.vy = lerp(s.vy, dy / l * sp, k); s.vz = lerp(s.vz, dz / l * sp, k); const n = sp / (hypot3(s.vx, s.vy, s.vz) || 1); s.vx *= n; s.vy *= n; s.vz *= n; } }
    s.vy -= s.grav * dt; const mv = hypot3(s.vx, s.vy, s.vz) * dt, st = Math.max(1, Math.ceil(mv / .5));
    for (let k = 0; k < st && !dead; k++) {
      const h = dt / st; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
      if (!s.ghost && World.inside(s.x, s.y, s.z, s.lob ? .05 : s.r * .4)) { if (s.bounce > 0) { s.bounce--; s.x -= s.vx * h; s.y -= s.vy * h; s.z -= s.vz * h; const w = World.ray(s.x, s.y, s.z, ...(l => [s.vx / l, s.vy / l, s.vz / l])(hypot3(s.vx, s.vy, s.vz) || 1), 2); const n = w.n || [0, 1, 0], v = s.vx * n[0] + s.vy * n[1] + s.vz * n[2]; s.vx = (s.vx - 2 * v * n[0]) * .6; s.vy = (s.vy - 2 * v * n[1]) * .6; s.vz = (s.vz - 2 * v * n[2]) * .6; } else { dead = true; boom = true; } }
      if (s.team === 0) { if (!s.orb) for (const e of E) { if (!alive(e) || s.vis && e.riv !== undefined && e.riv === s.de) continue; for (const q of e.hs) if (hypot3(q[0] - s.x, q[1] - s.y, q[2] - s.z) < q[3] + s.r) { dead = boom = true; const l = hypot3(s.vx, s.vy, s.vz) || 1; s.direct = e; if (!s.vis) hurt(e, s.dmg, { x: s.x, y: s.y, z: s.z, dx: s.vx / l, dy: s.vy / l, dz: s.vz / l, src: 'gun', weak: q[4], part: q[5] }); break; } if (dead) break; } }
      else if (!s.lob && Mision.choca(s)) { dead = true; if (!s.splash) Mision.golpe(s.dmg); else boom = true; }
      else if (!s.lob) { const cy = clamp(s.y, P.y + .3, P.y + 1.55); if (hypot3(s.x - P.x, s.y - cy, s.z - P.z) < s.r * .75 + .34) { if (P.inv <= 0 || P.dashT <= 0) dead = boom = true; if (!s.splash) hurtP(s.dmg, s.x - s.vx, s.z - s.vz); } }
      if (Math.hypot(s.x, s.z) > 60 || s.y < -20 || s.y > 70) dead = true;
    }
    if (s.orb) { s.zt = (s.zt || 0) - dt; if (s.zt <= 0) { s.zt = .14; let c = 0; for (const e of E.slice()) if (alive(e) && inRange(e, s.x, s.y, s.z) < 7.5 + e.r && c++ < 5) { const b = aimAt(e); FX.bolt([s.x, s.y, s.z], b, COL.ice, .06, .14, .5); if (!s.vis) hurt(e, 21, { src: 'gun', pc: .2, dx: 0, dy: 0, dz: 0, x: b[0], y: b[1], z: b[2] }); } if (c) Snd.play('zap', s, .5, .1); } }
    if (s.trail) FX.p(s.x, s.y, s.z, rnd(-.6, .6), rnd(-.6, .6), rnd(-.6, .6), .35, .16, s.col, 2);
    if (s.smoke && Math.random() < .7) FX.smoke(s.x, s.y, s.z, 1, .4, .22, .6);
    if (dead) { if (s.vis) boom = false; if (boom && s.sing) singularity(s); else if (boom && s.splash) explode(s.x, s.y, s.z, s.splash, s.sd || s.dmg, s.team, s.col); else if (s.team) FX.burst(s.x, s.y, s.z, 6, s.col, 5, .06, .3, 6, 3); if (Shots[i] === s) Shots.splice(i, 1); }
  }
}
function drawShots(t) {
  for (const s of Shots) {
    const l = hypot3(s.vx, s.vy, s.vz) || 1;
    if (s.team) { R.layer(0); R.mat(3); R.put(R.mesh.ball, FR.I, s.x, s.y, s.z, s.r * 1.15, s.r * 1.15, s.r * 1.15, COL.wht, 2.2); R.seg(s.x, s.y, s.z, s.x, s.y, s.z, s.r * 2.9, 0, s.col[0], s.col[1], s.col[2], 1.7 + .3 * Math.sin(t * 30 + s.x)); R.seg(s.x, s.y, s.z, s.x - s.vx / l * s.r * 5, s.y - s.vy / l * s.r * 5, s.z - s.vz / l * s.r * 5, s.r * 1.1, 0, s.col[0], s.col[1], s.col[2], 1); }
    else if (s.orb) { R.layer(1); R.mat(4); R.put(R.mesh.ball, FR.I, s.x, s.y, s.z, 1.3, 1.3, 1.3, COL.ice, 1.6); R.seg(s.x, s.y, s.z, s.x, s.y, s.z, 1.5, 0, .4, .75, 1, 2); R.light(s.x, s.y, s.z, 12, 3, 5, 8); }
    else if (s.sing) { R.seg(s.x, s.y, s.z, s.x, s.y, s.z, .5, 0, .7, .3, 1, 2.6); R.light(s.x, s.y, s.z, 7, 3, 1, 6); }
    else { const F = FR.make(null, s.x, s.y, s.z, Math.asin(clamp(s.vy / l, -1, 1)), yawTo(s.vx, s.vz), t * 9); R.layer(0); R.mat(2, .6); R.put(R.mesh.oct, F, 0, 0, 0, .2, .55, .2, [.25, .25, .28], 0, -Math.PI / 2); R.mat(3); R.put(R.mesh.cone, F, 0, 0, -.36, .2, .2, .2, s.col, 3, -Math.PI / 2); R.seg(s.x, s.y, s.z, s.x - s.vx / l * 1.3, s.y - s.vy / l * 1.3, s.z - s.vz / l * 1.3, .24, 0, 1, .5, .15, 2.6); R.light(s.x, s.y, s.z, 8, 6, 2.6, .8); }
  }
  R.layer(1); R.mat(7); for (const z of Zones) { const u = 1 - z.t / z.max; R.put(R.mesh.ring, FR.I, z.x, z.y + .07, z.z, z.r, 1, z.r, z.col, 1.3); R.put(R.mesh.disc, FR.I, z.x, z.y + .06, z.z, z.r * u, 1, z.r * u, z.col, .3); } R.layer(0);
}

/* ---------- singularidad ---------- */
const Holes = [];
function singularity(s) { const h = { x: s.x, y: Math.max(1.6, s.y), z: s.z, t: 0, L: 2.3, r: (9 + 1.8 * (P.ups.sing || 0)), mine: true }; Holes.push(h); Net.fx(['o', +h.x.toFixed(2), +h.y.toFixed(2), +h.z.toFixed(2), h.r]); Snd.play('sing', s, 1); FX.light(s.x, s.y, s.z, 20, COL.vio, 14, .4); }
function updHoles(dt) {
  for (let i = Holes.length - 1; i >= 0; i--) {
    const h = Holes[i]; h.t += dt; h.tk = (h.tk || 0) - dt; const tick = h.tk <= 0; if (tick) h.tk = .2;
    for (const e of E.slice()) { if (!alive(e) || e.boss) continue; const c = aimAt(e), dx = h.x - c[0], dy = h.y - c[1], dz = h.z - c[2], l = hypot3(dx, dy, dz) || 1; if (l > h.r) continue; if (tick && h.mine) hurt(e, 9, { src: 'sing', quiet: true }); if (Net.guest || e.dead) continue; const k = 26 * dt * (1 - l / h.r * .5) / Math.sqrt(1 + e.hpm / 260); e.x += dx / l * Math.min(k, l); e.z += dz / l * Math.min(k, l); e.y += dy / l * Math.min(k, l) * .8; e.stun = Math.max(e.stun || 0, .25); }
    for (let j = Shots.length - 1; j >= 0; j--) { const s = Shots[j]; if (s.team && hypot3(s.x - h.x, s.y - h.y, s.z - h.z) < h.r * .8) { FX.beam([s.x, s.y, s.z], [h.x, h.y, h.z], .05, .15, COL.vio, 1.4); Shots.splice(j, 1); } }
    for (let k = 0; k < 3; k++) { const a = rnd(TAU), r = rnd(2, h.r * .7), y = rnd(-1.4, 1.4); FX.p(h.x + Math.cos(a) * r, h.y + y, h.z + Math.sin(a) * r, -Math.cos(a) * r * 2.4 - Math.sin(a) * 6, -y * 2.4, -Math.sin(a) * r * 2.4 + Math.cos(a) * 6, .4, .09, Math.random() < .5 ? COL.vio : COL.amb, 3.4, 0, 0, .05); }
    if (h.t >= h.L) { Holes.splice(i, 1); if (h.mine) explode(h.x, h.y, h.z, h.r * .8, 150 * (P.st.nova ? 3 : 1), 0, COL.vio, { self: false }); }
  }
}
function drawHoles(t) { for (const h of Holes) { const s = smooth(0, .25, h.t) * (1 + .06 * Math.sin(t * 40)) * (h.t > h.L - .25 ? (h.L - h.t) * 4 : 1); R.layer(0); R.mat(3); R.put(R.mesh.ball, FR.I, h.x, h.y, h.z, 1.7 * s, 1.7 * s, 1.7 * s, [0, 0, 0], 0); R.layer(1); R.mat(7); for (let i = 0; i < 3; i++) R.put(R.mesh.ring, FR.I, h.x, h.y, h.z, (1.15 + i * .5) * s, 1, (1.15 + i * .5) * s, i ? COL.vio : COL.amb, 2.6 - i * .7, .3 + .1 * i, t * 4, .2); R.seg(h.x, h.y, h.z, h.x, h.y, h.z, 3.2 * s, 0, .5, .2, 1, .5); R.light(h.x, h.y, h.z, 16, 7, 3, 12); } R.layer(0); }

/* ---------- objetos ---------- */
function updPick(dt) {
  const R0 = 3.4 * (1 + .7 * (P.ups.mag || 0)); for (let i = Pick.length - 1; i >= 0; i--) {
    const p = Pick[i]; p.t += dt; const dx = P.x - p.x, dy = P.y + .9 - p.y, dz = P.z - p.z, l = hypot3(dx, dy, dz) || 1;
    if ((l < R0 && p.t > .3) || S.sweep) { const v = Math.min(l / Math.max(dt, .001), 13 + p.t); p.x += dx / l * v * dt; p.y += dy / l * v * dt; p.z += dz / l * v * dt; } else { p.vy -= 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = World.ground(p.x, p.z, p.y + .3) + .45; if (p.y < g) { p.y = g; p.vy *= -.35; p.vx *= .7; p.vz *= .7; } }
    if (l < 1.15 && !P.down) { if (p.k === 'hp') { if (P.hp >= P.st.maxhp && !S.sweep) continue; heal(p.v * (1 + .4 * (P.ups.mag || 0))); Snd.play('heal', null, .6, .05); P.healT = .35; } else { giveAmmo(p.v); Snd.play('pick', null, .55, .05); } Pick.splice(i, 1); }
    else if (p.t > 24) Pick.splice(i, 1);
  }
}
function giveAmmo(f) { WEAPONS.forEach((w, i) => { if (w.max < 1e9) P.ammo[i] = Math.min(P.maxAmmo(i), P.ammo[i] + Math.ceil(w.max * f)); }); }
function drawPick(t) { R.layer(0); for (const p of Pick) { const c = p.k === 'hp' ? COL.grn : COL.amb, y = p.y + Math.sin(t * 3 + p.x) * .08, b = p.t > 20 && Math.sin(p.t * 18) < 0; if (b) continue; R.mat(3); if (p.k === 'hp') { const F = FR.make(null, p.x, y, p.z, 0, t * 2, 0); R.put(R.mesh.box, F, 0, 0, 0, .42, .14, .14, c, 2.4); R.put(R.mesh.box, F, 0, 0, 0, .14, .42, .14, c, 2.4); } else { const F = FR.make(null, p.x, y, p.z, 0, t * 2, .3); R.mat(2, .7); R.put(R.mesh.box, F, 0, 0, 0, .4, .26, .22, [.2, .17, .12], 0); R.mat(3); R.put(R.mesh.box, F, 0, .03, 0, .42, .06, .24, c, 2.2); } R.seg(p.x, y, p.z, p.x, y, p.z, .55, 0, c[0], c[1], c[2], .55); } }
