import { db } from '@/db';
import {
  integer,
  lineTotals,
  fixedLineTotals,
  increaseByPercent,
  fxAmounts,
  parseListPrices,
  resolveListBasePrice,
  listPercentForMode,
  discounted,
  itemBaseUnitPrice,
  usdFromArs,
  arsFromUsd,
  formatMoney,
} from './money';
import {
  ORDER_STATUSES,
  PRODUCT_UNITS,
  isProductUnit,
  orderIsDelivered,
  orderIsLocked,
  orderIsQuote,
  quantityLabel,
  todayInBuenosAires,
  type OrderPayment,
  type Product,
  type Item,
  type Order,
  type Contact,
  type Option,
  type Category,
  type Partner,
  type PriceList,
  type AccountExpense,
  type AccountEntry,
  type PartnerCashout,
  type Task,
} from './types';
import {
  assertSharesComplete,
  cashoutLimit,
  monthlyResults,
  orderProductionItems,
  parseOrderItemIds,
  sharesAreComplete,
  totalsOf,
} from './account';
import { TASK_KINDS } from './tasks';
import {
  batchVoucherCodes,
  normalizeVoucherCode,
  validVoucherCode,
  voucherBlockReason,
  voucherLineAmount,
  type Voucher,
} from './vouchers';
import {
  cabezadaRiendasLabel,
  cabezadaStockKey,
  isCabezadaProduct,
  parseCabezadaConfig,
  tryParseCabezadaConfig,
} from './cabezada';
import { whatsappGroup } from './whatsapp';
import { setPartnerAccess } from './auth';
import { nuevoCodigoLista, nuevoCodigoCashflow } from './lista-direccion';
import {
  configuredKindOf,
  extraTotals,
  adjustedConfiguredPrices,
  configLabels,
  allocateStockLoads,
  itemStockHold,
  parseConfig,
  parsePricing,
  rewriteMonturaGamuzaText,
  isStockLoad,
  stockAvailability,
  stockLoadBalances,
  stockLoadIdsOf,
  stockKey,
  stockPlaceLabel,
  stockUnitCost,
  TEMPLATE_IDS,
  type StockHold,
} from './configure';
export function obj(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v))
    throw new Error('Datos inválidos.');
  return v as Record<string, unknown>;
}
export function str(v: unknown, label: string, required = false, max = 500) {
  if (typeof v !== 'string' || v.length > max || (required && !v.trim()))
    throw new Error(`${label}: revisá el valor.`);
  return v.trim();
}
export function list(v: unknown, max = 100): unknown[] {
  if (!Array.isArray(v) || v.length > max) throw new Error('Lista inválida.');
  return v;
}
export function choice(v: unknown, values: string[], label: string) {
  const s = str(v, label, true);
  if (!values.includes(s)) throw new Error(`${label}: opción inválida.`);
  return s;
}
export function date(v: unknown, required = false) {
  const s = str(v, 'Fecha', required);
  if (
    s &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(s) ||
      !Number.isFinite(Date.parse(s)) ||
      new Date(s).toISOString().slice(0, 10) !== s)
  )
    throw new Error('Fecha inválida.');
  return s;
}
export function photo(v: unknown) {
  const s = str(v, 'Foto');
  if (s && !/^\/api\/images\/[a-z0-9-]+$/.test(s))
    throw new Error('Foto inválida.');
  return s;
}
function photos(v: unknown, required = false) {
  if (v == null || v === '') return [];
  const items =
    typeof v === 'string'
      ? (() => {
          try {
            return JSON.parse(v);
          } catch {
            return null;
          }
        })()
      : v;
  if (!Array.isArray(items)) {
    if (!required) return [];
    throw new Error('Fotos inválidas.');
  }
  return list(items, 10).map(photo).filter(Boolean);
}
async function requireSupplier(id: unknown, keep?: string) {
  const supplier = str(id, 'Proveedor', true);
  const row = await stmt(
    "SELECT id FROM contacts WHERE id=? AND kind='supplier' AND (archived=0 OR id=?)",
    supplier,
    keep || '',
  ).first();
  if (!row) throw new Error('Proveedor inválido.');
  return supplier;
}
async function supplierIdForOrderItem(
  input: Record<string, unknown>,
  keep?: string,
) {
  const draft =
    input.supplier &&
    typeof input.supplier === 'object' &&
    !Array.isArray(input.supplier)
      ? (input.supplier as Record<string, unknown>)
      : null;
  if (draft) {
    const created = await contact({
      kind: 'supplier',
      name: draft.name,
      contact: draft.contact || '',
      title: '',
      phone: draft.phone || '',
      email: draft.email || '',
      address: draft.address || '',
      website: '',
      whatsapp_group: '',
      notes: '',
      fiscal: {},
    });
    return created.id;
  }
  if (input.supplier_id === '__new_supplier__' || input.supplier_id === '__new__')
    throw new Error('Completá los datos del proveedor nuevo.');
  return requireSupplier(input.supplier_id, keep);
}
/** Socio que pagó parte (o todo) del costo de una carga. */
type StockPayer = { partnerId: string; amount: number | null };
/**
 * For inbound stock: whether cost was paid to supplier, and by which partners.
 * `payers` reparte el pago entre socios por monto (en la moneda del pago); con
 * un solo socio el monto puede venir vacío y es el costo total.
 */
async function stockCostPayment(b: Record<string, unknown>, inbound: boolean) {
  const none = { costPaid: 0, paidPartnerId: '', payers: [] as StockPayer[] };
  if (!inbound) return none;
  const costPaid = b.cost_paid === true || b.cost_paid === 1 || b.cost_paid === '1';
  if (!costPaid) return none;
  const raw = Array.isArray(b.payers) && b.payers.length
    ? list(b.payers, 10).map((value) => {
        const row = obj(value);
        return {
          partnerId: str(row.partner_id, 'Socio que pagó el costo', true),
          amount:
            row.amount === null || row.amount === undefined || row.amount === ''
              ? null
              : integer(row.amount, 'Monto que pagó'),
        };
      })
    : [{ partnerId: str(b.paid_partner_id, 'Socio que pagó el costo', true), amount: null }];
  if (new Set(raw.map((payer) => payer.partnerId)).size !== raw.length)
    throw new Error('Cada socio va una sola vez en el reparto del pago.');
  if (raw.length > 1 && raw.some((payer) => !payer.amount))
    throw new Error('Con varios socios, poné cuánto pagó cada uno.');
  for (const payer of raw) {
    const partner = await stmt(
      'SELECT id FROM partners WHERE id=? AND archived=0',
      payer.partnerId,
    ).first();
    if (!partner) throw new Error('Elegí socios activos para el pago del costo.');
  }
  const main = [...raw].sort((a, b) => (b.amount || 0) - (a.amount || 0))[0];
  return { costPaid: 1, paidPartnerId: main.partnerId, payers: raw };
}
/** Special unit cost of an inbound load; 0 means the list cost. */
function specialUnitCost(b: Record<string, unknown>, inbound: boolean) {
  if (!inbound || b.cost_mode !== 'especial') return 0;
  const cost = integer(b.unit_cost, 'Precio costo');
  if (!cost) throw new Error('Precio costo: ingresá el costo especial.');
  return cost;
}
const STOCK_TRIGGER_OFF = 'DROP TRIGGER IF EXISTS stock_immutable_update';
const STOCK_TRIGGER_ON =
  "CREATE TRIGGER stock_immutable_update BEFORE UPDATE ON stock_movements BEGIN SELECT RAISE(ABORT,'STOCK_IMMUTABLE'); END";

/**
 * Pago a proveedor cargado a mano que cubre esta carga de stock (ver
 * `stock_movement_ids`). La carga queda pagada por ese socio y no lleva pago
 * automático propio: el registro es el pago real al proveedor.
 */
async function manualStockPayment(movementId: string, exceptEntryId = '') {
  const rows = (
    await stmt(
      "SELECT id, partner_id, stock_movement_ids FROM account_entries WHERE stock_movement_ids LIKE ? AND id!=?",
      `%"${movementId}"%`,
      exceptEntryId,
    ).all<{ id: string; partner_id: string; stock_movement_ids: string }>()
  ).results;
  return (
    rows.find((row) =>
      parseOrderItemIds(row.stock_movement_ids).includes(movementId),
    ) || null
  );
}

/** El precio de un producto llega como texto JSON desde D1. */
function jsonValue(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw ?? {};
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}
/**
 * Replaces the supplier payment entries tied to an inbound stock load: one per
 * socio que pagó, por su monto. Si el producto se cargó en pesos, los pagos
 * van en pesos con el tipo de cambio del producto.
 */
async function stockPaymentEntry(load: {
  movementId: string;
  product: Product;
  quantity: number;
  unitCost: number;
  /** Configuración de la carga: suma el costo de sus extras (p. ej. premium). */
  configJson: string;
  payers: StockPayer[];
  supplierId: string;
  createdBy: string;
  createdAt: string;
}) {
  const statements = [
    stmt(
      'DELETE FROM account_entries WHERE stock_movement_id=?',
      load.movementId,
    ),
  ];
  // El costo de la combinación cargada, no el base: una rodillera premium
  // cuesta el base más el extra premium.
  let config: Record<string, unknown> = {};
  try {
    config = JSON.parse(load.configJson || '{}');
  } catch {
    config = {};
  }
  const unitCost = stockUnitCost(
    {
      ...load.product,
      pricing: parsePricing(jsonValue((load.product as { pricing?: unknown }).pricing)),
    },
    config,
    load.unitCost,
  ).cost;
  const total = load.quantity * (unitCost || 0);
  if (!load.payers.length || load.quantity <= 0 || total <= 0)
    return statements;
  const settings = await stmt(
    'SELECT currency FROM settings WHERE id=1',
  ).first<{ currency: string }>();
  const base = settings?.currency === 'ARS' ? 'ARS' : 'USD';
  const raw = load.product as Product & {
    money_currency?: string;
    fx_rate?: number;
    cost_original?: number;
  };
  // Producto cargado en la otra moneda: el pago va en esa moneda.
  const other =
    raw.money_currency && raw.money_currency !== base && raw.fx_rate
      ? { currency: raw.money_currency, rate: Number(raw.fx_rate) }
      : null;
  const totalPaid = other
    ? !load.unitCost && raw.cost_original && !configuredKindOf(load.product)
      ? load.quantity * Number(raw.cost_original)
      : base === 'USD'
        ? arsFromUsd(total, other.rate)
        : usdFromArs(total, other.rate)
    : total;
  const payers = load.payers.map((payer) => ({
    partnerId: payer.partnerId,
    amount: payer.amount ?? totalPaid,
  }));
  const sum = payers.reduce((acc, payer) => acc + payer.amount, 0);
  if (sum !== totalPaid)
    throw new Error(
      `Lo que pagó cada socio tiene que sumar el costo de la carga (${formatMoney(totalPaid, other?.currency || base)}).`,
    );
  const currency = other?.currency || base;
  const unit = isProductUnit(load.product.unit) ? load.product.unit : 'unidad';
  const date = new Date(load.createdAt).toLocaleDateString('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  });
  for (const payer of payers) {
    if (payer.amount <= 0) continue;
    const fx = other
      ? fxAmounts(currency, payer.amount, other.rate)
      : null;
    statements.push(
      stmt(
        'INSERT INTO account_entries(id,concept,detail,partner_id,supplier_id,order_id,stock_movement_id,receipt,amount,currency,fx_rate,amount_ars,amount_usd,date,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        crypto.randomUUID(),
        'pago_proveedor',
        `${load.product.name} · ${quantityLabel(load.quantity, unit)}`.slice(0, 160),
        payer.partnerId,
        load.supplierId,
        '',
        load.movementId,
        '',
        payer.amount,
        currency,
        other ? other.rate : 0,
        fx ? fx.ars : currency === 'ARS' ? payer.amount : 0,
        fx ? fx.usd : currency === 'USD' ? payer.amount : 0,
        date,
        new Date().toISOString(),
        load.createdBy,
      ),
    );
  }
  return statements;
}
/** Optional supplier: empty string allowed. */
async function optionalSupplier(id: unknown, keep?: string) {
  const supplier = str(id ?? '', 'Proveedor');
  if (!supplier) return '';
  return requireSupplier(supplier, keep);
}
/** Keep product catalog supplier in sync when stock names one. */
async function syncProductSupplier(productId: string, supplierId: string) {
  if (!supplierId) return null;
  return stmt(
    'UPDATE products SET supplier_id=?,version=version+1 WHERE id=? AND (supplier_id IS NULL OR supplier_id!=?)',
    supplierId,
    productId,
    supplierId,
  );
}
/** Optional customer (contact kind=customer): empty string allowed. */
async function optionalCustomer(id: unknown, keep?: string) {
  const customer = str(id ?? '', 'Cliente');
  if (!customer) return '';
  const row = await stmt(
    "SELECT id FROM contacts WHERE id=? AND kind='customer' AND (archived=0 OR id=?)",
    customer,
    keep || '',
  ).first();
  if (!row) throw new Error('Cliente inválido.');
  return customer;
}
export function attributes(v: unknown) {
  const a = obj(v);
  if (Object.keys(a).length > 30)
    throw new Error('Demasiadas características.');
  return Object.fromEntries(
    Object.entries(a).map(([k, v]) => [
      str(k, 'Característica', true, 80),
      str(v, 'Valor', false, 150),
    ]),
  );
}
export function decode<T>(row: unknown, fields: string[]): T {
  const result = { ...obj(row) };
  for (const f of fields) result[f] = JSON.parse(String(result[f]));
  return result as T;
}
export function stmt(sql: string, ...args: (string | number | null)[]) {
  return db()
    .prepare(sql)
    .bind(...args);
}
export async function ensurePriceLists() {
  const d = db();
  await d
    .prepare(
      'CREATE TABLE IF NOT EXISTS price_lists (id text PRIMARY KEY NOT NULL, name text NOT NULL, discount integer NOT NULL DEFAULT 0, archived integer NOT NULL DEFAULT 0, version integer NOT NULL DEFAULT 1, sort integer NOT NULL DEFAULT 0)',
    )
    .run();
  const productNames = await columnNames('products');
  const productAlter = await addColumn(
    'products',
    productNames,
    'list_prices',
    "list_prices text NOT NULL DEFAULT '{}'",
  );
  if (productAlter) await productAlter.run();
  // Moneda en que se cargaron costo y precio. cost/price quedan siempre en la
  // moneda del CRM; si se cargó en la otra, se guarda el original y el tipo de
  // cambio con que se convirtió (fijo desde ese momento).
  for (const [column, ddl] of [
    ['money_currency', "money_currency text NOT NULL DEFAULT ''"],
    ['fx_rate', 'fx_rate integer NOT NULL DEFAULT 0'],
    ['cost_original', 'cost_original integer NOT NULL DEFAULT 0'],
    ['price_original', 'price_original integer NOT NULL DEFAULT 0'],
  ] as const) {
    const alter = await addColumn(
      'products',
      await columnNames('products'),
      column,
      ddl,
    );
    if (alter) await alter.run();
  }
  const orderNames = await columnNames('orders');
  const orderAlter = await addColumn(
    'orders',
    orderNames,
    'price_list_id',
    "price_list_id text NOT NULL DEFAULT ''",
  );
  if (orderAlter) await orderAlter.run();
  const listAlter = await addColumn(
    'price_lists',
    await columnNames('price_lists'),
    'code',
    "code text NOT NULL DEFAULT ''",
  );
  if (listAlter) await listAlter.run();
  const ordersCodeAlter = await addColumn(
    'price_lists',
    await columnNames('price_lists'),
    'orders_code',
    "orders_code text NOT NULL DEFAULT ''",
  );
  if (ordersCodeAlter) await ordersCodeAlter.run();
  await stmt(
    "CREATE UNIQUE INDEX IF NOT EXISTS price_lists_code ON price_lists(code) WHERE code <> ''",
  ).run();
  await stmt(
    "CREATE UNIQUE INDEX IF NOT EXISTS price_lists_orders_code ON price_lists(orders_code) WHERE orders_code <> ''",
  ).run();
  const existing = await stmt(
    'SELECT COUNT(*) n FROM price_lists',
  ).first<{ n: number }>();
  if ((existing?.n || 0) > 0) {
    await assignPriceListCodes();
    return;
  }
  const products = await stmt(
    'SELECT id, ff_discount, ff_price, promo_kind, promo_value, list_prices FROM products',
  ).all<{
    id: string;
    ff_discount: number;
    ff_price: number | null;
    promo_kind: string;
    promo_value: number;
    list_prices: string | null;
  }>();
  const ffCounts = new Map<number, number>();
  const promoCounts = new Map<number, number>();
  let hasPromoPercent = false;
  let hasPromoManual = false;
  for (const row of products.results) {
    const ff = Number(row.ff_discount) || 0;
    ffCounts.set(ff, (ffCounts.get(ff) || 0) + 1);
    if (row.promo_kind === 'percent') {
      hasPromoPercent = true;
      const pv = Number(row.promo_value) || 0;
      promoCounts.set(pv, (promoCounts.get(pv) || 0) + 1);
    } else if (row.promo_kind === 'manual') hasPromoManual = true;
  }
  const mostCommon = (counts: Map<number, number>, fallback: number) => {
    let best = fallback;
    let bestN = -1;
    for (const [value, n] of counts) {
      if (n > bestN) {
        best = value;
        bestN = n;
      }
    }
    return best;
  };
  const ffId = 'list-friends-family';
  const promoId = 'list-promocion';
  const ffDiscount = mostCommon(ffCounts, 1500);
  await stmt(
    'INSERT INTO price_lists(id,name,discount,archived,version,sort) VALUES(?,?,?,0,1,?)',
    ffId,
    'Friends & Family',
    ffDiscount,
    0,
  ).run();
  if (hasPromoPercent || hasPromoManual) {
    await stmt(
      'INSERT INTO price_lists(id,name,discount,archived,version,sort) VALUES(?,?,?,0,1,?)',
      promoId,
      'Promoción',
      hasPromoPercent ? mostCommon(promoCounts, 0) : 0,
      1,
    ).run();
  }
  for (const row of products.results) {
    const prices = parseListPrices(row.list_prices);
    if (row.ff_price != null && Number.isFinite(Number(row.ff_price)))
      prices[ffId] = Number(row.ff_price);
    if (row.promo_kind === 'manual' && Number(row.promo_value) >= 0)
      prices[promoId] = Number(row.promo_value);
    if (!Object.keys(prices).length) continue;
    await stmt(
      'UPDATE products SET list_prices=? WHERE id=?',
      JSON.stringify(prices),
      row.id,
    ).run();
  }
  await assignPriceListCodes();
}

export async function ensureAccountTables() {
  const d = db();
  await d.batch([
    d.prepare(
      'CREATE TABLE IF NOT EXISTS partners (id text PRIMARY KEY NOT NULL, name text NOT NULL, share integer NOT NULL DEFAULT 0, archived integer NOT NULL DEFAULT 0, version integer NOT NULL DEFAULT 1)',
    ),
    d.prepare(
      "CREATE TABLE IF NOT EXISTS account_expenses (id text PRIMARY KEY NOT NULL, kind text NOT NULL, amount integer NOT NULL, date text NOT NULL, notes text NOT NULL DEFAULT '', created_at text NOT NULL)",
    ),
    d.prepare(
      'CREATE INDEX IF NOT EXISTS idx_expenses_date ON account_expenses (date)',
    ),
    d.prepare(
      "CREATE TABLE IF NOT EXISTS partner_cashouts (id text PRIMARY KEY NOT NULL, partner_id text NOT NULL, amount integer NOT NULL, date text NOT NULL, notes text NOT NULL DEFAULT '', created_at text NOT NULL, FOREIGN KEY (partner_id) REFERENCES partners(id))",
    ),
    d.prepare(
      'CREATE INDEX IF NOT EXISTS idx_cashouts_partner_date ON partner_cashouts (partner_id, date)',
    ),
    d.prepare(
      "CREATE TABLE IF NOT EXISTS account_entries (id text PRIMARY KEY NOT NULL, concept text NOT NULL, detail text NOT NULL DEFAULT '', partner_id text NOT NULL, supplier_id text NOT NULL DEFAULT '', order_id text NOT NULL DEFAULT '', receipt text NOT NULL DEFAULT '', amount integer NOT NULL, currency text NOT NULL, fx_rate integer NOT NULL DEFAULT 0, amount_ars integer NOT NULL DEFAULT 0, date text NOT NULL, created_at text NOT NULL, created_by text NOT NULL DEFAULT '', FOREIGN KEY (partner_id) REFERENCES partners(id))",
    ),
    d.prepare(
      'CREATE INDEX IF NOT EXISTS idx_account_entries_date ON account_entries (date)',
    ),
    d.prepare(
      "CREATE TABLE IF NOT EXISTS order_payments (id text PRIMARY KEY NOT NULL, order_id text NOT NULL, amount integer NOT NULL, partner_id text NOT NULL DEFAULT '', date text NOT NULL, created_at text NOT NULL, created_by text NOT NULL DEFAULT '')",
    ),
    d.prepare(
      'CREATE INDEX IF NOT EXISTS idx_order_payments_order ON order_payments (order_id, date)',
    ),
  ]);
  const partnerCols = await stmt('PRAGMA table_info(partners)').all();
  const partnerNames = new Set(
    partnerCols.results.map((column) => String(obj(column).name)),
  );
  if (!partnerNames.has('share')) {
    await stmt(
      'ALTER TABLE partners ADD share integer NOT NULL DEFAULT 0',
    ).run();
  }
  await ensureActorColumns();
  const orderNames = await columnNames('orders');
  const orderAlters = [
    await addColumn(
      'orders',
      orderNames,
      'paid_partner_id',
      "paid_partner_id text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'orders',
      orderNames,
      'cost_partner_id',
      "cost_partner_id text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'orders',
      orderNames,
      'shipping_carrier',
      "shipping_carrier text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'orders',
      orderNames,
      'shipping_amount',
      'shipping_amount integer NOT NULL DEFAULT 0',
    ),
    await addColumn(
      'orders',
      orderNames,
      'kind',
      "kind text NOT NULL DEFAULT 'venta'",
    ),
  ].filter(Boolean);
  if (orderAlters.length)
    await d.batch(orderAlters as ReturnType<typeof stmt>[]);
  await stmt(
    "INSERT INTO order_payments(id,order_id,amount,partner_id,date,created_at,created_by) SELECT lower(hex(randomblob(16))),o.id,o.paid-COALESCE((SELECT SUM(p.amount) FROM order_payments p WHERE p.order_id=o.id),0),o.paid_partner_id,o.date,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'' FROM orders o WHERE o.paid>COALESCE((SELECT SUM(p.amount) FROM order_payments p WHERE p.order_id=o.id),0)",
  ).run();
  const entryNames = await columnNames('account_entries');
  const entryAlters = [
    await addColumn(
      'account_entries',
      entryNames,
      'supplier_id',
      "supplier_id text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'receipt',
      "receipt text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'fx_rate',
      'fx_rate integer NOT NULL DEFAULT 0',
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'amount_ars',
      'amount_ars integer NOT NULL DEFAULT 0',
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'amount_usd',
      'amount_usd integer NOT NULL DEFAULT 0',
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'order_id',
      "order_id text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'stock_movement_id',
      "stock_movement_id text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'order_item_ids',
      "order_item_ids text NOT NULL DEFAULT '[]'",
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'stock_advance',
      'stock_advance integer NOT NULL DEFAULT 0',
    ),
    await addColumn(
      'account_entries',
      entryNames,
      'stock_movement_ids',
      "stock_movement_ids text NOT NULL DEFAULT '[]'",
    ),
  ].filter(Boolean);
  if (entryAlters.length)
    await d.batch(entryAlters as ReturnType<typeof stmt>[]);
  await ensureTasksTable();
  await ensurePriceLists();
}

export async function ensureVouchers() {
  const d = db();
  await d.batch([
    d.prepare(
      "CREATE TABLE IF NOT EXISTS vouchers (id text PRIMARY KEY NOT NULL, code text NOT NULL, discount integer NOT NULL, expires_on text NOT NULL DEFAULT '', max_uses integer NOT NULL DEFAULT 0, stackable integer NOT NULL DEFAULT 0, note text NOT NULL DEFAULT '', archived integer NOT NULL DEFAULT 0, created_at text NOT NULL, created_by text NOT NULL DEFAULT '', version integer NOT NULL DEFAULT 1)",
    ),
    d.prepare(
      'CREATE UNIQUE INDEX IF NOT EXISTS vouchers_code ON vouchers(code)',
    ),
  ]);
  const voucherColumns = await columnNames('vouchers');
  const eventColumn = await addColumn(
    'vouchers',
    voucherColumns,
    'event',
    "event text NOT NULL DEFAULT ''",
  );
  if (eventColumn) await eventColumn.run();
  const names = await columnNames('orders');
  const alters = [
    await addColumn('orders', names, 'voucher_id', "voucher_id text NOT NULL DEFAULT ''"),
    await addColumn('orders', names, 'voucher_code', "voucher_code text NOT NULL DEFAULT ''"),
    await addColumn('orders', names, 'voucher_discount', 'voucher_discount integer NOT NULL DEFAULT 0'),
  ].filter(Boolean);
  if (alters.length) await d.batch(alters as ReturnType<typeof stmt>[]);
}

function voucherRow(row: unknown): Voucher {
  const v = obj(row);
  return {
    id: String(v.id),
    code: String(v.code || ''),
    discount: Number(v.discount) || 0,
    expires_on: typeof v.expires_on === 'string' ? v.expires_on : '',
    max_uses: Number(v.max_uses) || 0,
    stackable: Number(v.stackable) ? 1 : 0,
    note: typeof v.note === 'string' ? v.note : '',
    event: typeof v.event === 'string' ? v.event : '',
    archived: Number(v.archived) ? 1 : 0,
    created_at: typeof v.created_at === 'string' ? v.created_at : '',
    created_by: typeof v.created_by === 'string' ? v.created_by : '',
    version: Number(v.version) || 1,
  };
}

/** Voucher por código, para el sitio. null si no existe. */
export async function voucherByCode(code: string) {
  await ensureVouchers();
  const row = await stmt(
    'SELECT * FROM vouchers WHERE code=? LIMIT 1',
    normalizeVoucherCode(code),
  ).first();
  if (!row) return null;
  const voucher = voucherRow(row);
  const uses =
    (
      await stmt(
        'SELECT COUNT(*) n FROM orders WHERE voucher_id=? AND deleted=0',
        voucher.id,
      ).first<{ n: number }>()
    )?.n || 0;
  return { voucher, uses };
}

export async function ensureTasksTable() {
  const d = db();
  await d.batch([
    d.prepare(
      "CREATE TABLE IF NOT EXISTS tasks (id text PRIMARY KEY NOT NULL, created_at text NOT NULL, due_date text NOT NULL, partner_id text NOT NULL, supplier_id text NOT NULL DEFAULT '', customer_id text NOT NULL DEFAULT '', kind text NOT NULL, kind_other text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', done integer NOT NULL DEFAULT 0, created_by text NOT NULL DEFAULT '', version integer NOT NULL DEFAULT 1, FOREIGN KEY (partner_id) REFERENCES partners(id))",
    ),
    d.prepare(
      'CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks (due_date, done)',
    ),
    d.prepare(
      'CREATE INDEX IF NOT EXISTS idx_tasks_partner ON tasks (partner_id)',
    ),
  ]);
  const taskNames = await columnNames('tasks');
  const taskAlters = [
    await addColumn(
      'tasks',
      taskNames,
      'customer_id',
      "customer_id text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'tasks',
      taskNames,
      'kind_other',
      "kind_other text NOT NULL DEFAULT ''",
    ),
  ].filter(Boolean);
  if (taskAlters.length)
    await d.batch(taskAlters as ReturnType<typeof stmt>[]);
}

/** Le da su código de dirección pública a cada lista que no lo tenga. */
async function assignPriceListCodes() {
  const sinCodigo = await stmt(
    "SELECT id FROM price_lists WHERE code = ''",
  ).all<{ id: string }>();
  for (const { id } of sinCodigo.results) {
    await stmt(
      "UPDATE price_lists SET code=? WHERE id=? AND code=''",
      nuevoCodigoLista(),
      id,
    ).run();
  }
  const sinCodigoPedidos = await stmt(
    "SELECT id FROM price_lists WHERE orders_code = ''",
  ).all<{ id: string }>();
  for (const { id } of sinCodigoPedidos.results) {
    await stmt(
      "UPDATE price_lists SET orders_code=? WHERE id=? AND orders_code=''",
      nuevoCodigoCashflow(),
      id,
    ).run();
  }
}

async function addColumn(
  table: string,
  names: Set<string>,
  column: string,
  ddl: string,
) {
  if (names.has(column)) return null;
  return stmt(`ALTER TABLE ${table} ADD ${ddl}`);
}

async function columnNames(table: string) {
  const cols = await stmt(`PRAGMA table_info(${table})`).all();
  return new Set(cols.results.map((column) => String(obj(column).name)));
}

export async function ensureActorColumns() {
  const d = db();
  const partnerNames = await columnNames('partners');
  const orderNames = await columnNames('orders');
  const productNames = await columnNames('products');
  const movementNames = await columnNames('stock_movements');
  const cashoutNames = await columnNames('partner_cashouts');
  const contactNames = await columnNames('contacts');
  const alters = [
    await addColumn(
      'contacts',
      contactNames,
      'deleted',
      'deleted integer NOT NULL DEFAULT 0',
    ),
    await addColumn(
      'partners',
      partnerNames,
      'email',
      "email text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'partners',
      partnerNames,
      'password_hash',
      "password_hash text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'orders',
      orderNames,
      'created_by',
      "created_by text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'orders',
      orderNames,
      'archived_by',
      "archived_by text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'orders',
      orderNames,
      'deleted',
      'deleted integer NOT NULL DEFAULT 0',
    ),
    await addColumn(
      'orders',
      orderNames,
      'deleted_by',
      "deleted_by text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'products',
      productNames,
      'created_by',
      "created_by text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'products',
      productNames,
      'archived_by',
      "archived_by text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'products',
      productNames,
      'unit',
      "unit text NOT NULL DEFAULT 'unidad'",
    ),
    await addColumn(
      'stock_movements',
      movementNames,
      'created_by',
      "created_by text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'stock_movements',
      movementNames,
      'unit_cost',
      'unit_cost integer NOT NULL DEFAULT 0',
    ),
    await addColumn(
      'stock_movements',
      movementNames,
      'source_movement_id',
      "source_movement_id text NOT NULL DEFAULT ''",
    ),
    await addColumn(
      'partner_cashouts',
      cashoutNames,
      'created_by',
      "created_by text NOT NULL DEFAULT ''",
    ),
  ].filter(Boolean);
  if (alters.length) await d.batch(alters as ReturnType<typeof stmt>[]);
  await d.batch([
    d.prepare(
      'CREATE TABLE IF NOT EXISTS sessions (id text PRIMARY KEY NOT NULL, partner_id text NOT NULL, expires_at text NOT NULL, FOREIGN KEY (partner_id) REFERENCES partners(id))',
    ),
  ]);
}
export async function ensureConfiguredCatalog() {
  const d = db();
  const productCols = await stmt('PRAGMA table_info(products)').all();
  const productNames = new Set(
    productCols.results.map((column) => String(obj(column).name)),
  );
  const movementCols = await stmt('PRAGMA table_info(stock_movements)').all();
  const movementNames = new Set(
    movementCols.results.map((column) => String(obj(column).name)),
  );
  const alters = [
    ...(!productNames.has('kind')
      ? [stmt("ALTER TABLE products ADD kind text NOT NULL DEFAULT 'sku'")]
      : []),
    ...(!movementNames.has('config')
      ? [
          stmt(
            "ALTER TABLE stock_movements ADD config text NOT NULL DEFAULT '{}'",
          ),
        ]
      : []),
    ...(!movementNames.has('config_key')
      ? [
          stmt(
            "ALTER TABLE stock_movements ADD config_key text NOT NULL DEFAULT ''",
          ),
        ]
      : []),
    ...(!movementNames.has('location')
      ? [
          stmt(
            "ALTER TABLE stock_movements ADD location text NOT NULL DEFAULT ''",
          ),
        ]
      : []),
    ...(!movementNames.has('supplier_id')
      ? [
          stmt(
            "ALTER TABLE stock_movements ADD supplier_id text NOT NULL DEFAULT ''",
          ),
        ]
      : []),
    ...(!movementNames.has('photos')
      ? [
          stmt(
            "ALTER TABLE stock_movements ADD photos text NOT NULL DEFAULT '[]'",
          ),
        ]
      : []),
    ...(!movementNames.has('cost_paid')
      ? [
          stmt(
            'ALTER TABLE stock_movements ADD cost_paid integer NOT NULL DEFAULT 0',
          ),
        ]
      : []),
    ...(!movementNames.has('paid_partner_id')
      ? [
          stmt(
            "ALTER TABLE stock_movements ADD paid_partner_id text NOT NULL DEFAULT ''",
          ),
        ]
      : []),
    ...(!productNames.has('pricing')
      ? [stmt("ALTER TABLE products ADD pricing text NOT NULL DEFAULT '{}'")]
      : []),
  ];
  if (alters.length) await d.batch(alters);
  const pending = JSON.stringify({
    Costo: 'Pendiente de definir',
    'Precio de lista': 'Pendiente de definir',
  });
  await d.batch([
    stmt(
      "INSERT OR IGNORE INTO categories(id,name,fields) VALUES('monturas','Monturas','[]')",
    ),
    stmt(
      "INSERT OR IGNORE INTO categories(id,name,fields) VALUES('cascos','Cascos','[]')",
    ),
    stmt(
      "INSERT OR IGNORE INTO categories(id,name,fields) VALUES('rodilleras','Rodilleras','[]')",
    ),
    stmt(
      "INSERT OR IGNORE INTO categories(id,name,fields) VALUES('botas','Botas','[]')",
    ),
    stmt(
      "INSERT OR IGNORE INTO categories(id,name,fields) VALUES('tacos','Tacos','[]')",
    ),
    stmt(
      'CREATE INDEX IF NOT EXISTS idx_stock_product_config ON stock_movements (product_id, config_key)',
    ),
    stmt('DROP TRIGGER IF EXISTS stock_no_negative'),
    stmt(
      `CREATE TRIGGER stock_no_negative BEFORE INSERT ON stock_movements WHEN NEW.quantity + COALESCE((SELECT SUM(quantity) FROM stock_movements WHERE product_id=NEW.product_id AND COALESCE(config_key,'')=COALESCE(NEW.config_key,'')),0) < 0 BEGIN SELECT RAISE(ABORT,'STOCK_NEGATIVE'); END`,
    ),
    stmt('DROP TRIGGER IF EXISTS order_closed_stock'),
    stmt('DROP TRIGGER IF EXISTS order_reopened_stock'),
    stmt(
      "INSERT OR IGNORE INTO products(id,name,sku,category,supplier_id,cost,price,ff_discount,ff_price,promo_kind,promo_value,photos,options,attributes,pricing,kind) VALUES ('cfg-montura','Montura','MONTURA','monturas',NULL,0,0,1500,NULL,'none',0,'[]','[]',?,'{}','configured')",
      pending,
    ),
    stmt(
      "INSERT OR IGNORE INTO products(id,name,sku,category,supplier_id,cost,price,ff_discount,ff_price,promo_kind,promo_value,photos,options,attributes,pricing,kind) VALUES ('cfg-casco','Casco','CASCO','cascos',NULL,0,0,1500,NULL,'none',0,'[]','[]',?,'{}','configured')",
      pending,
    ),
    stmt(
      "INSERT OR IGNORE INTO products(id,name,sku,category,supplier_id,cost,price,ff_discount,ff_price,promo_kind,promo_value,photos,options,attributes,pricing,kind) VALUES ('cfg-rodillera','Rodillera','RODILLERA','rodilleras',NULL,0,0,1500,NULL,'none',0,'[]','[]',?,'{}','configured')",
      pending,
    ),
    stmt(
      "INSERT OR IGNORE INTO products(id,name,sku,category,supplier_id,cost,price,ff_discount,ff_price,promo_kind,promo_value,photos,options,attributes,pricing,kind) VALUES ('cfg-bota','Bota','BOTA','botas',NULL,0,0,1500,NULL,'none',0,'[]','[]',?,'{}','configured')",
      pending,
    ),
    stmt(
      "INSERT OR IGNORE INTO products(id,name,sku,category,supplier_id,cost,price,ff_discount,ff_price,promo_kind,promo_value,photos,options,attributes,pricing,kind) VALUES ('cfg-taco','Taco','TACO','tacos',NULL,0,0,1500,NULL,'none',0,'[]','[]',?,'{}','configured')",
      pending,
    ),
    stmt(
      "UPDATE products SET kind='configured', version=version+1 WHERE id IN ('cfg-montura','cfg-casco','cfg-rodillera','cfg-bota','cfg-taco') AND kind!='configured'",
    ),
  ]);
}

function usesWarehouseStock(item: Item, product?: Product) {
  if (item.selections.make_to_order) return false;
  const kind = product ? configuredKindOf(product) : null;
  if (!kind) return true;
  return !!item.selections.from_stock;
}

function warehouseConfig(item: Item, product?: Product) {
  const kind = product ? configuredKindOf(product) : null;
  if (kind && item.selections.config) {
    const config = parseConfig(kind, item.selections.config);
    return { key: stockKey(kind, config), configJson: JSON.stringify(config) };
  }
  if (product && isCabezadaProduct(product) && item.selections.config) {
    try {
      const config = parseCabezadaConfig(item.selections.config);
      return {
        key: cabezadaStockKey(config),
        configJson: JSON.stringify(config),
      };
    } catch {
      return { key: '', configJson: '{}' };
    }
  }
  return { key: '', configJson: '{}' };
}

async function productsByIds(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map<string, Product>();
  const rows = await stmt(
    `SELECT * FROM products WHERE id IN (${unique.map(() => '?').join(',')})`,
    ...unique,
  ).all();
  return new Map(
    rows.results.map((row) => {
      const product = decode<Product>(row, ['photos', 'options', 'attributes']);
      product.kind = product.kind === 'configured' ? 'configured' : 'sku';
      return [product.id, product] as const;
    }),
  );
}

function movementConfig(raw: unknown): Record<string, unknown> {
  if (typeof raw === 'string' && raw) {
    try {
      return obj(JSON.parse(raw));
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === 'object') return obj(raw);
  return {};
}

async function reservedHoldsForProducts(
  productIds: string[],
  exceptOrderId: string,
) {
  const unique = [...new Set(productIds.filter(Boolean))];
  if (!unique.length) return [] as StockHold[];
  const products = await productsByIds(unique);
  const rows = await stmt(
    `SELECT o.id AS order_id, o.number AS order_number, i.product_id, i.quantity, i.selections
     FROM order_items i
     JOIN orders o ON o.id = i.order_id
     WHERE o.archived=0 AND o.deleted=0 AND o.status NOT IN ('entregado','cotización') AND o.id != ?
     AND i.product_id IN (${unique.map(() => '?').join(',')})`,
    exceptOrderId,
    ...unique,
  ).all<{
    order_id: string;
    order_number: string;
    product_id: string;
    quantity: number;
    selections: string;
  }>();
  const holds: StockHold[] = [];
  for (const row of rows.results) {
    const selections =
      typeof row.selections === 'string'
        ? (JSON.parse(row.selections) as Item['selections'])
        : row.selections;
    const product = products.get(row.product_id);
    const hold = itemStockHold(
      { product_id: row.product_id, quantity: row.quantity, selections },
      product ? configuredKindOf(product) : null,
      { id: row.order_id, number: row.order_number },
    );
    if (hold) holds.push(hold);
  }
  return holds;
}

async function assertFromStockAvailable(orderId: string, items: Item[]) {
  const productIds = [...new Set(items.map((item) => item.product_id))];
  if (!productIds.length) return;
  const [products, holds, movementRows] = await Promise.all([
    productsByIds(productIds),
    reservedHoldsForProducts(productIds, orderId),
    stmt(
      `SELECT id, product_id, order_id, created_at, config_key, quantity, location, supplier_id, config, source_movement_id
       FROM stock_movements
       WHERE product_id IN (${productIds.map(() => '?').join(',')})`,
      ...productIds,
    ).all<{
      id: string;
      product_id: string;
      order_id: string | null;
      created_at: string;
      config_key: string | null;
      quantity: number;
      location: string | null;
      supplier_id: string | null;
      config: unknown;
      source_movement_id: string | null;
    }>(),
  ]);
  const movements = movementRows.results.map((row) => ({
    id: row.id,
    product_id: row.product_id,
    order_id: row.order_id,
    created_at: row.created_at,
    config_key: row.config_key || '',
    quantity: row.quantity,
    location: row.location || '',
    supplier_id: row.supplier_id || '',
    config: movementConfig(row.config),
    source_movement_id: row.source_movement_id || '',
  }));
  const used = new Map<string, number>();
  const usedFromLoad = new Map<string, number>();
  for (const item of items) {
    const product = products.get(item.product_id);
    const kind = product ? configuredKindOf(product) : null;
    const hold = itemStockHold(item, kind, { id: orderId, number: '' });
    if (!hold) continue;
    const loadIds = hold.loadIds?.length
      ? hold.loadIds
      : hold.loadId
        ? [hold.loadId]
        : [];
    if (loadIds.length) {
      const working = new Map(stockLoadBalances(movements, item.product_id));
      for (const other of holds) {
        const ids = other.loadIds?.length
          ? other.loadIds
          : other.loadId
            ? [other.loadId]
            : [];
        if (!ids.length) continue;
        for (const part of allocateStockLoads(ids, working, other.quantity)) {
          working.set(
            part.loadId,
            (working.get(part.loadId) ?? 0) - part.quantity,
          );
        }
      }
      for (const loadId of loadIds) {
        working.set(
          loadId,
          (working.get(loadId) ?? 0) - (usedFromLoad.get(loadId) || 0),
        );
      }
      const parts = allocateStockLoads(loadIds, working, item.quantity);
      const got = parts.reduce((sum, part) => sum + part.quantity, 0);
      if (got < item.quantity) {
        const left = Math.max(0, got);
        throw new Error(
          left > 0
            ? `Las cargas elegidas para ${item.name} suman ${left} disponible${left === 1 ? '' : 's'}. Elegí más cargas o bajá la cantidad.`
            : `Las cargas elegidas para ${item.name} no tienen unidades disponibles.`,
        );
      }
      for (const part of parts) {
        usedFromLoad.set(
          part.loadId,
          (usedFromLoad.get(part.loadId) || 0) + part.quantity,
        );
      }
    }
    const rows = stockAvailability(movements, holds, item.product_id);
    const onHand = rows.reduce((sum, row) => sum + row.quantity, 0);
    // SKUs without warehouse stock can still be sold as backorder.
    if (!item.selections.from_stock && onHand <= 0) continue;
    const row = rows.find(
      (candidate) =>
        candidate.config_key === hold.configKey &&
        (!hold.location || candidate.location === hold.location),
    );
    const key = `${hold.productId}\t${hold.configKey}\t${hold.location}`;
    const taken = used.get(key) || 0;
    if (item.quantity > (row?.available || 0) - taken)
      throw new Error(
        onHand
          ? `Esa unidad de ${item.name} ya está reservada para otro pedido.`
          : `No hay stock disponible de ${item.name}.`,
      );
    used.set(key, taken + item.quantity);
  }
}

type LoadSource = {
  id: string;
  product_id: string;
  quantity: number;
  order_id: string | null;
  created_at: string;
  config_key: string;
  location: string;
  supplier_id: string;
};

async function stockLoad(id: string) {
  if (!id) return null;
  const load = await stmt(
    "SELECT id, product_id, quantity, order_id, COALESCE(created_at,'') created_at, COALESCE(config_key,'') config_key, COALESCE(location,'') location, COALESCE(supplier_id,'') supplier_id FROM stock_movements WHERE id=?",
    id,
  ).first<LoadSource>();
  return load && isStockLoad(load) ? load : null;
}

/** Applies the stock load(s) picked for an order item (location + supplier follow the load). */
async function withStockLoad(
  productId: string,
  selections: Item['selections'],
  rawLoadId: unknown,
  rawLoadIds?: unknown,
): Promise<Item['selections']> {
  const {
    stock_load_id: _previous,
    stock_load_ids: _previousIds,
    ...rest
  } = selections;
  const fromList = Array.isArray(rawLoadIds)
    ? rawLoadIds
        .filter((id): id is string => typeof id === 'string')
        .map((id) => str(id, 'Stock de origen', false, 64))
        .filter(Boolean)
    : [];
  const single =
    typeof rawLoadId === 'string'
      ? str(rawLoadId, 'Stock de origen', false, 64)
      : '';
  const loadIds = [...new Set(fromList.length ? fromList : single ? [single] : [])];
  if (!loadIds.length) return rest;
  const loads = [];
  for (const loadId of loadIds) {
    const load = await stockLoad(loadId);
    if (!load || load.product_id !== productId)
      throw new Error('La carga de stock elegida no corresponde al producto.');
    loads.push(load);
  }
  const sameLocation = loads.every((load) => load.location === loads[0]!.location);
  const sameSupplier = loads.every(
    (load) => load.supplier_id === loads[0]!.supplier_id,
  );
  return {
    ...rest,
    stock_load_id: loads[0]!.id,
    stock_load_ids: loadIds,
    location: sameLocation ? loads[0]!.location || undefined : undefined,
    supplier_id: sameSupplier
      ? loads[0]!.supplier_id || rest.supplier_id
      : rest.supplier_id,
  };
}

async function productLoadMovements(productId: string) {
  const rows = await stmt(
    "SELECT id, product_id, quantity, order_id, created_at, COALESCE(config_key,'') config_key, COALESCE(location,'') location, COALESCE(source_movement_id,'') source_movement_id FROM stock_movements WHERE product_id=?",
    productId,
  ).all<{
    id: string;
    product_id: string;
    quantity: number;
    order_id: string | null;
    created_at: string;
    config_key: string;
    location: string;
    source_movement_id: string;
  }>();
  return rows.results;
}

async function orderWarehouseMoves(
  order: { id: string; number: string },
  items: Item[],
  direction: 'close' | 'reopen',
  actor: { id: string },
  reason = direction === 'close' ? 'Entrega' : 'Reapertura',
) {
  const now = new Date().toISOString();
  if (direction === 'reopen') {
    const closes = await stmt(
      "SELECT product_id, SUM(quantity) quantity, MAX(config) config, COALESCE(config_key,'') config_key, COALESCE(location,'') location, MAX(supplier_id) supplier_id, COALESCE(source_movement_id,'') source_movement_id FROM stock_movements WHERE order_id=? GROUP BY product_id, COALESCE(config_key,''), COALESCE(location,''), COALESCE(source_movement_id,'') HAVING SUM(quantity) < 0",
      order.id,
    ).all<{
      product_id: string;
      quantity: number;
      config: unknown;
      config_key: string | null;
      location: string | null;
      supplier_id: string | null;
      source_movement_id: string;
    }>();
    return closes.results.map((row) =>
      stmt(
        'INSERT INTO stock_movements (id,product_id,order_id,quantity,reason,created_at,config,config_key,location,supplier_id,photos,created_by,source_movement_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        crypto.randomUUID(),
        row.product_id,
        order.id,
        Math.abs(row.quantity),
        `${reason} ${order.number}`,
        now,
        typeof row.config === 'string'
          ? row.config
          : JSON.stringify(movementConfig(row.config)),
        row.config_key || '',
        row.location || '',
        row.supplier_id || '',
        '[]',
        actor.id,
        row.source_movement_id,
      ),
    );
  }
  const already = await stmt(
    'SELECT COALESCE(SUM(quantity),0) qty FROM stock_movements WHERE order_id=?',
    order.id,
  ).first<{ qty: number }>();
  if ((already?.qty || 0) < 0) return [];
  const products = await productsByIds(items.map((item) => item.product_id));
  const statements = [];
  const taken = new Map<string, number>();
  for (const item of items) {
    const product = products.get(item.product_id);
    if (!usesWarehouseStock(item, product)) continue;
    const { key, configJson } = warehouseConfig(item, product);
    let loadIds = stockLoadIdsOf(item.selections);
    if (!loadIds.length) {
      const previous = await stmt(
        "SELECT source_movement_id FROM stock_movements WHERE order_id=? AND product_id=? AND COALESCE(config_key,'')=? AND quantity<0 AND COALESCE(source_movement_id,'')<>'' ORDER BY created_at ASC",
        order.id,
        item.product_id,
        key,
      ).all<{ source_movement_id: string }>();
      loadIds = [
        ...new Set(
          previous.results
            .map((row) => row.source_movement_id)
            .filter(Boolean),
        ),
      ];
    }
    if (!loadIds.length)
      throw new Error(
        `Elegí de qué stock sale ${item.name} antes de entregar el pedido.`,
      );
    const balances = new Map(
      stockLoadBalances(await productLoadMovements(item.product_id), item.product_id),
    );
    for (const [loadId, used] of taken) {
      balances.set(loadId, (balances.get(loadId) ?? 0) - used);
    }
    const loads = [];
    for (const loadId of loadIds) {
      const load = await stockLoad(loadId);
      if (!load || load.product_id !== item.product_id)
        throw new Error(
          `La carga de stock elegida para ${item.name} ya no existe. Elegí otra.`,
        );
      if (load.config_key !== key)
        throw new Error(
          `La carga elegida para ${item.name} no coincide con la combinación del pedido. Elegí otra.`,
        );
      loads.push(load);
    }
    // FIFO entre las cargas elegidas (por fecha de ingreso).
    loads.sort((a, b) => a.created_at.localeCompare(b.created_at));
    const orderedIds = loads.map((load) => load.id);
    const parts = allocateStockLoads(orderedIds, balances, item.quantity);
    const got = parts.reduce((sum, part) => sum + part.quantity, 0);
    if (got < item.quantity) {
      const left = Math.max(0, got);
      throw new Error(
        left > 0
          ? `Las cargas elegidas para ${item.name} suman ${left}. Elegí más cargas o ajustá la cantidad.`
          : `Las cargas elegidas para ${item.name} ya no tienen unidades. Elegí otras.`,
      );
    }
    const byId = new Map(loads.map((load) => [load.id, load]));
    for (const part of parts) {
      const load = byId.get(part.loadId)!;
      taken.set(load.id, (taken.get(load.id) || 0) + part.quantity);
      statements.push(
        stmt(
          'INSERT INTO stock_movements (id,product_id,order_id,quantity,reason,created_at,config,config_key,location,supplier_id,photos,created_by,source_movement_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
          crypto.randomUUID(),
          item.product_id,
          order.id,
          -part.quantity,
          `${reason} ${order.number}`,
          now,
          configJson,
          key,
          load.location,
          load.supplier_id || item.selections.supplier_id || '',
          '[]',
          actor.id,
          load.id,
        ),
      );
    }
  }
  return statements;
}

/** Adjusts an order's payments so they add up to `target`: adds the difference or trims the newest ones. */
async function paymentSync(
  orderId: string,
  target: number,
  partnerId: string,
  actor: { id: string },
) {
  const rows = (
    await stmt(
      'SELECT * FROM order_payments WHERE order_id=? ORDER BY date DESC, created_at DESC',
      orderId,
    ).all<OrderPayment>()
  ).results;
  let sum = rows.reduce((total, row) => total + Number(row.amount), 0);
  const statements: D1PreparedStatement[] = [];
  if (target > sum) {
    statements.push(
      stmt(
        'INSERT INTO order_payments(id,order_id,amount,partner_id,date,created_at,created_by) VALUES(?,?,?,?,?,?,?)',
        crypto.randomUUID(),
        orderId,
        target - sum,
        partnerId,
        todayInBuenosAires(),
        new Date().toISOString(),
        actor.id,
      ),
    );
    return statements;
  }
  for (const row of rows) {
    if (sum <= target) break;
    const amount = Number(row.amount);
    if (sum - amount >= target) {
      statements.push(stmt('DELETE FROM order_payments WHERE id=?', row.id));
      sum -= amount;
    } else {
      statements.push(
        stmt(
          'UPDATE order_payments SET amount=? WHERE id=?',
          amount - (sum - target),
          row.id,
        ),
      );
      sum = target;
    }
  }
  return statements;
}

async function latestPaymentPartner(orderId: string, excludeId = '') {
  const row = await stmt(
    'SELECT partner_id FROM order_payments WHERE order_id=? AND id<>? ORDER BY date DESC, created_at DESC LIMIT 1',
    orderId,
    excludeId,
  ).first<{ partner_id: string }>();
  return row?.partner_id || '';
}

export async function allData() {
  await ensureAccountTables();
  await ensureContactExtras();
  await ensureVouchers();
  await ensureConfiguredCatalog();
  const d = db();
  const [
    c,
    p,
    o,
    i,
    m,
    cat,
    s,
    partners,
    priceLists,
    expenses,
    cashouts,
    entries,
    tasks,
    payments,
    vouchers,
  ] = await d.batch([
    d.prepare('SELECT * FROM contacts ORDER BY name'),
    d.prepare(
      'SELECT p.*,COALESCE((SELECT SUM(quantity) FROM stock_movements m WHERE m.product_id=p.id),0) stock FROM products p ORDER BY name',
    ),
    d.prepare('SELECT * FROM orders ORDER BY date DESC,number DESC'),
    d.prepare('SELECT * FROM order_items'),
    d.prepare('SELECT * FROM stock_movements ORDER BY created_at DESC'),
    d.prepare('SELECT * FROM categories ORDER BY name'),
    d.prepare('SELECT currency FROM settings WHERE id=1'),
    d.prepare('SELECT * FROM partners ORDER BY name'),
    d.prepare(
      'SELECT * FROM price_lists ORDER BY archived ASC, sort ASC, name ASC',
    ),
    d.prepare(
      'SELECT * FROM account_expenses ORDER BY date DESC, created_at DESC',
    ),
    d.prepare(
      'SELECT * FROM partner_cashouts ORDER BY date DESC, created_at DESC',
    ),
    d.prepare(
      'SELECT * FROM account_entries ORDER BY date DESC, created_at DESC',
    ),
    d.prepare(
      'SELECT * FROM tasks ORDER BY done ASC, due_date ASC, created_at DESC',
    ),
    d.prepare('SELECT * FROM order_payments ORDER BY date ASC, created_at ASC'),
    d.prepare('SELECT * FROM vouchers ORDER BY archived ASC, created_at DESC'),
  ]);
  const items = i.results.map((r) => decode<Item>(r, ['selections']));
  return {
    contacts: c.results.map((r) => decode<Contact>(r, ['fiscal'])),
    products: p.results.map((r) => {
      const raw = obj(r);
      const product = decode<Product>(
        { ...raw, pricing: raw.pricing ?? '{}', list_prices: raw.list_prices ?? '{}' },
        ['photos', 'options', 'attributes', 'pricing', 'list_prices'],
      );
      return {
        ...product,
        kind: product.kind === 'configured' ? 'configured' : 'sku',
        unit: isProductUnit(product.unit) ? product.unit : 'unidad',
        pricing: parsePricing(product.pricing),
        list_prices: parseListPrices(product.list_prices),
      };
    }),
    orders: o.results.map((r) => {
      const row = obj(r);
      return {
        ...row,
        shipping_carrier:
          typeof row.shipping_carrier === 'string' ? row.shipping_carrier : '',
        shipping_amount:
          typeof row.shipping_amount === 'number' ? row.shipping_amount : 0,
        paid_partner_id:
          typeof row.paid_partner_id === 'string' ? row.paid_partner_id : '',
        cost_partner_id:
          typeof row.cost_partner_id === 'string' ? row.cost_partner_id : '',
        price_list_id:
          typeof row.price_list_id === 'string' ? row.price_list_id : '',
        voucher_id: typeof row.voucher_id === 'string' ? row.voucher_id : '',
        voucher_code:
          typeof row.voucher_code === 'string' ? row.voucher_code : '',
        voucher_discount: Number(row.voucher_discount) || 0,
        kind: row.kind === 'sponsoreo' ? 'sponsoreo' : 'venta',
        items: items.filter((item) => item.order_id === row.id),
      };
    }),
    price_lists: priceLists.results.map((row) => {
      const list = obj(row);
      return {
        id: String(list.id),
        name: String(list.name || ''),
        discount: Number(list.discount) || 0,
        archived: Number(list.archived) ? 1 : 0,
        version: Number(list.version) || 1,
        sort: Number(list.sort) || 0,
        code: typeof list.code === 'string' ? list.code : '',
        orders_code:
          typeof list.orders_code === 'string' ? list.orders_code : '',
      } as PriceList;
    }),
    movements: m.results.map((r) => {
      const row = obj(r);
      let config: Record<string, unknown> = {};
      if (typeof row.config === 'string' && row.config) {
        try {
          config = obj(JSON.parse(rewriteMonturaGamuzaText(row.config)));
        } catch {
          config = {};
        }
      } else if (row.config && typeof row.config === 'object') {
        config = obj(row.config);
        if (config.material === 'gamuza') config.material = 'descarne';
        if (config.materialAsiento === 'gamuza')
          config.materialAsiento = 'descarne';
      }
      return {
        ...row,
        config,
        config_key:
          typeof row.config_key === 'string'
            ? rewriteMonturaGamuzaText(row.config_key)
            : '',
        location: typeof row.location === 'string' ? row.location : '',
        supplier_id:
          typeof row.supplier_id === 'string' ? row.supplier_id : '',
        photos: photos(row.photos),
        cost_paid: Number(row.cost_paid) ? 1 : 0,
        paid_partner_id:
          typeof row.paid_partner_id === 'string' ? row.paid_partner_id : '',
        unit_cost: Number(row.unit_cost) || 0,
        source_movement_id:
          typeof row.source_movement_id === 'string'
            ? row.source_movement_id
            : '',
      };
    }),
    categories: cat.results.map((r) => decode<Category>(r, ['fields'])),
    partners: partners.results.map((row) => {
      const partner = obj(row);
      const hash = String(partner.password_hash || '');
      delete partner.password_hash;
      return {
        ...partner,
        share: Number(partner.share) || 0,
        email: String(partner.email || ''),
        has_password: hash ? 1 : 0,
      } as Partner;
    }),
    expenses: expenses.results as AccountExpense[],
    cashouts: cashouts.results as PartnerCashout[],
    entries: (entries.results as AccountEntry[]).map((row) => ({
      ...row,
      supplier_id: typeof row.supplier_id === 'string' ? row.supplier_id : '',
      order_id: typeof row.order_id === 'string' ? row.order_id : '',
      order_item_ids: parseOrderItemIds(
        (row as { order_item_ids?: unknown }).order_item_ids,
      ),
      stock_movement_id:
        typeof row.stock_movement_id === 'string' ? row.stock_movement_id : '',
      stock_advance: Number((row as { stock_advance?: unknown }).stock_advance) ? 1 : 0,
      stock_movement_ids: parseOrderItemIds(
        (row as { stock_movement_ids?: unknown }).stock_movement_ids,
      ),
      receipt: typeof row.receipt === 'string' ? row.receipt : '',
      fx_rate: Number(row.fx_rate) || 0,
      amount_ars: Number(row.amount_ars) || 0,
      amount_usd:
        row.currency === 'USD'
          ? Number(row.amount) || 0
          : Number(row.amount_usd) || 0,
    })),
    payments: (payments.results as OrderPayment[]).map((row) => ({
      ...row,
      amount: Number(row.amount) || 0,
      partner_id: typeof row.partner_id === 'string' ? row.partner_id : '',
      created_by: typeof row.created_by === 'string' ? row.created_by : '',
    })),
    tasks: (tasks.results as Task[]).map((row) => ({
      ...row,
      supplier_id: typeof row.supplier_id === 'string' ? row.supplier_id : '',
      customer_id: typeof row.customer_id === 'string' ? row.customer_id : '',
      kind_other: typeof row.kind_other === 'string' ? row.kind_other : '',
      description: typeof row.description === 'string' ? row.description : '',
      done: Number(row.done) ? 1 : 0,
      version: Number(row.version) || 1,
      created_by: typeof row.created_by === 'string' ? row.created_by : '',
    })),
    vouchers: vouchers.results.map(voucherRow),
    currency: s.results[0] ? obj(s.results[0]).currency : 'ARS',
  };
}
/** País y club del cliente: columnas agregadas después. */
let contactExtrasReady = false;
export async function ensureContactExtras() {
  if (contactExtrasReady) return;
  const names = await columnNames('contacts');
  const alters = [
    await addColumn('contacts', names, 'country', "country text NOT NULL DEFAULT ''"),
    await addColumn('contacts', names, 'club', "club text NOT NULL DEFAULT ''"),
  ].filter(Boolean);
  if (alters.length) await db().batch(alters as ReturnType<typeof stmt>[]);
  contactExtrasReady = true;
}

export async function contact(b: Record<string, unknown>) {
  await ensureContactExtras();
  const kind = choice(b.kind, ['supplier', 'customer'], 'Tipo');
  const id = b.id ? str(b.id, 'ID', true) : crypto.randomUUID();
  const name = str(b.name, 'Nombre', true, 150);
  const email = str(b.email, 'Email');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error('Email inválido.');
  const website = str(b.website, 'Web');
  if (website && !/^https?:\/\/[^\s]+$/.test(website))
    throw new Error('La web debe comenzar con https:// o http://.');
  const group = str(b.whatsapp_group || '', 'Grupo WhatsApp');
  const groupUrl = group ? whatsappGroup(group) : '';
  if (group && !groupUrl)
    throw new Error(
      'Ingresá un enlace de grupo de WhatsApp (chat.whatsapp.com).',
    );
  const fiscal = obj(b.fiscal);
  const taxId = str(fiscal.taxId || '', 'CUIT/CUIL');
  if (taxId && !/^\d{11}$/.test(taxId.replace(/-/g, '')))
    throw new Error('CUIT/CUIL debe tener 11 dígitos.');
  const f = {
    name: str(fiscal.name || '', 'Razón social'),
    taxId,
    address: str(fiscal.address || '', 'Domicilio fiscal'),
    vat: choice(
      fiscal.vat || 'Consumidor final',
      [
        'Consumidor final',
        'Responsable inscripto',
        'Monotributista',
        'Exento',
        'No informado',
      ],
      'Condición IVA',
    ),
  };
  const values = [
    kind,
    name,
    str(b.contact, 'Contacto'),
    str(b.title || '', 'Título'),
    str(b.address, 'Dirección'),
    str(b.phone, 'Teléfono'),
    email,
    website,
    groupUrl || '',
    str(b.notes, 'Notas', false, 2000),
    JSON.stringify(f),
    str(b.country || '', 'País', false, 80),
    str(b.club || '', 'Club', false, 120),
  ];
  if (b.id) {
    const result = await stmt(
      'UPDATE contacts SET kind=?,name=?,contact=?,title=?,address=?,phone=?,email=?,website=?,whatsapp_group=?,notes=?,fiscal=?,country=?,club=?,version=? WHERE id=? AND kind=? AND archived=0',
      ...values,
      integer(b.version, 'Versión') + 1,
      id,
      kind,
    ).run();
    if (!result.meta.changes) throw new Error('Contacto no disponible.');
  } else
    await stmt(
      'INSERT INTO contacts (kind,name,contact,title,address,phone,email,website,whatsapp_group,notes,fiscal,country,club,id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      ...values,
      id,
    ).run();
  return { id };
}
/**
 * Costo y precio del producto en la moneda del CRM. Si vinieron en la otra
 * moneda (toggle ARS/USD), se convierten con el tipo de cambio que se cargó y
 * se guarda el original.
 */
async function productMoney(b: Record<string, unknown>) {
  const base =
    (
      await stmt('SELECT currency FROM settings WHERE id=1').first<{
        currency: string;
      }>()
    )?.currency === 'ARS'
      ? 'ARS'
      : 'USD';
  const currency =
    b.money_currency === 'ARS' || b.money_currency === 'USD'
      ? b.money_currency
      : base;
  const costIn = integer(b.cost, 'Costo');
  const priceIn = integer(b.price, 'Precio');
  if (currency === base)
    return {
      cost: costIn,
      price: priceIn,
      currency: '',
      fxRate: 0,
      costOriginal: 0,
      priceOriginal: 0,
    };
  const fxRate = integer(b.fx_rate, 'Tipo de cambio');
  if (!fxRate) throw new Error('Tipo de cambio: debe ser mayor a cero.');
  const convert = (amount: number) =>
    base === 'USD' ? usdFromArs(amount, fxRate) : arsFromUsd(amount, fxRate);
  return {
    cost: convert(costIn),
    price: convert(priceIn),
    currency,
    fxRate,
    costOriginal: costIn,
    priceOriginal: priceIn,
  };
}
export async function product(
  b: Record<string, unknown>,
  actor?: { id: string },
) {
  const id = b.id ? str(b.id, 'ID', true) : crypto.randomUUID();
  const category = str(b.category, 'Categoría', true);
  if (!(await stmt('SELECT id FROM categories WHERE id=?', category).first()))
    throw new Error('Categoría inválida.');
  const supplier = b.supplier_id ? str(b.supplier_id, 'Proveedor') : null;
  if (
    supplier &&
    !(await stmt(
      "SELECT id FROM contacts WHERE id=? AND kind='supplier' AND archived=0",
      supplier,
    ).first())
  )
    throw new Error('Proveedor inválido.');
  const options = list(b.options, 30).map((v) => {
    const o = obj(v);
    return {
      id: str(o.id, 'ID opción', true),
      name: str(o.name, 'Nombre de opción', true, 100),
      price: integer(o.price),
      cost: integer(o.cost),
      photo: photo(o.photo),
    };
  });
  if (new Set(options.map((o) => o.id)).size !== options.length)
    throw new Error('Opciones duplicadas.');
  const photos = list(b.photos, 10).map(photo);
  await ensurePriceLists();
  const money = await productMoney(b);
  const price = money.price;
  const activeLists = (
    await stmt(
      'SELECT id, discount FROM price_lists WHERE archived=0',
    ).all<{ id: string; discount: number }>()
  ).results;
  const listPrices: Record<string, number> = {};
  if (b.list_prices && typeof b.list_prices === 'object' && !Array.isArray(b.list_prices)) {
    for (const [listId, amount] of Object.entries(
      b.list_prices as Record<string, unknown>,
    )) {
      if (!activeLists.some((entry) => entry.id === listId)) continue;
      if (amount === null || amount === undefined || amount === '') continue;
      const exact = integer(amount, 'Precio de lista especial');
      if (exact > price)
        throw new Error(
          'El precio especial no puede superar el precio de lista.',
        );
      listPrices[listId] = exact;
    }
  }
  // Compat: mapear F&F / promo viejos a list_prices si no vinieron exactos.
  const ffList =
    activeLists.find((entry) => entry.id === 'list-friends-family') ||
    activeLists.find((entry) => /friends|family|f&f/i.test(entry.id));
  const promoList =
    activeLists.find((entry) => entry.id === 'list-promocion') ||
    activeLists.find((entry) => /promo/i.test(entry.id));
  const pk = choice(
    b.promo_kind || 'none',
    ['none', 'percent', 'manual'],
    'Promoción',
  );
  const pv = integer(
    b.promo_value || 0,
    'Promoción',
    pk === 'percent' ? 10000 : 1e12,
  );
  const ffPrice =
    b.ff_price === null || b.ff_price === undefined
      ? null
      : integer(b.ff_price, 'Precio F&F');
  if (ffPrice !== null && ffPrice > price)
    throw new Error('El precio F&F no puede superar lista.');
  if (ffList && ffPrice !== null && listPrices[ffList.id] === undefined)
    listPrices[ffList.id] = ffPrice;
  if (promoList && pk === 'manual' && listPrices[promoList.id] === undefined) {
    if (pv > price)
      throw new Error('El precio promocional no puede superar lista.');
    listPrices[promoList.id] = pv;
  }
  const ffDiscount = integer(
    b.ff_discount !== undefined && b.ff_discount !== null
      ? b.ff_discount
      : ffList?.discount || 0,
    'F&F',
    10000,
  );
  const cost = money.cost;
  const productAttributes = attributes(b.attributes);
  if (cost > 0 && productAttributes.Costo === 'Pendiente de definir')
    delete productAttributes.Costo;
  // Precio 0 es válido (regalos); al guardar se considera definido.
  if (productAttributes['Precio de lista'] === 'Pendiente de definir')
    delete productAttributes['Precio de lista'];
  if (
    (ffPrice !== null || listPrices[ffList?.id || ''] != null) &&
    productAttributes['Precio F&F'] === 'Pendiente de definir'
  )
    delete productAttributes['Precio F&F'];
  const kind =
    id === TEMPLATE_IDS.rodilleras ||
    id === TEMPLATE_IDS.botas ||
    // Tacos comparte la categoría con productos comunes: sólo la plantilla es configurable.
    id === TEMPLATE_IDS.tacos ||
    category === 'monturas' ||
    category === 'cascos'
      ? 'configured'
      : 'sku';
  if (kind === 'configured') {
    const expected =
      category === 'cascos'
        ? TEMPLATE_IDS.cascos
        : category === 'rodilleras'
          ? TEMPLATE_IDS.rodilleras
          : category === 'botas'
            ? TEMPLATE_IDS.botas
            : category === 'tacos'
              ? TEMPLATE_IDS.tacos
              : TEMPLATE_IDS.monturas;
    if (!b.id || id !== expected)
      throw new Error(
        'Monturas, cascos, rodilleras, botas y tacos se configuran desde Productos.',
      );
  }
  const pricingJson = JSON.stringify(
    kind === 'configured' ? parsePricing(b.pricing) : {},
  );
  const unit =
    b.unit === undefined
      ? null
      : choice(b.unit, PRODUCT_UNITS.map((u) => u.id), 'Unidad');
  const syncedFfPrice =
    ffPrice ??
    (ffList && listPrices[ffList.id] != null ? listPrices[ffList.id]! : null);
  const values = [
    str(b.name, 'Nombre', true, 150),
    str(b.sku, 'SKU', true, 80).toUpperCase(),
    category,
    supplier,
    cost,
    price,
    ffDiscount,
    syncedFfPrice,
    pk,
    pv,
    JSON.stringify(photos),
    JSON.stringify(options),
    JSON.stringify(productAttributes),
    pricingJson,
    kind,
    JSON.stringify(listPrices),
    money.currency,
    money.fxRate,
    money.costOriginal,
    money.priceOriginal,
  ];
  if (b.id) {
    const result = await stmt(
      'UPDATE products SET name=?,sku=?,category=?,supplier_id=?,cost=?,price=?,ff_discount=?,ff_price=?,promo_kind=?,promo_value=?,photos=?,options=?,attributes=?,pricing=?,kind=?,list_prices=?,money_currency=?,fx_rate=?,cost_original=?,price_original=?,unit=COALESCE(?,unit),version=? WHERE id=? AND archived=0',
      ...values,
      unit,
      integer(b.version, 'Versión') + 1,
      id,
    ).run();
    if (!result.meta.changes) throw new Error('Producto no disponible.');
  } else {
    if (!actor?.id) throw new Error('Tenés que ingresar.');
    await stmt(
      'INSERT INTO products(name,sku,category,supplier_id,cost,price,ff_discount,ff_price,promo_kind,promo_value,photos,options,attributes,pricing,kind,list_prices,money_currency,fx_rate,cost_original,price_original,unit,id,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      ...values,
      unit || 'unidad',
      id,
      actor.id,
    ).run();
  }
  return { id };
}
async function customerIdForOrder(b: Record<string, unknown>) {
  const draft =
    b.customer && typeof b.customer === 'object' && !Array.isArray(b.customer)
      ? (b.customer as Record<string, unknown>)
      : null;
  if (draft) {
    const created = await contact({
      kind: 'customer',
      name: draft.name,
      contact: draft.contact || '',
      title: '',
      phone: draft.phone || '',
      email: draft.email || '',
      address: draft.address || '',
      website: '',
      whatsapp_group: '',
      notes: draft.notes || '',
      country: draft.country || '',
      club: draft.club || '',
      fiscal: {},
    });
    return created.id;
  }
  const customer = str(b.customer_id, 'Cliente', true);
  // Cliente existente que llegó por una solicitud del sitio: el país y el club
  // completan su ficha sólo si estaban vacíos.
  const extra =
    b.customer_extra && typeof b.customer_extra === 'object'
      ? (b.customer_extra as Record<string, unknown>)
      : null;
  if (extra && customer !== '__new__') {
    await ensureContactExtras();
    const country = str(extra.country || '', 'País', false, 80);
    const club = str(extra.club || '', 'Club', false, 120);
    // Sólo si cambia algo: cada cambio de contacto sube la versión (lo exige
    // un trigger) y no conviene invalidar una edición abierta por nada.
    await stmt(
      "UPDATE contacts SET country=CASE WHEN country='' THEN ? ELSE country END, club=CASE WHEN club='' THEN ? ELSE club END, version=version+1 WHERE id=? AND kind='customer' AND ((country='' AND ?<>'') OR (club='' AND ?<>''))",
      country,
      club,
      customer,
      country,
      club,
    ).run();
  }
  if (customer === '__new__')
    throw new Error('Completá los datos del cliente nuevo.');
  if (
    !(await stmt(
      "SELECT id FROM contacts WHERE id=? AND kind='customer' AND archived=0",
      customer,
    ).first())
  )
    throw new Error('Seleccioná un cliente activo.');
  return customer;
}

/**
 * El voucher que lleva el pedido, ya validado, o null.
 *
 * Si el pedido ya tenía ese voucher se respeta el % con que se aplicó y no se
 * vuelve a mirar el vencimiento ni el tope: editar un pedido viejo no le saca
 * el descuento. Un voucher nuevo se valida contra la fecha del pedido.
 */
async function orderVoucher(
  b: Record<string, unknown>,
  existing: Order | null | undefined,
  order: { id: string; sponsor: boolean; date: string; items: Item[] },
) {
  await ensureVouchers();
  const voucherId = str(b.voucher_id || '', 'Voucher', false, 64);
  if (!voucherId) return null;
  const row = await stmt('SELECT * FROM vouchers WHERE id=?', voucherId).first();
  const kept =
    existing?.voucher_id === voucherId && existing.voucher_discount
      ? {
          id: voucherId,
          code: existing.voucher_code || '',
          discount: Number(existing.voucher_discount) || 0,
        }
      : null;
  if (!row && !kept) throw new Error('Voucher no disponible.');
  const voucher = row ? voucherRow(row) : null;
  // Listas con descuento en el pedido o en sus líneas.
  const lists = (
    await stmt('SELECT id, discount FROM price_lists').all<{
      id: string;
      discount: number;
    }>()
  ).results;
  const listIds = [
    str(b.price_list_id || '', 'Lista de precios', false, 64),
    ...order.items
      .filter((item) => item.selections.sale_mode !== 'fixed')
      .map((item) => item.selections.price_list_id || ''),
  ];
  const listDiscount = listIds.some(
    (listId) =>
      !!listId && (lists.find((list) => list.id === listId)?.discount || 0) > 0,
  );
  if (kept) {
    if (order.sponsor) throw new Error('Un sponsoreo no lleva voucher.');
    if (listDiscount && voucher && !voucher.stackable)
      throw new Error(
        `El voucher ${kept.code} no se acumula con una lista de precios con descuento.`,
      );
    return kept;
  }
  if (!voucher) throw new Error('Voucher no disponible.');
  const uses =
    (
      await stmt(
        'SELECT COUNT(*) n FROM orders WHERE voucher_id=? AND deleted=0 AND id<>?',
        voucher.id,
        order.id,
      ).first<{ n: number }>()
    )?.n || 0;
  const reason = voucherBlockReason(voucher, {
    date: order.date,
    uses,
    listDiscount,
    sponsor: order.sponsor,
  });
  if (reason) throw new Error(reason);
  return { id: voucher.id, code: voucher.code, discount: voucher.discount };
}

/** Alta y edición de un voucher. */
async function saveVoucher(b: Record<string, unknown>, actor: { id: string }) {
  await ensureVouchers();
  const code = normalizeVoucherCode(b.code);
  if (!validVoucherCode(code))
    throw new Error(
      'El código va en letras y números, sin espacios, de 3 a 32 caracteres (ej. ICONIC20).',
    );
  const discount = integer(b.discount, 'Descuento', 10000);
  if (discount <= 0) throw new Error('El descuento tiene que ser mayor a 0%.');
  const expiresOn = date(b.expires_on, true);
  const maxUses = integer(b.max_uses ?? 0, 'Usos máximos', 100000);
  const stackable = integer(b.stackable ?? 0, 'Acumulable', 1);
  const note = str(b.note || '', 'Nota', false, 500);
  const archived = integer(b.archived ?? 0, 'Archivado', 1);
  const clash = await stmt(
    'SELECT id FROM vouchers WHERE code=? AND id<>?',
    code,
    String(b.id || ''),
  ).first();
  if (clash) throw new Error(`Ya existe un voucher ${code}.`);
  if (b.id) {
    const id = str(b.id, 'ID', true);
    const version = integer(b.version, 'Versión');
    const r = await stmt(
      'UPDATE vouchers SET code=?,discount=?,expires_on=?,max_uses=?,stackable=?,note=?,archived=?,version=version+1 WHERE id=? AND version=?',
      code,
      discount,
      expiresOn,
      maxUses,
      stackable,
      note,
      archived,
      id,
      version,
    ).run();
    if (!r.meta.changes)
      throw new Error('Otro cambio actualizó este voucher. Recargá antes de editar.');
    return { id };
  }
  const id = crypto.randomUUID();
  await stmt(
    'INSERT INTO vouchers(id,code,discount,expires_on,max_uses,stackable,note,archived,created_at,created_by,version) VALUES(?,?,?,?,?,?,?,0,?,?,1)',
    id,
    code,
    discount,
    expiresOn,
    maxUses,
    stackable,
    note,
    new Date().toISOString(),
    actor.id,
  ).run();
  return { id };
}

/** Alta en lote: N vouchers iguales de un evento, con código correlativo. */
async function saveVoucherBatch(b: Record<string, unknown>, actor: { id: string }) {
  await ensureVouchers();
  const event = str(b.event, 'Evento', true, 80).trim();
  if (!event) throw new Error('Poné el nombre del evento.');
  const prefix = normalizeVoucherCode(b.prefix);
  if (!/^[A-Z0-9][A-Z0-9_-]{1,27}$/.test(prefix))
    throw new Error(
      'El prefijo va en letras y números, sin espacios, de 2 a 28 caracteres (ej. COPARANQUELES).',
    );
  const count = integer(b.count, 'Cantidad', 200);
  if (count < 1) throw new Error('La cantidad tiene que ser al menos 1.');
  const discount = integer(b.discount, 'Descuento', 10000);
  if (discount <= 0) throw new Error('El descuento tiene que ser mayor a 0%.');
  const expiresOn = date(b.expires_on, true);
  const maxUses = integer(b.max_uses ?? 0, 'Usos máximos', 100000);
  const stackable = integer(b.stackable ?? 0, 'Acumulable', 1);
  const note = str(b.note || '', 'Nota', false, 500);
  const existing = await db()
    .prepare('SELECT code FROM vouchers WHERE substr(code,1,?)=?')
    .bind(prefix.length, prefix)
    .all<{ code: string }>();
  const codes = batchVoucherCodes(
    prefix,
    count,
    existing.results.map((row) => row.code),
  );
  const invalid = codes.find((code) => !validVoucherCode(code));
  if (invalid) throw new Error(`El código ${invalid} es demasiado largo.`);
  const now = new Date().toISOString();
  await db().batch(
    codes.map((code) =>
      stmt(
        'INSERT INTO vouchers(id,code,discount,expires_on,max_uses,stackable,note,event,archived,created_at,created_by,version) VALUES(?,?,?,?,?,?,?,?,0,?,?,1)',
        crypto.randomUUID(),
        code,
        discount,
        expiresOn,
        maxUses,
        stackable,
        note,
        event,
        now,
        actor.id,
      ),
    ),
  );
  return { ok: true, codes };
}

/** Cambios sobre todos los vouchers de un evento: archivar o vencimiento. */
async function saveVoucherEvent(b: Record<string, unknown>) {
  await ensureVouchers();
  const event = str(b.event, 'Evento', true, 80);
  const r =
    b.expires_on !== undefined
      ? await stmt(
          'UPDATE vouchers SET expires_on=?,version=version+1 WHERE event=?',
          date(b.expires_on, true),
          event,
        ).run()
      : await stmt(
          'UPDATE vouchers SET archived=?,version=version+1 WHERE event=?',
          integer(b.archived, 'Archivado', 1),
          event,
        ).run();
  if (!r.meta.changes) throw new Error('Ese evento no tiene vouchers.');
  return { ok: true, changes: r.meta.changes };
}

export async function saveOrder(
  b: Record<string, unknown>,
  actor?: { id: string },
) {
  if (!actor?.id) throw new Error('Tenés que ingresar.');
  const d = db();
  const id = b.id ? str(b.id, 'ID', true) : crypto.randomUUID();
  const existing = b.id
    ? await stmt(
        'SELECT * FROM orders WHERE id=? AND archived=0 AND deleted=0',
        id,
      ).first<Order>()
    : null;
  if (b.id && !existing) throw new Error('Pedido no disponible.');
  if (existing && orderIsLocked(existing.status))
    throw new Error('Reabrí el pedido antes de editarlo.');
  const kind = choice(
    b.kind || existing?.kind || 'venta',
    ['venta', 'sponsoreo'],
    'Tipo de pedido',
  );
  const sponsor = kind === 'sponsoreo';
  const status = choice(
    b.status || existing?.status || 'nuevo',
    [...ORDER_STATUSES],
    'Estado',
  );
  const customer = await customerIdForOrder(b);
  const previous = existing
    ? (
        await stmt('SELECT * FROM order_items WHERE order_id=?', id).all()
      ).results.map((r) => decode<Item>(r, ['selections']))
    : [];
  const itemInputs = list(b.items, 50);
  if (!itemInputs.length) throw new Error('Agregá al menos un producto.');
  const used = new Set<string>();
  const items: Item[] = [];
  // Lista del pedido: también descuenta sobre las líneas con precio especial.
  const fixedListId = str(b.price_list_id || '', 'Lista de precios', false, 64);
  const fixedListBp = fixedListId
    ? Number(
        obj(
          await stmt('SELECT discount FROM price_lists WHERE id=?', fixedListId).first(),
        ).discount,
      ) || 0
    : 0;
  for (const value of itemInputs) {
    const input = obj(value);
    const old = previous.find((x) => x.id === input.id);
    let snapshot: Pick<
      Item,
      'product_id' | 'name' | 'sku' | 'selections' | 'unit_price' | 'unit_cost'
    >;
    if (old) {
      const supplier_id = old.selections.from_stock
        ? old.selections.supplier_id ||
          (await supplierIdForOrderItem(
            input,
            old.selections.supplier_id,
          ))
        : await supplierIdForOrderItem(
            input,
            old.selections.supplier_id,
          );
      await ensurePriceLists();
      const oldPriceLists = (
        await stmt('SELECT id, discount, archived FROM price_lists').all<PriceList>()
      ).results;
      const oldListPercent = listPercentForMode(
        old.selections.price_list_id,
        oldPriceLists,
      );
      // Si venía con precio especial, unit_price es ese precio: volver a lista.
      const oldBaseUnit = itemBaseUnitPrice(old, oldPriceLists);
      snapshot = {
        ...old,
        unit_price: oldBaseUnit,
        selections: {
          ...old.selections,
          supplier_id,
        },
      };
      if (!old.selections.from_stock) {
        const row = await stmt(
          'SELECT * FROM products WHERE id=?',
          old.product_id,
        ).first();
        if (row) {
          const rawProduct = obj(row);
          const p = decode<Product>(
            { ...rawProduct, pricing: rawProduct.pricing ?? '{}' },
            ['options', 'attributes', 'photos', 'pricing'],
          );
          p.kind = p.kind === 'configured' ? 'configured' : 'sku';
          p.pricing = parsePricing(p.pricing);
          const configured = configuredKindOf(p);
          if (configured) {
            const config = parseConfig(configured, input.config);
            const extras = extraTotals(configured, config, p.pricing);
            const prices = adjustedConfiguredPrices(
              configured,
              old.selections.config,
              config,
              p.pricing,
              oldBaseUnit,
              old.unit_cost,
              oldListPercent,
            );
            snapshot = {
              product_id: old.product_id,
              name: old.name,
              sku: old.sku,
              selections: {
                options: [],
                attributes: configLabels(configured, config),
                config,
                supplier_id,
                list_unit_price: integer(p.price + extras.price),
                from_stock: old.selections.from_stock,
                stock_qty: old.selections.stock_qty,
                location: old.selections.location,
                sale_mode: old.selections.sale_mode,
                ...(old.selections.price_list_id
                  ? { price_list_id: old.selections.price_list_id }
                  : {}),
              },
              unit_price: integer(prices.unit_price),
              unit_cost: integer(prices.unit_cost),
            };
          }
        }
      }
    } else {
      const row = await stmt(
        'SELECT * FROM products WHERE id=? AND archived=0',
        str(input.product_id, 'Producto', true),
      ).first();
      if (!row) throw new Error('Producto no disponible.');
      const rawProduct = obj(row);
      const p = decode<Product>(
        { ...rawProduct, pricing: rawProduct.pricing ?? '{}' },
        ['options', 'attributes', 'photos', 'pricing'],
      );
      p.kind = p.kind === 'configured' ? 'configured' : 'sku';
      p.pricing = parsePricing(p.pricing);
      if (p.attributes.Costo === 'Pendiente de definir')
        throw new Error(`Completá el costo de ${p.name} antes de venderlo.`);
      if (p.attributes['Precio de lista'] === 'Pendiente de definir')
        throw new Error(
          `Completá el precio de lista de ${p.name} antes de venderlo.`,
        );
      p.list_prices = parseListPrices(
        (rawProduct as { list_prices?: unknown }).list_prices,
      );
      await ensurePriceLists();
      const priceLists = (
        await stmt(
          'SELECT id, discount, archived FROM price_lists',
        ).all<PriceList>()
      ).results;
      const allowedModes = [
        'list',
        'ff',
        'promo',
        'manual',
        ...priceLists.filter((entry) => !entry.archived).map((entry) => entry.id),
      ];
      const mode = choice(
        input.price_mode ||
          (typeof input.price_list_id === 'string' && input.price_list_id
            ? input.price_list_id
            : 'list'),
        allowedModes,
        'Precio',
      );
      if (
        (mode === 'ff' || mode === 'list-friends-family') &&
        p.attributes['Precio F&F'] === 'Pendiente de definir'
      )
        throw new Error(`Completá el precio F&F de ${p.name}.`);
      const priceListId =
        mode === 'list' || mode === 'manual'
          ? ''
          : mode === 'ff'
            ? priceLists.find((entry) => entry.id === 'list-friends-family')?.id ||
              ''
            : mode === 'promo'
              ? priceLists.find((entry) => entry.id === 'list-promocion')?.id ||
                ''
              : mode;
      const base = resolveListBasePrice(
        p,
        mode,
        priceLists,
        mode === 'manual'
          ? integer(input.manual_price, 'Precio manual')
          : undefined,
      );
      const listPercent = listPercentForMode(mode, priceLists);
      const configured = configuredKindOf(p);
      if (configured) {
        const config = parseConfig(configured, input.config);
        const extras = extraTotals(configured, config, p.pricing);
        if (extras.pending)
          throw new Error(
            `Completá los precios de ${p.name} en Productos antes de venderlo.`,
          );
        snapshot = {
          product_id: p.id,
          name: p.name,
          sku: p.sku,
          selections: {
            options: [],
            attributes: configLabels(configured, config),
            config,
            supplier_id: await supplierIdForOrderItem(input),
            from_stock: !!input.from_stock || undefined,
            stock_qty: input.from_stock
              ? integer(input.stock_qty, 'Stock', 10000)
              : undefined,
            location: input.from_stock
              ? str(input.location || '', 'Ubicación', false, 40) || undefined
              : undefined,
            list_unit_price: integer(p.price + extras.price),
            ...(priceListId ? { price_list_id: priceListId } : {}),
          },
          unit_price: integer(base + discounted(extras.price, listPercent)),
          unit_cost: integer(p.cost + extras.cost),
        };
      } else {
        const ids = list(input.option_ids || [], 30).map((v) =>
          str(v, 'Opción', true),
        );
        if (new Set(ids).size !== ids.length)
          throw new Error('Opción repetida.');
        const options: Option[] = ids.map((optionId) => {
          const found = p.options.find((o) => o.id === optionId);
          if (!found) throw new Error('Opción no disponible.');
          return found;
        });
        const selected = attributes(input.attributes || {});
        const cat = await stmt(
          'SELECT * FROM categories WHERE id=?',
          p.category,
        ).first();
        const fields = decode<Category>(cat, ['fields']).fields;
        for (const field of fields) {
          if (field.values.length && !selected[field.name])
            throw new Error(`Elegí ${field.name}.`);
        }
        for (const [k, v] of Object.entries(selected)) {
          const field = fields.find((f) => f.name === k);
          if (!field || (field.values.length && !field.values.includes(v)))
            throw new Error('Característica seleccionada inválida.');
          if (p.attributes[k] && p.attributes[k] !== v)
            throw new Error(`La combinación no corresponde al SKU ${p.sku}.`);
        }
        const cabezada = isCabezadaProduct(p)
          ? parseCabezadaConfig(input.config)
          : null;
        const optionPrice = options.reduce((s, o) => s + o.price, 0);
        snapshot = {
          product_id: p.id,
          name: p.name,
          sku: p.sku,
          selections: {
            options,
            attributes: cabezada
              ? {
                  ...selected,
                  Riendas: cabezadaRiendasLabel(cabezada),
                }
              : selected,
            ...(cabezada ? { config: cabezada } : {}),
            supplier_id: await supplierIdForOrderItem(input),
            from_stock: !!input.from_stock || undefined,
            stock_qty: input.from_stock
              ? integer(input.stock_qty, 'Stock', 10000)
              : undefined,
            location: input.from_stock
              ? str(input.location || '', 'Ubicación', false, 40) || undefined
              : undefined,
            list_unit_price: integer(p.price + optionPrice),
            ...(priceListId ? { price_list_id: priceListId } : {}),
          },
          unit_price: integer(base + discounted(optionPrice, listPercent)),
          unit_cost: integer(p.cost + options.reduce((s, o) => s + o.cost, 0)),
        };
      }
    }
    if (input.make_to_order) {
      const {
        stock_load_id: _load,
        stock_load_ids: _loads,
        ...rest
      } = snapshot.selections;
      snapshot = {
        ...snapshot,
        selections: { ...rest, make_to_order: true },
      };
    } else {
      snapshot = {
        ...snapshot,
        selections: await withStockLoad(
          snapshot.product_id,
          { ...snapshot.selections, make_to_order: undefined },
          input.stock_load_id,
          input.stock_load_ids,
        ),
      };
    }
    const itemId = old?.id || crypto.randomUUID();
    if (used.has(itemId)) throw new Error('Ítem duplicado.');
    used.add(itemId);
    const quantity = integer(input.quantity, 'Cantidad', 10000);
    const stockCap = snapshot.selections.stock_qty;
    if (
      snapshot.selections.from_stock &&
      stockCap &&
      quantity > stockCap
    )
      throw new Error('La cantidad no puede superar el stock de esa unidad.');
    const saleMode = choice(
      input.discount_mode || snapshot.selections.sale_mode || 'percent',
      ['percent', 'fixed'],
      'Ajuste del ítem',
    ) as 'percent' | 'fixed';
    const listUnitPrice =
      snapshot.selections.list_unit_price ?? snapshot.unit_price;
    let discount = 0;
    let unitPrice = snapshot.unit_price;
    let totals: ReturnType<typeof lineTotals>;
    if (saleMode === 'fixed') {
      const saleUnit = integer(
        input.sale_price !== undefined ? input.sale_price : input.discount,
        'Precio fijo de venta',
      );
      unitPrice = saleUnit;
      discount = 0;
      totals = fixedLineTotals(
        saleUnit,
        snapshot.unit_cost,
        quantity,
        sponsor ? 0 : fixedListBp,
      );
      const { price_list_id: _lineList, ...rest } = snapshot.selections;
      snapshot = {
        ...snapshot,
        selections:
          fixedListBp && !sponsor ? { ...rest, price_list_id: fixedListId } : rest,
      };
    } else {
      discount = integer(input.discount, 'Descuento', 10000);
      totals = lineTotals(
        snapshot.unit_price,
        snapshot.unit_cost,
        quantity,
        discount,
      );
    }
    const draftItem: Item = {
      ...snapshot,
      unit_price: unitPrice,
      selections: {
        ...snapshot.selections,
        sale_mode: saleMode,
        list_unit_price: listUnitPrice,
      },
      id: itemId,
      order_id: id,
      quantity,
      discount,
      total: sponsor ? 0 : totals.total,
      cost: totals.cost,
    };
    const {
      cost_partner_id: _drop,
      voucher_amount: _voucher,
      ...restSelections
    } = draftItem.selections;
    draftItem.selections = restSelections;
    items.push(draftItem);
  }
  await assertFromStockAvailable(id, items);
  const voucher = await orderVoucher(b, existing, {
    id,
    sponsor,
    date: date(b.date, true),
    items,
  });
  if (voucher) {
    for (const item of items) {
      const amount = voucherLineAmount(item.total, voucher.discount);
      if (!amount) continue;
      item.total -= amount;
      item.selections = { ...item.selections, voucher_amount: amount };
    }
  }
  const total = integer(items.reduce((s, i) => s + i.total, 0));
  const cost = integer(items.reduce((s, i) => s + i.cost, 0));
  const paid = sponsor ? 0 : integer(b.paid, 'Cobrado');
  if (paid > total) throw new Error('El cobro no puede superar el total.');
  const paidPartnerId =
    paid > 0
      ? str(b.paid_partner_id, 'Socio que recibió el cobro', true)
      : '';
  if (paid > 0) {
    const partner = await stmt(
      'SELECT id FROM partners WHERE id=? AND archived=0',
      paidPartnerId,
    ).first();
    if (!partner) throw new Error('Elegí un socio activo que recibió el cobro.');
  }
  const orderDate = date(b.date, true);
  const delivery = date(b.delivery);
  if (delivery && delivery < orderDate)
    throw new Error('La entrega no puede ser anterior al pedido.');
  // Socio de producción a medida vive en cada ítem.
  const costPartnerId = '';
  const invoice = integer(b.invoice, 'Facturación', 1);
  const notes = str(b.notes, 'Notas', false, 2000);
  let shippingCarrier = existing?.shipping_carrier || '';
  let shippingAmount = existing?.shipping_amount || 0;
  if (b.shipping_carrier !== undefined) {
    if (String(b.shipping_carrier || '').trim()) {
      shippingCarrier = choice(b.shipping_carrier, ['DHL', 'FedEx'], 'Carrier');
      shippingAmount = integer(
        b.shipping_amount !== undefined ? b.shipping_amount : shippingAmount,
        'Costo de envío',
      );
    } else {
      shippingCarrier = '';
      shippingAmount = 0;
    }
  } else if (b.shipping_amount !== undefined && shippingCarrier) {
    shippingAmount = integer(b.shipping_amount, 'Costo de envío');
  }
  const currency =
    existing?.currency ||
    (
      await stmt('SELECT currency FROM settings WHERE id=1').first<{
        currency: string;
      }>()
    )?.currency ||
    'ARS';
  await ensurePriceLists();
  const orderPriceListId = str(b.price_list_id || '', 'Lista de precios', false, 64);
  if (orderPriceListId) {
    const list = await stmt(
      'SELECT id FROM price_lists WHERE id=? AND archived=0',
      orderPriceListId,
    ).first();
    if (!list) throw new Error('Lista de precios no disponible.');
  }
  const number =
    existing?.number ||
    `IC-${new Date().getUTCFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const statements: D1PreparedStatement[] = [];
  if (existing) {
    statements.push(
      stmt(
        'UPDATE orders SET customer_id=?,date=?,delivery=?,paid=?,paid_partner_id=?,cost_partner_id=?,invoice=?,notes=?,shipping_carrier=?,shipping_amount=?,price_list_id=?,voucher_id=?,voucher_code=?,voucher_discount=?,total=?,cost=?,kind=?,version=? WHERE id=?',
        customer,
        orderDate,
        delivery,
        paid,
        paidPartnerId,
        costPartnerId,
        invoice,
        notes,
        shippingCarrier,
        shippingAmount,
        orderPriceListId,
        voucher?.id || '',
        voucher?.code || '',
        voucher?.discount || 0,
        total,
        cost,
        kind,
        integer(b.version, 'Versión') + 1,
        id,
      ),
    );
    statements.push(stmt('DELETE FROM order_items WHERE order_id=?', id));
  } else {
    statements.push(
      stmt(
        "INSERT INTO orders(id,number,customer_id,date,delivery,status,paid,paid_partner_id,cost_partner_id,invoice,notes,currency,shipping_carrier,shipping_amount,price_list_id,voucher_id,voucher_code,voucher_discount,total,cost,kind,created_by) VALUES (?,?,?,?,?,'nuevo',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        id,
        number,
        customer,
        orderDate,
        delivery,
        paid,
        paidPartnerId,
        costPartnerId,
        invoice,
        notes,
        currency,
        shippingCarrier,
        shippingAmount,
        orderPriceListId,
        voucher?.id || '',
        voucher?.code || '',
        voucher?.discount || 0,
        total,
        cost,
        kind,
        actor.id,
      ),
    );
  }
  for (const i of items)
    statements.push(
      stmt(
        'INSERT INTO order_items (id,order_id,product_id,name,sku,selections,unit_price,unit_cost,quantity,discount,total,cost) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        i.id,
        id,
        i.product_id,
        i.name,
        i.sku,
        JSON.stringify(i.selections),
        i.unit_price,
        i.unit_cost,
        i.quantity,
        i.discount,
        i.total,
        i.cost,
      ),
    );
  if (status !== (existing?.status || 'nuevo')) {
    statements.push(
      stmt(
        'UPDATE orders SET status=?,version=version+1 WHERE id=?',
        status,
        id,
      ),
    );
    if (!orderIsDelivered(existing?.status || 'nuevo') && orderIsDelivered(status)) {
      statements.push(
        ...(await orderWarehouseMoves(
          { id, number },
          items,
          'close',
          actor,
        )),
      );
    } else if (
      orderIsDelivered(existing?.status || '') &&
      !orderIsDelivered(status)
    ) {
      statements.push(
        ...(await orderWarehouseMoves({ id, number }, items, 'reopen', actor)),
      );
    }
  }
  statements.push(...(await paymentSync(id, paid, paidPartnerId, actor)));
  await d.batch(statements);
  return { id, number };
}
export async function patchOrder(
  b: Record<string, unknown>,
  actor: { id: string },
) {
  const id = str(b.id, 'ID', true);
  const existing = await stmt(
    'SELECT * FROM orders WHERE id=? AND archived=0 AND deleted=0',
    id,
  ).first<Order>();
  if (!existing) throw new Error('Pedido no disponible.');
  const version = integer(b.version, 'Versión') + 1;
  if (b.status !== undefined) {
    const status = choice(b.status, [...ORDER_STATUSES], 'Estado');
    const statements = [
      stmt(
        'UPDATE orders SET status=?,version=? WHERE id=?',
        status,
        version,
        id,
      ),
    ];
    if (existing.status !== status) {
      const items = (
        await stmt('SELECT * FROM order_items WHERE order_id=?', id).all()
      ).results.map((row) => decode<Item>(row, ['selections']));
      if (!orderIsDelivered(existing.status) && orderIsDelivered(status)) {
        statements.push(
          ...(await orderWarehouseMoves(existing, items, 'close', actor)),
        );
      } else if (orderIsDelivered(existing.status) && !orderIsDelivered(status)) {
        statements.push(
          ...(await orderWarehouseMoves(existing, items, 'reopen', actor)),
        );
      }
    }
    const result = await db().batch(statements);
    if (!result[0]?.meta.changes) throw new Error('Pedido no disponible.');
    return { ok: true };
  }
  if (b.delivery !== undefined) {
    const delivery = date(b.delivery);
    if (delivery && delivery < existing.date)
      throw new Error('La entrega no puede ser anterior al pedido.');
    const result = await stmt(
      'UPDATE orders SET delivery=?,version=? WHERE id=?',
      delivery,
      version,
      id,
    ).run();
    if (!result.meta.changes) throw new Error('Pedido no disponible.');
    return { ok: true };
  }
  if (b.invoice !== undefined) {
    const invoice = integer(b.invoice, 'Facturación', 1);
    const result = await stmt(
      'UPDATE orders SET invoice=?,version=? WHERE id=?',
      invoice,
      version,
      id,
    ).run();
    if (!result.meta.changes) throw new Error('Pedido no disponible.');
    return { ok: true };
  }
  if (b.shipping_carrier !== undefined || b.shipping_amount !== undefined) {
    const shippingCarrier =
      b.shipping_carrier != null && String(b.shipping_carrier).trim()
        ? choice(b.shipping_carrier, ['DHL', 'FedEx'], 'Carrier')
        : '';
    const shippingAmount = shippingCarrier
      ? integer(
          b.shipping_amount !== undefined
            ? b.shipping_amount
            : existing.shipping_amount,
          'Costo de envío',
        )
      : 0;
    const result = await stmt(
      'UPDATE orders SET shipping_carrier=?,shipping_amount=?,version=? WHERE id=?',
      shippingCarrier,
      shippingAmount,
      version,
      id,
    ).run();
    if (!result.meta.changes) throw new Error('Pedido no disponible.');
    return { ok: true };
  }
  if (existing.kind === 'sponsoreo')
    throw new Error('Los pedidos de sponsoreo no se cobran.');
  const pay = choice(
    b.pay,
    ['no pagado', 'pago parcial', 'pagado'],
    'Pago',
  );
  const paid =
    pay === 'pagado'
      ? existing.total
      : pay === 'no pagado'
        ? 0
        : integer(b.paid, 'Cobrado');
  if (pay === 'pago parcial' && (!paid || paid >= existing.total))
    throw new Error('El pago parcial tiene que ser mayor a 0 y menor al total.');
  if (paid > existing.total)
    throw new Error('El cobro no puede superar el total.');
  const paidPartnerId =
    paid > 0
      ? str(b.paid_partner_id || existing.paid_partner_id, 'Socio que recibió el cobro', true)
      : '';
  if (paid > 0) {
    const partner = await stmt(
      'SELECT id FROM partners WHERE id=? AND archived=0',
      paidPartnerId,
    ).first();
    if (!partner) throw new Error('Elegí un socio activo que recibió el cobro.');
  }
  const [result] = await db().batch([
    stmt(
      'UPDATE orders SET paid=?,paid_partner_id=?,version=? WHERE id=?',
      paid,
      paidPartnerId,
      version,
      id,
    ),
    ...(await paymentSync(id, paid, paidPartnerId, actor)),
  ]);
  if (!result?.meta.changes) throw new Error('Pedido no disponible.');
  return { ok: true };
}
const keptAttributes = new Set([
  'Costo',
  'Precio de lista',
  'Precio F&F',
  'SKU original',
]);
async function productsBulk(b: Record<string, unknown>) {
  const ids = [
    ...new Set(list(b.ids, 200).map((value) => str(value, 'Producto', true))),
  ];
  if (!ids.length) throw new Error('Seleccioná al menos un producto.');
  const kind = choice(b.kind, ['category', 'supplier', 'price'], 'Acción');
  const placeholders = ids.map(() => '?').join(',');
  const found = (
    await stmt(
      `SELECT * FROM products WHERE id IN (${placeholders})`,
      ...ids,
    ).all()
  ).results.map((row) => {
    const raw = obj(row);
    const product = decode<Product>(
      { ...raw, list_prices: raw.list_prices ?? '{}' },
      ['photos', 'options', 'attributes', 'list_prices'],
    );
    return {
      ...product,
      list_prices: parseListPrices(product.list_prices),
    };
  });
  if (found.length !== ids.length)
    throw new Error(
      'Algunos productos ya no están disponibles. Recargá la lista.',
    );
  const byId = new Map(found.map((product) => [product.id, product]));
  const ordered = ids.map((id) => byId.get(id)!);
  const statements = [];
  let updated = 0;
  let skipped = 0;
  if (kind === 'category') {
    const category = str(b.category, 'Categoría', true);
    if (!(await stmt('SELECT id FROM categories WHERE id=?', category).first()))
      throw new Error('Categoría inválida.');
    for (const product of ordered) {
      if (product.category === category) {
        skipped += 1;
        continue;
      }
      const attributes = Object.fromEntries(
        Object.entries(product.attributes).filter(([key]) =>
          keptAttributes.has(key),
        ),
      );
      statements.push(
        stmt(
          'UPDATE products SET category=?,attributes=?,version=? WHERE id=?',
          category,
          JSON.stringify(attributes),
          product.version + 1,
          product.id,
        ),
      );
      updated += 1;
    }
  } else if (kind === 'supplier') {
    const supplier = b.supplier_id ? str(b.supplier_id, 'Proveedor') : '';
    if (
      supplier &&
      !(await stmt(
        "SELECT id FROM contacts WHERE id=? AND kind='supplier' AND archived=0",
        supplier,
      ).first())
    )
      throw new Error('Proveedor inválido.');
    const next = supplier || null;
    for (const product of ordered) {
      if ((product.supplier_id || null) === next) {
        skipped += 1;
        continue;
      }
      statements.push(
        stmt(
          'UPDATE products SET supplier_id=?,version=? WHERE id=?',
          next,
          product.version + 1,
          product.id,
        ),
      );
      updated += 1;
    }
  } else {
    const bp = integer(b.price_increase_bp, 'Porcentaje', 100000);
    if (!bp) throw new Error('El aumento debe ser mayor a cero.');
    for (const product of ordered) {
      if (
        !product.price ||
        product.attributes['Precio de lista'] === 'Pendiente de definir'
      ) {
        skipped += 1;
        continue;
      }
      const price = increaseByPercent(product.price, bp);
      let ffPrice =
        product.ff_price == null
          ? null
          : increaseByPercent(product.ff_price, bp);
      if (ffPrice !== null && ffPrice > price) ffPrice = price;
      let promoValue = product.promo_value;
      if (product.promo_kind === 'manual') {
        promoValue = increaseByPercent(product.promo_value, bp);
        if (promoValue > price) promoValue = price;
      }
      const listPrices: Record<string, number> = {};
      for (const [listId, exact] of Object.entries(product.list_prices || {})) {
        const next = increaseByPercent(exact, bp);
        listPrices[listId] = next > price ? price : next;
      }
      if (ffPrice != null && !listPrices['list-friends-family'])
        listPrices['list-friends-family'] = ffPrice;
      statements.push(
        stmt(
          'UPDATE products SET price=?,ff_price=?,promo_value=?,list_prices=?,version=? WHERE id=?',
          price,
          ffPrice,
          promoValue,
          JSON.stringify(listPrices),
          product.version + 1,
          product.id,
        ),
      );
      updated += 1;
    }
  }
  if (!updated)
    throw new Error(
      kind === 'price'
        ? 'Ningún producto seleccionado tiene precio de lista para aumentar.'
        : 'No hay cambios para aplicar en la selección.',
    );
  await db().batch(statements);
  return { ok: true, updated, skipped };
}
export async function mutate(
  b: Record<string, unknown>,
  actor: { id: string },
) {
  await ensureConfiguredCatalog();
  switch (b.action) {
    case 'contact':
      return contact(b);
    case 'product':
      return product(b, actor);
    case 'order':
      return saveOrder(b, actor);
    case 'order_quick':
      return patchOrder(b, actor);
    case 'products_bulk':
      return productsBulk(b);
    case 'stock': {
      const q = b.quantity;
      if (
        typeof q !== 'number' ||
        !Number.isInteger(q) ||
        !q ||
        Math.abs(q) > 100000
      )
        throw new Error('Movimiento inválido.');
      const id = str(b.product_id, 'Producto', true);
      const row = await stmt(
        'SELECT * FROM products WHERE id=? AND archived=0',
        id,
      ).first();
      if (!row) throw new Error('Producto no disponible.');
      const product = decode<Product>(row, ['options', 'attributes', 'photos']);
      product.kind = product.kind === 'configured' ? 'configured' : 'sku';
      const configured = configuredKindOf(product);
      let configJson = '{}';
      let key = '';
      if (configured) {
        const config = parseConfig(configured, b.config);
        configJson = JSON.stringify(config);
        key = stockKey(configured, config);
      } else if (isCabezadaProduct(product)) {
        const config = tryParseCabezadaConfig(b.config);
        if (config) {
          configJson = JSON.stringify(config);
          key = cabezadaStockKey(config);
        }
      }
      const location = choice(b.location, ['ivan', 'kriko'], 'Ubicación');
      const supplier = await optionalSupplier(b.supplier_id);
      const payment = await stockCostPayment(b, q > 0);
      if (q < 0) {
        const have = await stmt(
          "SELECT COALESCE(SUM(quantity),0) qty FROM stock_movements WHERE product_id=? AND COALESCE(config_key,'')=? AND COALESCE(location,'')=?",
          id,
          key,
          location,
        ).first<{ qty: number }>();
        if ((have?.qty || 0) + q < 0)
          throw new Error(
            `No hay suficiente stock en ${stockPlaceLabel(location)}.`,
          );
      }
      const movementId = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const unitCost = specialUnitCost(b, q > 0);
      if (payment.costPaid) await ensureAccountTables();
      const entry = payment.costPaid
        ? await stockPaymentEntry({
            movementId,
            product,
            quantity: q,
            unitCost,
            configJson,
            payers: payment.payers,
            supplierId: supplier,
            createdBy: actor.id,
            createdAt,
          })
        : [];
      const sync = await syncProductSupplier(id, supplier);
      await db().batch([
        stmt(
          'INSERT INTO stock_movements (id,product_id,quantity,reason,created_at,config,config_key,location,supplier_id,photos,created_by,cost_paid,paid_partner_id,unit_cost) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          movementId,
          id,
          q,
          typeof b.reason === 'string' ? str(b.reason, 'Motivo', false, 500) : '',
          createdAt,
          configJson,
          key,
          location,
          supplier,
          JSON.stringify(photos(b.photos)),
          actor.id,
          payment.costPaid,
          payment.paidPartnerId,
          unitCost,
        ),
        ...entry,
        ...(sync ? [sync] : []),
      ]);
      return { ok: true };
    }
    case 'stock_update': {
      const movementId = str(b.id, 'Movimiento', true);
      const existing = await stmt(
        'SELECT * FROM stock_movements WHERE id=?',
        movementId,
      ).first();
      if (!existing) throw new Error('Movimiento no disponible.');
      const current = obj(existing);
      if (current.order_id)
        throw new Error(
          'Este movimiento viene de un pedido y no se puede editar.',
        );
      const id = str(current.product_id, 'Producto', true);
      const row = await stmt(
        'SELECT * FROM products WHERE id=? AND archived=0',
        id,
      ).first();
      if (!row) throw new Error('Producto no disponible.');
      const product = decode<Product>(row, ['options', 'attributes', 'photos']);
      product.kind = product.kind === 'configured' ? 'configured' : 'sku';
      const configured = configuredKindOf(product);
      let configJson = '{}';
      let key = '';
      if (configured) {
        const config = parseConfig(configured, b.config);
        configJson = JSON.stringify(config);
        key = stockKey(configured, config);
      } else if (isCabezadaProduct(product)) {
        const config = tryParseCabezadaConfig(b.config);
        if (config) {
          configJson = JSON.stringify(config);
          key = cabezadaStockKey(config);
        }
      }
      const location = choice(b.location, ['ivan', 'kriko'], 'Ubicación');
      const supplier = await optionalSupplier(
        b.supplier_id,
        typeof current.supplier_id === 'string' ? current.supplier_id : '',
      );
      const rawQty = b.quantity;
      if (
        typeof rawQty !== 'number' ||
        !Number.isInteger(rawQty) ||
        rawQty < 1 ||
        rawQty > 100000
      )
        throw new Error('Movimiento inválido.');
      const q = rawQty * (Number(current.quantity) < 0 ? -1 : 1);
      const payment = await stockCostPayment(b, q > 0);
      const have = await stmt(
        "SELECT COALESCE(SUM(quantity),0) qty FROM stock_movements WHERE product_id=? AND COALESCE(config_key,'')=? AND id!=?",
        id,
        key,
        movementId,
      ).first<{ qty: number }>();
      if ((have?.qty || 0) + q < 0)
        throw new Error('El cambio dejaría el stock en negativo.');
      const linked = await stmt(
        'SELECT COUNT(*) n, COALESCE(SUM(quantity),0) qty FROM stock_movements WHERE source_movement_id=?',
        movementId,
      ).first<{ n: number; qty: number }>();
      if (linked?.n) {
        if (
          location !== (current.location || '') ||
          key !== (current.config_key || '')
        )
          throw new Error(
            'De esta carga ya salieron pedidos: no se puede cambiar la ubicación ni la combinación.',
          );
        if (q + (linked.qty || 0) < 0)
          throw new Error(
            `De esta carga ya salieron ${-(linked.qty || 0)}; la cantidad no puede ser menor.`,
          );
      }
      if (q < 0) {
        const atPlace = await stmt(
          "SELECT COALESCE(SUM(quantity),0) qty FROM stock_movements WHERE product_id=? AND COALESCE(config_key,'')=? AND COALESCE(location,'')=? AND id!=?",
          id,
          key,
          location,
          movementId,
        ).first<{ qty: number }>();
        if ((atPlace?.qty || 0) + q < 0)
          throw new Error(
            `No hay suficiente stock en ${stockPlaceLabel(location)}.`,
          );
      }
      const unitCost = specialUnitCost(b, q > 0);
      await ensureAccountTables();
      const manual = await manualStockPayment(movementId);
      if (manual) {
        payment.costPaid = 1;
        payment.paidPartnerId = manual.partner_id;
      }
      const entry = await stockPaymentEntry({
        movementId,
        product,
        quantity: q,
        unitCost,
        configJson,
        // Con un pago manual que la cubre, no se crea el automático.
        payers: !manual && payment.costPaid ? payment.payers : [],
        supplierId: supplier,
        createdBy: typeof current.created_by === 'string' ? current.created_by : actor.id,
        createdAt: typeof current.created_at === 'string' ? current.created_at : new Date().toISOString(),
      });
      const d = db();
      const sync = await syncProductSupplier(id, supplier);
      await d.batch([
        ...entry,
        stmt('DROP TRIGGER IF EXISTS stock_immutable_update'),
        stmt(
          'UPDATE stock_movements SET quantity=?,reason=?,config=?,config_key=?,location=?,supplier_id=?,photos=?,cost_paid=?,paid_partner_id=?,unit_cost=? WHERE id=?',
          q,
          typeof b.reason === 'string' ? str(b.reason, 'Motivo', false, 500) : '',
          configJson,
          key,
          location,
          supplier,
          JSON.stringify(photos(b.photos)),
          payment.costPaid,
          payment.paidPartnerId,
          unitCost,
          movementId,
        ),
        ...(sync ? [sync] : []),
        stmt(
          "CREATE TRIGGER stock_immutable_update BEFORE UPDATE ON stock_movements BEGIN SELECT RAISE(ABORT,'STOCK_IMMUTABLE'); END",
        ),
      ]);
      return { ok: true };
    }
    case 'archive': {
      const table = choice(
        b.entity,
        ['contacts', 'products', 'orders'],
        'Entidad',
      );
      const id = str(b.id, 'ID', true);
      if (table === 'orders') {
        const row = await stmt(
          'SELECT * FROM orders WHERE id=?',
          id,
        ).first<Order>();
        if (row?.deleted)
          throw new Error('Restaurá el pedido borrado antes de archivarlo.');
        if (row && (orderIsLocked(row.status) || row.paid > 0))
          throw new Error(
            'No se puede archivar un pedido cerrado, entregado o con cobros.',
          );
      }
      const archived = integer(b.archived, 'Archivo', 1);
      const r =
        table === 'contacts'
          ? await stmt(
              `UPDATE contacts SET archived=?,version=? WHERE id=? AND deleted=0`,
              archived,
              integer(b.version, 'Versión') + 1,
              id,
            ).run()
          : await stmt(
              `UPDATE ${table} SET archived=?,archived_by=?,version=? WHERE id=?`,
              archived,
              archived ? actor.id : '',
              integer(b.version, 'Versión') + 1,
              id,
            ).run();
      if (!r.meta.changes) throw new Error('Registro no disponible.');
      return { ok: true };
    }
    case 'reopen': {
      const id = str(b.id, 'ID', true);
      const existing = await stmt(
        "SELECT * FROM orders WHERE id=? AND status IN ('cerrado','entregado') AND archived=0 AND deleted=0",
        id,
      ).first<Order>();
      if (!existing) throw new Error('Pedido no disponible.');
      const items = (
        await stmt('SELECT * FROM order_items WHERE order_id=?', id).all()
      ).results.map((row) => decode<Item>(row, ['selections']));
      const statements = [
        stmt(
          "UPDATE orders SET status='abierto',version=? WHERE id=? AND status IN ('cerrado','entregado') AND archived=0 AND deleted=0",
          integer(b.version, 'Versión') + 1,
          id,
        ),
        ...(orderIsDelivered(existing.status)
          ? await orderWarehouseMoves(existing, items, 'reopen', actor)
          : []),
      ];
      const r = await db().batch(statements);
      if (!r[0]?.meta.changes) throw new Error('Pedido no disponible.');
      return { ok: true };
    }
    case 'currency': {
      const currency = choice(b.currency, ['ARS', 'USD', 'EUR'], 'Moneda');
      if (
        await stmt(
          'SELECT id FROM products UNION ALL SELECT id FROM orders LIMIT 1',
        ).first()
      )
        throw new Error(
          'La moneda sólo se puede cambiar antes de cargar productos o pedidos.',
        );
      await stmt(
        'INSERT INTO settings(id,currency) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET currency=excluded.currency',
        currency,
      ).run();
      return { ok: true };
    }
    case 'price_list': {
      await ensurePriceLists();
      const name = str(b.name, 'Nombre de la lista', true, 80);
      const discount = integer(b.discount, 'Descuento', 10000);
      if (b.id) {
        const id = str(b.id, 'Lista', true);
        const archived = b.archived ? 1 : 0;
        const r = await stmt(
          'UPDATE price_lists SET name=?,discount=?,archived=?,version=version+1 WHERE id=?',
          name,
          discount,
          archived,
          id,
        ).run();
        if (!r.meta.changes) throw new Error('Lista no disponible.');
        return { id };
      }
      const maxSort = await stmt(
        'SELECT COALESCE(MAX(sort),-1) n FROM price_lists',
      ).first<{ n: number }>();
      const id = crypto.randomUUID();
      await stmt(
        'INSERT INTO price_lists(id,name,discount,archived,version,sort,code,orders_code) VALUES(?,?,?,0,1,?,?,?)',
        id,
        name,
        discount,
        (maxSort?.n ?? -1) + 1,
        nuevoCodigoLista(),
        nuevoCodigoCashflow(),
      ).run();
      return { id };
    }
    case 'category': {
      const fields = list(b.fields, 20).map((v) => {
        const f = obj(v);
        return {
          name: str(f.name, 'Característica', true, 80),
          values: list(f.values, 50).map((x) => str(x, 'Valor', true, 150)),
        };
      });
      if (new Set(fields.map((f) => f.name)).size !== fields.length)
        throw new Error('Características repetidas.');
      await stmt(
        'UPDATE categories SET fields=? WHERE id=?',
        JSON.stringify(fields),
        str(b.id, 'Categoría', true),
      ).run();
      return { ok: true };
    }
    case 'partner':
    case 'partner_shares': {
      await ensureAccountTables();
      const items =
        b.action === 'partner_shares'
          ? list(b.partners, 20).map((item) => {
              const row = obj(item);
              return {
                id: row.id ? str(row.id, 'ID', true) : '',
                name: str(row.name, 'Socio', true, 80),
                share: integer(row.share, 'Porcentaje', 10000),
              };
            })
          : [
              {
                id: b.id ? str(b.id, 'ID', true) : '',
                name: str(b.name, 'Socio', true, 80),
                share:
                  b.share == null
                    ? undefined
                    : integer(b.share, 'Porcentaje', 10000),
              },
            ];
      if (!items.length) throw new Error('Socios: revisá el valor.');
      for (const item of items) {
        if (item.id) {
          const r = await stmt(
            item.share == null
              ? 'UPDATE partners SET name=?,version=version+1 WHERE id=? AND archived=0'
              : 'UPDATE partners SET name=?,share=?,version=version+1 WHERE id=? AND archived=0',
            ...(item.share == null
              ? [item.name, item.id]
              : [item.name, item.share, item.id]),
          ).run();
          if (!r.meta.changes) throw new Error('Socio no disponible.');
        } else {
          await stmt(
            'INSERT INTO partners(id,name,share) VALUES(?,?,?)',
            crypto.randomUUID(),
            item.name,
            item.share ?? 0,
          ).run();
        }
      }
      const snapshot = await allData();
      assertSharesComplete(snapshot.partners);
      return { ok: true };
    }
    case 'expense':
    case 'month_expense': {
      await ensureAccountTables();
      const kind = choice(b.kind, ['mkt', 'comisiones'], 'Tipo');
      const amount = integer(b.amount, 'Importe');
      if (b.action === 'month_expense') {
        const month = str(b.month, 'Mes', true);
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
          throw new Error('Mes inválido.');
        await stmt(
          'DELETE FROM account_expenses WHERE kind=? AND substr(date,1,7)=?',
          kind,
          month,
        ).run();
        if (!amount) return { ok: true };
        await stmt(
          'INSERT INTO account_expenses(id,kind,amount,date,notes,created_at) VALUES(?,?,?,?,?,?)',
          crypto.randomUUID(),
          kind,
          amount,
          `${month}-01`,
          str(b.notes || '', 'Notas'),
          new Date().toISOString(),
        ).run();
        return { ok: true };
      }
      if (!amount) throw new Error('Importe: debe ser mayor a cero.');
      await stmt(
        'INSERT INTO account_expenses(id,kind,amount,date,notes,created_at) VALUES(?,?,?,?,?,?)',
        crypto.randomUUID(),
        kind,
        amount,
        date(b.date, true),
        str(b.notes || '', 'Notas'),
        new Date().toISOString(),
      ).run();
      return { ok: true };
    }
    case 'cashout': {
      await ensureAccountTables();
      const partnerId = str(b.partner_id, 'Socio', true);
      if (
        !(await stmt(
          'SELECT id FROM partners WHERE id=? AND archived=0',
          partnerId,
        ).first())
      )
        throw new Error('Socio no disponible.');
      const amount = integer(b.amount, 'Importe');
      if (!amount) throw new Error('Importe: debe ser mayor a cero.');
      const snapshot = await allData();
      const profit = totalsOf(
        monthlyResults(
          snapshot.orders as Order[],
          snapshot.expenses,
          snapshot.entries || [],
          snapshot.currency,
        ),
      ).profit;
      if (!sharesAreComplete(snapshot.partners))
        throw new Error(
          'Definí los porcentajes de los socios en Configuración.',
        );
      const partner = snapshot.partners.find((row) => row.id === partnerId);
      const available = cashoutLimit(
        partner,
        profit,
        snapshot.cashouts,
        snapshot.partners,
      );
      if (amount > available) {
        throw new Error(
          available <= 0
            ? 'Este socio no tiene ganancia disponible para retirar.'
            : 'El cashout no puede superar la parte de este socio.',
        );
      }
      await stmt(
        'INSERT INTO partner_cashouts(id,partner_id,amount,date,notes,created_at,created_by) VALUES(?,?,?,?,?,?,?)',
        crypto.randomUUID(),
        partnerId,
        amount,
        date(b.date, true),
        str(b.notes || '', 'Notas'),
        new Date().toISOString(),
        actor.id,
      ).run();
      return { ok: true };
    }
    case 'order_payment': {
      await ensureAccountTables();
      if (b.id) {
        const id = str(b.id, 'Cobro', true);
        const payment = await stmt(
          'SELECT * FROM order_payments WHERE id=?',
          id,
        ).first<OrderPayment>();
        if (!payment) throw new Error('Cobro no disponible.');
        const order = await stmt(
          'SELECT * FROM orders WHERE id=? AND archived=0 AND deleted=0',
          payment.order_id,
        ).first<Order>();
        if (!order) throw new Error('Pedido no disponible.');
        if (order.kind === 'sponsoreo')
          throw new Error('Los pedidos de sponsoreo no se cobran.');
        if (orderIsQuote(order.status))
          throw new Error('Las cotizaciones no se cobran.');
        const amount = integer(b.amount, 'Monto');
        if (!amount) throw new Error('El cobro tiene que ser mayor a 0.');
        const partnerId = str(b.partner_id, 'Socio que recibió el adelanto', true);
        if (
          !(await stmt(
            'SELECT id FROM partners WHERE id=? AND archived=0',
            partnerId,
          ).first())
        )
          throw new Error('Elegí un socio activo que recibió el cobro.');
        const paid =
          Number(order.paid) - Number(payment.amount) + amount;
        if (paid > Number(order.total))
          throw new Error('El cobro no puede superar el saldo del pedido.');
        const paymentDate = date(b.date, true);
        await stmt(
          'UPDATE order_payments SET amount=?,partner_id=?,date=? WHERE id=?',
          amount,
          partnerId,
          paymentDate,
          id,
        ).run();
        const paidPartnerId =
          (await latestPaymentPartner(order.id)) || partnerId;
        const orderUpdate = await stmt(
          'UPDATE orders SET paid=?,paid_partner_id=?,version=version+1 WHERE id=? AND paid=?',
          paid,
          paidPartnerId,
          order.id,
          Number(order.paid),
        ).run();
        if (!orderUpdate.meta.changes)
          throw new Error('El pedido cambió. Actualizá y probá de nuevo.');
        return { ok: true };
      }
      const orderId = str(b.order_id, 'Pedido', true);
      const order = await stmt(
        'SELECT * FROM orders WHERE id=? AND archived=0 AND deleted=0',
        orderId,
      ).first<Order>();
      if (!order) throw new Error('Pedido no disponible.');
      if (order.kind === 'sponsoreo')
        throw new Error('Los pedidos de sponsoreo no se cobran.');
      if (orderIsQuote(order.status))
        throw new Error('Las cotizaciones no se cobran.');
      const amount = integer(b.amount, 'Monto');
      if (!amount) throw new Error('Monto: debe ser mayor a cero.');
      const paid = Number(order.paid) + amount;
      if (paid > Number(order.total))
        throw new Error('El cobro no puede superar el saldo del pedido.');
      const partnerId = str(b.partner_id, 'Socio que recibió el cobro', true);
      if (
        !(await stmt(
          'SELECT id FROM partners WHERE id=? AND archived=0',
          partnerId,
        ).first())
      )
        throw new Error('Elegí un socio activo que recibió el cobro.');
      const [update] = await db().batch([
        stmt(
          'UPDATE orders SET paid=?,paid_partner_id=?,version=version+1 WHERE id=? AND paid=?',
          paid,
          partnerId,
          orderId,
          Number(order.paid),
        ),
        stmt(
          'INSERT INTO order_payments(id,order_id,amount,partner_id,date,created_at,created_by) SELECT ?,?,?,?,?,?,? WHERE changes()>0',
          crypto.randomUUID(),
          orderId,
          amount,
          partnerId,
          date(b.date, true),
          new Date().toISOString(),
          actor.id,
        ),
      ]);
      if (!update?.meta.changes)
        throw new Error('El pedido cambió. Actualizá y probá de nuevo.');
      return { ok: true };
    }
    case 'order_payment_delete': {
      await ensureAccountTables();
      const id = str(b.id, 'Cobro', true);
      const payment = await stmt(
        'SELECT * FROM order_payments WHERE id=?',
        id,
      ).first<OrderPayment>();
      if (!payment) throw new Error('Cobro no disponible.');
      const order = await stmt(
        'SELECT * FROM orders WHERE id=? AND deleted=0',
        payment.order_id,
      ).first<Order>();
      if (!order) throw new Error('Pedido no disponible.');
      const amount = Number(payment.amount);
      const [update] = await db().batch([
        stmt(
          'UPDATE orders SET paid=MAX(0,paid-?),paid_partner_id=?,version=version+1 WHERE id=?',
          amount,
          await latestPaymentPartner(order.id, id),
          order.id,
        ),
        stmt('DELETE FROM order_payments WHERE id=?', id),
      ]);
      if (!update?.meta.changes) throw new Error('Pedido no disponible.');
      return { ok: true };
    }
    case 'account_entry': {
      await ensureAccountTables();
      const existing = b.id
        ? await stmt(
            'SELECT * FROM account_entries WHERE id=?',
            str(b.id, 'Movimiento', true),
          ).first<AccountEntry>()
        : null;
      if (b.id && !existing) throw new Error('Movimiento no disponible.');
      const concept = choice(
        b.concept,
        ['pago_proveedor', 'gasto_publicitario', 'gastos_extras', 'otros'],
        'Concepto',
      );
      const detail = str(b.detail || '', 'Concepto del gasto', false, 160);
      const partnerId = str(b.partner_id, 'Pagado por', true);
      if (
        !(await stmt(
          'SELECT id FROM partners WHERE id=? AND archived=0',
          partnerId,
        ).first())
      )
        throw new Error('Socio no disponible.');
      const supplierId =
        concept === 'pago_proveedor' ? await requireSupplier(b.supplier_id) : '';
      let orderId = '';
      let orderItemIds: string[] = [];
      if (concept === 'pago_proveedor' && b.order_id) {
        orderId = str(b.order_id, 'Pedido', true);
        const order = await stmt(
          'SELECT id FROM orders WHERE id=? AND deleted=0',
          orderId,
        ).first();
        if (!order) throw new Error('Pedido no disponible.');
        const orderItems = (
          await stmt('SELECT * FROM order_items WHERE order_id=?', orderId).all()
        ).results.map((r) => decode<Item>(r, ['selections']));
        const payable = new Set(
          orderProductionItems({ items: orderItems }).map((item) => item.id),
        );
        orderItemIds = parseOrderItemIds(b.order_item_ids).filter((id) =>
          payable.has(id),
        );
        if (payable.size && !orderItemIds.length)
          throw new Error(
            'Elegí qué productos a medida del pedido estás pagando.',
          );
        if (parseOrderItemIds(b.order_item_ids).some((id) => !payable.has(id)))
          throw new Error(
            'Alguno de los productos elegidos no es producción a medida de este pedido.',
          );
      }
      const orderItemIdsJson = JSON.stringify(orderItemIds);
      /**
       * Cargas de stock que paga este movimiento (sin pedido). Quedan pagadas
       * por el socio del pago y pierden su pago automático: el registro que
       * vale es este, el pago real al proveedor.
       */
      let stockIds: string[] = [];
      if (concept === 'pago_proveedor' && !orderId) {
        stockIds = [...new Set(parseOrderItemIds(b.stock_movement_ids))];
        for (const loadId of stockIds) {
          const load = await stmt(
            'SELECT id, quantity, order_id FROM stock_movements WHERE id=?',
            loadId,
          ).first<{ id: string; quantity: number; order_id: string | null }>();
          if (!load || load.quantity <= 0 || load.order_id)
            throw new Error('Alguna de las cargas de stock elegidas no está disponible.');
          // Varios pagos pueden cubrir la misma carga (socios que pagaron
          // partes de la misma compra): el costo se reparte por lo que puso cada uno.
        }
      }
      const previousIds = existing
        ? parseOrderItemIds(
            (existing as { stock_movement_ids?: unknown }).stock_movement_ids,
          )
        : [];
      // Las que se sacan de este pago quedan sin pagar sólo si ningún otro
      // pago las cubre.
      const released: string[] = [];
      for (const id of previousIds.filter((id) => !stockIds.includes(id))) {
        if (!(await manualStockPayment(id, existing?.id || ''))) released.push(id);
      }
      const stockLinks = (entryId: string) =>
        stockIds.length || released.length
          ? [
              stmt(
                'UPDATE account_entries SET stock_movement_ids=? WHERE id=?',
                JSON.stringify(stockIds),
                entryId,
              ),
              ...stockIds.map((id) =>
                stmt('DELETE FROM account_entries WHERE stock_movement_id=?', id),
              ),
              stmt(STOCK_TRIGGER_OFF),
              ...stockIds.map((id) =>
                stmt(
                  'UPDATE stock_movements SET cost_paid=1, paid_partner_id=? WHERE id=?',
                  partnerId,
                  id,
                ),
              ),
              // Las que se sacaron del pago quedan como no pagadas.
              ...released.map((id) =>
                stmt(
                  "UPDATE stock_movements SET cost_paid=0, paid_partner_id='' WHERE id=?",
                  id,
                ),
              ),
              stmt(STOCK_TRIGGER_ON),
            ]
          : [];
      const amount = integer(b.amount, 'Monto');
      if (!amount) throw new Error('Monto: debe ser mayor a cero.');
      const currency = choice(b.currency, ['ARS', 'USD'], 'Moneda');
      const receipt = photo(b.receipt || '');
      const fxRate = integer(b.fx_rate, 'Tipo de cambio');
      const { ars: amountArs, usd: amountUsd } = fxAmounts(
        currency,
        amount,
        fxRate,
      );
      if (existing) {
        await db().batch([
          stmt(
          'UPDATE account_entries SET concept=?,detail=?,partner_id=?,supplier_id=?,order_id=?,order_item_ids=?,receipt=?,amount=?,currency=?,fx_rate=?,amount_ars=?,amount_usd=?,date=? WHERE id=?',
          concept,
          detail,
          partnerId,
          supplierId,
          orderId,
          orderItemIdsJson,
          receipt,
          amount,
          currency,
          fxRate,
          amountArs,
          amountUsd,
          date(b.date, true),
          existing.id,
          ),
          ...stockLinks(existing.id),
        ]);
        return { ok: true };
      }
      const newId = crypto.randomUUID();
      await db().batch([
        stmt(
        'INSERT INTO account_entries(id,concept,detail,partner_id,supplier_id,order_id,order_item_ids,receipt,amount,currency,fx_rate,amount_ars,amount_usd,date,created_at,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        newId,
        concept,
        detail,
        partnerId,
        supplierId,
        orderId,
        orderItemIdsJson,
        receipt,
        amount,
        currency,
        fxRate,
        amountArs,
        amountUsd,
        date(b.date, true),
        new Date().toISOString(),
        actor.id,
        ),
        ...stockLinks(newId),
      ]);
      return { ok: true };
    }
    case 'partner_access': {
      await ensureAccountTables();
      const id = str(b.id, 'ID', true);
      const email = str(b.email, 'Email', true, 120);
      const password =
        b.password == null || b.password === ''
          ? undefined
          : str(b.password, 'Contraseña', true, 80);
      await setPartnerAccess(id, email, password);
      return { ok: true };
    }
    case 'task': {
      await ensureTasksTable();
      const id = b.id ? str(b.id, 'ID', true) : crypto.randomUUID();
      const dueDate = date(b.due_date, true);
      const partnerId = str(b.partner_id, 'Responsable', true);
      if (
        !(await stmt(
          'SELECT id FROM partners WHERE id=? AND archived=0',
          partnerId,
        ).first())
      )
        throw new Error('Responsable no disponible.');
      const kind = choice(b.kind, [...TASK_KINDS], 'Tipo de tarea') as Task['kind'];
      const kindOther =
        kind === 'otro'
          ? str(b.kind_other || '', 'Tipo personalizado', true, 120)
          : '';
      const description = str(b.description || '', 'Descripción', false, 2000);
      const done = b.done == null ? undefined : integer(b.done, 'Hecha', 1);
      if (b.id) {
        const existing = await stmt(
          'SELECT * FROM tasks WHERE id=?',
          id,
        ).first<Task>();
        if (!existing) throw new Error('Tarea no disponible.');
        const supplierId = await optionalSupplier(
          b.supplier_id,
          existing.supplier_id,
        );
        const customerId = await optionalCustomer(
          b.customer_id,
          existing.customer_id,
        );
        const nextDone = done == null ? Number(existing.done) || 0 : done;
        const r = await stmt(
          'UPDATE tasks SET due_date=?,partner_id=?,supplier_id=?,customer_id=?,kind=?,kind_other=?,description=?,done=?,version=? WHERE id=? AND version=?',
          dueDate,
          partnerId,
          supplierId,
          customerId,
          kind,
          kindOther,
          description,
          nextDone,
          integer(b.version, 'Versión') + 1,
          id,
          integer(b.version, 'Versión'),
        ).run();
        if (!r.meta.changes) throw new Error('Tarea no disponible.');
        return { id };
      }
      const supplierId = await optionalSupplier(b.supplier_id);
      const customerId = await optionalCustomer(b.customer_id);
      await stmt(
        'INSERT INTO tasks(id,created_at,due_date,partner_id,supplier_id,customer_id,kind,kind_other,description,done,created_by,version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
        id,
        new Date().toISOString(),
        dueDate,
        partnerId,
        supplierId,
        customerId,
        kind,
        kindOther,
        description,
        done ?? 0,
        actor.id,
        1,
      ).run();
      return { id };
    }
    case 'supplier_delete': {
      await ensureAccountTables();
      await ensureTasksTable();
      const id = str(b.id, 'ID', true);
      const supplier = await stmt(
        "SELECT id,version FROM contacts WHERE id=? AND kind='supplier' AND deleted=0",
        id,
      ).first<{ id: string; version: number }>();
      if (!supplier) throw new Error('Proveedor no disponible.');
      const history = await stmt(
        "SELECT EXISTS(SELECT 1 FROM stock_movements WHERE supplier_id=?) OR EXISTS(SELECT 1 FROM account_entries WHERE supplier_id=?) OR EXISTS(SELECT 1 FROM order_items WHERE json_extract(selections,'$.supplier_id')=?) used",
        id,
        id,
        id,
      ).first<{ used: number }>();
      const r = await db().batch([
        stmt(
          'UPDATE products SET supplier_id=NULL,version=version+1 WHERE supplier_id=?',
          id,
        ),
        stmt(
          "UPDATE tasks SET supplier_id='',version=version+1 WHERE supplier_id=?",
          id,
        ),
        history?.used
          ? stmt(
              'UPDATE contacts SET archived=1,deleted=1,version=? WHERE id=? AND version=?',
              supplier.version + 1,
              id,
              supplier.version,
            )
          : stmt('DELETE FROM contacts WHERE id=?', id),
      ]);
      if (!r[2]?.meta.changes) throw new Error('Proveedor no disponible.');
      return { ok: true };
    }
    case 'voucher':
      return saveVoucher(b, actor);
    case 'voucher_batch':
      return saveVoucherBatch(b, actor);
    case 'voucher_event':
      return saveVoucherEvent(b);
    case 'voucher_delete': {
      await ensureVouchers();
      const id = str(b.id, 'ID', true);
      const used = await stmt(
        'SELECT COUNT(*) n FROM orders WHERE voucher_id=?',
        id,
      ).first<{ n: number }>();
      if ((used?.n || 0) > 0)
        throw new Error(
          'Ese voucher figura en pedidos: archivalo en lugar de borrarlo.',
        );
      const r = await stmt('DELETE FROM vouchers WHERE id=?', id).run();
      if (!r.meta.changes) throw new Error('Voucher no disponible.');
      return { ok: true };
    }
    case 'task_delete': {
      await ensureTasksTable();
      const id = str(b.id, 'ID', true);
      const r = await stmt('DELETE FROM tasks WHERE id=?', id).run();
      if (!r.meta.changes) throw new Error('Tarea no disponible.');
      return { ok: true };
    }
    case 'order_delete': {
      const id = str(b.id, 'ID', true);
      const deleted = integer(b.deleted, 'Borrado', 1);
      const existing = await stmt(
        'SELECT * FROM orders WHERE id=?',
        id,
      ).first<Order>();
      if (!existing) throw new Error('Pedido no disponible.');
      const moves =
        orderIsDelivered(existing.status) && !!existing.deleted !== !!deleted
          ? deleted
            ? await orderWarehouseMoves(existing, [], 'reopen', actor, 'Borrado')
            : await orderWarehouseMoves(
                existing,
                (
                  await stmt(
                    'SELECT * FROM order_items WHERE order_id=?',
                    id,
                  ).all()
                ).results.map((row) => decode<Item>(row, ['selections'])),
                'close',
                actor,
                'Restauración',
              )
          : [];
      const r = await db().batch([
        stmt(
          deleted
            ? 'UPDATE orders SET deleted=1,deleted_by=?,archived=0,archived_by=?,version=? WHERE id=?'
            : "UPDATE orders SET deleted=0,deleted_by='',version=? WHERE id=?",
          ...(deleted
            ? [actor.id, '', integer(b.version, 'Versión') + 1, id]
            : [integer(b.version, 'Versión') + 1, id]),
        ),
        ...moves,
      ]);
      if (!r[0]?.meta.changes) throw new Error('Pedido no disponible.');
      return { ok: true };
    }
    case 'stock_delete': {
      const id = str(b.id, 'ID', true);
      const movement = await stmt(
        'SELECT * FROM stock_movements WHERE id=?',
        id,
      ).first<{
        id: string;
        product_id: string;
        quantity: number;
        order_id: string | null;
        config_key: string | null;
        location: string | null;
      }>();
      if (!movement) throw new Error('Registro de stock no disponible.');
      if (movement.quantity <= 0 || movement.order_id)
        throw new Error('Solo se pueden borrar ingresos de stock.');
      const linked = await stmt(
        'SELECT COUNT(*) n FROM stock_movements WHERE source_movement_id=?',
        movement.id,
      ).first<{ n: number }>();
      if (linked?.n)
        throw new Error(
          'No se puede borrar: de esta carga ya salieron pedidos.',
        );
      if (
        (await reservedHoldsForProducts([movement.product_id], '')).some(
          (hold) =>
            hold.loadId === movement.id ||
            !!hold.loadIds?.includes(movement.id),
        )
      )
        throw new Error(
          'No se puede borrar: hay pedidos que eligieron esta carga.',
        );
      const key = movement.config_key || '';
      const location = movement.location || '';
      const stock = await stmt(
        "SELECT COALESCE(SUM(quantity),0) total, COALESCE(SUM(CASE WHEN COALESCE(location,'')=? THEN quantity ELSE 0 END),0) here FROM stock_movements WHERE product_id=? AND COALESCE(config_key,'')=?",
        location,
        movement.product_id,
        key,
      ).first<{ total: number; here: number }>();
      const total = (stock?.total || 0) - movement.quantity;
      const here = (stock?.here || 0) - movement.quantity;
      if (here < 0)
        throw new Error(
          'No se puede borrar: parte de esta carga ya se usó en un pedido.',
        );
      const holds = (
        await reservedHoldsForProducts([movement.product_id], '')
      ).filter((hold) => hold.configKey === key);
      const heldHere = holds
        .filter((hold) => hold.location === location)
        .reduce((sum, hold) => sum + hold.quantity, 0);
      const heldAll = holds.reduce((sum, hold) => sum + hold.quantity, 0);
      if (here < heldHere || total < heldAll)
        throw new Error(
          'No se puede borrar: hay pedidos que reservan esta unidad.',
        );
      // Los pagos manuales que la cubrían quedan, sin esta carga.
      const covering = (
        await stmt(
          'SELECT id, stock_movement_ids FROM account_entries WHERE stock_movement_ids LIKE ?',
          `%"${movement.id}"%`,
        ).all<{ id: string; stock_movement_ids: string }>()
      ).results.filter((row) =>
        parseOrderItemIds(row.stock_movement_ids).includes(movement.id),
      );
      const unlink = covering.map((row) =>
        stmt(
          'UPDATE account_entries SET stock_movement_ids=? WHERE id=?',
          JSON.stringify(
            parseOrderItemIds(row.stock_movement_ids).filter(
              (id) => id !== movement.id,
            ),
          ),
          row.id,
        ),
      );
      const d = db();
      const r = await d.batch([
        ...unlink,
        stmt('DROP TRIGGER IF EXISTS stock_immutable_delete'),
        stmt(
          "DELETE FROM stock_movements WHERE id=? AND quantity>0 AND COALESCE(order_id,'')=''",
          movement.id,
        ),
        stmt(
          "CREATE TRIGGER stock_immutable_delete BEFORE DELETE ON stock_movements BEGIN SELECT RAISE(ABORT,'STOCK_IMMUTABLE'); END",
        ),
        stmt(
          'DELETE FROM account_entries WHERE stock_movement_id=?',
          movement.id,
        ),
      ]);
      if (!r[unlink.length + 1]?.meta.changes)
        throw new Error('No se pudo borrar el stock.');
      return { ok: true };
    }
    default:
      throw new Error('Acción desconocida.');
  }
}
