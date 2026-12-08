import assert from 'node:assert/strict';
import test from 'node:test';

import {
  EMPTY_CLIENT_FILTER,
  activeFilterCount,
  distinctValues,
  matchesClientFilter,
  purchasesByCustomer,
  type ClientFilter,
} from '../lib/client-filter.ts';
import type { Contact } from '../lib/types.ts';

const TODAY = '2026-12-08';

function contact(patch: Partial<Contact>): Contact {
  return {
    id: 'c1',
    kind: 'customer',
    name: 'Cliente',
    contact: '',
    email: '',
    phone: '',
    address: '',
    notes: '',
    ...patch,
  } as Contact;
}

function order(customer_id: string, date: string, product_id: string, patch = {}) {
  return { customer_id, date, status: 'cerrado', items: [{ product_id }], ...patch };
}

const data = {
  products: [
    { id: 'p-casco', category: 'cascos' },
    { id: 'p-taco', category: 'tacos' },
  ],
  orders: [
    order('a', '2026-10-01', 'p-casco'),
    order('a', '2025-01-10', 'p-taco'),
    order('b', '2025-06-01', 'p-taco'),
    order('c', '2026-11-01', 'p-casco', { status: 'cotización' }),
    order('d', '2026-11-01', 'p-casco', { archived: 1 }),
  ],
} as never;

const purchases = purchasesByCustomer(data);
const f = (patch: Partial<ClientFilter>) => ({ ...EMPTY_CLIENT_FILTER, ...patch });

test('solo cuentan pedidos vigentes que no son cotización', () => {
  assert.deepEqual([...purchases.keys()].sort(), ['a', 'b']);
  assert.deepEqual([...purchases.get('a')!.categories].sort(), ['cascos', 'tacos']);
  assert.equal(purchases.get('a')!.last, '2026-10-01');
});

test('filtro vacío deja pasar a todos', () => {
  assert.equal(activeFilterCount(EMPTY_CLIENT_FILTER), 0);
  assert.ok(matchesClientFilter(contact({}), EMPTY_CLIENT_FILTER, purchases, TODAY));
});

test('país y club sin distinguir mayúsculas', () => {
  const c = contact({ country: 'Argentina', club: 'La Dolfina' });
  assert.ok(matchesClientFilter(c, f({ country: 'argentina ' }), purchases, TODAY));
  assert.ok(!matchesClientFilter(c, f({ club: 'Ellerstina' }), purchases, TODAY));
});

test('con / sin datos de contacto y CUIT', () => {
  const c = contact({ email: 'x@y.com', fiscal: { taxId: '' } as never });
  assert.ok(matchesClientFilter(c, f({ email: 'con', phone: 'sin', taxId: 'sin' }), purchases, TODAY));
  assert.ok(!matchesClientFilter(c, f({ email: 'sin' }), purchases, TODAY));
});

test('IVA: sin dato cuenta como consumidor final', () => {
  assert.ok(matchesClientFilter(contact({}), f({ vat: 'Consumidor final' }), purchases, TODAY));
  assert.ok(!matchesClientFilter(contact({}), f({ vat: 'Monotributista' }), purchases, TODAY));
});

test('compras, categorías y última compra', () => {
  const a = contact({ id: 'a' });
  const b = contact({ id: 'b' });
  const c = contact({ id: 'c' });
  assert.ok(matchesClientFilter(c, f({ compras: 'sin' }), purchases, TODAY));
  assert.ok(!matchesClientFilter(c, f({ compras: 'con' }), purchases, TODAY));
  assert.ok(matchesClientFilter(b, f({ noCompro: 'cascos' }), purchases, TODAY));
  assert.ok(!matchesClientFilter(a, f({ noCompro: 'cascos' }), purchases, TODAY));
  assert.ok(matchesClientFilter(a, f({ compro: 'tacos' }), purchases, TODAY));
  assert.ok(matchesClientFilter(a, f({ ultima: '3' }), purchases, TODAY));
  assert.ok(!matchesClientFilter(b, f({ ultima: '12' }), purchases, TODAY));
  assert.ok(matchesClientFilter(b, f({ ultima: 'mas12' }), purchases, TODAY));
  assert.ok(!matchesClientFilter(c, f({ ultima: 'mas12' }), purchases, TODAY));
});

test('valores distintos ordenados y sin repetir', () => {
  const list = [contact({ club: 'Ellerstina' }), contact({ club: 'ellerstina' }), contact({ club: 'Alegría' }), contact({})];
  assert.deepEqual(distinctValues(list, (c) => c.club), ['Alegría', 'Ellerstina']);
});
