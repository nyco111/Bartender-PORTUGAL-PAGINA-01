const $ = (q) => document.querySelector(q);
export function renderLocal(m, preview, live, selected) {
  const info = m.local;
  $('#methods').hidden = !info;
  $('#methods').setAttribute('aria-label', 'Forma de pago');
  $('#use-card span').textContent = 'Tarjeta';
  $('#use-local').hidden = !info;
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
