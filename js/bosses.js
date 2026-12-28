'use strict';
/* Jefes: cada uno con tres fases */
const phase = e => e.hp > e.hpm * .66 ? 1 : e.hp > e.hpm * .33 ? 2 : 3;
function nextAtk(e, L) { let a; do a = pick(L); while (a === e.lastA && L.length > 1); e.lastA = e.st = a; e.at = 0; e.n = 0; e.k1 = 0; }
function phaseCheck(e) { const p = phase(e); if (p > e.ph) { e.st = ''; e.cd = 1.3; if (Net.host) Net.ev(['ph', e.id, p]); phaseFx(e, p); } }
function phaseFx(e, p) { { e.ph = p; Snd.play('roar', e, 1); FX.shake(.7); R.pulse(e.x, e.z, 2.2, 30); FX.ring(e.x, 2, e.z, 2, 46, .6, FOES[e.k].eye, 3); UI.msg('FASE ' + p, FOES[e.k].n, 'boss', 1.4); for (let i = 0; i < 3; i++) { drop('ammo', e.x + rnd(-6, 6), 3, e.z + rnd(-6, 6), .16); drop('hp', e.x + rnd(-6, 6), 3, e.z + rnd(-6, 6), 12); } } }
const minions = () => E.filter(e => !e.boss && e.k !== 'orbital').length;
function summon(L, n) { for (let i = 0; i < n && minions() < 9; i++) { const [x, z] = Net.on ? Net.spot(9) : World.spot(Math.random, P.x, P.z, 9); spawnFoe(pick(L), x, z, { minor: true }); } }

const BOSS = {
  coloso: {
    init(e) { e.ph = 1; e.y = 0; e.born = 1.6; e.cd = 2.2; e.up = 0; e.legs = 0; },
    upd(e, dt) {
      phaseCheck(e); const dx = Tg.x - e.x, dz = Tg.z - e.z, d = Math.hypot(dx, dz) || 1, ya = yawTo(dx, dz), p = e.ph; e.cd -= dt; e.at += dt; let sp = 0; e.up = damp(e.up, 0, 9, dt);
      const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), core = [e.x + fx * 1.9, 4.7, e.z + fz * 1.9];
      if (!e.st) { e.yaw = turnTo(e.yaw, ya, 1.5 * dt); if (d > 11) sp = FOES.coloso.spd * (1 + p * .25); if (e.cd <= 0) nextAtk(e, p === 1 ? ['mort', 'fan', 'stomp'] : p === 2 ? ['mort', 'fan', 'stomp', 'laser', 'sum'] : ['fan', 'stomp', 'laser', 'laser', 'mort', 'sum']); }
      const done = t => { e.st = ''; e.cd = t * (1.25 - p * .2); };
      switch (e.st) {
        case 'mort': e.yaw = turnTo(e.yaw, ya, dt); e.k1 -= dt; if (e.at > .5 && e.k1 <= 0) { e.k1 = .24; e.n++; const q = e.n % 3 ? 5 : .5; lob(e.x, 7.6, e.z, clamp(Tg.x + Tg.vx * .8 + rnd(-q, q), -33, 33), clamp(Tg.z + Tg.vz * .8 + rnd(-q, q), -33, 33), 1.35, 20, 3.3, COL.amb); Snd.play('meteoro', e, .7); e.rec = 1; } if (e.n >= 5 + p * 3) done(1.4); break;
        case 'fan': e.yaw = turnTo(e.yaw, ya, 2.4 * dt); e.k1 -= dt; if (e.at > .6 && e.k1 <= 0) { e.k1 = .62 - p * .09; e.n++; const N = 9 + p * 2, o = e.n % 2 * .5; for (let i = 0; i < N; i++) { const a = e.yaw + ((i + o) / (N - 1) - .5) * 1.75, r = 22; eShot(...core, e.x - Math.sin(a) * r, Tg.y + 1 - (d < 12 ? .5 : 0), e.z - Math.cos(a) * r, 13 + p * 1.5, 12, { r: .3, col: [1, .3, .06] }); } Snd.play('eshot', e, 1); FX.light(...core, 14, COL.amb, 10, .15); } if (e.n >= 3 + p) done(1.3); break;
        case 'stomp': if (e.at < .75) e.up = damp(e.up, 1.5, 12, dt); if (e.at > .8 && e.n * .55 + .8 < e.at) { e.n++; e.up = -.35; addWave({ x: e.x, z: e.z, r: 2, sp: 15 + p * 2, max: 40, dmg: 20, col: COL.amb }); Snd.play('thud', e, 1.2); FX.shake(.55, e.x, 0, e.z); R.pulse(e.x, e.z, 1.8, 20); FX.smoke(e.x, .5, e.z, 9, 5, 1.6, 1); } if (e.n >= p) done(1.5); break;
        case 'laser': if (e.n === 0) { e.n = 1; const s = Math.random() < .5 ? 1 : -1; for (let i = 0; i < (p > 2 ? 2 : 1); i++) addLaser({ x: e.x, z: e.z, y: 1.05, yaw: ya - s * .9 + i * Math.PI, w: .28, warn: 1.05, life: 3.4, spin: s * (.95 + p * .12), dmg: 17, off: 1.4, own: e, col: COL.red }); Snd.play('charge', e, 1); } if (e.at > 4.6) done(.9); break;
        case 'sum': if (e.n === 0) { e.n = 1; summon(['rastrero', 'rastrero', 'bola', 'dron'], 2 + p); Snd.play('roar', e, .6); } if (e.at > 1) done(1.2); break;
      }
      if (sp) { e.x += dx / d * sp * dt; e.z += dz / d * sp * dt; e.legs += sp * dt; }
      const l = Math.hypot(e.x, e.z); if (l > 12) { e.x *= 12 / l; e.z *= 12 / l; }
      this.pose(e); this.local(e);
    },
    /* choque con el cuerpo: cada jugador calcula el suyo */
    local(e) { const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1; if (d < 3.6 && P.y < 6) { P.x = e.x + dx / d * 3.6; P.z = e.z + dz / d * 3.6; hurtP(10, e.x, e.z); } },
    pose(e) {
      const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), y = 4.7 + e.up; e.hs = [[e.x, y, e.z, 1.95], [e.x + fx * 1.75, y - .05, e.z + fz * 1.75, .85, 1], [e.x, y + 1.9, e.z, 1.05], [e.x - fx * 1.6, y + .3, e.z - fz * 1.6, 1.1]]; for (let i = 0; i < 4; i++) { const a = e.yaw + (i + .5) * TAU / 4; e.hs.push([e.x + Math.sin(a) * 3, 2, e.z + Math.cos(a) * 3, .75, 0, .5]); } e.aim = () => [e.x + fx * .6, y, e.z + fz * .6];
    },
    draw(e, mt, gl) {
      const M = R.mesh, c = FOES.coloso.c, ey = FOES.coloso.eye, F = FR.make(null, e.x, 0, e.z, 0, e.yaw, 0), y = 4.7 + (e.up || 0) + Math.sin(e.t * 1.4) * .08, B = FR.make(F, 0, y, 0, 0, 0, 0), hot = e.ph > 1 ? 1.5 : 1;
      for (let i = 0; i < 4; i++) { const a = (i + .5) * TAU / 4, s = Math.sin(a), k = Math.cos(a), ph = e.legs * .9 + (i % 2) * Math.PI, up = Math.max(0, Math.sin(ph)) * .8 * (e.st ? 0 : 1) + (e.st === 'stomp' && i % 2 && e.at < .78 ? 1.4 : 0), sw = Math.cos(ph) * .5 * (e.st ? 0 : 1), hp = [s * 1.4, y - .2, k * 1.4], kn = [s * 3.6, y + 1.1 + up * .4, k * 3.6 + sw * .4], ft = [s * 4.3, up + .3, k * 4.3 + sw]; mt(.5); R.limb(M.box, F, hp, kn, .8, c, 0, .62); R.put(M.ball, F, ...kn, 1.15, 1.15, 1.15, LT, 0); R.limb(M.taper, F, kn, ft, .95, MD); R.put(M.hex, F, ft[0], ft[1] - .1, ft[2], 1.5, .4, 1.5, DK, 0); gl(); R.put(M.fat, F, ...kn, 1.25, .5, 1.25, ey, 1.6 * hot, Math.PI / 2, a); }
      mt(.6); R.put(M.hex, B, 0, 0, 0, 4, 1.9, 4, c, 0); R.put(M.hex, B, 0, .95, 0, 3.1, .6, 3.1, MD, 0); R.put(M.hex, B, 0, -1, 0, 2.6, .6, 2.6, DK, 0); R.put(M.box, B, 0, .2, -1.6, 2, 1.7, .9, DK, 0); for (const s of [-1, 1]) { R.put(M.box, B, s * 1.75, .5, -.5, .8, 1.3, 2.3, LT, 0, 0, s * .2); R.put(M.oct, B, s * 1.75, 1.35, -.6 + (e.rec || 0) * .3, .6, 2, .6, MD, 0, -Math.PI / 2 + .5); for (let i = 0; i < 3; i++) R.put(M.spike, B, s * (.6 + i * .35), 1.1, 1.4, .3, 1.5 - i * .3, .3, LT, 0, .5, 0, -s * .3); } R.put(M.taper, B, 0, 1.75, .1, 1.9, 1.1, 1.9, MD, 0); R.put(M.hex, B, 0, 2.4, 0, 1, .4, 1, DK, 0);
      gl(); R.put(M.box, B, 0, 1.75, -.86, 1, .16, .2, ey, 4); const pu = 3.4 + Math.sin(e.t * 5) * 1.2 + (e.st ? 2 : 0); R.put(M.ball, B, 0, -.05, -1.9, 1.2, 1.2, .8, ey, pu * hot); mt(.8); R.put(M.fat, B, 0, -.05, -2.02, 1.8, 1.4, 1.8, LT, 0, Math.PI / 2); gl(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .52; R.put(M.box, B, Math.sin(a) * 1.78, 0, Math.cos(a) * 1.78, .9, .12, .1, ey, 1.7 * hot, 0, a); } const o = FR.pt(B, 0, 0, -2.6); R.light(...o, 15, 3 * hot, .95, .2); if (e.st === 'laser') R.seg(e.x, 1.05, e.z, e.x, y - 1, e.z, .4, 1, ...COL.red, 1.5);
    }
  },
  serpiente: {
    init(e) { e.ph = 1; e.born = 1.2; e.cd = 3; e.y = 9; e.path = []; e.N = 20; e.dir = [0, 0, -1]; e.sp = 13; e.a = 0; e.seg = []; for (let i = 0; i < 400; i++) e.path.push([e.x, 9 + i * .2, e.z + i * .06]); },
    upd(e, dt) {
      phaseCheck(e); const p = e.ph; e.cd -= dt; e.at += dt; let tx, ty, tz, sp = 12 + p * 2, turn = 2; e.a += dt * .55;
      if (!e.st) { tx = Math.cos(e.a) * 21; tz = Math.sin(e.a) * 21; ty = 7 + Math.sin(e.a * 2.3) * 3; if (e.cd <= 0) nextAtk(e, p === 1 ? ['spit', 'dive'] : p === 2 ? ['spit', 'dive', 'rain'] : ['dive', 'rain', 'spit', 'coil']); }
      const h = [e.x, e.y + 1.5, e.z], done = t => { e.st = ''; e.cd = t; };
      if (e.st === 'spit') { tx = Math.cos(e.a) * 17; tz = Math.sin(e.a) * 17; ty = 7; e.k1 -= dt; if (e.at > .5 && e.k1 <= 0) { e.k1 = .34 - p * .05; e.n++; eShot(...h, Tg.x + rnd(-3, 3), Tg.y + 3, Tg.z + rnd(-3, 3), 12.5 + p, 12, { home: .85, r: .32, col: [.1, 1, .6], life: 4.5, trail: 1 }); Snd.play('eshot', e, .9); } if (e.n >= 6 + p * 3) done(1.6); }
      else if (e.st === 'dive') { if (e.at < .95) { tx = e.x; tz = e.z; ty = 14; sp = 7; if (!e.n) { e.n = 1; Snd.play('roar', e, .8); } e.tg = [Tg.x + Tg.vx * .25, Tg.y + .9, Tg.z + Tg.vz * .25]; } else if (e.at < 2.5) { sp = 27 + p * 3; turn = 2.6; if (!e.mk) { e.mk = true; const l = Math.hypot(e.tg[0] - e.x, e.tg[2] - e.z) || 1; e.dv = [(e.tg[0] - e.x) / l, (e.tg[2] - e.z) / l]; } const q = hypot3(e.tg[0] - e.x, e.tg[1] - e.y, e.tg[2] - e.z); if (q < 3.5) e.ps = true; if (e.ps) { tx = e.x + e.dv[0] * 20; tz = e.z + e.dv[1] * 20; ty = 9; } else { [tx, ty, tz] = e.tg; turn = 5; ty -= .6; } } else { e.mk = e.ps = false; e.n2 = (e.n2 || 0) + 1; if (p > 1 && e.n2 < p) { e.at = 0; e.n = 0; } else { e.n2 = 0; done(1.4); } tx = 0; tz = 0; ty = 9; } }
      else if (e.st === 'rain') { tx = Tg.x + Math.cos(e.a * 3) * 9; tz = Tg.z + Math.sin(e.a * 3) * 9; ty = 11; sp = 17; turn = 3; e.k1 -= dt; if (e.at > .8 && e.k1 <= 0 && e.seg.length) { e.k1 = .13; e.n++; const s = e.seg[(e.n * 3) % e.seg.length]; lob(s[0], s[1], s[2], clamp(Tg.x + rnd(-8, 8), -33, 33), clamp(Tg.z + rnd(-8, 8), -33, 33), 1.25, 15, 2.5, [.1, 1, .6]); } if (e.n > 18 + p * 5) done(1.5); }
      else if (e.st === 'coil') { const a = e.a * 6; tx = Tg.x + Math.cos(a) * 9; tz = Tg.z + Math.sin(a) * 9; ty = 3.2; sp = 25; turn = 6; e.k1 -= dt; if (e.at > 1.4 && e.k1 <= 0) { e.k1 = .16; const s = pick(e.seg); eShot(...s, Tg.x, Tg.y + 1, Tg.z, 9, 10, { r: .26, col: [.1, 1, .6] }); Snd.play('eshot', e, .5); } if (e.at > 4.6) done(1.6); }
      const D = e.dir, dx = tx - e.x, dy = ty - e.y, dz = tz - e.z, l = hypot3(dx, dy, dz) || 1, k = 1 - Math.exp(-turn * dt); D[0] = lerp(D[0], dx / l, k); D[1] = lerp(D[1], dy / l, k); D[2] = lerp(D[2], dz / l, k); const n = hypot3(...D) || 1; D[0] /= n; D[1] /= n; D[2] /= n; e.sp = damp(e.sp, sp, 4, dt); e.x += D[0] * e.sp * dt; e.y = Math.max(.2, e.y + D[1] * e.sp * dt); e.z += D[2] * e.sp * dt; e.yaw = yawTo(D[0], D[2]); this.pose(e); this.local(e);
    },
    pose(e) {
      const L = e.path[0]; if (!L || hypot3(L[0] - e.x, L[1] - e.y, L[2] - e.z) > .25) e.path.unshift([e.x, e.y, e.z]); e.seg = []; let acc = 0, pr = [e.x, e.y, e.z], need = 2.3; for (let i = 0; i < e.path.length && e.seg.length < e.N; i++) { const q = e.path[i], g = hypot3(q[0] - pr[0], q[1] - pr[1], q[2] - pr[2]); while (acc + g >= need && e.seg.length < e.N && g > 0) { const t = (need - acc) / g; e.seg.push([lerp(pr[0], q[0], t), lerp(pr[1], q[1], t) + 1.4, lerp(pr[2], q[2], t)]); need += 1.75; } acc += g; pr = q; if (e.seg.length >= e.N) e.path.length = Math.min(e.path.length, i + 30); }
      e.hs = [[e.x, e.y + 1.4, e.z, 1.55, 1]]; e.seg.forEach((s, i) => e.hs.push([s[0], s[1], s[2], 1.15 - i * .028, 0, .5])); e.aim = () => [e.x, e.y + 1.4, e.z];
    },
    local(e) {
      for (const s of e.hs) if (hypot3(s[0] - P.x, s[1] - P.y - 1, s[2] - P.z) < s[3] + .45) { hurtP(17, s[0], s[2]); const q = Math.hypot(P.x - s[0], P.z - s[2]) || 1; P.vx += (P.x - s[0]) / q * 6; P.vz += (P.z - s[2]) / q * 6; break; }
    },
    draw(e, mt, gl) {
      const M = R.mesh, c = FOES.serpiente.c, ey = FOES.serpiente.eye, D = e.dir, F = FR.make(null, e.x, e.y + 1.4, e.z, Math.asin(clamp(D[1], -1, 1)), e.yaw, 0), op = e.st === 'spit' || e.st === 'dive' ? .5 : .15; mt(.8);
      R.put(M.taper, F, 0, .1, -.5, 2.2, 2.6, 1.7, c, 0, -Math.PI / 2); R.put(M.ball, F, 0, .1, .8, 2.3, 1.9, 2, MD, 0); for (const s of [-1, 1]) { R.limb(M.spike, F, [s * .7, .6, .6], [s * 1.9, 1.7, 2.6], .5, LT); R.limb(M.spike, F, [s * .9, -.1, .8], [s * 2.3, -.1, 2.4], .45, LT); R.put(M.spike, F, s * .4, -.45, -1.7, .2, .9, .2, LT, 0, -1.7 - op * .4, 0, s * .15); } R.put(M.taper, F, 0, -.55, -.7, 1.5, 2, .5, DK, 0, -Math.PI / 2 - op); gl(); for (const s of [-1, 1]) { R.put(M.ball, F, s * .62, .42, -1.05, .42, .26, .6, ey, 5); R.put(M.box, F, s * .32, .74, 0, .08, .06, 1.6, ey, 2.4); } R.put(M.ball, F, 0, -.2, -1, .7, .4, .7, ey, 1 + op * 7); R.light(e.x, e.y + 1.4, e.z, 13, 1, 7, 4.5);
      let pv = [e.x, e.y + 1.4, e.z]; e.seg.forEach((s, i) => { const dx = pv[0] - s[0], dy = pv[1] - s[1], dz = pv[2] - s[2], l = hypot3(dx, dy, dz) || 1, k = 1 - i / (e.N + 4) * .75, B = FR.make(null, ...s, Math.asin(clamp(dy / l, -1, 1)), yawTo(dx, dz), 0, k), w = Math.sin(e.t * 4 - i * .55) * .3; mt(.75); R.put(M.oct, B, 0, 0, 0, 1.8, 1.3, 1.8, c, 0, -Math.PI / 2); R.put(M.oct, B, 0, 0, .6, 1.35, .7, 1.35, DK, 0, -Math.PI / 2); R.put(M.spike, B, 0, 1.15, .25, .5, 1.1, .5, LT, 0, .6); for (const q of [-1, 1]) R.limb(M.spike, B, [q * .8, -.1, 0], [q * 1.75, -.4 + w * q, .9], .32, MD); gl(); R.put(M.torus, B, 0, 0, -.2, 1.95, 2, 1.95, ey, 1.3 + 1.2 * Math.max(0, Math.sin(e.t * 6 - i * .7)), Math.PI / 2); pv = s; });
    }
  },
  eclipse: {
    init(e) { e.ph = 1; e.born = 1.6; e.cd = 2.5; e.y = 8; e.orbT = 0; e.weakT = 0; e.sp = 0; e.dk = 0; },
    upd(e, dt) {
      phaseCheck(e); const p = e.ph; e.cd -= dt; e.at += dt; const dx = Tg.x - e.x, dz = Tg.z - e.z, d = Math.hypot(dx, dz) || 1; e.yaw = turnTo(e.yaw, yawTo(dx, dz), 2 * dt); const orb = E.filter(o => o.k === 'orbital' && !o.dead).length;
      if (orb) { e.armor = .22; e.had = true; } else { if (e.had) { e.had = false; e.weakT = 7; e.orbT = 15; e.st = ''; e.cd = 4.2; if (Net.host) Net.ev(['co', e.id]); coreFx(e); } e.armor = e.weakT > 0 ? 1.35 : 1; e.weakT -= dt; e.orbT -= dt; if (e.orbT <= 0) { for (let i = 0; i < 4; i++) spawnFoe('orbital', e.x, e.z, { own: e, i, born: .5, minor: true, y: e.y }); e.orbT = 99; } }
      const ty = e.weakT > 0 ? 2.6 : 7.5 + Math.sin(e.t * .8) * .8; e.y = damp(e.y, ty, 1.8, dt); if (!e.st && e.weakT <= 0) { const a = e.t * .3; e.x = damp(e.x, Math.cos(a) * 9, .8, dt); e.z = damp(e.z, Math.sin(a) * 9, .8, dt); }
      if (!e.st && e.cd <= 0) nextAtk(e, p === 1 ? ['spiral', 'met', 'pull'] : p === 2 ? ['spiral', 'cross', 'pull', 'sum', 'met'] : ['spiral', 'cross', 'pull', 'met', 'storm', 'sum']); const done = t => { e.st = ''; e.cd = t; };
      const col = [1, .12, .4]; switch (e.st) {
        case 'spiral': e.k1 -= dt; e.sp += dt * (1.3 + p * .25) * e.lastS; if (e.at > .8 && e.k1 <= 0) { e.k1 = .15; const A = 3 + p; for (let i = 0; i < A; i++) { const a = e.sp + i * TAU / A; shoot({ x: e.x + Math.cos(a) * 1.2, y: 1.15, z: e.z + Math.sin(a) * 1.2, vx: Math.cos(a) * 9, vz: Math.sin(a) * 9, vy: 0, r: .3, dmg: 12, col, life: 7 }); } Snd.play('eshot', e, .45, .1); } if (e.at < .1) e.lastS = Math.random() < .5 ? 1 : -1; if (e.at > 5) done(1.4); break;
        case 'met': e.k1 -= dt; if (e.k1 <= 0) { e.k1 = .19 - p * .02; e.n++; const a = rnd(TAU), r = e.n % 3 ? rnd(2, 10) : 0; lob(e.x, e.y + 5, e.z, clamp(Tg.x + Tg.vx * .6 + Math.cos(a) * r, -33, 33), clamp(Tg.z + Tg.vz * .6 + Math.sin(a) * r, -33, 33), 1.4, 20, 3, COL.mag); } if (e.n > 12 + p * 5) done(1.3); break;
        case 'pull': if (!e.n) { e.n = 1; Snd.play('sing', e, 1); addZone({ x: e.x, y: 0, z: e.z, r: 12.5, t: 3, max: 3, col: COL.mag }); } if (e.at < 3) { } else { foeBoom(e.x, 1.2, e.z, 12.5, 38, COL.mag); done(1.6); } break;
        case 'cross': if (!e.n) { e.n = 1; const s = Math.random() < .5 ? 1 : -1, N = p + 1; for (let i = 0; i < N; i++) addLaser({ x: e.x, z: e.z, y: 1, yaw: e.yaw + (i + .5) * TAU / N, w: .26, warn: 1.2, life: 5, spin: s * (.55 + p * .07), dmg: 17, off: .3, own: e, col: COL.mag }); Snd.play('charge', e, 1); } if (e.at > 6.3) done(1); break;
        case 'storm': e.k1 -= dt; if (e.k1 <= 0) { e.k1 = .85; e.n++; addWave({ x: e.x, z: e.z, r: 1, sp: 14, max: 42, dmg: 17, col: COL.mag }); Snd.play('thud', e, .8); R.pulse(e.x, e.z, 1.4, 16); for (let i = 0; i < 7; i++) { const a = e.yaw + (i - 3) * .2; eShot(e.x, e.y + 2.5, e.z, e.x - Math.sin(a) * d, Tg.y + 1, e.z - Math.cos(a) * d, 14, 11, { col }); } } if (e.n >= 6) done(1.4); break;
        case 'sum': if (!e.n) { e.n = 1; summon(['centinela', 'divisor', 'dron', 'vigia', 'bola'], 2 + p); Snd.play('roar', e, .6); } if (e.at > .8) done(1.2); break;
      }
      this.pose(e); this.local(e, dt);
    },
    pose(e) { const y = e.y + 2.5; e.hs = [[e.x, y, e.z, 2.3, e.weakT > 0 ? 1 : 0]]; e.aim = () => [e.x, y, e.z]; },
    local(e, dt) {
      if (e.st !== 'pull' || e.at >= 3) return; const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1, k = 21 * dt * Math.min(1, e.at * 1.5); if (!P.down) { P.vx -= dx / d * k * (P.ground ? 1.5 : 1); P.vz -= dz / d * k * (P.ground ? 1.5 : 1); } for (let i = 0; i < 2; i++) { const a = rnd(TAU), r = rnd(10, 26); FX.p(e.x + Math.cos(a) * r, rnd(.3, 5), e.z + Math.sin(a) * r, -Math.cos(a) * r * 1.6, 0, -Math.sin(a) * r * 1.6, .6, .07, COL.mag, 3, 0, 0, .05); }
    },
    draw(e, mt, gl) {
      const M = R.mesh, ey = COL.mag, y = e.y + 2.5, F = FR.make(null, e.x, y, e.z, 0, 0, 0), op = e.weakT > 0, t = e.t; gl(); R.put(M.ball, F, 0, 0, 0, op ? 2.6 : 3.4, op ? 2.6 : 3.4, op ? 2.6 : 3.4, op ? COL.amb : [0, 0, 0], op ? 4 + Math.sin(t * 20) : 0); mt(.85); const n = 12; for (let i = 0; i < n; i++) { const a = i / n * TAU + t * .25, b = i % 2 ? .5 : -.5, r = op ? 3.1 : 1.75, G = FR.make(F, Math.cos(a) * r * Math.cos(b), Math.sin(b) * r, Math.sin(a) * r * Math.cos(b), 0, -a - Math.PI / 2, 0); R.put(M.taper, G, 0, 0, 0, 1.15, 1.9, .35, FOES.eclipse.c, 0, 0, 0, b > 0 ? 0 : Math.PI); }
      for (let i = 0; i < 3; i++) { const G = FR.make(F, 0, 0, 0, t * (.5 + i * .23) + i, t * (.4 - i * .3), 0), r = 5.6 + i * 1.3; mt(.9); R.put(M.torus, G, 0, 0, 0, r, 5, r, LT, 0); gl(); R.put(M.torus, G, 0, 0, 0, r * .955, 1.6, r * .955, ey, 2.2); mt(.9); for (let k = 0; k < 4; k++) { const a = k * TAU / 4; R.put(M.octa, G, Math.cos(a) * r * .49, 0, Math.sin(a) * r * .49, .7, 1.7, .7, MD, 0); } }
      R.layer(1); R.mat(7); for (let i = 0; i < 3; i++) R.put(M.ring, F, 0, 0, 0, 2.2 + i * .55, 1, 2.2 + i * .55, i ? ey : COL.amb, 1.7 - i * .45, .25, t * 3, .15); R.layer(0); R.seg(e.x, y, e.z, e.x, y, e.z, 5, 0, ...ey, .4); R.light(e.x, y, e.z, 22, 3.2, .5, 1.6); if (e.st === 'spiral' || e.st === 'cross') { R.seg(e.x, 0, e.z, e.x, y - 1.5, e.z, .55, 1, ...ey, 1.5); R.light(e.x, 1.4, e.z, 12, 8, 1, 3.5); }
    }
  }
};
const coreFx = e => { Lasers.length = 0; Snd.play('roar', e, 1); UI.msg('¡NÚCLEO EXPUESTO!', 'Pégale con todo', 'syn', 1.5); FX.shake(.5); };
function bossDeath(e) {
  Logros.jefe(e.k);
  Shots.length = Lasers.length = Waves.length = Zones.length = 0; if (!Net.guest) for (const o of E.slice()) if (o !== e && !o.dead) { o.minor = true; o.born = 0; sph(o); later(rnd(.1, 1.2), () => { if (!o.dead) die(o, {}); }); }
  S.slowT = 1.6; Snd.play('roar', e, 1); FX.shake(.8); R.post.flash = .6; P.inv = 3.5; const c = aimAt(e); let nx = 0; e.app = 1;
  Dying.push({ e, t: 0, upd(dt) { nx -= dt; e.flash = .3 + .3 * Math.sin(this.t * 40); if (nx <= 0) { nx = .17; const s = pick(e.hs); FX.boom(s[0] + rnd(-1, 1), s[1] + rnd(-1, 1), s[2] + rnd(-1, 1), 3, pick([COL.amb, FOES[e.k].eye])); } if (this.t < 2.6) return false; const cap = []; R.capture(cap); R.fx(); drawFoe(e, true); R.capture(null); FX.shatter(cap, c[0], c[1], c[2], 2.4); FX.boom(c[0], c[1], c[2], 12, FOES[e.k].eye); FX.boom(c[0], c[1] + 1, c[2], 8, COL.wht); R.post.flash = 1; FX.shake(1); S.slowT = .5; for (let i = 0; i < 7; i++) { drop('hp', c[0], 3, c[2], 15); drop('ammo', c[0], 3, c[2], .2); } return true; } });
}
/* El Fundidor, jefe de La Fundición: su armadura fría casi no deja pasar daño; al pisar piso ardiente se ablanda unos segundos */
FOES.fundidor.eye = [1, .36, .05]; const FRIA = .1;
BOSS.fundidor = {
  init(e) { e.ph = 1; e.y = 0; e.born = 1.6; e.cd = 1.8; e.up = 0; e.legs = 0; e.heat = 0; e.sof = 0; e.armor = FRIA; e.brazo = 0; e.caido = 0; },
  upd(e, dt) {
    phaseCheck(e); const dx = Tg.x - e.x, dz = Tg.z - e.z, d = Math.hypot(dx, dz) || 1, ya = yawTo(dx, dz), p = e.ph, corre = e.st === 'embiste' && e.at > .95; e.cd -= dt; e.at += dt; e.va = Tg.id || 0; let sp = 0;
    /* armadura */
    const z = Mision.calor.find(c => c.w <= 0 && Math.hypot(c.x - e.x, c.z - e.z) < c.r + .8);
    if (e.sof > 0) { e.sof -= dt; if (e.sof <= 0) { e.sof = 0; e.heat = 0; } }
    else if (z) { e.heat = Math.min(1, e.heat + dt * (corre ? 5 : .95)); if (e.heat >= 1) { e.sof = 9.5 - p * .5; e.st = 'aturde'; e.at = 0; Net.ev(['ml', +e.x.toFixed(2), +e.z.toFixed(2)]); Mision.ablanda(e.x, e.z); } }
    else e.heat = Math.max(0, e.heat - dt * .07);
    e.armor = e.sof > 0 ? 1 : FRIA; const done = t => { e.st = ''; e.cd = t * (1.2 - p * .15); };
    if (!e.st) { e.yaw = turnTo(e.yaw, ya, 2.4 * dt); if (d > 4.2) sp = FOES.fundidor.spd * (1 + p * .12); if (e.cd <= 0) nextAtk(e, d < 6 ? ['martillo', 'embiste', 'martillo'] : p === 1 ? ['embiste', 'escupe', 'embiste', 'martillo'] : ['embiste', 'escupe', 'sum', 'embiste', 'martillo']); }
    switch (e.st) {
      case 'embiste': if (e.at < .7) e.yaw = turnTo(e.yaw, ya, 6 * dt); if (!e.n) { e.n = 1; Snd.play('charge', e, 1); } if (corre) { sp = 0; e.x -= Math.sin(e.yaw) * 19 * dt; e.z -= Math.cos(e.yaw) * 19 * dt; e.legs += 19 * dt; if (Math.random() < dt * 30) FX.smoke(e.x, .4, e.z, 1, 1.6, .7, .6); if (e.bump || e.at > 2.15) { if (e.bump) { FX.shake(.5, e.x, 0, e.z); Snd.play('thud', e, 1); } done(1.7); } } break;
      case 'martillo': if (e.at < .75) { e.yaw = turnTo(e.yaw, ya, 3 * dt); if (d > 4) sp = 3; } if (e.at > .85 && !e.n) { e.n = 1; const x = e.x - Math.sin(e.yaw) * 3.6, zz = e.z - Math.cos(e.yaw) * 3.6; foeBoom(x, .6, zz, 4.6, 24, COL.amb); addWave({ x, z: zz, r: 1.5, sp: 14 + p * 2, max: 26, dmg: 12, col: COL.amb }); Snd.play('thud', e, 1.2); FX.shake(.5, x, 0, zz); } if (e.at > 1.6) done(1.5); break;
      case 'escupe': e.yaw = turnTo(e.yaw, ya, 2 * dt); e.k1 -= dt; if (e.at > .6 && e.k1 <= 0 && e.n < 2 + p) { e.k1 = .38; const q = e.n ? 6 : .5, c = [clamp(Tg.x + Tg.vx * .6 + rnd(-q, q), -21, 21), clamp(Tg.z + Tg.vz * .6 + rnd(-q, q), -21, 21)]; lob(e.x - Math.sin(e.yaw) * 2, 4.4, e.z - Math.cos(e.yaw) * 2, ...c, 1.3, 12, 2.8, FOES.fundidor.eye); if (e.n < 3) Mision.pon(...c, 3.1, 1.3, 6); e.n++; e.rec = 1; Snd.play('meteoro', e, .7); } if (e.at > .9 + (2 + p) * .38) done(1.6); break;
      case 'sum': if (!e.n) { e.n = 1; summon(['rastrero', 'rastrero', 'dron', 'bola'], p); Snd.play('roar', e, .6); } if (e.at > 1) done(1.2); break;
      case 'aturde': if (e.at > 1.9) done(1); break;
    }
    if (sp) { e.x += dx / d * sp * dt; e.z += dz / d * sp * dt; e.legs += sp * dt; }
    const l = Math.hypot(e.x, e.z) || 1; if (l < 4) { e.x = (e.x || .01) * 4 / l; e.z *= 4 / l; } e.bump = World.push(e, 1.7, 5, .62); if (l > 21) { e.x *= 21 / l; e.z *= 21 / l; e.bump = true; }
    if (e.bump && !e.st) { const k = e.side * 3 * dt / d; e.x += dz * k; e.z -= dx * k; if (Math.random() < dt * .3) e.side *= -1; }
    this.pose(e); this.local(e, dt);
  },
  local(e, dt) {
    e.brazo = damp(e.brazo || 0, e.st === 'martillo' ? e.at < .8 ? 1 : -1 : 0, e.at > .8 ? 26 : 8, dt); e.caido = damp(e.caido || 0, e.st === 'aturde' ? 1 : 0, 7, dt);
    if (e.sof > 0 && Math.random() < dt * 26) FX.p(e.x + rnd(-1.4, 1.4), rnd(1.5, 5), e.z + rnd(-1.4, 1.4), 0, rnd(-3, 1), 0, .6, .14, FOES.fundidor.eye, 2.4, 6);
    const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1; if (d > 2.7 || P.y > 5) return; const c = e.st === 'embiste' && e.at > .95; P.x = e.x + dx / d * 2.7; P.z = e.z + dz / d * 2.7; if (P.inv <= 0) { hurtP(c ? 26 : 8, e.x, e.z); P.inv = Math.max(P.inv, .8); if (c) pushP(dx / d * 20, 7, dz / d * 20); }
  },
  pose(e) {
    const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), y = 3.4 - (e.caido || 0) * .9, s = e.sof > 0 ? 1 : 0;
    e.hs = [[e.x, y, e.z, 1.35], [e.x, y - 1.7, e.z, .95], [e.x + fx * .3, y + 1.75, e.z + fz * .3, .62], [e.x + fx * 1.15, y - .1, e.z + fz * 1.15, .82, s]]; for (const k of [-1, 1]) e.hs.push([e.x - fz * k * 1.75, y + .5, e.z + fx * k * 1.75, .8]); e.aim = () => [e.x + fx * .9, y, e.z + fz * .9];
  },
  draw(e, mt, gl) {
    const M = R.mesh, ey = FOES.fundidor.eye, so = e.sof > 0, fin = so && e.sof < 2 ? .55 + .45 * Math.sin(e.t * 22) : 1, h = so ? fin : (e.heat || 0) * .5, BL = [1, .82, .5], K = e.caido || 0, hy = 2.15 - K * .75, F = FR.make(null, e.x, 0, e.z, 0, e.yaw, 0), cor = e.st === 'embiste', B = FR.make(F, 0, hy + 1.25, 0, cor ? e.at > .95 ? -.5 : .16 : -.3 * K, 0, Math.sin(e.legs * .8) * .04);
    /* las placas se dibujan como metal, o al rojo cuando está blando */
    const pl = (m, f, x, y, z, a, b, c, col, g, ...r) => { mt(g ?? .62); R.put(m, f, x, y, z, a, b, c, h > .02 ? [col[0] + (.9 - col[0]) * h, col[1] * (1 - h * .4), col[2] * (1 - h * .8)] : col, 0, ...r); if (h > .06) { R.layer(1); R.mat(7); R.put(m, f, x, y, z, a * 1.01, b * 1.01, c * 1.01, [1, .13 + .1 * h, .01], h * .34, ...r); R.layer(0); } };
    for (const s of [-1, 1]) { const sw = Math.sin(e.legs * .8 + (s > 0 ? Math.PI : 0)) * .8 * (e.st && !cor ? .2 : 1), hp = [s * .75, hy, 0], kn = [s * 1.05, hy * .58, -.55 + sw * .5], ft = [s * 1.05, .28 + Math.max(0, -sw) * .3, sw]; mt(.5); R.limb(M.box, F, hp, kn, .72, MD); R.limb(M.taper, F, kn, ft, .8, DK); pl(M.box, F, ft[0], ft[1] - .05, ft[2] - .2, .95, .46, 1.5, LT); pl(M.box, F, kn[0], kn[1], kn[2] - .32, .8, .8, .35, LT); }
    mt(.5); R.put(M.hex, B, 0, -1.15, 0, 1.9, .7, 1.6, DK, 0); pl(M.hex, B, 0, .1, 0, 2.9, 2.1, 2.3, FOES.fundidor.c); pl(M.taper, B, 0, 1.2, .05, 2.5, .7, 2, LT);
    /* horno del pecho: es el punto débil cuando está blando */
    gl(); const u = 1.6 + Math.sin(e.t * 5) * .35; R.put(M.ball, B, 0, -.05, -1.02, so ? 1.45 : 1.05, so ? 1.45 : 1.05, .7, so ? BL : ey, so ? 3.4 : u); if (!so) { mt(.7); for (let i = -1; i < 2; i++) R.put(M.box, B, i * .34, -.05, -1.36, .12, 1.25, .12, DK, 0); } mt(.7); R.put(M.fat, B, 0, -.05, -1.12, 1.75, 1.3, 1.75, MD, 0, Math.PI / 2);
    for (const s of [-1, 1]) { mt(.6); R.put(M.taper, B, s * .7, 1.5, .95, .55, 2, .55, DK, 0, .25); gl(); R.put(M.ball, B, s * .7, 2.5, 1.2, .36, .3 + .2 * Math.sin(e.t * 13 + s), .36, ey, 2.2); pl(M.ball, B, s * 1.75, .95, 0, 1.5, 1.25, 1.5, LT); }
    /* cabeza con careta de soldador */
    const H = FR.make(B, 0, 1.95, -.35, 0, Math.sin(e.t * .9) * .15, 0); pl(M.hex, H, 0, 0, 0, 1, .95, 1, MD); pl(M.box, H, 0, -.02, -.45, .92, .95, .3, LT); gl(); R.put(M.box, H, 0, .12, -.62, .62, .15, .06, so ? BL : ey, 4);
    /* brazo derecho: martillo; izquierdo: cañón */
    const b = e.brazo || 0, v = (i, a, c, g) => a[i] + (b > 0 ? (c[i] - a[i]) * b : (g[i] - a[i]) * -b), P3 = (a, c, g) => [v(0, a, c, g), v(1, a, c, g), v(2, a, c, g)], el = P3([2.25, -.2, -.1], [2.2, 1.9, .4], [1.7, -.1, -1.4]), ha = P3([2.1, -1.1, -1.1], [1.5, 3, .2], [.9, -1.3, -2.4]), ca = P3([2.1, -1.5, -2.6], [1, 4, 1.6], [.4, -2.7, -3.6]);
    mt(.55); R.limb(M.box, B, [1.75, .8, 0], el, .62, MD); R.limb(M.taper, B, el, ha, .66, DK); R.limb(M.oct, B, ha, ca, .2, LT); pl(M.box, B, ...ca, 1.15, 1.15, 1.7, MD, .7, 0, 0, b * .4); gl(); R.put(M.box, B, ...ca, 1.2, .16, 1.75, ey, 2, 0, 0, b * .4);
    const q = (e.rec || 0) * .5, sube = e.st === 'escupe' ? .7 : -.35; mt(.55); R.limb(M.box, B, [-1.75, .8, 0], [-2.2, -.15, -.2], .62, MD); R.limb(M.oct, B, [-2.2, -.15, -.2 + q], [-1.9, -.15 + sube, -2.1 + q], .85, DK); gl(); R.put(M.ball, B, -1.9, -.15 + sube, -2.15 + q, .62, .62, .3, ey, e.st === 'escupe' ? 4 : 1.8);
    const o = FR.pt(B, 0, 0, -1.8); R.light(...o, so ? 17 : 10, 5 * (.5 + h), 1.6 * (.4 + h), .3 * (.5 + h));
  }
};
