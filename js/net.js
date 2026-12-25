// Online play without a server: browsers talk to each other directly. PeerJS only introduces them.
const PRE = 'feverfall-v2-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => ABC[b % ABC.length]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
let lib; const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; no(new Error('load')); }; document.head.append(s); });
const WHY = { 'peer-unavailable': 'No dream with that code. Check the letters, and make sure the host still has the game open.', 'unavailable-id': 'That code is taken. Try again.', network: 'Cannot reach the meeting server. Check your internet.', 'browser-incompatible': 'This browser cannot play online.' };
export const why = e => WHY[e?.type] || 'Could not connect. A strict Wi-Fi or mobile network can block direct play, so try another network.';

/** Host side. on = { join(id, conn), msg(id, data), leave(id) } */
export async function host(code, on) {
  const Peer = await load(), peer = new Peer(PRE + code), conns = new Map(); let n = 0;
  await new Promise((ok, no) => { peer.once('open', ok); peer.once('error', no); });
  peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { try { peer.reconnect(); } catch {} }, 1500); }); peer.on('error', () => {});
  peer.on('connection', c => { const id = ++n; let budget = 40, seen = Date.now(); const refill = setInterval(() => { budget = 40; if (Date.now() - seen > 25000) c.close(); else if (c.open) c.send({ t: 'ping' }); }, 5000); const gone = () => { clearInterval(refill); if (conns.delete(id)) on.leave(id); };
    c.on('open', () => conns.set(id, c)); c.on('data', d => { seen = Date.now(); if (!d || typeof d !== 'object' || --budget < 0 || d.t === 'pong') return; on.msg(id, d); }); c.on('close', gone); c.on('error', gone); });
  return { send: (id, m) => { const c = conns.get(id); if (c?.open) c.send(m); }, drop: id => { const c = conns.get(id); setTimeout(() => c?.close(), 300); }, close: () => { conns.clear(); peer.destroy(); } };
}
/** Guest side. */
export async function join(code, on) {
  const Peer = await load(), peer = new Peer(); await new Promise((ok, no) => { peer.once('open', ok); peer.once('error', no); });
  const c = peer.connect(PRE + code, { reliable: true }); await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 14000); c.once('open', () => { clearTimeout(t); ok(); }); peer.once('error', e => { clearTimeout(t); no(e); }); }).catch(e => { peer.destroy(); throw e; });
  let closed = false, seen = Date.now(); const gone = () => { if (closed) return; closed = true; clearInterval(w); peer.destroy(); on.leave(); }, w = setInterval(() => { if (Date.now() - seen > 25000) gone(); }, 5000);
  c.on('data', d => { seen = Date.now(); if (d?.t === 'ping') return c.send({ t: 'pong' }); if (d && typeof d === 'object') on.msg(d); }); c.on('close', gone); c.on('error', gone); peer.on('error', () => {});
  return { send: m => { if (c.open) c.send(m); }, close: () => { closed = true; clearInterval(w); peer.destroy(); } };
}
