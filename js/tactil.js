'use strict';
/* Controles para celular y tableta. Se prenden solos en pantallas táctiles y escriben en Input, así el resto del juego no cambia.
   Izquierda: palanca donde se apoye el dedo. Derecha: arrastrar para mirar; también se puede arrastrar desde los botones. */
const Tac = (() => {
  const T = { on: false, x: 0, y: 0 }, dedos = new Map(), principal = matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 0;
  let listo = false, pantalla = false, solo = 0, revisa = 0, meta = null;
  const ALTO = 48, tiene = t => [...dedos.values()].some(d => d.t === t);
  T.pon = v => { if (T.on === v) return; T.on = v; document.body.classList.toggle('tac', v); Input.free = v; T.suelta(); if (listo) T.nitidez(); };
  T.nitidez = () => { R.px = T.on ? clamp(devicePixelRatio || 1, 1, 1.5) : 1; dispatchEvent(new Event('resize')); };
  T.suelta = () => { dedos.clear(); T.x = T.y = 0; solo = 0; meta = null; Input.b = [false, false, false]; document.querySelectorAll('[data-t].pre').forEach(e => e.classList.remove('pre')); const p = $('#pal'); if (p) p.classList.remove('viva'); };
  /* en Android se puede ocupar toda la pantalla y acostarla; en iPhone el navegador no lo deja y se avisa que hay que girarlo */
  T.entra = () => { if (pantalla || document.fullscreenElement) return; pantalla = true; try { const p = document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p && p.then) p.then(() => screen.orientation.lock('landscape')).catch(() => { }); } catch (e) { } };
  T.girar = () => T.on && innerHeight > innerWidth && (S.mode === 'play' || S.mode === 'dead');

  /* ---------- dedos ---------- */
  function palanca(d, x, y) { const u = Math.max(.8, Math.min(1.3, innerHeight / 390)), r = ALTO * u; let dx = x - d.ox, dy = y - d.oy; const l = Math.hypot(dx, dy); if (l > r) { d.ox = x - dx / l * r; d.oy = y - dy / l * r; dx *= r / l; dy *= r / l; } const m = Math.min(1, l / r), k = m < .18 ? 0 : Math.min(1, (m - .18) / .5), q = Math.hypot(dx, dy) || 1; T.x = dx / q * k; T.y = -dy / q * k; const p = $('#pal'); p.style.left = d.ox + 'px'; p.style.top = d.oy + 'px'; p.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; }
  function baja(e) {
    if (!T.on) return; e.preventDefault(); if (S.mode !== 'play' || S.ovl) return;
    for (const c of e.changedTouches) {
      const b = c.target.closest && c.target.closest('[data-t]'); let t = b ? b.dataset.t : ''; if (t === 'p') { T.suelta(); return pause(); } if (t[0] === 'w') { setGun(+t[1]); continue; }
      if (!t) t = c.clientX < innerWidth * .42 && !tiene('pal') ? 'pal' : 'mira'; const d = { t, x: c.clientX, y: c.clientY, ox: c.clientX, oy: c.clientY, b }; dedos.set(c.identifier, d); if (b) b.classList.add('pre');
      if (t === 'pal') { $('#pal').classList.add('viva'); palanca(d, d.x, d.y); } else if (t === 'salto') Input.hit.Space = true; else if (t === 'imp') Input.hit.ShiftLeft = true; else if (t === 'e') Input.hit.KeyE = true; else if (t === 'q') Input.hit.KeyQ = true; else if (t === 'alt') Input.bHit[2] = true; else if (t === 'usar') Input.hit.KeyF = true;
    }
  }
  function mueve(e) {
    if (!T.on) return; e.preventDefault();
    for (const c of e.changedTouches) { const d = dedos.get(c.identifier); if (!d) continue; if (d.t === 'pal') palanca(d, c.clientX, c.clientY); else { const f = 2.3 * freno(); Input.mx += (c.clientX - d.x) * f; Input.my += (c.clientY - d.y) * f; } d.x = c.clientX; d.y = c.clientY; }
  }
  function sube(e) {
    if (!T.on) return; if (e.cancelable) e.preventDefault(); for (const c of e.changedTouches) { const d = dedos.get(c.identifier); if (!d) continue; dedos.delete(c.identifier); if (d.b) d.b.classList.remove('pre'); if (d.t === 'pal') { T.x = T.y = 0; $('#pal').classList.remove('viva'); $('#pal').firstElementChild.style.transform = ''; } } if (S.mode === 'play' && e.type === 'touchend') T.entra();
  }

  /* ---------- ayuda para apuntar y disparo automático ---------- */
  const CONO = .11, freno = () => CFG.ayuda && meta ? .55 + .45 * Math.min(1, meta.f / CONO) : 1;
  function busca() {
    const d = look(), o = [P.x, eyeY(), P.z]; let b = null; for (const e of E) { if (!alive(e)) continue; for (const s of e.hs) { const x = s[0] - o[0], y = s[1] - o[1], z = s[2] - o[2], l = hypot3(x, y, z) || 1, a = Math.acos(clamp((x * d[0] + y * d[1] + z * d[2]) / l, -1, 1)), f = Math.max(0, a - Math.atan(s[3] / l)); if (f < CONO && (!b || f < b.f)) b = { f, l, s }; } }
    return b && World.los(...o, b.s[0], b.s[1], b.s[2]) ? b : null;
  }
  const ALCANCE = { rompeolas: 17, arco: 17, meteoro: 45 };
  T.tick = dt => {
    if (!T.on || window.BOT) return; if (S.mode !== 'play' || S.ovl || P.down) { if (S.mode !== 'play' && dedos.size) T.suelta(); solo = 0; meta = null; return; }
    if ((revisa -= dt) <= 0) { revisa = .05; meta = CFG.ayuda || CFG.solo ? busca() : null; const id = WEAPONS[P.w].id; if (meta && CFG.solo && meta.f < .006 && meta.l < (ALCANCE[id] || 70) && !(id === 'meteoro' && meta.l < 6)) solo = .14; }
    solo -= dt; const alt = tiene('alt'), f = tiene('fuego') || solo > 0 && (!alt || WEAPONS[P.w].id === 'lanza'); if (CFG.ayuda && meta && (dedos.size || f)) { const x = meta.s[0] - P.x, y = meta.s[1] - eyeY(), z = meta.s[2] - P.z, k = Math.min(1, 2.6 * dt) * (1 - meta.f / CONO); P.yaw += angDiff(P.yaw, yawTo(x, z)) * k; P.pitch = clamp(P.pitch + (Math.atan2(y, Math.hypot(x, z)) - P.pitch) * k, -1.54, 1.54); }
    Input.b[0] = f; if (f) Input.bHit[0] = true; Input.b[2] = alt;
  };

  T.init = () => {
    const h = $('#hud'), o = { passive: false }; h.addEventListener('touchstart', baja, o); h.addEventListener('touchmove', mueve, o); h.addEventListener('touchend', sube, o); h.addEventListener('touchcancel', sube, o);
    /* computadores con pantalla táctil: manda lo último que se usó */
    addEventListener('touchstart', () => T.pon(true), { passive: true, capture: true }); addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !principal) T.pon(false); }, true);
    document.addEventListener('fullscreenchange', () => { if (T.on && !document.fullscreenElement) { pantalla = false; if (S.mode === 'play' || S.mode === 'pick') pause(); } }); document.addEventListener('gesturestart', e => e.preventDefault());
    if (principal) T.pon(true); listo = true; T.nitidez();
  };
  return T;
})();
