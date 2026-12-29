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
  { id: 'pesadilla', n: 'Despierta', d: 'Vence al Eclipse en Pesadilla', cn: 'arcoíris', c: null },
  { id: 'fundidor', n: 'Metal fundido', d: 'Vence a El Fundidor en La Fundición', cn: 'metal fundido', c: null },
  { id: 'guardian', n: 'Por la espalda', d: 'Vence a El Guardián en El Asalto', cn: 'sirena', c: null },
  { id: 'duelo', n: 'El último en pie', d: 'Gana una partida de Todos contra todos', cn: 'eléctrico', c: null }
];
/* premios de las misiones: también son solo de apariencia y se pueden apagar. Se usa una estela (t 1) y un título (t 2) a la vez */
const PREMIOS = [
  { id: 'brasas', n: 'Estela de brasas', d: 'Vence a El Fundidor sin que la vida del núcleo baje de la mitad', e: 'Sale al usar el impulso', t: 1 },
  { id: 'titulo', n: 'Título: Fundidor', d: 'Vence a El Fundidor en Pesadilla', e: 'Tus amigos lo ven junto a tu nombre', t: 2 },
  { id: 'monedas', n: 'Estela de oro', d: 'Escapa en El Asalto con 60 segundos de sobra o más', e: 'Sale al usar el impulso', t: 1 },
  { id: 'cerebro', n: 'Título: Cerebro', d: 'Completa El Asalto en Pesadilla', e: 'Tus amigos lo ven junto a tu nombre', t: 2 },
  { id: 'campeon', n: 'Título: Campeón', d: 'Elimina a 5 rivales seguidos sin caer en Todos contra todos', e: 'Tus amigos lo ven junto a tu nombre', t: 2 }
];
const Logros = (() => {
  const N = { nuevos: [], premios: [] }, cola = []; let D = null, dmg0 = 0, dia = '', viendo = false;
  const arco = t => [0, 1, 2].map(i => clamp(Math.abs((t * .25 + 1 - i / 3) % 1 * 6 - 3) - 1, .04, 1));
  const metal = t => { const u = .5 + .5 * Math.sin(t * 2.6), v = Math.max(0, Math.sin(t * 1.1)) ** 6; return [1, .1 + .32 * u + .4 * v, .01 + .05 * u + .4 * v]; };
  const sirena = t => { const u = clamp(.5 + 1.6 * Math.sin(t * 3.4), 0, 1); return [.02 + .98 * u, .03, .02 + .98 * (1 - u)]; };
  const rayo = t => { const u = .5 + .5 * Math.sin(t * 5), k = Math.sin(t * 23) > .86 ? 1 : 0; return [lerp(.5 * u, 1, k), lerp(.06 + .5 * (1 - u), 1, k), 1]; };
  const cuenta = () => !Lobby.on && (!window.BOT || window.BOT.logros); /* pegarle a los muñecos del lobby no cuenta */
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
  const gana = id => { if (N.tiene(id)) return; D.h[id] = 1; N.guarda(); const l = LOGROS.find(x => x.id === id); N.nuevos.push(l); Net.yo(); cola.push(l); if (!viendo) avisa(); };
  /* al poner un premio se quita el otro de su mismo tipo */
  const pone = l => { for (const o of PREMIOS) if (o.t === l.t) CFG[o.id] = o === l; applyCfg(); };
  const premia = id => { if (N.tiene(id)) return; D.h[id] = 1; N.guarda(); const l = PREMIOS.find(x => x.id === id); pone(l); N.premios.push(l); Net.yo(); cola.push(l); if (!viendo) avisa(); };
  function avisa() {
    const l = cola.shift(), a = $('#logro'); viendo = !!l; if (!l) return a.classList.add('hide');
    a.style.setProperty('--c', l.e ? l.id === 'campeon' ? '#c77dff' : l.id === 'monedas' || l.id === 'cerebro' ? '#ffd24d' : '#ff8a2e' : N.css(l)); a.innerHTML = l.e ? `<b>Premio: ${l.n}</b><span>${l.e}. Se prende y se apaga en Logros.</span>` : `<b>Logro: ${l.n}</b><span>Color ${l.cn} para tus armas. Úsalo desde el menú, en Logros.</span>`; a.classList.remove('hide'); Snd.play('arm'); setTimeout(avisa, 4500);
  }
  /* ---------- color de las armas ---------- */
  N.css = l => l.c ? `rgb(${l.c.map(v => Math.round(255 * Math.pow(v, .6))).join()})` : l.id === 'fundidor' ? 'linear-gradient(90deg,#ff3a0a,#ff8a1f,#ffe9a8,#ff8a1f)' : l.id === 'guardian' ? 'linear-gradient(90deg,#ff2a2a 50%,#2a6bff 50%)' : l.id === 'duelo' ? 'linear-gradient(90deg,#35b8ff,#fff,#a03bff)' : 'linear-gradient(90deg,#ff5a4a,#ffd24d,#54f08a,#5cc8ff,#c77dff)';
  N.color = w => { const l = CFG.skin && LOGROS.find(x => x.id === CFG.skin); return l && N.tiene(l.id) ? N.tono(l) : w.col; };
  /* lo que ven los demás en el lobby: trofeos (un bit por logro) y color puesto (0 es el original) */
  N.mascara = () => LOGROS.reduce((a, l, i) => a | (N.tiene(l.id) ? 1 << i : 0), 0);
  N.puesto = () => N.tiene(CFG.skin) ? LOGROS.findIndex(l => l.id === CFG.skin) + 1 : 0;
  N.tono = l => l.c || (l.id === 'fundidor' ? metal(S.t) : l.id === 'guardian' ? sirena(S.t) : l.id === 'duelo' ? rayo(S.t) : arco(S.t));
  /* premios puestos: 1 brasas, 2 Fundidor, 4 oro, 8 Cerebro, 16 Campeón */
  N.prem = () => { const h = id => N.tiene(id) && CFG[id]; return (h('monedas') ? 4 : h('brasas') ? 1 : 0) | (h('campeon') ? 16 : h('cerebro') ? 8 : h('titulo') ? 2 : 0); };
  N.nombre = (n, p) => p & 16 ? n + ', Campeón' : p & 8 ? n + ', Cerebro' : p & 2 ? n + ', Fundidor' : n;
  N.estela = (q, n, oro) => { if (oro) { for (let i = 0; i < n; i++) FX.p(q.x + rnd(-.5, .5), q.y + rnd(.2, 1.5), q.z + rnd(-.5, .5), rnd(-1, 1), rnd(1.5, 4), rnd(-1, 1), rnd(.6, 1.1), rnd(.06, .13), Math.random() < .25 ? COL.wht : [1, .62, .08], 2.4, 9); return; } for (let i = 0; i < n; i++) FX.p(q.x + rnd(-.5, .5), q.y + rnd(.1, 1.3), q.z + rnd(-.5, .5), rnd(-1, 1), rnd(.5, 2.5), rnd(-1, 1), rnd(.5, 1.1), rnd(.07, .16), Math.random() < .3 ? COL.amb : [1, .28, .03], 2.6, 5); };
  N.de = (q, w) => q.skin ? N.tono(LOGROS[q.skin - 1]) : w.col;
  /* ---------- lo que pasa en la partida ---------- */
  N.inicio = seed => { N.nuevos = []; N.premios = []; dia = Rec.esDia(seed) && seed === Rec.hoy() ? seed : ''; };
  N.ola = () => { dmg0 = S.dmgIn; if (cuenta() && S.wave >= 20) gana('veinte'); };
  N.superada = () => { if (!cuenta()) return; if (!Net.on && S.wave >= 3 && S.dmgIn === dmg0) gana('rasguno'); N.guarda(); };
  N.cae = e => { if (!cuenta() || e.minor) return; if (!e.boss && ++datos().mil >= 1000) gana('mil'); };
  N.jefe = k => { if (!cuenta()) return; gana(k); if (k === 'fundidor') { if (Mision.limpio()) premia('brasas'); if (S.diff === 2) premia('titulo'); } if (k === 'coloso' && !Net.on && S.dmgIn === dmg0) gana('intocable'); if (k === 'eclipse' && S.diff === 2) gana('pesadilla'); };
  /* escape completo en El Asalto */
  N.golpe = sobra => { if (!cuenta()) return; if (sobra >= 60) premia('monedas'); if (S.diff === 2) premia('cerebro'); };
  N.duelo = id => { if (!cuenta()) return; id === 'duelo' ? gana(id) : premia(id); };
  N.debil = () => { if (cuenta() && ++datos().debil >= 2000) gana('debil'); };
  N.mira = () => { if (!cuenta()) return; if (S.rank === RANKS.length - 1) gana('sss'); let n = 0; for (const k in P.syn) n++; if (n > 1) gana('sinergia'); };
  N.fin = () => { if (cuenta() && dia && S.wave >= 3) { const L = datos().dias; if (!L.includes(dia) && L.length < 3) L.push(dia); if (L.length >= 3) gana('dias'); } N.guarda(); };
  /* ---------- pantalla del menú ---------- */
  N.panel = el => {
    const on = CFG.skin && N.tiene(CFG.skin) ? CFG.skin : '';
    el.innerHTML = `<h3 class="dT">LOGROS: ${N.total()} DE ${LOGROS.length}</h3><p class="nt" style="margin:6px 0 12px">Cada logro desbloquea un color para tus armas. Toca uno que ya tengas para usarlo. Se guardan en este navegador.</p><div class="lg"><button data-l="" class="ok${on ? '' : ' on'}" aria-pressed="${!on}"><i style="background:linear-gradient(90deg,#5cc8ff 50%,#ffa63d 50%)"></i><b>Original</b><span>Cada arma con su propio color</span></button>${LOGROS.map(l => { const t = N.tiene(l.id); return `<button data-l="${l.id}" class="${t ? 'ok' : ''}${on === l.id ? ' on' : ''}" ${t ? `aria-pressed="${on === l.id}"` : 'disabled'}><i style="background:${N.css(l)}"></i><b>${l.n}</b><span>${l.d}${l.meta && !t ? ` (${fmt(Math.min(N.va(l), l.meta))} de ${fmt(l.meta)})` : ''}. Color ${l.cn}.</span></button>`; }).join('')}</div><h3 class="dT" style="margin-top:16px">PREMIOS DE LAS MISIONES</h3><div class="lg">${PREMIOS.map(l => { const t = N.tiene(l.id), p = t && (N.prem() & { brasas: 1, titulo: 2, monedas: 4, cerebro: 8, campeon: 16 }[l.id]) > 0; return `<button data-p="${l.id}" class="${t ? 'ok' : ''}${p ? ' on' : ''}" ${t ? `aria-pressed="${p}"` : 'disabled'}><i style="background:${l.id === 'monedas' || l.id === 'cerebro' ? 'linear-gradient(90deg,#b8860b,#ffe08a)' : l.id === 'campeon' ? 'linear-gradient(90deg,#6a1fff,#e0a8ff)' : 'linear-gradient(90deg,#ff3a0a,#ffb14a)'}"></i><b>${l.n}</b><span>${t ? `${l.e}. ${p ? 'Puesto' : 'Apagado'}` : l.d}.</span></button>`; }).join('')}</div>`;
    el.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => { const l = PREMIOS.find(x => x.id === b.dataset.p); if (b.classList.contains('on')) { CFG[l.id] = false; applyCfg(); } else pone(l); Net.yo(); Snd.play('ui'); const y = $('#menu').scrollTop; N.panel(el); $('#menu').scrollTop = y; }; });
    el.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { CFG.skin = b.dataset.l; applyCfg(); Net.yo(); Snd.play('ui'); const y = $('#menu').scrollTop; N.panel(el); $('#menu').scrollTop = y; }; });
  };
  addEventListener('pagehide', () => N.guarda());
  return N;
})();
