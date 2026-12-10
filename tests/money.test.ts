import assert from 'node:assert/strict';
import test from 'node:test';

import {
  discounted,
  fixedLineTotals,
  increaseByPercent,
  lineTotals,
  margin,
  markup,
  orderDiscountPercent,
  parseDecimal,
  promoPrice,
  parseListPrices,
  parsePercent,
  percent,
  priceFromList,
  resolveListBasePrice,
  ratio,
  arsFromUsd,
  usdFromArs,
  fxAmounts,
  previewFx,
} from '../lib/money.ts';

test('parses money and percentages into safe integer units', () => {
  assert.equal(parseDecimal('680000,50'), 68_000_050);
  assert.equal(parseDecimal('15'), 1_500);
  assert.throws(() => parseDecimal('1.234,50'));
  assert.equal(percent(1_500), '15');
  assert.equal(parsePercent('15'), 1_500);
  assert.throws(() => parsePercent('15.00'));
});

test('converts dollars to pesos with the taken exchange rate', () => {
  assert.equal(arsFromUsd(10_000, 148_050), 14_805_000);
  assert.equal(arsFromUsd(5_000, 100_000), 5_000_000);
  assert.throws(() => arsFromUsd(10_000, 0));
});

test('converts pesos to dollars with the taken exchange rate', () => {
  assert.equal(usdFromArs(14_805_000, 148_050), 10_000);
  assert.equal(usdFromArs(100_000, 150_000), 67);
  assert.throws(() => usdFromArs(100_000, 0));
  assert.deepEqual(fxAmounts('ARS', 30_000_000, 150_000), { ars: 30_000_000, usd: 20_000 });
  assert.deepEqual(fxAmounts('USD', 20_000, 150_000), { ars: 30_000_000, usd: 20_000 });
  assert.deepEqual(previewFx('ARS', '300000', '1500'), { currency: 'USD', amount: 20_000 });
  assert.equal(previewFx('ARS', '300000', ''), null);
});

test('uses half-up rounding for basis-point calculations', () => {
  assert.equal(ratio(101, 5_000), 51);
  assert.equal(discounted(68_000_000, 1_500), 57_800_000);
});

test('increases amounts by a percentage with half-up rounding', () => {
  assert.equal(increaseByPercent(10_000, 1_000), 11_000);
  assert.equal(increaseByPercent(101, 5_000), 152);
  assert.throws(() => increaseByPercent(10_000, 0));
});

test('calculates line sale, cost and profit after discount', () => {
  assert.deepEqual(lineTotals(10_000, 6_000, 3, 1_000), {
    total: 27_000,
    cost: 18_000,
    profit: 9_000,
  });
});

test('calculates line sale from a fixed unit price', () => {
  assert.deepEqual(fixedLineTotals(8_500, 6_000, 3), {
    total: 25_500,
    cost: 18_000,
    profit: 7_500,
  });
});

test('la lista del pedido descuenta sobre el precio especial', () => {
  // Caso del pedido de Daniel González: 2 monturas a 370 especial, Good Polo 5%.
  assert.deepEqual(fixedLineTotals(37_000, 26_000, 2, 500), {
    total: 70_300,
    cost: 52_000,
    profit: 18_300,
  });
});

test('desglose con precio especial y lista encima', async () => {
  const { orderPriceBreakdown } = await import('../lib/money');
  const items = [
    { unit_price: 37000, quantity: 2, total: 70300, selections: { sale_mode: 'fixed', price_list_id: 'good' } },
    // Viejo: precio especial con la lista guardada pero sin descontar.
    { unit_price: 8000, quantity: 1, total: 8000, selections: { sale_mode: 'fixed', price_list_id: 'good' } },
  ];
  const listUnits = [44000, 10000];
  const out = orderPriceBreakdown(
    { items },
    [{ id: 'good', name: 'Good Polo', discount: 500 }],
    (index) => listUnits[index],
  );
  assert.equal(out.subtotal, 88000 + 10000);
  assert.deepEqual(out.lists, [{ id: 'good', name: 'Good Polo', discount: 500, amount: 3700 }]);
  assert.equal(out.other, 14000 + 2000);
  assert.equal(out.subtotal - 3700 - out.other, 70300 + 8000);
});

test('reports margin over sale and profitability over cost separately', () => {
  assert.equal(margin(10_000, 6_000), 40);
  assert.equal(markup(10_000, 6_000), 66.67);
  assert.equal(margin(0, 0), null);
  assert.equal(markup(1_000, 0), null);
});

test('reports the effective discount of an order from its lines', () => {
  assert.equal(
    orderDiscountPercent({
      total: 27_000,
      items: [{ unit_price: 10_000, quantity: 3 }],
    }),
    10,
  );
  assert.equal(
    orderDiscountPercent({
      total: 10_000,
      items: [{ unit_price: 10_000, quantity: 1 }],
    }),
    0,
  );
  assert.equal(
    orderDiscountPercent({
      total: 178_400,
      items: [
        { unit_price: 32_000, quantity: 4, list_unit_price: 40_000 },
        { unit_price: 10_000, quantity: 4, list_unit_price: 10_000 },
        { unit_price: 4_000, quantity: 4, list_unit_price: 4_000 },
      ],
    }),
    17.41,
  );
});

test('supports percentage and manual promotional prices', () => {
  assert.equal(
    promoPrice({ price: 10_000, promo_kind: 'percent', promo_value: 2_500 }),
    7_500,
  );
  assert.equal(
    promoPrice({ price: 10_000, promo_kind: 'manual', promo_value: 7_990 }),
    7_990,
  );
});

test('parses product list prices and applies % or exact amount', () => {
  assert.deepEqual(parseListPrices('{"a":9000,"b":-1}'), { a: 9000 });
  assert.equal(
    priceFromList(10_000, { id: 'a', discount: 1_000 }, {}),
    9_000,
  );
  assert.equal(
    priceFromList(10_000, { id: 'a', discount: 1_000 }, { a: 8_500 }),
    8_500,
  );
});

test('resolves base price from configured price lists', () => {
  const lists = [
    { id: 'list-ff', discount: 1_000 },
    { id: 'list-org', discount: 2_000 },
  ];
  const product = {
    price: 10_000,
    list_prices: { 'list-org': 7_500 },
    ff_discount: 1_500,
    ff_price: null as number | null,
    promo_kind: 'none',
    promo_value: 0,
  };
  assert.equal(resolveListBasePrice(product, 'list', lists), 10_000);
  assert.equal(resolveListBasePrice(product, 'list-ff', lists), 9_000);
  assert.equal(resolveListBasePrice(product, 'list-org', lists), 7_500);
  assert.equal(resolveListBasePrice(product, 'manual', lists, 8_000), 8_000);
  assert.throws(() => resolveListBasePrice(product, 'missing', lists));
});

test('la lista de precios descuenta también extras y opciones', async () => {
  const { listPercentForMode } = await import('../lib/money');
  const lists = [
    { id: 'good', discount: 500 },
    { id: 'list-friends-family', discount: 1000 },
  ];
  assert.equal(listPercentForMode('good', lists), 500);
  assert.equal(listPercentForMode('ff', lists), 1000);
  assert.equal(listPercentForMode('list', lists), 0);
  assert.equal(listPercentForMode('manual', lists), 0);
  // Casco 220 + extras 40 con 5%: 209 + 38 = 247 (= 260 − 5%).
  assert.equal(discounted(22000, 500) + discounted(4000, 500), 24700);
});

test('desglose del pedido: subtotal de lista, descuento de lista y otros', async () => {
  const { orderPriceBreakdown } = await import('../lib/money');
  const items = [
    // Lista Good Polo: 260 → 247.
    { unit_price: 24700, quantity: 1, total: 24700, selections: { price_list_id: 'good', sale_mode: 'percent' } },
    // Lista + 10% dto. por ítem: 165 → 156,75 → 141,08.
    { unit_price: 15675, quantity: 1, total: 14108, selections: { price_list_id: 'good', sale_mode: 'percent' } },
    // Precio especial sin lista: 100 → 80.
    { unit_price: 8000, quantity: 2, total: 16000, selections: { sale_mode: 'fixed' } },
  ];
  const listUnits = [26000, 16500, 10000];
  const out = orderPriceBreakdown(
    { items },
    [{ id: 'good', name: 'Good Polo', discount: 500 }],
    (index) => listUnits[index],
  );
  assert.equal(out.subtotal, 26000 + 16500 + 20000);
  assert.deepEqual(out.lists, [
    { id: 'good', name: 'Good Polo', discount: 500, amount: 1300 + 825 },
  ]);
  assert.equal(out.other, 15675 - 14108 + 4000);
  const total = items.reduce((sum, item) => sum + item.total, 0);
  assert.equal(out.subtotal - out.lists[0].amount - out.other, total);
});

test('al salir del precio especial el ítem vuelve al precio de lista', async () => {
  const { itemBaseUnitPrice } = await import('../lib/money');
  const lists = [{ id: 'good', discount: 500 }];
  const fixedZero = {
    unit_price: 0,
    selections: { sale_mode: 'fixed', list_unit_price: 46500 },
  };
  assert.equal(itemBaseUnitPrice(fixedZero, lists), 46500);
  assert.equal(
    itemBaseUnitPrice(
      { ...fixedZero, selections: { ...fixedZero.selections, price_list_id: 'good' } },
      lists,
    ),
    44175,
  );
  assert.equal(
    itemBaseUnitPrice(
      { unit_price: 24700, selections: { sale_mode: 'percent', list_unit_price: 26000 } },
      lists,
    ),
    24700,
  );
});
