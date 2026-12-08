/**
 * Filtro de la lista de clientes por los datos de su ficha.
 *
 * Una "compra" es un pedido vigente (no archivado ni borrado) que no es una
 * cotización: lo mismo que cuenta la columna de pedidos de la lista.
 *
 * Lógica pura: la usan la lista y los tests.
 */
import { orderIsLive, orderIsQuote, type Contact, type Data } from './types';

export type ConSin = '' | 'con' | 'sin';

export type ClientFilter = {
  country: string;
  club: string;
  vat: string;
  email: ConSin;
  phone: ConSin;
  address: ConSin;
  taxId: ConSin;
  compras: ConSin;
  /** Categoría que compró alguna vez. */
  compro: string;
  /** Categoría que nunca compró (para ofrecerle). */
  noCompro: string;
  /** Última compra: '3' | '6' | '12' = en los últimos N meses; 'mas12' = hace más de un año. */
  ultima: '' | '3' | '6' | '12' | 'mas12';
};

export const EMPTY_CLIENT_FILTER: ClientFilter = {
  country: '',
  club: '',
  vat: '',
  email: '',
  phone: '',
  address: '',
  taxId: '',
  compras: '',
  compro: '',
  noCompro: '',
  ultima: '',
};

export function activeFilterCount(filter: ClientFilter) {
  return Object.values(filter).filter(Boolean).length;
}

/** Lo que compró cada cliente: categorías y fecha de la última compra. */
export function purchasesByCustomer(data: Pick<Data, 'orders' | 'products'>) {
  const categoryOf = new Map(data.products.map((p) => [p.id, p.category]));
  const result = new Map<string, { categories: Set<string>; last: string }>();
  for (const order of data.orders) {
    if (!order.customer_id || !orderIsLive(order) || orderIsQuote(order.status)) continue;
    const entry = result.get(order.customer_id) || { categories: new Set<string>(), last: '' };
    for (const item of order.items) {
      const category = categoryOf.get(item.product_id);
      if (category) entry.categories.add(category);
    }
    if (order.date > entry.last) entry.last = order.date;
    result.set(order.customer_id, entry);
  }
  return result;
}

function conSin(value: string, wanted: ConSin) {
  if (!wanted) return true;
  return wanted === 'con' ? !!value.trim() : !value.trim();
}

function monthsAgo(today: string, months: number) {
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 - months, d));
  return date.toISOString().slice(0, 10);
}

export function matchesClientFilter(
  contact: Contact,
  filter: ClientFilter,
  purchases: ReturnType<typeof purchasesByCustomer>,
  today: string,
) {
  const same = (a: string | undefined, b: string) =>
    !b || (a || '').trim().toLowerCase() === b.trim().toLowerCase();
  if (!same(contact.country, filter.country)) return false;
  if (!same(contact.club, filter.club)) return false;
  if (filter.vat && (contact.fiscal?.vat || 'Consumidor final') !== filter.vat) return false;
  if (!conSin(contact.email, filter.email)) return false;
  if (!conSin(contact.phone, filter.phone)) return false;
  if (!conSin(contact.address, filter.address)) return false;
  if (!conSin(contact.fiscal?.taxId || '', filter.taxId)) return false;
  const bought = purchases.get(contact.id);
  if (filter.compras === 'con' && !bought) return false;
  if (filter.compras === 'sin' && bought) return false;
  if (filter.compro && !bought?.categories.has(filter.compro)) return false;
  if (filter.noCompro && bought?.categories.has(filter.noCompro)) return false;
  if (filter.ultima) {
    if (!bought) return false;
    if (filter.ultima === 'mas12') {
      if (bought.last >= monthsAgo(today, 12)) return false;
    } else if (bought.last < monthsAgo(today, Number(filter.ultima))) return false;
  }
  return true;
}

/** Valores distintos de un campo, para las opciones del filtro. */
export function distinctValues(contacts: Contact[], pick: (c: Contact) => string | undefined) {
  const seen = new Map<string, string>();
  for (const contact of contacts) {
    const value = (pick(contact) || '').trim();
    if (value && !seen.has(value.toLowerCase())) seen.set(value.toLowerCase(), value);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'es'));
}
