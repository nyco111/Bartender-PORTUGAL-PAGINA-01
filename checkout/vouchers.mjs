// O contrato público usa "voucher". O processador escolhe a rota conforme a moeda e a conta.
export const vouchers = {
  MX: {
    label: 'SPEI',
    icon: 'bank',
    docs: ['RFC', 'CURP'],
    action: 'Obtener datos SPEI',
    hint: 'Transfiere desde tu banca móvil con la CLABE y la referencia que aparecerán aquí.',
  },
  AR: {
    label: 'Pago local',
    icon: 'wallet',
    docs: ['DNI', 'CUIT'],
    action: 'Ver opciones de pago',
    hint: 'Recibe las instrucciones para pagar en efectivo o con una billetera, según disponibilidad.',
  },
  CL: {
    label: 'Webpay',
    icon: 'bank',
    docs: ['RUT', 'RUN'],
    action: 'Preparar pago',
    hint: 'Recibirás un enlace para autorizar el pago en Webpay. Puedes volver aquí para consultar el estado.',
  },
  CO: {
    label: 'Pago local',
    icon: 'bank',
    docs: ['CC', 'NIT'],
    action: 'Ver instrucciones',
    hint: 'Consulta las instrucciones de pago. Si tu banco exige autorización, se abrirá su página al pulsar el enlace.',
  },
  PE: {
    label: 'Pago en efectivo',
    icon: 'cash',
    docs: ['DNI', 'RUC'],
    action: 'Generar referencia',
    hint: 'Paga en un banco o agente autorizado con la referencia que aparecerá aquí.',
  },
  UY: {
    label: 'Redpagos',
    icon: 'cash',
    docs: ['CI', 'RUC'],
    action: 'Ver instrucciones',
    hint: 'Paga en efectivo en Redpagos. Lleva tu documento y sigue las instrucciones que aparecerán aquí.',
  },
  CR: {
    label: 'Pago en efectivo',
    icon: 'cash',
    docs: ['CDI'],
    action: 'Generar referencia',
    hint: 'Usa tu referencia para pagar en Banco Nacional, Payser o Puntos hey.',
  },
};

export function option(country, enabled, env) {
  if (!enabled.includes(country) || !Object.hasOwn(vouchers, country)) return null;
  const info = { ...vouchers[country] };
  // Só apresentar uma marca quando essa rota específica tiver sido habilitada.
  if (country === 'AR' && env.PAGOU_AR_ROUTE === 'mercadopago') {
    info.label = 'Mercado Pago';
    info.hint = 'Sigue las instrucciones de Mercado Pago para completar el pago.';
  }
  if (country === 'CO' && env.PAGOU_CO_ROUTE === 'pse') {
    info.label = 'PSE';
    info.hint = 'Recibirás un enlace para autorizar el pago en tu banco con PSE.';
  }
  return info;
}

export function instructions(v, code) {
  const out = {};
  if (!v) return out;
  for (const field of ['barcode', 'digitable_line', 'instructions', 'expiration_date']) {
    if (typeof v[field] === 'string' && v[field].trim()) out[field] = v[field].trim().slice(0, 3000);
  }
  if (code !== 'MX' && typeof v.url === 'string') {
    try {
      const u = new URL(v.url);
      if (u.protocol === 'https:' && !u.username && !u.password) out.url = u.href;
    } catch {}
  }
  return out;
}

export function demoVoucher(code) {
  const demo = {
    MX: { barcode: 'CLABE-DEMO-NO-VALIDA', digitable_line: 'SPEI-DEMO' },
    PE: { digitable_line: 'AGENTE-DEMO' },
    CR: { digitable_line: 'PAGO-DEMO' },
    UY: {
      instructions:
        'En un pago real, verás aquí las instrucciones para presentar tu documento en Redpagos.',
    },
    CO: { instructions: 'En un pago real recibirás la referencia local o el enlace de tu banco.' },
    CL: { instructions: 'En un pago real recibirás aquí el enlace de autorización de Webpay.' },
    AR: { instructions: 'En un pago real aparecerá aquí la referencia o el enlace de pago.' },
  };
  return demo[code];
}
