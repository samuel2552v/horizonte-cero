'use strict';
/* Servidor del cooperativo: entrega el juego y pasa mensajes entre los jugadores de cada sala.
   La partida corre en el computador de quien crea la sala; aquí no se guarda nada.
   Uso:  node servidor.js          solo este computador
         node servidor.js --red    también otros equipos de la misma red */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const PUERTO = +process.env.PORT || 8080, SITIO = process.argv.includes('--red') ? '0.0.0.0' : '127.0.0.1';
const MAX_JUG = 4, MAX_CONEX = 400, MAX_MSG = 64 * 1024, MAX_POR_SEG = 400 * 1024, ATRASO = 256 * 1024;
const salas = new Map(), conex = new Set();

/* ---------- páginas ---------- */
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const web = http.createServer((q, r) => {
  const u = q.url.split(/[?#]/)[0];
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); }
  if (u === '/salud') { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return r.end('{"juego":"horizonte-cero"}'); }
  const f = u === '/' || u === '/index.html' ? 'index.html' : /^\/js\/[a-z]+\.js$/.test(u) ? u.slice(1) : null;
  if (!f) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return r.end('No existe'); }
  fs.readFile(path.join(__dirname, f), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TIPO[path.extname(f)], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }); r.end(q.method === 'HEAD' ? undefined : b); });
});

/* ---------- WebSocket (RFC 6455) sin librerías ---------- */
function marco(op, datos) {
  const n = datos.length, c = n < 126 ? Buffer.alloc(2) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10); c[0] = 128 | op;
  if (n < 126) c[1] = n; else if (n < 65536) { c[1] = 126; c.writeUInt16BE(n, 2); } else { c[1] = 127; c.writeBigUInt64BE(BigInt(n), 2); } return Buffer.concat([c, datos]);
}
class Jugador {
  constructor(s) { this.s = s; this.buf = Buffer.alloc(0); this.partes = null; this.largo = 0; this.vivo = true; this.sala = null; this.i = -1; this.t0 = Date.now(); this.bytes = 0; }
  crudo(m) { if (!this.s.destroyed && this.s.writable) this.s.write(m); }
  json(o) { this.crudo(marco(1, Buffer.from(JSON.stringify(o)))); }
  cerrar(cod = 1000) { if (this.fin) return; const b = Buffer.alloc(2); b.writeUInt16BE(cod); this.crudo(marco(8, b)); this.s.end(); this.irse(); setTimeout(() => this.s.destroy(), 1000).unref(); }
  irse() { if (this.fin) return; this.fin = true; conex.delete(this); salir(this); }
  datos(d) {
    if (this.fin) return; const ya = Date.now(); if (ya - this.t0 > 1000) { this.t0 = ya; this.bytes = 0; } this.bytes += d.length; if (this.bytes > MAX_POR_SEG) return this.cerrar(1008);
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    while (!this.fin && this.buf.length >= 2) {
      const b = this.buf, fin = b[0] & 128, op = b[0] & 15; let n = b[1] & 127, p = 2; if (b[0] & 112 || !(b[1] & 128)) return this.cerrar(1002);
      if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); p = 4; } else if (n === 127) { if (b.length < 10) return; const g = b.readBigUInt64BE(2); if (g > BigInt(MAX_MSG)) return this.cerrar(1009); n = Number(g); p = 10; }
      if (n > MAX_MSG) return this.cerrar(1009); if (op > 7 && (n > 125 || !fin)) return this.cerrar(1002); if (b.length < p + 4 + n) return;
      const k = b.subarray(p, p + 4), c = Buffer.from(b.subarray(p + 4, p + 4 + n)); for (let i = 0; i < n; i++) c[i] ^= k[i & 3]; this.buf = b.subarray(p + 4 + n);
      if (op === 8) return this.cerrar(); if (op === 9) { this.crudo(marco(10, c)); continue; } if (op === 10) { this.vivo = true; continue; }
      if (op === 1) { if (this.partes) return this.cerrar(1002); this.partes = []; this.largo = 0; } else if (op !== 0 || !this.partes) return this.cerrar(op === 2 ? 1003 : 1002);
      this.partes.push(c); this.largo += n; if (this.largo > MAX_MSG) return this.cerrar(1009); if (fin) { const m = this.partes.length > 1 ? Buffer.concat(this.partes) : c; this.partes = null; this.vivo = true; mensaje(this, m); }
    }
  }
}
web.on('upgrade', (q, s, resto) => {
  const k = q.headers['sec-websocket-key']; s.on('error', () => s.destroy());
  if (q.url.split('?')[0] !== '/sala' || !k || (q.headers.upgrade || '').toLowerCase() !== 'websocket' || q.headers['sec-websocket-version'] !== '13') return s.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
  if (conex.size >= MAX_CONEX) return s.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(k + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  s.setNoDelay(true); s.setTimeout(0); const j = new Jugador(s); conex.add(j); s.on('data', d => j.datos(d)); s.on('close', () => j.irse()); s.on('end', () => { j.irse(); s.end(); }); if (resto.length) j.datos(resto);
});

/* ---------- salas ---------- */
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const lista = S => S.j.map((j, i) => j && { i, n: j.nombre }).filter(Boolean);
const aTodos = (S, o) => { for (const j of S.j) if (j) j.json(o); };
function entra(j, S) { const i = S.j.findIndex(x => !x); S.j[i] = j; j.i = i; j.sala = S; j.json({ t: 'sala', c: S.c, yo: i, js: lista(S) }); aTodos(S, { t: 'lista', js: lista(S) }); }
function salir(j) { const S = j.sala; if (!S) return; j.sala = null; S.j[j.i] = null; if (j.i === 0) { for (const o of S.j) if (o) { o.sala = null; o.json({ t: 'cerrada' }); } salas.delete(S.c); } else aTodos(S, { t: 'sale', i: j.i, js: lista(S) }); }
function mensaje(j, m) {
  if (m[0] === 42) { /* "*...": pasar a los demás de la sala, con el número de quien lo manda */
    const S = j.sala; if (!S) return; const f = marco(1, Buffer.concat([Buffer.from([48 + j.i]), m.subarray(1)])); for (const o of S.j) if (o && o !== j) { if (o.s.writableLength > ATRASO) o.cerrar(1013); else o.crudo(f); } return;
  }
  let o; try { o = JSON.parse(m.toString()); } catch { return; } if (!o || typeof o !== 'object') return;
  if (o.t === 'crear' || o.t === 'entrar') {
    if (j.sala) return; j.nombre = String(o.n ?? '').replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, 12) || 'Piloto';
    if (o.t === 'crear') { let c; do c = Array.from(crypto.randomBytes(4), b => LETRAS[b % 24]).join(''); while (salas.has(c)); const S = { c, v: String(o.v), j: [null, null, null, null].slice(0, MAX_JUG), abierta: true }; salas.set(c, S); return entra(j, S); }
    const S = salas.get(String(o.c ?? '').toUpperCase()), no = x => j.json({ t: 'no', m: x });
    if (!S) return no('Esa sala no existe. Revisa el código.'); if (S.v !== String(o.v)) return no('Tienen versiones distintas del juego. Recarguen la página con Ctrl + F5.'); if (!S.abierta) return no('Esa partida ya empezó. Entra cuando terminen.'); if (S.j.every(Boolean)) return no('La sala está llena: máximo 4 jugadores.');
    return entra(j, S);
  }
  if (o.t === 'puerta' && j.sala && j.i === 0) j.sala.abierta = !!o.a;
}
setInterval(() => { for (const j of conex) { if (!j.vivo) { j.s.destroy(); j.irse(); continue; } j.vivo = false; j.crudo(marco(9, Buffer.alloc(0))); } }, 20000).unref();
web.listen(PUERTO, SITIO, () => console.log(`Horizonte Cero listo en http://localhost:${PUERTO}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { for (const j of [...conex]) j.cerrar(1001); web.close(); setTimeout(() => process.exit(0), 300); });
