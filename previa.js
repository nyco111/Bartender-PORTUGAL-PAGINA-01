// Prévia da oferta portuguesa. Não recolhe dados nem inicia transações.
(() => {
  const modal = document.querySelector('#pagamento');
  const find = selector => modal.querySelector(selector);
  const form = find('.kit-content');
  const review = find('.kit-review');
  const scroll = find('.kit-scroll');
  const pay = find('.kit-pay');
  const back = find('.kit-back');
  const apple = find('.kit-apple');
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
    find('.kit-bottom .kit-total b').textContent = ['Total · Só o kit', 'Total · Kit + 1 extra', 'Total · Kit + 2 extras'][extras.length];
    find('.kit-bottom .kit-total strong').textContent = total;
    pay.textContent = 'Simular com cartão · ' + total;
  }

  form.addEventListener('change', update);
  form.querySelectorAll('.read-more').forEach(button => {
    button.addEventListener('click', () => {
      const collapsed = button.previousElementSibling.classList.toggle('short');
      button.setAttribute('aria-expanded', String(!collapsed));
      button.textContent = collapsed ? 'Ler mais' : 'Ler menos';
    });
  });

  function showSummary(button) {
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
    find('.kit-method').textContent = button === pay ? 'Cartão de teste ···· 0004 · Portugal' : 'Apple Pay · Portugal';
    find('.kit-review strong').textContent = total;
    form.hidden = totalRow.hidden = apple.hidden = pay.hidden = true;
    review.hidden = back.hidden = false;
    scroll.scrollTop = 0;
    find('.kit-review h2').focus({ preventScroll: true });
  }
  modal.querySelectorAll('[data-method]').forEach(button => {
    button.addEventListener('click', () => showSummary(button));
  });

  function showCart() {
    review.hidden = back.hidden = true;
    form.hidden = totalRow.hidden = apple.hidden = pay.hidden = false;
    update();
  }
  back.addEventListener('click', () => {
    showCart();
    scroll.scrollTop = lastScroll;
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
    scroll.scrollTop = 0;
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
