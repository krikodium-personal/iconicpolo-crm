import type {
  AccountEntry,
  AccountEntryConcept,
  AccountExpense,
  Item,
  Order,
  OrderPayment,
  Partner,
  PartnerCashout,
} from './types.ts';
import { newestFirst } from './types.ts';
import { formatMoney, formatRate } from './money.ts';
import { stockLoadIdsOf } from './configure.ts';

export const SHARE_TOTAL = 10000;

export const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export type MonthKey = `${number}-${string}`;

export type MonthlyResult = {
  month: MonthKey;
  year: number;
  monthIndex: number;
  label: string;
  billed: number;
  cost: number;
  /** Facturación − costo: lo que dejaron las ventas cobradas. */
  grossProfit: number;
  /**
   * MKT total: gastos publicitarios (`account_entries`) + costos de
   * sponsoreo. La fila MKT de la UI muestra solo la parte publicitaria.
   */
  mkt: number;
  /** Parte de `mkt` que viene de pedidos de sponsoreo (no editable). */
  sponsorship: number;
  commissions: number;
  /**
   * Gastos operativos: gastos extras, otros y pagos a proveedor sin pedido ni
   * ingreso de stock.
   */
  operating: number;
  profit: number;
  margin: number | null;
  orders: number;
};

export type MovementSource = 'payment' | 'entry' | 'cashout' | 'sponsoreo';
export type MovementRef = {
  source: MovementSource;
  id?: string;
  order_id?: string;
};
export type LedgerEntry = {
  date: string;
  created_at?: string;
  label: string;
  kind: 'ganancia' | 'cobro' | 'cashout' | 'movimiento';
  amount: number;
  currency?: string;
  partner?: string;
  actor?: string;
  notes: string;
  receipt?: string;
  fx_rate?: number;
  amount_ars?: number;
  amount_usd?: number;
  order_id?: string;
  id?: string;
  source?: MovementSource;
  /** Concepto de un movimiento creado desde Cuenta (filtro Detalle). */
  concept?: AccountEntryConcept;
  balance: number;
};
export function movementRefOf(entry: LedgerEntry): MovementRef | null {
  if (entry.source === 'sponsoreo' && entry.order_id)
    return { source: 'sponsoreo', order_id: entry.order_id };
  if (
    (entry.source === 'payment' ||
      entry.source === 'entry' ||
      entry.source === 'cashout') &&
    (entry.id || entry.order_id)
  )
    return {
      source: entry.source,
      id: entry.id,
      order_id: entry.order_id,
    };
  return null;
}
export function canEditMovement(ref: MovementRef) {
  return (ref.source === 'payment' || ref.source === 'entry') && !!ref.id;
}

/** Monto del movimiento en `currency` usando el equivalente guardado; 0 si no hay. */
export function amountIn(
  entry: {
    amount: number;
    currency?: string;
    amount_ars?: number;
    amount_usd?: number;
  },
  currency?: string,
) {
  if (!currency || !entry.currency || entry.currency === currency)
    return entry.amount;
  if (currency === 'ARS') return entry.amount_ars || 0;
  if (currency === 'USD') return entry.amount_usd || 0;
  return 0;
}

/** `$ 120.000,00 · TC 1.200,00` con el equivalente en la otra moneda. */
export function entryFxNote(entry: {
  currency?: string;
  fx_rate?: number;
  amount_ars?: number;
  amount_usd?: number;
}) {
  if (!entry.fx_rate)
    return entry.currency === 'ARS' ? 'Sin tipo de cambio' : '';
  const other =
    entry.currency === 'USD'
      ? formatMoney(entry.amount_ars || 0, 'ARS')
      : formatMoney(entry.amount_usd || 0, 'USD');
  return `${other} · TC ${formatRate(entry.fx_rate)}`;
}

export function monthKey(isoDate: string): MonthKey {
  return isoDate.slice(0, 7) as MonthKey;
}

export function monthLabel(key: MonthKey) {
  const monthIndex = Number(key.slice(5, 7)) - 1;
  return MONTHS[monthIndex] || key;
}

export function monthAnchorDate(key: MonthKey) {
  return `${key}-01`;
}

export function collectedOrders(orders: Order[]) {
  return orders.filter(
    (order) =>
      !order.archived &&
      !order.deleted &&
      order.kind !== 'sponsoreo' &&
      order.paid > 0 &&
      order.status !== 'cotización',
  );
}

/** Pedidos de venta (no cotización): base para ganancia bruta por margen del pedido. */
export function saleOrders(orders: Order[]) {
  return orders.filter(
    (order) =>
      !order.archived &&
      !order.deleted &&
      order.kind !== 'sponsoreo' &&
      order.status !== 'cotización',
  );
}

/** Pedidos entregados sin cobro: su costo es gasto de MKT y salida de caja. */
export function sponsoredOrders(orders: Order[]) {
  return orders.filter(
    (order) =>
      !order.archived &&
      !order.deleted &&
      order.kind === 'sponsoreo' &&
      order.status !== 'cotización',
  );
}

export function yearSheet(year: number, results: MonthlyResult[]) {
  return MONTHS.map((label, index) => {
    const month = `${year}-${String(index + 1).padStart(2, '0')}` as MonthKey;
    return (
      results.find((row) => row.month === month) || {
        month,
        year,
        monthIndex: index,
        label,
        billed: 0,
        cost: 0,
        grossProfit: 0,
        mkt: 0,
        sponsorship: 0,
        commissions: 0,
        operating: 0,
        profit: 0,
        margin: null,
        orders: 0,
      }
    );
  });
}

export const ACCOUNT_CONCEPTS = [
  { id: 'pago_proveedor', label: 'Pago proveedor' },
  { id: 'gasto_publicitario', label: 'Gasto publicitario' },
  { id: 'gastos_extras', label: 'Gastos extras' },
  { id: 'otros', label: 'Otros' },
] as const;

export function conceptLabel(
  concept: AccountEntry['concept'],
  detail = '',
  supplier = '',
) {
  const extra = detail.trim();
  if (concept === 'pago_proveedor') {
    return ['Pago proveedor', supplier.trim(), extra].filter(Boolean).join(' · ');
  }
  const base =
    ACCOUNT_CONCEPTS.find((item) => item.id === concept)?.label || concept;
  return extra ? `${base} · ${extra}` : base;
}

export function entryTotal(
  entries: AccountEntry[],
  currency?: string,
) {
  return entries.reduce((sum, row) => sum + amountIn(row, currency), 0);
}

/**
 * Pago a proveedor ligado a un pedido sponsoreo: el egreso ya figura como
 * Sponsoreo (`order.cost`). Contarlo otra vez duplicaría la salida.
 */
export function isSponsoredOrderPayment(
  entry: Pick<AccountEntry, 'concept' | 'order_id'>,
  orders: Pick<Order, 'id' | 'kind'>[],
) {
  if (entry.concept !== 'pago_proveedor' || !entry.order_id) return false;
  return orders.some(
    (order) => order.id === entry.order_id && order.kind === 'sponsoreo',
  );
}

/**
 * Criterio contable (definido el 2026-12-01):
 *
 * - Todo pedido tiene sus costos. Al cobrarse, ese costo se le devuelve a
 *   quien lo pagó (el stock o el proveedor que lo fabricó) y el resto se
 *   reparte entre los socios según sus porcentajes.
 * - Lo que no es costo de un pedido —publicidad, sponsoreos, gastos extras,
 *   otros y pagos a proveedor sin pedido ni ingreso de stock— es un gasto
 *   hundido: se le devuelve a quien lo pagó y resta de la ganancia que se
 *   reparte.
 *
 * Un gasto hundido cargado como movimiento de Cuenta. Entra al resultado
 * mensual (MKT o gastos operativos), así que en “En cuenta” se descuenta por
 * esa vía y no otra vez como movimiento.
 */
export function isSunkEntry(
  entry: Pick<
    AccountEntry,
    | 'concept'
    | 'order_id'
    | 'stock_movement_id'
    | 'stock_movement_ids'
    | 'stock_advance'
  >,
) {
  // Pagar stock (o anticiparlo) no es gasto: será costo del producto al venderse.
  if (entry.concept === 'pago_proveedor')
    return (
      !entry.order_id &&
      !entry.stock_movement_id &&
      !entry.stock_movement_ids?.length &&
      !entry.stock_advance
    );
  return true;
}

/** Movimientos de cuenta que sí mueven caja / En cuenta. */
export function cashAccountEntries(
  entries: AccountEntry[],
  orders: Pick<Order, 'id' | 'kind'>[],
) {
  return entries.filter((entry) => !isSponsoredOrderPayment(entry, orders));
}

export function cashoutTotal(cashouts: PartnerCashout[]) {
  return cashouts.reduce((sum, row) => sum + row.amount, 0);
}

/**
 * Cobros que alimentan “En cuenta”: facturado − MKT − comisiones − gastos
 * operativos. MKT ya incluye el costo de pedidos sponsoreo y los gastos
 * publicitarios. El costo de ventas cobradas no se resta acá: ese egreso
 * cuenta como movimiento (pago proveedor).
 */
export function accountInflow(totals: {
  billed: number;
  mkt: number;
  commissions: number;
  operating?: number;
}) {
  return totals.billed - totals.mkt - totals.commissions - (totals.operating || 0);
}

/**
 * Dinero en cuenta = cobros netos − cashouts − movimientos. Sin los pagos de
 * sponsoreo (ya están en MKT) ni los conceptos del resultado (publicidad,
 * gastos extras, otros), que ya se restaron en `accountInflow`.
 */
export function remainingProfit(
  inflow: number,
  cashouts: PartnerCashout[],
  entries: AccountEntry[] = [],
  currency?: string,
  orders: Pick<Order, 'id' | 'kind'>[] = [],
) {
  return (
    inflow -
    cashoutTotal(cashouts) -
    entryTotal(
      cashAccountEntries(entries, orders).filter(
        (entry) => !isSunkEntry(entry),
      ),
      currency,
    )
  );
}

export function assertCashoutFits(remaining: number, amount: number) {
  if (amount > remaining) {
    throw new Error(
      remaining <= 0
        ? 'No hay ganancia disponible para retirar.'
        : 'El cashout no puede superar lo que queda en cuenta.',
    );
  }
}

export function parseShare(value: string) {
  if (!value.trim()) return 0;
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized))
    throw new Error('Ingresá un porcentaje con hasta 2 decimales.');
  const [whole, fraction = ''] = normalized.split('.');
  const share = Number(
    BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0')),
  );
  if (share > SHARE_TOTAL)
    throw new Error('El porcentaje no puede superar 100%.');
  return share;
}

export function shareInput(share: number) {
  if (!share) return '';
  const whole = Math.trunc(share / 100);
  const fraction = share % 100;
  return fraction
    ? `${whole},${String(fraction).padStart(2, '0')}`.replace(/0$/, '')
    : String(whole);
}

export function shareLabel(share: number) {
  return `${shareInput(share) || '0'}%`;
}

export function sharesTotal(partners: Partner[]) {
  return partners
    .filter((partner) => !partner.archived)
    .reduce((sum, partner) => sum + (partner.share || 0), 0);
}

export function sharesAreComplete(partners: Partner[]) {
  const active = partners.filter((partner) => !partner.archived);
  return active.length > 0 && sharesTotal(active) === SHARE_TOTAL;
}

export function assertSharesComplete(partners: Partner[]) {
  if (!partners.filter((partner) => !partner.archived).length) return;
  if (!sharesAreComplete(partners))
    throw new Error('Los porcentajes de los socios deben sumar 100%.');
}

export function partnerShareOf(amount: number, share: number) {
  if (!share) return 0;
  return Number((BigInt(amount) * BigInt(share) + 5000n) / 10000n);
}

export function allocateShares(amount: number, partners: Partner[]) {
  const active = partners.filter((partner) => !partner.archived);
  const parts = new Map<string, number>();
  let used = 0;
  active.forEach((partner, index) => {
    const part =
      index === active.length - 1
        ? amount - used
        : partnerShareOf(amount, partner.share);
    parts.set(partner.id, part);
    used += part;
  });
  return parts;
}

export function partnerTaken(partnerId: string, cashouts: PartnerCashout[]) {
  return cashouts
    .filter((cashout) => cashout.partner_id === partnerId)
    .reduce((sum, cashout) => sum + cashout.amount, 0);
}

export type PartnerBalance = {
  partner: Partner;
  assigned: number;
  taken: number;
  available: number;
};

export function partnerBalances(
  profit: number,
  partners: Partner[],
  cashouts: PartnerCashout[],
): PartnerBalance[] {
  const assigned = allocateShares(profit, partners);
  return partners
    .filter((partner) => !partner.archived)
    .map((partner) => {
      const share = assigned.get(partner.id) || 0;
      const taken = partnerTaken(partner.id, cashouts);
      return {
        partner,
        assigned: share,
        taken,
        available: share - taken,
      };
    });
}

export function partnerRemaining(
  profit: number,
  partner: Partner,
  cashouts: PartnerCashout[],
  partners: Partner[],
) {
  return (
    (allocateShares(profit, partners).get(partner.id) || 0) -
    partnerTaken(partner.id, cashouts)
  );
}

export function cashoutLimit(
  partner: Partner | undefined,
  profit: number,
  cashouts: PartnerCashout[],
  partners: Partner[],
) {
  if (!partner || !sharesAreComplete(partners)) return 0;
  return Math.max(0, partnerRemaining(profit, partner, cashouts, partners));
}

export function monthlyResults(
  orders: Order[],
  expenses: AccountExpense[],
  entries: AccountEntry[] = [],
  currency?: string,
): MonthlyResult[] {
  const buckets = new Map<
    MonthKey,
    {
      billed: number;
      cost: number;
      grossProfit: number;
      mkt: number;
      sponsorship: number;
      commissions: number;
      operating: number;
      orders: number;
    }
  >();
  function bucket(key: MonthKey) {
    const current = buckets.get(key) || {
      billed: 0,
      cost: 0,
      grossProfit: 0,
      mkt: 0,
      sponsorship: 0,
      commissions: 0,
      operating: 0,
      orders: 0,
    };
    buckets.set(key, current);
    return current;
  }
  for (const order of collectedOrders(orders)) {
    const row = bucket(monthKey(order.date));
    row.billed += order.paid;
    row.cost += order.cost;
    row.grossProfit += order.paid - order.cost;
    row.orders += 1;
  }
  for (const order of sponsoredOrders(orders)) {
    const row = bucket(monthKey(order.date));
    row.mkt += order.cost;
    row.sponsorship += order.cost;
    row.orders += 1;
  }
  for (const entry of entries) {
    if (entry.concept === 'gasto_publicitario')
      bucket(monthKey(entry.date)).mkt += amountIn(entry, currency);
    else if (isSunkEntry(entry))
      bucket(monthKey(entry.date)).operating += amountIn(entry, currency);
  }
  for (const expense of expenses) {
    const row = bucket(monthKey(expense.date));
    if (expense.kind === 'mkt') row.mkt += expense.amount;
    else row.commissions += expense.amount;
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, row]) => {
      const profit =
        row.billed - row.cost - row.mkt - row.commissions - row.operating;
      return {
        month,
        year: Number(month.slice(0, 4)),
        monthIndex: Number(month.slice(5, 7)) - 1,
        label: monthLabel(month),
        billed: row.billed,
        cost: row.cost,
        grossProfit: row.grossProfit,
        mkt: row.mkt,
        sponsorship: row.sponsorship,
        commissions: row.commissions,
        operating: row.operating,
        profit,
        margin: row.billed
          ? Math.round((profit / row.billed) * 10000) / 100
          : null,
        orders: row.orders,
      };
    });
}

export function totalsOf(
  rows: MonthlyResult[],
): Omit<MonthlyResult, 'month' | 'year' | 'monthIndex' | 'label'> {
  const billed = rows.reduce((sum, row) => sum + row.billed, 0);
  const cost = rows.reduce((sum, row) => sum + row.cost, 0);
  const grossProfit = rows.reduce((sum, row) => sum + row.grossProfit, 0);
  const mkt = rows.reduce((sum, row) => sum + row.mkt, 0);
  const sponsorship = rows.reduce((sum, row) => sum + row.sponsorship, 0);
  const commissions = rows.reduce((sum, row) => sum + row.commissions, 0);
  const operating = rows.reduce((sum, row) => sum + row.operating, 0);
  const profit = billed - cost - mkt - commissions - operating;
  return {
    billed,
    cost,
    grossProfit,
    mkt,
    sponsorship,
    commissions,
    operating,
    profit,
    margin: billed ? Math.round((profit / billed) * 10000) / 100 : null,
    orders: rows.reduce((sum, row) => sum + row.orders, 0),
  };
}

export function accountLedger(
  _results: MonthlyResult[],
  cashouts: PartnerCashout[],
  partners: Partner[],
  entries: AccountEntry[] = [],
  boardCurrency = 'USD',
  supplierNames: Map<string, string> = new Map(),
  orders: Order[] = [],
  customerNames: Map<string, string> = new Map(),
  payments: OrderPayment[] = [],
): LedgerEntry[] {
  const names = new Map(partners.map((partner) => [partner.id, partner.name]));
  const orderNumbers = new Map(orders.map((order) => [order.id, order.number]));
  const cobros = collectedOrders(orders).flatMap((order) => {
    const base = {
      label: `Cobro · ${order.number}`,
      kind: 'cobro' as const,
      source: 'payment' as const,
      currency: order.currency || boardCurrency,
      notes: customerNames.get(order.customer_id) || 'Sin cliente',
      order_id: order.id,
    };
    const rows = payments.filter((payment) => payment.order_id === order.id);
    if (!rows.length)
      return [
        {
          ...base,
          date: order.date,
          amount: order.paid,
          partner: names.get(order.paid_partner_id) || undefined,
        },
      ];
    return rows.map((payment) => ({
      ...base,
      id: payment.id,
      date: payment.date,
      created_at: payment.created_at,
      amount: payment.amount,
      partner: names.get(payment.partner_id) || undefined,
      actor: names.get(payment.created_by || '') || undefined,
    }));
  });
  const sponsors = sponsoredOrders(orders)
    .filter((order) => order.cost > 0)
    .map((order) => ({
      date: order.date,
      label: `Sponsoreo · ${order.number}`,
      kind: 'movimiento' as const,
      source: 'sponsoreo' as const,
      amount: -order.cost,
      currency: order.currency || boardCurrency,
      actor: names.get(order.created_by || '') || undefined,
      notes: customerNames.get(order.customer_id) || 'Sin cliente',
      order_id: order.id,
    }));
  const raw: Omit<LedgerEntry, 'balance'>[] = [
    ...cobros,
    ...sponsors,
    ...cashouts.map((cashout) => ({
      date: cashout.date,
      created_at: cashout.created_at,
      label: 'Cashout',
      kind: 'cashout' as const,
      source: 'cashout' as const,
      id: cashout.id,
      amount: -cashout.amount,
      currency: boardCurrency,
      partner: names.get(cashout.partner_id),
      actor: names.get(cashout.created_by || '') || undefined,
      notes: cashout.notes,
    })),
    ...cashAccountEntries(entries, orders).map((entry) => {
      const orderNumber = entry.order_id
        ? orderNumbers.get(entry.order_id)
        : '';
      return {
        date: entry.date,
        created_at: entry.created_at,
        label: conceptLabel(
          entry.concept,
          entry.detail,
          supplierNames.get(entry.supplier_id || '') || '',
        ),
        kind: 'movimiento' as const,
        source: 'entry' as const,
        id: entry.id,
        concept: entry.concept,
        amount: -entry.amount,
        currency: entry.currency,
        partner: names.get(entry.partner_id),
        actor: names.get(entry.created_by || '') || undefined,
        notes: orderNumber
          ? `Pedido ${orderNumber}`
          : entry.stock_movement_id || entry.stock_movement_ids?.length
            ? 'Ingreso de stock'
            : entry.stock_advance
              ? 'Anticipo de stock'
              : '',
        receipt: entry.receipt || '',
        fx_rate: entry.fx_rate || 0,
        amount_ars: entry.amount_ars || 0,
        amount_usd: entry.amount_usd || 0,
        order_id: entry.order_id || undefined,
      };
    }),
  ];
  const kindRank = { cobro: 0, ganancia: 1, movimiento: 2, cashout: 3 };
  raw.sort(
    (a, b) =>
      newestFirst(b, a) || kindRank[a.kind] - kindRank[b.kind],
  );
  let balance = 0;
  return raw.map((entry) => {
    balance += ledgerAmountIn(entry, boardCurrency);
    return { ...entry, balance };
  });
}

/** Importe con signo de una fila de movimientos en la moneda del tablero. */
export function ledgerAmountIn(
  entry: Pick<
    LedgerEntry,
    'amount' | 'currency' | 'amount_ars' | 'amount_usd'
  >,
  boardCurrency: string,
) {
  const currency = entry.currency || boardCurrency;
  if (currency === boardCurrency) return entry.amount;
  const converted = amountIn(
    {
      amount: Math.abs(entry.amount),
      currency,
      amount_ars: entry.amount_ars,
      amount_usd: entry.amount_usd,
    },
    boardCurrency,
  );
  return entry.amount < 0 ? -converted : converted;
}

export type LedgerSummaryRow = {
  partner: string;
  collected: number;
  outflow: number;
  count: number;
};

export const LEDGER_NO_PARTNER = 'Sin socio';

export type LedgerFocus = {
  /** null = todos los socios */
  partner: string | null;
  kind: 'cobros' | 'egresos' | 'todos';
};

/** Movimientos que suman una celda de `ledgerSummary`. */
export function ledgerFilter<
  T extends Pick<
    LedgerEntry,
    'amount' | 'currency' | 'amount_ars' | 'amount_usd' | 'partner'
  >,
>(entries: T[], boardCurrency: string, focus: LedgerFocus): T[] {
  return entries.filter((entry) => {
    if (
      focus.partner !== null &&
      (entry.partner || LEDGER_NO_PARTNER) !== focus.partner
    )
      return false;
    if (focus.kind === 'todos') return true;
    const amount = ledgerAmountIn(entry, boardCurrency);
    return focus.kind === 'cobros' ? amount >= 0 : amount < 0;
  });
}

/** Cobros y egresos por socio. No se netean: los cobros son ganancia a repartir entre socios. */
export function ledgerSummary(
  entries: Pick<
    LedgerEntry,
    'amount' | 'currency' | 'amount_ars' | 'amount_usd' | 'partner'
  >[],
  boardCurrency: string,
) {
  const NO_PARTNER = LEDGER_NO_PARTNER;
  const rows = new Map<string, LedgerSummaryRow>();
  for (const entry of entries) {
    const partner = entry.partner || NO_PARTNER;
    const row = rows.get(partner) || {
      partner,
      collected: 0,
      outflow: 0,
      count: 0,
    };
    const amount = ledgerAmountIn(entry, boardCurrency);
    if (amount >= 0) row.collected += amount;
    else row.outflow -= amount;
    row.count += 1;
    rows.set(partner, row);
  }
  const list = [...rows.values()].sort((a, b) =>
    a.partner === NO_PARTNER
      ? 1
      : b.partner === NO_PARTNER
        ? -1
        : a.partner.localeCompare(b.partner),
  );
  return {
    rows: list,
    collected: list.reduce((sum, row) => sum + row.collected, 0),
    outflow: list.reduce((sum, row) => sum + row.outflow, 0),
    count: list.reduce((sum, row) => sum + row.count, 0),
  };
}

export function cashoutsByMonth(
  cashouts: PartnerCashout[],
  partners: Partner[],
  year: number,
) {
  const active = partners.filter((partner) => !partner.archived);
  return MONTHS.map((label, index) => {
    const key = `${year}-${String(index + 1).padStart(2, '0')}` as MonthKey;
    const inMonth = cashouts.filter(
      (cashout) => monthKey(cashout.date) === key,
    );
    const byPartner = Object.fromEntries(
      active.map((partner) => [
        partner.id,
        inMonth
          .filter((cashout) => cashout.partner_id === partner.id)
          .reduce((sum, cashout) => sum + cashout.amount, 0),
      ]),
    );
    const dates = inMonth.map((cashout) => cashout.date).sort();
    return {
      month: key,
      label,
      byPartner,
      total: inMonth.reduce((sum, cashout) => sum + cashout.amount, 0),
      lastDate: dates.at(-1) || '',
    };
  }).filter((row) => row.total || Object.values(row.byPartner).some(Boolean));
}

export type FinancialPosition = {
  partner: Partner;
  /** Aportes: stock pagado + movimientos de cuenta. */
  investment: number;
  /** Costo de ventas cobradas donde este socio recupera capital. */
  recovered: number;
  /** Inversión menos capital recuperado. */
  pending: number;
  /** Parte de la ganancia según %. */
  profit: number;
  cashouts: number;
  /** Ganancia menos cashouts. */
  available: number;
  /**
   * Liquidación típica de cobros: capital recuperado + ganancia.
   * (Ej.: costo 200 + 50% de 100 = 250.)
   */
  settlement: number;
};

/** Costo recuperado: solo cuando el pedido está pagado por completo. */
export function orderCostRecovered(order: Order) {
  if (order.paid <= 0 || order.cost <= 0) return 0;
  return order.paid >= order.total ? order.cost : 0;
}

/** Ítem a medida (no sale de un ingreso de stock). */
export function itemIsMakeToOrder(item: Pick<Item, 'selections'>) {
  return !!item.selections.make_to_order || !item.selections.from_stock;
}

/** Líneas a medida con costo: las que se cubren con pagos a proveedor. */
export function orderProductionItems(order: Pick<Order, 'items'>) {
  return order.items.filter(
    (item) => item.cost > 0 && itemIsMakeToOrder(item),
  );
}

/** Parsea `order_item_ids` guardado como JSON o lista. */
export function parseOrderItemIds(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((id) => (typeof id === 'string' ? id.trim() : ''))
      .filter(Boolean);
  }
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((id) => (typeof id === 'string' ? id.trim() : ''))
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Costo de líneas a medida. Pedidos sin ítems (legado) = costo total.
 */
export function orderMakeToOrderCost(order: Pick<Order, 'items' | 'cost'>) {
  if (!order.items.length) return order.cost > 0 ? order.cost : 0;
  return order.items.reduce((sum, item) => {
    if (item.cost <= 0 || !itemIsMakeToOrder(item)) return sum;
    return sum + item.cost;
  }, 0);
}

/** Socio que paga la producción de un ítem a medida (con fallback de pedido viejo). */
export function itemMakeToOrderPartnerId(
  item: Pick<Item, 'selections'>,
  order?: Pick<Order, 'cost_partner_id'>,
) {
  if (!itemIsMakeToOrder(item)) return '';
  return (
    (typeof item.selections.cost_partner_id === 'string'
      ? item.selections.cost_partner_id
      : '') ||
    order?.cost_partner_id ||
    ''
  );
}

/** True si alguna línea a medida con costo no tiene socio de producción. */
export function orderMissingMakeToOrderPartner(
  order: Pick<Order, 'items' | 'cost' | 'cost_partner_id'>,
) {
  if (!order.items.length)
    return order.cost > 0 && !order.cost_partner_id;
  return order.items.some(
    (item) =>
      item.cost > 0 &&
      itemIsMakeToOrder(item) &&
      !itemMakeToOrderPartnerId(item, order),
  );
}

type RecoveryLoad = {
  id?: string;
  cost_paid?: number;
  paid_partner_id?: string;
};

type RecoveryEntry = Pick<
  AccountEntry,
  | 'concept'
  | 'partner_id'
  | 'order_id'
  | 'stock_movement_id'
  | 'amount'
  | 'currency'
  | 'amount_ars'
  | 'amount_usd'
> &
  Partial<Pick<AccountEntry, 'stock_movement_ids'>>;

/**
 * Cuánto puso cada socio en una carga de stock: los pagos a proveedor que la
 * cubren (el automático de la carga o pagos manuales asociados). Sirve de
 * peso para repartir el costo cuando esas unidades se venden.
 */
export function loadPayerWeights(
  loadId: string,
  entries: RecoveryEntry[] = [],
  currency?: string,
) {
  const weights = new Map<string, number>();
  for (const entry of entries) {
    if (entry.concept !== 'pago_proveedor' || !entry.partner_id) continue;
    if (
      entry.stock_movement_id !== loadId &&
      !(entry.stock_movement_ids || []).includes(loadId)
    )
      continue;
    const amount = amountIn(entry, currency);
    if (amount <= 0) continue;
    weights.set(entry.partner_id, (weights.get(entry.partner_id) || 0) + amount);
  }
  return weights;
}

/** Parte `amount` según los pesos, sin perder centavos. */
function splitByWeights(amount: number, weights: Map<string, number>) {
  const total = [...weights.values()].reduce((sum, value) => sum + value, 0);
  const parts = new Map<string, number>();
  if (total <= 0) return parts;
  const ids = [...weights.keys()];
  let assigned = 0;
  ids.forEach((id, index) => {
    const part =
      index === ids.length - 1
        ? amount - assigned
        : Math.round((amount * weights.get(id)!) / total);
    assigned += part;
    parts.set(id, part);
  });
  return parts;
}

/** Pagos a proveedor del pedido (producción a medida), no los de cargas de stock. */
export function orderProductionPayments(
  orderId: string,
  entries: RecoveryEntry[] = [],
) {
  return entries.filter(
    (entry) =>
      entry.concept === 'pago_proveedor' &&
      entry.order_id === orderId &&
      !entry.stock_movement_id,
  );
}

/**
 * Parte el costo del pedido entre socios según quién financió cada
 * producción:
 * - stock → los socios que pagaron la carga, en proporción a lo que puso cada
 *   uno (si no hay pagos registrados, `paid_partner_id` del ingreso)
 * - a medida → pagos a proveedor asociados al pedido; si no hay, legado
 *   `item.selections.cost_partner_id` / `order.cost_partner_id`
 */
export function orderCostAttributionByPartner(
  order: Order,
  movements: RecoveryLoad[] = [],
  entries: RecoveryEntry[] = [],
  currency?: string,
): Map<string, number> {
  const result = new Map<string, number>();
  if (order.cost <= 0) return result;
  const boardCurrency = currency || order.currency;

  function add(id: string, amount: number) {
    if (!id || amount <= 0) return;
    result.set(id, (result.get(id) || 0) + amount);
  }

  const productionPayments = orderProductionPayments(order.id, entries);
  for (const entry of productionPayments) {
    add(entry.partner_id, amountIn(entry, boardCurrency));
  }

  if (!order.items.length) {
    if (!productionPayments.length) add(order.cost_partner_id, order.cost);
    return result;
  }

  const byId = new Map(
    movements
      .filter((movement): movement is RecoveryLoad & { id: string } => !!movement.id)
      .map((movement) => [movement.id, movement]),
  );

  for (const item of order.items) {
    if (item.cost <= 0) continue;
    if (itemIsMakeToOrder(item)) {
      // Con pagos reales del pedido, esos montos ya se sumaron arriba.
      if (productionPayments.length) continue;
      add(itemMakeToOrderPartnerId(item, order), item.cost);
      continue;
    }
    const loadIds = stockLoadIdsOf(item.selections);
    if (!loadIds.length) continue;
    const share = Math.floor(item.cost / loadIds.length);
    let remainder = item.cost - share * loadIds.length;
    for (const loadId of loadIds) {
      const amount = share + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      const load = byId.get(loadId);
      if (!load?.cost_paid) continue;
      // Varios socios pueden haber pagado la carga: cada uno recupera su parte.
      const weights = loadPayerWeights(loadId, entries, boardCurrency);
      if (weights.size) {
        for (const [partnerId, part] of splitByWeights(amount, weights))
          add(partnerId, part);
      } else if (load.paid_partner_id) {
        add(load.paid_partner_id, amount);
      }
    }
  }
  return result;
}

/** Igual que la atribución, pero vacío si el pedido no está cobrado completo. */
export function orderCostRecoveryByPartner(
  order: Order,
  movements: RecoveryLoad[] = [],
  entries: RecoveryEntry[] = [],
  currency?: string,
): Map<string, number> {
  if (orderCostRecovered(order) <= 0) return new Map();
  return orderCostAttributionByPartner(order, movements, entries, currency);
}

/**
 * Situación financiera por socio:
 * - Inversión = movimientos de cuenta que pagó (los ingresos de stock pagados
 *   generan su propio movimiento) + stock pagado viejo sin movimiento vinculado
 * - Recuperado = costos de ventas pagadas por completo, partidos por quién
 *   financió cada producción (stock o pagos a proveedor del pedido)
 * - Ganancia = % sobre la ganancia del negocio (igual que caja de socios)
 */
export function financialSituation(
  profit: number,
  partners: Partner[],
  cashouts: PartnerCashout[],
  orders: Order[],
  movements: {
    id?: string;
    product_id: string;
    quantity: number;
    cost_paid?: number;
    paid_partner_id?: string;
    unit_cost?: number;
  }[],
  products: { id: string; cost: number }[],
  entries: AccountEntry[] = [],
  currency?: string,
): FinancialPosition[] {
  const productCost = new Map(products.map((p) => [p.id, p.cost]));
  const investment = new Map<string, number>();
  const recovered = new Map<string, number>();
  // Cargas con su pago registrado (automático o manual): la inversión es el
  // pago, no la carga.
  const linkedLoads = new Set(
    entries
      .flatMap((entry) => [
        entry.stock_movement_id,
        ...(entry.stock_movement_ids || []),
      ])
      .filter(Boolean),
  );
  function add(map: Map<string, number>, id: string, amount: number) {
    if (!id || !amount) return;
    map.set(id, (map.get(id) || 0) + amount);
  }
  for (const movement of movements) {
    if (
      (movement.id && linkedLoads.has(movement.id)) ||
      movement.quantity <= 0 ||
      !movement.cost_paid ||
      !movement.paid_partner_id
    )
      continue;
    const unit = movement.unit_cost || productCost.get(movement.product_id) || 0;
    add(investment, movement.paid_partner_id, unit * movement.quantity);
  }
  // Todo lo que pagó cada socio, también lo de pedidos sponsoreo.
  for (const entry of entries) {
    if (!entry.partner_id) continue;
    add(investment, entry.partner_id, amountIn(entry, currency));
    // Gasto hundido: se le devuelve a quien lo pagó apenas se carga.
    if (isSunkEntry(entry))
      add(recovered, entry.partner_id, amountIn(entry, currency));
  }
  // El sponsoreo es gasto hundido: no se cobra, y su costo vuelve igual a
  // quien lo pagó.
  for (const order of sponsoredOrders(orders)) {
    for (const [partnerId, amount] of orderCostAttributionByPartner(
      order,
      movements,
      entries,
      currency,
    )) {
      add(recovered, partnerId, amount);
    }
  }
  for (const order of collectedOrders(orders)) {
    for (const [partnerId, amount] of orderCostRecoveryByPartner(
      order,
      movements,
      entries,
      currency,
    )) {
      add(recovered, partnerId, amount);
    }
  }
  const assigned = allocateShares(profit, partners);
  return partners
    .filter((partner) => !partner.archived)
    .map((partner) => {
      const invested = investment.get(partner.id) || 0;
      const gotBack = recovered.get(partner.id) || 0;
      const share = assigned.get(partner.id) || 0;
      const taken = partnerTaken(partner.id, cashouts);
      return {
        partner,
        investment: invested,
        recovered: gotBack,
        pending: invested - gotBack,
        profit: share,
        cashouts: taken,
        available: share - taken,
        settlement: gotBack + share,
      };
    });
}


/** Las filas del resultado que se pueden abrir para ver qué suman. */
export type ResultLine =
  | 'billed'
  | 'cost'
  | 'grossProfit'
  | 'sponsorship'
  | 'ads'
  | 'operating'
  | 'commissions';

export const RESULT_LINE_LABELS: Record<ResultLine, string> = {
  billed: 'Facturación',
  cost: 'Costo',
  grossProfit: 'Ganancia bruta',
  sponsorship: 'Sponsoreo',
  ads: 'Gastos publicitarios',
  operating: 'Gastos operativos',
  commissions: 'Comisiones',
};

export type ResultDetailRow = {
  key: string;
  date: string;
  label: string;
  detail: string;
  amount: number;
  /** Para abrir el pedido o el movimiento desde la lista. */
  ref?: MovementRef;
  order_id?: string;
};

/**
 * Lo que suma una fila del resultado en un período (`2026` o `2026-10`).
 * Usa los mismos criterios que `monthlyResults`: cada lista suma exactamente
 * lo que muestra su fila.
 */
export function resultDetail(
  line: ResultLine,
  period: string,
  orders: Order[],
  expenses: AccountExpense[],
  entries: AccountEntry[] = [],
  currency?: string,
  names: {
    customers?: Map<string, string>;
    suppliers?: Map<string, string>;
    partners?: Map<string, string>;
  } = {},
): ResultDetailRow[] {
  const inPeriod = (date: string) => date.startsWith(period);
  const customer = (order: Order) =>
    names.customers?.get(order.customer_id) || 'Sin cliente';
  const orderRow = (order: Order, amount: number): ResultDetailRow => ({
    key: order.id,
    date: order.date,
    // Arriba el cliente; abajo, junto a la fecha, el número de pedido.
    label: customer(order),
    detail: order.number,
    amount,
    order_id: order.id,
  });
  const entryRow = (entry: AccountEntry): ResultDetailRow => ({
    key: entry.id,
    date: entry.date,
    label: conceptLabel(
      entry.concept,
      entry.detail,
      names.suppliers?.get(entry.supplier_id || '') || '',
    ),
    detail: names.partners?.get(entry.partner_id)
      ? `Pagó ${names.partners.get(entry.partner_id)}`
      : '',
    amount: amountIn(entry, currency),
    ref: { source: 'entry', id: entry.id },
  });
  const expenseRow = (expense: AccountExpense): ResultDetailRow => ({
    key: expense.id,
    date: expense.date,
    label: expense.kind === 'mkt' ? 'MKT (carga mensual)' : 'Comisiones (carga mensual)',
    detail: expense.notes,
    amount: expense.amount,
  });
  let rows: ResultDetailRow[] = [];
  const collected = collectedOrders(orders).filter((o) => inPeriod(o.date));
  if (line === 'billed') rows = collected.map((o) => orderRow(o, o.paid));
  else if (line === 'cost') rows = collected.map((o) => orderRow(o, o.cost));
  else if (line === 'grossProfit')
    rows = collected.map((o) => orderRow(o, o.paid - o.cost));
  else if (line === 'sponsorship')
    rows = sponsoredOrders(orders)
      .filter((o) => inPeriod(o.date))
      .map((o) => orderRow(o, o.cost));
  else if (line === 'ads')
    rows = [
      ...entries
        .filter((e) => e.concept === 'gasto_publicitario' && inPeriod(e.date))
        .map(entryRow),
      ...expenses
        .filter((e) => e.kind === 'mkt' && inPeriod(e.date))
        .map(expenseRow),
    ];
  else if (line === 'operating')
    rows = entries
      .filter(
        (e) =>
          e.concept !== 'gasto_publicitario' && isSunkEntry(e) && inPeriod(e.date),
      )
      .map(entryRow);
  else if (line === 'commissions')
    rows = expenses
      .filter((e) => e.kind === 'comisiones' && inPeriod(e.date))
      .map(expenseRow);
  return rows.sort(
    (a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label),
  );
}

export type CashBreakdownLine = {
  key: string;
  label: string;
  /** Aclaración corta de qué entra. */
  hint: string;
  amount: number;
  count?: number;
};

/**
 * De dónde sale “En cuenta”: lo cobrado menos todo lo que salió. Suma
 * exactamente lo mismo que `remainingProfit(accountInflow(totales), …)`.
 */
export function cashBreakdown(
  totals: Pick<
    MonthlyResult,
    'billed' | 'mkt' | 'sponsorship' | 'commissions' | 'operating'
  >,
  cashouts: PartnerCashout[],
  entries: AccountEntry[],
  orders: Pick<Order, 'id' | 'kind'>[],
  currency?: string,
): CashBreakdownLine[] {
  const moves = cashAccountEntries(entries, orders).filter(
    (entry) => !isSunkEntry(entry),
  );
  const toOrders = moves.filter((entry) => entry.order_id);
  const toStock = moves.filter(
    (entry) =>
      !entry.order_id &&
      (entry.stock_movement_id || entry.stock_movement_ids?.length),
  );
  const advances = moves.filter(
    (entry) => !toOrders.includes(entry) && !toStock.includes(entry),
  );
  const out = (rows: AccountEntry[]) => -entryTotal(rows, currency);
  const lines: CashBreakdownLine[] = [
    {
      key: 'billed',
      label: 'Cobrado de ventas',
      hint: 'Lo que pagaron los clientes',
      amount: totals.billed,
    },
    {
      key: 'sponsorship',
      label: 'Sponsoreo',
      hint: 'Costo de los productos regalados',
      amount: -totals.sponsorship,
    },
    {
      key: 'ads',
      label: 'Gastos publicitarios',
      hint: '',
      amount: -(totals.mkt - totals.sponsorship),
    },
    {
      key: 'operating',
      label: 'Gastos operativos',
      hint: 'Gastos extras, otros y pagos sin pedido ni stock',
      amount: -totals.operating,
    },
    {
      key: 'commissions',
      label: 'Comisiones',
      hint: '',
      amount: -totals.commissions,
    },
    {
      key: 'orders',
      label: 'Pagos a proveedores de pedidos',
      hint: 'Productos hechos a medida para pedidos',
      amount: out(toOrders),
      count: toOrders.length,
    },
    {
      key: 'stock',
      label: 'Pagos de stock',
      hint: 'Mercadería comprada; vuelve al venderse',
      amount: out(toStock),
      count: toStock.length,
    },
    {
      key: 'advances',
      label: 'Anticipos de stock',
      hint: 'Productos pagados que todavía no llegaron',
      amount: out(advances),
      count: advances.length,
    },
    {
      key: 'cashouts',
      label: 'Cashouts',
      hint: 'Lo que retiraron los socios',
      amount: -cashoutTotal(cashouts),
      count: cashouts.length,
    },
  ];
  return lines.filter((line) => line.amount !== 0 || line.key === 'billed');
}
