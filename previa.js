// Prévia da oferta portuguesa. Não recolhe dados nem inicia transações.
(() => {
  const modal = document.querySelector('#pagamento');
  const find = selector => modal.querySelector(selector);
  const form = find('.kit-content');
  const review = find('.kit-review');
  const scroll = find('.kit-scroll');
  const pay = find('.kit-pay');
  const back = find('.kit-back');
  const totalRow = find('.kit-bottom');
  const country = find('#buyer-country');
  const flag = find('.country-flag');
  const countryNote = find('.country-note');
  const countries = 'AD,AE,AF,AG,AI,AL,AM,AO,AR,AS,AT,AU,AW,AX,AZ,BA,BB,BD,BE,BF,BG,BH,BI,BJ,BL,BM,BN,BO,BQ,BR,BS,BT,BW,BY,BZ,CA,CC,CD,CF,CG,CH,CI,CK,CL,CM,CN,CO,CR,CU,CV,CW,CX,CY,CZ,DE,DJ,DK,DM,DO,DZ,EC,EE,EG,ER,ES,ET,FI,FJ,FK,FM,FO,FR,GA,GB,GD,GE,GF,GG,GH,GI,GL,GM,GN,GP,GQ,GR,GT,GU,GW,GY,HK,HN,HR,HT,HU,ID,IE,IL,IM,IN,IO,IQ,IR,IS,IT,JE,JM,JO,JP,KE,KG,KH,KI,KM,KN,KP,KR,KW,KY,KZ,LA,LB,LC,LI,LK,LR,LS,LT,LU,LV,LY,MA,MC,MD,ME,MF,MG,MH,MK,ML,MM,MN,MO,MP,MQ,MR,MS,MT,MU,MV,MW,MX,MY,MZ,NA,NC,NE,NF,NG,NI,NL,NO,NP,NR,NU,NZ,OM,PA,PE,PF,PG,PH,PK,PL,PM,PN,PR,PS,PT,PW,PY,QA,RE,RO,RS,RU,RW,SA,SB,SC,SD,SE,SG,SH,SI,SJ,SK,SL,SM,SN,SO,SR,SS,ST,SV,SX,SY,SZ,TC,TD,TG,TH,TJ,TK,TL,TM,TN,TO,TR,TT,TV,TW,TZ,UA,UG,UM,US,UY,UZ,VA,VC,VE,VG,VI,VN,VU,WF,WS,XK,YE,YT,ZA,ZM,ZW'.split(',');
  const names = new Intl.DisplayNames(['pt-PT'], { type: 'region' });
  country.replaceChildren(...countries.map(code => new Option(names.of(code), code, false, code === 'PT')).sort((a, b) => a.text.localeCompare(b.text, 'pt-PT')));
  country.value = 'PT';
  const countryName = () => names.of(country.value);
  const countryFlag = code => [...code].map(letter => String.fromCodePoint(127397 + letter.charCodeAt(0))).join('');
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
    modal.querySelectorAll('[data-amount]').forEach(el => el.textContent = total);
    const action = pay.querySelector('[data-action]:not([hidden])');
    const label = [action.textContent.trim(), action.querySelector('img').alt].filter(Boolean).join(' ');
    pay.setAttribute('aria-label', label + ' · ' + total);
  }

  form.addEventListener('change', update);
  form.querySelectorAll('.extra').forEach(extra => {
    extra.setAttribute('tabindex', '0');
    extra.setAttribute('role', 'checkbox');
    const checkbox = extra.querySelector('input[type="checkbox"]');
    const sync = () => extra.setAttribute('aria-checked', String(checkbox.checked));
    checkbox.addEventListener('change', sync);
    sync();
    extra.addEventListener('click', event => {
      if (event.target.closest('label, input, button, a')) return;
      checkbox.click();
    });
    extra.addEventListener('keydown', event => {
      if (event.target !== extra || ![' ', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      checkbox.click();
    });
  });

  const payOptions = [...modal.querySelectorAll('[data-option]')];
  const panels = [...modal.querySelectorAll('[data-panel]')];
  const card = find('.card-fields');
  const mail = find('#demo-email');
  function setMethod(button) {
    payOptions.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    panels.forEach(panel => panel.hidden = panel.dataset.panel !== button.dataset.option);
    card.disabled = button.dataset.option !== 'Cartão';
    pay.dataset.method = button.dataset.option;
    pay.querySelectorAll('[data-action]').forEach(action => {
      action.hidden = action.dataset.action !== button.dataset.option;
    });
    update();
  }
  payOptions.forEach(button => button.addEventListener('click', () => setMethod(button)));
  country.addEventListener('change', () => {
    const portugal = country.value === 'PT';
    flag.replaceChildren();
    if (portugal) {
      const image = document.createElement('img');
      image.src = 'assets/flag-pt.svg';
      image.width = 22;
      image.alt = '';
      flag.append(image);
    } else {
      flag.textContent = countryFlag(country.value);
    }
    countryNote.hidden = portugal;
    payOptions.forEach(button => {
      button.hidden = !portugal && button.dataset.option !== 'Cartão';
    });
    if (!portugal || payOptions.find(button => button.getAttribute('aria-pressed') === 'true')?.hidden)
      setMethod(payOptions.find(button => button.dataset.option === 'Cartão'));
  });

  const jump = find('.jump');
  const heading = find('.extra-heading');
  const jumpLabels = {
    extras: 'Continuar a compra',
    payment: 'Ir para o pagamento',
    edit: 'Alterar pagamento'
  };
  function showJumpLabel() {
    if (!modal.open || form.hidden) return;
    const box = scroll.getBoundingClientRect();
    const button = pay.getBoundingClientRect();
    const atPayment = button.top + button.height / 2 <= box.bottom;
    const atExtras = heading.getBoundingClientRect().top <= box.top + 60;
    const step = atPayment ? 'edit' : atExtras ? 'payment' : 'extras';
    if (jump.dataset.step === step) return;
    jump.dataset.step = step;
    jump.querySelector('span').textContent = jumpLabels[step];
  }
  scroll.addEventListener('scroll', showJumpLabel, { passive: true });
  const layout = new ResizeObserver(showJumpLabel);
  layout.observe(scroll);
  layout.observe(form);
  jump.addEventListener('click', () => {
    const step = jump.dataset.step;
    const target = step === 'edit' ? find('.pay-options [aria-pressed=true]') :
      step === 'payment' ? pay : heading;
    target.focus({ preventScroll: true });
    const top = step === 'payment' ? scroll.scrollHeight :
      step === 'edit' ? 0 : heading.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop - 4;
    scroll.scrollTo({ top,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });

  const mobile = find('#mobile');
  mobile.addEventListener('input', () => {
    const digits = mobile.value.replace(/\D/g, '').replace(/^351/, '').slice(0, 9);
    mobile.value = digits.match(/.{1,3}/g)?.join(' ') || '';
    mobile.setCustomValidity('');
  });

  function resetFields() {
    for (const field of [mail, ...card.querySelectorAll('input'), mobile]) {
      field.value = field.defaultValue;
      field.setCustomValidity('');
    }
    form.querySelectorAll('.wallet select').forEach(select => select.selectedIndex = 0);
  }

  function validInput(method) {
    if (!mail.reportValidity()) return false;
    if (method === 'MB WAY') {
      mobile.setCustomValidity(mobile.validity.patternMismatch ? 'Indica um número português com nove algarismos.' : '');
      return mobile.reportValidity();
    }
    return method !== 'Cartão' || card.querySelector('input').reportValidity();
  }

  // Manter o campo ativo ao alcance quando o teclado ocupar parte do ecrã.
  function fitKeyboard() {
    if (!modal.open) return;
    const viewport = window.visualViewport;
    modal.style.setProperty('--visible-height', (viewport?.height || innerHeight) + 'px');
    modal.style.setProperty('--visible-top', (viewport?.offsetTop || 0) + 'px');
    const focus = document.activeElement;
    if (focus.matches('.card-fields input, .kit-email, #mobile')) {
      const field = focus.getBoundingClientRect();
      const box = scroll.getBoundingClientRect();
      const bottom = Math.min(box.bottom, totalRow.getBoundingClientRect().top);
      if (field.bottom > bottom - 12 || field.top < box.top + 24)
        scroll.scrollTop += field.top - box.top - (bottom - box.top - field.height) / 2;
    }
  }
  window.visualViewport?.addEventListener('resize', fitKeyboard);
  window.visualViewport?.addEventListener('scroll', fitKeyboard);
  window.addEventListener('resize', fitKeyboard);
  modal.addEventListener('focusin', () => requestAnimationFrame(fitKeyboard));
  modal.addEventListener('close', resetFields);

  function showSummary(button) {
    if (!validInput(button.dataset.method)) return;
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
    const method = button.dataset.method;
    find('.kit-method').textContent = method + ' · ' + countryName();
    review.querySelectorAll('[data-detail]').forEach(panel => panel.hidden = panel.dataset.detail !== method);
    const source = find('.wallet:not([hidden]) select');
    if (source) find('[data-detail]:not([hidden]) b').textContent = source.value;
    const suffix = mobile.value.slice(-3) || '•••';
    find('#phone-summary').textContent = 'Telemóvel associado · +351 9•• ••• ' + suffix;
    find('.kit-review strong').textContent = total;
    form.hidden = totalRow.hidden = pay.hidden = true;
    review.hidden = back.hidden = false;
    scroll.scrollTop = 0;
    find('.kit-review h2').focus({ preventScroll: true });
  }
  pay.addEventListener('click', () => showSummary(pay));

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
