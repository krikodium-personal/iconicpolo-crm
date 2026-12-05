import assert from 'node:assert/strict';
import test from 'node:test';
import { stockUnitCost } from '../lib/configure.ts';

import {
  accountInflow,
  accountLedger,
  allocateShares,
  amountIn,
  ledgerFilter,
  ledgerSummary,
  assertCashoutFits,
  assertSharesComplete,
  cashoutLimit,
  cashoutsByMonth,
  financialSituation,
  monthlyResults,
  orderCostAttributionByPartner,
  orderCostRecovered,
  orderCostRecoveryByPartner,
  orderMakeToOrderCost,
  partnerBalances,
  partnerRemaining,
  remainingProfit,
  resultDetail,
  cashBreakdown,
  shareLabel,
  totalsOf,
  yearSheet,
} from '../lib/account.ts';
import type {
  AccountExpense,
  Item,
  Movement,
  Order,
  Partner,
  PartnerCashout,
  Product,
} from '../lib/types.ts';

const partners: Partner[] = [
  { id: 'ivan', name: 'Ivan', share: 5000, archived: 0, version: 1 },
  { id: 'pablo', name: 'Pablo', share: 5000, archived: 0, version: 1 },
];

function order(
  id: string,
  date: string,
  total: number,
  cost: number,
  status = 'cerrado',
  paidPartnerId = 'ivan',
  costPartnerId = '',
): Order {
  return {
    id,
    number: id,
    customer_id: 'c1',
    date,
    delivery: '',
    status,
    paid: total,
    paid_partner_id: total > 0 ? paidPartnerId : '',
    cost_partner_id: costPartnerId,
    invoice: 1,
    notes: '',
    currency: 'USD',
    shipping_carrier: '',
    shipping_amount: 0,
    total,
    cost,
    archived: 0,
    deleted: 0,
    version: 1,
    items: [],
  };
}

test('monthly result subtracts product cost, marketing and commissions', () => {
  const expenses: AccountExpense[] = [
    {
      id: 'e1',
      kind: 'mkt',
      amount: 82_000,
      date: '2026-01-12',
      notes: '',
      created_at: '',
    },
    {
      id: 'e2',
      kind: 'comisiones',
      amount: 9_500,
      date: '2026-01-20',
      notes: '',
      created_at: '',
    },
  ];
  const rows = monthlyResults(
    [
      order('o1', '2026-01-05', 828_185, 453_900),
      order('o2', '2026-01-18', 0, 0, 'abierto'),
    ],
    expenses,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.label, 'Enero');
  assert.equal(rows[0]?.billed, 828_185);
  assert.equal(rows[0]?.cost, 453_900);
  assert.equal(rows[0]?.grossProfit, 828_185 - 453_900);
  assert.equal(rows[0]?.mkt, 82_000);
  assert.equal(rows[0]?.commissions, 9_500);
  assert.equal(rows[0]?.profit, 282_785);
  assert.equal(rows[0]?.margin, 34.15);
});

test('gross profit is billed minus cost of collected sales', () => {
  const unpaidWin: Order = {
    ...order('open', '2026-03-03', 80_000, 30_000, 'abierto'),
    paid: 0,
    paid_partner_id: '',
  };
  const rows = monthlyResults(
    [
      order('win', '2026-03-01', 100_000, 40_000),
      order('loss', '2026-03-02', 20_000, 50_000),
      unpaidWin,
    ],
    [],
  );
  assert.equal(rows[0]?.billed, 120_000);
  assert.equal(rows[0]?.cost, 90_000);
  // Facturación − costo de lo cobrado: la pérdida resta y lo no cobrado no entra.
  assert.equal(rows[0]?.grossProfit, 30_000);
  assert.equal(rows[0]?.profit, 30_000);
});

test('sponsorship orders count as marketing and debit the account', () => {
  const sponsor: Order = {
    ...order('s1', '2026-02-03', 0, 30_000, 'entregado'),
    kind: 'sponsoreo',
  };
  const quote: Order = {
    ...order('s2', '2026-02-04', 0, 50_000, 'cotización'),
    kind: 'sponsoreo',
  };
  const sale = order('o1', '2026-02-05', 100_000, 40_000);
  const rows = monthlyResults(
    [sponsor, quote, sale],
    [{ id: 'm1', kind: 'mkt', amount: 5_000, date: '2026-02-10', notes: '', created_at: '' }],
    [
      {
        id: 'ad1',
        concept: 'gasto_publicitario',
        detail: 'Ads',
        partner_id: 'ivan',
        amount: 8_000,
        currency: 'USD',
        date: '2026-02-12',
        created_at: '',
      },
    ],
    'USD',
  );
  assert.equal(rows[0]?.billed, 100_000);
  assert.equal(rows[0]?.cost, 40_000);
  assert.equal(rows[0]?.grossProfit, 60_000);
  assert.equal(rows[0]?.mkt, 43_000);
  assert.equal(rows[0]?.sponsorship, 30_000);
  assert.equal(rows[0]?.profit, 17_000);
  assert.equal(rows[0]?.orders, 2);
  assert.equal(totalsOf(rows).sponsorship, 30_000);
  assert.equal(totalsOf(rows).grossProfit, 60_000);
  const ledger = accountLedger(rows, [], partners, [], 'USD', new Map(), [
    sponsor,
    quote,
    sale,
  ]);
  assert.deepEqual(
    ledger.filter((entry) => entry.kind === 'cobro').map((e) => e.order_id),
    ['o1'],
  );
  const outflow = ledger.find((entry) => entry.order_id === 's1');
  assert.equal(outflow?.kind, 'movimiento');
  assert.equal(outflow?.amount, -30_000);
  assert.equal(outflow?.label, 'Sponsoreo · s1');
  assert.equal(ledger.some((entry) => entry.order_id === 's2'), false);
  assert.equal(ledger.at(-1)?.balance, 70_000);
});

test('supplier payments on sponsored orders do not double the sponsoreo outflow', () => {
  const sponsor: Order = {
    ...order('fundacion', '2026-11-05', 0, 12_000, 'entregado'),
    kind: 'sponsoreo',
    paid: 0,
    paid_partner_id: '',
  };
  const sale = order('o1', '2026-11-06', 100_000, 40_000);
  const payment = {
    id: 'pay-sponsor',
    concept: 'pago_proveedor' as const,
    detail: 'Casco',
    partner_id: 'ivan',
    supplier_id: 'sup1',
    order_id: 'fundacion',
    amount: 12_000,
    currency: 'USD',
    date: '2026-11-13',
    created_at: '',
  };
  const stockPayment = {
    id: 'pay-stock',
    concept: 'pago_proveedor' as const,
    detail: 'Stock cascos',
    partner_id: 'ivan',
    supplier_id: 'sup1',
    stock_movement_id: 'load1',
    amount: 5_000,
    currency: 'USD',
    date: '2026-11-01',
    created_at: '',
  };
  const rows = monthlyResults([sponsor, sale], [], [], 'USD');
  assert.equal(rows[0]?.sponsorship, 12_000);
  assert.equal(rows[0]?.cost, 40_000);
  assert.equal(rows[0]?.mkt, 12_000);
  const ledger = accountLedger(
    rows,
    [],
    partners,
    [payment, stockPayment],
    'USD',
    new Map([['sup1', 'Martin']]),
    [sponsor, sale],
  );
  const sponsorRows = ledger.filter((entry) => entry.order_id === 'fundacion');
  assert.equal(sponsorRows.length, 1);
  assert.equal(sponsorRows[0]?.source, 'sponsoreo');
  assert.equal(sponsorRows[0]?.amount, -12_000);
  assert.equal(
    ledger.some((entry) => entry.id === 'pay-sponsor'),
    false,
  );
  assert.equal(
    ledger.some((entry) => entry.id === 'pay-stock'),
    true,
  );
  // Cobro 100k − sponsoreo 12k − stock 5k = 83k (sin restar otra vez el pago del sponsoreo).
  assert.equal(ledger.at(-1)?.balance, 83_000);
  const leftover = remainingProfit(
    accountInflow(totalsOf(rows)),
    [],
    [payment, stockPayment],
    'USD',
    [sponsor, sale],
  );
  // En cuenta: 100k − mkt/sponsoreo 12k − stock 5k = 83k.
  assert.equal(leftover, 83_000);
  const situation = financialSituation(
    totalsOf(rows).profit,
    partners,
    [],
    [sponsor, sale],
    [],
    [],
    [payment, stockPayment],
    'USD',
  );
  // Pagó el stock (5k) y el casco del sponsoreo (12k). El sponsoreo es gasto
  // hundido: esos 12k se le devuelven aunque el pedido no se cobre.
  assert.equal(situation[0]?.investment, 17_000);
  assert.equal(situation[0]?.recovered, 12_000);
});

test('ledger lists each customer payment with its own date and partner', () => {
  const paidOrder = order('o1', '2026-01-05', 100_000, 40_000);
  const ledger = accountLedger(
    [],
    [],
    partners,
    [],
    'USD',
    new Map(),
    [paidOrder],
    new Map(),
    [
      {
        id: 'p1',
        order_id: 'o1',
        amount: 60_000,
        partner_id: 'ivan',
        date: '2026-01-05',
        created_at: '',
      },
      {
        id: 'p2',
        order_id: 'o1',
        amount: 40_000,
        partner_id: 'pablo',
        date: '2026-01-20',
        created_at: '',
        created_by: 'ivan',
      },
    ],
  );
  const cobros = ledger.filter((entry) => entry.kind === 'cobro');
  assert.deepEqual(
    cobros.map((entry) => [entry.date, entry.amount, entry.partner]),
    [
      ['2026-01-05', 60_000, 'Ivan'],
      ['2026-01-20', 40_000, 'Pablo'],
    ],
  );
  assert.equal(cobros[1]?.actor, 'Ivan');
  assert.deepEqual(
    cobros.map((entry) => [entry.source, entry.id, entry.order_id]),
    [
      ['payment', 'p1', 'o1'],
      ['payment', 'p2', 'o1'],
    ],
  );
  assert.equal(ledger.at(-1)?.balance, 100_000);
});

test('ledger orders same-day movements by load time', () => {
  const entry = (id: string, created_at: string) => ({
    id,
    concept: 'pago_proveedor' as const,
    detail: id,
    partner_id: 'ivan',
    amount: 1_000,
    currency: 'USD' as const,
    date: '2026-10-02',
    created_at,
  });
  const ledger = accountLedger([], [], partners, [
    entry('tarde', '2026-10-02T18:00:00.000Z'),
    entry('temprano', '2026-10-02T12:00:00.000Z'),
    { ...entry('ayer', '2026-10-01T23:00:00.000Z'), date: '2026-10-01' },
  ]);
  assert.deepEqual(
    [...ledger].reverse().map((row) => row.label.split(' · ').at(-1)),
    ['tarde', 'temprano', 'ayer'],
  );
});

test('ledger credits order cobros and debits partner cashouts', () => {
  const paidOrder = order('o1', '2026-01-05', 100_000, 40_000);
  const results = monthlyResults([paidOrder], []);
  const cashouts: PartnerCashout[] = [
    {
      id: 'c1',
      partner_id: 'ivan',
      amount: 20_000,
      date: '2026-01-18',
      notes: 'Retiro',
      created_at: '',
    },
  ];
  const ledger = accountLedger(
    results,
    cashouts,
    partners,
    [],
    'USD',
    new Map(),
    [paidOrder],
    new Map([['c1', 'Cliente Uno']]),
  );
  assert.equal(ledger[0]?.kind, 'cobro');
  assert.equal(ledger[0]?.amount, 100_000);
  assert.equal(ledger[0]?.partner, 'Ivan');
  assert.equal(ledger[0]?.order_id, 'o1');
  assert.equal(ledger[0]?.notes, 'Cliente Uno');
  assert.equal(ledger[1]?.kind, 'cashout');
  assert.equal(ledger[1]?.amount, -20_000);
  assert.equal(ledger[1]?.partner, 'Ivan');
  assert.equal(ledger.at(-1)?.balance, 80_000);
  const caja = cashoutsByMonth(cashouts, partners, 2026);
  assert.equal(caja[0]?.label, 'Enero');
  assert.equal(caja[0]?.byPartner.ivan, 20_000);
  assert.equal(caja[0]?.byPartner.pablo, 0);
});

test('collected orders count even if they are still open', () => {
  const paidOpen = order('o1', '2026-03-12', 40_000, 15_000, 'nuevo');
  const unpaidClosed = order('o2', '2026-03-12', 80_000, 20_000, 'cerrado');
  unpaidClosed.paid = 0;
  const quote = order('o3', '2026-03-12', 60_000, 10_000, 'cotización');
  const rows = monthlyResults([paidOpen, unpaidClosed, quote], []);
  assert.equal(rows[0]?.billed, 40_000);
  assert.equal(rows[0]?.cost, 15_000);
  assert.equal(rows[0]?.profit, 25_000);
  assert.equal(rows[0]?.orders, 1);
});

test('deleted orders are excluded from monthly results', () => {
  const live = order('o1', '2026-04-02', 50_000, 20_000);
  const gone = order('o2', '2026-04-02', 90_000, 30_000);
  gone.deleted = 1;
  const archived = order('o3', '2026-04-02', 70_000, 10_000);
  archived.archived = 1;
  const rows = monthlyResults([live, gone, archived], []);
  assert.equal(rows[0]?.billed, 50_000);
  assert.equal(rows[0]?.cost, 20_000);
  assert.equal(rows[0]?.orders, 1);
});

test('ledger includes partner-paid account movements', () => {
  const paidOrder = order('o1', '2026-01-05', 100_000, 40_000);
  const results = monthlyResults([paidOrder], []);
  const ledger = accountLedger(
    results,
    [],
    partners,
    [
      {
        id: 'm1',
        concept: 'pago_proveedor',
        detail: 'Cuero crupon',
        partner_id: 'ivan',
        supplier_id: 'sup1',
        order_id: 'o1',
        amount: 10_000,
        currency: 'USD',
        date: '2026-01-10',
        created_at: '',
      },
    ],
    'USD',
    new Map([['sup1', 'Talabarteria']]),
    [paidOrder],
  );
  assert.equal(ledger[0]?.kind, 'cobro');
  assert.equal(ledger[0]?.amount, 100_000);
  assert.equal(ledger[1]?.kind, 'movimiento');
  assert.equal(ledger[1]?.label, 'Pago proveedor · Talabarteria · Cuero crupon');
  assert.equal(ledger[1]?.concept, 'pago_proveedor');
  assert.equal(ledger[1]?.amount, -10_000);
  assert.equal(ledger[1]?.partner, 'Ivan');
  assert.equal(ledger[1]?.order_id, 'o1');
  assert.equal(ledger[1]?.notes, 'Pedido o1');
  assert.equal(ledger.at(-1)?.balance, 90_000);
});

test('year sheet fills every month and remaining profit subtracts cashouts', () => {
  const rows = monthlyResults(
    [order('o1', '2026-01-05', 100_000, 40_000)],
    [],
  );
  const sheet = yearSheet(2026, rows);
  assert.equal(sheet.length, 12);
  assert.equal(sheet[0]?.profit, 60_000);
  assert.equal(sheet[1]?.label, 'Febrero');
  assert.equal(sheet[1]?.profit, 0);
  const totals = totalsOf(rows);
  // En cuenta no resta el costo del pedido (40_000): solo cobros − cashouts.
  assert.equal(accountInflow(totals), 100_000);
  const leftover = remainingProfit(accountInflow(totals), [
    {
      id: 'c1',
      partner_id: 'ivan',
      amount: 25_000,
      date: '2026-01-20',
      notes: '',
      created_at: '',
    },
  ]);
  assert.equal(leftover, 75_000);
  assert.throws(
    () => assertCashoutFits(leftover, 80_000),
    /queda en cuenta/,
  );
  assert.doesNotThrow(() => assertCashoutFits(leftover, 75_000));
});

test('en cuenta ignores order cost and only counts paid movements', () => {
  const rows = monthlyResults(
    [
      order('o1', '2026-09-15', 45_000, 33_000),
      order('o2', '2026-09-15', 45_000, 33_000),
    ],
    [],
    [
      {
        id: 'm1',
        concept: 'pago_proveedor',
        detail: 'Cascos',
        partner_id: 'ivan',
        supplier_id: '',
        order_id: '',
        amount: 60_000,
        currency: 'USD',
        date: '2026-09-18',
        created_at: '',
      },
    ],
    'USD',
  );
  // Pago a proveedor sin pedido ni stock: gasto hundido, resta de la ganancia.
  assert.equal(totalsOf(rows).operating, 60_000);
  const leftover = remainingProfit(
    accountInflow(totalsOf(rows)),
    [],
    [
      {
        id: 'm1',
        concept: 'pago_proveedor',
        detail: 'Cascos',
        partner_id: 'ivan',
        supplier_id: '',
        order_id: '',
        amount: 60_000,
        currency: 'USD',
        date: '2026-09-18',
        created_at: '',
      },
    ],
    'USD',
  );
  // +90_000 cobros − 60_000 movimiento (sin −66_000 de costo de pedidos)
  assert.equal(leftover, 30_000);
});

test('partner shares must add up to 100 percent', () => {
  assert.equal(shareLabel(5000), '50%');
  assert.doesNotThrow(() => assertSharesComplete(partners));
  assert.throws(
    () =>
      assertSharesComplete([
        { ...partners[0]!, share: 4000 },
        partners[1]!,
      ]),
    /sumar 100/,
  );
  const leftover = 280_00;
  const profit = 280_00;
  assert.equal(partnerRemaining(profit, partners[0]!, [], partners), 140_00);
  assert.equal(cashoutLimit(partners[0], profit, [], partners), 140_00);
  assert.equal(
    cashoutLimit(
      partners[0],
      profit,
      [
        {
          id: 'c1',
          partner_id: 'ivan',
          amount: 40_00,
          date: '2026-01-20',
          notes: '',
          created_at: '',
        },
      ],
      partners,
    ),
    100_00,
  );
  const odd = allocateShares(101, partners);
  assert.equal(odd.get('ivan'), 51);
  assert.equal(odd.get('pablo'), 50);
  assert.equal(
    cashoutLimit(
      { ...partners[0]!, share: 0 },
      profit,
      [],
      [{ ...partners[0]!, share: 0 }, { ...partners[1]!, share: 0 }],
    ),
    0,
  );
  const [ivan] = partnerBalances(profit, partners, []);
  assert.equal(ivan?.assigned, 140_00);
  assert.equal(ivan?.available, 140_00);
  assert.equal(leftover, 280_00);
});

test('year totals keep the same profit formula', () => {
  const rows = monthlyResults(
    [
      order('o1', '2026-01-05', 50_000, 20_000),
      order('o2', '2026-02-05', 80_000, 30_000),
    ],
    [
      {
        id: 'e1',
        kind: 'mkt',
        amount: 5_000,
        date: '2026-02-10',
        notes: '',
        created_at: '',
      },
    ],
  );
  const year = totalsOf(rows);
  assert.equal(year.billed, 130_000);
  assert.equal(year.cost, 50_000);
  assert.equal(year.mkt, 5_000);
  assert.equal(year.profit, 75_000);
});

test('financial situation: cost recovery + profit split', () => {
  const christian: Partner = {
    id: 'christian',
    name: 'Christian',
    share: 5000,
    archived: 0,
    version: 1,
  };
  const duo: Partner[] = [
    { id: 'ivan', name: 'Ivan', share: 5000, archived: 0, version: 1 },
    christian,
  ];
  const products: Pick<Product, 'id' | 'cost'>[] = [
    { id: 'casco', cost: 20_000 },
  ];
  const movements: Pick<
    Movement,
    'product_id' | 'quantity' | 'cost_paid' | 'paid_partner_id'
  >[] = [
    {
      product_id: 'casco',
      quantity: 1,
      cost_paid: 1,
      paid_partner_id: 'ivan',
    },
  ];
  const sale = order(
    'o-casco',
    '2026-03-01',
    30_000,
    20_000,
    'entregado',
    'ivan',
    'ivan',
  );
  const profit = totalsOf(monthlyResults([sale], [])).profit;
  assert.equal(profit, 10_000);
  assert.equal(orderCostRecovered(sale), 20_000);
  const rows = financialSituation(
    profit,
    duo,
    [],
    [sale],
    movements,
    products,
  );
  const ivan = rows.find((row) => row.partner.id === 'ivan');
  const cris = rows.find((row) => row.partner.id === 'christian');
  assert.equal(ivan?.investment, 20_000);
  assert.equal(ivan?.recovered, 20_000);
  assert.equal(ivan?.pending, 0);
  assert.equal(ivan?.profit, 5_000);
  assert.equal(ivan?.settlement, 25_000);
  assert.equal(cris?.investment, 0);
  assert.equal(cris?.recovered, 0);
  assert.equal(cris?.profit, 5_000);
  assert.equal(cris?.settlement, 5_000);
});

test('special unit cost overrides the list cost for stock investment', () => {
  const ivan: Partner = { id: 'ivan', name: 'Ivan', share: 10000, archived: 0, version: 1 };
  const products = [{ id: 'casco', cost: 20_000 }];
  const invested = (unit_cost?: number) =>
    financialSituation(0, [ivan], [], [], [
      { product_id: 'casco', quantity: 2, cost_paid: 1, paid_partner_id: 'ivan', unit_cost },
    ], products)[0]?.investment;
  assert.equal(invested(), 40_000);
  assert.equal(invested(0), 40_000);
  assert.equal(invested(15_000), 30_000);
  const linked = financialSituation(0, [ivan], [], [], [
    { id: 'carga', product_id: 'casco', quantity: 2, cost_paid: 1, paid_partner_id: 'ivan' },
  ], products, [{
    id: 'pago', concept: 'pago_proveedor', detail: 'Casco · 2 uds.', partner_id: 'ivan',
    stock_movement_id: 'carga', amount: 40_000, currency: 'USD', date: '2026-03-01', created_at: '',
  }], 'USD')[0]?.investment;
  assert.equal(linked, 40_000);
  assert.deepEqual(stockUnitCost({ category: 'Cascos', cost: 20_000 }, {}, 15_000), {
    cost: 15_000,
    pending: false,
  });
  assert.deepEqual(stockUnitCost({ category: 'Cascos', cost: 20_000 }), {
    cost: 20_000,
    pending: false,
  });
});

test('cost is recovered only while the order is fully paid', () => {
  const ivan: Partner = {
    id: 'ivan',
    name: 'Ivan',
    share: 10000,
    archived: 0,
    version: 1,
  };
  const paid = order('o1', '2026-03-01', 30_000, 20_000, 'entregado', 'ivan', 'ivan');
  const partial: Order = { ...paid, paid: 15_000 };
  const unpaid: Order = { ...paid, paid: 0, paid_partner_id: '' };
  const raised: Order = { ...paid, total: 40_000 };
  assert.equal(orderCostRecovered(paid), 20_000);
  assert.equal(orderCostRecovered(partial), 0);
  assert.equal(orderCostRecovered(unpaid), 0);
  assert.equal(orderCostRecovered(raised), 0);
  const recovered = (o: Order) =>
    financialSituation(0, [ivan], [], [o], [], [])[0]?.recovered;
  assert.equal(recovered(paid), 20_000);
  assert.equal(recovered(partial), 0);
  assert.equal(recovered(unpaid), 0);
});

function line(
  orderId: string,
  id: string,
  cost: number,
  selections: Item['selections'],
): Item {
  return {
    id,
    order_id: orderId,
    product_id: 'p1',
    name: id,
    sku: id,
    selections: { options: [], attributes: {}, ...selections },
    unit_price: cost,
    unit_cost: cost,
    quantity: 1,
    discount: 0,
    total: cost,
    cost,
  };
}

test('stock cost recovers to the partner who paid the inbound load', () => {
  const sale = {
    ...order('o-stock', '2026-04-01', 50_000, 20_000, 'entregado', 'pablo', ''),
    items: [
      line('o-stock', 'i1', 20_000, {
        options: [],
        attributes: {},
        from_stock: true,
        stock_load_id: 'load-1',
      }),
    ],
  };
  const movements = [
    {
      id: 'load-1',
      product_id: 'p1',
      quantity: 1,
      cost_paid: 1,
      paid_partner_id: 'ivan',
    },
  ];
  assert.equal(orderMakeToOrderCost(sale), 0);
  assert.deepEqual(
    [...orderCostRecoveryByPartner(sale, movements)],
    [['ivan', 20_000]],
  );
  const rows = financialSituation(0, partners, [], [sale], movements, [
    { id: 'p1', cost: 20_000 },
  ]);
  assert.equal(rows.find((r) => r.partner.id === 'ivan')?.recovered, 20_000);
  assert.equal(rows.find((r) => r.partner.id === 'pablo')?.recovered, 0);
});

test('make-to-order cost recovers to item cost_partner_id when there is no supplier payment', () => {
  const sale = {
    ...order('o-mto', '2026-04-01', 50_000, 30_000, 'entregado', 'ivan', ''),
    items: [
      line('o-mto', 'i1', 30_000, {
        options: [],
        attributes: {},
        make_to_order: true,
        cost_partner_id: 'pablo',
      }),
    ],
  };
  assert.equal(orderMakeToOrderCost(sale), 30_000);
  assert.deepEqual([...orderCostRecoveryByPartner(sale, [])], [['pablo', 30_000]]);
});

test('make-to-order recovery uses order supplier payments over cost_partner_id', () => {
  const sale = {
    ...order('o-mto-pay', '2026-04-01', 50_000, 30_000, 'entregado', 'ivan', ''),
    items: [
      line('o-mto-pay', 'i1', 30_000, {
        options: [],
        attributes: {},
        make_to_order: true,
        cost_partner_id: 'pablo',
      }),
    ],
  };
  const entries = [
    {
      id: 'pay-1',
      concept: 'pago_proveedor' as const,
      detail: '4 monturas',
      partner_id: 'ivan',
      order_id: 'o-mto-pay',
      amount: 30_000,
      currency: 'USD' as const,
      date: '2026-04-01',
      created_at: '',
    },
  ];
  assert.deepEqual(
    [...orderCostAttributionByPartner(sale, [], entries, 'USD')],
    [['ivan', 30_000]],
  );
  assert.deepEqual(
    [...orderCostRecoveryByPartner(sale, [], entries, 'USD')],
    [['ivan', 30_000]],
  );
});

test('mixed order adds stock load recovery plus production supplier payments', () => {
  const sale = {
    ...order('o-mix', '2026-04-01', 100_000, 50_000, 'entregado', 'ivan', ''),
    items: [
      line('o-mix', 'stock', 20_000, {
        options: [],
        attributes: {},
        from_stock: true,
        stock_load_id: 'load-a',
      }),
      line('o-mix', 'mto', 30_000, {
        options: [],
        attributes: {},
        make_to_order: true,
      }),
    ],
  };
  const movements = [
    {
      id: 'load-a',
      product_id: 'p1',
      quantity: 1,
      cost_paid: 1,
      paid_partner_id: 'ivan',
    },
  ];
  const entries = [
    {
      id: 'pay-mto',
      concept: 'pago_proveedor' as const,
      detail: 'Producción',
      partner_id: 'pablo',
      order_id: 'o-mix',
      amount: 30_000,
      currency: 'USD' as const,
      date: '2026-04-01',
      created_at: '',
    },
  ];
  assert.equal(orderMakeToOrderCost(sale), 30_000);
  const attribution = orderCostAttributionByPartner(
    sale,
    movements,
    entries,
    'USD',
  );
  assert.equal(attribution.get('ivan'), 20_000);
  assert.equal(attribution.get('pablo'), 30_000);
  const rows = financialSituation(
    0,
    partners,
    [],
    [sale],
    movements,
    [{ id: 'p1', cost: 20_000 }],
    entries,
    'USD',
  );
  assert.equal(rows.find((r) => r.partner.id === 'ivan')?.recovered, 20_000);
  assert.equal(rows.find((r) => r.partner.id === 'pablo')?.recovered, 30_000);
});

test('legacy order.cost_partner_id still recovers make-to-order lines without item partner', () => {
  const sale = {
    ...order('o-legacy', '2026-04-01', 50_000, 30_000, 'entregado', 'ivan', 'pablo'),
    items: [
      line('o-legacy', 'i1', 30_000, {
        options: [],
        attributes: {},
        make_to_order: true,
      }),
    ],
  };
  assert.deepEqual([...orderCostRecoveryByPartner(sale, [])], [['pablo', 30_000]]);
});

test('stock-linked supplier payments are not counted as make-to-order recovery', () => {
  const sale = {
    ...order('o-stock-pay', '2026-04-01', 50_000, 20_000, 'entregado', 'ivan', ''),
    items: [
      line('o-stock-pay', 'i1', 20_000, {
        options: [],
        attributes: {},
        from_stock: true,
        stock_load_id: 'load-1',
      }),
    ],
  };
  const movements = [
    {
      id: 'load-1',
      product_id: 'p1',
      quantity: 1,
      cost_paid: 1,
      paid_partner_id: 'ivan',
    },
  ];
  const entries = [
    {
      id: 'pay-stock',
      concept: 'pago_proveedor' as const,
      detail: 'Carga stock',
      partner_id: 'pablo',
      order_id: 'o-stock-pay',
      stock_movement_id: 'load-1',
      amount: 20_000,
      currency: 'USD' as const,
      date: '2026-04-01',
      created_at: '',
    },
  ];
  // El costo se recupera una sola vez, para quien pagó la carga según su
  // pago registrado (no se suma además como producción a medida).
  assert.deepEqual(
    [...orderCostAttributionByPartner(sale, movements, entries, 'USD')],
    [['pablo', 20_000]],
  );
});

test('a stock load paid by several partners recovers cost by what each paid', () => {
  const sale = {
    ...order('o-split', '2026-04-01', 30_000, 1_254, 'entregado', 'ivan', ''),
    items: [
      line('o-split', 'i1', 1_254, {
        options: [],
        attributes: {},
        from_stock: true,
        stock_load_id: 'load-caps',
      }),
    ],
  };
  const movements = [
    { id: 'load-caps', product_id: 'caps', quantity: 20, cost_paid: 1, paid_partner_id: 'ivan' },
  ];
  const pay = (id: string, partner: string, usd: number) => ({
    id,
    concept: 'pago_proveedor' as const,
    detail: 'Gorras',
    partner_id: partner,
    order_id: '',
    stock_movement_id: '',
    stock_movement_ids: ['load-caps', 'load-other'],
    amount: usd * 1555,
    currency: 'ARS' as const,
    amount_ars: usd * 1555,
    amount_usd: usd,
    date: '2026-04-01',
    created_at: '',
  });
  const entries = [pay('p1', 'kriko', 9_435), pay('p2', 'ivan', 9_375)];
  const result = orderCostAttributionByPartner(sale, movements, entries, 'USD');
  assert.equal(result.get('kriko'), 629);
  assert.equal(result.get('ivan'), 625);
  assert.equal((result.get('kriko') || 0) + (result.get('ivan') || 0), 1_254);
});

test('unpaid stock load does not recover that cost portion', () => {
  const sale = {
    ...order('o-unpaid', '2026-04-01', 50_000, 20_000, 'entregado', 'ivan', 'pablo'),
    items: [
      line('o-unpaid', 'i1', 20_000, {
        options: [],
        attributes: {},
        from_stock: true,
        stock_load_id: 'load-free',
      }),
    ],
  };
  const movements = [
    {
      id: 'load-free',
      product_id: 'p1',
      quantity: 1,
      cost_paid: 0,
      paid_partner_id: '',
    },
  ];
  assert.equal(orderMakeToOrderCost(sale), 0);
  assert.equal(orderCostRecoveryByPartner(sale, movements).size, 0);
  assert.equal(
    financialSituation(0, partners, [], [sale], movements, [
      { id: 'p1', cost: 20_000 },
    ]).find((r) => r.partner.id === 'pablo')?.recovered,
    0,
  );
});

test('converts account entries to the board currency with the stored equivalents', () => {
  const ars = { amount: 30_000_000, currency: 'ARS', amount_ars: 30_000_000, amount_usd: 20_000 };
  const usd = { amount: 20_000, currency: 'USD', amount_ars: 30_000_000, amount_usd: 20_000 };
  assert.equal(amountIn(ars, 'USD'), 20_000);
  assert.equal(amountIn(ars, 'ARS'), 30_000_000);
  assert.equal(amountIn(usd, 'ARS'), 30_000_000);
  assert.equal(amountIn({ amount: 5_000, currency: 'ARS' }, 'USD'), 0);
});

test('summarizes ledger collections and outflows per partner in the board currency', () => {
  const summary = ledgerSummary(
    [
      { amount: 100_000, currency: 'USD', partner: 'Ivan' },
      { amount: -30_000, currency: 'USD', partner: 'Ivan' },
      { amount: -30_000_000, currency: 'ARS', amount_usd: 20_000, partner: 'Christian' },
      { amount: -5_000, currency: 'USD' },
    ],
    'USD',
  );
  assert.deepEqual(
    summary.rows.map((row) => [row.partner, row.collected, row.outflow, row.count]),
    [
      ['Christian', 0, 20_000, 1],
      ['Ivan', 100_000, 30_000, 2],
      ['Sin socio', 0, 5_000, 1],
    ],
  );
  assert.equal(summary.collected, 100_000);
  assert.equal(summary.outflow, 55_000);
  assert.equal(summary.count, 4);
});

test('filters the ledger entries behind a summary cell', () => {
  const entries = [
    { amount: 100_000, currency: 'USD', partner: 'Ivan' },
    { amount: -30_000, currency: 'USD', partner: 'Ivan' },
    { amount: -30_000_000, currency: 'ARS', amount_usd: 20_000, partner: 'Christian' },
    { amount: -5_000, currency: 'USD' },
  ];
  const amounts = (focus: Parameters<typeof ledgerFilter>[2]) =>
    ledgerFilter(entries, 'USD', focus).map((entry) => entry.amount);
  assert.deepEqual(amounts({ partner: 'Ivan', kind: 'egresos' }), [-30_000]);
  assert.deepEqual(amounts({ partner: 'Ivan', kind: 'todos' }), [100_000, -30_000]);
  assert.deepEqual(amounts({ partner: 'Sin socio', kind: 'egresos' }), [-5_000]);
  assert.deepEqual(amounts({ partner: null, kind: 'cobros' }), [100_000]);
  assert.deepEqual(amounts({ partner: null, kind: 'egresos' }), [-30_000, -30_000_000, -5_000]);
});

test('ads, extras and others reduce profit once and cash once', () => {
  const sale = order('o1', '2026-03-05', 100_000, 40_000);
  const base = { detail: '', partner_id: 'ivan', currency: 'USD' as const, created_at: '' };
  const entries = [
    { ...base, id: 'ad', concept: 'gasto_publicitario' as const, amount: 8_000, date: '2026-03-10' },
    { ...base, id: 'ex', concept: 'gastos_extras' as const, amount: 3_000, date: '2026-03-11' },
    { ...base, id: 'ot', concept: 'otros' as const, amount: 2_000, date: '2026-03-12' },
    { ...base, id: 'sup', concept: 'pago_proveedor' as const, amount: 40_000, date: '2026-03-04', order_id: 'o1' },
  ];
  const rows = monthlyResults([sale], [], entries, 'USD');
  assert.equal(rows[0]?.mkt, 8_000);
  assert.equal(rows[0]?.operating, 5_000);
  // 100k − costo 40k − publicidad 8k − operativos 5k.
  assert.equal(rows[0]?.profit, 47_000);
  assert.equal(totalsOf(rows).operating, 5_000);
  const leftover = remainingProfit(accountInflow(totalsOf(rows)), [], entries, 'USD', [sale]);
  // Caja: cobro 100k − proveedor 40k − publicidad 8k − extras 3k − otros 2k.
  assert.equal(leftover, 47_000);
  const ledger = accountLedger(rows, [], partners, entries, 'USD', new Map(), [sale]);
  assert.equal(ledger.at(-1)?.balance, leftover);
});

test('sunk costs are refunded to whoever paid them', () => {
  const sale = order('o1', '2026-03-05', 100_000, 40_000, 'cerrado', 'ivan', 'pablo');
  const base = { detail: '', currency: 'USD' as const, created_at: '' };
  const entries = [
    { ...base, id: 'ad', concept: 'gasto_publicitario' as const, partner_id: 'ivan', amount: 8_000, date: '2026-03-10' },
    { ...base, id: 'ex', concept: 'gastos_extras' as const, partner_id: 'pablo', amount: 2_000, date: '2026-03-11' },
  ];
  const profit = totalsOf(monthlyResults([sale], [], entries, 'USD')).profit;
  // 100k − costo 40k − publicidad 8k − extras 2k.
  assert.equal(profit, 50_000);
  const rows = financialSituation(profit, partners, [], [sale], [], [], entries, 'USD');
  const ivan = rows.find((r) => r.partner.id === 'ivan')!;
  const pablo = rows.find((r) => r.partner.id === 'pablo')!;
  assert.equal(ivan.recovered, 8_000);
  assert.equal(ivan.pending, 0);
  assert.equal(ivan.settlement, 8_000 + 25_000);
  // Pablo pagó el costo del pedido (40k) y los extras (2k).
  assert.equal(pablo.recovered, 42_000);
  assert.equal(pablo.settlement, 42_000 + 25_000);
});

test('a stock advance is not a sunk cost', () => {
  const sale = order('o1', '2026-03-05', 100_000, 40_000);
  const advance = {
    id: 'adv', concept: 'pago_proveedor' as const, detail: 'Montura', partner_id: 'ivan',
    supplier_id: 'sup1', stock_advance: 1, amount: 30_000, currency: 'USD' as const,
    date: '2026-03-02', created_at: '',
  };
  const rows = monthlyResults([sale], [], [advance], 'USD');
  assert.equal(rows[0]?.operating, 0);
  assert.equal(rows[0]?.profit, 60_000);
  // Sale de la caja igual.
  assert.equal(remainingProfit(accountInflow(totalsOf(rows)), [], [advance], 'USD', [sale]), 70_000);
  const situation = financialSituation(60_000, partners, [], [sale], [], [], [advance], 'USD');
  assert.equal(situation.find((r) => r.partner.id === 'ivan')?.pending, 30_000);
});

test('a manual supplier payment that covers stock loads is stock, not a sunk cost', () => {
  const pay = {
    id: 'jb', concept: 'pago_proveedor' as const, detail: 'JB 6 rodilleras', partner_id: 'ivan',
    supplier_id: 'jb', stock_movement_ids: ['l1', 'l2'], amount: 90_000, currency: 'USD' as const,
    date: '2026-09-11', created_at: '',
  };
  const loads = [
    { id: 'l1', product_id: 'r', quantity: 3, cost_paid: 1, paid_partner_id: 'ivan', unit_cost: 15_000 },
    { id: 'l2', product_id: 'r', quantity: 3, cost_paid: 1, paid_partner_id: 'ivan', unit_cost: 15_000 },
  ];
  const rows = monthlyResults([], [], [pay], 'USD');
  assert.equal(rows[0]?.operating ?? 0, 0);
  // La inversión es el pago (90k), no se suma otra vez la carga.
  const situation = financialSituation(0, partners, [], [], loads, [], [pay], 'USD');
  assert.equal(situation.find((r) => r.partner.id === 'ivan')?.investment, 90_000);
  // Sale de la caja como movimiento.
  assert.equal(remainingProfit(0, [], [pay], 'USD', []), -90_000);
});

test('each result line lists exactly what it adds up', () => {
  const sale = order('o1', '2026-03-05', 100_000, 40_000);
  const unpaid = { ...order('o2', '2026-03-06', 50_000, 20_000), paid: 0 };
  const sponsor: Order = { ...order('s1', '2026-03-07', 0, 12_000, 'entregado'), kind: 'sponsoreo', paid: 0 };
  const base = { detail: '', partner_id: 'ivan', currency: 'USD' as const, created_at: '' };
  const entries = [
    { ...base, id: 'ad', concept: 'gasto_publicitario' as const, amount: 8_000, date: '2026-03-10' },
    { ...base, id: 'ex', concept: 'gastos_extras' as const, amount: 3_000, date: '2026-03-11' },
    { ...base, id: 'sup', concept: 'pago_proveedor' as const, amount: 2_000, date: '2026-03-12' },
    { ...base, id: 'stk', concept: 'pago_proveedor' as const, amount: 9_000, date: '2026-03-12', stock_movement_ids: ['l1'] },
  ];
  const expenses: AccountExpense[] = [
    { id: 'm', kind: 'mkt', amount: 1_000, date: '2026-03-01', notes: '', created_at: '' },
    { id: 'c', kind: 'comisiones', amount: 500, date: '2026-03-01', notes: '', created_at: '' },
  ];
  const orders = [sale, unpaid, sponsor];
  const row = monthlyResults(orders, expenses, entries, 'USD')[0]!;
  const sum = (line: Parameters<typeof resultDetail>[0]) =>
    resultDetail(line, '2026-03', orders, expenses, entries, 'USD').reduce((n, r) => n + r.amount, 0);
  assert.equal(sum('billed'), row.billed);
  assert.equal(sum('cost'), row.cost);
  assert.equal(sum('grossProfit'), row.grossProfit);
  assert.equal(row.grossProfit, row.billed - row.cost);
  assert.equal(sum('sponsorship'), row.sponsorship);
  assert.equal(sum('ads'), row.mkt - row.sponsorship);
  assert.equal(sum('operating'), row.operating);
  assert.equal(sum('commissions'), row.commissions);
  assert.equal(sum('operating'), 5_000);
  assert.equal(resultDetail('billed', '2026', orders, expenses, entries, 'USD').length, 1);
});

test('the cash breakdown adds up to En cuenta', () => {
  const sale = order('o1', '2026-03-05', 100_000, 40_000);
  const sponsor: Order = { ...order('s1', '2026-03-07', 0, 12_000, 'entregado'), kind: 'sponsoreo', paid: 0 };
  const base = { detail: '', partner_id: 'ivan', currency: 'USD' as const, created_at: '' };
  const entries = [
    { ...base, id: 'ad', concept: 'gasto_publicitario' as const, amount: 8_000, date: '2026-03-10' },
    { ...base, id: 'ex', concept: 'otros' as const, amount: 3_000, date: '2026-03-11' },
    { ...base, id: 'ord', concept: 'pago_proveedor' as const, amount: 40_000, date: '2026-03-04', order_id: 'o1' },
    { ...base, id: 'spo', concept: 'pago_proveedor' as const, amount: 12_000, date: '2026-03-04', order_id: 's1' },
    { ...base, id: 'stk', concept: 'pago_proveedor' as const, amount: 30_000, date: '2026-03-02', stock_movement_id: 'l1' },
    { ...base, id: 'man', concept: 'pago_proveedor' as const, amount: 9_000, date: '2026-03-02', stock_movement_ids: ['l2'] },
    { ...base, id: 'adv', concept: 'pago_proveedor' as const, amount: 5_000, date: '2026-03-02', stock_advance: 1 },
  ];
  const cashouts: PartnerCashout[] = [
    { id: 'c1', partner_id: 'ivan', amount: 1_000, date: '2026-03-20', notes: '', created_at: '' },
  ];
  const orders = [sale, sponsor];
  const totals = totalsOf(monthlyResults(orders, [], entries, 'USD'));
  const lines = cashBreakdown(totals, cashouts, entries, orders, 'USD');
  const leftover = remainingProfit(accountInflow(totals), cashouts, entries, 'USD', orders);
  assert.equal(lines.reduce((n, l) => n + l.amount, 0), leftover);
  assert.equal(lines.find((l) => l.key === 'stock')?.amount, -39_000);
  assert.equal(lines.find((l) => l.key === 'orders')?.amount, -40_000);
  assert.equal(lines.find((l) => l.key === 'advances')?.amount, -5_000);
});
