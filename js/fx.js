'use strict';
/* Partículas, escombros, rayos, ondas, luces breves y números de daño */
const FX = (() => {
  const N = 3600, F = 16, d = new Float32Array(N * F); let n = 0;
  const debris = [], beams = [], rings = [], flash = [], nums = [], smokeC = [.05, .045, .05];
  const X = { nums, beams, trauma: 0, dens: 1 };
  /* x y z vx vy vz vida max tam tipo r g b grav arrastre estela */
  X.p = (x, y, z, vx, vy, vz, life, size, col, k = 1, grav = 0, drag = 0, str = 0, type = 0) => { if (n >= N) return; const o = n++ * F; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = d[o + 7] = life; d[o + 8] = size; d[o + 9] = type; d[o + 10] = col[0] * k; d[o + 11] = col[1] * k; d[o + 12] = col[2] * k; d[o + 13] = grav; d[o + 14] = drag; d[o + 15] = str; };
  X.burst = (x, y, z, c, col, sp = 8, size = .06, life = .5, grav = 14, k = 3, nx = 0, ny = 0, nz = 0) => { c = Math.ceil(c * X.dens); for (let i = 0; i < c; i++) { const u = rnd(-1, 1), a = rnd(TAU), s = Math.sqrt(1 - u * u), v = sp * rnd(.25, 1); X.p(x, y, z, (Math.cos(a) * s + nx) * v, (u + ny) * v, (Math.sin(a) * s + nz) * v, life * rnd(.5, 1), size * rnd(.6, 1.2), col, k, grav, 1.5, .035); } };
  X.smoke = (x, y, z, c, sp = 2, size = .8, life = 1) => { c = Math.ceil(c * X.dens); for (let i = 0; i < c; i++) X.p(x + rnd(-.3, .3), y + rnd(-.3, .3), z + rnd(-.3, .3), rnd(-sp, sp), rnd(0, sp), rnd(-sp, sp), life * rnd(.6, 1), size * rnd(.7, 1.3), smokeC, 1, -1, 2, 0, 2); };
  X.beam = (a, b, w, life, col, k = 2) => { beams.push({ a, b, w, life, max: life, col, k }); };
  X.bolt = (a, b, col, w = .06, life = .13, jag = .5) => { const l = hypot3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), c = clamp(Math.ceil(l / .9), 2, 16); let p = a; for (let i = 1; i <= c; i++) { const t = i / c, j = i === c ? 0 : jag * Math.sin(t * Math.PI) ** .5, q = [lerp(a[0], b[0], t) + rnd(-j, j), lerp(a[1], b[1], t) + rnd(-j, j), lerp(a[2], b[2], t) + rnd(-j, j)]; X.beam(p, q, w, life, col, 2.4); p = q; } };
  X.ring = (x, y, z, r, sp, life, col, k = 1.5, rx = 0, rz = 0) => rings.push({ x, y, z, r, sp, life, max: life, col, k, rx, rz });
  X.light = (x, y, z, R_, col, k, life = .15) => flash.push({ x, y, z, R: R_, col, k, life, max: life });
  X.shake = (a, x, y, z) => { if (x !== undefined) { const l = hypot3(x - P.x, y - P.y, z - P.z); a *= clamp(1.25 - l / 28, 0, 1); } X.trauma = Math.min(1, X.trauma + a); };
  X.num = (x, y, z, v, cls) => { if (nums.length > 60) nums.shift(); nums.push({ x: x + rnd(-.3, .3), y: y + rnd(0, .3), z: z + rnd(-.3, .3), v, cls, t: 0, vx: rnd(-30, 30) }); };
  X.boom = (x, y, z, r, col) => {
    const k = r / 5; X.burst(x, y, z, 46 * k + 12, col, 11 + r * 2.2, .085, .7, 10, 4); X.burst(x, y, z, 16 * k, COL.wht, 6, .16, .3, 0, 4); X.smoke(x, y, z, 7 * k + 2, 3, r * .34, 1.1);
    for (let i = 0; i < 7; i++) X.p(x + rnd(-.4, .4) * r * .5, y + rnd(-.2, .5) * r * .5, z + rnd(-.4, .4) * r * .5, 0, 1, 0, rnd(.16, .34), r * rnd(.35, .62), col, 1.5, 0, 0, 0, 0);
    X.ring(x, y, z, r * .2, r * 3.6, .32, col, 2, 0, 0); X.ring(x, y, z, r * .2, r * 2.7, .3, col, 1.4, rnd(-1, 1) + 1.2, rnd(-1, 1)); X.light(x, y + .5, z, r * 4, col, 16, .32); R.pulse(x, z, 1.1 * k + .2, 17); X.shake(.42 * k + .1, x, y, z); Snd.play('boom', { x, z }, .75 + .25 * k, .05);
  };
  /* deshace un modelo en sus piezas */
  X.shatter = (cap, x, y, z, pow = 1, vx = 0, vz = 0) => {
    for (let i = 0; i < cap.length; i += 2) { const m = cap[i + 1]; if (debris.length > 170) debris.shift(); const px = m[3], py = m[7], pz = m[11], dx = px - x, dy = py - y + .4, dz = pz - z, l = hypot3(dx, dy, dz) + .2, s = rnd(3, 8) * pow; if (m[16] === 4 || m[16] === 7) continue; debris.push({ m: cap[i], d: m, vx: dx / l * s + vx * .3, vy: dy / l * s + rnd(2, 5), vz: dz / l * s + vz * .3, a: [rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)], t: 0, L: rnd(.9, 1.7) }); }
  };
  X.update = dt => {
    for (let i = 0; i < n;) { const o = i * F; d[o + 6] -= dt; if (d[o + 6] <= 0) { n--; if (i !== n) d.copyWithin(o, n * F, n * F + F); continue; } const k = d[o + 14] ? Math.exp(-d[o + 14] * dt) : 1; d[o + 3] *= k; d[o + 4] = d[o + 4] * k - d[o + 13] * dt; d[o + 5] *= k; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; if (d[o + 1] < .04 && d[o + 13] > 0) { d[o + 1] = .04; d[o + 4] *= -.45; d[o + 3] *= .7; d[o + 5] *= .7; } i++; }
    for (const L of [beams, rings, flash]) for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; e.life -= dt; if (e.r !== undefined && e.sp) e.r += e.sp * dt * (e.life / e.max + .2); if (e.life <= 0) L.splice(i, 1); }
    for (let i = debris.length - 1; i >= 0; i--) { const b = debris[i], m = b.d; b.t += dt; if (b.t > b.L) { debris.splice(i, 1); continue; } b.vy -= 20 * dt; m[3] += b.vx * dt; m[7] += b.vy * dt; m[11] += b.vz * dt; if (m[7] < .15 && b.vy < 0) { m[7] = .15; b.vy *= -.4; b.vx *= .65; b.vz *= .65; b.a = b.a.map(v => v * .6); } const [wx, wy, wz] = b.a; for (let c = 0; c < 3; c++) { const X_ = m[c], Y = m[4 + c], Z = m[8 + c]; m[c] = X_ + (wy * Z - wz * Y) * dt; m[4 + c] = Y + (wz * X_ - wx * Z) * dt; m[8 + c] = Z + (wx * Y - wy * X_) * dt; } m[18] = Math.max(0, .5 - b.t * 5); m[19] = smooth(b.L * .4, b.L, b.t); }
    for (let i = nums.length - 1; i >= 0; i--) { nums[i].t += dt; if (nums[i].t > .75) nums.splice(i, 1); }
    X.trauma = Math.max(0, X.trauma - dt * 1.7);
  };
  X.draw = () => {
    for (let i = 0; i < n; i++) { const o = i * F, u = d[o + 6] / d[o + 7], s = d[o + 15], t = d[o + 9]; if (t === 2) R.seg(d[o], d[o + 1], d[o + 2], d[o], d[o + 1], d[o + 2], d[o + 8] * (1.7 - u * .7), 2, d[o + 10], d[o + 11], d[o + 12], u * .5); else R.seg(d[o], d[o + 1], d[o + 2], d[o] - d[o + 3] * s, d[o + 1] - d[o + 4] * s, d[o + 2] - d[o + 5] * s, d[o + 8] * (.4 + .6 * u), 0, d[o + 10], d[o + 11], d[o + 12], u); }
    for (const b of beams) { const u = b.life / b.max; R.seg(...b.a, ...b.b, b.w * (.35 + .65 * u), 1, b.col[0], b.col[1], b.col[2], b.k * u); }
    R.layer(1); R.mat(7); for (const r of rings) { const u = r.life / r.max; R.put(R.mesh.ring, FR.I, r.x, r.y, r.z, r.r, 1, r.r, r.col, r.k * u, r.rx, 0, r.rz); }
    R.layer(0); for (const b of debris) R.raw(b.m, b.d);
    for (const f of flash) { const u = f.life / f.max; R.light(f.x, f.y, f.z, f.R, f.col[0] * f.k * u, f.col[1] * f.k * u, f.col[2] * f.k * u); }
  };
  X.clear = () => { n = 0; debris.length = beams.length = rings.length = flash.length = nums.length = 0; X.trauma = 0; };
  return X;
})();
