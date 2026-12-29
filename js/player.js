'use strict';
/* Jugador: movimiento, armas, habilidades y modelo en primera persona */
const P = {
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, r: .45, h: 1.8, st: {}, ups: {}, syn: {}, ammo: [], own: [], w: 0, mul: 1, sens: 1, fov: 95,
  maxAmmo(i) { const w = WEAPONS[i]; return w.max >= 1e9 ? Infinity : Math.round(w.max * (1 + .35 * (this.ups.ammo || 0))); }
};
function resetPlayer() {
  Object.assign(P, { x: 0, y: 0, z: 11, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, ups: {}, syn: {}, w: 1, next: 1, prev: 0, own: [true, true, false, false, false, false], ammo: WEAPONS.map(w => w.start ?? Infinity), cd: 0, altCd: 0, charge: 0, sw: 0, ground: true, air: 0, jumps: 0, dashC: 2, dashT: 0, dashR: 0, inv: 0, hurtT: 0, healT: 0, ult: 0, over: 0, sing: 0, timeCd: 0, slowT: 0, revUsed: false, recoil: 0, rot: 0, bob: 0, bobA: 0, tilt: 0, landB: 0, swx: 0, swy: 0, zoom: 0, stormT: 4, regenT: 0, fall: 0, spin: 0, jb: 0, coy: 0, god: false, bl: 0 }); recalc(); P.hp = P.st.maxhp; P.drones = []; P.prot = 0; P.down = false; P.rv = 0; P.id = Net.me;
}
function recalc() {
  const u = id => P.ups[id] || 0, s = P.st, h0 = s.maxhp;
  Object.assign(s, { dmg: (1 + .15 * u('dmg')) * (u('glass') ? 2 : 1), rate: 1 + .12 * u('rate'), maxhp: Math.round((100 + 25 * u('hp')) * (u('glass') ? .5 : 1)), spd: 1 + .09 * u('spd'), crit: .05 + .1 * u('crit'), critM: 2 + .75 * u('crith'), head: 1 + .35 * u('head'), burn: .2 * u('burn'), shock: .14 * u('shock'), chill: .18 * u('chill'), pierce: u('pierce'), rico: .3 * u('rico'), steal: 2 * u('steal'), dashN: 2 + u('dash'), jumpN: 1 + u('jump'), dashD: 90 * u('dashd'), splash: 1 + .25 * u('splash'), singCd: 14 * Math.pow(.75, u('sing')), thorn: u('thorn'), boom: .3 * u('boom'), regen: 1.5 * u('regen'), dbl: .2 * u('dbl'), ult: 1 + .4 * u('ult'), exec: u('exec'), rev: u('rev'), time: u('time'), storm: u('storm'), fab: u('fab'), nova: u('nova') });
  P.syn = {}; for (const y of SYN) if (u(y.a) && u(y.b)) P.syn[y.id] = true; P.hp = Math.min(P.hp || s.maxhp, s.maxhp);
}
function addUp(id) { P.ups[id] = (P.ups[id] || 0) + 1; const old = { ...P.syn }; recalc(); if (id === 'hp') heal(40); if (id === 'ammo') WEAPONS.forEach((w, i) => P.ammo[i] = P.maxAmmo(i)); const n = SYN.find(s => P.syn[s.id] && !old[s.id]); if (n) { UI.msg('SINERGIA: ' + n.n.toUpperCase(), n.d, 'syn'); Snd.play('arm'); } }
const eyeY = () => P.y + 1.62 + P.landB;
const look = () => { const c = Math.cos(P.pitch); return [-Math.sin(P.yaw) * c, Math.sin(P.pitch), -Math.cos(P.yaw) * c]; };
const right = () => [Math.cos(P.yaw), 0, -Math.sin(P.yaw)];
function muzzle() { const d = look(), r = right(), u = [Math.sin(P.yaw) * Math.sin(P.pitch), Math.cos(P.pitch), Math.cos(P.yaw) * Math.sin(P.pitch)], z = 1 - P.zoom; return [P.x + d[0] * .95 + r[0] * .24 * z - u[0] * .2, eyeY() + d[1] * .95 - u[1] * .2, P.z + d[2] * .95 + r[2] * .24 * z - u[2] * .2]; }
function spreadDir(s) { const d = look(), r = right(), a = rnd(TAU), k = Math.sqrt(Math.random()) * s, u = [Math.sin(P.yaw) * Math.sin(P.pitch), Math.cos(P.pitch), Math.cos(P.yaw) * Math.sin(P.pitch)], c = Math.cos(a) * k, e = Math.sin(a) * k, v = [d[0] + r[0] * c + u[0] * e, d[1] + u[1] * e, d[2] + r[2] * c + u[2] * e], l = hypot3(...v); return [v[0] / l, v[1] / l, v[2] / l]; }

function kickGun(k) { P.recoil = Math.min(1.6, P.recoil + k * .55); P.rot = Math.min(1.4, P.rot + k * .5); P.pitch = clamp(P.pitch + k * .0042, -1.54, 1.54); P.yaw += rnd(-1, 1) * k * .0016; FX.trauma = Math.max(FX.trauma, Math.min(.42, k * .13)); }
function spend(n) { if (P.over > 0) return true; if (P.ammo[P.w] < n) return false; P.ammo[P.w] -= n; return true; }
const flashM = (c, k = 7) => { const m = muzzle(); FX.light(m[0], m[1], m[2], 9, c, k, .06); P.mz = .05; P.mzc = c; };
function fire(alt) {
  const w = WEAPONS[P.w], m = muzzle(), o = [P.x, eyeY(), P.z], rate = P.st.rate * (P.over > 0 ? 1.25 : 1), kc = Logros.color(w); S.shots++;
  const ray = (dmg, sp, opt, bw = .035, life = .07, k = 1.5) => { const d = spreadDir(sp), h = hitscan(...o, ...d, dmg, { col: kc, ...opt }); if (h.hit) S.hits++; if (Net.on && (!w.pel || Math.random() < .3)) Net.beam(P.w, h); FX.beam(m, [h.x, h.y, h.z], bw, life, kc, k); return h; };
  const go = () => {
    switch (w.id) {
      case 'aguja': ray(w.dmg, w.spread, { knock: 2 }); break;
      case 'enjambre': ray(w.dmg, w.spread * (1 + P.recoil * .6), { knock: 1, pc: .55 }, .03, .055, 1.2); break;
      case 'rompeolas': for (let i = 0; i < w.pel; i++) ray(w.dmg, w.spread, { knock: 2.4, pc: .25, noRic: i > 2 }, .025, .08, .9); break;
      case 'meteoro': { const d = look(); shoot({ x: m[0], y: m[1], z: m[2], ...aimVel(m, 38), team: 0, dmg: 45, sd: w.dmg * P.st.splash, r: .22, splash: 5.2 * P.st.splash, col: COL.amb, smoke: 1, life: 4 }); break; }
      case 'arco': arc(m); break;
      case 'lanza': { const h = ray(w.dmg, 0, { all: 1, knock: 10, fat: .22 }, .16, .5, 2.6); FX.beam(m, [h.x, h.y, h.z], .4, .22, kc, .5); const L = Math.min(h.t, 70); for (let i = 0; i < L; i += .7) { const a = i * 1.7, q = i / h.t; FX.p(lerp(m[0], h.x, q) + Math.cos(a) * .14, lerp(m[1], h.y, q) + Math.sin(a) * .14, lerp(m[2], h.z, q), Math.cos(a) * .7, Math.sin(a) * .7, 0, .6, .07, kc, 3); } FX.burst(h.x, h.y, h.z, 24, kc, 11, .07, .5, 8, 4); R.pulse(h.x, h.z, .6, 15); break; }
    }
  };
  if (!alt) {
    if (!spend(1)) { Snd.play('empty', null, 1, .2); P.cd = .25; autoSwitch(); return; } go(); if (P.st.dbl && Math.random() < P.st.dbl && w.id !== 'arco') later(.05, go); P.cd = w.cd / rate; kickGun(w.kick); Snd.play(w.id, null, w.id === 'arco' ? .5 : .75, .04); flashM(kc, w.id === 'arco' ? 3 : 8); if (w.id === 'rompeolas') P.pump = .5;
  } else switch (w.id) {
    case 'enjambre': if (!spend(20)) return void Snd.play('empty', null, 1, .2); shoot({ x: m[0], y: m[1], z: m[2], ...aimVel(m, 25, 4), grav: 17, team: 0, dmg: 20, sd: 95 * P.st.splash, splash: 4.6 * P.st.splash, r: .2, col: COL.yel, trail: 1, life: 2.4, bounce: 1 }); P.altCd = .75; kickGun(1.2); Snd.play('meteoro', null, .5); break;
    case 'rompeolas': if (!spend(2)) return void Snd.play('empty', null, 1, .2); for (let i = 0; i < 24; i++) ray(w.dmg, w.spread * 1.55, { knock: 3.4, pc: .25, noRic: i > 3 }, .025, .09, .9); P.altCd = P.cd = 1.15 / rate; P.pump = .7; kickGun(3); { const d = look(); P.vx -= d[0] * 9; P.vy = Math.max(P.vy - d[1] * 9, P.vy); P.vz -= d[2] * 9; } Snd.play('rompeolas', null, 1); flashM(kc, 13); break;
    case 'meteoro': if (!spend(3)) return void Snd.play('empty', null, 1, .2); for (let i = 0; i < 5; i++) { const r = right(), a = (i - 2) * .16; const v = aimVel(m, 26, 5); shoot({ x: m[0], y: m[1], z: m[2], vx: v.vx + r[0] * a * 34, vy: v.vy + rnd(3), vz: v.vz + r[2] * a * 34, team: 0, dmg: 20, sd: 58 * P.st.splash, r: .2, splash: 3.4 * P.st.splash, col: COL.red, home: 5, smoke: 1, life: 4 }); } P.altCd = P.cd = 1.3 / rate; kickGun(2); Snd.play('meteoro'); flashM(kc, 10); break;
    case 'arco': if (!spend(30)) return void Snd.play('empty', null, 1, .2); shoot({ x: m[0], y: m[1], z: m[2], ...aimVel(m, 8.5), team: 0, orb: 1, r: .4, col: COL.ice, life: 4.2 }); P.altCd = 1.1; kickGun(1.4); Snd.play('over', null, .4); break;
  }
}
/* apunta los proyectiles a donde mira la cruz, no en paralelo al arma */
function aimVel(m, sp, up = 0) { const d = look(), w = World.ray(P.x, eyeY(), P.z, ...d, 60), t = Math.max(4, w.t), x = P.x + d[0] * t - m[0], y = eyeY() + d[1] * t - m[1], z = P.z + d[2] * t - m[2], l = hypot3(x, y, z); return { vx: x / l * sp, vy: y / l * sp + up, vz: z / l * sp }; }
function arc(m) {
  const kc = Logros.color(WEAPONS[4]), d = look(), o = [P.x, eyeY(), P.z]; let b = null, bs = .86; for (const e of E) { if (!alive(e)) continue; for (const s of e.hs) { const x = s[0] - o[0], y = s[1] - o[1], z = s[2] - o[2], l = hypot3(x, y, z); if (l - s[3] > 18) continue; const c = (x * d[0] + y * d[1] + z * d[2]) / (l || 1) + s[3] / (l + 1) * .3; if (c > bs && World.los(...o, s[0], s[1], s[2])) { bs = c; b = [e, s]; } } }
  if (!b) { const h = World.ray(...o, ...d, 13), e = [o[0] + d[0] * h.t + rnd(-.8, .8), o[1] + d[1] * h.t + rnd(-.8, .8), o[2] + d[2] * h.t + rnd(-.8, .8)]; FX.bolt(m, e, kc, .04, .07, .5); if (Math.random() < .5) Net.beam(4, { x: e[0], y: e[1], z: e[2] }); return; }
  S.hits++; const [e, s] = b, c = [s[0], s[1], s[2]]; FX.bolt(m, c, kc, .075, .09, .45); if (Math.random() < .5) Net.beam(4, { x: c[0], y: c[1], z: c[2] }); hurt(e, WEAPONS[4].dmg, { x: c[0], y: c[1], z: c[2], dx: d[0], dy: d[1], dz: d[2], src: 'gun', pc: .4, weak: s[4], part: s[5] }); if (Math.random() < .45) chain(e, 8, 3); FX.light(...c, 7, kc, 5, .09);
}
function autoSwitch() { for (const i of [1, 4, 2, 0]) if (P.own[i] && (P.ammo[i] > 5)) return setGun(i); setGun(0); }
function setGun(i) { if (i === P.w || !P.own[i] || i === P.next && P.sw > 0) return; P.prev = P.w; P.next = i; P.sw = .26; P.charge = 0; Snd.play('ui'); }

function updPlayer(dt) {
  if (P.down) { Input.k = {}; Input.hit = {}; Input.b = [false, false, false]; Input.bHit = [false, false, false]; Input.wheel = 0; Net.caido(dt); }
  const I = Input, st = P.st, k = I.k; if (I.free && !I.locked && !Tac.on && I.px !== undefined) { if (I.px < .06) I.mx -= 900 * dt; else if (I.px > .94) I.mx += 900 * dt; } const sens = .0021 * P.sens * (1 - P.zoom * .72); const mx = I.mx * sens, my = I.my * sens; P.yaw -= mx; P.pitch = clamp(P.pitch - my, -1.54, 1.54); P.swx = damp(P.swx, clamp(mx * 1.4, -.12, .12), 12, dt); P.swy = damp(P.swy, clamp(my * 1.4, -.12, .12), 12, dt);
  for (const c of ['inv', 'cd', 'altCd', 'sing', 'timeCd', 'slowT', 'hurtT', 'healT', 'jb', 'coy', 'mz', 'pump']) P[c] = Math.max(0, (P[c] || 0) - dt * (c === 'hurtT' ? 1.7 : 1));
  /* movimiento */
  let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0); if (Tac.on && !P.down) { f += Tac.y; s += Tac.x; } let l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; } const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), wx = -sy * f + cy * s, wz = -cy * f - sy * s;
  const max = 9.6 * st.spd * (S.mis ? Mision.peso() : 1) * (P.over > 0 ? 1.15 : 1);
  if (I.hit.Space) P.jb = .13; if (P.ground) { P.coy = .1; P.air = 0; }
  if (P.jb > 0) { if (P.coy > 0) { P.vy = 9.7; P.jb = P.coy = 0; P.ground = false; Snd.play('jump', null, .7); } else if (P.air < st.jumpN) { P.air++; P.jb = 0; P.vy = 9.4; if (l) { const v = Math.max(max * .9, Math.hypot(P.vx, P.vz) * .9); P.vx = lerp(P.vx, wx * v, .7); P.vz = lerp(P.vz, wz * v, .7); } Snd.play('jump', null, 1); FX.ring(P.x, P.y + .1, P.z, .3, 7, .3, COL.cy, 1.4); } }
  if ((I.hit.ShiftLeft || I.hit.ShiftRight) && P.dashC >= 1 && P.dashT <= 0 && !(S.mis && Mision.cargado())) { P.dashC--; P.dashT = .17; P.inv = Math.max(P.inv, .26); const wl = Math.hypot(wx, wz) || 1; let dx = wx / wl, dz = wz / wl; if (!l) { dx = -sy; dz = -cy; } P.dx = dx; P.dz = dz; P.dashHit = new Set(); Snd.play('dash'); R.post.chroma = 1; for (let i = 0; i < 16; i++) FX.p(P.x + rnd(-1, 1), P.y + rnd(.2, 1.8), P.z + rnd(-1, 1), -dx * 9, 0, -dz * 9, .3, .05, COL.cy, 2, 0, 0, .09); }
  P.est = P.dashT > 0 ? Logros.prem() & 5 : 0; if (P.est) Logros.estela(P, 5, P.est & 4);
  P.dashC = Math.min(st.dashN, P.dashC + dt / 1.7);
  if (P.dashT > 0) {
    P.dashT -= dt; P.vx = P.dx * 31; P.vz = P.dz * 31; P.vy = Math.max(P.vy, 0) * .5; if (st.dashD) for (const e of E.slice()) if (alive(e) && !P.dashHit.has(e) && Math.hypot(e.x - P.x, e.z - P.z) < e.r + 1.7 && P.y < e.y + e.h && P.y + 2 > e.y) { P.dashHit.add(e); hurt(e, st.dashD, { src: 'dash', dx: P.dx, dy: 0, dz: P.dz }); FX.shake(.2); Snd.play('thud', e, .5); }
    if (P.dashT <= 0) { P.vx *= .42; P.vz *= .42; if (P.syn.dashdboom) explode(P.x, P.y + .8, P.z, 4.5, 80, 0, COL.amb, { self: false }); }
  } else {
    const sp = Math.hypot(P.vx, P.vz); if (P.ground) { const fr = Math.exp(-(l ? 6 : 13) * dt); if (sp > max || !l) { P.vx *= fr; P.vz *= fr; } const a = 95 * dt; if (l) { const tx = wx * max - P.vx, tz = wz * max - P.vz, q = Math.hypot(tx, tz); if (q > 0) { const m = Math.min(a, q); P.vx += tx / q * m; P.vz += tz / q * m; } } }
    else if (l) { const a = 38 * dt, cur = P.vx * wx + P.vz * wz, ad = clamp(max - cur, 0, a); P.vx += wx * ad; P.vz += wz * ad; const n = Math.hypot(P.vx, P.vz); if (n > max) { const d = Math.exp(-1.1 * dt); P.vx *= d; P.vz *= d; } }
    P.vy -= 26 * dt;
  }
  const steps = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz, P.vy) * dt / .3)); for (let i = 0; i < steps; i++) {
    const h = dt / steps; P.x += P.vx * h; P.z += P.vz * h; const ox = P.x, oz = P.z; if (World.push(P, P.r, P.h)) { const nx = P.x - ox, nz = P.z - oz, q = Math.hypot(nx, nz); if (q > 1e-5) { const v = (P.vx * nx + P.vz * nz) / q; if (v < 0) { P.vx -= v * nx / q; P.vz -= v * nz / q; } } }
    P.y += P.vy * h; const g = World.ground(P.x, P.z, P.y, P.r * .7), c = World.ceil(P.x, P.z, P.y, P.h, P.r * .6); if (P.vy > 0 && P.y + P.h > c) { P.y = c - P.h; P.vy = 0; }
    if (P.y <= g + (P.ground && P.vy <= 0 ? .3 : 0) && P.vy <= 0) { if (!P.ground) { const v = -P.vy; if (v > 5) { P.landB = -Math.min(.3, v * .014); Snd.play('land', null, clamp(v / 16, .3, 1)); if (P.syn.airjump && v > 13) { FX.ring(P.x, g + .15, P.z, 1, 40, .4, COL.cy, 3); R.pulse(P.x, P.z, 1.2, 22); FX.shake(.4); for (const e of E.slice()) if (alive(e) && Math.hypot(e.x - P.x, e.z - P.z) < 9 && Math.abs(e.y - g) < 4) hurt(e, 120, { src: 'land' }); } } } P.ground = true; if (P.y < g) P.y = P.y < g - .02 ? Math.min(g, damp(P.y, g, 28, h) + .01) : g; else P.y = g; P.vy = 0; } else P.ground = false;
  }
  for (const p of World.pads) { p.cd -= dt; if (World.t >= 9 && p.cd <= 0 && P.y < .7 && Math.hypot(P.x - p.x, P.z - p.z) < 1.35) { p.cd = .5; P.vy = p.p; P.vx = p.dx; P.vz = p.dz; P.ground = false; P.air = 0; P.coy = 0; P.y += .1; Snd.play('pad'); FX.ring(p.x, .3, p.z, .8, 9, .4, COL.cy, 2.5); R.pulse(p.x, p.z, .8, 16); } }
  /* balanceo de cámara y arma */
  const sp = Math.hypot(P.vx, P.vz); P.bobA = damp(P.bobA, P.ground ? Math.min(1, sp / 9) : 0, 9, dt); P.bob += dt * (6 + sp * .75); P.tilt = damp(P.tilt, P.down ? .3 : -s * .022, 9, dt); P.landB = damp(P.landB, P.down ? -1.1 : 0, P.down ? 5 : 10, dt); P.recoil = damp(P.recoil, 0, 13, dt); P.rot = damp(P.rot, 0, 10, dt);
  if (P.down) return;
  /* armas */
  if (P.sw > 0) { P.sw -= dt; if (P.sw < .13 && P.w !== P.next) P.w = P.next; } for (let i = 0; i < 6; i++) if (I.hit['Digit' + (i + 1)]) setGun(i);
  if (I.wheel) { let i = P.next; for (let n = 0; n < 6; n++) { i = (i + Math.sign(I.wheel) + 6) % 6; if (P.own[i]) break; } setGun(i); } if (I.hit.KeyR) setGun(P.prev);
  const w = WEAPONS[P.w], can = P.sw <= .05; P.zoom = damp(P.zoom, w.id === 'lanza' && I.b[2] ? 1 : 0, 14, dt); P.spin += dt * (I.b[0] ? 22 : 3); if (I.bHit[0]) P.bl = .12; P.bl -= dt;
  if (can && P.cd <= 0 && (w.auto ? I.b[0] : P.bl > 0)) { P.bl = 0; fire(false); }
  if (w.id === 'aguja') { if (I.b[2] && can) { P.charge = Math.min(1, P.charge + dt * 1.5 * st.rate); if (P.charge < 1) P.recoil = P.charge * .2; } else { if (P.charge > .35) { const kc = Logros.color(w), c = P.charge, m = muzzle(), d = look(), h = hitscan(P.x, eyeY(), P.z, ...d, 40 + 130 * c * c, { all: 1, col: kc, knock: 8, fat: .12 }); Net.beam(0, h, true); FX.beam(m, [h.x, h.y, h.z], .05 + .1 * c, .3, kc, 2.6); Snd.play('carga', null, .6 + c * .4); kickGun(1 + 1.6 * c); flashM(kc, 12); P.cd = .2; if (c >= 1) explode(h.x, h.y, h.z, 2.6 * st.splash, 45, 0, kc, { self: false }); } P.charge = 0; } }
  else if (I.b[2] && can && P.altCd <= 0 && P.cd <= 0 && w.id !== 'lanza') fire(true);
  if (I.hit.KeyE && P.sing <= 0) { P.sing = st.singCd; const m = muzzle(); shoot({ x: m[0], y: m[1], z: m[2], ...aimVel(m, 26, 2.5), grav: 12, team: 0, sing: 1, r: .25, dmg: 10, splash: 1, col: COL.vio, trail: 1, life: 1.6 }); Snd.play('dash', null, .6); P.recoil = 1; }
  if (I.hit.KeyQ && P.ult >= 1 && P.over <= 0) { P.over = P.overM = 7 + 2 * (P.ups.ult || 0); P.ult = 0; Snd.play('over'); R.post.flash = .5; FX.shake(.5); R.pulse(P.x, P.z, 2, 26); FX.ring(P.x, P.y + 1, P.z, 1, 45, .5, COL.cy, 3); for (let i = Shots.length - 1; i >= 0; i--) if (Shots[i].team) Shots.splice(i, 1); UI.msg('SOBRECARGA', '', 'syn', 1.1); }
  if (P.over > 0) { P.over -= dt; if (P.over <= 0) { P.over = 0; Snd.play('overoff'); } }
  if (st.regen) heal(st.regen * dt); if (st.fab) { P.regenT += dt; if (P.regenT > 1) { P.regenT = 0; giveAmmo(.014); } }
  P.mul = st.dmg * (P.ground ? 1 : 1 + .3 * (P.ups.air || 0)) * (P.hp < st.maxhp * .4 ? 1 + .5 * (P.ups.low || 0) : 1) * (P.over > 0 ? 1.6 : 1);
  /* aliados */
  const nb = 2 * (P.ups.blades || 0); P.bladeT = (P.bladeT || 0) - dt; if (nb && P.bladeT <= 0) { P.bladeT = .16; for (const e of E.slice()) if (alive(e)) for (let i = 0; i < nb; i++) { const b = blade(i, nb); if (e.hs.some(q => hypot3(q[0] - b[0], q[1] - b[1], q[2] - b[2]) < q[3] + .75)) { hurt(e, 24, { src: 'blade' }); FX.burst(...b, 4, COL.cy, 6, .05, .25); if (P.syn.bladessteal) heal(.7); break; } } }
  const nd = P.ups.drone || 0; while (P.drones.length < nd) P.drones.push({ x: P.x, y: P.y + 3, z: P.z, cd: 1, yaw: 0 }); P.drones.forEach((d, i) => { const a = P.yaw + (i - (nd - 1) / 2) * 1.1 + Math.PI * .15, tx = P.x + Math.sin(a) * 1.7, tz = P.z + Math.cos(a) * 1.7; d.x = damp(d.x, tx, 5, dt); d.z = damp(d.z, tz, 5, dt); d.y = damp(d.y, P.y + 2.5 + Math.sin(S.t * 2 + i) * .15, 5, dt); d.cd -= dt; const t = near(d.x, d.y, d.z, 26); if (t) { const c = aimAt(t); d.yaw = turnTo(d.yaw, yawTo(c[0] - d.x, c[2] - d.z), 9 * dt); if (d.cd <= 0 && World.los(d.x, d.y, d.z, ...c)) { d.cd = P.syn.dronerate ? .16 : .34; FX.beam([d.x, d.y, d.z], c, .035, .08, COL.grn, 1.8); hurt(t, 13, { x: c[0], y: c[1], z: c[2], src: 'drone' }); Snd.play('hit', d, .5, .06); } } });
  if (st.storm) { P.stormT -= dt; if (P.stormT <= 0) { P.stormT = 4; const L = E.filter(alive).sort(() => Math.random() - .5).slice(0, 5); for (const e of L) { const c = aimAt(e); FX.bolt([c[0] + rnd(-3, 3), 24, c[2] + rnd(-3, 3)], c, COL.ice, .16, .3, 1.3); hurt(e, 80, { src: 'storm' }); FX.light(...c, 12, COL.ice, 12, .2); } if (L.length) Snd.play('zap', null, .9); } }
}
const blade = (i, n, q = P) => { const a = S.t * 3.4 + i / n * TAU; return [q.x + Math.cos(a) * 2.5, q.y + 1 + Math.sin(a * 2) * .25, q.z + Math.sin(a) * 2.5]; };
function drawAllies(t) { drawBlades(P, 2 * (P.ups.blades || 0), t); for (const d of P.drones) drawDrone(d); }
function drawBlades(q, nb, t) {
  R.layer(0); for (let i = 0; i < nb; i++) { const b = blade(i, nb, q), a = t * 3.4 + i / nb * TAU, F = FR.make(null, ...b, 0, -a, 0); R.mat(2, .9); R.put(R.mesh.octa, F, 0, 0, 0, .3, .1, 1.5, [.3, .35, .4], 0); R.mat(3); R.put(R.mesh.octa, F, .08, 0, 0, .16, .05, 1.55, COL.cy, 2.5); R.seg(...b, b[0] + Math.sin(a) * 1.1, b[1], b[2] - Math.cos(a) * 1.1, .2, 0, .2, .7, 1, .7); }
}
function drawDrone(d) {
  { const F = FR.make(null, d.x, d.y, d.z, 0, d.yaw, 0); R.mat(2, .7); R.put(R.mesh.ball, F, 0, 0, 0, .34, .26, .4, [.25, .3, .28], 0); R.put(R.mesh.box, F, 0, .02, .05, .7, .05, .16, [.2, .24, .22], 0); R.mat(3); R.put(R.mesh.ball, F, 0, 0, -.17, .13, .13, .1, COL.grn, 3); }
}

/* ---------- arma en pantalla ---------- */
R.limb = (m, F, a, b, w, c, em = 0, w2) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hypot3(dx, dy, dz) || .001; R.put(m, F, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, w2 || w, l, c, em, Math.asin(clamp(dy / l, -1, 1)), yawTo(dx, dz), 0); };
function drawGun(cam, t) {
  if (P.zoom > .85) return; const M = R.mesh, D = [.045, .047, .058], G = [.12, .12, .14], L = [.23, .22, .22], w = WEAPONS[P.w], c = P.over > 0 ? COL.cy : Logros.color(w), fwd = -Math.PI / 2;
  const sw = P.sw > 0 ? 1 - Math.abs(P.sw - .13) / .13 : 0, C = FR.make(null, cam.x, cam.y, cam.z, cam.pitch, cam.yaw, cam.roll), bx = Math.sin(P.bob) * .012 * P.bobA, by = -Math.abs(Math.cos(P.bob)) * .013 * P.bobA, z = 1 - P.zoom;
  const F = FR.make(C, (.235 + bx - P.swx * .3) * z, -.235 + by + P.swy * .3 - sw * .3 + clamp(-P.vy * .0022, -.03, .03), -.52 + P.recoil * .085, P.rot * .11 - sw * .9 - P.swy * .5, P.swx * .9 + .03, P.tilt * 2 + P.swx * 1.2);
  R.layer(2); const e = 1.6 + P.recoil * 2.4, mt = (g = .6) => R.mat(2, g), gl = () => R.mat(3), B = (x, y, z, a, b, d, col, em, rx, ry, rz) => R.put(M.box, F, x, y, z, a, b, d, col, em, rx, ry, rz), O = (x, y, z, a, d, col, em) => R.put(M.oct, F, x, y, z, a, d, a, col, em, fwd);
  /* guante y antebrazo */
  mt(.3); B(.005, -.105, .1, .062, .12, .07, G, 0, .3); B(0, -.13, .11, .085, .075, .1, [.13, .13, .15], 0, .2); R.limb(M.oct, F, [.02, -.15, .16], [.12, -.3, .55], .11, [.12, .12, .14]); gl(); B(.02, -.105, .165, .06, .012, .03, c, e * .7);
  const mz = { aguja: -.34, enjambre: -.5, rompeolas: -.52, meteoro: -.46, arco: -.44, lanza: -.78 }[w.id];
  switch (w.id) {
    case 'aguja': mt(.7); B(0, 0, 0, .055, .075, .3, L); B(0, .012, -.1, .045, .05, .32, D); B(0, .044, -.02, .03, .018, .3, G); O(0, .008, -.28, .034, .13, D); B(0, -.045, -.08, .035, .03, .14, G); gl(); B(.03, .008, -.02, .006, .02, .2, c, e + P.charge * 5); B(-.03, .008, -.02, .006, .02, .2, c, e + P.charge * 5); B(0, .056, .1, .008, .01, .014, c, 3); if (P.charge > 0) { R.layer(3); R.put(M.ball, F, 0, .008, mz, .16 * P.charge, .16 * P.charge, .16 * P.charge, c, 1.5 + P.charge * 2); R.layer(2); } break;
    case 'enjambre': mt(.6); B(0, 0, 0, .07, .1, .34, D); B(0, .052, -.03, .05, .025, .4, L); B(0, -.01, -.24, .055, .06, .2, G); for (let i = 0; i < 3; i++) { const a = P.spin + i * TAU / 3; O(Math.cos(a) * .019, .005 + Math.sin(a) * .019, -.38, .02, .22, L); } O(0, .005, -.33, .068, .035, D); B(-.001, -.1, -.06, .042, .14, .075, G, 0, -.2); B(0, -.005, .2, .045, .06, .12, D); gl(); B(.036, .01, 0, .004, .028, .24, c, e); B(-.036, .01, 0, .004, .028, .24, c, e); B(-.001, -.1, -.1, .02, .1, .004, c, e * .8, -.2); break;
    case 'rompeolas': { const pu = Math.sin(clamp(P.pump / .5, 0, 1) * Math.PI) * .09; mt(.65); B(0, 0, .02, .08, .1, .3, D); O(-.024, .018, -.28, .052, .46, G); O(.024, .018, -.28, .052, .46, G); B(0, -.038, -.26 + pu, .085, .055, .17, L); for (let i = 0; i < 4; i++) B(0, -.038, -.32 + i * .04 + pu, .09, .06, .01, D); B(0, .058, -.12, .028, .016, .4, L); O(-.024, .018, -.5, .062, .03, L); O(.024, .018, -.5, .062, .03, L); gl(); for (let i = 0; i < 4; i++) B(.043, .012, -.06 + i * .045, .004, .035, .018, c, e); for (let i = 0; i < 4; i++) B(-.043, .012, -.06 + i * .045, .004, .035, .018, c, e); break; }
    case 'meteoro': mt(.6); O(0, .03, -.1, .15, .62, D); O(0, .03, -.4, .18, .08, L); O(0, .03, .17, .17, .1, L); B(0, -.05, -.05, .06, .07, .22, G); B(-.1, .06, -.06, .05, .05, .16, L); B(.075, .03, -.1, .02, .06, .3, G); gl(); O(0, .03, -.443, .115, .004, c, e * .8); O(0, .03, -.33, .155, .018, c, e); O(0, .03, .1, .155, .018, c, e); B(-.1, .06, -.142, .03, .03, .004, COL.cy, 2); break;
    case 'arco': mt(.7); B(0, 0, .03, .08, .1, .28, D); B(0, .05, .02, .05, .03, .24, L); O(0, .01, -.2, .05, .28, G); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + Math.PI / 2; R.limb(M.box, F, [Math.cos(a) * .05, .01 + Math.sin(a) * .05, -.1], [Math.cos(a) * .075, .01 + Math.sin(a) * .075, -.4], .016, L); } gl(); for (let i = 0; i < 4; i++) R.put(M.fat, F, 0, .01, -.12 - i * .06, .085, .06, .085, c, e * (.5 + .5 * Math.sin(t * 12 - i * 1.4)), fwd); R.put(M.ball, F, 0, .01, -.37, .05, .05, .05, c, 3 + P.recoil * 6); break;
    case 'lanza': mt(.75); B(0, 0, .04, .07, .1, .34, D); B(0, .035, -.36, .03, .022, .72, L); B(0, -.03, -.36, .03, .022, .72, L); B(0, 0, -.17, .062, .1, .1, G); B(0, .085, 0, .04, .045, .19, D); B(0, -.01, .25, .05, .08, .12, G); for (let i = 0; i < 4; i++) B(0, .003, -.3 - i * .13, .042, .1, .022, G); gl(); B(0, .003, -.4, .012, .03, .62, c, (P.cd > .1 ? .4 : e * 1.2)); B(0, .085, -.097, .03, .033, .004, COL.red, 2); B(.037, .01, .04, .004, .03, .2, c, e); B(-.037, .01, .04, .004, .03, .2, c, e); break;
  }
  if (P.mz > 0) { const u = P.mz / .05, g = (w.id === 'rompeolas' ? .5 : w.id === 'enjambre' || w.id === 'aguja' ? .24 : .36) * (.6 + u * .5), a = rnd(TAU); R.layer(3); R.mat(7); for (let i = 0; i < 3; i++) R.put(M.octa, F, 0, .01, mz - g * .35, g * .35, g * 1.1, g * .2, P.mzc, 2.4 * u, 0, 0, a + i * TAU / 6); R.put(M.octa, F, 0, .01, mz - g * .6, g * .3, g * .3, g * 1.7, COL.wht, 1.8 * u); }
  R.layer(0); R.mat(0);
}
