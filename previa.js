// Prévia da oferta portuguesa. Não recolhe dados nem inicia transações.
(() => {
  const modal = document.querySelector('#pagamento');
  const find = selector => modal.querySelector(selector);
  const form = find('.kit-content');
  const review = find('.kit-review');
  const scroll = find('.kit-scroll');
  const pay = find('.kit-pay');
  const back = find('.kit-back');
  const totalRow = find('.kit-bottom .kit-total');
  const base = 1999;
  const euros = cents => (cents / 100).toFixed(2).replace('.', ',') + ' €';
  let lastScroll = 0;
  let lastButton;

  function cart() {
    const extras = [...form.querySelectorAll('input:checked')].map(input => ({
      title: input.closest('.extra').querySelector('.extra-title').textContent,
      price: Number(input.value)
    }));
    const total = euros(extras.reduce((sum, item) => sum + item.price, base));
    return { extras, total };
  }

  function update() {
    const { extras, total } = cart();
    find('.kit-bottom .kit-total b').textContent = extras.length ? 'Total · Kit + ' + extras.length + (extras.length === 1 ? ' extra' : ' extras') : 'Total · Só o kit';
    find('.kit-bottom .kit-total strong').textContent = total;
    pay.textContent = 'Simular com ' + (pay.dataset.method === 'Cartão' ? 'cartão' : pay.dataset.method) + ' · ' + total;
  }

  form.addEventListener('change', update);
  form.querySelectorAll('.read-more').forEach(button => {
    button.addEventListener('click', () => {
      const collapsed = button.previousElementSibling.classList.toggle('short');
      button.setAttribute('aria-expanded', String(!collapsed));
      button.textContent = collapsed ? 'Ler mais' : 'Ler menos';
    });
  });

  const payOptions = [...modal.querySelectorAll('[data-option]')];
  const panels = [...modal.querySelectorAll('[data-panel]')];
  const card = find('.test-fields');
  const demo = [...card.querySelectorAll('input')];
  const mail = find('#demo-email');
  function setMethod(button) {
    payOptions.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    panels.forEach(panel => panel.hidden = panel.dataset.panel !== button.dataset.option);
    card.disabled = button.dataset.option !== 'Cartão';
    pay.dataset.method = button.dataset.option;
    update();
  }
  payOptions.forEach(button => button.addEventListener('click', () => setMethod(button)));

  const jump = find('.jump');
  const heading = find('.extra-heading');
  const inExtras = () =>
    heading.getBoundingClientRect().top <= scroll.getBoundingClientRect().top + 60 ||
    (scroll.scrollTop > 0 && scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2);
  function showJumpLabel() {
    const label = inExtras() ? 'Pagamento ↑' : 'Ver extras ↓';
    if (jump.textContent !== label) jump.textContent = label;
  }
  scroll.addEventListener('scroll', showJumpLabel, { passive: true });
  jump.addEventListener('click', () => {
    const goingBack = inExtras();
    const target = goingBack ? find('.pay-options [aria-pressed=true]') : heading;
    target.focus({ preventScroll: true });
    const top = heading.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop;
    scroll.scrollTo({ top: goingBack ? 0 : top - 4,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });

  function resetTestData() {
    for (const field of [mail, ...demo]) {
      field.value = field.defaultValue;
      field.setCustomValidity('');
    }
  }
  find('.reset-demo').addEventListener('click', resetTestData);
  for (const field of [mail, ...demo]) {
    field.addEventListener('input', () => {
      field.setCustomValidity('');
      const kind = field.dataset.format;
      if (!kind) return;
      const digits = field.value.replace(/\D/g, '');
      if (kind === 'number') field.value = digits.slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
      if (kind === 'expiry') field.value = digits.slice(0, 4).replace(/^(\d\d)(\d)/, '$1/$2');
      if (kind === 'security') field.value = digits.slice(0, 3);
    });
  }

  function validTestInput(method) {
    if (!mail.reportValidity()) return false;
    if (method !== 'Cartão') return true;
    for (const field of demo) {
      const invalid = field.dataset.format && field.value !== field.defaultValue;
      field.setCustomValidity(invalid ? 'Usa o valor de teste ' + field.defaultValue + ' ou repõe os dados.' : '');
      if (!field.reportValidity()) return false;
    }
    return true;
  }

  // Manter o campo ativo ao alcance quando o teclado ocupar parte do ecrã.
  function fitKeyboard() {
    if (!modal.open) return;
    const viewport = window.visualViewport;
    modal.style.setProperty('--visible-height', (viewport?.height || innerHeight) + 'px');
    modal.style.setProperty('--visible-top', (viewport?.offsetTop || 0) + 'px');
    const focus = document.activeElement;
    if (focus.matches('.test-fields input, .kit-email')) {
      const field = focus.getBoundingClientRect();
      const box = scroll.getBoundingClientRect();
      if (field.bottom > box.bottom - 12 || field.top < box.top + 24)
        scroll.scrollTop += field.top - box.top - (box.height - field.height) / 2;
    }
  }
  window.visualViewport?.addEventListener('resize', fitKeyboard);
  window.visualViewport?.addEventListener('scroll', fitKeyboard);
  window.addEventListener('resize', fitKeyboard);
  modal.addEventListener('focusin', () => requestAnimationFrame(fitKeyboard));
  modal.addEventListener('close', resetTestData);

  function showSummary(button) {
    if (!validTestInput(button.dataset.method)) return;
    const { extras, total } = cart();
    lastScroll = scroll.scrollTop;
    lastButton = button;
    const lines = [{ title: 'Kit completo · 312 fichas', price: base }, ...extras];
    review.querySelector('ul').replaceChildren(...lines.map(item => {
      const li = document.createElement('li');
      const price = document.createElement('b');
      price.textContent = euros(item.price);
      li.append(item.title, price);
      return li;
    }));
    find('.kit-method').textContent = (button.dataset.method === 'Cartão' ? 'Cartão de teste ···· 4242' : button.dataset.method) + ' · Portugal';
    find('.kit-review strong').textContent = total;
    form.hidden = totalRow.hidden = pay.hidden = true;
    review.hidden = back.hidden = false;
    scroll.scrollTop = 0;
    find('.kit-review h2').focus({ preventScroll: true });
  }
  modal.querySelectorAll('[data-method]').forEach(button => {
    button.addEventListener('click', () => showSummary(button));
  });

  function showCart() {
    review.hidden = back.hidden = true;
    form.hidden = totalRow.hidden = pay.hidden = false;
    update();
  }
  back.addEventListener('click', () => {
    showCart();
    scroll.scrollTop = lastScroll;
    showJumpLabel();
    lastButton.focus({ preventScroll: true });
  });

  function close(event) {
    event.preventDefault();
    if (modal.classList.contains('closing')) return;
    const finish = () => {
      modal.close();
      modal.classList.remove('closing');
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    modal.classList.add('closing');
    setTimeout(finish, 165);
  }
  modal.addEventListener('cancel', close);
  find('.close-kit').addEventListener('click', close);
  modal.addEventListener('click', e => {
    if (e.target !== modal) return;
    const box = modal.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close(e);
  });
  function open(event) {
    event.preventDefault();
    if (modal.open) return;
    showCart();
    modal.showModal();
    fitKeyboard();
    scroll.scrollTop = 0;
    showJumpLabel();
  }
  document.querySelectorAll('.offer__checkout').forEach(link => link.addEventListener('click', open));
  const offer = document.querySelector('#oferta');
  if (location.hash === '#pagamento' || location.hash === '#oferta') {
    const position = () => offer.scrollIntoView({ block: 'end' });
    position();
    window.addEventListener('load', position, { once: true });
    if (location.hash === '#pagamento') offer.querySelector('.offer__checkout').click();
  }
})();
