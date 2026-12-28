'use strict';
/* Récords para todos: se guardan en Supabase con las funciones de supabase.sql.
   La clave es la pública del proyecto: solo deja enviar un puntaje y ver la tabla. Si no hay conexión, el juego sigue igual. */
const NUBE = { url: 'https://lrkuxbzzjomicoqfcawb.supabase.co', clave: 'sb_publishable_2hFA12Pn8rhu9W9hkv5HCg_B7r561no' };
const Rec = (() => {
  const N = { on: () => !!(NUBE.url && NUBE.clave) }; let yo = null;
  const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };
  const quien = () => { if (!yo) { yo = store.get('yo', null); if (!yo) store.set('yo', yo = uuid()); } return yo; };
  async function llama(f, o) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
    try { const r = await fetch(`${NUBE.url}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: NUBE.clave, 'content-type': 'application/json' }, body: JSON.stringify(o), signal: c.signal }); if (!r.ok) throw new Error('récords ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }
  N.ver = (dif, reto) => llama('ver_records', { p_dif: dif, p_reto: reto || '', p_jugador: quien() });
  /* si falla la conexión, el puntaje queda guardado y se manda la próxima vez que abra el juego */
  const pend = () => store.get('pend', []);
  async function manda(o) { const r = await llama('enviar_record', { p_jugador: quien(), ...o }); if (!r.ok && r.motivo === 'espera') throw new Error('espera'); return r; }
  N.enviar = async m => { const o = { p_nombre: m.name, p_dif: m.diff, p_reto: m.seed, p_puntos: m.score, p_oleada: m.wave, p_segundos: Math.floor(m.t) }; try { return await manda(o); } catch (e) { store.set('pend', [...pend(), o].slice(-10)); throw e; } };
  N.pendientes = async () => { if (!N.on()) return; const L = pend(); if (!L.length) return; store.set('pend', []); for (let i = 0; i < L.length; i++) try { await manda(L[i]); } catch (e) { store.set('pend', [...L.slice(i), ...pend()].slice(-10)); return; } };
  return N;
})();
