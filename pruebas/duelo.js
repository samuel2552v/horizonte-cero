/* Prueba de Todos contra todos: se pega en la consola de http://localhost:8080. Abre varias copias del juego en la misma página y las hace pelear.
   duelo.monta(3) crea la sala, duelo.empieza() arranca, duelo.ver() resume, duelo.anda(s) avanza sin esperar al navegador. */
window.duelo = (() => {
  const F = [], ev = (i, c) => F[i].contentWindow.eval(c), nom = ['Ana', 'Beto', 'Caro', 'Dani'], espera = s => new Promise(r => setTimeout(r, s * 1000)); let W = null, vel = 1, err = [];
  const D = { F, ev, err, ve: -1, robot: 'http://127.0.0.1:8765/pruebas/bot.js' }; /* python -m http.server 8765, en la carpeta del juego */
  D.monta = async n => {
    document.body.innerHTML = ''; F.length = 0;
    for (let i = 0; i < n; i++) { const f = document.createElement('iframe'); f.style.cssText = 'position:static;width:640px;height:360px;border:0'; f.src = location.origin + '/?' + i; document.body.append(f); F.push(f); await new Promise(r => { f.onload = r; }); await espera(.5); f.contentWindow.addEventListener('error', e => err.push(i + ': ' + e.message)); f.contentWindow.console.error = (...a) => err.push(i + ': ' + a.map(x => x && x.stack || x).join(' ')); ev(i, 'window.BOT = () => {}; Input.lock = () => {}; CFG.name = ' + JSON.stringify(nom[i]) + '; applyCfg = () => {}; Snd.ok = false;'); await new Promise((r, j) => { const s = f.contentDocument.createElement('script'); s.src = D.robot; s.onload = r; s.onerror = j; f.contentDocument.head.append(s); }); ev(i, 'window.robot = window.BOT; window.BOT = () => {}; window.TORPE = .7'); }
    ev(0, "Net.abrir({ t: 'crear' }, () => {})"); await espera(.8); const c = ev(0, 'Net.code'); for (let i = 1; i < n; i++) { ev(i, "Net.abrir({ t: 'entrar', c: '" + c + "' }, () => {})"); await espera(.4); }
    let a = performance.now(); W = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)']))); W.onmessage = () => { const t = performance.now(), d = Math.min(.1, (t - a) / 1000) * vel; a = t; for (let i = 0; i < F.length; i++) for (let r = d; r > .001; r -= .025) ev(i, 'tickFrame(' + Math.min(.025, r) + ', ' + (i !== D.ve || r > .025) + ')'); }; return c;
  };
  D.vel = v => { vel = v; }; D.empieza = () => ev(0, "Net.empezar('duelo')"); D.robots = (on = true) => { for (let i = 0; i < F.length; i++) ev(i, 'window.BOT = ' + (on ? 'window.robot' : '() => {}')); };
  D.ver = () => F.map((f, i) => ev(i, "({ yo: CFG.name, modo: S.mode, vida: Math.round(P.hp), caido: P.down, x: +P.x.toFixed(1), z: +P.z.toFixed(1), y: +P.y.toFixed(1), arma: WEAPONS[P.w].id, daño: Math.round(S.dmgOut), ...(S.mis === 'duelo' ? Mision.dbg() : { lobby: Lobby.on }) })"));
  D.fin = () => { if (W) W.terminate(); W = null; document.body.innerHTML = ''; F.length = 0; }; D.espera = espera; return D;
})();
