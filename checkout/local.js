// Apenas marcas que já estejam disponíveis na oferta do vendedor.
const copy = {
  pt: [
    'Cartão',
    'Voltar',
    'Forma de pagamento',
    'Seleciona {name} na Hotmart para confirmar o pagamento e o total.',
    'Prévia sem cobrança.',
  ],
  es: [
    'Tarjeta',
    'Volver',
    'Forma de pago',
    'Selecciona {name} en Hotmart para confirmar el pago y el total.',
    'Simulación sin cargos.',
  ],
  de: [
    'Karte',
    'Zurück',
    'Zahlungsart',
    'Wähle {name} bei Hotmart und bestätige den Gesamtbetrag.',
    'Vorschau ohne Abbuchung.',
  ],
  it: [
    'Carta',
    'Indietro',
    'Metodo di pagamento',
    'Seleziona {name} su Hotmart per confermare il pagamento e il totale.',
    'Anteprima senza addebito.',
  ],
  fr: [
    'Carte',
    'Retour',
    'Moyen de paiement',
    'Sélectionnez {name} sur Hotmart et confirmez le montant.',
    'Aperçu sans débit.',
  ],
  en: [
    'Card',
    'Back',
    'Payment method',
    'Choose {name} on Hotmart to confirm your payment and total.',
    'Preview only. No charge.',
  ],
};
const brandNames = {
  paypal: 'PayPal',
  mbway: 'MB WAY',
  multibanco: 'Multibanco',
  efecty: 'Efecty',
  nequi: 'Nequi',
  addi: 'Addi',
  oxxo: 'OXXO',
};
const $ = (q) => document.querySelector(q);

export function closeAlternative() {
  $('#other-frame').replaceChildren();
  $('#pagamento').classList.remove('other-active', 'brand-preview');
  $('#other-checkout').hidden = true;
  $('#dados').hidden = false;
  for (const pill of document.querySelectorAll('#methods [data-brand]'))
    pill.setAttribute('aria-pressed', 'false');
}
export function alternative(m, config, email, restore) {
  closeAlternative();
  const [card, back, heading, info, demo] = copy[m.locale.slice(0, 2)];
  const group = $('#methods'),
    host = $('#other-frame'),
    panel = $('#other-checkout'),
    dialog = $('#pagamento');
  const brands = m.brands || [];
  const count = 1 + Number(!!m.local) + brands.length;
  group.hidden = count < 2;
  group.dataset.count = count;
  group.setAttribute('aria-label', heading);
  group.querySelectorAll('[data-brand]').forEach((el) => el.remove());
  $('#use-card span').textContent = card;
  $('#use-local').hidden = !m.local;
  $('#back-other').textContent = back;

  function open(brand, btn) {
    if (btn.disabled) return;
    closeAlternative();
    const name = brandNames[brand];
    const real = config.mode === 'production';
    for (const node of group.querySelectorAll('button'))
      node.setAttribute('aria-pressed', String(node === btn));
    $('#retry').hidden = true;
    $('#estado').textContent = '';
    $('#dados').hidden = real || !name;
    panel.hidden = false;
    $('#other-checkout strong').textContent = name ? name + ' · Hotmart' : 'Hotmart';
    $('#other-checkout p').textContent =
      (name ? info.replace('{name}', name) + ' ' : '') + (real ? '' : demo);
    $('#back-other').onclick = () => {
      closeAlternative();
      restore();
      btn.focus({ preventScroll: true });
    };
    dialog.scrollTop = 0;
    if (!real) {
      dialog.classList.add('brand-preview');
      if (!name) $('#back-other').focus({ preventScroll: true });
      return;
    }
    $('#back-other').focus({ preventScroll: true });
    const url = new URL(config.hotmart);
    if (url.origin !== 'https://pay.hotmart.com' || !url.searchParams.get('off')) return;
    if (email.value && email.validity.valid) url.searchParams.set('email', email.value.trim());
    const frame = document.createElement('iframe');
    frame.title = $('#other-checkout strong').textContent;
    frame.allow = 'payment https://pay.hotmart.com; clipboard-write https://pay.hotmart.com';
    frame.referrerPolicy = 'no-referrer';
    frame.src = url.href;
    dialog.classList.add('other-active');
    host.replaceChildren(frame);
  }
  for (const brand of brands) {
    const pill = document.createElement('button'),
      img = new Image();
    pill.type = 'button';
    pill.dataset.brand = brand;
    pill.setAttribute('aria-pressed', 'false');
    pill.setAttribute('aria-label', brandNames[brand]);
    img.alt = brandNames[brand];
    img.src = '/assets/pay-' + brand + '.svg';
    pill.append(img);
    pill.onclick = () => open(brand, pill);
    group.append(pill);
  }
  return () => open(null, $('#country'));
}
export function renderLocal(m, preview, live, selected) {
  const info = m.local;
  $('#local-payment').hidden = $('#local-payment').disabled = !selected;
  $('#use-local').setAttribute('aria-pressed', String(selected));
  $('#use-card').setAttribute('aria-pressed', String(!selected));
  if (!info) {
    $('#use-local img').removeAttribute('src');
    return;
  }
  const brand = { Webpay: 'webpay', PSE: 'pse', 'Mercado Pago': 'mercadopago' }[info.label];
  const img = $('#use-local img');
  img.src = '/assets/pay-' + (brand || info.icon) + '.svg';
  img.alt = brand ? info.label : '';
  $('#use-local').dataset.logo = brand || '';
  $('#use-local').setAttribute('aria-label', info.label);
  $('#use-local span').textContent = brand
    ? ''
    : info.label === 'Pago en efectivo'
      ? 'Efectivo'
      : info.label;
  $('#local-payment legend').textContent = info.label;
  $('#local-hint').textContent = info.hint;
  $('#doc-type').replaceChildren(...info.docs.map((d) => new Option(d, d)));
  const num = $('#doc-number'),
    name = $('#local-name');
  num.value = preview ? 'DEMO-0000' : '';
  num.readOnly = preview;
  name.value = live ? '' : 'Alex Test';
  name.readOnly = preview;
  if (!live) name.autocomplete = 'off';
}
export function displayVoucher(m, total, preview, voucher) {
  const receipt = $('#receipt'),
    steps = $('#receipt .steps');
  $('#dados').hidden = true;
  receipt.hidden = false;
  $('#receipt h3').textContent = preview
    ? 'Simulación · ' + m.local.label
    : m.local.label + ' · Pago pendiente';
  $('#receipt strong').textContent = m.currency + ' ' + total;
  const expired = voucher.expiration_date && Date.parse(voucher.expiration_date) <= Date.now();
  const items = [];
  function add(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    items.push(el);
    return el;
  }
  if (expired) add('p', 'La referencia ha vencido. Comprueba el estado antes de volver a pagar.');
  else {
    if (voucher.instructions) add('p', voucher.instructions);
    const codes = new Set();
    for (const key of ['barcode', 'digitable_line']) {
      const value = voucher[key];
      if (!value || codes.has(value)) continue;
      codes.add(value);
      const row = add('div', '');
      const label = document.createElement('span'),
        code = document.createElement('code'),
        copy = document.createElement('button');
      label.textContent = m.country === 'MX' && key === 'barcode' ? 'CLABE' : 'Referencia';
      code.textContent = value;
      copy.type = 'button';
      copy.textContent = 'Copiar';
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(value);
          copy.textContent = 'Copiado';
        } catch {
          const range = document.createRange();
          range.selectNodeContents(code);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          copy.textContent = 'Seleccionado';
        }
      };
      row.append(label, code, copy);
    }
    if (!preview && voucher.url) {
      const link = add(
        'a',
        'Continuar en ' + (m.country === 'CL' ? 'Webpay' : 'la página de pago') + ' ↗',
      );
      link.href = voucher.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    if (items.length === 0) add('p', 'Estamos preparando las instrucciones de pago…');
    if (Number.isFinite(Date.parse(voucher.expiration_date)))
      add('p', 'Vence el ' + new Date(voucher.expiration_date).toLocaleString(m.locale));
  }
  if (steps.innerHTML !== items.map((i) => i.outerHTML).join('')) steps.replaceChildren(...items);
  $('#receipt .delivery').textContent = preview
    ? 'Ejemplo sin valor. No transfieras dinero.'
    : 'Recibirás el kit por correo cuando se confirme el pago. No pagues dos veces.';
  $('#check-payment').textContent = preview
    ? 'Volver a los métodos de pago'
    : 'Consultar estado del pago';
}
