import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  batchVoucherCodes,
  normalizeVoucherCode,
  voucherCodePrefix,
  orderVoucherAmount,
  validVoucherCode,
  voucherBlockReason,
  voucherLineAmount,
  voucherOrders,
  voucherStatus,
} from '../lib/vouchers.ts';
import { orderPriceBreakdown } from '../lib/money.ts';

const base = {
  code: 'ICONIC20',
  archived: 0,
  expires_on: '2027-03-31',
  max_uses: 0,
  stackable: 0,
};

test('normaliza y valida el código', () => {
  assert.equal(normalizeVoucherCode(' iconic 20 '), 'ICONIC20');
  assert.ok(validVoucherCode('ICONIC20'));
  assert.ok(!validVoucherCode('AB'));
  assert.ok(!validVoucherCode('CON ESPACIO'));
});

test('el voucher vale hasta el día de vencimiento inclusive', () => {
  const ctx = { uses: 0, listDiscount: false };
  assert.equal(voucherBlockReason(base, { ...ctx, date: '2027-03-31' }), null);
  assert.match(
    voucherBlockReason(base, { ...ctx, date: '2027-04-01' }) || '',
    /venció el 31-03-2027/,
  );
});

test('respeta el tope de usos; 0 es sin tope', () => {
  const ctx = { date: '2027-01-01', listDiscount: false };
  assert.equal(voucherBlockReason(base, { ...ctx, uses: 500 }), null);
  const unico = { ...base, max_uses: 1 };
  assert.equal(voucherBlockReason(unico, { ...ctx, uses: 0 }), null);
  assert.match(voucherBlockReason(unico, { ...ctx, uses: 1 }) || '', /ya se usó/);
});

test('acumulación con listas de precios según el voucher', () => {
  const ctx = { date: '2027-01-01', uses: 0, listDiscount: true };
  assert.match(voucherBlockReason(base, ctx) || '', /no se acumula/);
  assert.equal(voucherBlockReason({ ...base, stackable: 1 }, ctx), null);
});

test('sponsoreo y archivado no llevan voucher', () => {
  const ctx = { date: '2027-01-01', uses: 0, listDiscount: false };
  assert.match(voucherBlockReason(base, { ...ctx, sponsor: true }) || '', /sponsoreo/);
  assert.match(voucherBlockReason({ ...base, archived: 1 }, ctx) || '', /archivado/);
});

test('estado del voucher', () => {
  assert.equal(voucherStatus(base, 3, '2027-01-01'), 'activo');
  assert.equal(voucherStatus(base, 0, '2027-04-01'), 'vencido');
  assert.equal(voucherStatus({ ...base, max_uses: 2 }, 2, '2027-01-01'), 'agotado');
  assert.equal(voucherStatus({ ...base, archived: 1 }, 0, '2027-01-01'), 'archivado');
});

test('usos: sólo pedidos no borrados, sin el pedido que se edita', () => {
  const orders = [
    { id: 'a', voucher_id: 'v1', deleted: 0 },
    { id: 'b', voucher_id: 'v1', deleted: 1 },
    { id: 'c', voucher_id: 'v2', deleted: 0 },
    { id: 'd', voucher_id: 'v1', deleted: 0 },
  ];
  assert.deepEqual(voucherOrders({ id: 'v1' }, orders).map((o) => o.id), ['a', 'd']);
  assert.deepEqual(voucherOrders({ id: 'v1' }, orders, 'a').map((o) => o.id), ['d']);
});

test('descuento por línea y total del pedido', () => {
  assert.equal(voucherLineAmount(50_000, 2000), 10_000);
  assert.equal(voucherLineAmount(0, 2000), 0);
  assert.equal(voucherLineAmount(12_345, 0), 0);
  assert.equal(
    orderVoucherAmount({
      items: [
        { selections: { voucher_amount: 10_000 } },
        { selections: {} },
        { selections: { voucher_amount: 2_469 } },
      ],
    }),
    12_469,
  );
});

test('el desglose separa el voucher de los otros descuentos', () => {
  // Lista 500, dto. de ítem 10% → 450, voucher 20% → 360.
  const breakdown = orderPriceBreakdown(
    {
      items: [
        {
          unit_price: 50_000,
          quantity: 1,
          total: 36_000,
          selections: { voucher_amount: 9_000 },
        },
      ],
    },
    [],
    () => 50_000,
  );
  assert.equal(breakdown.subtotal, 50_000);
  assert.equal(breakdown.other, 5_000);
  assert.equal(breakdown.voucher, 9_000);
  assert.equal(breakdown.subtotal - breakdown.other - breakdown.voucher, 36_000);
});

test('batchVoucherCodes sigue la numeración del prefijo', () => {
  assert.deepEqual(batchVoucherCodes('copa', 3, []), ['COPA01', 'COPA02', 'COPA03']);
  assert.deepEqual(
    batchVoucherCodes('COPARANQUELES', 2, ['COPARANQUELES01', 'COPARANQUELES04', 'OTRO09', 'COPARANQUELESX1']),
    ['COPARANQUELES05', 'COPARANQUELES06'],
  );
  assert.deepEqual(batchVoucherCodes('A1', 1, ['A1001']), ['A1002']);
  assert.equal(batchVoucherCodes('EV', 120, []).at(-1), 'EV120');
  assert.equal(batchVoucherCodes('EV', 120, [])[0], 'EV001');
});

test('voucherCodePrefix quita el número final', () => {
  assert.equal(voucherCodePrefix('COPARANQUELES04'), 'COPARANQUELES');
  assert.equal(voucherCodePrefix('iconic20'), 'ICONIC');
});
