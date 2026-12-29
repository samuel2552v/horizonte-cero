'use strict';
/* Arena: plataformas que cambian, choques, rayos y rutas de los enemigos */
const ARENA = 35;
const World = (() => {
  const G = 1.5, N = 48, HALF = N * G / 2;
  const W = { blocks: [], old: [], pads: [], t: 9, name: '', dist: new Int16Array(N * N), block: new Uint8Array(N * N) };
  const q4 = (x, z, w, d, h, o) => { const r = []; for (const s of x ? [1, -1] : [1]) for (const t of z ? [1, -1] : [1]) r.push({ x: x * s, z: z * t, w, d, h, ...o }); return r; };
  const rot4 = (x, z, w, d, h, o) => [{ x, z, w, d, h, ...o }, { x: -z, z: x, w: d, d: w, h, ...o }, { x: -x, z: -z, w, d, h, ...o }, { x: z, z: -x, w: d, d: w, h, ...o }];
  const pad4 = (x, z, p, k) => [[x, z], [-z, x], [-x, -z], [z, -x]].map(([a, b]) => { const l = Math.hypot(a, b); return { x: a, z: b, p, dx: a / l * k, dz: b / l * k }; });
  const LAY = {
    orbita: { n: 'ÓRBITA', b: [{ x: 0, z: 0, w: 12, d: 12, h: .5, walk: 1 }, { x: 0, z: 0, w: 7, d: 7, h: 1, walk: 1 }, ...q4(13, 13, 3, 3, 8), ...rot4(24, 0, 8, 9, 3), ...rot4(9, 21, 5, 1.4, 1.4), ...rot4(20, 15, 1.6, 1.6, 4)], p: pad4(17, 0, 12.5, 6) },
    trinchera: { n: 'TRINCHERA', b: [...q4(8.5, 0, 1.8, 13, 3.4), ...q4(0, 16, 15, 1.8, 3.4), ...q4(21, 20, 8, 8, 3.6), ...q4(24, 0, 2.4, 9, 5), ...q4(0, 27, 7, 2.4, 1.4), ...q4(3.2, 5.2, 1.5, 1.5, 1.3)], p: [...pad4(14, 13, 13.4, 5.6), { x: 0, z: 0, p: 17, dx: 0, dz: 0 }] },
    corona: { n: 'CORONA', b: [{ x: 0, z: 0, w: 11, d: 11, h: 4 }, ...rot4(9.9, 0, 9, 2.6, .5, { y0: 3.6 }), ...rot4(17, 0, 5.5, 5.5, 4.2), ...q4(15, 15, 2.6, 2.6, 9), ...rot4(27, 9, 1.6, 6, 1.5), ...rot4(27, -9, 1.6, 6, 3)], p: [...pad4(24, 0, 14.6, -7), ...q4(9.5, 9.5).map(p => ({ x: p.x, z: p.z, p: 14.4, dx: -p.x * .45, dz: -p.z * .45 }))] },
    fauces: { n: 'FAUCES', b: [...[...Array(14)].map((_, i) => { const a = i / 14 * TAU * 1.5, r = 7 + i * 1.45; return { x: Math.cos(a) * r, z: Math.sin(a) * r, w: 3.6, d: 3.6, h: 1.2 + (i % 7) * 1.1 }; }), { x: 0, z: 0, w: 4, d: 4, h: 10 }, ...rot4(29, 0, 2, 7, 3)], p: pad4(-14, 14, 15, 0) },
    altar: { n: 'ALTAR', b: [{ x: 0, z: 0, w: 14, d: 14, h: .5, walk: 1 }, ...[0, 1, 2, 3, 4, 5].map(i => ({ x: Math.cos(i * TAU / 6 + .3) * 18, z: Math.sin(i * TAU / 6 + .3) * 18, w: 3.4, d: 3.4, h: 6.5 })), ...rot4(28, 0, 5, 7, 2.4)], p: pad4(21.5, 9, 12, 0) },
    fundicion: { n: 'FUNDICIÓN', b: [{ x: 0, z: 0, w: 9, d: 9, h: .5, walk: 1 }, { x: -21, z: -11, w: 1.5, d: 1.5, h: 3 }, { x: 21, z: -11, w: 1.5, d: 1.5, h: 3 }, { x: 0, z: 24, w: 1.5, d: 1.5, h: 3 }, ...q4(11, 11, 3.4, 3.4, 2.6), ...q4(0, 17, 9, 1.8, 1.3), ...q4(14.5, 0, 1.8, 6, 1.3), ...q4(24, 9, 5, 5, 3.4), ...q4(11, 25, 4, 4, 4.6)], p: [{ x: -14, z: 21, p: 14, dx: 0, dz: -3 }, { x: 14, z: 21, p: 14, dx: 0, dz: -3 }, { x: 0, z: -29, p: 14, dx: 0, dz: 9 }] },
    /* la misma sala despejada para pelear con El Fundidor */
    horno: { n: 'EL HORNO', b: [{ x: 0, z: 0, w: 9, d: 9, h: .5, walk: 1 }, { x: -21, z: -11, w: 1.5, d: 1.5, h: 3 }, { x: 21, z: -11, w: 1.5, d: 1.5, h: 3 }, { x: 0, z: 24, w: 1.5, d: 1.5, h: 3 }, ...q4(13, 13, 2.4, 2.4, 3.2), ...q4(25, 6, 4, 4, 2.4), ...q4(11, 26, 4, 3, 3)], p: [{ x: 0, z: -26, p: 14, dx: 0, dz: 8 }, { x: 23, z: 17, p: 14, dx: -6, dz: -4 }, { x: -23, z: 17, p: 14, dx: 6, dz: -4 }] },
    /* El Asalto: tres cajas fuertes al fondo y el montacargas adelante */
    asalto: { n: 'LA BÓVEDA', b: [{ x: 0, z: -28, w: 7.4, d: 5, h: 5.6 }, { x: -29, z: -6, w: 5, d: 7.4, h: 5.6 }, { x: 29, z: -6, w: 5, d: 7.4, h: 5.6 }, { x: 0, z: 0, w: 12, d: 3, h: 3.4 }, ...q4(13, 10, 2.6, 2.6, 6), ...q4(11, 0, 8, 1.6, 1.4).map(b => ({ ...b, z: 17 })), ...q4(19, 0, 1.6, 6, 1.4).map(b => ({ ...b, z: 3 })), ...q4(8, 0, 6, 1.6, 1.4).map(b => ({ ...b, z: -17 })), ...q4(26, 0, 6, 8, 3.4).map(b => ({ ...b, z: 15 }))], p: [{ x: -20, z: 19, p: 14, dx: -5, dz: -3 }, { x: 20, z: 19, p: 14, dx: 5, dz: -3 }, { x: 0, z: 7, p: 14, dx: 0, dz: -9 }] },
    /* túnel de escape: cinco pasillos en zigzag con una puerta entre cada uno */
    fuga: { n: 'EL TÚNEL', b: [...[[21, 19, 30], [-25, 7, 35], [25, -7, 35], [-21, -19, 30]].flatMap(([x, z, l], i) => [{ x: (x - 4 - l) / 2, z, w: x - 4 + l, d: 1.4, h: 6.5 }, { x: (x + 4 + l) / 2, z, w: l - x - 4, d: 1.4, h: 6.5 }, { x, z, w: 8, d: 1, h: 6, puerta: i }]), { x: 3, z: 25, w: 3, d: 2, h: 1.4 }, { x: 8, z: 11, w: 2, d: 3, h: 1.4 }, { x: -9, z: 15, w: 2, d: 3, h: 1.4 }, { x: -10, z: 2, w: 3, d: 2, h: 1.4 }, { x: 9, z: -2, w: 3, d: 2, h: 1.4 }, { x: 8, z: -15, w: 2, d: 3, h: 1.4 }, { x: -8, z: -11, w: 2, d: 3, h: 1.4 }, { x: -4, z: -26, w: 3, d: 2, h: 1.4 }], p: [] },
    /* todos contra todos: igual por los cuatro lados; torre al centro, muros para taparse y repisas altas */
    duelo: { n: 'LA ARENA', b: [{ x: 0, z: 0, w: 8, d: 8, h: 3 }, ...q4(13, 13, 3.2, 3.2, 6), ...rot4(18.5, 7.5, 1.6, 7, 3.2), ...rot4(8.4, -12.5, 4.5, 1.6, 1.4), ...rot4(27.5, -11, 6, 6, 2.3), ...rot4(28.5, 9.5, 1.6, 7, 3.4), ...rot4(12.5, 1.5, 1.8, 1.8, 1.3)], p: pad4(8.6, 8.6, 14.8, -8) },
    /* portales al frente, muñecos a la izquierda, trofeos a la derecha y un balcón atrás */
    lobby: { n: 'LOBBY', b: [{ x: -19.5, z: -13.5, w: 8, d: 8, h: .35, walk: 1 }, { x: -6.6, z: -20.5, w: 8, d: 8, h: .35, walk: 1 }, { x: 7.6, z: -20.5, w: 8, d: 8, h: .35, walk: 1 }, { x: 20, z: -14.5, w: 8, d: 8, h: .35, walk: 1 }, { x: -30, z: 0, w: 1.4, d: 18, h: 5 }, { x: 27, z: 0, w: 1.2, d: 20, h: 5.6 }, { x: -11.5, z: 2, w: 1, d: 1, h: 1.1 }, { x: 13.5, z: 2, w: 1, d: 1, h: 1.1 }, ...q4(19, 0, 6, 6, 4).map(b => ({ ...b, z: 19 })), { x: 0, z: 21, w: 32, d: 2.4, h: .6, y0: 3.4 }], p: [-1, 1].map(s => ({ x: s * 14, z: 14, p: 14.6, dx: s * 5, dz: 5 })) }
  };
  const block = (x, z) => ({ i: clamp((x + HALF) / G | 0, 0, N - 1), j: clamp((z + HALF) / G | 0, 0, N - 1) });
  W.top = b => (b.y0 || 0) + b.h + b.off; W.bot = b => (b.y0 || 0) + b.off;

  W.load = (id, instant) => {
    const L = LAY[id]; if (W.id === id && !instant) return false;
    W.id = id; W.name = L.n; W.old = instant ? [] : W.blocks.filter(b => b.off > -90); W.blocks = L.b.map(b => ({ ...b, y0: b.y0 || 0, off: instant ? 0 : -(b.h + (b.y0 || 0) + .6), dl: Math.hypot(b.x, b.z) * .035 }));
    W.pads = L.p.map(p => ({ ...p, cd: 0 })); W.t = instant ? 9 : 0; W.dirty = true; W.grid(); return true;
  };
  W.pasos = (x, z, D = W.dist) => { const { i, j } = block(x, z); return D[j * N + i]; };
  W.grid = () => {
    W.block.fill(0); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) * G - HALF, z = (j + .5) * G - HALF; if (Math.hypot(x, z) > ARENA - .4) { W.block[j * N + i] = 1; continue; } for (const b of W.blocks) if (!b.walk && !b.abre && b.y0 < 2 && Math.abs(x - b.x) < b.w / 2 + .75 && Math.abs(z - b.z) < b.d / 2 + .75) W.block[j * N + i] = 1; }
  };
  const Q = new Int16Array(N * N);
  W.distN = new Int16Array(N * N); /* segundo mapa: camino al núcleo de La Fundición */
  W.flow = (L, D = W.dist) => {
    D.fill(9999); let h = 0, t = 0; for (const p of L) { let { i, j } = block(p.x, p.z);
    if (W.block[j * N + i]) { let best = 1e9, bi = i, bj = j; for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= N || y >= N || W.block[y * N + x]) continue; const d = a * a + b * b; if (d < best) { best = d; bi = x; bj = y; } } i = bi; j = bj; }
    if (D[j * N + i]) { Q[t++] = j * N + i; D[j * N + i] = 0; } }
    while (h < t) { const c = Q[h++], x = c % N, y = c / N | 0, d = D[c] + 1; if (x > 0 && !W.block[c - 1] && D[c - 1] > d) { D[c - 1] = d; Q[t++] = c - 1; } if (x < N - 1 && !W.block[c + 1] && D[c + 1] > d) { D[c + 1] = d; Q[t++] = c + 1; } if (y > 0 && !W.block[c - N] && D[c - N] > d) { D[c - N] = d; Q[t++] = c - N; } if (y < N - 1 && !W.block[c + N] && D[c + N] > d) { D[c + N] = d; Q[t++] = c + N; } }
  };
  /* dirección para llegar al jugador esquivando obstáculos */
  W.dir = (x, z, D = W.dist) => {
    const { i, j } = block(x, z); let best = D[j * N + i], bx = 0, bz = 0; if (best === 0) return null;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= N || v >= N || W.block[v * N + u]) continue; if (a && b && (W.block[j * N + u] || W.block[v * N + i])) continue; const d = D[v * N + u] + (a && b ? .4 : 0); if (d < best) { best = d; bx = a; bz = b; } }
    if (!bx && !bz) return null; const tx = (i + bx + .5) * G - HALF - x, tz = (j + bz + .5) * G - HALF - z, l = Math.hypot(tx, tz) || 1; return [tx / l, tz / l];
  };
  W.free = (x, z) => { const { i, j } = block(x, z); return !W.block[j * N + i]; };
  W.ground = (x, z, y, r = 0) => { let g = 0; for (const b of W.blocks) if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) { const t = W.top(b); if (t <= y + .62 && t > g) g = t; } return g; };
  /* empuja un cilindro fuera de los bloques */
  W.push = (o, r, h, step = .62) => {
    let hit = false; for (const b of W.blocks) {
      const t = W.top(b), u = W.bot(b); if (o.y + step >= t || o.y + h <= u) continue;
      const cx = clamp(o.x, b.x - b.w / 2, b.x + b.w / 2), cz = clamp(o.z, b.z - b.d / 2, b.z + b.d / 2); let dx = o.x - cx, dz = o.z - cz; const d = dx * dx + dz * dz; if (d >= r * r) continue; hit = true;
      if (d > 1e-7) { const l = Math.sqrt(d); o.x = cx + dx / l * r; o.z = cz + dz / l * r; } else { const px = b.w / 2 - Math.abs(o.x - b.x), pz = b.d / 2 - Math.abs(o.z - b.z); if (px < pz) o.x = b.x + (b.w / 2 + r) * Math.sign(o.x - b.x || 1); else o.z = b.z + (b.d / 2 + r) * Math.sign(o.z - b.z || 1); }
    }
    const l = Math.hypot(o.x, o.z); if (l > ARENA - r) { o.x *= (ARENA - r) / l; o.z *= (ARENA - r) / l; hit = true; } return hit;
  };
  W.ceil = (x, z, y, h, r) => { let c = 99; for (const b of W.blocks) if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) { const u = W.bot(b); if (u >= y + h - .3 && u < c) c = u; } return c; };
  W.inside = (x, y, z, r = 0) => { if (y < r) return true; for (const b of W.blocks) if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r && y < W.top(b) + r && y > W.bot(b) - r) return true; return false; };
  W.ray = (ox, oy, oz, dx, dy, dz, max) => {
    let t = max, n = null; if (dy < -1e-6) { const f = -oy / dy; if (f < t) { const x = ox + dx * f, z = oz + dz * f; if (x * x + z * z < 37 * 37) { t = f; n = [0, 1, 0]; } } }
    for (const b of W.blocks) {
      let a = 0, e = t, ax = -1, sg = 0; const lo = [b.x - b.w / 2, W.bot(b), b.z - b.d / 2], hi = [b.x + b.w / 2, W.top(b), b.z + b.d / 2], O = [ox, oy, oz], D = [dx, dy, dz]; let ok = true;
      for (let k = 0; k < 3; k++) { if (Math.abs(D[k]) < 1e-8) { if (O[k] < lo[k] || O[k] > hi[k]) { ok = false; break; } continue; } let u = (lo[k] - O[k]) / D[k], v = (hi[k] - O[k]) / D[k], s = -1; if (u > v) { const w = u; u = v; v = w; s = 1; } if (u > a) { a = u; ax = k; sg = s; } if (v < e) e = v; if (a > e) { ok = false; break; } }
      if (ok && ax >= 0 && a < t) { t = a; n = [0, 0, 0]; n[ax] = sg; }
    }
    return { t, n };
  };
  W.los = (x, y, z, X, Y, Z) => { const dx = X - x, dy = Y - y, dz = Z - z, l = hypot3(dx, dy, dz) || 1; return W.ray(x, y, z, dx / l, dy / l, dz / l, l).t >= l - .05; };
  W.spot = (rg, px, pz, min) => { for (let k = 0; k < 60; k++) { const a = rg() * TAU, r = Math.sqrt(rg()) * 31, x = Math.cos(a) * r, z = Math.sin(a) * r; if (W.free(x, z) && Math.hypot(x - px, z - pz) > min) return [x, z]; } return [0, 30]; };

  W.update = dt => {
    if (W.t < 9) {
      W.t += dt; for (const b of W.old) { const e = smooth(0, .9, W.t - b.dl * .5); b.off = -(b.h + b.y0 + .6) * e; }
      for (const b of W.blocks) { const u = clamp((W.t - .9 - b.dl) / 1.1, 0, 1), e = 1 - Math.pow(1 - u, 3); b.off = -(b.h + b.y0 + .6) * (1 - e); }
      if (W.t > 3.6) { W.t = 9; W.old = []; for (const b of W.blocks) b.off = 0; W.dirty = true; }
    }
  };
  const C1 = [.115, .12, .14], C2 = [.085, .085, .1];
  function drawBlocks(L) { R.mat(1, .5); for (const b of L) if (b.off > -(b.h + b.y0 + .58)) { const y = b.y0 + b.off + b.h / 2; R.put(R.mesh.box, FR.I, b.x, y, b.z, b.w, b.h, b.d, b.walk ? C2 : C1, 0); } }
  let far = null;
  function buildFar() {
    const rg = makeRng(4), out = [], cap = []; R.capture(cap); R.layer(0); R.mat(6, .2);
    for (let i = 0; i < 46; i++) { const a = rg() * TAU, r = rg.range(75, 190), h = rg.range(14, 80), w = rg.range(5, 13), y = rg.range(-55, -8) + h * .1; const F = FR.make(null, Math.cos(a) * r, y, Math.sin(a) * r, rg.range(-.12, .12), rg() * TAU, rg.range(-.12, .12)); R.put(R.mesh.box, F, 0, 0, 0, w, h, w * .8, [.035, .038, .05], 0); if (rg() > .4) R.put(R.mesh.box, F, w * .3, h * .32, 0, w * .8, h * .5, w, [.03, .034, .045], 0); }
    R.mat(0, .3); for (let i = 0; i < 40; i++) { const a = rg() * TAU, r = rg.range(44, 100), s = rg.range(.6, 4); R.put(R.mesh.gem, FR.I, Math.cos(a) * r, rg.range(-14, 24), Math.sin(a) * r, s, s * .7, s * 1.2, [.07, .07, .085], 0, rg() * 6, rg() * 6, 0); }
    /* borde de la plataforma */
    R.mat(1, .5); for (let i = 0; i < 40; i++) { const a = (i + .5) / 40 * TAU, F = FR.make(null, Math.cos(a) * 36.4, 0, Math.sin(a) * 36.4, 0, -a, 0); R.put(R.mesh.box, F, 0, .1, 0, 1.6, .9, 5.76, [.1, .1, .12], 0); if (i % 4 === 0) { R.put(R.mesh.box, F, .5, 2.2, 0, .7, 4.6, 1, [.12, .12, .14], 0); } }
    R.capture(null); for (let i = 0; i < cap.length; i += 2) { let e = out.find(o => o[0] === cap[i]); if (!e) out.push(e = [cap[i], []]); e[1].push(...cap[i + 1]); } far = out.map(([m, a]) => [m, new Float32Array(a)]); for (const m in R.mesh) R.mesh[m].b[0].n = 0;
  }
  W.draw = (t, beat) => {
    if (!far) buildFar(); R.layer(0); for (const [m, a] of far) R.raw(m, a); drawBlocks(W.blocks); if (W.old.length) drawBlocks(W.old);
    R.layer(4); R.mat(5, .7); R.put(R.mesh.disc, FR.I, 0, 0, 0, 37, 1, 37, [.03, .03, .04], 0);
    const a = R.theme.acc2; R.layer(0); const up = W.t >= 9 ? 1 : smooth(2, 3.4, W.t);
    for (const p of W.pads) { R.mat(2, .7); R.put(R.mesh.hex, FR.I, p.x, .06, p.z, 2.5, .16 * up + .001, 2.5, [.12, .13, .16], 0); R.layer(1); R.mat(7); for (let i = 0; i < 3; i++) { const u = (t * .9 + i / 3) % 1; R.put(R.mesh.ring, FR.I, p.x, .16 + u * 1.5, p.z, 1.05 - u * .35, 1, 1.05 - u * .35, a, (1 - u) * .9 * up); } R.layer(0); }
    R.mat(3); for (let i = 0; i < 10; i++) { const g = i * 4 + .5, b = g / 40 * TAU; R.put(R.mesh.box, FR.make(null, Math.cos(b) * 36.4, 0, Math.sin(b) * 36.4, 0, -b, 0), .12, 3, 0, .1, 2.2 , .14, R.theme.acc, 1.7 + beat); }
  };
  return W;
})();
