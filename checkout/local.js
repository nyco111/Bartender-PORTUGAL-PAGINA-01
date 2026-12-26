// Rotas adicionais da mesma oferta. O fornecedor apresenta os meios elegíveis para cada comprador.
const labels = {
  pt: [
    'Mais formas de pagamento',
    'Voltar',
    'A Hotmart confirma os métodos disponíveis e o total final para o teu país.',
    'Na prévia, o pagamento real está desativado.',
  ],
  es: [
    'Más formas de pago',
    'Volver',
    'Hotmart confirma los métodos disponibles y el importe final para tu país.',
    'Los pagos reales están desactivados en esta demostración.',
  ],
  de: [
    'Weitere Zahlungsarten',
    'Zurück',
    'Hotmart zeigt die verfügbaren Zahlungsarten und den Endbetrag für dein Land.',
    'Zahlungen sind in der Vorschau deaktiviert.',
  ],
  it: [
    'Altri metodi di pagamento',
    'Indietro',
    'Hotmart conferma le modalità disponibili e il totale per il tuo paese.',
    'Pagamenti disattivati in questa anteprima.',
  ],
  fr: [
    'Autres moyens de paiement',
    'Retour',
    'Hotmart indique les options disponibles et le total pour votre pays.',
    'Les paiements sont désactivés dans cet aperçu.',
  ],
  en: [
    'More payment options',
    'Back',
    'Hotmart confirms available methods and the final total for your country.',
    'Real payments are disabled in this preview.',
  ],
};
const $ = (q) => document.querySelector(q);
export function alternative(locale, config, email) {
  const [label, back, info, disabled] = labels[locale.slice(0, 2)];
  const btn = $('#more-methods'),
    panel = $('#other-checkout'),
    host = $('#other-frame'),
    dialog = $('#pagamento');
  btn.hidden = false;
  $('#more-methods span').textContent = label;
  $('#back-other').textContent = back;
  btn.onclick = () => {
    if (btn.disabled) return;
    $('#dados').hidden = true;
    $('#retry').hidden = true;
    $('#estado').textContent = '';
    panel.hidden = false;
    $('#other-checkout p').textContent = info + (config.mode === 'production' ? '' : ' ' + disabled);
    dialog.scrollTop = 0;
    $('#back-other').focus({ preventScroll: true });
    if (config.mode !== 'production') return;
    const url = new URL(config.hotmart);
    if (url.origin !== 'https://pay.hotmart.com' || !url.searchParams.get('off')) return;
    if (email.value && email.validity.valid) url.searchParams.set('email', email.value.trim());
    const iframe = document.createElement('iframe');
    iframe.title = label + ' · Hotmart';
    iframe.allow = 'payment https://pay.hotmart.com; clipboard-write https://pay.hotmart.com';
    iframe.referrerPolicy = 'no-referrer';
    iframe.src = url.href;
    dialog.classList.add('other-active');
    host.replaceChildren(iframe);
  };
  $('#back-other').onclick = () => {
    host.replaceChildren();
    dialog.classList.remove('other-active');
    panel.hidden = true;
    $('#dados').hidden = false;
    btn.focus({ preventScroll: true });
  };
}

const icons = {
  bank: 'M2 9 12 3l10 6H2Zm1 11h18M6 12v5m6-5v5m6-5v5',
  cash: 'M2 5h20v14H2zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M5 12h.2m13.6 0h.2',
  wallet: 'M20 8H5a2 2 0 1 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8m1 4h-6v4h6z',
};
export function renderLocal(m, preview, live, selected) {
  const info = m.local;
  $('#methods').hidden = !info;
  $('#local-payment').hidden = $('#local-payment').disabled = !selected;
  $('#use-local').setAttribute('aria-pressed', String(selected));
  $('#use-card').setAttribute('aria-pressed', String(!selected));
  if (!info) return;
  $('#method-symbol').setAttribute('d', icons[info.icon]);
  $('#use-local span').textContent = info.label;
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
