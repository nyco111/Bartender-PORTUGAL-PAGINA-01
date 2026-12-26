import { vouchers, option, instructions, demoVoucher } from './vouchers.mjs';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { markets, market, transaction } from './markets.mjs';
import { authenticate, checkPayment, openOrders } from './orders.mjs';

const file = (name) => new URL(name, import.meta.url);
const store = file('../');
const env = process.env;
const mode =
  env.CHECKOUT_MODE || (env.PAGOU_SANDBOX_PUBLIC_KEY || env.PAGOU_SANDBOX_TOKEN ? 'sandbox' : 'preview');
const live = mode === 'production',
  preview = mode === 'preview';
const prefix = live ? 'PAGOU_LIVE_' : 'PAGOU_SANDBOX_';
const key = (name) => (preview ? '' : env[prefix + name]);
const publicKey = key('PUBLIC_KEY'),
  secret = key('TOKEN'),
  webhookKey = key('WEBHOOK_TOKEN');
const port = Number(env.CHECKOUT_PORT || 51793);
const origin = live ? env.CHECKOUT_ORIGIN : 'http://localhost:' + port;
const enabled = live
  ? (env.PAGOU_LIVE_COUNTRIES || '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
  : Object.keys(markets);
const regional = live
  ? (env.PAGOU_VOUCHER_COUNTRIES || '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
  : Object.keys(vouchers);
if (regional.some((c) => !enabled.includes(c) || !Object.hasOwn(vouchers, c)))
  throw Error('Mercado de pagamento local inválido');
const brandLists = {
  CO: ['efecty', 'nequi', 'addi'],
  MX: ['oxxo', 'paypal'],
  PT: ['multibanco', 'mbway', 'paypal'],
  DE: ['paypal'],
  IT: ['paypal'],
  FR: ['paypal'],
  ES: ['paypal'],
  GB: ['paypal'],
  US: ['paypal'],
  PE: ['paypal'],
  CL: ['paypal'],
  UY: ['paypal'],
  CR: ['paypal'],
  AR: ['paypal'],
};
const activeBrands = new Set(
  (env.HOTMART_METHODS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
);
for (const key of activeBrands) {
  const [country, name] = key.split(':');
  if (!brandLists[country]?.includes(name) || key !== country + ':' + name)
    throw Error('Método Hotmart desconhecido');
}
const catalog = enabled.map((c) => ({
  ...market(c),
  local: option(c, regional, preview ? { PAGOU_CO_ROUTE: 'pse', PAGOU_AR_ROUTE: 'mercadopago' } : env),
  brands: brandLists[c].filter((name) => preview || (live && activeBrands.has(c + ':' + name))),
}));
const instructionsCache = new Map();
function cacheInstructions(ref, order, payment) {
  if (!order || order.method !== 'voucher') return {};
  if (!['pending', 'processing'].includes(payment.status)) {
    instructionsCache.delete(ref);
    return {};
  }
  const old = instructionsCache.get(ref);
  const voucher = {
    ...(old?.until > Date.now() ? old.payload : {}),
    ...instructions(payment.voucher, order.country),
  };
  if (Object.keys(voucher).length) {
    if (instructionsCache.size >= 1000) instructionsCache.delete(instructionsCache.keys().next().value);
    instructionsCache.set(ref, { payload: voucher, until: Date.now() + 900000 });
  }
  return { voucher };
}
const gateway = live
  ? 'https://api.pagou.ai/v2/transactions'
  : 'https://api.sandbox.pagou.ai/v2/transactions';
if (!['preview', 'sandbox', 'production'].includes(mode)) throw Error('Modo inválido');
if (
  !preview &&
  (!publicKey?.startsWith(live ? 'pk_live_' : 'pk_test_') ||
    !secret ||
    /^pk_/.test(secret) ||
    (!live && /^sk_live/.test(secret)))
)
  throw Error('Credenciais incompatíveis');
if (
  live &&
  (!enabled.length ||
    !webhookKey ||
    !origin?.startsWith('https://') ||
    new URL(origin).origin !== origin ||
    !env.CHECKOUT_DB ||
    !env.KIT_DELIVERY_URL?.startsWith('https://') ||
    !env.KIT_DELIVERY_TOKEN ||
    !env.KIT_SUPPORT_URL?.startsWith('https://') ||
    new URL(env.KIT_SUPPORT_URL).href !== env.KIT_SUPPORT_URL)
)
  throw Error(
    'Produção exige HTTPS, mercados confirmados, base persistente, webhook, entrega e suporte.',
  );
const accounts = preview
  ? null
  : openOrders(live ? env.CHECKOUT_DB : fileURLToPath(file('pedidos-sandbox.sqlite')));
const source = readFileSync(new URL('index.html', store), 'utf8');
const start = source.indexOf('  <dialog id="pagamento"');
if (start < 0) throw Error('Estrutura da página alterada');
const page =
  source
    .slice(0, start)
    .replace(/<style>\s*html:has\(#pagamento\[open\]\)[\s\S]*?<\/style>/, '')
    .replace(/<a class="offer__checkout"[^>]*>/g, '<a class="offer__checkout" href="#pagamento">')
    .replace(
      /function apresentarPrecos\(\)[\s\S]*?function iniciarCarrosseis/,
      'function iniciarCarrosseis',
    )
    .replace('apresentarPrecos(); ', '')
    .replace(
      /Acede ao <a href="https:\/\/refund\.hotmart\.com\/">.*?<\/a>.*?<\/p>/g,
      live
        ? '<a href="' +
            env.KIT_SUPPORT_URL +
            '">Contacta o apoio ao cliente</a> com a referência da compra.</p>'
        : 'Prévia sem cobranças.</p>',
    )
    .replace('na Hotmart', 'pelo método escolhido')
    .replace('da Hotmart', 'do pagamento')
    .replace('a Hotmart envia', 'enviamos')
    .replace(
      'Pagamento processado pela Hotmart.',
      live
        ? 'Pagamento processado pela Pagou.ai ou pela Hotmart, consoante a opção escolhida.'
        : 'Pré-visualização sem cobranças.',
    )
    .replace('</head>', '<link rel="stylesheet" href="/checkout.css"></head>') +
  readFileSync(file('checkout.html'), 'utf8');
if (/pay\.hotmart\.com|apresentarPrecos\(/.test(page)) throw Error('A página mudou');
const hotmart = source
  .match(/<a class="offer__checkout" href="(https:\/\/pay\.hotmart\.com\/[^"]+)"/)?.[1]
  ?.replaceAll('&amp;', '&');
if (!hotmart) throw Error('Oferta Hotmart em falta');
const types = {
  avif: 'image/avif',
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  ico: 'image/x-icon',
  css: 'text/css',
  js: 'text/javascript',
};

async function provider(id, order, body) {
  const res = await fetch(gateway + (id ? '/' + encodeURIComponent(id) : ''), {
    method: body ? 'POST' : 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(18000),
    headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw Object.assign(Error('HTTP ' + res.status), { http: res.status });
  const { data } = await res.json();
  checkPayment(data, id, order);
  if (body && data.external_ref && data.external_ref !== body.external_ref)
    throw Error('Referência inválida');
  return data;
}

// O serviço de entrega tem de aceitar a mesma chave sem repetir o envio.
async function deliver(event) {
  const ref = event.data.correlation_id,
    order = accounts.get(ref);
  if (
    !order ||
    order.delivered === order.status ||
    order.status !== event.data.status ||
    !['paid', 'captured', 'refunded', 'partially_refunded', 'chargedback'].includes(order.status)
  )
    return;
  const email = event.data.customer?.email;
  if (['paid', 'captured'].includes(order.status) && !email) throw Error('Sem destinatário');
  const current = await provider(order.id, order);
  const action = (status) => (['paid', 'captured'].includes(status) ? 'grant' : status);
  if (action(current.status) !== action(order.status)) throw Error('Pedido em reconciliação');
  const res = await fetch(env.KIT_DELIVERY_URL, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
    headers: {
      Authorization: 'Bearer ' + env.KIT_DELIVERY_TOKEN,
      'Content-Type': 'application/json',
      'Idempotency-Key': ref + '-' + action(current.status),
    },
    body: JSON.stringify({
      ref,
      action: action(current.status),
      sku: 'KIT-PT-312',
      country: order.country,
      email,
    }),
  });
  if (!res.ok) throw Error('Entrega pendente');
  accounts.delivered(ref, order.status);
}
async function serve(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  function send(code, data, type = 'application/json') {
    res.writeHead(code, { 'Content-Type': type + (type.startsWith('text/') ? '; charset=utf-8' : '') });
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  }
  if (req.headers.host !== new URL(origin).host) return send(403, {});
  const route = new URL(req.url, origin).pathname;
  // Em produção o proxy TLS substitui este cabeçalho pela geolocalização do visitante.
  const detected = live ? req.headers['x-checkout-country'] : '';
  if (req.method === 'GET') {
    if (route === '/')
      return send(200, live && !enabled.includes(detected) ? source : page, 'text/html');
    if (route === '/api/config')
      return send(200, { mode, publicKey, catalog, detected, ...(live ? { hotmart } : {}) });
    if (/^\/(assets\/[\w.-]+|favicon\.ico|checkout\.(js|css)|(?:languages|local)\.js)$/.test(route)) {
      const type = types[route.split('.').pop()];
      if (type)
        try {
          return send(
            200,
            readFileSync(
              new URL(
                route.slice(1),
                /^\/(checkout\.|languages\.|local\.)/.test(route) ? file('./') : store,
              ),
            ),
            type,
          );
        } catch {}
    }
    return send(404, {});
  }
  if (route === '/webhooks/pagou' && req.method === 'POST' && webhookKey) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 262144) return send(413, {});
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks);
    if (!authenticate(raw, req.headers, webhookKey)) return send(401, {});
    let event;
    try {
      event = JSON.parse(raw.toString('utf8'));
    } catch {
      return send(400, {});
    }
    if (!event) return send(400, {});
    // Um webhook assinado pode chegar antes da resposta do POST (ou após um timeout).
    if (event.event === 'transaction' && typeof event.data?.correlation_id === 'string') {
      const { data } = event,
        order = accounts.get(data.correlation_id);
      if (order && !order.id) {
        try {
          checkPayment(data, null, order);
        } catch {
          return send(422, {});
        }
        const confirmed = await provider(data.id, order);
        if (!accounts.get(data.correlation_id).id) accounts.attach(data.correlation_id, confirmed);
      }
    }
    const status = accounts.receive(event);
    if (status === 200 && event.event === 'transaction') {
      const ref = event.data.correlation_id,
        order = accounts.get(ref);
      if (order?.status === event.data.status) cacheInstructions(ref, order, event.data);
    }
    if (
      live &&
      status === 200 &&
      event.event === 'transaction' &&
      accounts.get(event.data.correlation_id)
    )
      await deliver(event);
    return send(status, { received: status === 200 });
  }
  if (
    req.method !== 'POST' ||
    req.headers.origin !== origin ||
    req.headers['content-type'] !== 'application/json'
  )
    return send(403, {});
  const bytes = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) return send(413, {});
    bytes.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(bytes).toString());
  } catch {
    return send(400, {});
  }
  if (typeof body?.ref !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(body.ref))
    return send(400, {});
  const { ref, country } = body;
  if (route === '/api/estado' && !preview) {
    const order = accounts.get(ref);
    if (!order?.id) return send(404, {});
    const current = await provider(order.id, order);
    const reversed = ['refunded', 'partially_refunded', 'chargedback'].includes(order.status);
    return send(200, {
      status: reversed ? order.status : current.status,
      country: order.country,
      currency: order.currency,
      amount: order.amount,
      method: order.method,
      ...cacheInstructions(ref, order, current),
    });
  }
  if (!enabled.includes(country) || (live && !enabled.includes(detected))) return send(400, {});
  const method = body.method === undefined ? 'credit_card' : body.method;
  if (method !== 'credit_card' && (method !== 'voucher' || !regional.includes(country)))
    return send(400, {});
  const offer = { ...market(country), method };
  if (route === '/api/simular' && preview && method === 'voucher' && Object.keys(body).length === 3)
    return send(200, {
      status: 'simulated',
      method,
      country,
      currency: offer.currency,
      amount: offer.amount,
      ref,
      voucher: demoVoucher(country),
    });
  if (route === '/api/simular' && preview && Object.keys(body).length === 2)
    return send(200, {
      status: 'simulated',
      country,
      currency: offer.currency,
      amount: offer.amount,
      ref,
    });
  if (preview || route !== '/api/pagar') return send(404, {});
  if (
    Object.keys(body).some(
      (k) => !['token', 'country', 'email', 'ref', 'billing', 'quote', 'method', 'document'].includes(k),
    )
  )
    return send(400, {});
  if (body.quote !== offer.currency + '-' + offer.amount) return send(412, {});
  let payload;
  try {
    payload = transaction(body, live);
  } catch {
    return send(400, {});
  }
  if (!accounts.reserve(ref, country, method)) return send(409, {});
  let payment;
  try {
    payment = await provider(null, offer, payload);
  } catch (error) {
    if ([400, 401, 403, 422].includes(error.http)) return send(422, {});
    throw error;
  }
  const known = accounts.get(ref).id;
  if (!known) accounts.attach(ref, payment);
  else if (known !== payment.id) throw Error('Pedido incompatível');
  if (method === 'voucher')
    return send(200, { method, status: payment.status, ...cacheInstructions(ref, offer, payment) });
  send(200, { id: payment.id, status: payment.status, next_action: payment.next_action });
}
export const server = http.createServer((req, res) =>
  serve(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end('{"error":"pending"}');
  }),
);
if (process.argv[1] === fileURLToPath(import.meta.url))
  server.listen(port, '127.0.0.1', () => console.log(origin + '/#pagamento', mode));
