import { vouchers } from './vouchers.mjs';
// Preços da oferta, em unidades mínimas. Nunca aceitar o preço enviado pelo browser.
export const markets = {
  PT: ['pt-PT', 'EUR', 1999, '351', '1000-001', /^\d{4}-?\d{3}$/],
  MX: ['es-MX', 'MXN', 37200, '52', '06600', /^\d{5}$/],
  AR: ['es-AR', 'ARS', 3445000, '54', '1000', /^(?:[A-Z]\d{4}[A-Z]{3}|\d{4})$/i],
  CL: ['es-CL', 'CLP', 1939400, '56', '8320000', /^\d{7}$/],
  CO: ['es-CO', 'COP', 6600200, '57', '110111', /^\d{6}$/],
  PE: ['es-PE', 'PEN', 6700, '51', '15001', /^\d{5}$/],
  UY: ['es-UY', 'UYU', 77500, '598', '11000', /^\d{5}$/],
  CR: ['es-CR', 'CRC', 839900, '506', '10101', /^\d{5}$/],
  ES: ['es-ES', 'EUR', 1900, '34', '28001', /^\d{5}$/],
  DE: ['de-DE', 'EUR', 1900, '49', '10115', /^\d{5}$/],
  IT: ['it-IT', 'EUR', 1900, '39', '00118', /^\d{5}$/],
  FR: ['fr-FR', 'EUR', 1900, '33', '75001', /^\d{5}$/],
  GB: ['en-GB', 'GBP', 1500, '44', 'SW1A 1AA', /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i],
  US: ['en-US', 'USD', 1799, '1', '10001', /^\d{5}(-\d{4})?$/],
};

export function market(country) {
  if (typeof country !== 'string' || !Object.hasOwn(markets, country)) throw Error('País inválido');
  const [locale, currency, amount, dial, zip, pattern] = markets[country];
  return { country, locale, currency, amount, dial, zip, postal: pattern.source };
}
function clean(s, max = 100) {
  if (typeof s !== 'string' || !s.trim() || s.length > max || /[\x00-\x1f]/.test(s))
    throw Error('Campo inválido');
  return s.trim();
}
export function transaction(
  { country, billing, token, email, ref, method = 'credit_card', document },
  live = false,
) {
  const { amount, currency, dial } = market(country);
  if (!['voucher', 'credit_card'].includes(method)) throw Error('Método inválido');
  if (
    method === 'credit_card' &&
    (typeof token !== 'string' || !/^pgct_[a-zA-Z0-9._-]{5,2048}$/.test(token) || document !== undefined)
  )
    throw Error('Token inválido');
  email = clean(email, 254);
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    (!live && !/^[a-z0-9.+_-]{1,64}@example\.com$/i.test(email))
  )
    throw Error('Email inválido');
  const products = [
    {
      name: 'Kit Completo · 312 Fichas Ilustradas de Cocktails',
      price: amount,
      quantity: 1,
      tangible: false,
      sku: 'KIT-PT-312',
    },
  ];
  if (method === 'voucher') {
    if (token !== undefined || !vouchers[country]?.docs.includes(document?.type))
      throw Error('Documento inválido');
    const number = clean(document.number, 30).toUpperCase();
    if (!/^[A-Z0-9Ñ&. -]{4,30}$/.test(number)) throw Error('Documento inválido');
    const address = { country };
    for (const k of ['street', 'city', 'zipCode'])
      if (billing[k]?.trim()) address[k] = clean(billing[k]);
    if (address.zipCode && !markets[country][5].test(address.zipCode))
      throw Error('Código postal inválido');
    return {
      method,
      amount,
      currency,
      external_ref: ref,
      products,
      buyer: { name: clean(billing.name), email, address, document: { type: document.type, number } },
    };
  }
  const address = { country };
  for (const key of ['street', 'city', 'number', 'zipCode']) address[key] = clean(billing[key]);
  address.state = clean(billing.state);
  address.neighborhood = clean(billing.neighborhood);
  if (!markets[country][5].test(address.zipCode)) throw Error('Código postal inválido');
  let phone = clean(billing.phone, 30).replace(/[\s().-]/g, '');
  if (phone.startsWith('00')) phone = '+' + phone.slice(2);
  if (!phone.startsWith('+')) {
    if (['GB', 'DE', 'FR'].includes(country)) phone = phone.replace(/^0/, '');
    if (country === 'US' && phone.length === 11 && phone.startsWith('1')) phone = phone.slice(1);
    phone = '+' + dial + phone;
  }
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) throw Error('Telefone inválido');
  return {
    method: 'credit_card',
    currency,
    amount,
    installments: 1,
    external_ref: ref,
    token,
    buyer: { name: clean(billing.name), email, phone, address },
    products,
  };
}
