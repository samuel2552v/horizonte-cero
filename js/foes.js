'use strict';
/* Enemigos: comportamiento y modelos animados */
FOES.orbital = { n: 'Escudo', hp: 520, r: .9, h: 1.8, spd: 0, sc: 300, cost: 99, w: 999, wt: 0, fly: 7, dmg: 0, c: [.2, .08, .16] };
const EYE = { rastrero: COL.red, dron: COL.red, centinela: [1, .3, .08], bola: [1, .45, .05], mortero: [1, .6, .1], bruto: COL.mag, vigia: COL.vio, divisor: [.1, 1, .7], esquirla: [.1, 1, .7], tejedora: COL.yel, coloso: [1, .3, .06], serpiente: [.1, 1, .75], eclipse: COL.mag, orbital: COL.mag }; for (const k in EYE) FOES[k].eye = EYE[k];
const ELITE = [{ id: 'vel', c: COL.yel, n: 'Veloz' }, { id: 'bli', c: COL.cy, n: 'Blindado' }, { id: 'exp', c: COL.amb, n: 'Explosivo' }];
const Lasers = [], Waves = [], Dying = [];
let flowT = 0, Tg = P; /* Tg: jugador al que ataca el enemigo que se está moviendo */
const pushP = (x, y, z) => { P.vx += x; P.vz += z; if (y) { P.vy = y; P.ground = false; } };
function hitT(d, x, z, vx = 0, vy = 0, vz = 0) { if (Tg === Mision.nuc) return Mision.golpe(d); if (Tg !== P) return Net.ev(['g', Tg.id, d, x, z, vx, vy, vz]); hurtP(d, x, z); if (vx || vy || vz) pushP(vx, vy, vz); }
function snipeFx(o, D, t) { if (distSeg(P.x, P.y + .95, P.z, o, D, t) < .62) hurtP(FOES.vigia.dmg, o[0], o[2]); const b = [o[0] + D[0] * t, o[1] + D[1] * t, o[2] + D[2] * t]; FX.beam(o, b, .16, .4, COL.vio, 3); FX.burst(...b, 16, COL.vio, 8); Snd.play('snipe', { x: o[0], z: o[2] }, 1); }
const addWave = w => { Waves.push(w); if (Net.host) Net.ev(['W', w.x, w.z, w.r, w.sp, w.max, w.dmg, w.col]); };
const addLaser = L => { Lasers.push(L); if (Net.host) Net.ev(['L', L.x, L.z, L.y, L.yaw, L.w, L.warn, L.life, L.spin, L.dmg, L.off, L.own ? L.own.id : 0, L.col]); };
const addZone = z => { Zones.push(z); if (Net.host) Net.ev(['Z', z.x, z.y, z.z, z.r, z.t, z.col]); };

function spawnFoe(k, x, z, o = {}) {
  const f = FOES[k], w = S.wave, hp = f.hp * (f.boss ? 1 + Math.max(0, Math.floor((w - 1) / 15)) * 1.6 : (1 + .11 * (w - 1) + (w > 15 ? .02 * (w - 15) ** 1.7 : 0))) * DIFF[S.diff].hp * (Net.on ? 1 + (f.boss ? .75 : .15) * (Net.n - 1) : 1);
  const e = { k, x, z, y: f.fly || 0, vx: 0, vy: 0, vz: 0, yaw: yawTo(Tg.x - x, Tg.z - z), hp, hpm: hp, r: f.r, h: f.h, born: .85, app: 0, t: rnd(10), cd: rnd(.8, 2.4), st: '', at: 0, hs: [], boss: f.boss, flash: 0, stun: 0, burn: 0, chill: 0, link: 0, see: false, seeT: rnd(.2), side: Math.random() < .5 ? 1 : -1, spd: f.spd * rnd(.92, 1.08), legs: rnd(9), rec: 0, ...o };
  if (o.elite) { e.hp *= 1.7; e.hpm = e.hp; if (o.elite.id === 'vel') e.spd *= 1.4; if (o.elite.id === 'bli') e.armor = .55; }
  if (k === 'bruto') e.guard = q => { if (e.st === 'carga' || e.stun > 0 || e.st === 'golpe') return false; return q.dx * -Math.sin(e.yaw) + q.dz * -Math.cos(e.yaw) < -.3 && (q.y ?? 9) < e.y + 2.75; };
  if (k === 'divisor') e.onDie = () => { for (let i = 0; i < 3; i++) spawnFoe('esquirla', e.x + rnd(-1, 1), e.z + rnd(-1, 1), { y: e.y + .5, born: .05, minor: true, kx: rnd(-9, 9), kz: rnd(-9, 9) }); };
  if (f.boss) BOSS[k].init(e); E.push(e); if (!Net.guest) Net.nace(e); if (!f.boss && k !== 'orbital') { if (e.born > .3) { Snd.play('spawn', e, .6, .15); } } return e;
}

const AI = {
  rastrero(e, dt, c) {
    if (e.st === 'agache') { e.wx = e.wz = 0; e.at -= dt; e.yaw = turnTo(e.yaw, c.ya, 12 * dt); if (e.at <= 0) { e.st = 'salto'; e.at = 1; const T = .55, q = Math.min(1, 11 / c.d); e.vx = c.dx / T * q; e.vz = c.dz / T * q; e.vy = clamp((Tg.y - e.y) / T + 13 * T, 4, 12); e.bit = false; Snd.play('leap', e, .7); } return; }
    if (e.st === 'salto') { e.fly_ = true; e.at -= dt; if (!e.bit && c.D < 2.15) { e.bit = true; hitT(FOES.rastrero.dmg, e.x, e.z); } if (e.at < .5 && e.on) { e.st = ''; e.cd = rnd(1, 1.9); e.fly_ = false; } return; }
    chase(e, c, 1); if (c.d < 2.1 && Math.abs(Tg.y - e.y) < 1.6 && e.cd <= 0) { hitT(8, e.x, e.z); e.cd = .9; } if (c.d < 8.5 && c.d > 2 && e.cd <= 0 && e.see && Math.abs(Tg.y - e.y) < 5) { e.st = 'agache'; e.at = .34; }
  },
  dron(e, dt, c) {
    orbit(e, dt, c, 12, 4.6); if (e.st === 'apunta') { e.at -= dt; e.wx *= .3; e.wz *= .3; if (e.at <= 0) { e.st = ''; const n = S.wave > 6 ? 3 : 1; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .16, X = c.dx * Math.cos(a) - c.dz * Math.sin(a), Z = c.dx * Math.sin(a) + c.dz * Math.cos(a), T = c.D / 15 * .45; eShot(e.x, e.y + .4, e.z, e.x + X + Tg.vx * T, Tg.y + 1, e.z + Z + Tg.vz * T, 15, 10); } Snd.play('eshot', e, .7); e.cd = rnd(1.9, 3); } } else if (e.cd <= 0 && e.see && c.d < 30) { e.st = 'apunta'; e.at = .4; }
  },
  centinela(e, dt, c) {
    if (e.st === 'rafaga') { e.wx = e.wz = 0; e.yaw = turnTo(e.yaw, c.ya, 5 * dt); e.at -= dt; if (e.at <= 0) { const m = [e.x - Math.sin(e.yaw) * .9, e.y + 1.65, e.z - Math.cos(e.yaw) * .9], T = c.D / 21 * .5; eShot(...m, Tg.x + Tg.vx * T + rnd(-.4, .4), Tg.y + 1.1, Tg.z + Tg.vz * T + rnd(-.4, .4), 21, 9, { r: .19, col: [1, .3, .06] }); Snd.play('eshot', e, .65); e.rec = 1; e.n--; e.at = .13; if (e.n <= 0) { e.st = ''; e.cd = rnd(1.7, 2.8); } } return; }
    if (c.d > 15 || !e.see) chase(e, c, 1); else { const s = e.side; e.wx = (-c.nz * s - (c.d < 8 ? c.nx : 0)) * e.spd * .8; e.wz = (c.nx * s - (c.d < 8 ? c.nz : 0)) * e.spd * .8; e.yaw = turnTo(e.yaw, c.ya, 7 * dt); if (Math.random() < dt * .4) e.side *= -1; }
    if (e.cd <= 0 && e.see && c.d < 26) { e.st = 'rafaga'; e.at = .42; e.n = S.wave > 8 ? 5 : 3; Snd.play('beep', e, .3); }
  },
  bola(e, dt, c) {
    if (e.st === 'arma') { e.wx = e.wz = 0; e.at -= dt; if (e.at <= 0) { e.dead = true; foeBoom(e.x, e.y + .6, e.z, 5, FOES.bola.dmg, COL.amb, { ff: e }); } return; } chase(e, c, 1); e.roll = (e.roll || 0) + Math.hypot(e.vx, e.vz) * dt * 1.5; e.bp = (e.bp || 0) - dt; if (c.d < 14 && e.bp <= 0) { e.bp = clamp(c.d / 26, .1, .5); Snd.play('beep', e, .45, .05); } if (c.D < 2.9) { e.st = 'arma'; e.at = .36; Snd.play('beep', e, 1); }
  },
  mortero(e, dt, c) {
    if (e.st === 'tiro') { e.wx = e.wz = 0; e.at -= dt; e.yaw = turnTo(e.yaw, c.ya, 3 * dt); if (e.at <= 0) { lob(e.x, e.y + 1.9, e.z, clamp(Tg.x + Tg.vx * .7 + rnd(-2, 2), -33, 33), clamp(Tg.z + Tg.vz * .7 + rnd(-2, 2), -33, 33), 1.45, FOES.mortero.dmg, 3.4); Snd.play('meteoro', e, .5); e.rec = 1; e.n--; e.at = .42; if (e.n <= 0) { e.st = ''; e.cd = rnd(3, 4.4); } } return; }
    if (c.d < 12) { e.wx = -c.nx * e.spd * 1.5; e.wz = -c.nz * e.spd * 1.5; } else if (c.d > 26) chase(e, c, 1); else e.wx = e.wz = 0; e.yaw = turnTo(e.yaw, c.ya, 3 * dt); if (e.cd <= 0) { e.st = 'tiro'; e.at = .5; e.n = 3; }
  },
  bruto(e, dt, c) {
    if (e.st === 'golpe') { e.wx = e.wz = 0; e.at -= dt; e.yaw = turnTo(e.yaw, c.ya, 4 * dt); if (e.at <= 0) { e.st = 'carga'; e.at = 1.05; e.bit = false; const l = c.d || 1; e.cx = c.dx / l; e.cz = c.dz / l; e.yaw = c.ya; } return; }
    if (e.st === 'carga') { e.at -= dt; e.wx = e.cx * 23; e.wz = e.cz * 23; e.vx = e.wx; e.vz = e.wz; if (!e.bit && c.d < 2.8 && Tg.y < e.y + 3) { e.bit = true; hitT(FOES.bruto.dmg, e.x, e.z, e.cx * 20, 7, e.cz * 20); } if (Math.random() < dt * 30) FX.smoke(e.x, e.y + .3, e.z, 1, 1, .7, .6); if (e.bump || e.at <= 0) { if (e.bump) { e.stun = 1.9; FX.shake(.4, e.x, e.y, e.z); Snd.play('thud', e, 1); R.pulse(e.x, e.z, 1, 18); } e.st = ''; e.cd = rnd(2.4, 3.6); } return; }
    chase(e, c, 1, 3); if (e.see) e.yaw = turnTo(e.yaw, c.ya, 1.9 * dt); if (c.d < 2.9 && Math.abs(Tg.y - e.y) < 2.5 && e.cd <= 1) { hitT(18, e.x, e.z, c.nx * 14, 0, c.nz * 14); e.cd = 1.6; } if (e.cd <= 0 && e.see && c.d < 20 && c.d > 4) { e.st = 'golpe'; e.at = .85; Snd.play('charge', e, .9); }
  },
  vigia(e, dt, c) {
    if (e.st === 'mira') { e.wx = e.wz = 0; e.at -= dt; if (e.at > .28) { e.ax = damp(e.ax, Tg.x, 9, dt); e.ay = damp(e.ay, Tg.y + 1, 9, dt); e.az = damp(e.az, Tg.z, 9, dt); } e.yaw = turnTo(e.yaw, yawTo(e.ax - e.x, e.az - e.z), 8 * dt); if (e.at <= 0) { e.st = ''; e.cd = rnd(2.6, 3.8); const o = [e.x, e.y + .7, e.z], dx = e.ax - o[0], dy = e.ay - o[1], dz = e.az - o[2], l = hypot3(dx, dy, dz), D = [dx / l, dy / l, dz / l], w = World.ray(...o, ...D, 80), t = Math.min(w.t, 80); if (Net.host) Net.ev(['v', o, D, t]); snipeFx(o, D, t); } return; }
    orbit(e, dt, c, 22, 8); if (e.cd <= 0 && e.see) { e.st = 'mira'; e.at = 1.25; e.ax = Tg.x; e.ay = Tg.y + 1; e.az = Tg.z; Snd.play('lock', e, .9); }
  },
  divisor(e, dt, c) { const a = Math.sin(S.t * 2 + e.t) * .9; e.wx = (c.nx * Math.cos(a) - c.nz * Math.sin(a)) * e.spd; e.wz = (c.nx * Math.sin(a) + c.nz * Math.cos(a)) * e.spd; e.wy = Tg.y + 1 + Math.sin(S.t * 1.6 + e.t) * .8; if (c.D < 2.45 && e.cd <= 0) { hitT(FOES[e.k].dmg, e.x, e.z); e.cd = .9; e.kx = -c.nx * 12; e.kz = -c.nz * 12; } },
  tejedora(e, dt, c) {
    const L = E.filter(o => o !== e && alive(o) && !o.boss && o.k !== 'tejedora' && o.k !== 'orbital' && hypot3(o.x - e.x, 0, o.z - e.z) < 17).sort((a, b) => b.hpm - a.hpm).slice(0, 4); e.links = L; for (const o of L) { o.link = .15; o.hp = Math.min(o.hpm, o.hp + o.hpm * .05 * dt); }
    const m = L[0]; let tx = e.x - c.nx * 6, tz = e.z - c.nz * 6; if (m) { tx = m.x - c.nx * 5; tz = m.z - c.nz * 5; } const l = Math.hypot(tx - e.x, tz - e.z) || 1; e.wx = (tx - e.x) / l * Math.min(l, e.spd); e.wz = (tz - e.z) / l * Math.min(l, e.spd); if (c.d < 11) { e.wx -= c.nx * 5; e.wz -= c.nz * 5; } e.wy = 6 + Math.sin(S.t + e.t); e.yaw = turnTo(e.yaw, c.ya, 3 * dt);
  },
  orbital(e, dt) { const b = e.own; if (b.dead) { e.dead = true; return; } const a = S.t * .9 + e.i * TAU / 4; e.x = b.x + Math.cos(a) * 5.6; e.z = b.z + Math.sin(a) * 5.6; e.y = b.y + 1 + Math.sin(S.t * 1.7 + e.i * 2) * 1.3; e.yaw = -a; e.wx = e.wz = 0; }
}; AI.esquirla = AI.divisor;
function distSeg(x, y, z, o, d, L) { const t = clamp((x - o[0]) * d[0] + (y - o[1]) * d[1] + (z - o[2]) * d[2], 0, L); return hypot3(o[0] + d[0] * t - x, o[1] + d[1] * t - y, o[2] + d[2] * t - z); }
function chase(e, c, k, tr = 9) { let d = e.see && c.d < 6 ? [c.nx, c.nz] : World.dir(e.x, e.z, Mision.on() && Tg === Mision.foco ? World.distN : undefined); if (!d) d = [c.nx, c.nz]; e.wx = d[0] * e.spd * k; e.wz = d[1] * e.spd * k; if (tr > 4) e.yaw = turnTo(e.yaw, yawTo(d[0], d[1]), tr * c.dt); else if (!e.see) e.yaw = turnTo(e.yaw, yawTo(d[0], d[1]), tr * c.dt); }
function orbit(e, dt, c, dist, alt) { const k = clamp((c.d - dist) / 4, -1, 1), s = e.side; e.wx = (c.nx * k - c.nz * s * .75) * e.spd; e.wz = (c.nz * k + c.nx * s * .75) * e.spd; e.wy = Math.max(alt, Tg.y + 2.4) + Math.sin(S.t * 1.7 + e.t) * .7; e.yaw = turnTo(e.yaw, c.ya, 7 * dt); if (Math.random() < dt * .35) e.side *= -1; if (!e.see && c.d < dist + 6) { e.wx += c.nx * e.spd * .6; e.wz += c.nz * e.spd * .6; } }

function moveFoes(dt) {
  flowT -= dt; if (flowT <= 0) { flowT = .18; World.flow(Net.on ? Net.vivos() : [P]); if (Mision.on() && Mision.foco) World.flow([Mision.foco], World.distN); }
  for (const e of E.slice()) {
    if (e.dead) continue; if (e.k === 'caja') { e.t += dt; e.app = 1; e.flash = Math.max(0, e.flash - dt * 5); e.burn = e.chill = e.stun = 0; sph(e); continue; } const f = FOES[e.k]; Tg = Mision.blanco(e) || (Net.on ? Net.target(e, dt) : P);
    if (e.born > 0) { e.born -= dt; e.hs.length = 0; if (e.born <= 0) { FX.burst(e.x, e.y + e.h / 2, e.z, 14, f.eye, 7, .06, .4, 3, 3); FX.light(e.x, e.y + 1, e.z, 9, f.eye, 8, .2); } continue; }
    e.t += dt; e.app = Math.min(1, e.app + dt * 2.2); e.flash = Math.max(0, e.flash - dt * 5); e.rec = Math.max(0, (e.rec || 0) - dt * 6); e.link -= dt;
    if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) - dt; if (e.bt <= 0) { e.bt = .3; hurt(e, 8 + e.hpm * (e.boss ? .0006 : .02), { src: 'burn', by: e.bby }); } const c = aimAt(e); if (Math.random() < dt * 40) FX.p(c[0] + rnd(-e.r, e.r), c[1] + rnd(-.5, .5), c[2] + rnd(-e.r, e.r), 0, 3, 0, .45, .16, COL.amb, 1.8); if (e.dead) continue; }
    if (e.chill > 0) { e.chill -= dt; if (Math.random() < dt * 14) { const c = aimAt(e); FX.p(c[0] + rnd(-e.r, e.r), c[1] + rnd(-.6, .6), c[2] + rnd(-e.r, e.r), 0, -.6, 0, .6, .05, COL.ice, 2); } }
    let d = dt * (e.chill > 0 ? (e.boss ? .82 : .45) : 1); if (e.boss) { BOSS[e.k].upd(e, d); continue; }
    if (e.stun > 0) { e.stun -= dt; d = 0; e.wx = e.wz = 0; } else {
      const dx = Tg.x - e.x, dz = Tg.z - e.z, l = Math.hypot(dx, dz) || .01, dy = Tg.y + .9 - e.y - e.h / 2; e.seeT -= dt; if (e.seeT <= 0) { e.seeT = .16; e.see = World.los(e.x, e.y + e.h * .75, e.z, Tg.x, Tg.y + 1.4, Tg.z); } e.cd -= d; e.wx = e.wz = 0;
      AI[e.k](e, d, { dx, dz, d: l, D: hypot3(dx, dy, dz), nx: dx / l, nz: dz / l, ya: yawTo(dx, dz), dt: d }); if (e.dead || e.k === 'orbital') { sph(e); continue; }
    }
    if (!e.fly_) { const a = f.fly ? 3.2 : 8; e.vx = damp(e.vx, e.wx, a, dt); e.vz = damp(e.vz, e.wz, a, dt); }
    const sl = e.chill > 0 ? .45 : 1; e.x += (e.vx * sl + (e.kx || 0)) * dt; e.z += (e.vz * sl + (e.kz || 0)) * dt; if (e.kx || e.kz) { const q = Math.exp(-6 * dt); e.kx *= q; e.kz *= q; }
    for (const o of E) if (o !== e && !o.dead && !o.boss && o.born <= 0) { const dx = e.x - o.x, dz = e.z - o.z, m = e.r + o.r + .15, q = dx * dx + dz * dz; if (q < m * m && q > 1e-5 && Math.abs(e.y - o.y) < 2) { const l = Math.sqrt(q), s = (m - l) * .5 * Math.min(1, dt * 12); e.x += dx / l * s; e.z += dz / l * s; } }
    e.bump = World.push(e, e.r, e.h, f.fly ? .05 : .62);
    if (f.fly) { if (e.stun <= 0) e.y = damp(e.y, Math.max(e.wy ?? f.fly, .4), 2.2, dt); const g = World.ground(e.x, e.z, e.y) + .3; if (e.y < g) e.y = g; } else { e.vy -= 26 * dt; e.y += e.vy * dt; const g = World.ground(e.x, e.z, e.y); e.on = false; if (e.y <= g) { e.y = g; e.vy = 0; e.on = true; if (e.st !== 'salto') e.fly_ = false; } }
    for (const q of [...(Net.on ? Net.vivos() : [P]), ...(Mision.on() && Mision.nuc ? [Mision.nuc] : [])]) { const dx = e.x - q.x, dz = e.z - q.z, l = Math.hypot(dx, dz) || .01, m = e.r + 1; if (l < m && q.y < e.y + e.h && q.y + 1.8 > e.y) { e.x = q.x + dx / l * m; e.z = q.z + dz / l * m; } } e.legs += Math.hypot(e.vx, e.vz) * dt * sl; sph(e);
  }
  Tg = P;
}
function updFoes(dt) {
  if (Net.guest) Net.copias(dt); else moveFoes(dt);
  for (let i = E.length - 1; i >= 0; i--) if (E[i].dead) E.splice(i, 1);
  for (let i = Dying.length - 1; i >= 0; i--) { const D = Dying[i]; D.t += dt; if (D.upd(dt)) Dying.splice(i, 1); }
  for (let i = Lasers.length - 1; i >= 0; i--) { const L = Lasers[i]; if (!L) continue; if (L.warn > 0) L.warn -= dt; else { L.life -= dt; } L.yaw += (L.warn > 0 ? 0 : L.spin) * dt; if (L.own) { L.x = L.own.x; L.z = L.own.z; } const D = [-Math.sin(L.yaw), 0, -Math.cos(L.yaw)], O = [L.x + D[0] * L.off, L.y, L.z + D[2] * L.off]; L.len = World.ray(...O, ...D, 70).t; L.o = O; L.d = D; if (L.warn <= 0) { const t = clamp((P.x - O[0]) * D[0] + (P.z - O[2]) * D[2], 0, L.len), hx = Math.hypot(O[0] + D[0] * t - P.x, O[2] + D[2] * t - P.z); if (hx < L.w + .3 && L.y > P.y - .1 && L.y < P.y + 1.8) hurtP(L.dmg, O[0], O[2]); Snd.play('laser', L, .8, .11); FX.burst(O[0] + D[0] * L.len, L.y, O[2] + D[2] * L.len, 1, L.col, 6, .07, .3); } if (L.life <= 0 || (L.own && L.own.dead)) Lasers.splice(i, 1); }
  for (let i = Waves.length - 1; i >= 0; i--) { const w = Waves[i]; if (!w) continue; w.r += w.sp * dt; const d = Math.hypot(P.x - w.x, P.z - w.z); if (!w.hit && Math.abs(d - w.r) < .75 && P.y < .75) { w.hit = true; hurtP(w.dmg, w.x, w.z); P.vy = 7; P.ground = false; } if (w.r > w.max) Waves.splice(i, 1); }
}
/* esferas de impacto: [x, y, z, radio, débil, parte] */
function sph(e) {
  if (e.k === 'caja') return Asalto.esferas(e);
  const H = e.hs; H.length = 0; const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
  switch (e.k) {
    case 'rastrero': H.push([e.x, e.y + .62, e.z, .72], [e.x + fx * .62, e.y + .66, e.z + fz * .62, .32, 1]); break;
    case 'centinela': H.push([e.x, e.y + .7, e.z, .55], [e.x, e.y + 1.45, e.z, .62], [e.x, e.y + 2.2, e.z, .34, 1]); break;
    case 'bruto': H.push([e.x, e.y + 1, e.z, 1.05], [e.x, e.y + 2, e.z, 1.2], [e.x + fx * .3, e.y + 3.02, e.z + fz * .3, .42, 1], [e.x - fx * 1.05, e.y + 1.9, e.z - fz * 1.05, .7, 1]); break;
    case 'mortero': H.push([e.x, e.y + .75, e.z, 1.05], [e.x + fx * .8, e.y + .7, e.z + fz * .8, .34, 1]); break;
    case 'dron': H.push([e.x, e.y + .5, e.z, .72], [e.x + fx * .45, e.y + .48, e.z + fz * .45, .32, 1]); break;
    case 'vigia': H.push([e.x, e.y + .7, e.z, .8], [e.x + fx * .55, e.y + .7, e.z + fz * .55, .36, 1]); break;
    default: H.push([e.x, e.y + e.h / 2, e.z, Math.max(e.r, e.h * .45)]);
  }
}
function drawHaz(t) {
  for (const L of Lasers) if (L.o) { const a = L.o, b = [a[0] + L.d[0] * L.len, a[1], a[2] + L.d[2] * L.len]; if (L.warn > 0) R.seg(...a, ...b, .07, 0, ...L.col, 1.2 + Math.sin(t * 40) * .5); else { R.seg(...a, ...b, L.w * 2.2 * (1 + .1 * Math.sin(t * 60)), 1, ...L.col, 2.2); R.light(...b, 12, L.col[0] * 8, L.col[1] * 8, L.col[2] * 8); const m = L.len / 2; R.light(a[0] + L.d[0] * m, a[1], a[2] + L.d[2] * m, 14, L.col[0] * 7, L.col[1] * 7, L.col[2] * 7); } }
  R.layer(1); R.mat(7); for (const w of Waves) { const u = 1 - w.r / w.max; R.put(R.mesh.ring, FR.I, w.x, .15, w.z, w.r, 1, w.r, w.col, 1.4 + u); for (let i = 0; i < 3; i++) R.put(R.mesh.torus, FR.I, w.x, .2 + i * .25, w.z, w.r * 2, 1.2, w.r * 2, w.col, (.9 - i * .25)); } R.layer(0);
}

/* ---------- modelos ---------- */
const DK = [.07, .07, .085], MD = [.17, .165, .18], LT = [.24, .225, .225];
function drawFoe(e, cap) {
  const f = FOES[e.k], M = R.mesh, t = e.t, c = f.c, ey = f.eye; if (!cap) {
    if (e.born > 0) { const u = clamp(1 - e.born / .85, 0, 1), s = Math.sin(u * Math.PI); R.seg(e.x, 0, e.z, e.x, 16, e.z, .5 * s * e.r, 1, ...ey, 1.2 * s); R.layer(1); R.mat(7); R.put(M.ring, FR.I, e.x, .1 + e.y * u, e.z, e.r * (3 - 1.8 * u), 1, e.r * (3 - 1.8 * u), ey, 2 * s); R.layer(0); return; }
    R.fx(Math.min(.26, e.flash * .4), e.app < 1 ? 1 - e.app : 0);
  } R.layer(0); const mt = g => R.mat(2, g ?? .5), gl = () => R.mat(3); if (e.boss) { BOSS[e.k].draw(e, mt, gl, cap); R.fx(); return; }
  const sh = e.stun > 0 ? Math.sin(t * 50) * .06 : 0, F = FR.make(null, e.x + sh, e.y, e.z, 0, e.yaw, 0, e.elite ? 1.18 : 1), g2 = 2.2 + (e.st ? 2.5 : 0), ec = e.chill > 0 ? COL.ice : ey;
  switch (e.k) {
    case 'caja': Asalto.puerta(e, F); break;
    case 'rastrero': {
      const cr = e.st === 'agache' ? -.22 : 0, B = FR.make(F, 0, .62 + cr + Math.sin(e.legs * 2.6) * .04, 0, e.st === 'salto' ? .35 : 0, 0, 0); mt(.6); R.put(M.ball, B, 0, .06, .12, .95, .5, 1.15, c, 0); R.put(M.hex, B, 0, .24, .16, .62, .2, .8, DK, 0); R.put(M.taper, B, 0, .02, -.55, .55, .5, .36, MD, 0, -Math.PI / 2); for (const s of [-1, 1]) { R.put(M.spike, B, s * .16, -.08, -.8, .1, .36, .1, LT, 0, -1.9, 0, s * .3); R.put(M.spike, B, s * .26, .36, .3, .16, .5, .16, DK, 0, .7, 0, -s * .4); }
      gl(); for (const s of [-1, 1]) R.put(M.ball, B, s * .15, .1, -.66, .13, .1, .12, ec, g2 * 1.4); R.put(M.box, B, 0, .345, .16, .1, .03, .55, ec, g2 * .7);
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, k = (i >> 1) - 1, ph = e.legs * 2.6 + (i % 2) * Math.PI + k * 2.1, up = e.st === 'salto' ? .5 : Math.max(0, Math.sin(ph)) * .3, sw = Math.cos(ph) * .28; const h = [s * .34, .62 + cr, k * .34 + .1], kn = [s * .86, 1 + cr * .5 + up * .5, k * .55 + sw * .5], ft = [s * 1.12, up, k * .8 + sw]; mt(.5); R.limb(M.box, F, h, kn, .13, c); R.limb(M.spike, F, kn, ft, .1, LT); } break;
    }
    case 'dron': { const B = FR.make(F, 0, .5, 0, clamp(Math.hypot(e.vx, e.vz) * .025, 0, .3), 0, Math.sin(t * 2) * .1); mt(.7); R.put(M.ball, B, 0, 0, 0, .8, .62, .86, c, 0); R.put(M.hex, B, 0, .28, .05, .5, .14, .5, LT, 0); for (const s of [-1, 1]) { R.limb(M.box, B, [s * .3, .05, .05], [s * .85, .16, .1], .1, DK); R.put(M.fat, B, s * 1.02, .16, .1, .72, .5, .72, MD, 0); R.put(M.box, B, s * 1.02, .16, .1, .6, .02, .06, LT, 0, 0, t * 30, 0); } R.put(M.oct, B, 0, -.26, -.2, .12, .5, .12, DK, 0, -Math.PI / 2); gl(); R.put(M.ball, B, 0, .02, -.34, .34, .3, .24, ec, g2 + (e.st ? 3 : 0)); for (const s of [-1, 1]) R.put(M.torus, B, s * 1.02, .11, .1, .7, .5, .7, ec, 1.2); break; }
    case 'centinela': { const ph = e.legs * 2.1, a = Math.sin(ph), mv = clamp(Math.hypot(e.vx, e.vz) / 3, 0, 1), hy = 1.02 + Math.abs(Math.cos(ph)) * .06 * mv, B = FR.make(F, 0, hy, 0, -.06 * mv, 0, a * .04 * mv); for (const s of [-1, 1]) { const q = a * s * mv, ft = [s * .26, Math.max(0, Math.cos(ph) * s) * .22 * mv, -q * .5], kn = [s * .3, .55 + ft[1] * .6, -q * .25 - .2]; mt(.5); R.limb(M.box, F, [s * .2, hy, 0], kn, .2, c, 0, .22); R.limb(M.taper, F, kn, [ft[0], ft[1] + .08, ft[2] + .1], .17, LT); R.put(M.box, F, ft[0], ft[1] + .06, ft[2] - .04, .2, .12, .42, DK, 0); } mt(.6); R.put(M.box, B, 0, .02, 0, .42, .24, .28, DK, 0); R.put(M.taper, B, 0, .46, 0, .85, .72, .6, c, 0, Math.PI); R.put(M.box, B, 0, .5, .3, .5, .5, .22, DK, 0); for (const s of [-1, 1]) R.put(M.ball, B, s * .52, .72, 0, .38, .36, .4, LT, 0); R.put(M.hex, B, 0, 1.16, -.02, .32, .36, .36, MD, 0); R.put(M.box, B, 0, 1.38, .06, .08, .14, .3, LT, 0); const k = e.rec * .12; R.limb(M.box, B, [-.52, .66, 0], [-.4, .32, -.3], .15, c); R.limb(M.box, B, [.52, .66, 0], [.32, .4, -.22], .15, c); R.put(M.box, B, .08, .44, -.42 + k, .16, .22, .62, DK, 0); R.put(M.oct, B, .08, .47, -.86 + k, .1, .4, .1, LT, 0, -Math.PI / 2); gl(); R.put(M.box, B, 0, 1.18, -.2, .26, .07, .04, ec, g2 * 1.6); R.put(M.hex, B, 0, .52, -.3, .16, .05, .16, ec, g2, Math.PI / 2); R.put(M.box, B, .08, .44, -.42 + k, .17, .04, .4, ec, g2 * .7); if (e.st) R.put(M.ball, B, .08, .47, -1.08, .16, .16, .16, ec, 4); break; }
    case 'bola': { const w = e.st === 'arma' ? 1 + (1 - e.at / .36) * .5 : 1, bl = e.st === 'arma' ? 8 : 1.5 + 2 * Math.max(0, Math.sin(t * 12)), B = FR.make(F, 0, .66, 0, -(e.roll || 0), 0, 0, w); mt(.6); R.put(M.ball, B, 0, 0, 0, .95, .95, .95, c, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; R.put(M.spike, B, 0, Math.cos(a) * .55, Math.sin(a) * .55, .2, .42, .2, LT, 0, a); } for (const s of [-1, 1]) R.put(M.spike, B, s * .55, 0, 0, .2, .42, .2, LT, 0, 0, 0, -s * Math.PI / 2); gl(); R.put(M.fat, B, .24, 0, 0, .86, .5, .86, ec, bl, 0, 0, Math.PI / 2); R.put(M.fat, B, -.24, 0, 0, .86, .5, .86, ec, bl, 0, 0, Math.PI / 2); break; }
    case 'mortero': { const u = -.9 + e.rec * .15; mt(.5); R.put(M.hex, F, 0, .62, 0, 1.7, .6, 1.7, c, 0); R.put(M.hex, F, 0, .98, .05, 1.15, .24, 1.15, DK, 0); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .78, st = Math.sin(e.legs * 3 + i * 1.6) * .12; R.limb(M.box, F, [Math.cos(a) * .7, .6, Math.sin(a) * .7], [Math.cos(a) * 1.35, .75, Math.sin(a) * 1.35 + st], .22, MD); R.limb(M.taper, F, [Math.cos(a) * 1.35, .78, Math.sin(a) * 1.35 + st], [Math.cos(a) * 1.5, .02, Math.sin(a) * 1.5 + st], .22, LT); } const B = FR.make(F, 0, 1.1, .1, u + Math.PI / 2, 0, 0); for (const s of [-.24, .24]) { mt(.6); R.put(M.oct, B, s, .1, -.5, .36, 1.2, .36, LT, 0, -Math.PI / 2); gl(); R.put(M.oct, B, s, .1, -1.09, .26, .04, .26, ec, g2, -Math.PI / 2); } gl(); R.put(M.box, F, 0, .7, -.76, .6, .16, .14, ec, g2 * 1.2); break; }
    case 'bruto': { const ph = e.legs * 1.3, a = Math.sin(ph), run = e.st === 'carga', B = FR.make(F, 0, 1.25 + Math.abs(Math.cos(ph)) * .08, 0, run ? -.42 : e.st === 'golpe' ? .2 : -.08, 0, a * .05); for (const s of [-1, 1]) { const q = a * s, ft = [s * .55, Math.max(0, Math.cos(ph) * s) * .25, -q * .55]; mt(.5); R.limb(M.box, F, [s * .45, 1.25, 0], [s * .62, .7, -q * .3 - .15], .42, c); R.limb(M.taper, F, [s * .62, .72, -q * .3 - .15], [ft[0], ft[1] + .1, ft[2]], .42, MD); R.put(M.box, F, ft[0], ft[1] + .1, ft[2] - .08, .46, .2, .72, DK, 0); } mt(.55); R.put(M.box, B, 0, .1, 0, 1, .4, .7, DK, 0); R.put(M.taper, B, 0, .85, 0, 2.3, 1.4, 1.6, c, 0, Math.PI); R.put(M.box, B, 0, 1.3, .1, 1.5, .36, 1, MD, 0); for (const s of [-1, 1]) { R.put(M.ball, B, s * 1.15, 1.25, 0, .9, .85, .95, LT, 0); for (let i = 0; i < 2; i++) R.put(M.spike, B, s * (1.1 + i * .22), 1.72 - i * .14, .05, .18, .5, .18, DK, 0, 0, 0, -s * (.2 + i * .4)); R.limb(M.box, B, [s * 1.25, 1.1, 0], [s * 1.35, .4, -.4], .4, c); R.limb(M.box, B, [s * 1.35, .4, -.4], [s * .9, .3, -1.05], .36, MD); } R.put(M.hex, B, 0, 1.62, -.38, .5, .44, .5, DK, 0); gl(); R.put(M.box, B, 0, 1.64, -.62, .34, .09, .06, ec, g2 * 1.5); R.put(M.oct, B, 0, .8, .82, .75, .12, .75, [1, .55, .1], 2.6 + Math.sin(t * 6), Math.PI / 2); if (!cap && !(e.stun > 0)) { R.mat(2, .9); const S_ = FR.make(B, 0, .55, -1.32, 0, 0, 0); R.put(M.box, S_, 0, 0, 0, 2.1, 2.2, .12, [.2, .12, .16], 0); R.put(M.box, S_, 0, 0, -.08, 1.6, 1.7, .08, DK, 0); gl(); for (const s of [-1, 1]) R.put(M.box, S_, s * .98, 0, -.08, .07, 2.1, .05, ec, 2.4); R.put(M.box, S_, 0, 0, -.13, .12, 1.2, .03, ec, 2); } break; }
    case 'vigia': { const B = FR.make(F, 0, .7, 0, e.st ? Math.atan2(e.ay - e.y - .7, Math.hypot(e.ax - e.x, e.az - e.z)) : 0, 0, 0); mt(.7); R.put(M.octa, B, 0, 0, .1, .9, 1.7, 1.1, c, 0); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + t * .6; R.limb(M.spike, B, [Math.cos(a) * .4, Math.sin(a) * .4, .2], [Math.cos(a) * 1.25, Math.sin(a) * 1.25, .7], .24, LT); } R.put(M.oct, B, 0, 0, -.6, .2, .9, .2, DK, 0, -Math.PI / 2); gl(); R.put(M.ball, B, 0, 0, -.42, .42, .42, .3, ec, g2 * 1.3); R.put(M.fat, B, 0, 0, -.85, .42, .3, .42, ec, g2, Math.PI / 2); if (!cap && e.st === 'mira') { const l = e.at < .28; R.seg(e.x, e.y + .7, e.z, ...(q => q)(World.los(e.x, e.y + .7, e.z, e.ax, e.ay, e.az) ? [e.ax + (e.ax - e.x) * .6, e.ay + (e.ay - e.y - .7) * .6, e.az + (e.az - e.z) * .6] : [e.ax, e.ay, e.az]), l ? .09 : .035, 0, ...(l ? COL.wht : COL.vio), l ? 3 : 1.6); } break; }
    case 'divisor': case 'esquirla': { const s = e.k === 'divisor' ? 1 : .5, B = FR.make(F, 0, e.h / 2, 0, t * 1.3, t * .9, 0, s); mt(.95); R.put(M.gem, B, 0, 0, 0, 1.55, 1.55, 1.55, c, .35); gl(); R.put(M.octa, B, 0, 0, 0, 2.2, .3, .3, ec, 1.6); R.put(M.octa, B, 0, 0, 0, .3, 2.2, .3, ec, 1.6); R.put(M.octa, B, 0, 0, 0, .3, .3, 2.2, ec, 1.6); if (s === 1) { mt(.9); for (let i = 0; i < 3; i++) { const a = t * 2 + i * TAU / 3; R.put(M.octa, F, Math.cos(a) * 1.25, 1 + Math.sin(a * 2) * .3, Math.sin(a) * 1.25, .35, .6, .35, c, .8, a); } } break; }
    case 'tejedora': { const B = FR.make(F, 0, .9, 0, 0, 0, 0); mt(.8); R.put(M.octa, B, 0, .1, 0, .7, 1.5, .7, c, 0); R.put(M.fat, B, 0, .1, 0, 1.7, 1.2, 1.7, LT, 0, Math.sin(t) * .4, 0, Math.cos(t * .8) * .4); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * .4; R.limb(M.spike, B, [Math.cos(a) * .3, -.3, Math.sin(a) * .3], [Math.cos(a) * .7, -1.3 - Math.sin(t * 2 + i) * .2, Math.sin(a) * .7], .1, MD); } gl(); R.put(M.ball, B, 0, .1, 0, .5, .5, .5, ec, 3 + Math.sin(t * 5)); if (!cap) for (const o of e.links || []) if (!o.dead) { const c2 = aimAt(o); R.seg(e.x, e.y + 1, e.z, ...c2, .07 + .02 * Math.sin(t * 20), 1, ...COL.yel, .8); } break; }
    case 'orbital': { const B = FR.make(F, 0, .9, 0, t, t * .7, 0); mt(.9); R.put(M.gem, B, 0, 0, 0, 1.5, 1.5, 1.5, c, .3); gl(); R.put(M.fat, B, 0, 0, 0, 1.9, .8, 1.9, ec, 2); if (!cap) { const b = e.own; R.seg(e.x, e.y + .9, e.z, b.x, b.y + 2.5, b.z, .06, 1, ...ec, .7); } break; }
  }
  if (!cap) { R.layer(1); R.mat(4); if (e.link > 0) R.put(M.ball, FR.I, e.x, e.y + e.h / 2, e.z, e.r * 3.1, e.h * 1.35, e.r * 3.1, COL.yel, .9); else if (e.elite) R.put(M.ball, FR.I, e.x, e.y + e.h * .55, e.z, e.r * 3.1, e.h * 1.4, e.r * 3.1, e.elite.c, .55); if (e.chill > 0) { R.put(M.ball, FR.I, e.x, e.y + e.h / 2, e.z, e.r * 2.8, e.h * 1.25, e.r * 2.8, COL.ice, .8); } R.layer(0); }
  R.fx();
}
