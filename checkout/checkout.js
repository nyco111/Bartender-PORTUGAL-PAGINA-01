import { closeAlternative, alternative, renderLocal, displayVoucher } from './local.js';
let local = false,
  checking = false,
  poll;
import { words } from './languages.js';

const $ = (q) => document.querySelector(q);
const dialog = $('#pagamento'),
  form = $('#dados'),
  pay = $('#dados .pagar'),
  statusBox = $('#estado');
const country = $('#country'),
  mail = $('#mail'),
  apple = $('#apple'),
  billing = $('#billing'),
  retry = $('#retry');
let config,
  market,
  t = words.pt,
  price,
  preview = false,
  live = false,
  busy = false,
  ready = false,
  valid = false;
let elements,
  sdk,
  cardVersion = 0,
  pending,
  orderKey,
  started = false;
const fields = ['name', 'phone', 'street', 'number', 'zipCode', 'city', 'state', 'neighborhood'];
const autocomplete = [
  'name',
  'tel',
  'address-line1',
  'address-line2',
  'postal-code',
  'address-level2',
  'address-level1',
  'address-level3',
];
const examples = {
  MX: ['Ciudad de México', 'Reforma', 'CDMX', '5500000000'],
  AR: ['Buenos Aires', 'Córdoba', 'Buenos Aires', '1100000000'],
  CL: ['Santiago', 'Alameda', 'Metropolitana', '900000000'],
  CO: ['Bogotá', 'Calle 1', 'Cundinamarca', '3000000000'],
  PE: ['Lima', 'Av. Central', 'Lima', '900000000'],
  UY: ['Montevideo', 'Florida', 'Montevideo', '90000000'],
  CR: ['San José', 'Calle 1', 'San José', '80000000'],
  PT: ['Lisboa', 'Rua das Flores', 'Lisboa', '910000000'],
  ES: ['Madrid', 'Calle Mayor', 'Madrid', '600000000'],
  FR: ['Paris', 'Rue des Fleurs', 'Île-de-France', '0600000000'],
  IT: ['Roma', 'Via Roma', 'Roma', '3200000000'],
  DE: ['Berlin', 'Blumenstraße', 'Berlin', '015000000000'],
  GB: ['London', 'High Street', 'London', '07700900000'],
  US: ['New York', 'Main St', 'NY', '2025550100'],
};
function remember(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {}
}
function read(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
const requested = new URLSearchParams(location.search);
const preferred = (requested.get('country') || requested.get('pais') || '')
  .trim()
  .toUpperCase()
  .replace(/^UK$/, 'GB');
const countryKey = 'kit-country';
const byCode = (code) => config.catalog.find((m) => m.country === code);
const format = (m) =>
  new Intl.NumberFormat(m.locale, {
    style: 'currency',
    currency: m.currency,
    minimumFractionDigits: m.currency === 'CLP' ? 0 : 2,
  });
function prices() {
  const fmt = format(market);
  price = fmt.format(market.amount / 100);
  const parts = fmt.formatToParts(market.amount / 100);
  const major = parts.findIndex((p) => p.type === 'integer');
  const end = parts.findLastIndex((p) => p.type === 'integer') + 1;
  const cents = parts.findIndex((p) => p.type === 'fraction');
  const join = (xs) => xs.map((x) => x.value).join('');
  const pieces = {
    prefix: market.currency + ' ' + join(parts.slice(0, major)),
    major: join(parts.slice(major, end)),
    minor: cents < 0 ? '' : join(parts.slice(end, cents + 1)),
    suffix: join(parts.slice(cents < 0 ? end : cents + 1)),
  };
  document.querySelectorAll('[data-offer-inline-price]').forEach((n) => (n.textContent = price));
  document.querySelectorAll('[data-offer-price]').forEach((n) => {
    for (const [k, v] of Object.entries(pieces))
      n.querySelector('[data-price-' + k + ']').textContent = v;
    n.classList.toggle('offer__price--long', pieces.major.length > 3);
    n.setAttribute('aria-label', market.currency + ' ' + price);
  });
  $('#iso').textContent = market.currency;
  $('#total').textContent = price;
  $('.market').classList.toggle('long-price', price.length > 8);
}
function renderFields() {
  const { dial, zip, postal, country: code } = market;
  const [city, street, state, phone] = examples[code];
  const samples = [
    'Alex Test',
    '+' + dial + ' ' + phone.replace(/^0/, ''),
    street,
    '12',
    zip,
    city,
    state,
    city,
  ];
  const labels = [...t.fields];
  if (market.local)
    labels[6] =
      { MX: 'Estado', CO: 'Departamento', PE: 'Departamento', UY: 'Departamento', CL: 'Región' }[code] ||
      'Provincia';
  if (code === 'US') labels.splice(4, 4, 'ZIP code', 'City', 'State', 'Neighborhood');
  const previous = $('#bill-name')?.value;
  $('.fields').replaceChildren(
    ...fields.map((key, i) => {
      const label = document.createElement('label'),
        input = document.createElement('input');
      label.textContent = labels[i];
      input.id = 'bill-' + key;
      input.name = key;
      input.type = key === 'phone' ? 'tel' : 'text';
      input.autocomplete = live ? 'billing ' + autocomplete[i] : 'off';
      input.maxLength = key === 'phone' ? 30 : 100;
      input.required = true;
      if (!live) input.value = samples[i];
      if (key === 'name' && previous) input.value = previous;
      if (key === 'phone') {
        input.placeholder = '+' + dial;
        input.pattern = String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[0-9 .\(\)\-]+`;
        input.title = t.phone;
      }
      if (key === 'zipCode') {
        input.pattern = postal.replaceAll('[A-Z]', '[a-zA-Z]');
        input.placeholder = input.title = zip;
        if (!['GB', 'PT', 'US', 'AR'].includes(code)) input.inputMode = 'numeric';
      }
      label.append(input);
      return label;
    }),
  );
}
let openOther;
function render(selected) {
  market = selected;
  local = Boolean(market.local && pending && read(orderKey + '-method') === 'voucher');
  t = words[market.locale.slice(0, 2)];
  country.value = market.country;
  const flag = $('#country-flag');
  flag.src = country.selectedOptions[0].dataset.flag;
  flag.hidden = false;
  country.options[country.options.length - 1].textContent =
    {
      pt: 'Outro país',
      es: 'Otro país',
      en: 'Other country',
      it: 'Altro paese',
      fr: 'Autre pays',
      de: 'Anderes Land',
    }[market.locale.slice(0, 2)] + ' · Hotmart';
  dialog.lang = market.locale;
  prices();
  const copy = {
    bundle: t.kit,
    kit: t.title,
    bonus: t.bonus,
    destination: t.where,
    ambiente: preview ? t.test : live ? t.note : t.sandbox,
    aviso: live ? 'Pagou.ai' : t.note + ' · ' + t.demoNote,
    voltar: t.back,
    retry: t.retry,
  };
  for (const [id, label] of Object.entries(copy)) $('#' + id).textContent = label;
  $('#sair').ariaLabel = t.close;
  country.ariaLabel = t.country;
  $('#billing legend').textContent = t.billing;
  $('#billing p').textContent = t.authHint;
  $('.cartao strong').textContent = t.card;
  $('.separador').textContent = t.or;
  $('#exemplo')
    .querySelectorAll('small')
    .forEach((n, i) => (n.textContent = t.labels[i]));
  openOther = alternative(market, config, mail, showMethod);
  renderLocal(market, preview, live, local);
  apple.ariaLabel = t.demoPay + ' · Apple Pay · ' + price;
  mail.placeholder = live ? 'email@…' : 'test@example.com';
  if (!live) {
    mail.autocomplete = 'off';
    mail.pattern = String.raw`[a-zA-Z0-9._+\-]+@example\.com`;
    if (!mail.value) mail.value = 'test@example.com';
  }
  $('.fields').replaceChildren();
  showMethod();
  statusBox.textContent = '';
  retry.hidden = true;
  state();
}
function showMethod() {
  $('#expresso').hidden = !preview || !!market.local;
  $('#exemplo').hidden = !preview || local;
  $('.cartao').hidden = preview || local || !$('#methods').hidden;
  billing.hidden = billing.disabled = true;
  $('#elemento').hidden = local;
  $('#local-payment').hidden = $('#local-payment').disabled = !local;
  $('#use-local').setAttribute('aria-pressed', String(local));
  $('#use-card').setAttribute('aria-pressed', String(!local));
}
function switchMethod(value) {
  if (busy || pending || (value && !market.local)) return;
  closeAlternative();
  if (value === local) {
    showMethod();
    return;
  }
  const from = $(value ? '#bill-name' : '#local-name'),
    to = $(value ? '#local-name' : '#bill-name');
  if (!preview && from?.value && to) to.value = from.value;
  local = value;
  showMethod();
  statusBox.textContent = '';
  retry.hidden = true;
  if (!preview && !local && !ready) {
    sdk = undefined;
    mount();
  }
  state();
}
$('#use-local').onclick = () => switchMethod(true);
$('#use-card').onclick = () => switchMethod(false);
function state() {
  country.disabled = busy;
  for (const field of form.querySelectorAll('input'))
    field.readOnly = busy || (preview && $('#local-payment').contains(field));
  for (const node of form.querySelectorAll('#methods button,#doc-type')) node.disabled = busy;
  pay.disabled = busy || (!local && (!ready || (!preview && !valid)));
  apple.disabled = busy || !preview || !ready || !!market.local;
  pay.textContent = busy ? t.wait : (preview ? t.demoPay : live ? t.pay : t.testPay) + ' · ' + price;
  if (!busy && !preview && !local && billing.disabled) pay.textContent = t.next + ' · ' + price;
  if (local && !busy)
    pay.textContent = (preview ? 'Simular' : live ? market.local.action : 'Probar') + ' · ' + price;
  form.setAttribute('aria-busy', String(busy));
}
function loadSDK() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(reject, 12000);
    script.src = 'https://js.pagou.ai/payments/v3.js';
    script.onload = () => {
      clearTimeout(timer);
      resolve(window.Pagou);
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject();
    };
    document.head.append(script);
  });
}
function unavailable() {
  ready = false;
  if (market) state();
  if (!$('#other-checkout').hidden) return;
  statusBox.textContent = t.error;
  retry.hidden = false;
  retry.textContent = t.retry;
}
async function mount() {
  const version = ++cardVersion;
  ready = valid = false;
  state();
  statusBox.textContent = t.wait;
  const target = $('#elemento');
  try {
    const Pagou = await (sdk ??= loadSDK());
    if (version !== cardVersion) return;
    Pagou.setEnvironment(config.mode);
    const options = { publicKey: config.publicKey, locale: market.locale };
    if (!elements) elements = Pagou.elements(options);
    else elements.update(options);
    const card = elements.create('card', {
      theme: 'default',
      locale: market.locale,
      telemetry: false,
      style: {
        base: { fontSize: '16px', color: '#302016', borderRadius: '9px', backgroundColor: '#ffffff' },
        focus: { borderColor: '#177a36' },
      },
    });
    card.on('ready', () => {
      if (version !== cardVersion) return;
      ready = true;
      if (!local) statusBox.textContent = '';
      state();
    });
    card.on('change', (event) => {
      if (version === cardVersion) {
        valid = event.valid;
        state();
      }
    });
    card.on('error', () => {
      if (!local && version === cardVersion && !ready) unavailable();
    });
    target.replaceChildren();
    card.mount('#elemento');
  } catch {
    if (!local && version === cardVersion) unavailable();
  }
}
function start() {
  if (started || !config || !market) return;
  started = true;
  if (pending) return verify();
  if (!preview) return mount();
  ready = true;
  state();
}
function choose(selected) {
  if (!selected || selected === market || busy) return;
  if (!preview) ready = false;
  render(selected);
  if (started && !preview) mount();
}
country.onchange = () => {
  if (busy) {
    country.value = market.country;
    return;
  }
  if (country.value === 'other') {
    country.value = market.country;
    openOther();
    return;
  }
  remember(countryKey, country.value);
  choose(byCode(country.value));
};
async function init() {
  const r = await fetch('/api/config', { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw Error();
  config = await r.json();
  preview = config.mode === 'preview';
  live = config.mode === 'production';
  orderKey = 'pagou-pending-' + config.mode;
  if (!preview) pending = read(orderKey);
  for (const m of config.catalog) {
    const name = new Intl.DisplayNames([m.locale], { type: 'region' }).of(m.country);
    const option = new Option(name, m.country);
    option.dataset.flag = '/assets/flag-' + m.country.toLowerCase() + '.svg';
    option.style.setProperty('--flag', 'url("' + option.dataset.flag + '")');
    country.add(option);
  }
  country.add(new Option('Hotmart', 'other'));
  const manual = byCode(read(countryKey));
  const pinned =
    (pending && byCode(read(orderKey + '-country'))) ||
    (!live && byCode(preferred)) ||
    manual ||
    byCode(config.detected);
  const region = new Intl.Locale(navigator.language).maximize().region;
  render(pinned || byCode(region) || config.catalog[0]);
  if (dialog.open) start();
  if (!pinned && !live) {
    // A geolocalização tardia nunca substitui uma escolha ou dados já introduzidos.
    try {
      const response = await fetch('https://api.country.is/', {
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(2000),
      });
      if (response.ok) {
        const geo = byCode((await response.json()).country);
        if (!read(countryKey) && !interacted && !pending) choose(geo);
      }
    } catch {}
  }
}
let interacted = false;
for (const event of ['pointerdown', 'keydown', 'input'])
  form.addEventListener(
    event,
    () => {
      interacted = true;
    },
    { once: true },
  );
function openPayment() {
  if (!dialog.open) dialog.showModal();
  resize();
  if (started && pending && local) verify();
  start();
}
function resize() {
  if (!dialog.open || !window.visualViewport) return;
  const { offsetTop, height } = visualViewport;
  dialog.style.setProperty('--vtop', offsetTop + 'px');
  dialog.style.setProperty('--vh', height + 'px');
  dialog.classList.toggle('short', height < 540);
  if (dialog.contains(document.activeElement) && document.activeElement.matches('input')) {
    document.activeElement.scrollIntoView({ block: 'nearest' });
  }
}
window.visualViewport?.addEventListener('resize', resize);
window.visualViewport?.addEventListener('scroll', resize);
function close() {
  if (dialog.classList.contains('leaving')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return dialog.close();
  dialog.classList.add('leaving');
  setTimeout(() => {
    dialog.close();
    dialog.classList.remove('leaving');
  }, 155);
}
$('#sair').onclick = close;
dialog.oncancel = (e) => {
  e.preventDefault();
  close();
};
document.querySelectorAll('a.offer__checkout').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    openPayment();
  }),
);
if (location.hash === '#pagamento') {
  document.querySelector('.offer__action').scrollIntoView({ block: 'center' });
  openPayment();
}
init().catch(unavailable);

async function post(path, data) {
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(23000),
  });
  if (!r.ok) throw Object.assign(Error(), { status: r.status });
  return r.json();
}
function result(title, detail) {
  $('#receipt').hidden = true;
  form.hidden = true;
  $('#resultado').hidden = false;
  $('#resultado h3').textContent = title;
  $('#resultado p').textContent = detail;
  statusBox.textContent = '';
  retry.hidden = true;
  dialog.scrollTop = 0;
  $('#resultado h3').focus({ preventScroll: true });
}
function clearPending() {
  pending = null;
  remember(orderKey, '');
  remember(orderKey + '-country', '');
}
function showReference(voucher) {
  const initial = $('#receipt').hidden;
  displayVoucher(market, price, preview, voucher || {});
  if (initial) {
    dialog.scrollTop = 0;
    $('#receipt h3').focus({ preventScroll: true });
  }
  statusBox.textContent = '';
  if (!preview && dialog.open)
    poll = setTimeout(() => {
      if (dialog.open && pending) verify();
    }, 12000);
}
$('#check-payment').onclick = () => {
  if (!preview) return verify();
  $('#receipt').hidden = true;
  form.hidden = false;
  busy = false;
  state();
  $('#use-local').focus({ preventScroll: true });
};
async function verify() {
  if (checking || !pending) return;
  checking = true;
  clearTimeout(poll);
  $('#check-payment').disabled = true;
  try {
    await checkStatus();
  } finally {
    checking = false;
    $('#check-payment').disabled = false;
  }
}
async function checkStatus() {
  retry.hidden = true;
  busy = true;
  state();
  statusBox.textContent = t.wait;
  try {
    const order = await post('estado', { ref: pending });
    if (order.country !== market.country) throw Error();
    const total = format({ ...market, currency: order.currency }).format(order.amount / 100);
    if (['paid', 'captured', 'refunded', 'partially_refunded', 'chargedback'].includes(order.status)) {
      clearPending();
      const paid = ['paid', 'captured'].includes(order.status);
      result(
        live ? (paid ? t.paid : t.reversed) : t.sandbox,
        total + ' · ' + (live ? t.note : t.demoNote),
      );
      return;
    }
    if (['failed', 'canceled', 'refused', 'declined', 'expired'].includes(order.status)) {
      clearPending();
      busy = false;
      $('#receipt').hidden = true;
      form.hidden = false;
      if (!local) await mount();
      else state();
      statusBox.textContent =
        local && order.status === 'expired'
          ? 'La referencia ha vencido. Puedes solicitar otra.'
          : t.declined;
      return;
    }
    if (local && order.method === 'voucher' && ['pending', 'processing'].includes(order.status))
      return showReference(order.voucher);
  } catch {}
  statusBox.textContent = t.pending;
  retry.hidden = false;
}
retry.onclick = () => (pending ? verify() : location.reload());
$('#voltar').onclick = () => {
  if (!preview) {
    dialog.close();
    return;
  }
  $('#resultado').hidden = true;
  form.hidden = false;
  busy = false;
  state();
};
form.onsubmit = async (event) => {
  event.preventDefault();
  if (busy || pay.disabled || pending || !$('#other-checkout').hidden) return;
  const wallet = event.submitter === apple;
  if (wallet && market.local) return;
  if (wallet && !preview) return;
  // O 3DS usa o comprador enviado na criação da transação. Ainda não há cobrança nesta etapa.
  if (!preview && !local && billing.disabled) {
    if (!billing.querySelector('input')) {
      renderFields();
      if (market.local && $('#local-name').value) $('#bill-name').value = $('#local-name').value;
    }
    billing.hidden = billing.disabled = false;
    state();
    billing.scrollIntoView({ block: 'nearest' });
    $('#bill-name').focus({ preventScroll: true });
    return;
  }
  const ref = crypto.randomUUID();
  const { amount, currency, country: code } = market;
  const buyerEmail = mail.value.trim();
  const details = Object.fromEntries(new FormData(form));
  busy = true;
  state();
  statusBox.textContent = '';
  try {
    if (preview) {
      const data = await post('simular', {
        ref,
        country: code,
        ...(local ? { method: 'voucher' } : {}),
      });
      if (data.status !== 'simulated' || data.amount !== amount || data.currency !== currency)
        throw Error();
      if (local) return showReference(data.voucher);
      return result(t.done, (wallet ? 'Apple Pay' : t.card) + ' · ' + price + ' · ' + t.demoNote);
    }
    const create = async (payload) => {
      if (pending) throw Error();
      sessionStorage.setItem(orderKey + '-country', code);
      sessionStorage.setItem(orderKey + '-method', local ? 'voucher' : 'credit_card');
      sessionStorage.setItem(orderKey, ref);
      pending = ref;
      try {
        return await post('pagar', {
          ref,
          country: code,
          email: buyerEmail,
          quote: currency + '-' + amount,
          ...payload,
        });
      } catch (err) {
        if ([400, 403, 412, 413, 422].includes(err.status)) clearPending();
        if (err.status === 412) retry.hidden = false;
        throw err;
      }
    };
    if (local) {
      const payment = await create({
        method: 'voucher',
        billing: { name: $('#local-name').value },
        document: { type: $('#doc-type').value, number: $('#doc-number').value },
      });
      if (['pending', 'processing'].includes(payment.status)) return showReference(payment.voucher);
    } else
      await elements.submit({ createTransaction: ({ token }) => create({ token, billing: details }) });
  } catch {}
  if (pending) return verify();
  busy = false;
  state();
  statusBox.textContent = t.error;
};
