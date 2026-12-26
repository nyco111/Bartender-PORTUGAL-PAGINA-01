import { DatabaseSync } from 'node:sqlite';
import { createHmac, timingSafeEqual } from 'node:crypto';

import { market } from './markets.mjs';

// A assinatura usa o corpo original, antes de converter o JSON.
export function authenticate(raw, headers, key, now = Date.now()) {
  const timestamp = headers['x-pagou-timestamp'],
    signature = headers['x-pagou-signature'];
  if (
    !key ||
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(now / 1000 - Number(timestamp)) > 300 ||
    !/^sha256=[a-f0-9]{64}$/i.test(signature)
  )
    return false;
  const expected = createHmac('sha256', key)
    .update(timestamp + '.')
    .update(raw)
    .digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'));
}

export function checkPayment(data, id, { amount, currency, method = 'credit_card' }) {
  if (
    !data ||
    typeof data.id !== 'string' ||
    !data.id ||
    (id && data.id !== id) ||
    typeof data.status !== 'string' ||
    data.currency !== currency ||
    (method === 'voucher' ? (data.base_amount ?? data.amount) : data.amount) !== amount ||
    data.method !== method
  )
    throw Error('Transação incompatível com o pedido.');
}

export function openOrders(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      ref TEXT PRIMARY KEY, payment TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'creating',
      created INTEGER DEFAULT (unixepoch())
    );
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, ref TEXT NOT NULL REFERENCES orders(ref), kind TEXT NOT NULL,
      received INTEGER DEFAULT (unixepoch())
    );
  `);
  const columns = db.prepare('PRAGMA table_info(orders)').all();
  for (const [key, definition] of Object.entries({
    country: "TEXT DEFAULT 'PT'",
    currency: "TEXT DEFAULT 'EUR'",
    amount: 'INTEGER DEFAULT 1999',
    delivered: 'TEXT',
    method: "TEXT DEFAULT 'credit_card'",
  })) {
    if (!columns.some((c) => c.name === key))
      db.exec('ALTER TABLE orders ADD COLUMN ' + key + ' ' + definition);
  }
  const get = db.prepare(
    'SELECT payment AS id, status,country,currency,amount,method,delivered FROM orders WHERE ref=?',
  );
  const reserve = db.prepare(
    'INSERT OR IGNORE INTO orders(ref,country,currency,amount,method) VALUES(?,?,?,?,?)',
  );
  const attach = db.prepare('UPDATE orders SET payment=?, status=? WHERE ref=? AND payment IS NULL');
  const record = db.prepare('INSERT OR IGNORE INTO events(id,ref,kind) VALUES(?,?,?)');
  const update = db.prepare('UPDATE orders SET status=? WHERE ref=?');
  return {
    reserve(ref, country = 'PT', method = 'credit_card') {
      const { amount, currency } = market(country);
      return reserve.run(ref, country, currency, amount, method).changes === 1;
    },
    delivered: (ref, status) =>
      db.prepare('UPDATE orders SET delivered=? WHERE ref=? AND status=?').run(status, ref, status),
    get: (ref) => get.get(ref),
    attach(ref, data) {
      checkPayment(data, null, get.get(ref));
      if (attach.run(data.id, data.status, ref).changes !== 1) throw Error('Pedido já associado.');
    },
    receive({ id, event, data }) {
      if (typeof id !== 'string' || !id || id.length > 255 || !data) return 400;
      if (event !== 'transaction') return 200;
      const ref = data.correlation_id,
        kind = data.event_type;
      if (typeof ref !== 'string' || typeof kind !== 'string') return 400;
      const order = get.get(ref);
      // Ignorar vendas de outros produtos e links avulsos da mesma conta.
      if (!order) return 200;
      if (!order.id) return 503;
      try {
        checkPayment(data, order.id, order);
      } catch {
        return 422;
      }
      if (kind !== 'transaction.' + data.status) return 422;
      db.exec('BEGIN IMMEDIATE');
      try {
        const fresh = record.run(id, ref, kind).changes === 1;
        const reversed = ['refunded', 'partially_refunded', 'chargedback'];
        if (
          fresh &&
          order.status !== 'chargedback' &&
          (data.status === 'chargedback' ||
            (order.status !== 'refunded' && reversed.includes(data.status)) ||
            (!reversed.includes(order.status) &&
              !['paid', 'captured'].includes(order.status) &&
              ['paid', 'captured', 'canceled', 'refused', 'expired'].includes(data.status)))
        ) {
          update.run(data.status, ref);
        }
        db.exec('COMMIT');
        return 200;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    close: () => db.close(),
  };
}
