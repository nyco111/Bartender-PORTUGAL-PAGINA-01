import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHmac } from 'node:crypto';
import { request } from 'node:http';

// Testa o contrato do servidor sem contactar a Pagou.ai ou um comprador.
test('Pagamento internacional, recuperação, entrega e reembolso com serviços isolados', async (t) => {
  const origin = 'https://shop.example.com';
  const hook = randomUUID();
  Object.assign(process.env, {
    CHECKOUT_MODE: 'production',
    CHECKOUT_ORIGIN: origin,
    CHECKOUT_DB: ':memory:',
    PAGOU_LIVE_COUNTRIES: 'PT,US,GB,MX,CL',
    PAGOU_VOUCHER_COUNTRIES: 'MX',
    PAGOU_LIVE_PUBLIC_KEY: 'pk_live_example',
    PAGOU_LIVE_TOKEN: randomUUID(),
    PAGOU_LIVE_WEBHOOK_TOKEN: hook,
    KIT_DELIVERY_URL: 'https://kit.example.com/grant',
    KIT_DELIVERY_TOKEN: randomUUID(),
    KIT_SUPPORT_URL: 'https://kit.example.com/support',
  });
  const transactions = new Map(),
    deliveries = [];
  let missing = false,
    reject = false;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url === process.env.KIT_DELIVERY_URL) {
      assert.equal(opts.headers.Authorization, 'Bearer ' + process.env.KIT_DELIVERY_TOKEN);
      deliveries.push(JSON.parse(opts.body));
      return new Response('ok');
    }
    assert.ok(url.startsWith('https://api.pagou.ai/v2/transactions'));
    assert.equal(opts.headers.Authorization, 'Bearer ' + process.env.PAGOU_LIVE_TOKEN);
    if (opts.method === 'GET') return Response.json({ data: transactions.get(url.split('/').pop()) });
    if (reject) return new Response('', { status: 422 });
    const input = JSON.parse(opts.body);
    if (input.method === 'voucher') {
      assert.equal(input.buyer.address.country, 'MX');
      assert.equal(input.buyer.document.type, 'CURP');
      assert.equal(input.currency, 'MXN');
      assert.equal(input.amount, 37200);
      assert.equal(input.token, undefined);
      const data = {
        id: randomUUID(),
        method: 'voucher',
        amount: 3800,
        base_amount: 37200,
        currency: 'MXN',
        status: 'pending',
        correlation_id: input.external_ref,
        customer: { email: input.buyer.email },
      };
      transactions.set(data.id, data);
      return Response.json({ data });
    }
    const pt = input.buyer.address.country === 'PT';
    assert.equal(input.buyer.address.country, pt ? 'PT' : 'US');
    assert.equal(input.amount, pt ? 1999 : 1799);
    assert.equal(input.currency, pt ? 'EUR' : 'USD');
    assert.equal(input.token, 'pgct_example');
    const data = {
      id: randomUUID(),
      method: input.method,
      amount: input.amount,
      currency: input.currency,
      status: 'three_ds_required',
      next_action: { type: 'three_ds_challenge' },
      correlation_id: input.external_ref,
      customer: { email: input.buyer.email },
    };
    transactions.set(data.id, data);
    if (missing) throw Error('Timeout');
    return Response.json({ data });
  });
  const { server } = await import('./server.mjs');
  server.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const query = (path, data, code = 'US', headers = {}) =>
    new Promise((resolve, reject) => {
      const r = request(
        {
          host: '127.0.0.1',
          port: server.address().port,
          path,
          method: data ? 'POST' : 'GET',
          headers: {
            host: 'shop.example.com',
            origin,
            'x-checkout-country': code,
            'content-type': 'application/json',
            ...headers,
          },
        },
        (res) => {
          let output = '';
          res.on('data', (chunk) => (output += chunk));
          res.on('end', () => resolve({ code: res.statusCode, output }));
        },
      );
      r.on('error', reject);
      r.end(data && JSON.stringify(data));
    });
  const notify = async (data, status) => {
    data.status = status;
    const body = {
      id: randomUUID(),
      event: 'transaction',
      data: { ...data, event_type: 'transaction.' + status },
    };
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac('sha256', hook)
      .update(ts + '.' + JSON.stringify(body))
      .digest('hex');
    return query('/webhooks/pagou', body, '', {
      'x-pagou-timestamp': ts,
      'x-pagou-signature': 'sha256=' + sig,
    });
  };
  for (const code of ['ES', '']) {
    const unavailable = await query('/', null, code);
    assert.equal(unavailable.code, 403);
    assert.doesNotMatch(unavailable.output, /hotmart|offer__checkout/i);
  }
  assert.doesNotMatch((await query('/')).output, /pay\.hotmart\.com|refund\.hotmart\.com/);
  const config = (await query('/api/config')).output;
  assert.equal(config.includes(process.env.PAGOU_LIVE_TOKEN), false);
  const parsed = JSON.parse(config);
  assert.equal(parsed.catalog.find((c) => c.country === 'CL').local, null);
  assert.equal(parsed.catalog.find((c) => c.country === 'MX').local.label, 'SPEI');
  assert.doesNotMatch(config, /hotmart|brands/i);
  const ref = randomUUID(),
    body = {
      ref,
      country: 'US',
      token: 'pgct_example',
      quote: 'USD-1799',
      email: 'test@example.com',
      billing: {
        name: 'Example',
        phone: '2025550100',
        street: 'Example',
        neighborhood: 'Central',
        number: '12',
        zipCode: '10001',
        city: 'New York',
        state: 'NY',
      },
    };
  const create = (data) => query('/api/pagar', data);
  assert.equal((await create({ ...body, amount: 1 })).code, 400);
  assert.equal((await create({ ...body, country: 'BR' })).code, 400);
  assert.equal((await create({ ...body, quote: 'USD-1000' })).code, 412);
  assert.equal((await query('/api/pagar', body, 'FR')).code, 400);
  assert.equal((await query('/api/simular', { country: 'US', ref })).code, 404);
  assert.equal((await query('/webhooks/pagou', {})).code, 401);
  const payment = JSON.parse((await create(body)).output);
  assert.equal(payment.next_action.type, 'three_ds_challenge');
  assert.deepEqual(Object.keys(payment), ['id', 'status', 'next_action']);
  assert.equal((await create(body)).code, 409);
  const tx = transactions.get(payment.id);
  assert.equal((await notify(tx, 'paid')).code, 200);
  assert.equal((await notify(tx, 'paid')).code, 200);
  assert.equal((await notify(tx, 'refunded')).code, 200);
  assert.equal((await notify(tx, 'paid')).code, 200);
  assert.deepEqual(
    deliveries.map((d) => d.action),
    ['grant', 'refunded'],
  );
  assert.equal(JSON.parse((await query('/api/estado', { ref })).output).status, 'refunded');
  reject = true;
  assert.equal((await create({ ...body, ref: randomUUID() })).code, 422);
  reject = false;
  missing = true;
  const next = { ...body, ref: randomUUID() };
  assert.equal((await create(next)).code, 502);
  assert.equal((await create(next)).code, 409);
  const late = [...transactions.values()].at(-1);
  assert.equal((await notify(late, 'captured')).code, 200);
  assert.equal(deliveries.length, 3);
  assert.equal(JSON.parse((await query('/api/estado', { ref: next.ref })).output).status, 'captured');
  missing = false;
  const mx = {
    country: 'MX',
    ref: randomUUID(),
    method: 'voucher',
    quote: 'MXN-37200',
    billing: { name: 'Test' },
    email: 'test@example.com',
    document: { type: 'CURP', number: 'DEMO0001' },
  };
  assert.equal((await create({ ...mx, method: 'oxxo' })).code, 400);
  assert.equal((await create({ ...mx, country: 'CL', quote: 'CLP-1939400' })).code, 400);
  assert.equal((await create({ ...mx, token: 'pgct_example' })).code, 400);
  const voucher = await create(mx);
  assert.equal(voucher.code, 200);
  assert.equal(JSON.parse(voucher.output).status, 'pending');
  assert.equal((await create(mx)).code, 409);
  const ticket = [...transactions.values()].at(-1);
  assert.equal((await notify({ ...ticket, base_amount: 1 }, 'paid')).code, 422);
  assert.equal(
    (
      await notify(
        { ...ticket, voucher: { barcode: 'CLABE-DEMO', url: 'https://example.com' } },
        'pending',
      )
    ).code,
    200,
  );
  const saved = JSON.parse((await query('/api/estado', { ref: mx.ref })).output);
  assert.equal(saved.amount, 37200);
  assert.deepEqual(saved.voucher, { barcode: 'CLABE-DEMO' });
  assert.equal(deliveries.length, 3);
  assert.equal((await notify(ticket, 'paid')).code, 200);
  assert.equal((await notify(ticket, 'paid')).code, 200);
  assert.equal(deliveries.length, 4);
  assert.equal(deliveries[3].country, 'MX');
  assert.equal(deliveries[3].action, 'grant');
  await t.test('Portugal · cartão direto em EUR com processador simulado', async () => {
    const pt = {
      ...body, country: 'PT', quote: 'EUR-1999', ref: randomUUID(),
      billing: {
        ...body.billing, phone: '910000000', zipCode: '1000-001', city: 'Lisboa', state: 'Lisboa',
      },
    };
    assert.doesNotMatch((await query('/', null, 'PT')).output, /hotmart|other-checkout/i);
    for (const method of ['multibanco', 'mbway', 'paypal', 'apple_pay', 'voucher'])
      assert.equal((await query('/api/pagar', { ...pt, method }, 'PT')).code, 400);
    const response = await query('/api/pagar', pt, 'PT');
    assert.equal(response.code, 200);
    const order = transactions.get(JSON.parse(response.output).id);
    assert.equal(order.status, 'three_ds_required');
    assert.equal(order.currency, 'EUR');
    assert.equal(order.amount, 1999);
    assert.equal(deliveries.length, 4);
    assert.equal((await notify(order, 'paid')).code, 200);
    assert.equal((await notify(order, 'paid')).code, 200);
    assert.equal(deliveries.length, 5);
    assert.equal(deliveries[4].country, 'PT');
    assert.equal(deliveries[4].action, 'grant');
  });
});
