'use strict';
/* Todo el sonido se sintetiza en vivo: efectos y música que sube con el combate */
const Snd = (() => {
  let ac, master, mus, sfx, dly, noise, duck, voices = 0, timer, next = 0, step = 0, ear = { x: 0, z: 0, yaw: 0 };
  const S = { vol: .8, mvol: .6, int: 0, cur: 0, boss: false, sector: 0, beat: 0, slow: 1, ok: false };
  const f = n => 440 * Math.pow(2, (n - 69) / 12);
  S.init = () => {
    if (ac) { ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; lim.attack.value = .002; lim.release.value = .16; master = ac.createGain(); master.connect(lim); lim.connect(ac.destination);
    mus = ac.createGain(); duck = ac.createGain(); duck.connect(mus); mus.connect(master); sfx = ac.createGain(); sfx.connect(master);
    dly = ac.createDelay(1); dly.delayTime.value = .363; const fb = ac.createGain(), lp = ac.createBiquadFilter(); fb.gain.value = .42; lp.frequency.value = 2600; dly.connect(lp); lp.connect(fb); fb.connect(dly); lp.connect(duck);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    S.ok = true; S.set(); next = ac.currentTime + .1; timer = setInterval(sched, 28);
  };
  S.set = () => { if (!ac) return; master.gain.value = S.vol; mus.gain.value = S.mvol * .55; sfx.gain.value = .75; };
  S.ear = (x, z, yaw) => { ear.x = x; ear.z = z; ear.yaw = yaw; };
  S.pause = p => { if (ac) p ? ac.suspend() : ac.resume(); };
  function out(pos, g) {
    const n = ac.createGain(); let a = g; if (pos) { const dx = pos.x - ear.x, dz = pos.z - ear.z, d = Math.hypot(dx, dz); a *= 1 / (1 + d * d * .006); const p = ac.createStereoPanner(); p.pan.value = clamp((dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / (d + 3), -1, 1) * .8; n.connect(p); p.connect(sfx); } else n.connect(sfx); n.gain.value = a; return n;
  }
  function osc(o, type, f0, f1, t, g = 1, wait = 0, att = .002) {
    if (voices > 70) return; const T = ac.currentTime + wait, n = ac.createOscillator(), a = ac.createGain(); n.type = type; const k = .4 + .6 * S.slow; n.frequency.setValueAtTime(f0 * k, T); n.frequency.exponentialRampToValueAtTime(Math.max(12, f1 * k), T + t);
    a.gain.setValueAtTime(0, T); a.gain.linearRampToValueAtTime(g, T + att); a.gain.exponentialRampToValueAtTime(.0008, T + t); n.connect(a); a.connect(o); voices++; n.onended = () => { voices--; n.disconnect(); a.disconnect(); }; n.start(T); n.stop(T + t + .02);
  }
  function nz(o, type, f0, f1, t, g = 1, Q = 1, wait = 0) {
    if (voices > 70) return; const T = ac.currentTime + wait, n = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); n.buffer = noise; n.loop = true; b.type = type; b.Q.value = Q; const k = .4 + .6 * S.slow; b.frequency.setValueAtTime(f0 * k, T); b.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * k), T + t);
    a.gain.setValueAtTime(g, T); a.gain.exponentialRampToValueAtTime(.0008, T + t); n.connect(b); b.connect(a); a.connect(o); voices++; n.onended = () => { voices--; n.disconnect(); b.disconnect(); a.disconnect(); }; n.start(T, Math.random() * 1.5); n.stop(T + t + .02);
  }
  const last = {};
  const bank = {
    aguja(o) { osc(o, 'square', 1500, 210, .11, .28); osc(o, 'sine', 520, 70, .13, .7); nz(o, 'highpass', 3500, 1500, .06, .4); },
    carga(o) { osc(o, 'sawtooth', 900, 60, .4, .5); osc(o, 'sine', 180, 34, .5, 1); nz(o, 'bandpass', 5000, 500, .3, .7); },
    enjambre(o) { osc(o, 'square', rnd(330, 370), 85, .075, .3); osc(o, 'sine', 170, 48, .09, .8); nz(o, 'bandpass', 2700, 900, .07, .7, .8); },
    rompeolas(o) { osc(o, 'sine', 170, 32, .32, 1.2); nz(o, 'lowpass', 5200, 240, .34, 1.3); osc(o, 'square', 120, 40, .16, .35); nz(o, 'bandpass', 1900, 2600, .05, .35, 4, .34); nz(o, 'bandpass', 1300, 900, .06, .4, 4, .48); },
    meteoro(o) { osc(o, 'sawtooth', 210, 44, .4, .45); nz(o, 'bandpass', 800, 3200, .5, .8, .8); osc(o, 'sine', 110, 30, .35, 1); },
    arco(o) { nz(o, 'bandpass', rnd(2500, 5200), rnd(1500, 3500), .09, .35, 5); osc(o, 'sawtooth', rnd(90, 130), rnd(70, 200), .09, .28); },
    lanza(o) { osc(o, 'sawtooth', 2600, 70, .5, .42); osc(o, 'sine', 240, 26, .75, 1.2); nz(o, 'highpass', 6500, 500, .4, .7); osc(o, 'triangle', 3200, 1400, .9, .13, .04); },
    boom(o) { osc(o, 'sine', 130, 22, .75, 1.5); nz(o, 'lowpass', 3000, 70, .85, 1.4); nz(o, 'bandpass', 900, 200, .3, .7); },
    hit(o) { osc(o, 'triangle', 1500, 1050, .035, .4); }, crit(o) { osc(o, 'triangle', 2300, 1700, .07, .5); osc(o, 'sine', 3400, 2900, .1, .22); },
    kill(o) { osc(o, 'triangle', 620, 180, .16, .55); osc(o, 'square', 1240, 420, .09, .16); nz(o, 'bandpass', 2400, 500, .2, .55); }, clank(o) { osc(o, 'square', 860, 760, .06, .2); nz(o, 'bandpass', 4200, 3600, .05, .4, 7); },
    hurt(o) { osc(o, 'sawtooth', 190, 55, .26, .75); nz(o, 'lowpass', 1500, 190, .2, .8); }, jump(o) { nz(o, 'bandpass', 480, 1400, .13, .3); osc(o, 'sine', 190, 340, .1, .18); }, land(o) { osc(o, 'sine', 105, 42, .11, .5); nz(o, 'lowpass', 720, 140, .09, .35); },
    dash(o) { nz(o, 'bandpass', 700, 3600, .24, .8, 1.3); osc(o, 'sine', 270, 95, .2, .3); }, pad(o) { osc(o, 'sine', 170, 780, .34, .6); osc(o, 'triangle', 340, 1560, .3, .22); },
    pick(o) { osc(o, 'sine', 880, 890, .08, .3); osc(o, 'sine', 1320, 1330, .13, .28, .05); }, heal(o) { osc(o, 'sine', 520, 530, .1, .32); osc(o, 'sine', 780, 790, .16, .3, .06); },
    arm(o) { [0, 4, 7, 12].forEach((n, i) => { osc(o, 'triangle', f(62 + n), f(62 + n), .45, .3, i * .07); osc(o, 'sawtooth', f(50 + n), f(50 + n), .3, .09, i * .07); }); }, empty(o) { osc(o, 'square', 240, 200, .04, .2); },
    ui(o) { osc(o, 'sine', 950, 1000, .04, .16); }, ok(o) { osc(o, 'triangle', 440, 660, .11, .3); osc(o, 'sine', 880, 1320, .22, .24, .05); },
    wave(o) { osc(o, 'sawtooth', f(38), f(38), 1.3, .32, 0, .05); osc(o, 'sawtooth', f(45), f(45), 1.3, .25, 0, .05); osc(o, 'sine', f(26), f(26), 1.6, .8); nz(o, 'bandpass', 300, 3200, .9, .28); }, clear(o) { [0, 7, 12, 16, 19].forEach((n, i) => osc(o, 'triangle', f(62 + n), f(62 + n), .6, .24, i * .08)); },
    roar(o) { osc(o, 'sawtooth', 96, 34, 1.9, .8, 0, .1); osc(o, 'sawtooth', 101, 31, 1.9, .7, 0, .1); osc(o, 'square', 49, 24, 2.1, .5, 0, .1); nz(o, 'bandpass', 600, 130, 1.8, 1, 1.4); },
    eshot(o) { osc(o, 'sawtooth', 720, 200, .15, .3); osc(o, 'sine', 950, 300, .12, .28); }, beep(o) { osc(o, 'square', 1250, 1250, .07, .34); }, spawn(o) { osc(o, 'sine', 70, 520, .5, .32); nz(o, 'bandpass', 250, 2500, .5, .3, 2); }, leap(o) { osc(o, 'sawtooth', 300, 680, .2, .25); },
    lock(o) { osc(o, 'sine', 1500, 2700, 1.1, .13, 0, .2); }, snipe(o) { osc(o, 'sawtooth', 3200, 130, .36, .5); nz(o, 'highpass', 5000, 900, .22, .5); }, charge(o) { osc(o, 'sawtooth', 65, 270, .75, .5, 0, .2); }, thud(o) { osc(o, 'sine', 92, 24, .7, 1.4); nz(o, 'lowpass', 620, 60, .5, 1); },
    sing(o) { osc(o, 'sine', 420, 28, 1.5, .8); osc(o, 'sawtooth', 55, 150, 1.6, .22, 0, .3); nz(o, 'bandpass', 3000, 160, 1.5, .6, 2); }, over(o) { osc(o, 'sawtooth', 65, 1050, .7, .4, 0, .1); osc(o, 'sine', 1050, 48, 1.2, .8, .28); nz(o, 'bandpass', 200, 5500, .8, .5); }, overoff(o) { osc(o, 'sine', 800, 95, .6, .4); },
    zap(o) { nz(o, 'bandpass', 4200, 1300, .16, .7, 4); osc(o, 'sawtooth', 950, 95, .13, .24); }, freeze(o) { osc(o, 'triangle', 2600, 1300, .2, .2); }, dead(o) { osc(o, 'sawtooth', 290, 22, 2.3, .7); osc(o, 'sine', 145, 18, 2.6, 1); nz(o, 'lowpass', 2000, 50, 2.2, .7); }, laser(o) { osc(o, 'sawtooth', 112, 106, .16, .3); osc(o, 'square', 224, 212, .16, .13); }, rank(o) { osc(o, 'triangle', 700, 1420, .16, .25); }
  };
  S.play = (n, pos, g = 1, gap = .03) => { if (!S.ok || ac.state !== 'running') return; const t = ac.currentTime; if (last[n] && t - last[n] < gap) return; last[n] = t; bank[n](out(pos, g)); };

  /* ---- música ---- */
  const SEC = [{ r: 38, p: [0, 0, -4, -2], sc: [0, 2, 3, 5, 7, 8, 10] }, { r: 36, p: [0, 3, -2, -5], sc: [0, 2, 3, 5, 7, 9, 10] }, { r: 40, p: [0, 1, 0, -2], sc: [0, 1, 3, 5, 7, 8, 10] }];
  function mo(type, fr, T, len, g, cut, to, send, det = 0) { const n = ac.createOscillator(), a = ac.createGain(), b = ac.createBiquadFilter(); n.type = type; n.frequency.value = fr; n.detune.value = det; b.type = 'lowpass'; b.Q.value = 5; b.frequency.setValueAtTime(cut, T); b.frequency.exponentialRampToValueAtTime(Math.max(90, cut * .25), T + len); a.gain.setValueAtTime(0, T); a.gain.linearRampToValueAtTime(g, T + .006); a.gain.setValueAtTime(g, T + len * .5); a.gain.linearRampToValueAtTime(0, T + len); n.connect(b); b.connect(a); a.connect(to); if (send) { const s = ac.createGain(); s.gain.value = send; a.connect(s); s.connect(dly); } n.start(T); n.stop(T + len + .02); }
  function mn(T, len, g, type, fr) { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); n.buffer = noise; b.type = type; b.frequency.value = fr; a.gain.setValueAtTime(g, T); a.gain.exponentialRampToValueAtTime(.001, T + len); n.connect(b); b.connect(a); a.connect(mus); n.start(T, Math.random()); n.stop(T + len + .01); }
  function kick(T, g) { const n = ac.createOscillator(), a = ac.createGain(); n.frequency.setValueAtTime(165, T); n.frequency.exponentialRampToValueAtTime(42, T + .11); a.gain.setValueAtTime(g, T); a.gain.exponentialRampToValueAtTime(.001, T + .27); n.connect(a); a.connect(mus); n.start(T); n.stop(T + .3); duck.gain.cancelScheduledValues(T); duck.gain.setValueAtTime(.32, T); duck.gain.linearRampToValueAtTime(1, T + .2); }
  function sched() {
    if (ac.state !== 'running') return; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
    const bpm = S.boss ? 138 : 126, s16 = 60 / bpm / 4 / (.55 + .45 * S.slow);
    while (next < ac.currentTime + .13) {
      const T = next, i = step % 16, bar = Math.floor(step / 16), k = SEC[S.sector % 3], ch = k.p[Math.floor(bar / 2) % 4], root = k.r + ch, L = S.cur; if (i === 0) S.cur += clamp(S.int - S.cur, -1, 1);
      const deg = d => k.r + k.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
      if (i === 0 && bar % 2 === 0) for (const n of [0, 7, 12, 15]) for (const d of [-9, 9]) mo('sawtooth', f(root + 12 + n), T, s16 * 32, L < 1 ? .034 : .022, L < 1 ? 900 : 1300, duck, .15, d);
      if (L >= 1) {
        if (i % 4 === 0) { kick(T, L >= 2 ? .95 : .6); setTimeout(() => { S.beat = 1; }, Math.max(0, (T - ac.currentTime) * 1000)); }
        const b = S.boss ? [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1] : [0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 0]; if (b[i]) mo('sawtooth', f(root - (i === 14 ? -12 : 0)), T, s16 * .95, .23, 420 + L * 380 + (bar % 4) * 160, duck);
        if (i % 4 === 2) mn(T, .045, .16, 'highpass', 8200);
      }
      if (L >= 2) { if (i % 8 === 4) { mn(T, .17, .34, 'bandpass', 1900); mn(T, .06, .2, 'highpass', 5000); } if (i % 2) mn(T, .025, .08, 'highpass', 9500); if (bar % 4 === 3 && i >= 12) mn(T, .08, .2 + .05 * (i - 12), 'bandpass', 900 + 350 * (i - 12)); }
      const arp = [0, 2, 4, 7, 4, 2, 9, 7, 0, 4, 7, 11, 9, 7, 4, 2], on = L < 1 ? i % 2 === 0 : L < 2 ? [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0][i] : 1; if (on) mo('square', f(deg(arp[(i + bar * 3) % 16]) + 24 + (ch === -5 ? -5 : 0)), T, s16 * .8, L < 1 ? .03 : .032, 900 + 900 * Math.sin(step * .021) ** 2 + L * 350, duck, .4);
      if (L >= 3 || S.boss) { const ld = [7, -1, -1, 6, -1, -1, 4, -1, 5, -1, -1, 4, -1, 2, -1, 1], n = ld[i]; if (n >= 0 && bar % 4 !== 1) { const m = deg(n + (bar % 8 > 3 ? 2 : 0)) + 24; mo('sawtooth', f(m), T, s16 * 2.6, .062, 3200, duck, .35, -7); mo('sawtooth', f(m), T, s16 * 2.6, .062, 3200, duck, .35, 7); } }
      next += s16; step++;
    }
  }
  return S;
})();
