// /api/pedido
//   POST → la carta guarda el pedido justo cuando el cliente lo envía por WhatsApp (con los precios de la carta).
//   GET ?k=… → devuelve ese pedido para la página de verificación bestsushi.cl/p/?k=…
import { leerDia, cambiarDia } from './_almacen.js';

const KEY = /^(\d{8})-([a-z0-9]{8,16})$/;
const txt = (v, n) => String(v == null ? '' : v).slice(0, n);
const num = v => Math.max(0, Math.min(10000000, Math.round(Number(v) || 0)));

function fechaValida(f) {   // el día del pedido debe ser ayer, hoy o mañana (zonas horarias)
  const d = Date.UTC(+f.slice(0, 4), +f.slice(4, 6) - 1, +f.slice(6, 8));
  return Math.abs(d - Date.now()) < 2.2 * 86400000;
}
const publico = p => ({ num: p.num, t: p.t, items: p.items, total: p.total, mode: p.mode, name: p.name, addr: p.addr, pay: p.pay, note: p.note, estado: p.estado });

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const k = String((req.query && req.query.k) || ''), m = k.match(KEY);
      if (!m) return res.status(404).json({ ok: false, error: 'Pedido no encontrado' });
      const { data } = await leerDia(m[1]);
      const p = data && (data.pedidos || []).find(x => x.k === k);
      return p ? res.status(200).json({ ok: true, data: publico(p) }) : res.status(404).json({ ok: false, error: 'Pedido no encontrado' });
    }
    if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Método no permitido' });
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b || '{}'); } catch (e) { b = {}; } }
    b = b || {};
    const k = String(b.k || ''), m = k.match(KEY);
    if (!m || !fechaValida(m[1])) return res.status(400).json({ ok: false, error: 'Pedido inválido' });
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 80).map(i => ({
      n: txt(i.n, 120), opt: txt(i.opt, 300), note: txt(i.note, 200), q: Math.max(1, Math.min(99, Math.round(Number(i.q) || 1))), px: num(i.px),
    })).filter(i => i.n);
    if (!items.length) return res.status(400).json({ ok: false, error: 'Pedido vacío' });
    const f = b.form || {};
    const pedido = {
      k, num: txt(b.num, 20), t: Date.now(), items, total: items.reduce((a, i) => a + i.px * i.q, 0),
      mode: f.mode === 'retiro' ? 'retiro' : 'delivery', name: txt(f.name, 80), addr: txt(f.addr, 200), pay: txt(f.pay, 30), note: txt(f.note, 300), estado: 'nuevo',
    };
    await cambiarDia(m[1], d => {
      const lista = (d.pedidos || []).filter(x => x.k !== k);   // si reenvía el mismo pedido, se reemplaza
      if (lista.length >= 400) throw new Error('lleno');
      return { pedidos: [...lista, pedido] };
    });
    return res.status(200).json({ ok: true, data: { k } });
  } catch (e) {
    return res.status(500).json({ ok: false, error: 'No se pudo guardar el pedido' });
  }
}
