import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { openOrders, authenticate } from './orders.mjs';
import { server } from './server.mjs';
import { market, transaction, markets } from './markets.mjs';

test('Webhook exige assinatura, corpo original e timestamp recente', () => {
  const key = randomUUID();
  const raw = Buffer.from('{"id":"evento","valor":"19,99 €"}');
  const now = Date.now(),
    ts = String(Math.floor(now / 1000));
  const sig = createHmac('sha256', key)
    .update(ts + '.')
    .update(raw)
    .digest('hex');
  const headers = { 'x-pagou-timestamp': ts, 'x-pagou-signature': 'sha256=' + sig };
  assert.equal(authenticate(raw, headers, key, now), true);
  assert.equal(authenticate(raw, {}, key, now), false);
  assert.equal(authenticate(raw, headers, key, now + 301000), false);
  assert.equal(authenticate(Buffer.from('outra mensagem'), headers, key, now), false);
  assert.equal(authenticate(raw, headers, '', now), false);
});

test('Deduplicação de eventos, reembolso e confirmação atrasada', (t) => {
  const orders = openOrders(':memory:');
  t.after(() => orders.close());
  const ref = randomUUID();
  const tx = {
    id: randomUUID(),
    amount: 1999,
    currency: 'EUR',
    method: 'credit_card',
    status: 'pending',
  };
  const notify = (status, overrides = {}) => ({
    id: randomUUID(),
    event: 'transaction',
    data: { ...tx, correlation_id: ref, status, event_type: 'transaction.' + status, ...overrides },
  });
  const paid = notify('paid');
  assert.equal(orders.reserve(ref), true);
  assert.equal(orders.reserve(ref), false);
  assert.equal(orders.receive(paid), 503);
  assert.throws(() => orders.attach(ref, { ...tx, currency: 'USD' }));
  orders.attach(ref, tx);
  for (const wrong of [
    { amount: 10 },
    { currency: 'USD' },
    { id: randomUUID() },
    { method: 'pix' },
    { status: 'pending' },
  ]) {
    assert.equal(orders.receive(notify('paid', wrong)), 422);
  }
  assert.equal(orders.get(ref).status, 'pending');
  assert.equal(orders.receive(paid), 200);
  assert.equal(orders.get(ref).status, 'paid');
  assert.equal(orders.receive({ ...notify('refunded'), id: paid.id }), 200);
  assert.equal(orders.get(ref).status, 'paid');
  assert.equal(orders.receive(notify('refunded')), 200);
  assert.equal(orders.receive(notify('paid')), 200);
  assert.equal(orders.get(ref).status, 'refunded');
});

const order = (country) => ({
  ref: randomUUID(),
  country,
  token: 'pgct_teste',
  email: 'demo@example.com',
  billing: {
    name: 'Alex Test',
    street: 'Test',
    neighborhood: 'Central',
    number: '1',
    city: 'Town',
    state: 'State',
    zipCode: market(country).zip,
    phone: '123456789',
  },
});
test('Os catorze mercados usam país, moeda, indicativo e montante do catálogo', () => {
  const expected = {
    PT: [1999, 'EUR'],
    ES: [1900, 'EUR'],
    IT: [1900, 'EUR'],
    FR: [1900, 'EUR'],
    DE: [1900, 'EUR'],
    US: [1799, 'USD'],
    GB: [1500, 'GBP'],
    MX: [37200, 'MXN'],
    AR: [3445000, 'ARS'],
    CL: [1939400, 'CLP'],
    CO: [6600200, 'COP'],
    PE: [6700, 'PEN'],
    UY: [77500, 'UYU'],
    CR: [839900, 'CRC'],
  };
  for (const country of Object.keys(expected)) {
    const data = transaction({ ...order(country), currency: 'BAD', amount: 1 });
    assert.deepEqual([data.amount, data.currency], expected[country]);
    assert.equal(data.buyer.address.country, country);
    assert.equal(data.products[0].price, data.amount);
    assert.equal(data.buyer.phone, '+' + market(country).dial + '123456789');
  }
  const pt = order('PT');
  for (const bad of [
    { country: 'BR' },
    { country: '__proto__' },
    { token: 'x' },
    { email: 'invalid' },
    { billing: { ...pt.billing, zipCode: 'NY' } },
  ])
    assert.throws(() => transaction({ ...pt, ...bad }));
});
test('Moedas e totais não se misturam nas confirmações', (t) => {
  const db = openOrders(':memory:');
  t.after(() => db.close());
  for (const c of Object.keys(markets)) {
    const { amount, currency } = market(c);
    const ref = randomUUID();
    db.reserve(ref, c);
    const data = {
      id: randomUUID(),
      amount,
      currency,
      method: 'credit_card',
      status: 'pending',
      correlation_id: ref,
    };
    assert.throws(() => db.attach(ref, { ...data, amount: amount - 1 }));
    db.attach(ref, data);
    const event = (status, extra) => ({
      id: randomUUID(),
      event: 'transaction',
      data: { ...data, status, event_type: 'transaction.' + status, ...extra },
    });
    assert.equal(db.receive(event('paid', { currency: 'BRL' })), 422);
    assert.equal(db.receive(event('captured')), 200);
    assert.equal(db.get(ref).status, 'captured');
    assert.equal(db.receive(event('chargedback')), 200);
    db.receive(event('paid'));
    assert.equal(db.get(ref).status, 'chargedback');
  }
});
test('A prévia não usa URLs de cobrança nem permite pagar', async (t) => {
  server.listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  t.after(() => server.close());
  const port = server.address().port;
  const request = async (path, data, origin = 'http://localhost:51793') => {
    const http = await import('node:http');
    return new Promise((resolve, reject) => {
      const r = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path,
          method: data ? 'POST' : 'GET',
          headers: { host: 'localhost:51793', origin, 'content-type': 'application/json' },
        },
        (res) => {
          let value = '';
          res.on('data', (chunk) => (value += chunk));
          res.on('end', () => resolve([res.statusCode, value]));
        },
      );
      r.on('error', reject);
      r.end(data && JSON.stringify(data));
    });
  };
  const page = (await request('/'))[1];
  assert.equal(page.match(/class="offer__checkout" href="#pagamento"/g).length, 2);
  assert.doesNotMatch(page, /pay\.hotmart\.com|checkout\.pagou\.ai/);
  const config = JSON.parse((await request('/api/config'))[1]);
  assert.equal(config.hotmart, undefined);
  assert.doesNotMatch(page, /more-methods/);
  assert.match(page, /<img id="country-flag" alt=""/);
  assert.match(page, /<fieldset id="billing" hidden disabled>/);
  for (const {country} of config.catalog) {
    const [status, svg] = await request('/assets/flag-' + country.toLowerCase() + '.svg');
    assert.equal(status, 200, country);
    assert.match(svg, /<svg /);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|onload=|href="[^#]/i);
  }
  const co = config.catalog.find((c) => c.country === 'CO');
  assert.equal(co.local.label, 'PSE');
  assert.doesNotMatch(page, /hotmart|other-checkout/i);
  assert.equal(config.catalog.find((c) => c.country === 'PT').local, null);
  assert.doesNotMatch(JSON.stringify(config), /hotmart|brands/i);
  for (const path of ['/checkout.js', '/local.js']) {
    const [code, source] = await request(path);
    assert.equal(code, 200);
    assert.doesNotMatch(source, /hotmart|other-checkout|other-frame/i);
  }
  for (const method of ['multibanco', 'mbway', 'paypal']) {
    const data = { ref: randomUUID(), country: 'PT', method };
    assert.equal((await request('/api/simular', data))[0], 400);
  }
  for (const name of new Set([
    'card',
    'cash',
    'bank',
    'wallet',
    'pse',
    'mercadopago',
    'webpay',
  ])) {
    const [status, svg] = await request('/assets/pay-' + name + '.svg');
    assert.equal(status, 200);
    assert.match(svg, /<svg /);
    assert.doesNotMatch(svg, /<script|<image|<foreignObject|onload=|href="[^#]/i);
  }
  const ref = randomUUID(),
    country = 'PT';
  await t.test('Apple Pay local usa a oferta portuguesa e não aceita cobrança nem dados da carteira', async () => {
    const data = { ref, country, method: 'apple_pay' };
    const [code, reply] = await request('/api/simular', data);
    assert.equal(code, 200);
    assert.deepEqual(JSON.parse(reply), { ...data, status: 'simulated', currency: 'EUR', amount: 1999 });
    assert.equal((await request('/api/simular', { ...data, token: 'test' }))[0], 400);
    assert.equal((await request('/api/pagar', data))[0], 400);
  });
  assert.equal((await request('/api/pagar', { ref, country }))[0], 404);
  assert.equal((await request('/api/simular', { ref }, 'https://example.org'))[0], 403);
  assert.equal((await request('/api/simular', { ref, country, amount: 1 }))[0], 404);
  assert.equal((await request('/api/simular', { ref, country: 'BR' }))[0], 400);
  assert.equal((await request('/server.mjs'))[0], 404);
  assert.deepEqual(JSON.parse((await request('/api/simular', { ref, country }))[1]), {
    status: 'simulated',
    country,
    currency: 'EUR',
    amount: 1999,
    ref,
  });
});

import { vouchers, instructions } from './vouchers.mjs';
test('Cada método local usa documento do país e dispensa cartão', () => {
  for (const [country, info] of Object.entries(vouchers)) {
    const input = {
      country,
      ref: randomUUID(),
      method: 'voucher',
      document: { number: 'DEMO0000', type: info.docs[0] },
      billing: { name: 'Alex' },
      email: 'demo@example.com',
    };
    const p = transaction(input);
    assert.equal(p.amount, market(country).amount);
    assert.equal(p.currency, market(country).currency);
    assert.equal(p.method, 'voucher');
    assert.ok(!('token' in p));
    assert.equal(p.buyer.address.country, country);
    assert.throws(() => transaction({ ...input, document: { number: 'DEMO0000', type: 'CPF' } }));
    assert.throws(() => transaction({ ...input, country: 'US' }));
    assert.throws(() => transaction({ ...input, token: 'pgct_test' }));
  }
  assert.deepEqual(instructions({ url: 'javascript:alert(1)' }, 'CL'), {});
  assert.deepEqual(instructions({ url: 'https://example.com', barcode: 'DEMO' }, 'MX'), {
    barcode: 'DEMO',
  });
  assert.deepEqual(instructions({ url: 'https://example.com/webpay' }, 'CL'), {
    url: 'https://example.com/webpay',
  });
});
