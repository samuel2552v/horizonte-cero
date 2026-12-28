'use strict';
/* Logros: se guardan en este navegador y cada uno desbloquea un color para las armas. Los colores no dan ventaja, así las tablas siguen parejas. */
const LOGROS = [
  { id: 'coloso', n: 'Gigante caído', d: 'Vence al Coloso', cn: 'rojo', c: [1, .03, .03] },
  { id: 'serpiente', n: 'Sin cabeza', d: 'Vence a la Devoradora', cn: 'verde', c: [.03, 1, .1] },
  { id: 'eclipse', n: 'Luz al final', d: 'Vence al Eclipse', cn: 'violeta', c: [.33, .04, 1] },
  { id: 'intocable', n: 'Intocable', d: 'Vence al Coloso sin recibir daño, jugando solo', cn: 'dorado', c: [1, .52, .06] },
  { id: 'rasguno', n: 'Ni un rasguño', d: 'Supera la oleada 3 o una más alta sin recibir daño, jugando solo', cn: 'celeste', c: [.1, .55, 1] },
  { id: 'sss', n: 'Imparable', d: 'Llega al rango SSS', cn: 'magenta', c: [1, .05, .5] },
  { id: 'mil', n: 'Mil caídos', d: 'Derrota 1.000 enemigos entre todas tus partidas', cn: 'naranja', c: [1, .14, .005], meta: 1000 },
  { id: 'debil', n: 'Donde más duele', d: 'Acierta 2.000 tiros en puntos débiles entre todas tus partidas', cn: 'blanco', c: [1, 1, 1], meta: 2000 },
  { id: 'sinergia', n: 'Todo encaja', d: 'Activa 2 sinergias en la misma partida', cn: 'turquesa', c: [.05, 1, .75] },
  { id: 'veinte', n: 'Más allá', d: 'Llega a la oleada 20 en modo infinito', cn: 'azul', c: [.02, .08, 1] },
  { id: 'dias', n: 'Cita diaria', d: 'Juega el reto del día en 3 días distintos y llega al menos a la oleada 3', cn: 'lima', c: [.5, 1, .02], meta: 3 },
  { id: 'pesadilla', n: 'Despierta', d: 'Vence al Eclipse en Pesadilla', cn: 'arcoíris', c: null }
];
const Logros = (() => {
  const N = { nuevos: [] }, cola = []; let D = null, dmg0 = 0, dia = '', viendo = false;
  const arco = t => [0, 1, 2].map(i => clamp(Math.abs((t * .25 + 1 - i / 3) % 1 * 6 - 3) - 1, .04, 1));
  const cuenta = () => !window.BOT || window.BOT.logros;
  function datos() {
    if (D) return D; D = store.get('log', null); if (D) return D; D = { h: {}, mil: 0, debil: 0, dias: [] };
    /* primera vez: se reconocen los jefes vencidos en los récords que ya tenía este navegador */
    for (const r of store.get('rec', [])) { if (r.wave > 5) D.h.coloso = 1; if (r.wave > 10) D.h.serpiente = 1; if (r.wave > 15) { D.h.eclipse = 1; if (r.diff === 2) D.h.pesadilla = 1; } if (r.wave >= 20) D.h.veinte = 1; }
    N.guarda(); return D;
  }
  N.guarda = () => { if (D) store.set('log', D); };
  N.tiene = id => !!datos().h[id];
  N.total = () => LOGROS.filter(l => N.tiene(l.id)).length;
  N.va = l => l.id === 'dias' ? datos().dias.length : datos()[l.id];
  const gana = id => { if (N.tiene(id)) return; D.h[id] = 1; N.guarda(); const l = LOGROS.find(x => x.id === id); N.nuevos.push(l); cola.push(l); if (!viendo) avisa(); };
  function avisa() {
    const l = cola.shift(), a = $('#logro'); viendo = !!l; if (!l) return a.classList.add('hide');
    a.style.setProperty('--c', N.css(l)); a.innerHTML = `<b>Logro: ${l.n}</b><span>Color ${l.cn} para tus armas. Úsalo desde el menú, en Logros.</span>`; a.classList.remove('hide'); Snd.play('arm'); setTimeout(avisa, 4500);
  }
  /* ---------- color de las armas ---------- */
  N.css = l => l.c ? `rgb(${l.c.map(v => Math.round(255 * Math.pow(v, .6))).join()})` : 'linear-gradient(90deg,#ff5a4a,#ffd24d,#54f08a,#5cc8ff,#c77dff)';
  N.color = w => { const l = CFG.skin && LOGROS.find(x => x.id === CFG.skin); return l && N.tiene(l.id) ? l.c || arco(S.t) : w.col; };
  /* ---------- lo que pasa en la partida ---------- */
  N.inicio = seed => { N.nuevos = []; dia = Rec.esDia(seed) && seed === Rec.hoy() ? seed : ''; };
  N.ola = () => { dmg0 = S.dmgIn; if (cuenta() && S.wave >= 20) gana('veinte'); };
  N.superada = () => { if (!cuenta()) return; if (!Net.on && S.wave >= 3 && S.dmgIn === dmg0) gana('rasguno'); N.guarda(); };
  N.cae = e => { if (!cuenta() || e.minor) return; if (!e.boss && ++datos().mil >= 1000) gana('mil'); };
  N.jefe = k => { if (!cuenta()) return; gana(k); if (k === 'coloso' && !Net.on && S.dmgIn === dmg0) gana('intocable'); if (k === 'eclipse' && S.diff === 2) gana('pesadilla'); };
  N.debil = () => { if (cuenta() && ++datos().debil >= 2000) gana('debil'); };
  N.mira = () => { if (!cuenta()) return; if (S.rank === RANKS.length - 1) gana('sss'); let n = 0; for (const k in P.syn) n++; if (n > 1) gana('sinergia'); };
  N.fin = () => { if (cuenta() && dia && S.wave >= 3) { const L = datos().dias; if (!L.includes(dia) && L.length < 3) L.push(dia); if (L.length >= 3) gana('dias'); } N.guarda(); };
  /* ---------- pantalla del menú ---------- */
  N.panel = el => {
    const on = CFG.skin && N.tiene(CFG.skin) ? CFG.skin : '';
    el.innerHTML = `<h3 class="dT">LOGROS: ${N.total()} DE ${LOGROS.length}</h3><p class="nt" style="margin:6px 0 12px">Cada logro desbloquea un color para tus armas. Toca uno que ya tengas para usarlo. Se guardan en este navegador.</p><div class="lg"><button data-l="" class="ok${on ? '' : ' on'}" aria-pressed="${!on}"><i style="background:linear-gradient(90deg,#5cc8ff 50%,#ffa63d 50%)"></i><b>Original</b><span>Cada arma con su propio color</span></button>${LOGROS.map(l => { const t = N.tiene(l.id); return `<button data-l="${l.id}" class="${t ? 'ok' : ''}${on === l.id ? ' on' : ''}" ${t ? `aria-pressed="${on === l.id}"` : 'disabled'}><i style="background:${N.css(l)}"></i><b>${l.n}</b><span>${l.d}${l.meta && !t ? ` (${fmt(Math.min(N.va(l), l.meta))} de ${fmt(l.meta)})` : ''}. Color ${l.cn}.</span></button>`; }).join('')}</div>`;
    el.querySelectorAll('.lg button').forEach(b => { b.onclick = () => { CFG.skin = b.dataset.l; applyCfg(); Snd.play('ui'); const y = $('#menu').scrollTop; N.panel(el); $('#menu').scrollTop = y; }; });
  };
  addEventListener('pagehide', () => N.guarda());
  return N;
})();
