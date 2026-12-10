/** Money is integer cents; rates are integer basis points. BigInt intermediates and half-up rounding. */
export function integer(
  value: unknown,
  label = 'Valor',
  max = 1_000_000_000_000,
): number {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > max
  )
    throw new Error(`${label}: valor inválido.`);
  return value;
}
export function parseDecimal(value: string): number {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(normalized))
    throw new Error(
      'Ingresá un importe positivo con hasta 2 decimales, sin separador de miles.',
    );
  const [whole, fraction = ''] = normalized.split('.');
  return integer(
    Number(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))),
  );
}
export const decimal = (cents: number) => (cents / 100).toFixed(2);
export function arsFromUsd(usdCents: number, fxRateCents: number): number {
  integer(usdCents, 'Monto');
  const rate = integer(fxRateCents, 'Tipo de cambio');
  if (!rate) throw new Error('Tipo de cambio: debe ser mayor a cero.');
  return integer(
    Number((BigInt(usdCents) * BigInt(rate) + 50n) / 100n),
    'Equivalente en pesos',
  );
}
export function usdFromArs(arsCents: number, fxRateCents: number): number {
  integer(arsCents, 'Monto');
  const rate = integer(fxRateCents, 'Tipo de cambio');
  if (!rate) throw new Error('Tipo de cambio: debe ser mayor a cero.');
  return integer(
    Number((BigInt(arsCents) * 100n + BigInt(rate) / 2n) / BigInt(rate)),
    'Equivalente en dólares',
  );
}
/** Monto en ARS y USD de un movimiento cargado en `currency` con tipo de cambio. */
export function fxAmounts(
  currency: string,
  amountCents: number,
  fxRateCents: number,
) {
  return currency === 'USD'
    ? { ars: arsFromUsd(amountCents, fxRateCents), usd: amountCents }
    : { ars: amountCents, usd: usdFromArs(amountCents, fxRateCents) };
}
/** Equivalente en la otra moneda mientras se completa el formulario. */
export function previewFx(currency: string, amount: string, rate: string) {
  try {
    if (!amount.trim() || !rate.trim()) return null;
    const { ars, usd } = fxAmounts(
      currency,
      parseDecimal(amount),
      parseDecimal(rate),
    );
    return currency === 'USD'
      ? { currency: 'ARS', amount: ars }
      : { currency: 'USD', amount: usd };
  } catch {
    return null;
  }
}
export function formatRate(cents: number) {
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
export const percent = (bp: number) => String(Math.round(bp / 100));
export function parsePercent(value: string, label = 'Porcentaje'): number {
  const normalized = value.trim();
  if (!/^\d{1,3}$/.test(normalized))
    throw new Error(`${label}: ingresá un número entero, sin decimales.`);
  return integer(Number(normalized) * 100, label, 10000);
}
export function ratio(amount: number, rate: number): number {
  integer(amount);
  integer(rate, 'Porcentaje', 10000);
  return Number((BigInt(amount) * BigInt(rate) + 5000n) / 10000n);
}
export const discounted = (price: number, bp: number) =>
  price - ratio(price, bp);
export function increaseByPercent(amount: number, bp: number): number {
  integer(amount);
  integer(bp, 'Porcentaje', 100000);
  if (!bp) throw new Error('El aumento debe ser mayor a cero.');
  return integer(
    Number((BigInt(amount) * BigInt(10000 + bp) + 5000n) / 10000n),
  );
}
export function lineTotals(
  price: number,
  cost: number,
  quantity: number,
  discount: number,
) {
  integer(price);
  integer(cost);
  integer(quantity, 'Cantidad', 10000);
  if (!quantity) throw new Error('La cantidad debe ser mayor a cero.');
  const gross = integer(price * quantity);
  const total = discounted(gross, discount);
  return {
    total,
    cost: integer(cost * quantity),
    profit: total - cost * quantity,
  };
}
/**
 * Totales de línea con precio especial (precio de venta unitario fijo, sin %
 * dto. del ítem). La lista de precios del pedido se aplica encima: `listBp`
 * (500 = 5%).
 */
export function fixedLineTotals(
  salePrice: number,
  cost: number,
  quantity: number,
  listBp = 0,
) {
  integer(salePrice, 'Precio fijo de venta');
  integer(cost);
  integer(quantity, 'Cantidad', 10000);
  if (!quantity) throw new Error('La cantidad debe ser mayor a cero.');
  const total = discounted(integer(salePrice * quantity), listBp);
  const lineCost = integer(cost * quantity);
  return {
    total,
    cost: lineCost,
    profit: total - lineCost,
  };
}
export function orderDiscountPercent(order: {
  total: number;
  items: {
    unit_price: number;
    quantity: number;
    /** Precio de lista unitario; si falta se usa unit_price (líneas con % dto.). */
    list_unit_price?: number;
  }[];
}) {
  const gross = order.items.reduce((sum, item) => {
    const listUnit = item.list_unit_price ?? item.unit_price;
    return sum + listUnit * item.quantity;
  }, 0);
  if (!gross) return 0;
  return Math.round((1 - order.total / gross) * 10000) / 100;
}
export function margin(price: number, cost: number): number | null {
  return price ? Math.round(((price - cost) / price) * 10000) / 100 : null;
}
export function markup(price: number, cost: number): number | null {
  return cost ? Math.round(((price - cost) / cost) * 10000) / 100 : null;
}
export const formatMoney = (cents: number, currency = 'ARS') =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(cents / 100);
export function friendsPrice(p: {
  price: number;
  ff_discount: number;
  ff_price?: number | null;
}) {
  return p.ff_price ?? discounted(p.price, p.ff_discount);
}
export function promoPrice(p: {
  price: number;
  promo_kind: string;
  promo_value: number;
}) {
  return p.promo_kind === 'percent'
    ? discounted(p.price, p.promo_value)
    : p.promo_kind === 'manual'
      ? p.promo_value
      : p.price;
}

/** Precio exacto opcional por lista; si no hay, lista − %. */
export function parseListPrices(raw: unknown): Record<string, number> {
  if (!raw) return {};
  let value: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return {};
    try {
      value = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [id, amount] of Object.entries(value as Record<string, unknown>)) {
    if (!id || typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0)
      continue;
    out[id] = amount;
  }
  return out;
}

export function priceFromList(
  listPrice: number,
  list: { id: string; discount: number },
  exactPrices?: Record<string, number | null | undefined> | null,
): number {
  const exact = exactPrices?.[list.id];
  if (typeof exact === 'number' && Number.isSafeInteger(exact) && exact >= 0)
    return exact;
  return discounted(listPrice, list.discount);
}

/**
 * Resuelve el precio base según modo: `list`, `manual`, id de lista, o legacy `ff`/`promo`.
 */
export function resolveListBasePrice(
  product: {
    price: number;
    list_prices?: Record<string, number>;
    ff_discount?: number;
    ff_price?: number | null;
    promo_kind?: string;
    promo_value?: number;
  },
  mode: string,
  lists: { id: string; discount: number; archived?: number }[],
  manualPrice?: number,
): number {
  if (mode === 'manual') {
    if (manualPrice === undefined)
      throw new Error('Precio manual: revisá el valor.');
    return integer(manualPrice, 'Precio manual');
  }
  if (!mode || mode === 'list') return integer(product.price, 'Precio');
  if (mode === 'ff')
    return friendsPrice({
      price: product.price,
      ff_discount: product.ff_discount || 0,
      ff_price: product.ff_price,
    });
  if (mode === 'promo')
    return promoPrice({
      price: product.price,
      promo_kind: product.promo_kind || 'none',
      promo_value: product.promo_value || 0,
    });
  const list = lists.find((entry) => entry.id === mode && !entry.archived);
  if (!list) throw new Error('Lista de precios no disponible.');
  return priceFromList(product.price, list, product.list_prices);
}

/**
 * % (bp) de la lista que corresponde a un modo de precio. Se aplica también a
 * extras y opciones, así la lista descuenta sobre el precio completo.
 */
export function listPercentForMode(
  mode: string | undefined,
  lists: { id: string; discount: number; archived?: number }[],
): number {
  if (!mode || mode === 'list' || mode === 'manual' || mode === 'promo')
    return 0;
  const id = mode === 'ff' ? 'list-friends-family' : mode;
  return lists.find((entry) => entry.id === id)?.discount || 0;
}

export type OrderListDiscount = {
  id: string;
  name: string;
  /** bp de la lista (500 = 5%). */
  discount: number;
  /** Monto descontado por la lista. */
  amount: number;
};

/**
 * Desglose del pedido a precio de lista: subtotal de lista, lo que descuenta
 * cada lista de precios y el resto de ajustes por ítem (dto. % o precio especial).
 * subtotal − Σ listas − otros = total.
 */
export function orderPriceBreakdown(
  order: {
    price_list_id?: string;
    items: {
      unit_price: number;
      quantity: number;
      total: number;
      selections: {
        price_list_id?: string;
        sale_mode?: string;
        voucher_amount?: number;
      };
    }[];
  },
  lists: { id: string; name: string; discount: number }[],
  listUnit: (index: number) => number,
) {
  let subtotal = 0;
  let other = 0;
  let voucher = 0;
  const byList = new Map<string, OrderListDiscount>();
  order.items.forEach((item, index) => {
    const listLine = listUnit(index) * item.quantity;
    subtotal += listLine;
    // El total del ítem ya tiene restado el voucher: se separa para mostrarlo aparte.
    const voucherLine = Number(item.selections.voucher_amount) || 0;
    voucher += voucherLine;
    // Precio especial: unit_price es ese precio y la lista del pedido (si
    // tiene) descuenta encima. Lo de lista a especial va a "otros".
    const special = item.selections.sale_mode === 'fixed';
    if (special) other += listLine - item.unit_price * item.quantity;
    const afterList = special
      ? item.total + voucherLine
      : item.unit_price * item.quantity;
    const listBase = special ? item.unit_price * item.quantity : listLine;
    const listId = item.selections.price_list_id || '';
    const list = listId ? lists.find((entry) => entry.id === listId) : null;
    if (list) {
      const current = byList.get(list.id) || {
        id: list.id,
        name: list.name,
        discount: list.discount,
        amount: 0,
      };
      current.amount += listBase - afterList;
      byList.set(list.id, current);
    } else other += listBase - afterList;
    if (!special) other += afterList - item.total - voucherLine;
  });
  return {
    subtotal,
    lists: [...byList.values()].filter((entry) => entry.amount !== 0),
    other,
    voucher,
  };
}

/** «5%» a partir de basis points. */
export const percentLabel = (bp: number, locale = 'es-AR') =>
  `${(bp / 100).toLocaleString(locale)}%`;

/**
 * Precio unitario base de un ítem guardado (antes del dto. % del ítem).
 * Si el ítem estaba en precio especial, unit_price es ese precio: la base
 * vuelve a ser el precio de lista, con el % de su lista si tiene.
 */
export function itemBaseUnitPrice(
  item: {
    unit_price: number;
    selections: {
      sale_mode?: string;
      list_unit_price?: number;
      price_list_id?: string;
    };
  },
  lists: { id: string; discount: number; archived?: number }[],
): number {
  const listUnit = item.selections.list_unit_price;
  if (item.selections.sale_mode !== 'fixed' || listUnit == null || listUnit < 0)
    return item.unit_price;
  return discounted(
    listUnit,
    listPercentForMode(item.selections.price_list_id, lists),
  );
}
