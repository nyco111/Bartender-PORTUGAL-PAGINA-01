// Prévia local com oferta real. Só a Hotmart recolhe os dados de pagamento.
(() => {
  const dialog = document.querySelector('#pagamento');
  const find = selector => dialog.querySelector(selector);
  const form = find('#kit-intro');
  const email = find('#kit-email');
  const payment = find('#kit-payment');
  const host = find('#hotmart-host');
  const loading = find('.loading');
  const status = find('[role=status]');
  const retry = find('.retry');
  const scroll = find('.kit-scroll');
  let sdk, timer, attempt = 0;

  function loadSDK() {
    if (window.checkoutElements) return Promise.resolve(window.checkoutElements);
    if (!sdk) sdk = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.hotmart.com/lib/hotmart-checkout-elements.js';
      script.onload = () => window.checkoutElements ? resolve(window.checkoutElements) : reject();
      script.onerror = () => reject();
      document.head.append(script);
    }).catch(() => { sdk = null; throw new Error('Hotmart indisponível'); });
    return sdk;
  }

  function resetPayment() {
    attempt++;
    clearTimeout(timer);
    host.replaceChildren();
    host.inert = true;
    payment.hidden = true;
    form.hidden = false;
    dialog.classList.remove('paying');
    dialog.setAttribute('aria-labelledby', 'kit-title');
    scroll.scrollTop = 0;
  }

  async function mountPayment() {
    const id = ++attempt;
    clearTimeout(timer);
    email.blur();
    host.replaceChildren();
    dialog.classList.add('paying');
    dialog.setAttribute('aria-labelledby', 'payment-title');
    form.hidden = true;
    payment.hidden = loading.hidden = false;
    retry.hidden = host.inert = true;
    status.textContent = 'A preparar o pagamento na Hotmart…';
    scroll.scrollTop = 0;
    status.focus({ preventScroll: true });

    function failed() {
      if (attempt !== id || !host.inert) return;
      clearTimeout(timer);
      status.textContent = 'Não foi possível carregar o pagamento. Verifica a ligação e tenta novamente.';
      retry.hidden = false;
    }
    function ready() {
      if (attempt !== id || !host.inert) return;
      clearTimeout(timer);
      loading.hidden = true;
      host.inert = false;
      scroll.scrollTop = 0;
    }
    timer = setTimeout(failed, 18000);
    try {
      const elements = await loadSDK();
      if (attempt !== id) return;
      const address = email.value.trim();
      const checkout = elements.init('inlineCheckout', {
        offer: 'w3xa0gbq',
        countryIsoCode: 'PT',
        locale: 'pt-PT',
        prefilledInfo: address ? { email: address } : {},
        visibilityOptions: { hideCouponOption: '1' },
        onLoad: ready,
        onLoadDataError: failed
      });
      checkout.mount('#hotmart-host');
      const frame = host.querySelector('iframe');
      if (!frame) return failed();
      frame.title = 'Pagamento seguro na Hotmart';
      frame.addEventListener('error', failed, { once: true });
    } catch { failed(); }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    mountPayment();
  });
  retry.addEventListener('click', mountPayment);
  find('.edit').addEventListener('click', () => {
    resetPayment();
    email.focus({ preventScroll: true });
  });

  function resize() {
    if (!dialog.open) return;
    const viewport = window.visualViewport;
    dialog.style.setProperty('--visible-height', (viewport?.height || innerHeight) + 'px');
    dialog.style.setProperty('--visible-top', (viewport?.offsetTop || 0) + 'px');
    if (document.activeElement === email) {
      const bottom = find('.continue').getBoundingClientRect().bottom;
      const limit = scroll.getBoundingClientRect().bottom - 12;
      if (bottom > limit) scroll.scrollTop += bottom - limit;
    }
  }
  window.visualViewport?.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('scroll', resize);
  window.addEventListener('resize', resize);
  email.addEventListener('focus', () => requestAnimationFrame(resize));

  function close(event) {
    event.preventDefault();
    if (dialog.classList.contains('closing')) return;
    const finish = () => {
      dialog.close();
      resetPayment();
      form.reset();
      dialog.classList.remove('closing');
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    dialog.classList.add('closing');
    setTimeout(finish, 165);
  }
  dialog.addEventListener('cancel', close);
  find('.close-kit').addEventListener('click', close);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) close(event);
  });
  function open() {
    if (dialog.open) return;
    dialog.showModal();
    resize();
    scroll.scrollTop = 0;
    loadSDK().catch(() => {});
  }
  document.querySelectorAll('.offer__checkout').forEach(link => {
    link.addEventListener('click', event => { event.preventDefault(); open(); });
  });
  if (['#oferta', '#pagamento', '#hotmart'].includes(location.hash)) {
    document.querySelector('#oferta').scrollIntoView({ block: 'end' });
    if (location.hash !== '#oferta') open();
    // Acesso direto à oferta para verificar o checkout sem partilhar um e-mail.
    if (location.hash === '#hotmart') mountPayment();
  }
})();
