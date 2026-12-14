import { db } from './db.js';
import { err, settings } from './util.js';

const isLive = p => p.published && (!p.publishAt || p.publishAt <= new Date());

// Replaces the lines of an order that has not been confirmed yet. `wanted` is a Map(variantId -> qty).
// Stock moves by the DIFFERENCE only (atomically, same guard as checkout), existing lines keep the price the customer saw,
// new lines use today's price, and the totals (10% offer, coupon, delivery) are recalculated the same way checkout does.
// Serialises everything that changes one order (edits, status changes, a customer edit at the same moment): the row stays locked until the transaction ends.
export const lockOrder = (tx, id) => tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;

export async function editOrderItems(orderId, wanted, { contact = {}, note = 'تم تعديل الطلب', version } = {}) {
  if (!wanted.size) throw err(400, 'An order needs at least one item', undefined, 'ORDER_EMPTY');
  return db.$transaction(async tx => {
    await lockOrder(tx, orderId);
    const o = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!o) throw err(404, 'Not found', undefined, 'NOT_FOUND');
    if (o.status !== 'PENDING') throw err(409, 'Order is no longer editable', undefined, 'ORDER_LOCKED');
    if (version != null && o.version !== version) throw err(409, 'Order was changed by someone else', undefined, 'STALE');
    const have = new Map(); for (const i of o.items) have.set(i.variantId, (have.get(i.variantId) || 0) + i.qty);
    const ids = [...new Set([...have.keys(), ...wanted.keys()])];
    const vs = (await tx.variant.findMany({ where: { id: { in: ids } }, include: { product: true } })).sort((a, b) => (a.id < b.id ? -1 : 1)); // fixed lock order
    const byId = new Map(vs.map(v => [v.id, v]));
    let changed = false;
    for (const id of ids.sort()) {
      const delta = (wanted.get(id) || 0) - (have.get(id) || 0); if (!delta) continue;
      changed = true;
      const v = byId.get(id);
      if (!v) { if (wanted.has(id)) throw err(400, 'An item is no longer available', undefined, 'ITEM_UNAVAILABLE'); continue; } // a deleted product can only be removed
      if (delta > 0) {
        if (!isLive(v.product)) throw err(400, `${v.product.name} is unavailable`, undefined, 'ITEM_UNAVAILABLE');
        const u = await tx.variant.updateMany({ where: { id, stock: { gte: delta } }, data: { stock: { decrement: delta } } });
        if (u.count !== 1) throw err(409, `${v.product.name} (${v.size}) is out of stock`, undefined, 'OUT_OF_STOCK');
      } else await tx.variant.update({ where: { id }, data: { stock: { increment: -delta } } });
      await tx.product.update({ where: { id: v.productId }, data: { sold: { increment: delta } } });
    }
    // lines
    for (const i of o.items) if (!wanted.has(i.variantId)) await tx.orderItem.delete({ where: { id: i.id } });
    const kept = new Set();
    for (const i of o.items) { // duplicate lines of one variant are merged into the first
      if (!wanted.has(i.variantId)) continue;
      if (kept.has(i.variantId)) { await tx.orderItem.delete({ where: { id: i.id } }); continue; }
      kept.add(i.variantId); if (i.qty !== wanted.get(i.variantId)) await tx.orderItem.update({ where: { id: i.id }, data: { qty: wanted.get(i.variantId) } });
    }
    for (const [id, qty] of wanted) if (!have.has(id)) { const v = byId.get(id); await tx.orderItem.create({ data: { orderId, variantId: id, name: v.product.name, size: v.size, color: v.color, unitPrice: v.product.price, qty } }); }
    // totals
    const lines = await tx.orderItem.findMany({ where: { orderId } });
    const subtotal = lines.reduce((a, i) => a + i.unitPrice * i.qty, 0), count = lines.reduce((a, i) => a + i.qty, 0);
    let discount = count >= 3 ? Math.round(subtotal * 0.1) : 0, couponCode = o.couponCode;
    if (couponCode) {
      const c = await tx.coupon.findUnique({ where: { code: couponCode } });
      if (c && subtotal >= c.minSubtotal) discount += c.kind === 'PERCENT' ? Math.round((subtotal - discount) * c.value / 100) : c.value;
      else { couponCode = null; if (c) await tx.coupon.updateMany({ where: { id: c.id, used: { gt: 0 } }, data: { used: { decrement: 1 } } }); } // no longer qualifies: give the use back
    }
    discount = Math.min(discount, subtotal);
    const net = subtotal - discount, zones = await tx.shippingZone.findMany({ where: { active: true } }), z = zones.find(x => x.name === o.zone);
    let shipping;
    if (z) shipping = z.freeAbove != null && net >= z.freeAbove ? 0 : z.fee;
    else if (zones.length && o.zone) shipping = o.shipping; // its area was switched off since: keep what was agreed
    else { const set = await settings(); shipping = net >= set.freeShipping ? 0 : set.shippingFee; }
    const updated = await tx.order.update({ where: { id: orderId }, data: { subtotal, discount, shipping, total: net + shipping, couponCode, version: { increment: 1 }, ...contact }, include: { items: true, events: { orderBy: { createdAt: 'asc' } } } });
    if (changed) await tx.orderEvent.create({ data: { orderId, status: 'PENDING', note } });
    return updated;
  });
}
