'use strict';
/* Matemáticas, azar con semilla y entrada de teclado/ratón */
const TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const turnTo = (a, b, max) => a + clamp(angDiff(a, b), -max, max);
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const hypot3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

/* Azar con semilla: define oleadas y mejoras, para que dos personas compitan en igualdad */
function makeRng(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + f() * (b - a);
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* Marcos de referencia: matriz afín 3x4 por filas */
const FR = (() => {
  const pool = []; let n = 0;
  const get = () => { if (n >= pool.length) pool.push(new Float32Array(12)); return pool[n++]; };
  const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  function set(o, P, x, y, z, rx, ry, rz, s) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    const a00 = (cy * cz + sy * sx * sz) * s, a01 = (-cy * sz + sy * sx * cz) * s, a02 = sy * cx * s;
    const a10 = cx * sz * s, a11 = cx * cz * s, a12 = -sx * s;
    const a20 = (-sy * cz + cy * sx * sz) * s, a21 = (sy * sz + cy * sx * cz) * s, a22 = cy * cx * s;
    for (let r = 0; r < 12; r += 4) {
      const p = P[r], q = P[r + 1], w = P[r + 2], t = P[r + 3];
      o[r] = p * a00 + q * a10 + w * a20; o[r + 1] = p * a01 + q * a11 + w * a21; o[r + 2] = p * a02 + q * a12 + w * a22;
      o[r + 3] = p * x + q * y + w * z + t;
    }
    return o;
  }
  return {
    I, reset() { n = 0; },
    make(P, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { return set(get(), P || I, x, y, z, rx, ry, rz, s); },
    pt(F, x, y, z) { return [F[0] * x + F[1] * y + F[2] * z + F[3], F[4] * x + F[5] * y + F[6] * z + F[7], F[8] * x + F[9] * y + F[10] * z + F[11]]; }
  };
})();

/* Matrices 4x4 por columnas */
const M4 = {
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(r, t, n, f) { const o = new Float32Array(16); o[0] = 1 / r; o[5] = 1 / t; o[10] = 2 / (n - f); o[14] = (f + n) / (n - f); o[15] = 1; return o; },
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  /* inversa de un marco rígido */
  viewOf(F) {
    const o = new Float32Array(16);
    o[0] = F[0]; o[4] = F[4]; o[8] = F[8]; o[1] = F[1]; o[5] = F[5]; o[9] = F[9]; o[2] = F[2]; o[6] = F[6]; o[10] = F[10];
    o[12] = -(F[0] * F[3] + F[4] * F[7] + F[8] * F[11]); o[13] = -(F[1] * F[3] + F[5] * F[7] + F[9] * F[11]); o[14] = -(F[2] * F[3] + F[6] * F[7] + F[10] * F[11]); o[15] = 1;
    return o;
  },
  mirrorY(v) { const o = new Float32Array(v); o[4] = -o[4]; o[5] = -o[5]; o[6] = -o[6]; return o; }
};

const Input = {
  k: {}, hit: {}, mx: 0, my: 0, b: [false, false, false], bHit: [false, false, false], wheel: 0, locked: false,
  init(cv) {
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      if (!e.repeat) this.hit[e.code] = true;
      this.k[e.code] = true;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'KeyQ', 'KeyE'].includes(e.code) && !e.ctrlKey) e.preventDefault();
    });
    addEventListener('keyup', e => { this.k[e.code] = false; });
    addEventListener('blur', () => { this.k = {}; this.b = [false, false, false]; });
    addEventListener('mousemove', e => {
      if (Tac.on) return; this.px = e.clientX / innerWidth; if (!this.locked && !this.free) return;
      /* algunos navegadores sueltan saltos falsos enormes al bloquear el puntero */
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.mx += e.movementX; this.my += e.movementY;
    });
    addEventListener('mousedown', e => { if (e.button < 3) { this.b[e.button] = true; this.bHit[e.button] = true; } });
    addEventListener('mouseup', e => { if (e.button < 3) this.b[e.button] = false; });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = !!document.pointerLockElement; if (this.locked) this.free = false; if (this.onlock) this.onlock(this.locked); });
    this.cv = cv;
  },
  lock() { if (Tac.on) { this.free = true; return Tac.entra(); } try { const p = this.cv.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { const q = this.cv.requestPointerLock(); if (q && q.catch) q.catch(() => { this.free = true; }); } catch (e) { this.free = true; } }); } catch (e) { } },
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
  end() { this.hit = {}; this.bHit = [false, false, false]; this.mx = this.my = this.wheel = 0; }
};
