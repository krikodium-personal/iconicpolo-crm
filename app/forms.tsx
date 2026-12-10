'use client';
/* eslint-disable react/react-compiler -- Compiler analysis crashes on dynamic order snapshots (Invariant phi predecessor); React Compiler is not enabled. */
import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ORDER_STATUSES,
  actorName,
  ORDER_KINDS,
  orderIsDelivered,
  orderIsLocked,
  orderIsQuote,
  orderIsSponsor,
  formatDate,
  formatDateTime,
  PRODUCT_UNITS,
  quantityLabel,
  unitAgree,
  unitInfo,
  unitShort,
  unitWord,
  type OrderKind,
  type ProductUnit,
  type Contact,
  type Product,
  type Order,
  type Data,
  type Option,
  type Item,
  type Movement,
  type Partner,
  newestFirst,
} from '@/lib/types';
import {
  decimal,
  parseDecimal,
  parsePercent,
  percent,
  formatMoney,
  margin,
  markup,
  lineTotals,
  fixedLineTotals,
  priceFromList,
  resolveListBasePrice,
  previewFx,
  formatRate,
  discounted,
  usdFromArs,
  arsFromUsd,
  listPercentForMode,
  orderPriceBreakdown,
  percentLabel,
  itemBaseUnitPrice,
} from '@/lib/money';
import {
  voucherBlockReason,
  voucherLineAmount,
  voucherOrders,
  voucherStatus,
} from '@/lib/vouchers';
import {
  SHARE_TOTAL,
  conceptLabel,
  entryFxNote,
  orderCostAttributionByPartner,
  orderProductionItems,
  parseShare,
  shareInput,
  shareLabel,
  sharesTotal,
  type MovementRef,
  amountIn,
} from '@/lib/account';
import { closedFields, findVariantProduct, skuFields } from '@/lib/variants';
import { direccionLista, direccionCashflow } from '@/lib/lista-direccion';
import {
  configuredKindOf,
  defaultConfig,
  configLabels,
  extraTotals,
  adjustedConfiguredPrices,
  isConfiguredCategory,
  isConfiguredProduct,
  parseConfig,
  STOCK_PLACES,
  itemStockHold,
  reservedHolds,
  stockAvailability,
  stockLoadBalances,
  stockLoadIdsOf,
  stockLoadRows,
  findStockLoad,
  type StockLoadRow,
  stockKey,
  stockForConfig,
  stockAtPlace,
  stockUnitCost,
  stockPlaceLabel,
  summarizeConfig,
  describeConfigured,
  selectedReferenceIds,
  configDesignPhoto,
  type ProductConfig,
  type StockHold,
  type StockReservation,
} from '@/lib/configure';
import {
  CABEZADA_RIENDAS_OPTIONS,
  cabezadaRiendasLabel,
  cabezadaStockKey,
  isCabezadaProduct,
  parseCabezadaConfig,
  tryParseCabezadaConfig,
  type CabezadaConfig,
} from '@/lib/cabezada';
import { Configurator } from './configure-form';
import { CASCO_TALLES } from '@/lib/casco-catalog';
import { loadDate, OrderProductPicker } from './order-product-picker';
import {
  Field,
  Pick,
  Check,
  Photos,
  ErrorBox,
  Status,
  StatusMenu,
  OrderPayMenu,
  OrderDeliveryMenu,
  OrderProductionItemPicker,
  ProductPhoto,
  DateCalendar,
} from './ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Plus,
  Trash2,
  ChevronDown,
  MessageCircle,
  ArrowUpRight,
  Pencil,
  FileText,
} from 'lucide-react';
import { buildFicha, buildFichaProductDetail } from '@/lib/ficha';
import { productNameEn } from '@/lib/product-i18n';
import type { OrderPrefill } from '@/lib/solicitud';
import { appendSolicitudNotes } from '@/lib/solicitud-agregar';
import { FichaView, CotizacionFichaView, buildCotizacionData } from './ficha';
import { orderPricing } from '@/lib/order-pricing';
import { whatsapp, whatsappGroup } from '@/lib/whatsapp';
export type Save = (body: Record<string, unknown>) => Promise<void>;
export { whatsapp, whatsappGroup };
/** «US$ 6,27 · ARS 9.750 a 1.555,02» si se cargó en la otra moneda. */
function withOriginal(
  amount: number,
  original: number | undefined,
  product: Pick<Product, 'money_currency' | 'fx_rate'>,
  currency: string,
) {
  const base = formatMoney(amount, currency);
  if (!product.money_currency || product.money_currency === currency)
    return base;
  return `${base} · ${product.money_currency} ${formatRate(original || 0)} a ${formatRate(product.fx_rate || 0)}`;
}
function activePriceLists(data: Data) {
  return (data.price_lists || []).filter((list) => !list.archived);
}
const options = (values: string[]) =>
  values.map((value) => ({ value, label: value }));
const COST_PENDING = 'Costo pendiente';
function metaLine(parts: (string | undefined)[]) {
  return parts.filter(Boolean).map((part, index) => (
    <span key={index}>
      {index ? ' · ' : ''}
      {part === COST_PENDING ? (
        <span className="pending-text">{part}</span>
      ) : (
        part
      )}
    </span>
  ));
}
function snapshotConfig(config?: ProductConfig | CabezadaConfig) {
  return JSON.stringify(config ?? null);
}
const NEW_CUSTOMER = '__new__';
const NEW_SUPPLIER = '__new_supplier__';
type NewSupplierDraft = {
  name: string;
  contact: string;
  phone: string;
  email: string;
};
const emptyNewSupplier = (): NewSupplierDraft => ({
  name: '',
  contact: '',
  phone: '',
  email: '',
});
const today = () =>
  new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  });
function Footer({
  busy,
  label = 'Guardar cambios',
  error = '',
  onCancel,
}: {
  busy: boolean;
  label?: string;
  error?: string;
  onCancel?: () => void;
}) {
  return (
    <div className="form-footer">
      <ErrorBox message={error} />
      <div className="form-footer-bar">
        <span>Los campos con * son obligatorios.</span>
        <div className="form-footer-actions">
          {onCancel ? (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={onCancel}
            >
              Cancelar
            </button>
          ) : null}
          <button className="primary" disabled={busy}>
            {busy ? 'Guardando…' : label}
          </button>
        </div>
      </div>
    </div>
  );
}
export function ProductBulkBar({
  count,
  categories,
  suppliers,
  busy,
  onClear,
  onApply,
}: {
  count: number;
  categories: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  busy: boolean;
  onClear: () => void;
  onApply: (body: Record<string, unknown>) => Promise<void>;
}) {
  const [kind, K] = useState<'category' | 'price' | 'supplier' | null>(null),
    [category, C] = useState(categories[0]?.id || ''),
    [supplier, S] = useState(suppliers[0]?.id || ''),
    [percent, P] = useState('10'),
    [error, E] = useState('');
  return (
    <section
      className="bulk-bar"
      aria-label="Acciones sobre productos seleccionados"
    >
      <div className="bulk-summary">
        <strong>
          {count} {count === 1 ? 'producto' : 'productos'}
        </strong>
        <span>Seleccionados para editar en lote</span>
      </div>
      <div className="bulk-actions">
        <button
          className={`secondary ${kind === 'category' ? 'selected' : ''}`}
          type="button"
          onClick={() => K(kind === 'category' ? null : 'category')}
        >
          Categoría
        </button>
        <button
          className={`secondary ${kind === 'price' ? 'selected' : ''}`}
          type="button"
          onClick={() => K(kind === 'price' ? null : 'price')}
        >
          Aumentar precio
        </button>
        <button
          className={`secondary ${kind === 'supplier' ? 'selected' : ''}`}
          type="button"
          onClick={() => K(kind === 'supplier' ? null : 'supplier')}
        >
          Proveedor
        </button>
        <button className="ghost" type="button" onClick={onClear}>
          Quitar selección
        </button>
      </div>
      {kind ? (
        <form
          className="bulk-form"
          onSubmit={async (e) => {
            e.preventDefault();
            E('');
            try {
              if (kind === 'category') {
                if (!category) throw new Error('Elegí una categoría.');
                await onApply({ kind: 'category', category });
              } else if (kind === 'supplier') {
                if (!supplier) throw new Error('Elegí un proveedor.');
                await onApply({ kind: 'supplier', supplier_id: supplier });
              } else {
                await onApply({
                  kind: 'price',
                  price_increase_bp: parseDecimal(percent),
                });
              }
              K(null);
            } catch (err) {
              E((err as Error).message);
            }
          }}
        >
          {kind === 'category' ? (
            <Field label="Nueva categoría *">
              <Pick
                label="Nueva categoría"
                value={category}
                onChange={C}
                options={categories.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
              />
            </Field>
          ) : null}
          {kind === 'supplier' ? (
            <Field label="Proveedor *">
              <Pick
                label="Proveedor"
                value={supplier}
                onChange={S}
                options={suppliers.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
              />
            </Field>
          ) : null}
          {kind === 'price' ? (
            <Field label="Aumento sobre precio de lista (%) *">
              <input
                required
                inputMode="decimal"
                value={percent}
                onChange={(e) => P(e.target.value)}
                placeholder="10"
              />
            </Field>
          ) : null}
          {kind === 'price' ? (
            <p className="hint">
              Se aplica el mismo porcentaje al precio de lista, al F&amp;F
              exacto y al precio promocional manual. El costo no cambia. Los
              productos con precio de lista pendiente se omiten.
            </p>
          ) : null}
          {kind === 'supplier' && !suppliers.length ? (
            <p className="hint">
              Todavía no hay proveedores. Cargá uno en Proveedores para
              asignarlo.
            </p>
          ) : null}
          <ErrorBox message={error} />
          <button
            className="primary"
            disabled={busy || (kind === 'supplier' && !suppliers.length)}
          >
            {busy ? 'Aplicando…' : 'Aplicar a la selección'}
          </button>
        </form>
      ) : null}
    </section>
  );
}
export function ContactForm({
  record,
  kind,
  data,
  save,
}: {
  record?: Contact;
  kind: 'supplier' | 'customer';
  data: Data;
  save: Save;
}) {
  const [f, set] = useState({
    name: record?.name || '',
    contact: record?.contact || '',
    title: record?.title || '',
    address: record?.address || '',
    phone: record?.phone || '',
    email: record?.email || '',
    website: record?.website || '',
    whatsapp_group: record?.whatsapp_group || '',
    country: record?.country || '',
    club: record?.club || '',
    notes: record?.notes || '',
    fiscal: {
      name: record?.fiscal.name || '',
      taxId: record?.fiscal.taxId || '',
      address: record?.fiscal.address || '',
      vat: record?.fiscal.vat || 'Consumidor final',
    },
  });
  const [busy, B] = useState(false);
  const [error, E] = useState('');
  const purchased = data.orders.filter(
    (o) => o.customer_id === record?.id && orderIsLocked(o.status),
  );
  const bought = new Set(
    purchased.flatMap((o) => o.items.map((i) => i.product_id)),
  );
  const boughtCategories = new Set(
    purchased.flatMap((o) =>
      o.items.map((item) => {
        const product = data.products.find((p) => p.id === item.product_id);
        return product?.category || '';
      }),
    ),
  );
  const missingCustomizable = (
    [
      { category: 'cascos', label: 'Cascos' },
      { category: 'monturas', label: 'Monturas' },
      { category: 'botas', label: 'Botas' },
      { category: 'tacos', label: 'Tacos' },
      { category: 'rodilleras', label: 'Rodilleras' },
    ] as const
  ).filter((item) => !boughtCategories.has(item.category));
  const supplied = data.products.filter(
    (p) => p.supplier_id === record?.id && !p.archived,
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        B(true);
        E('');
        try {
          await save({
            action: 'contact',
            ...f,
            kind,
            id: record?.id,
            version: record?.version,
          });
        } catch (e) {
          E((e as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      <div className="form-grid">
        {(kind === 'supplier'
          ? ([
              ['name', 'Nombre / empresa *'],
              ['contact', 'Persona de contacto'],
              ['title', 'Título'],
              ['phone', 'Teléfono internacional (ej. 54911…)'],
              ['whatsapp_group', 'Grupo WhatsApp'],
              ['email', 'Email'],
              ['address', 'Dirección'],
              ['website', 'Página web (https://…)'],
            ] as const)
          : ([
              ['name', 'Nombre / empresa *'],
              ['contact', 'Persona de contacto'],
              ['phone', 'Teléfono internacional (ej. 54911…)'],
              ['email', 'Email'],
              ['address', 'Dirección'],
              ['website', 'Página web (https://…)'],
              ['country', 'País de juego / residencia'],
              ['club', 'Club de polo'],
            ] as const)
        ).map(([key, label]) => (
          <Field key={key} label={label} wide={key === 'whatsapp_group'}>
            <input
              required={key === 'name'}
              type={
                key === 'email'
                  ? 'email'
                  : key === 'website' || key === 'whatsapp_group'
                    ? 'url'
                    : 'text'
              }
              placeholder={
                key === 'whatsapp_group'
                  ? 'https://chat.whatsapp.com/…'
                  : undefined
              }
              value={f[key]}
              onChange={(e) => set({ ...f, [key]: e.target.value })}
            />
          </Field>
        ))}
        <Field label="Notas comerciales" wide>
          <textarea
            value={f.notes}
            onChange={(e) => set({ ...f, notes: e.target.value })}
          />
        </Field>
      </div>
      {kind === 'supplier' && whatsappGroup(f.whatsapp_group) ? (
        <a
          className="text-action"
          href={whatsappGroup(f.whatsapp_group) || '#'}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={17} /> Abrir grupo de WhatsApp{' '}
          <ArrowUpRight size={15} />
        </a>
      ) : null}
      {kind === 'customer' && (
        <section className="form-section">
          <h3>Datos de facturación</h3>
          <div className="form-grid">
            {(['name', 'taxId', 'address'] as const).map((k, i) => (
              <Field
                key={k}
                label={['Razón social', 'CUIT / CUIL', 'Domicilio fiscal'][i]}
              >
                <input
                  value={f.fiscal[k]}
                  onChange={(e) =>
                    set({ ...f, fiscal: { ...f.fiscal, [k]: e.target.value } })
                  }
                />
              </Field>
            ))}
            <Field label="Condición frente al IVA">
              <Pick
                label="Condición IVA"
                value={f.fiscal.vat}
                onChange={(v) => set({ ...f, fiscal: { ...f.fiscal, vat: v } })}
                options={options([
                  'Consumidor final',
                  'Responsable inscripto',
                  'Monotributista',
                  'Exento',
                  'No informado',
                ])}
              />
            </Field>
          </div>
        </section>
      )}
      {record && (
        <section className="form-section">
          <h3>
            {kind === 'supplier'
              ? 'Productos de este proveedor'
              : 'Historial y seguimiento'}
          </h3>
          {kind === 'supplier' ? (
            supplied.length ? (
              supplied.map((p) => (
                <p className="history-line" key={p.id}>
                  {p.name}
                  <span>
                    {p.sku} · {p.stock} {unitWord(p.unit, p.stock)}
                  </span>
                </p>
              ))
            ) : (
              <p className="hint">Todavía no hay productos asociados.</p>
            )
          ) : (
            <>
              <div className="insight">
                <span>
                  Última compra
                  <strong>
                    {purchased[0]?.date
                      ? formatDate(purchased[0].date)
                      : 'Sin compras cerradas'}
                  </strong>
                </span>
                <span>
                  Productos comprados<strong>{bought.size}</strong>
                </span>
                <span>
                  Total comprado
                  <strong>
                    {formatMoney(
                      purchased.reduce((s, o) => s + o.total, 0),
                      data.currency,
                    )}
                  </strong>
                </span>
              </div>
              {data.orders
                .filter((o) => o.customer_id === record.id)
                .map((o) => (
                  <div className="history-line" key={o.id}>
                    <div>
                      <b>{o.number}</b>
                      <p>
                        {o.items
                          .map((i) => `${i.name} × ${i.quantity}`)
                          .join(' · ')}
                      </p>
                    </div>
                    <span>
                      {formatDate(o.date)}
                      <br />
                      <Status value={o.status} />
                    </span>
                  </div>
                ))}
              <div className="note">
                <b>Próxima conversación</b>
                <p>
                  {purchased.length
                    ? 'Consultar estado del equipo y próximas necesidades.'
                    : 'Conocer disciplina, talles y preferencias del cliente.'}{' '}
                  {missingCustomizable.length
                    ? `Personalizables aún no comprados: ${missingCustomizable
                        .map((item) => item.label)
                        .join(', ')}.`
                    : purchased.length
                      ? 'Ya compró cascos, monturas, botas, tacos y rodilleras.'
                      : ''}
                </p>
              </div>
              {record.phone && (
                <a
                  className="text-action"
                  href={whatsapp(record.phone) || '#'}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={17} /> Abrir WhatsApp{' '}
                  <ArrowUpRight size={15} />
                </a>
              )}
            </>
          )}
        </section>
      )}
      <Footer busy={busy} error={error} />
    </form>
  );
}
export function ProductForm({
  record,
  data,
  save,
  onCancel,
}: {
  record?: Product;
  data: Data;
  save: Save;
  onCancel?: () => void;
}) {
  const [f, set] = useState({
    name: record?.name || '',
    sku: record?.sku || '',
    category:
      record?.category ||
      data.categories.find((c) => c.id !== 'monturas' && c.id !== 'cascos')
        ?.id ||
      '',
    supplier_id: record?.supplier_id || '',
    unit: (record?.unit || 'unidad') as ProductUnit,
    // Con el toggle en la otra moneda se edita lo que se cargó originalmente.
    money_currency:
      record?.money_currency && record.money_currency !== data.currency
        ? record.money_currency
        : data.currency,
    fx_rate: record?.fx_rate ? decimal(record.fx_rate) : '',
    cost: decimal(
      record?.money_currency && record.money_currency !== data.currency
        ? record.cost_original || 0
        : record?.cost || 0,
    ),
    price: decimal(
      record?.money_currency && record.money_currency !== data.currency
        ? record.price_original || 0
        : record?.price || 0,
    ),
    list_prices: Object.fromEntries(
      activePriceLists(data).map((list) => [
        list.id,
        record?.list_prices?.[list.id] != null
          ? decimal(record.list_prices[list.id]!)
          : '',
      ]),
    ) as Record<string, string>,
    photos: record?.photos || [],
    options: record?.options || [],
    attributes: record?.attributes || {},
  });
  const [busy, B] = useState(false);
  const [uploading, U] = useState(false);
  const [error, E] = useState('');
  const [newOption, N] = useState({
    name: '',
    price: '0.00',
    cost: '0.00',
    photo: '',
  });
  const priceLists = activePriceLists(data);
  let calc: {
    cost: number;
    price: number;
    lists: { id: string; name: string; amount: number }[];
  } | null = null;
  try {
    const converted = f.money_currency !== data.currency;
    const rate = converted ? parseDecimal(f.fx_rate) : 0;
    const toBase = (amount: number) =>
      !converted
        ? amount
        : data.currency === 'USD'
          ? usdFromArs(amount, rate)
          : arsFromUsd(amount, rate);
    const price = toBase(parseDecimal(f.price)),
      cost = toBase(parseDecimal(f.cost));
    calc = {
      cost,
      price,
      lists: priceLists.map((list) => ({
        id: list.id,
        name: list.name,
        amount: f.list_prices[list.id]?.trim()
          ? parseDecimal(f.list_prices[list.id]!)
          : priceFromList(price, list, {}),
      })),
    };
  } catch {
    /* Incomplete values while editing. */
  }
  function addOption() {
    try {
      if (!newOption.name.trim())
        throw new Error('Poné un nombre a la característica.');
      const option: Option = {
        id: crypto.randomUUID(),
        name: newOption.name.trim(),
        price: parseDecimal(newOption.price),
        cost: parseDecimal(newOption.cost),
        photo: newOption.photo,
      };
      set({ ...f, options: [...f.options, option] });
      N({ name: '', price: '0.00', cost: '0.00', photo: '' });
      E('');
    } catch (e) {
      E((e as Error).message);
    }
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        B(true);
        E('');
        try {
          const listPrices: Record<string, number> = {};
          for (const list of priceLists) {
            const raw = f.list_prices[list.id]?.trim();
            if (raw) listPrices[list.id] = parseDecimal(raw);
          }
          await save({
            action: 'product',
            ...f,
            cost: parseDecimal(f.cost),
            price: parseDecimal(f.price),
            money_currency: f.money_currency,
            fx_rate:
              f.money_currency !== data.currency
                ? parseDecimal(f.fx_rate)
                : 0,
            list_prices: listPrices,
            ff_discount: 0,
            ff_price: null,
            promo_kind: 'none',
            promo_value: 0,
            id: record?.id,
            version: record?.version,
          });
        } catch (e) {
          E((e as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      <div className="form-grid">
        <Field label="Nombre del producto *">
          <input
            required
            value={f.name}
            onChange={(e) => set({ ...f, name: e.target.value })}
          />
        </Field>
        <Field
          label={
            f.category === 'monturas' || f.category === 'cascos'
              ? 'Código interno *'
              : 'SKU único *'
          }
        >
          <input
            required
            value={f.sku}
            onChange={(e) => set({ ...f, sku: e.target.value })}
          />
        </Field>
        <Field label="Categoría *">
          <Pick
            label="Categoría"
            value={f.category}
            onChange={(v) => set({ ...f, category: v, attributes: {} })}
            options={data.categories
              .filter((c) => !isConfiguredCategory(c.id))
              .map((c) => ({
                value: c.id,
                label: c.name,
              }))}
          />
        </Field>
        {isConfiguredCategory(f.category) ? (
          <p className="hint" style={{ gridColumn: '1 / -1' }}>
            Monturas, cascos, rodilleras y botas se configuran desde las cards
            de Productos.
          </p>
        ) : null}
        <Field
          label="Proveedor"
          pending={!f.supplier_id}
          pendingLabel="Pendiente de asignar"
        >
          <Pick
            label="Proveedor"
            value={f.supplier_id}
            onChange={(v) => set({ ...f, supplier_id: v })}
            options={[
              { value: '', label: 'Sin asignar' },
              ...data.contacts
                .filter((c) => c.kind === 'supplier' && !c.archived)
                .map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </Field>
        <div className="field">
          <span>Se cuenta por</span>
          <fieldset className="seg product-unit">
            <legend className="sr-only">Se cuenta por</legend>
            {PRODUCT_UNITS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={f.unit === option.id ? 'selected' : ''}
                aria-pressed={f.unit === option.id}
                onClick={() => set({ ...f, unit: option.id })}
              >
                {option.label}
              </button>
            ))}
          </fieldset>
          <small className="hint">
            {f.unit === 'unidad'
              ? 'Stock, pedidos y fichas se cuentan por unidad.'
              : `Stock, pedidos y fichas se cuentan en ${unitWord(f.unit)}.`}
          </small>
        </div>
      </div>
      <section className="form-section">
        <h3>Fotos del producto</h3>
        <Photos
          value={f.photos}
          onChange={(v) => set({ ...f, photos: v })}
          onError={E}
          onBusy={U}
        />
      </section>
      <section className="form-section">
        <h3>Precios y rentabilidad · {data.currency}</h3>
        <div className="form-grid">
          <div className="field">
            <span>Moneda de costo y precio</span>
            <fieldset className="seg money-currency">
              <legend className="sr-only">Moneda de costo y precio</legend>
              {(['USD', 'ARS'] as const).map((currency) => (
                <button
                  key={currency}
                  type="button"
                  className={f.money_currency === currency ? 'selected' : ''}
                  aria-pressed={f.money_currency === currency}
                  onClick={() => set({ ...f, money_currency: currency })}
                >
                  {currency === 'USD' ? 'Dólares' : 'Pesos'}
                </button>
              ))}
            </fieldset>
            <small className="hint">
              {f.money_currency === data.currency
                ? `Costo y precio en ${data.currency}.`
                : `Se cargan en ${f.money_currency} y se pasan a ${data.currency} con el tipo de cambio de hoy, que queda fijo.`}
            </small>
          </div>
          {f.money_currency !== data.currency ? (
            <Field label="Tipo de cambio * (ARS por US$)">
              <input
                required
                inputMode="decimal"
                placeholder="Ej. 1560"
                value={f.fx_rate}
                onChange={(e) => set({ ...f, fx_rate: e.target.value })}
              />
            </Field>
          ) : null}
          <Field
            label={`Costo unitario${f.money_currency !== data.currency ? ` (${f.money_currency})` : ''} *`}
            pending={
              f.attributes.Costo === 'Pendiente de definir' &&
              (f.cost === '' || f.cost === '0' || f.cost === '0.00')
            }
          >
            <input
              required
              inputMode="decimal"
              value={f.cost}
              onChange={(e) => set({ ...f, cost: e.target.value })}
            />
          </Field>
          <Field
            label={`Precio de lista${f.money_currency !== data.currency ? ` (${f.money_currency})` : ''} *`}
            pending={
              f.attributes['Precio de lista'] === 'Pendiente de definir' &&
              f.price.trim() === ''
            }
          >
            <input
              required
              inputMode="decimal"
              value={f.price}
              onChange={(e) => set({ ...f, price: e.target.value })}
            />
          </Field>
          {priceLists.length ? (
            priceLists.map((list) => (
              <Field
                key={list.id}
                label={`Precio exacto · ${list.name}${f.money_currency !== data.currency ? ` (${data.currency})` : ''}`}
                pending={
                  list.id === 'list-friends-family' &&
                  f.attributes['Precio F&F'] === 'Pendiente de definir' &&
                  !f.list_prices[list.id]?.trim()
                }
              >
                <input
                  inputMode="decimal"
                  placeholder={`Opcional · ${percent(list.discount)}% dto.`}
                  value={f.list_prices[list.id] || ''}
                  onChange={(e) =>
                    set({
                      ...f,
                      list_prices: {
                        ...f.list_prices,
                        [list.id]: e.target.value,
                      },
                    })
                  }
                />
              </Field>
            ))
          ) : (
            <p className="hint" style={{ gridColumn: '1 / -1' }}>
              Agregá listas de precios en Configuración para fijar precios
              exactos por lista.
            </p>
          )}
        </div>
        {calc && (
          <div className="price-preview">
            {[
              ['Lista', calc.price],
              ...calc.lists.map(
                (list) => [list.name, list.amount] as [string, number],
              ),
            ].map(([label, value]) => (
              <article key={String(label)}>
                <span>{label}</span>
                <strong>{formatMoney(Number(value), data.currency)}</strong>
                <p>
                  Ganancia{' '}
                  {formatMoney(Number(value) - calc!.cost, data.currency)}
                </p>
                <p>
                  Margen sobre venta {margin(Number(value), calc!.cost) ?? '—'}%
                </p>
                <small>
                  Rentabilidad sobre costo{' '}
                  {markup(Number(value), calc!.cost) ?? '—'}%
                </small>
              </article>
            ))}
          </div>
        )}
        <p className="hint">
          El margen es ganancia ÷ precio de venta. Importes comerciales sin
          desglose de IVA. Los % de cada lista se definen en Configuración.
        </p>
      </section>
      <section className="form-section">
        <h3>
          Características de{' '}
          {data.categories.find((c) => c.id === f.category)?.name}
        </h3>
        <div className="form-grid">
          {data.categories
            .find((c) => c.id === f.category)
            ?.fields.map((field) => (
              <Field key={field.name} label={field.name}>
                {field.values.length ? (
                  <Pick
                    label={field.name}
                    value={f.attributes[field.name] || ''}
                    onChange={(v) =>
                      set({
                        ...f,
                        attributes: { ...f.attributes, [field.name]: v },
                      })
                    }
                    options={[
                      { value: '', label: 'Sin definir' },
                      ...options(field.values),
                    ]}
                  />
                ) : (
                  <input
                    value={f.attributes[field.name] || ''}
                    onChange={(e) =>
                      set({
                        ...f,
                        attributes: {
                          ...f.attributes,
                          [field.name]: e.target.value,
                        },
                      })
                    }
                  />
                )}
              </Field>
            ))}
        </div>
        {!data.categories.find((c) => c.id === f.category)?.fields.length && (
          <p className="hint">
            Podés definir características por categoría desde Configuración.
          </p>
        )}
      </section>
      <section className="form-section">
        <h3>Accesorios y personalizaciones</h3>
        <p className="hint">
          Un adicional en cero no modifica el precio. Las opciones se
          seleccionan en el pedido.
        </p>
        {f.options.map((o) => (
          <div className="option-row" key={o.id}>
            {o.photo && (
              <Image
                unoptimized
                width={46}
                height={46}
                src={o.photo}
                alt={o.name}
              />
            )}
            <span>
              <b>{o.name}</b>
              <small>
                Precio +{formatMoney(o.price, data.currency)} · costo +
                {formatMoney(o.cost, data.currency)}
              </small>
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label={`Quitar ${o.name}`}
              onClick={() =>
                set({ ...f, options: f.options.filter((x) => x.id !== o.id) })
              }
            >
              <Trash2 size={17} />
            </button>
          </div>
        ))}
        <div className="form-grid">
          <Field label="Nombre de la opción">
            <input
              value={newOption.name}
              onChange={(e) => N({ ...newOption, name: e.target.value })}
            />
          </Field>
          <Field label="Adicional al precio">
            <input
              inputMode="decimal"
              value={newOption.price}
              onChange={(e) => N({ ...newOption, price: e.target.value })}
            />
          </Field>
          <Field label="Costo adicional">
            <input
              inputMode="decimal"
              value={newOption.cost}
              onChange={(e) => N({ ...newOption, cost: e.target.value })}
            />
          </Field>
          <Photos
            value={newOption.photo ? [newOption.photo] : []}
            max={1}
            onChange={(v) => N({ ...newOption, photo: v[0] || '' })}
            onBusy={U}
            onError={E}
          />
        </div>
        <button type="button" className="secondary" onClick={addOption}>
          <Plus size={16} /> Agregar opción
        </button>
      </section>
      {record && (
        <section className="form-section">
          <h3>Movimientos de stock · {record.stock} disponibles</h3>
          {data.movements
            .filter((m) => m.product_id === record.id)
            .map((m) => (
              <div key={m.id} className="history-line">
                <div>
                  {m.reason || (m.quantity > 0 ? 'Stock' : 'Devolución')}
                  {m.location ? (
                    <small>{stockPlaceLabel(m.location)}</small>
                  ) : null}
                  <small>
                    {movementWhen(data.partners, m)}
                  </small>
                </div>
                <strong className={m.quantity > 0 ? 'positive' : 'negative'}>
                  {m.quantity > 0 ? '+' : ''}
                  {m.quantity}
                </strong>
              </div>
            ))}
          {!data.movements.some((m) => m.product_id === record.id) && (
            <p className="hint">
              Sin movimientos. Registrá un ingreso desde Productos / Stock.
            </p>
          )}
          <ProductSupplierPayments record={record} data={data} />
        </section>
      )}
      {onCancel && (
        <div className="form-footer" style={{ borderTop: 0, marginTop: 0 }}>
          <button type="button" className="secondary" onClick={onCancel}>
            Volver al detalle
          </button>
        </div>
      )}
      <Footer busy={busy || uploading} error={error} />
    </form>
  );
}
/** Quiénes pagaron una carga: los socios de sus pagos a proveedor. */
function loadPayersLabel(
  data: Data,
  load: Pick<Movement, 'id' | 'paid_partner_id'>,
) {
  const ids = [
    ...new Set(
      (data.entries || [])
        .filter(
          (entry) =>
            entry.concept === 'pago_proveedor' &&
            (entry.stock_movement_id === load.id ||
              (entry.stock_movement_ids || []).includes(load.id)),
        )
        .map((entry) => entry.partner_id),
    ),
  ];
  const names = (ids.length ? ids : [load.paid_partner_id])
    .map((id) => actorName(data.partners, id) || 'Sin socio');
  return names.join(' y ');
}
/**
 * Pagos al proveedor de un producto: los que cubren alguna de sus cargas de
 * stock. Van aparte de las cargas porque una compra (y su pago) puede
 * repartirse en varias cargas, una por quien tiene las unidades.
 */
function ProductSupplierPayments({
  record,
  data,
}: {
  record: Product;
  data: Data;
}) {
  const loads = new Map(
    data.movements
      .filter((m) => m.product_id === record.id && m.quantity > 0 && !m.order_id)
      .map((m) => [m.id, m]),
  );
  const payments = (data.entries || [])
    .filter(
      (entry) =>
        entry.concept === 'pago_proveedor' &&
        ((entry.stock_movement_id && loads.has(entry.stock_movement_id)) ||
          (entry.stock_movement_ids || []).some((id) => loads.has(id))),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const covered = (entry: (typeof payments)[number]) => {
    const ids = entry.stock_movement_id
      ? [entry.stock_movement_id]
      : (entry.stock_movement_ids || []).filter((id) => loads.has(id));
    return ids
      .map((id) => loads.get(id))
      .filter((m): m is Movement => !!m)
      .map((m) => `${m.quantity} ${stockPlaceLabel(m.location)}`)
      .join(' + ');
  };
  return (
    <>
      <h4 className="history-subhead">Pagos al proveedor</h4>
      {payments.length ? (
        payments.map((entry) => {
          const supplier = data.contacts.find((c) => c.id === entry.supplier_id);
          const other = entry.currency && entry.currency !== data.currency;
          return (
            <div key={entry.id} className="history-line">
              <div>
                Pago a proveedor
                <small>
                  {[
                    actorName(data.partners, entry.partner_id) || 'Sin socio',
                    supplier?.name,
                    `cubre ${covered(entry)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                <small>{formatDate(entry.date)}</small>
              </div>
              <strong className="negative">
                {formatMoney(entry.amount, entry.currency || data.currency)}
                {other ? (
                  <small>
                    {formatMoney(amountIn(entry, data.currency), data.currency)}
                  </small>
                ) : null}
              </strong>
            </div>
          );
        })
      ) : (
        <p className="hint">
          Sin pagos registrados. Se cargan desde Estado de cuenta → Movimientos
          (pago a proveedor) eligiendo las cargas de stock que paga.
        </p>
      )}
    </>
  );
}
function Fact({
  label,
  value,
  pending = false,
}: {
  label: string;
  value: ReactNode;
  pending?: boolean;
}) {
  return (
    <div className="pdp-fact">
      <span>{label}</span>
      <strong className={pending ? 'pending-text' : undefined}>{value}</strong>
    </div>
  );
}
function ActorNote({
  partners,
  createdBy,
  archivedBy,
  archived,
  deletedBy,
  deleted,
}: {
  partners: Partner[];
  createdBy?: string;
  archivedBy?: string;
  archived?: number;
  deletedBy?: string;
  deleted?: number;
}) {
  const created = actorName(partners, createdBy);
  const archivedName = archived ? actorName(partners, archivedBy) : '';
  const deletedName = deleted ? actorName(partners, deletedBy) : '';
  if (!created && !archivedName && !deletedName) return null;
  return (
    <p className="hint actor-note">
      {created ? `Creado por ${created}` : null}
      {created && (archivedName || deletedName) ? ' · ' : null}
      {archivedName ? `Archivado por ${archivedName}` : null}
      {archivedName && deletedName ? ' · ' : null}
      {deletedName ? `Borrado por ${deletedName}` : null}
    </p>
  );
}
function movementWhen(partners: Partner[], movement: Movement) {
  const who = actorName(partners, movement.created_by);
  const when = formatDateTime(movement.created_at);
  return who ? `${when} · ${who}` : when;
}
function unitsLabel(quantity: number, unit?: ProductUnit) {
  return quantityLabel(quantity, unit);
}
function lineQuantity(quantity: number, unit?: ProductUnit) {
  if (unit && unit !== 'unidad') return ` × ${quantityLabel(quantity, unit)}`;
  return quantity > 1 ? ` × ${quantity}` : '';
}
function aggregateStockReservations(
  reservations: StockReservation[],
): StockReservation[] {
  const byOrder = new Map<string, StockReservation>();
  for (const reservation of reservations) {
    const existing = byOrder.get(reservation.orderId);
    if (existing) existing.quantity += reservation.quantity;
    else byOrder.set(reservation.orderId, { ...reservation });
  }
  return [...byOrder.values()].sort((a, b) =>
    a.orderNumber.localeCompare(b.orderNumber, 'es'),
  );
}
export function ProductDetail({
  record,
  data,
  onEdit,
  onStock,
  onViewStock,
  onOpenStock,
  onOpenOrder,
}: {
  record: Product;
  data: Data;
  onEdit: () => void;
  onStock: () => void;
  onViewStock?: () => void;
  onOpenStock?: (itemKey: string, movement?: Movement) => void;
  onOpenOrder?: (order: Order) => void;
}) {
  const category = data.categories.find((c) => c.id === record.category);
  const supplierId =
    record.supplier_id ||
    data.movements.find(
      (m) =>
        m.product_id === record.id && m.quantity > 0 && !!m.supplier_id,
    )?.supplier_id ||
    '';
  const supplier = data.contacts.find((c) => c.id === supplierId);
  const costPending = record.attributes.Costo === 'Pendiente de definir';
  const pricePending =
    record.attributes['Precio de lista'] === 'Pendiente de definir';
  const listProfit = record.price - record.cost;
  const movements = data.movements.filter((m) => m.product_id === record.id);
  const balances = stockLoadBalances(data.movements, record.id);
  const childrenOf = new Map<string, Movement[]>();
  for (const m of movements) {
    if (!m.source_movement_id || !balances.has(m.source_movement_id)) continue;
    childrenOf.set(m.source_movement_id, [
      ...(childrenOf.get(m.source_movement_id) || []),
      m,
    ]);
  }
  const stockRows = stockAvailability(
    data.movements,
    reservedHolds(data.orders, data.products),
    record.id,
  );
  const available = stockRows.reduce((sum, row) => sum + row.available, 0);
  const reserved = stockRows.reduce((sum, row) => sum + row.reserved, 0);
  const reservations = aggregateStockReservations(
    stockRows.flatMap((row) => row.reservations),
  );
  const extraAttributes = Object.entries(record.attributes).filter(
    ([key]) =>
      key !== 'Costo' &&
      key !== 'Precio de lista' &&
      key !== 'Precio F&F' &&
      !(category?.fields.some((field) => field.name === key) ?? false),
  );
  return (
    <div className="pdp">
      <div className="pdp-actions">
        <button className="primary" type="button" onClick={onEdit}>
          <Pencil size={16} /> Editar
        </button>
        <button className="secondary" type="button" onClick={onStock}>
          Registrar stock
        </button>
        {onViewStock ? (
          <button className="secondary" type="button" onClick={onViewStock}>
            Ver / editar stock
          </button>
        ) : null}
      </div>
      <ActorNote
        partners={data.partners}
        createdBy={record.created_by}
        archivedBy={record.archived_by}
        archived={record.archived}
      />
      {isConfiguredProduct(record) ? (
        Object.values(record.pricing.photos || {}).length ? (
          <section className="form-section" style={{ borderTop: 0, marginTop: 0 }}>
            <h3>Fotos de referencia</h3>
            <div className="pdp-photos">
              {Object.entries(record.pricing.photos).map(([id, url]) => (
                <ProductPhoto key={id} name={record.name} url={url} />
              ))}
            </div>
          </section>
        ) : null
      ) : (
        <section className="form-section" style={{ borderTop: 0, marginTop: 0 }}>
          <h3>Fotos</h3>
          <div className="pdp-photos">
            {(record.photos.length ? record.photos : ['']).map((url, i) => (
              <ProductPhoto
                key={url || i}
                name={record.name}
                url={url || undefined}
              />
            ))}
          </div>
        </section>
      )}
      <section className="form-section">
        <h3>Identificación</h3>
        <div className="pdp-facts">
          <Fact
            label={isConfiguredProduct(record) ? 'Tipo' : 'SKU'}
            value={
              isConfiguredProduct(record)
                ? 'Configurable por pedido'
                : record.sku
            }
          />
          <Fact label="Categoría" value={category?.name || record.category} />
          <Fact
            label="Proveedor"
            value={supplier?.name || 'Sin proveedor'}
            pending={!supplier}
          />
          <Fact label="Stock" value={quantityLabel(available, record.unit)} />
        </div>
      </section>
      <section className="form-section">
        <h3>Precios y rentabilidad · {data.currency}</h3>
        <div className="pdp-facts">
          <Fact
            label="Costo unitario"
            value={
              costPending
                ? 'Pendiente'
                : withOriginal(
                    record.cost,
                    record.cost_original,
                    record,
                    data.currency,
                  )
            }
            pending={costPending}
          />
          <Fact
            label="Precio de lista"
            value={
              pricePending
                ? 'Pendiente'
                : withOriginal(
                    record.price,
                    record.price_original,
                    record,
                    data.currency,
                  )
            }
            pending={pricePending}
          />
          {activePriceLists(data).map((list) => {
            const exact = record.list_prices?.[list.id];
            const pending =
              list.id === 'list-friends-family' &&
              record.attributes['Precio F&F'] === 'Pendiente de definir' &&
              exact == null;
            return (
              <Fact
                key={list.id}
                label={list.name}
                value={
                  pending
                    ? 'Pendiente'
                    : formatMoney(
                        priceFromList(record.price, list, record.list_prices),
                        data.currency,
                      )
                }
                pending={pending}
              />
            );
          })}
          <Fact
            label="Ganancia de lista"
            value={
              costPending || pricePending
                ? 'Pendiente'
                : formatMoney(listProfit, data.currency)
            }
            pending={costPending || pricePending}
          />
          <Fact
            label="Margen sobre venta"
            value={
              costPending || pricePending
                ? 'Pendiente'
                : `${margin(record.price, record.cost) ?? '—'}%`
            }
            pending={costPending || pricePending}
          />
        </div>
        <p className="hint">
          El margen es ganancia ÷ precio de venta. Importes comerciales sin
          desglose de IVA.
        </p>
      </section>
      <section className="form-section">
        <h3>Características de {category?.name}</h3>
        {category?.fields.length || extraAttributes.length ? (
          <div className="pdp-facts">
            {category?.fields.map((field) => (
              <Fact
                key={field.name}
                label={field.name}
                value={record.attributes[field.name] || 'Sin definir'}
                pending={!record.attributes[field.name]}
              />
            ))}
            {extraAttributes.map(([key, value]) => (
              <Fact
                key={key}
                label={key}
                value={value}
                pending={value === 'Pendiente de definir'}
              />
            ))}
          </div>
        ) : (
          <p className="hint">
            Este producto todavía no tiene características cargadas.
          </p>
        )}
      </section>
      <section className="form-section">
        <h3>Accesorios y personalizaciones</h3>
        {record.options.length ? (
          record.options.map((o) => (
            <div className="option-row" key={o.id}>
              {o.photo && (
                <Image
                  unoptimized
                  width={46}
                  height={46}
                  src={o.photo}
                  alt={o.name}
                />
              )}
              <span>
                <b>{o.name}</b>
                <small>
                  Precio +{formatMoney(o.price, data.currency)} · costo +
                  {formatMoney(o.cost, data.currency)}
                </small>
              </span>
            </div>
          ))
        ) : (
          <p className="hint">Sin adicionales.</p>
        )}
      </section>
      <section className="form-section">
        <h3>
          Movimientos de stock · {quantityLabel(available, record.unit)}{' '}
          disponible
          {available === 1 ? '' : 's'}
          {reserved
            ? ` · ${quantityLabel(reserved, record.unit)} ${unitAgree('reservad', record.unit, reserved)}`
            : ''}
        </h3>
        {isConfiguredProduct(record) ? (
          <p className="hint">
            El stock se guarda por combinación. Ingresá unidades eligiendo las
            mismas variantes que en un pedido, sin cliente.
          </p>
        ) : isCabezadaProduct(record) ? (
          <p className="hint">
            Podés indicar si la cabezada tiene 1 o 2 riendas para separar el
            stock.
          </p>
        ) : null}
        {reservations.map((reservation) => {
          const order = data.orders.find(
            (entry) => entry.id === reservation.orderId,
          );
          const customer = order
            ? data.contacts.find((c) => c.id === order.customer_id)
            : undefined;
          const canOpen = !!order && !!onOpenOrder;
          return (
            <div
              key={`res-${reservation.orderId}`}
              className={`history-line is-reservation${canOpen ? ' clickable-row' : ''}`}
            >
              {canOpen ? (
                <button
                  type="button"
                  className="row-hit"
                  aria-label={`Ver pedido ${reservation.orderNumber}`}
                  onClick={() => order && onOpenOrder?.(order)}
                />
              ) : null}
              <div>
                Pedido {reservation.orderNumber}
                <small>
                  {[order?.status, customer?.name]
                    .filter(Boolean)
                    .join(' · ') || 'Reservado'}
                </small>
                <small>Stock reservado · no disponible para otro pedido</small>
              </div>
              <strong className="reserved">
                res. {reservation.quantity}
              </strong>
            </div>
          );
        })}
        {movements
          .filter((m) => !childrenOf.has(m.source_movement_id || ''))
          .map((m) => {
            const children = childrenOf.get(m.id) || [];
            const left = balances.get(m.id);
            return children.length || left !== undefined ? (
              <div key={m.id} className="stock-load-group">
                {movementRow(m, left)}
                {children.map((child) => movementRow(child, undefined, true))}
              </div>
            ) : (
              movementRow(m)
            );
          })}
        {!movements.length && !reservations.length ? (
          <p className="hint">Sin movimientos registrados.</p>
        ) : null}
        <ProductSupplierPayments record={record} data={data} />
      </section>
    </div>
  );
  function movementRow(m: Movement, left?: number, nested = false) {
          const kind = configuredKindOf(record);
          const cabezada = isCabezadaProduct(record)
            ? tryParseCabezadaConfig(m.config)
            : null;
          const detail =
            kind && m.config && Object.keys(m.config).length
              ? summarizeConfig(kind, m.config as ProductConfig)
              : cabezada
                ? cabezadaRiendasLabel(cabezada)
                : '';
          const itemKey = `${m.config_key || ''}\t${m.location || ''}\t${m.id}`;
          const order = m.order_id
            ? data.orders.find((entry) => entry.id === m.order_id)
            : undefined;
          const canOpen = order
            ? !!onOpenOrder
            : !!onOpenStock && m.quantity > 0 && !m.order_id;
          const paidLabel =
            m.quantity > 0 && !m.order_id
              ? m.cost_paid
                ? `Pagado · ${loadPayersLabel(data, m)}`
                : COST_PENDING
              : '';
          return (
            <div
              key={m.id}
              className={`history-line${canOpen ? ' clickable-row' : ''}${nested ? ' is-nested' : ''}`}
            >
              {canOpen ? (
                <button
                  type="button"
                  className="row-hit"
                  aria-label={
                    order
                      ? `Ver pedido ${order.number}`
                      : `Ver detalle de stock ${m.reason || 'ingreso'}`
                  }
                  onClick={() =>
                    order ? onOpenOrder?.(order) : onOpenStock?.(itemKey, m)
                  }
                />
              ) : null}
              {m.photos?.[0] ? (
                <ProductPhoto name={record.name} url={m.photos[0]} />
              ) : null}
              <div>
                {m.reason || (m.quantity > 0 ? 'Stock' : 'Devolución')}
                {!nested && (m.location || m.supplier_id || paidLabel) ? (
                  <small>
                    {metaLine([
                      m.location ? stockPlaceLabel(m.location) : '',
                      data.contacts.find((c) => c.id === m.supplier_id)?.name,
                      paidLabel,
                    ])}
                  </small>
                ) : null}
                {detail ? (
                  <small className="snapshot-copy">{detail}</small>
                ) : null}
                <small>{movementWhen(data.partners, m)}</small>
              </div>
              <strong className={m.quantity > 0 ? 'positive' : 'negative'}>
                {m.quantity > 0 ? '+' : ''}
                {m.quantity}
                {left !== undefined && left !== m.quantity ? (
                  <small className="load-left">quedan {left}</small>
                ) : null}
              </strong>
            </div>
          );
  }
}
type DraftItem = {
  key: string;
  id?: string;
  product_id: string;
  quantity: string;
  discount_mode: 'percent' | 'fixed';
  discount: string;
  price_mode: string;
  manual_price: string;
  option_ids: string[];
  attributes: Record<string, string>;
  config?: ProductConfig | CabezadaConfig;
  supplier_id?: string;
  new_supplier?: NewSupplierDraft;
  from_stock?: boolean;
  stock_qty?: number;
  location?: string;
  stock_load_id?: string;
  stock_load_ids?: string[];
  make_to_order?: boolean;
  snapshot?: Item;
};
function productFieldValues(
  product: Product | undefined,
  fields: { name: string; values: string[] }[],
) {
  if (!product) return {};
  return Object.fromEntries(
    fields
      .filter((field) => product.attributes[field.name])
      .map((field) => [field.name, product.attributes[field.name]]),
  );
}
function formatOrderDate(value: string) {
  return value ? formatDate(value) : 'Sin definir';
}

/**
 * Las listas de precios se comparten desde el sitio: www.iconicpolo.com/lista/<id>
 * trae la misma página del CRM (ver worker/index.ts del sitio).
 */
const SITIO_LISTAS = 'https://www.iconicpolo.com';

function itemDescription(
  item: Item,
  product?: Product,
  lang: 'es' | 'en' = 'es',
) {
  const name =
    lang === 'en' ? productNameEn(item.name, product) : item.name;
  const configured = product
    ? describeConfigured(product, item.selections.config, lang)
    : '';
  if (configured) {
    // Montura/rodillera already start with the product name; casco/bota/taco
    // only list attributes, so we prefix the stored item name.
    const head = configured.split('\n')[0] || configured;
    const locale = lang === 'en' ? 'en' : 'es';
    const alreadyNamed =
      !!name &&
      head
        .toLocaleLowerCase(locale)
        .startsWith(name.toLocaleLowerCase(locale));
    return alreadyNamed || !name ? configured : `${name}\n${configured}`;
  }
  const extras = item.selections.options.map((option) =>
    lang === 'en' ? productNameEn(option.name) : option.name,
  );
  const cabezada =
    product && isCabezadaProduct(product)
      ? tryParseCabezadaConfig(item.selections.config)
      : null;
  const riendas = cabezada
    ? lang === 'en'
      ? cabezada.riendas === 1
        ? '1 rein'
        : '2 reins'
      : cabezadaRiendasLabel(cabezada)
    : '';
  if (riendas)
    return extras.length
      ? [name, riendas, ...extras].join('\n')
      : `${name} · ${riendas}`;
  return extras.length ? [name, ...extras].join('\n') : name;
}

function itemPhoto(
  item: Item,
  product?: Product,
  movements: Movement[] = [],
) {
  if (!product) return undefined;
  // Carga elegida: su foto si tiene; si no, cae al default del producto.
  const loadIds = stockLoadIdsOf(item.selections);
  if (loadIds.length) {
    const loadUrl = uniquePhotoUrls(
      loadIds.flatMap((id) => {
        const movement = movements.find((entry) => entry.id === id);
        return movement?.photos || [];
      }),
    )[0];
    if (loadUrl) return loadUrl;
  } else if (item.selections.from_stock) {
    const hold = itemStockHold(item, configuredKindOf(product), {
      id: item.order_id,
      number: '',
    });
    if (hold) {
      const stockUrl = uniquePhotoUrls(
        movements
          .filter(
            (movement) =>
              movement.product_id === item.product_id &&
              movement.quantity > 0 &&
              (movement.config_key || '') === hold.configKey &&
              (movement.location || '') === hold.location,
          )
          .flatMap((movement) => movement.photos || []),
      )[0];
      if (stockUrl) return stockUrl;
    }
  }
  const kind = configuredKindOf(product);
  if (kind && item.selections.config) {
    try {
      const config = parseConfig(kind, item.selections.config);
      const design = configDesignPhoto(kind, config);
      if (design) return design;
      const url = selectedReferenceIds(kind, config)
        .map((id) => product.pricing.photos[id])
        .find(Boolean);
      if (url) return url;
    } catch {
      /* use product photo */
    }
  }
  return product.photos[0];
}

function draftPhoto(
  item: DraftItem,
  product?: Product,
  movements: Movement[] = [],
) {
  if (!product) return undefined;
  return itemPhoto(
    {
      id: item.id || item.key,
      order_id: item.snapshot?.order_id || '',
      product_id: item.product_id,
      name: item.snapshot?.name || product.name,
      sku: item.snapshot?.sku || product.sku,
      quantity: Number(item.quantity) || 1,
      discount: 0,
      unit_price: item.snapshot?.unit_price || 0,
      unit_cost: item.snapshot?.unit_cost || 0,
      total: 0,
      cost: 0,
      selections: {
        options: [],
        attributes: item.attributes,
        config: item.config,
        supplier_id: item.supplier_id,
        from_stock: item.from_stock,
        stock_qty: item.stock_qty,
        location: item.location,
      },
    },
    product,
    movements,
  );
}

export function OrderDetail({
  record,
  data,
  onPatch,
  save,
  quote = false,
  onCloseQuote,
  onOpenMovement,
}: {
  record: Order;
  data: Data;
  onPatch: (body: Record<string, unknown>) => Promise<void>;
  save: Save;
  quote?: boolean;
  onCloseQuote?: () => void;
  onOpenMovement?: (ref: MovementRef) => void;
}) {
  const [error, E] = useState('');
  const [fichaItem, setFichaItem] = useState<Item | null>(null);
  const closed = orderIsLocked(record.status);
  const units = record.items.reduce((total, item) => total + item.quantity, 0);
  const due = Math.max(0, record.total - record.paid);
  const pricing = orderPricing(record, data.products, data.price_lists || []);
  const payers = Array.from(
    new Set(
      (data.payments || [])
        .filter((payment) => payment.order_id === record.id)
        .map((payment) => payment.partner_id),
    ),
  );
  const paidPartners =
    record.paid > 0
      ? (payers.length ? payers : [record.paid_partner_id])
          .map((id) => actorName(data.partners, id))
          .filter(Boolean)
          .join(', ')
      : '';
  const costAttribution = orderCostAttributionByPartner(
    record,
    data.movements,
    data.entries || [],
    data.currency,
  );
  const costRecoveryLabel = [...costAttribution.entries()]
    .map(([partnerId, amount]) => {
      const name = actorName(data.partners, partnerId) || 'Socio';
      return `${name} ${formatMoney(amount, data.currency)}`;
    })
    .join(' · ');
  const missingProductionPayment =
    orderProductionItems(record).length > 0 &&
    !(data.entries || []).some(
      (entry) =>
        entry.concept === 'pago_proveedor' &&
        entry.order_id === record.id &&
        !entry.stock_movement_id,
    );
  if (fichaItem) {
    const product = data.products.find((p) => p.id === fichaItem.product_id);
    const supplier = data.contacts.find(
      (c) => c.id === fichaItem.selections.supplier_id,
    );
    const customer = data.contacts.find((c) => c.id === record.customer_id);
    return (
      <FichaView
        ficha={buildFicha({
          order: record,
          item: fichaItem,
          product,
          supplier,
          customer,
          photo: itemPhoto(fichaItem, product, data.movements),
        })}
        onBack={() => setFichaItem(null)}
      />
    );
  }
  if (quote) {
    const customer = data.contacts.find((c) => c.id === record.customer_id);
    return (
      <CotizacionFichaView
        quote={buildCotizacionData({
          order: record,
          customerName: customer?.name || '',
          pricing,
          lines: record.items.map((item) => {
            const product = data.products.find(
              (p) => p.id === item.product_id,
            );
            const photo = itemPhoto(item, product, data.movements);
            return {
              id: item.id,
              title: itemDescription(item, product, 'es'),
              quantity: item.quantity,
              unitPrice: pricing.listUnits[record.items.indexOf(item)],
              total:
                pricing.listUnits[record.items.indexOf(item)] * item.quantity,
              discount: item.discount,
              saleMode: item.selections.sale_mode,
              photo,
              detail: buildFichaProductDetail({
                item,
                product,
                photo,
                lang: 'es',
              }),
            };
          }),
        })}
        linesForLang={(lang) =>
          record.items.map((item) => {
            const product = data.products.find(
              (p) => p.id === item.product_id,
            );
            const photo = itemPhoto(item, product, data.movements);
            return {
              id: item.id,
              title: itemDescription(item, product, lang),
              quantity: item.quantity,
              unitPrice: pricing.listUnits[record.items.indexOf(item)],
              total:
                pricing.listUnits[record.items.indexOf(item)] * item.quantity,
              discount: item.discount,
              saleMode: item.selections.sale_mode,
              photo,
              detail: buildFichaProductDetail({
                item,
                product,
                photo,
                lang,
              }),
            };
          })
        }
        shippingCarrier={
          record.shipping_carrier === 'FedEx' ||
          record.shipping_carrier === 'DHL'
            ? record.shipping_carrier
            : ''
        }
        shippingAmount={record.shipping_amount || 0}
        onShippingChange={(body) => onPatch(body)}
        onBack={() => onCloseQuote?.()}
      />
    );
  }
  return (
    <div className="pdp">
      <ErrorBox message={error} />
      {record.status === 'cotización' ? (
        <p className="hint">
          Esta cotización no reserva stock ni entra en el estado de cuenta.
          Cuando el cliente confirme, pasala a Nuevo.
        </p>
      ) : null}
      {closed ? (
        <p className="hint">
          {record.status === 'entregado'
            ? 'El pedido está entregado y el stock reservado ya se descontó. Reabrí para modificarlo y devolver las unidades.'
            : 'El pedido está cerrado. El stock sigue reservado hasta que se entregue. Reabrí para modificarlo.'}
        </p>
      ) : null}
      <section className="form-section" style={{ borderTop: 0, marginTop: 0 }}>
        <article className="record-card order-detail-card">
          <div className="record-card-top">
            <div className="record-card-id">
              <span className="order-detail-number">
                Pedido Nro: {record.number}
              </span>
              <time className="order-detail-date" dateTime={record.date}>
                {formatOrderDate(record.date)}
              </time>
            </div>
          </div>
          <div className="record-card-status">
            <StatusMenu
              value={record.status}
              title="Estado del pedido"
              description="Las cotizaciones no reservan stock ni entran en cuenta. Cuando el cliente confirme, pasala a Nuevo. El stock reservado se descuenta cuando el pedido está entregado."
              options={[...ORDER_STATUSES]}
              onPick={(status) => onPatch({ status })}
            />
            {orderIsSponsor(record) ? (
              <span className="sponsor-badge">Sponsoreo</span>
            ) : null}
            {orderIsSponsor(record) && !orderIsQuote(record.status) ? (
              <OrderDeliveryMenu
                delivery={record.delivery}
                status={record.status}
                onChange={(delivery) => onPatch({ delivery })}
              />
            ) : null}
            {!orderIsSponsor(record) && !orderIsQuote(record.status) ? (
              <>
                <OrderPayMenu
                  order={record}
                  partners={data.partners}
                  onChange={(pay, paid, paid_partner_id, cost_partner_id) =>
                    onPatch({
                      pay,
                      paid,
                      paid_partner_id,
                      cost_partner_id,
                    })
                  }
                />
                <OrderDeliveryMenu
                  delivery={record.delivery}
                  status={record.status}
                  onChange={(delivery) => onPatch({ delivery })}
                />
                <StatusMenu
                  value={record.invoice ? 'factura emitida' : 'sin factura'}
                  title="Facturación"
                  description="Marcá si este pedido ya tiene factura."
                  options={['sin factura', 'factura emitida']}
                  onPick={(value) =>
                    onPatch({ invoice: value === 'factura emitida' ? 1 : 0 })
                  }
                />
              </>
            ) : null}
          </div>
          <ActorNote
            partners={data.partners}
            createdBy={record.created_by}
            archivedBy={record.archived_by}
            archived={record.archived}
            deletedBy={record.deleted_by}
            deleted={record.deleted}
          />
          <dl className="record-card-facts">
            <div>
              <dt>Productos</dt>
              <dd>{units === 1 ? '1 ud.' : `${units} uds.`}</dd>
            </div>
            <div>
              <dt>{orderIsSponsor(record) ? 'Inversión' : 'Total'}</dt>
              <dd className="amount">
                {formatMoney(
                  orderIsSponsor(record) ? record.cost : record.total,
                  data.currency,
                )}
              </dd>
            </div>
            {record.shipping_carrier ? (
              <div>
                <dt>Envío · {record.shipping_carrier}</dt>
                <dd className="amount">
                  {formatMoney(record.shipping_amount || 0, data.currency)}
                </dd>
              </div>
            ) : null}
            {!orderIsSponsor(record) && !orderIsQuote(record.status) ? (
              <>
                <div>
                  <dt>Cobrado</dt>
                  <dd className="amount">
                    {formatMoney(record.paid, data.currency)}
                  </dd>
                </div>
                <div>
                  <dt>Cobró</dt>
                  <dd>
                    {paidPartners || (record.paid > 0 ? 'Sin socio' : '—')}
                  </dd>
                </div>
                <div>
                  <dt>Recupera costo</dt>
                  <dd>
                    {costRecoveryLabel ||
                      (record.cost > 0
                        ? missingProductionPayment
                          ? 'Falta pago a proveedor'
                          : 'Sin definir'
                        : '—')}
                  </dd>
                </div>
                <div>
                  <dt>Saldo</dt>
                  <dd className={`amount${due > 0 ? ' money-neg' : ''}`}>
                    {formatMoney(due, data.currency)}
                  </dd>
                </div>
              </>
            ) : null}
          </dl>
        </article>
      </section>
      <section className="form-section">
        <div className="section-heading">
          <h3>Productos</h3>
          <span>
            {record.items.length}{' '}
            {record.items.length === 1 ? 'ítem' : 'ítems'}
          </span>
        </div>
        {record.items.length ? (
          record.items.map((item) => {
            const product = data.products.find((p) => p.id === item.product_id);
            const supplier = data.contacts.find(
              (c) => c.id === item.selections.supplier_id,
            );
            return (
              <div className="stock-item" key={item.id}>
                <div className="stock-item-copy">
                  <div className="stock-item-photo">
                    <ProductPhoto
                      name={item.name}
                      url={itemPhoto(item, product, data.movements)}
                    />
                    <span className="stock-item-qty">{item.quantity}</span>
                  </div>
                  <div>
                    <div className="stock-item-heading">
                      <b>{itemDescription(item, product)}</b>
                      {item.selections.sale_mode === 'fixed' ? (
                        <span className="discount-badge">precio especial</span>
                      ) : item.discount > 0 ? (
                        <span className="discount-badge">
                          {`${(item.discount / 100).toLocaleString('es-AR')}% dto.`}
                        </span>
                      ) : null}
                    </div>
                    <small>
                      {[
                        supplier?.name,
                        item.selections.from_stock ? 'De stock' : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                    {(() => {
                      const delivered = data.movements.filter(
                        (m) =>
                          m.order_id === record.id &&
                          m.product_id === item.product_id &&
                          m.quantity < 0 &&
                          m.source_movement_id,
                      );
                      const loadIds = delivered.length
                        ? [
                            ...new Set(
                              delivered
                                .map((m) => m.source_movement_id!)
                                .filter(Boolean),
                            ),
                          ]
                        : stockLoadIdsOf(item.selections);
                      const loads = loadIds
                        .map((id) => data.movements.find((m) => m.id === id))
                        .filter(Boolean) as Movement[];
                      const kind = product ? configuredKindOf(product) : null;
                      const usesStock = !kind || !!item.selections.from_stock;
                      if (item.selections.make_to_order)
                        return <small>Se mandan a hacer</small>;
                      if (loads.length)
                        return (
                          <small>
                            {delivered.length ? 'Salió de' : 'Sale de'}{' '}
                            {loads
                              .map((load) =>
                                [
                                  stockPlaceLabel(load.location),
                                  data.contacts.find(
                                    (c) => c.id === load.supplier_id,
                                  )?.name,
                                  loadDate(data, load.id),
                                ]
                                  .filter(Boolean)
                                  .join(' · '),
                              )
                              .join(' · + · ')}
                          </small>
                        );
                      return usesStock &&
                        !orderIsDelivered(record.status) &&
                        !orderIsQuote(record.status) &&
                        !orderIsSponsor(record) ? (
                        <small className="pending-text">
                          Falta elegir de qué stock sale
                        </small>
                      ) : null;
                    })()}
                    <button
                      type="button"
                      className="ghost ficha-open"
                      onClick={() => setFichaItem(item)}
                    >
                      <FileText size={14} />
                      Ficha técnica
                    </button>
                  </div>
                </div>
                {orderIsSponsor(record) ? (
                  <div className="stock-item-side order-detail-money">
                    <strong>{formatMoney(item.cost, data.currency)}</strong>
                    <small>
                      Costo {formatMoney(item.unit_cost, data.currency)}
                      {lineQuantity(item.quantity, product?.unit)}
                    </small>
                  </div>
                ) : (
                <div className="stock-item-side order-detail-money">
                  <strong>
                    {formatMoney(
                      pricing.listUnits[record.items.indexOf(item)] *
                        item.quantity,
                      data.currency,
                    )}
                  </strong>
                  <small>
                    {formatMoney(
                      pricing.listUnits[record.items.indexOf(item)],
                      data.currency,
                    )}
                    {lineQuantity(item.quantity, product?.unit)}
                  </small>
                </div>
                )}
              </div>
            );
          })
        ) : (
          <p className="hint">Este pedido no tiene productos.</p>
        )}
      </section>
      <section className="form-section">
        <h3>Totales · {data.currency}</h3>
        <div className="order-detail-totals">
          {orderIsSponsor(record) ? (
            <div className="order-detail-totals-row">
              <Fact
                label="Inversión en sponsoreo"
                value={formatMoney(record.cost, data.currency)}
              />
            </div>
          ) : (
            <>
            {pricing.lists.length || pricing.other || pricing.voucher ? (
              <ul className="order-price-breakdown">
                <li>
                  <span>Subtotal a precio de lista</span>
                  <b>{formatMoney(pricing.subtotal, data.currency)}</b>
                </li>
                {pricing.lists.map((list) => (
                  <li key={list.id} className="discount-line">
                    <span>
                      Descuento lista {list.name}
                      {list.discount ? ` · ${percentLabel(list.discount)}` : ''}
                    </span>
                    <b>−{formatMoney(list.amount, data.currency)}</b>
                  </li>
                ))}
                {pricing.other ? (
                  <li className="discount-line">
                    <span>
                      {pricing.other > 0
                        ? 'Otros descuentos por ítem'
                        : 'Ajustes por ítem'}
                    </span>
                    <b>
                      {pricing.other > 0 ? '−' : '+'}
                      {formatMoney(Math.abs(pricing.other), data.currency)}
                    </b>
                  </li>
                ) : null}
                {pricing.voucher ? (
                  <li className="discount-line">
                    <span>
                      Voucher {record.voucher_code}
                      {record.voucher_discount
                        ? ` · ${percentLabel(record.voucher_discount)}`
                        : ''}
                    </span>
                    <b>−{formatMoney(pricing.voucher, data.currency)}</b>
                  </li>
                ) : null}
              </ul>
            ) : null}
            <div className="order-detail-totals-row three">
              <Fact
                label="Total"
                value={formatMoney(record.total, data.currency)}
              />
              <Fact
                label="Costo"
                value={formatMoney(record.cost, data.currency)}
              />
              <Fact
                label="Ganancia"
                value={formatMoney(record.total - record.cost, data.currency)}
              />
            </div>
            </>
          )}
        </div>
      </section>
      {!orderIsQuote(record.status) ? (
        <OrderMovements
          order={record}
          data={data}
          save={save}
          onOpenMovement={onOpenMovement}
        />
      ) : null}
      {record.notes.trim() ? (
        <section className="form-section">
          <h3>Notas</h3>
          <p className="order-detail-notes">{record.notes}</p>
        </section>
      ) : null}
    </div>
  );
}

function OrderMovements({
  order,
  data,
  save,
  onOpenMovement,
}: {
  order: Order;
  data: Data;
  save: Save;
  onOpenMovement?: (ref: MovementRef) => void;
}) {
  const partners = data.partners.filter((partner) => !partner.archived);
  const suppliersFromOrder = Array.from(
    new Set(
      order.items
        .map((item) => item.selections.supplier_id)
        .filter((id): id is string => !!id),
    ),
  );
  const allSuppliers = data.contacts.filter(
    (contact) => contact.kind === 'supplier' && !contact.archived,
  );
  const suppliers = allSuppliers.filter(
    (supplier) =>
      !suppliersFromOrder.length || suppliersFromOrder.includes(supplier.id),
  );
  const supplierChoices = suppliers.length ? suppliers : allSuppliers;
  const entries = (data.entries || []).filter(
    (entry) => entry.order_id === order.id,
  );
  const sponsor = orderIsSponsor(order);
  const due = Math.max(0, order.total - order.paid);
  const partnerName = (id?: string) =>
    data.partners.find((partner) => partner.id === id)?.name || '';
  const payments = (data.payments || []).filter(
    (payment) => payment.order_id === order.id,
  );
  const [charge, setCharge] = useState({
    open: false,
    busy: false,
    error: '',
    amount: '',
    partner_id: '',
    date: today(),
  });
  const [removing, setRemoving] = useState('');
  const [removeError, setRemoveError] = useState('');
  function openCharge() {
    setCharge({
      open: true,
      busy: false,
      error: '',
      amount: decimal(due),
      partner_id: order.paid_partner_id || partners[0]?.id || '',
      date: today(),
    });
  }
  async function removePayment(id: string) {
    setRemoveError('');
    try {
      await save({ action: 'order_payment_delete', id });
      setRemoving('');
    } catch (err) {
      setRemoveError((err as Error).message);
    }
  }
  async function submitCharge() {
    try {
      const amount = parseDecimal(charge.amount);
      if (amount <= 0) throw new Error('El cobro tiene que ser mayor a 0.');
      if (amount > due)
        throw new Error(
          `El cobro no puede superar el saldo (${formatMoney(due, data.currency)}).`,
        );
      if (!charge.partner_id) throw new Error('Elegí qué socio recibió el cobro.');
      setCharge({ ...charge, busy: true, error: '' });
      await save({
        action: 'order_payment',
        order_id: order.id,
        amount,
        partner_id: charge.partner_id,
        date: charge.date,
      });
      setCharge((prev) => ({ ...prev, open: false, busy: false }));
    } catch (err) {
      setCharge((prev) => ({
        ...prev,
        busy: false,
        error: (err as Error).message,
      }));
    }
  }
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const productionItems = orderProductionItems(order);
  const [form, setForm] = useState({
    partner_id: partners[0]?.id || '',
    supplier_id: supplierChoices[0]?.id || '',
    detail: '',
    receipt: '',
    amount: '',
    currency: data.currency === 'ARS' ? 'ARS' : 'USD',
    fx_rate: '',
    date: today(),
    order_item_ids: [] as string[],
  });
  const fxPreview = previewFx(form.currency, form.amount, form.fx_rate);
  function openForm() {
    setError('');
    const defaultIds = productionItems.map((item) => item.id);
    const defaultCost = productionItems.reduce((sum, item) => sum + item.cost, 0);
    setForm({
      partner_id: partners[0]?.id || '',
      supplier_id: supplierChoices[0]?.id || '',
      detail: productionItems.map((item) => item.name).join(' · '),
      receipt: '',
      amount: defaultCost ? decimal(defaultCost) : '',
      currency:
        order.currency === 'ARS' || order.currency === 'USD'
          ? order.currency
          : data.currency === 'ARS'
            ? 'ARS'
            : 'USD',
      fx_rate: '',
      date: today(),
      order_item_ids: defaultIds,
    });
    setOpen(true);
  }
  return (
    <section className="form-section">
      <div className="section-heading order-movements-heading">
        <h3>Movimientos</h3>
        <div className="order-movements-actions">
          <button
            type="button"
            className="secondary"
            disabled={!partners.length || !supplierChoices.length}
            onClick={openForm}
          >
            <Plus size={15} /> Nuevo pago a proveedor
          </button>
          {!sponsor ? (
            <button
              type="button"
              className="secondary"
              disabled={!partners.length || due <= 0}
              title={due <= 0 ? 'El pedido ya está cobrado.' : undefined}
              onClick={openCharge}
            >
              <Plus size={15} /> Nuevo cobro al cliente
            </button>
          ) : null}
        </div>
      </div>
      {!partners.length ? (
        <p className="hint">
          Agregá un socio en Configuración para registrar movimientos.
        </p>
      ) : null}
      {(!sponsor && order.paid > 0) || (sponsor && order.cost > 0) || entries.length ? (
        <ul className="order-supplier-payments">
          {[
            ...(!sponsor && order.paid > 0 && !payments.length
              ? [
                  {
                    date: order.date,
                    node: (
            <li
              key="legacy-paid"
              className={onOpenMovement ? 'clickable-row' : undefined}
              onClick={
                onOpenMovement
                  ? () =>
                      onOpenMovement({
                        source: 'payment',
                        order_id: order.id,
                      })
                  : undefined
              }
            >
              <div className="order-supplier-payment-top">
                <b>Cobro al cliente</b>
                <span>{formatMoney(order.paid, data.currency)}</span>
              </div>
              <small>
                {partnerName(order.paid_partner_id)
                  ? `Cobró ${partnerName(order.paid_partner_id)}`
                  : 'Sin socio'}
              </small>
            </li>
                    ),
                  },
                ]
              : []),
            ...(!sponsor
            ? payments.map((payment) => ({
                date: payment.date,
                created_at: payment.created_at,
                node: (
                <li
                  key={payment.id}
                  className={onOpenMovement ? 'clickable-row' : undefined}
                  onClick={
                    onOpenMovement
                      ? () =>
                          onOpenMovement({
                            source: 'payment',
                            id: payment.id,
                            order_id: order.id,
                          })
                      : undefined
                  }
                >
                  <div className="order-supplier-payment-top">
                    <b>Cobro al cliente</b>
                    <span className="order-payment-amount">
                      {formatMoney(payment.amount, data.currency)}
                      {removing === payment.id ? (
                        <span className="order-payment-confirm">
                          <button
                            type="button"
                            className="ghost danger"
                            onClick={(e) => {
                              e.stopPropagation();
                              void removePayment(payment.id);
                            }}
                          >
                            Borrar
                          </button>
                          <button
                            type="button"
                            className="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRemoving('');
                              setRemoveError('');
                            }}
                          >
                            No
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="ghost icon-button"
                          aria-label="Borrar cobro"
                          title="Borrar cobro"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRemoving(payment.id);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </span>
                  </div>
                  <small>
                    {[
                      formatDate(payment.date),
                      partnerName(payment.partner_id)
                        ? `Cobró ${partnerName(payment.partner_id)}`
                        : 'Sin socio',
                      partnerName(payment.created_by) &&
                      payment.created_by !== payment.partner_id
                        ? `Registró ${partnerName(payment.created_by)}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </li>
                ),
              }))
            : []),
            ...(sponsor && order.cost > 0
              ? [
                  {
                    date: order.date,
                    node: (
            <li
              key="sponsor-cost"
              className={onOpenMovement ? 'clickable-row' : undefined}
              onClick={
                onOpenMovement
                  ? () =>
                      onOpenMovement({
                        source: 'sponsoreo',
                        order_id: order.id,
                      })
                  : undefined
              }
            >
              <div className="order-supplier-payment-top">
                <b>Inversión en sponsoreo</b>
                <span className="money-neg">
                  {formatMoney(order.cost, data.currency)}
                </span>
              </div>
              <small>
                {[
                  formatDate(order.date),
                  partnerName(order.created_by)
                    ? `Registró ${partnerName(order.created_by)}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </li>
                    ),
                  },
                ]
              : []),
            ...entries.map((entry) => {
            const supplier = data.contacts.find(
              (contact) => contact.id === entry.supplier_id,
            );
            return {
              date: entry.date,
              created_at: entry.created_at,
              node: (
              <li
                key={entry.id}
                className={onOpenMovement ? 'clickable-row' : undefined}
                onClick={
                  onOpenMovement
                    ? () =>
                        onOpenMovement({
                          source: 'entry',
                          id: entry.id,
                          order_id: order.id,
                        })
                    : undefined
                }
              >
                <div className="order-supplier-payment-top">
                  <b>
                    {conceptLabel(entry.concept, entry.detail, supplier?.name)}
                  </b>
                  <span className="money-neg">
                    {formatMoney(entry.amount, entry.currency)}
                  </span>
                </div>
                <small>
                  {formatDate(entry.date)}
                  {partnerName(entry.partner_id)
                    ? ` · Pagó ${partnerName(entry.partner_id)}`
                    : ''}
                  {(entry.order_item_ids || []).length
                    ? ` · ${order.items
                        .filter((item) =>
                          (entry.order_item_ids || []).includes(item.id),
                        )
                        .map((item) => item.name)
                        .join(' · ')}`
                    : ''}
                  {entryFxNote(entry) ? ` · ${entryFxNote(entry)}` : ''}
                  {entry.receipt ? ' · factura' : ''}
                </small>
              </li>
              ),
            };
          }),
          ]
            .sort(newestFirst)
            .map((item) => item.node)}
        </ul>
      ) : null}
      {removeError ? <p className="pending-text">{removeError}</p> : null}
      {!sponsor && order.paid > 0 ? (
        <p className="order-payments-summary">
          {[
            `Cobrado ${formatMoney(order.paid, data.currency)}`,
            due > 0
              ? `Saldo ${formatMoney(due, data.currency)}`
              : 'Pagado completo',
            (() => {
              const attribution = orderCostAttributionByPartner(
                order,
                data.movements,
                data.entries || [],
                data.currency,
              );
              if (!attribution.size) return '';
              return `Recupera ${[...attribution.entries()]
                .map(
                  ([id, amount]) =>
                    `${partnerName(id) || 'Socio'} ${formatMoney(amount, data.currency)}`,
                )
                .join(' · ')}`;
            })(),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : null}
      {(!sponsor && order.paid > 0) ||
      (sponsor && order.cost > 0) ||
      entries.length ? null : partners.length ? (
        <p className="hint">
          Todavía no hay movimientos vinculados a este pedido. Podés cargarlos
          acá o desde Estado de cuenta → Movimientos.
        </p>
      ) : null}
      <Dialog
        open={charge.open}
        onOpenChange={(next) =>
          setCharge((prev) => ({ ...prev, open: next, error: '' }))
        }
      >
        <DialogContent className="crm-dialog crm-dialog-movement max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          <DialogHeader>
            <DialogTitle>Cobro al cliente</DialogTitle>
            <DialogDescription>
              Se suma a lo cobrado de {order.number}. Cobrado{' '}
              {formatMoney(order.paid, data.currency)} · saldo{' '}
              {formatMoney(due, data.currency)}.
            </DialogDescription>
          </DialogHeader>
          <ErrorBox message={charge.error} />
          <form
            className="cashout-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submitCharge();
            }}
          >
            <div className="form-grid">
              <Field label={`Monto · ${data.currency} *`} wide>
                <input
                  inputMode="decimal"
                  required
                  value={charge.amount}
                  onChange={(e) =>
                    setCharge({ ...charge, amount: e.target.value })
                  }
                />
              </Field>
              <Field label="Socio que recibió el cobro *" wide>
                <Pick
                  label="Socio que recibió el cobro"
                  value={charge.partner_id}
                  onChange={(value) =>
                    setCharge({ ...charge, partner_id: value })
                  }
                  options={partners.map((partner) => ({
                    value: partner.id,
                    label: partner.name,
                  }))}
                />
              </Field>
              <Field label="Fecha *" wide>
                <DateCalendar
                  label="Fecha"
                  value={charge.date}
                  onChange={(value) => setCharge({ ...charge, date: value })}
                />
              </Field>
            </div>
            <button className="primary" disabled={charge.busy}>
              {charge.busy ? 'Guardando…' : 'Cargar cobro'}
            </button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setError('');
        }}
      >
        <DialogContent className="crm-dialog crm-dialog-movement max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          <DialogHeader>
            <DialogTitle>Pago a proveedor</DialogTitle>
            <DialogDescription>
              Queda vinculado a {order.number} y aparece en los movimientos del
              estado de cuenta.
            </DialogDescription>
          </DialogHeader>
          <ErrorBox message={error} />
          <form
            className="cashout-form"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                if (!form.supplier_id)
                  throw new Error('Elegí el proveedor.');
                if (!form.partner_id)
                  throw new Error('Elegí quién pagó.');
                if (
                  productionItems.length &&
                  !form.order_item_ids.length
                )
                  throw new Error(
                    'Elegí qué productos a medida del pedido estás pagando.',
                  );
                const amount = parseDecimal(form.amount);
                const fxRate = parseDecimal(form.fx_rate);
                if (!fxRate)
                  throw new Error('Tipo de cambio: debe ser mayor a cero.');
                setBusy(true);
                setError('');
                void save({
                  action: 'account_entry',
                  concept: 'pago_proveedor',
                  detail: form.detail,
                  partner_id: form.partner_id,
                  supplier_id: form.supplier_id,
                  order_id: order.id,
                  order_item_ids: form.order_item_ids,
                  receipt: form.receipt,
                  amount,
                  currency: form.currency,
                  fx_rate: fxRate,
                  date: form.date,
                })
                  .then(() => setOpen(false))
                  .catch((err) => setError((err as Error).message))
                  .finally(() => setBusy(false));
              } catch (err) {
                setError((err as Error).message);
              }
            }}
          >
            <div className="form-grid">
              <Field label="Pagado por *">
                <Pick
                  label="Pagado por"
                  value={form.partner_id}
                  onChange={(value) => setForm({ ...form, partner_id: value })}
                  options={partners.map((partner) => ({
                    value: partner.id,
                    label: partner.name,
                  }))}
                />
              </Field>
              <Field label="Proveedor *" wide>
                <Pick
                  label="Proveedor"
                  value={form.supplier_id}
                  onChange={(value) =>
                    setForm({ ...form, supplier_id: value })
                  }
                  options={supplierChoices.map((supplier) => ({
                    value: supplier.id,
                    label: supplier.name,
                  }))}
                />
              </Field>
              <Field label="Productos a medida *" wide>
                <OrderProductionItemPicker
                  order={order}
                  selectedIds={form.order_item_ids}
                  currency={form.currency}
                  onChange={(ids, selectedCost) => {
                    const names = productionItems
                      .filter((item) => ids.includes(item.id))
                      .map((item) => item.name);
                    setForm({
                      ...form,
                      order_item_ids: ids,
                      amount: selectedCost ? decimal(selectedCost) : form.amount,
                      detail: names.length
                        ? names.join(' · ')
                        : form.detail,
                    });
                  }}
                />
              </Field>
              <Field label="Concepto del gasto" wide>
                <input
                  value={form.detail}
                  onChange={(e) =>
                    setForm({ ...form, detail: e.target.value })
                  }
                />
              </Field>
              <Field label="Factura o recibo" wide>
                <Photos
                  value={form.receipt ? [form.receipt] : []}
                  onChange={(urls) =>
                    setForm({ ...form, receipt: urls[0] || '' })
                  }
                  onError={setError}
                  onBusy={setBusy}
                  max={1}
                  camera
                />
              </Field>
              <Field label="Monto *" wide>
                <div className="amount-currency">
                  <Pick
                    label="Moneda"
                    value={form.currency}
                    onChange={(value) =>
                      setForm({ ...form, currency: value })
                    }
                    options={[
                      { value: 'ARS', label: 'Pesos' },
                      { value: 'USD', label: 'Dólares' },
                    ]}
                  />
                  <input
                    inputMode="decimal"
                    required
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                  />
                </div>
              </Field>
              <Field label="Tipo de cambio *" wide>
                <input
                  inputMode="decimal"
                  required
                  placeholder="Pesos por dólar"
                  value={form.fx_rate}
                  onChange={(e) =>
                    setForm({ ...form, fx_rate: e.target.value })
                  }
                />
              </Field>
              <p className="entry-fx-preview">
                {fxPreview
                  ? `Equivale a ${formatMoney(fxPreview.amount, fxPreview.currency)}`
                  : `Ingresá el monto y el tipo de cambio para ver el equivalente en ${form.currency === 'USD' ? 'pesos' : 'dólares'}.`}
              </p>
              <Field label="Fecha *" wide>
                <DateCalendar
                  label="Fecha"
                  value={form.date}
                  onChange={(value) => setForm({ ...form, date: value })}
                />
              </Field>
            </div>
            <button className="primary" disabled={busy}>
              {busy ? 'Guardando…' : 'Cargar pago'}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/**
 * Las piezas de una solicitud del sitio, como líneas del pedido nuevo.
 *
 * Se descarta la pieza cuya plantilla no esté en el catálogo (el CRM las crea
 * en el primer guardado): mejor una línea de menos y un aviso que una línea
 * roto que no se puede arreglar desde el formulario.
 */
function prefillDraftItems(
  prefill: OrderPrefill | undefined,
  data: Data,
): DraftItem[] {
  if (!prefill) return [];
  const lines: DraftItem[] = [];
  for (const item of prefill.items) {
    const product = data.products.find((p) => p.id === item.product_id);
    if (!product) continue;
    const fields =
      data.categories.find((c) => c.id === product.category)?.fields || [];
    lines.push({
      key: crypto.randomUUID(),
      product_id: product.id,
      quantity: '1',
      discount_mode: 'percent',
      discount: '0.00',
      price_mode: 'list',
      manual_price: '0.00',
      option_ids: [],
      attributes: productFieldValues(product, fields),
      config: item.config,
      supplier_id: product.supplier_id || '',
    });
  }
  return lines;
}

export function OrderForm({
  record,
  data,
  save,
  onCancel,
  onConfigDirtyChange,
  prefill,
}: {
  record?: Order;
  data: Data;
  save: Save;
  onCancel?: () => void;
  onConfigDirtyChange?: (dirty: boolean) => void;
  /**
   * Borrador traído de una solicitud del sitio. Al crear carga el cliente, las
   * notas y la configuración del casco, y nada más: los precios, la cantidad y
   * lo que no se pudo traducir los completa el taller. Con `record` ("Agregar a
   * otro pedido") suma las piezas y las notas al pedido y no toca el cliente.
   */
  prefill?: OrderPrefill;
}) {
  const [f, set] = useState({
    kind: (record?.kind || 'venta') as OrderKind,
    customer_id:
      record?.customer_id ||
      (prefill ? prefill.customer_id || NEW_CUSTOMER : ''),
    date: record?.date || today(),
    delivery: record?.delivery || '',
    status: record?.status || 'nuevo',
    paid: decimal(record?.paid || 0),
    paid_partner_id: record?.paid_partner_id || '',
    invoice: !!record?.invoice,
    notes: record
      ? prefill
        ? appendSolicitudNotes(record.notes, prefill.notes)
        : record.notes
      : prefill?.notes || '',
    shipping_carrier: record?.shipping_carrier || '',
    shipping_amount: decimal(record?.shipping_amount || 0),
    price_list_id: record?.price_list_id || '',
    voucher_id: record?.voucher_id || prefill?.voucher_id || '',
  });
  const activePartners = data.partners.filter((partner) => !partner.archived);
  const orderPriceLists = activePriceLists(data);
  /** País y club vienen de la solicitud del sitio y van a la ficha del cliente. */
  const [newCustomer, setNewCustomer] = useState(
    prefill && !prefill.customer_id
      ? {
          ...prefill.customer,
          country: prefill.customer.country || '',
          club: prefill.customer.club || '',
        }
      : { name: '', phone: '', email: '', address: '', country: '', club: '', notes: '' },
  );
  const [items, I] = useState<DraftItem[]>(() => {
    const existing: DraftItem[] | undefined = record?.items.map((i): DraftItem => {
      const product = data.products.find((p) => p.id === i.product_id);
      const kind = product ? configuredKindOf(product) : null;
      let config: ProductConfig | CabezadaConfig | undefined = i.selections
        .config as ProductConfig | undefined;
      if (kind && i.selections.config) {
        try {
          config = parseConfig(kind, i.selections.config);
        } catch {
          /* keep stored config */
        }
      } else if (product && isCabezadaProduct(product) && i.selections.config) {
        config = tryParseCabezadaConfig(i.selections.config) || undefined;
      }
      return {
        key: i.id,
        id: i.id,
        product_id: i.product_id,
        quantity: String(i.quantity),
        discount_mode:
          i.selections.sale_mode === 'fixed' ? 'fixed' : 'percent',
        discount:
          i.selections.sale_mode === 'fixed'
            ? decimal(i.unit_price)
            : decimal(i.discount),
        price_mode: i.selections.price_list_id || 'list',
        manual_price: '0.00',
        option_ids: i.selections.options.map((o) => o.id),
        attributes: i.selections.attributes,
        config,
        supplier_id:
          i.selections.supplier_id ||
          product?.supplier_id ||
          undefined,
        from_stock: !!i.selections.from_stock,
        stock_qty: i.selections.stock_qty,
        location: i.selections.location,
        stock_load_id: i.selections.stock_load_id,
        stock_load_ids: stockLoadIdsOf(i.selections),
        make_to_order: !!i.selections.make_to_order,
        snapshot: i,
      };
    });
    if (!existing) return prefillDraftItems(prefill, data);
    return record && prefill
      ? [...existing, ...prefillDraftItems(prefill, data)]
      : existing;
  });
  /** Piezas de la solicitud que entraron al formulario (al crear o al sumar). */
  const [prefillLoaded] = useState(() =>
    prefill ? prefillDraftItems(prefill, data).length : 0,
  );
  const [busy, B] = useState(false);
  const [error, E] = useState('');
  const [picking, setPicking] = useState<null | 'new' | string>(null);
  /** Ítems plegados (por key) y el que se está por quitar. */
  const [folded, setFolded] = useState<Set<string>>(() => new Set());
  const [removing, setRemoving] = useState<{ key: string; name: string } | null>(null);
  const closed = orderIsLocked(record?.status || '');
  const sponsor = f.kind === 'sponsoreo';
  const configBaselines = useRef<Record<string, string>>({});
  useEffect(() => {
    let dirty = false;
    for (const item of items) {
      const snap = snapshotConfig(item.config);
      if (!(item.key in configBaselines.current)) {
        configBaselines.current[item.key] = snap;
      } else if (snap !== configBaselines.current[item.key]) {
        dirty = true;
      }
    }
    onConfigDirtyChange?.(dirty);
  }, [items, onConfigDirtyChange]);
  function update(key: string, change: Partial<DraftItem>) {
    I(items.map((i) => (i.key === key ? { ...i, ...change } : i)));
  }
  function draftHolds(exceptKey?: string): StockHold[] {
    const holds: StockHold[] = [];
    for (const item of items) {
      if (exceptKey && item.key === exceptKey) continue;
      const product = data.products.find((p) => p.id === item.product_id);
      const hold = itemStockHold(
        {
          product_id: item.product_id,
          quantity: Number(item.quantity) || 0,
          selections: {
            from_stock: item.from_stock,
            config: item.config,
            location: item.location,
            stock_load_id: item.stock_load_id,
            stock_load_ids: item.stock_load_ids,
            make_to_order: item.make_to_order,
          },
        },
        product ? configuredKindOf(product) : null,
        { id: record?.id || 'draft', number: record?.number || 'borrador' },
      );
      if (hold) holds.push(hold);
    }
    return holds;
  }
  /** Cargas de las que puede salir el ítem; null si no usa stock del depósito. */
  function loadChoices(item: DraftItem, product?: Product) {
    if (!product) return null;
    const kind = configuredKindOf(product);
    if (kind && !item.from_stock) return null;
    // null = todavía no hay combinación (p. ej. cabezada sin riendas): mostrar todas.
    let key: string | null = '';
    try {
      if (kind && item.config)
        key = stockKey(kind, parseConfig(kind, item.config));
      else if (isCabezadaProduct(product)) {
        const riendas = tryParseCabezadaConfig(item.config);
        key = riendas ? cabezadaStockKey(riendas) : null;
      }
    } catch {
      key = isCabezadaProduct(product) || kind ? null : '';
    }
    return stockLoadRows(
      data.movements,
      [
        ...reservedHolds(data.orders, data.products, record?.id),
        ...draftHolds(item.key),
      ],
      product.id,
    ).filter(
      (row) =>
        row.movement_id && (key === null || row.config_key === key),
    );
  }
  function supplierName(item: DraftItem, product?: Product) {
    if (item.supplier_id === NEW_SUPPLIER)
      return item.new_supplier?.name.trim() || 'Proveedor nuevo';
    const id =
      item.supplier_id ||
      item.snapshot?.selections.supplier_id ||
      product?.supplier_id ||
      '';
    return data.contacts.find((c) => c.id === id)?.name || '';
  }
  function applyProduct(
    product: Product,
    key?: string,
    config?: ProductConfig | CabezadaConfig | Record<string, unknown>,
    supplierId?: string,
    fromStock = false,
    stockQty?: number,
    location?: string,
    loadId?: string,
  ) {
    const fields =
      data.categories.find((c) => c.id === product.category)?.fields || [];
    const kind = configuredKindOf(product);
    const available = fromStock
      ? Math.max(1, Math.floor(Number(stockQty) || 1))
      : undefined;
    let nextConfig: ProductConfig | CabezadaConfig | undefined;
    if (kind) {
      nextConfig = config
        ? parseConfig(kind, config)
        : defaultConfig(kind);
    } else if (isCabezadaProduct(product)) {
      if (config && Object.keys(config).length) {
        nextConfig = parseCabezadaConfig(config);
      }
    }
    const loadIds = loadId ? [loadId] : undefined;
    const next = {
      product_id: product.id,
      option_ids: [] as string[],
      attributes: productFieldValues(product, fields),
      config: nextConfig,
      supplier_id: supplierId || product.supplier_id || '',
      from_stock: fromStock,
      stock_qty: available,
      location: fromStock ? location || '' : undefined,
      stock_load_id: loadId,
      stock_load_ids: loadIds,
      ...(fromStock ? { quantity: '1' } : {}),
    };
    if (key && items.some((i) => i.key === key)) {
      update(key, next);
    } else {
      I([
        ...items,
        {
          key: crypto.randomUUID(),
          quantity: '1',
          discount_mode: 'percent',
          discount: '0.00',
          price_mode: f.price_list_id || 'list',
          manual_price: '0.00',
          ...next,
        },
      ]);
    }
    setPicking(null);
  }
  function itemTotals(i: DraftItem) {
    const p = data.products.find((p) => p.id === i.product_id);
    if (!p) throw new Error('Elegí un producto.');
    const qty = Number(i.quantity);
    function withSale(price: number, cost: number, extra: Record<string, unknown>) {
      if (sponsor) {
        if (!qty) throw new Error('La cantidad debe ser mayor a cero.');
        const lineCost = cost * qty;
        return {
          total: 0,
          cost: lineCost,
          profit: -lineCost,
          price: 0,
          unitCost: cost,
          ...extra,
        };
      }
      if (i.discount_mode === 'fixed') {
        const sale = parseDecimal(i.discount);
        // La lista del pedido descuenta también sobre el precio especial.
        const listBp = f.price_list_id
          ? (data.price_lists || []).find((list) => list.id === f.price_list_id)
              ?.discount || 0
          : 0;
        return {
          ...fixedLineTotals(sale, cost, qty, listBp),
          price: sale,
          unitCost: cost,
          ...extra,
        };
      }
      return {
        ...lineTotals(price, cost, qty, parseDecimal(i.discount)),
        price,
        unitCost: cost,
        ...extra,
      };
    }
    const configured = configuredKindOf(p);
    if (configured) {
      // El talle del casco no cambia el precio: sin talle se cotiza igual y
      // el talle se exige recién al guardar.
      const raw = i.config || defaultConfig(configured);
      const sinTalle =
        configured === 'casco' &&
        (raw as { version?: unknown }).version === 2 &&
        !(raw as { talle?: unknown }).talle;
      const config = parseConfig(
        configured,
        sinTalle ? { ...raw, talle: CASCO_TALLES[0] } : raw,
      );
      const extras = extraTotals(configured, config, p.pricing);
      if (i.snapshot) {
        const adjusted = adjustedConfiguredPrices(
          configured,
          i.snapshot.selections.config,
          config,
          p.pricing,
          itemBaseUnitPrice(i.snapshot, data.price_lists || []),
          i.snapshot.unit_cost,
          listPercentForMode(
            i.snapshot.selections.price_list_id,
            data.price_lists || [],
          ),
        );
        const price = adjusted.unit_price;
        const cost = adjusted.unit_cost;
        return withSale(price, cost, {
          sku: p.sku,
          available: sinTalle
            ? 0
            : stockForConfig(data.movements, p.id, stockKey(configured, config)),
        });
      }
      const base = resolveListBasePrice(
        p,
        i.price_mode || 'list',
        orderPriceLists,
        i.price_mode === 'manual'
          ? parseDecimal(i.manual_price)
          : undefined,
      );
      const price =
        base +
        discounted(
          extras.price,
          listPercentForMode(i.price_mode, orderPriceLists),
        );
      const cost = p.cost + extras.cost;
      return withSale(price, cost, {
        sku: p.sku,
        available: sinTalle
          ? 0
          : stockForConfig(data.movements, p.id, stockKey(configured, config)),
      });
    }
    if (isCabezadaProduct(p) && !tryParseCabezadaConfig(i.config))
      throw new Error('Elegí si la cabezada tiene 1 o 2 riendas.');
    const category = data.categories.find((c) => c.id === p.category);
    const fields = category?.fields || [];
    for (const field of closedFields(fields)) {
      if (!i.attributes[field.name]) throw new Error(`Elegí ${field.name}.`);
    }
    const keys = skuFields(fields, data.products, p.category);
    const match = findVariantProduct(
      data.products,
      p.category,
      i.attributes,
      fields,
    );
    if (
      keys.length &&
      keys.every((field) => i.attributes[field.name]) &&
      !match
    )
      throw new Error('No hay un SKU para esa combinación.');
    const product = match || p;
    const selected = product.options.filter((o) => i.option_ids.includes(o.id));
    const base = resolveListBasePrice(
      product,
      i.price_mode || 'list',
      orderPriceLists,
      i.price_mode === 'manual'
        ? parseDecimal(i.manual_price)
        : undefined,
    );
    const price =
      (i.snapshot
        ? itemBaseUnitPrice(i.snapshot, data.price_lists || [])
        : undefined) ??
      base +
        discounted(
          selected.reduce((s, o) => s + o.price, 0),
          listPercentForMode(i.price_mode, orderPriceLists),
        );
    const cost =
      i.snapshot?.unit_cost ??
      product.cost + selected.reduce((s, o) => s + o.cost, 0);
    return withSale(price, cost, { sku: product.sku });
  }
  // Voucher: el que ya tenía el pedido conserva su %; uno nuevo se valida.
  const voucherRecord = (data.vouchers || []).find((v) => v.id === f.voucher_id);
  const keptVoucher =
    !!record?.voucher_id && record.voucher_id === f.voucher_id;
  const voucherBp = sponsor
    ? 0
    : keptVoucher
      ? record?.voucher_discount || 0
      : voucherRecord?.discount || 0;
  const listDiscountInOrder = [
    f.price_list_id,
    ...items
      .filter((item) => item.discount_mode !== 'fixed')
      .map((item) =>
        item.snapshot
          ? item.snapshot.selections.price_list_id || ''
          : item.price_mode && item.price_mode !== 'list' && item.price_mode !== 'manual'
            ? item.price_mode
            : '',
      ),
  ].some(
    (listId) =>
      !!listId &&
      ((data.price_lists || []).find((list) => list.id === listId)?.discount || 0) > 0,
  );
  const voucherProblem = !f.voucher_id
    ? null
    : !voucherRecord && !keptVoucher
      ? 'Ese voucher ya no existe.'
      : voucherRecord
        ? voucherBlockReason(voucherRecord, {
            date: f.date,
            uses: keptVoucher
              ? 0
              : voucherOrders(voucherRecord, data.orders, record?.id).length,
            listDiscount: listDiscountInOrder,
            sponsor,
          })
        : null;
  let total = 0,
    cost = 0,
    voucherTotal = 0;
  for (const i of items) {
    try {
      const t = itemTotals(i);
      const off = voucherProblem ? 0 : voucherLineAmount(t.total, voucherBp);
      total += t.total - off;
      voucherTotal += off;
      cost += t.cost;
    } catch {
      /* Draft line incomplete. */
    }
  }
  const voucherChoices = (data.vouchers || []).filter(
    (voucher) =>
      voucher.id === f.voucher_id ||
      voucher.id === record?.voucher_id ||
      voucherStatus(
        voucher,
        voucherOrders(voucher, data.orders, record?.id).length,
        f.date || today(),
      ) === 'activo',
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        B(true);
        E('');
        try {
          const creatingCustomer = f.customer_id === NEW_CUSTOMER;
          if (creatingCustomer && !newCustomer.name.trim())
            throw new Error('Escribí el nombre del cliente.');
          if (
            items.some(
              (item) =>
                !item.supplier_id ||
                (item.supplier_id === NEW_SUPPLIER &&
                  !item.new_supplier?.name.trim()),
            )
          )
            throw new Error('Elegí el proveedor de cada producto.');
          if (
            items.some((item) => {
              const product = data.products.find(
                (p) => p.id === item.product_id,
              );
              return (
                !!product &&
                isCabezadaProduct(product) &&
                !tryParseCabezadaConfig(item.config)
              );
            })
          )
            throw new Error('Elegí si la cabezada tiene 1 o 2 riendas.');
          if (
            items.some(
              (item) =>
                item.from_stock &&
                item.stock_qty &&
                Number(item.quantity) > item.stock_qty,
            )
          )
            throw new Error(
              'La cantidad no puede superar el stock de esa unidad.',
            );
          const otherHolds = reservedHolds(
            data.orders,
            data.products,
            record?.id,
          );
          const used = new Map<string, number>();
          for (const item of items) {
            const product = data.products.find((p) => p.id === item.product_id);
            const kind = product ? configuredKindOf(product) : null;
            const hold = itemStockHold(
              {
                product_id: item.product_id,
                quantity: Number(item.quantity) || 0,
                selections: {
                  from_stock: item.from_stock,
                  config: item.config,
                  location: item.location,
                },
              },
              kind,
              { id: record?.id || 'draft', number: record?.number || '' },
            );
            if (!hold) continue;
            const rows = stockAvailability(
              data.movements,
              otherHolds,
              item.product_id,
            );
            const onHand = rows.reduce((sum, row) => sum + row.quantity, 0);
            if (!item.from_stock && !kind && onHand <= 0) continue;
            const row = rows.find(
              (candidate) =>
                candidate.config_key === hold.configKey &&
                (!hold.location || candidate.location === hold.location),
            );
            const key = `${hold.productId}\t${hold.configKey}\t${hold.location}`;
            const taken = used.get(key) || 0;
            if (hold.quantity > (row?.available || 0) - taken)
              throw new Error(
                onHand
                  ? `Esa unidad de ${product?.name || 'stock'} ya está reservada para otro pedido.`
                  : `No hay stock disponible de ${product?.name || 'stock'}.`,
              );
            used.set(key, taken + hold.quantity);
          }
          if (voucherProblem) throw new Error(voucherProblem);
          const paidAmount =
            sponsor || orderIsQuote(f.status) ? 0 : parseDecimal(f.paid);
          if (paidAmount > 0 && !f.paid_partner_id)
            throw new Error(
              'Elegí qué socio recibió el adelanto cobrado.',
            );
          await save({
            action: 'order',
            ...f,
            customer_id: creatingCustomer ? undefined : f.customer_id,
            customer: creatingCustomer ? newCustomer : undefined,
            // Cliente que ya existía: la solicitud completa país y club si faltan.
            customer_extra:
              !record && prefill?.customer_id && f.customer_id === prefill.customer_id
                ? { country: prefill.customer.country || '', club: prefill.customer.club || '' }
                : undefined,
            invoice: sponsor ? 0 : Number(f.invoice),
            paid: paidAmount,
            paid_partner_id: paidAmount > 0 ? f.paid_partner_id : '',
            cost_partner_id: '',
            shipping_carrier: f.shipping_carrier,
            shipping_amount: f.shipping_carrier
              ? parseDecimal(f.shipping_amount)
              : 0,
            price_list_id: f.price_list_id || '',
            voucher_id: sponsor ? '' : f.voucher_id,
            id: record?.id,
            version: record?.version,
            items: items.map((i) => {
              const supplierPayload =
                i.supplier_id === NEW_SUPPLIER
                  ? {
                      supplier_id: undefined,
                      supplier: i.new_supplier,
                    }
                  : { supplier_id: i.supplier_id };
              if (i.discount_mode === 'fixed') {
                const sale = parseDecimal(i.discount);
                return {
                  id: i.id,
                  product_id: i.product_id,
                  quantity: Number(i.quantity),
                  discount_mode: 'fixed' as const,
                  discount: 0,
                  sale_price: sale,
                  price_mode: i.price_mode,
                  price_list_id:
                    i.price_mode !== 'list' && i.price_mode !== 'manual'
                      ? i.price_mode
                      : undefined,
                  manual_price: parseDecimal(i.manual_price),
                  option_ids: i.option_ids,
                  attributes: i.attributes,
                  config: i.config,
                  ...supplierPayload,
                  from_stock: i.from_stock,
                  stock_qty: i.stock_qty,
                  location: i.location,
                  stock_load_id: i.make_to_order
                    ? undefined
                    : i.stock_load_ids?.[0] || i.stock_load_id,
                  stock_load_ids: i.make_to_order
                    ? undefined
                    : i.stock_load_ids?.length
                      ? i.stock_load_ids
                      : i.stock_load_id
                        ? [i.stock_load_id]
                        : undefined,
                  make_to_order: i.make_to_order || undefined,
                };
              }
              return {
                id: i.id,
                product_id: i.product_id,
                quantity: Number(i.quantity),
                discount_mode: 'percent' as const,
                discount: parseDecimal(i.discount),
                price_mode: i.price_mode,
                price_list_id:
                  i.price_mode !== 'list' && i.price_mode !== 'manual'
                    ? i.price_mode
                    : undefined,
                manual_price: parseDecimal(i.manual_price),
                option_ids: i.option_ids,
                attributes: i.attributes,
                config: i.config,
                ...supplierPayload,
                from_stock: i.from_stock,
                stock_qty: i.stock_qty,
                location: i.location,
                stock_load_id: i.make_to_order
                  ? undefined
                  : i.stock_load_ids?.[0] || i.stock_load_id,
                stock_load_ids: i.make_to_order
                  ? undefined
                  : i.stock_load_ids?.length
                    ? i.stock_load_ids
                    : i.stock_load_id
                      ? [i.stock_load_id]
                      : undefined,
                make_to_order: i.make_to_order || undefined,
              };
            }),
          });
        } catch (e) {
          E((e as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      {closed && (
        <div className="note">
          <b>
            {record?.status === 'entregado'
              ? 'Pedido entregado'
              : 'Pedido cerrado'}
          </b>
          <p>
            {record?.status === 'entregado'
              ? 'El stock reservado ya se descontó. Reabrí el pedido para modificarlo y devolver las unidades.'
              : 'El stock sigue reservado hasta que el pedido esté entregado. Reabrí para modificarlo.'}
          </p>
          <ErrorBox message={error} />
          <button
            type="button"
            disabled={busy}
            className="secondary"
            onClick={async () => {
              B(true);
              try {
                await save({
                  action: 'reopen',
                  id: record.id,
                  version: record.version,
                });
              } catch (e) {
                E((e as Error).message);
              } finally {
                B(false);
              }
            }}
          >
            Reabrir pedido
          </button>
        </div>
      )}
      {prefill ? (
        <div className="solicitud-aviso">
          {record ? (
            <>
              <strong>
                {prefillLoaded === 1
                  ? 'Se agregó 1 pieza de una solicitud del sitio.'
                  : `Se agregaron ${prefillLoaded} piezas de una solicitud del sitio.`}
              </strong>
              <p>
                Están al final de la lista, con su configuración. Faltan el
                precio y la cantidad; las notas de la solicitud se sumaron a las
                del pedido. El cliente y el voucher del pedido no cambian. No se
                guarda nada hasta que confirmes.
              </p>
              {prefill.customer_id &&
              record.customer_id &&
              prefill.customer_id !== record.customer_id ? (
                <p className="pending-text">
                  Ojo: la solicitud es de {prefill.customer.name || 'otro cliente'},
                  que no es el cliente de este pedido.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <strong>Pedido armado desde una solicitud del sitio.</strong>
              <p>
                Están cargados el cliente y la configuración. Faltan el precio, la
                cantidad y lo que figure acá abajo. No se guarda nada hasta que
                confirmes.
              </p>
            </>
          )}
          {prefill.avisos.length ? (
            <ul>
              {prefill.avisos.map((aviso) => (
                <li key={aviso}>{aviso}</li>
              ))}
            </ul>
          ) : null}
          {prefill.items.length > prefillLoaded ? (
            <p className="pending-text">
              {prefill.items.length - prefillLoaded === 1
                ? 'Una pieza de la solicitud no se pudo cargar porque falta su plantilla en el catálogo. Agregala a mano.'
                : `${prefill.items.length - prefillLoaded} piezas de la solicitud no se pudieron cargar porque faltan sus plantillas en el catálogo. Agregalas a mano.`}
            </p>
          ) : null}
        </div>
      ) : null}
      <fieldset disabled={closed || busy}>
        <div className="order-kind">
          <fieldset className="seg">
            <legend className="sr-only">Tipo de pedido</legend>
            {ORDER_KINDS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={f.kind === option.id ? 'selected' : ''}
                aria-pressed={f.kind === option.id}
                onClick={() => set({ ...f, kind: option.id })}
              >
                {option.label}
              </button>
            ))}
          </fieldset>
          <small>
            {sponsor
              ? 'Se entrega sin cobro como inversión de sponsoreo: solo se contabiliza el costo de los productos.'
              : 'Se cobra al cliente y se contabiliza venta, costo y ganancia.'}
          </small>
        </div>
        <div className="form-grid">
          <Field label={sponsor ? 'Sponsoreado *' : 'Cliente *'}>
            <Pick
              disabled={closed}
              label="Cliente"
              value={f.customer_id}
              onChange={(v) => set({ ...f, customer_id: v })}
              options={[
                { value: NEW_CUSTOMER, label: 'Nuevo cliente…' },
                ...data.contacts
                  .filter(
                    (c) =>
                      c.kind === 'customer' &&
                      (!c.archived || c.id === record?.customer_id),
                  )
                  .map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </Field>
          <Field label="Estado">
            <Pick
              disabled={closed}
              label="Estado"
              value={f.status}
              onChange={(v) => set({ ...f, status: v })}
              options={options([...ORDER_STATUSES])}
            />
          </Field>
          <Field label="Fecha del pedido *">
            <input
              type="date"
              required
              value={f.date}
              onChange={(e) => set({ ...f, date: e.target.value })}
            />
          </Field>
          <Field label="Fecha de entrega">
            <input
              type="date"
              min={f.date}
              value={f.delivery}
              onChange={(e) => set({ ...f, delivery: e.target.value })}
            />
          </Field>
          {!sponsor ? (
            <Field label="Lista de precios" wide>
              <Pick
                disabled={closed}
                label="Lista de precios"
                value={f.price_list_id}
                onChange={(v) => {
                  const previous = f.price_list_id || 'list';
                  set({ ...f, price_list_id: v });
                  I(
                    items.map((item) => {
                      const current = item.price_mode || 'list';
                      if (
                        current !== previous &&
                        !(previous === 'list' && current === 'list')
                      )
                        return item;
                      if (current === 'manual') return item;
                      return {
                        ...item,
                        price_mode: v || 'list',
                      };
                    }),
                  );
                }}
                options={[
                  { value: '', label: 'Lista (sin descuento especial)' },
                  ...orderPriceLists.map((list) => ({
                    value: list.id,
                    label: `${list.name} · ${percent(list.discount)}%`,
                  })),
                ]}
              />
            </Field>
          ) : null}
          {!sponsor ? (
            <Field
              label="Voucher"
              wide
              pending={!!voucherProblem}
              pendingLabel={voucherProblem || ''}
            >
              <Pick
                disabled={closed}
                label="Voucher"
                value={f.voucher_id}
                onChange={(v) => set({ ...f, voucher_id: v })}
                options={[
                  { value: '', label: 'Sin voucher' },
                  ...voucherChoices.map((voucher) => ({
                    value: voucher.id,
                    label: `${voucher.code} · ${percentLabel(
                      voucher.id === record?.voucher_id && record?.voucher_discount
                        ? record.voucher_discount
                        : voucher.discount,
                    )} · vence ${formatDate(voucher.expires_on)}`,
                  })),
                  ...(f.voucher_id &&
                  !voucherChoices.some((voucher) => voucher.id === f.voucher_id)
                    ? [
                        {
                          value: f.voucher_id,
                          label: record?.voucher_code || 'Voucher borrado',
                        },
                      ]
                    : []),
                ]}
              />
            </Field>
          ) : null}
          {!sponsor && !orderIsQuote(f.status) ? (
            <>
              <Field label="Adelanto cobrado">
                <input
                  inputMode="decimal"
                  value={f.paid}
                  onChange={(e) => set({ ...f, paid: e.target.value })}
                />
              </Field>
              <Field
                label="Socio que recibió el adelanto"
                pending={parseDecimal(f.paid) > 0 && !f.paid_partner_id}
              >
                <select
                  aria-label="Socio que recibió el adelanto"
                  value={f.paid_partner_id}
                  disabled={!activePartners.length}
                  onChange={(e) =>
                    set({ ...f, paid_partner_id: e.target.value })
                  }
                >
                  <option value="">
                    {activePartners.length
                      ? 'Seleccionar una opción'
                      : 'Sin socios activos'}
                  </option>
                  {activePartners.map((partner) => (
                    <option key={partner.id} value={partner.id}>
                      {partner.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="field">
                <span>Facturación</span>
                <Check
                  label="Este pedido se factura"
                  checked={f.invoice}
                  onChange={(v) => set({ ...f, invoice: v })}
                />
              </div>
            </>
          ) : null}
        </div>
        {f.customer_id === NEW_CUSTOMER ? (
          <section className="form-section">
            <h3>Datos del cliente nuevo</h3>
            <p className="hint">
              Se crea el cliente al guardar el pedido y queda asociado a esta
              persona.
            </p>
            <div className="form-grid">
              <Field label="Nombre / empresa *">
                <input
                  required
                  value={newCustomer.name}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, name: e.target.value })
                  }
                  placeholder="Nombre"
                />
              </Field>
              <Field label="Teléfono">
                <input
                  value={newCustomer.phone}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, phone: e.target.value })
                  }
                  placeholder="54911…"
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  value={newCustomer.email}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, email: e.target.value })
                  }
                />
              </Field>
              <Field label="Dirección">
                <input
                  value={newCustomer.address}
                  onChange={(e) =>
                    setNewCustomer({
                      ...newCustomer,
                      address: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="País de juego / residencia">
                <input
                  value={newCustomer.country}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, country: e.target.value })
                  }
                />
              </Field>
              <Field label="Club de polo">
                <input
                  value={newCustomer.club}
                  onChange={(e) =>
                    setNewCustomer({ ...newCustomer, club: e.target.value })
                  }
                />
              </Field>
            </div>
          </section>
        ) : null}
        <section className="form-section">
          <div className="section-heading">
            <h3>Productos del pedido</h3>
            <span>{items.length} ítems</span>
          </div>
          {items.map((i, index) => {
            const p = data.products.find((p) => p.id === i.product_id);
            const category = data.categories.find((c) => c.id === p?.category);
            const variantMatch = p
              ? findVariantProduct(
                  data.products,
                  p.category,
                  i.attributes,
                  category?.fields || [],
                )
              : undefined;
            let t;
            let lineError = '';
            try {
              t = itemTotals(i);
            } catch (e) {
              lineError = (e as Error).message;
            }
            const shown = variantMatch || p;
            const skuKeys = p
              ? skuFields(category?.fields || [], data.products, p.category)
              : [];
            const selecting = !i.snapshot && (picking === i.key || !i.product_id);
            const kind = configuredKindOf(p);
            const canConfigure = !!kind && !i.from_stock && !selecting;
            const lineRiendas =
              p && isCabezadaProduct(p)
                ? tryParseCabezadaConfig(i.config)
                : null;
            const choices = selecting ? null : loadChoices(i, p);
            return (
              <div
                className={`order-line ${folded.has(i.key) ? 'folded' : ''}`}
                key={i.key}
              >
                <div className="section-heading">
                  <b>Ítem {index + 1}</b>
                  <div className="order-line-actions">
                    <button
                      type="button"
                      className="icon-button order-line-fold"
                      aria-label={
                        folded.has(i.key)
                          ? `Desplegar ítem ${index + 1}`
                          : `Plegar ítem ${index + 1}`
                      }
                      aria-expanded={!folded.has(i.key)}
                      onClick={() =>
                        setFolded((current) => {
                          const next = new Set(current);
                          if (next.has(i.key)) next.delete(i.key);
                          else next.add(i.key);
                          return next;
                        })
                      }
                    >
                      <ChevronDown size={16} />
                    </button>
                    {!closed && (
                      <button
                        type="button"
                        className="icon-button danger order-line-remove"
                        aria-label={`Quitar ítem ${index + 1}`}
                        onClick={() => {
                          const name = p?.name || i.snapshot?.name || '';
                          // Un ítem vacío (sin producto elegido) se quita sin preguntar.
                          if (!i.product_id) I(items.filter((x) => x.key !== i.key));
                          else setRemoving({ key: i.key, name });
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
                {folded.has(i.key) && t ? (
                  <div className="line-summary order-line-folded-summary">
                    <span>
                      {i.quantity} × {formatMoney(t.price, data.currency)}
                    </span>
                    <span>Costo {formatMoney(t.cost, data.currency)}</span>
                    <span>Ganancia {formatMoney(t.profit, data.currency)}</span>
                    <b>{formatMoney(t.total, data.currency)}</b>
                  </div>
                ) : null}
                {selecting ? (
                  <OrderProductPicker
                    data={data}
                    exceptOrderId={record?.id}
                    held={draftHolds(i.key)}
                    onPick={(
                      product,
                      config,
                      supplierId,
                      fromStock,
                      stockQty,
                      location,
                      loadId,
                    ) =>
                      applyProduct(
                        product,
                        i.key,
                        config,
                        supplierId,
                        fromStock,
                        stockQty,
                        location,
                        loadId,
                      )
                    }
                    onCancel={() => {
                      if (!i.product_id)
                        I(items.filter((x) => x.key !== i.key));
                      setPicking(null);
                    }}
                  />
                ) : canConfigure ? (
                  <div className="order-picked">
                    <ProductPhoto
                      name={p?.name || i.snapshot?.name || ''}
                      url={draftPhoto(i, p, data.movements)}
                    />
                    <div className="order-picked-copy">
                      <b>{p?.name || i.snapshot?.name || 'Producto'}</b>
                      <small>
                        {i.snapshot
                          ? `${i.snapshot.sku} · precio y costo guardados en este pedido`
                          : p
                            ? `A configurar · ${quantityLabel(p.stock, p.unit)}`
                            : 'Producto no disponible'}
                      </small>
                      {supplierName(i, p) ? (
                        <small>Proveedor: {supplierName(i, p)}</small>
                      ) : null}
                    </div>
                  </div>
                ) : i.snapshot ? (
                  <div className="snapshot">
                    <b>{itemDescription(i.snapshot, p)}</b>
                    <small>
                      {i.snapshot.sku} · precio y costo guardados en este pedido
                    </small>
                    {supplierName(i, p) ? (
                      <span>Proveedor: {supplierName(i, p)}</span>
                    ) : null}
                    {!configuredKindOf(p) &&
                      i.snapshot.selections.options.map((o) => (
                        <span key={o.id}>
                          {o.name} · +{formatMoney(o.price, data.currency)}
                        </span>
                      ))}
                    {!configuredKindOf(p) &&
                      Object.entries(i.attributes).map(([k, v]) => (
                        <span key={k}>
                          {k}: {v}
                        </span>
                      ))}
                  </div>
                ) : (
                  <div className="order-picked">
                    <ProductPhoto
                      name={p?.name || ''}
                      url={draftPhoto(i, p, data.movements)}
                    />
                    <div className="order-picked-copy">
                      <b>
                        {p?.name || 'Producto'}
                        {lineRiendas
                          ? ` · ${cabezadaRiendasLabel(lineRiendas)}`
                          : ''}
                      </b>
                      <small>
                        {p
                          ? i.from_stock
                            ? `${unitInfo(p.unit).label} de stock${
                                i.stock_qty != null
                                  ? ` · ${quantityLabel(i.stock_qty, p.unit)}`
                                  : ''
                              }`
                            : `${p.sku} · ${quantityLabel(p.stock, p.unit)}`
                          : 'Producto no disponible'}
                      </small>
                      {supplierName(i, p) ? (
                        <small>Proveedor: {supplierName(i, p)}</small>
                      ) : null}
                    </div>
                  </div>
                )}
                {!selecting && (
                <>
                <div className="form-grid line-fields">
                  <Field
                    label={
                      i.from_stock && (i.stock_qty || 1) > 1
                        ? `${unitInfo(p?.unit).field} * · máx. ${i.stock_qty}`
                        : `${unitInfo(p?.unit).field} *`
                    }
                  >
                    {i.from_stock && (i.stock_qty || 1) > 1 ? (
                      <Pick
                        label="Cantidad"
                        value={i.quantity}
                        onChange={(v) => update(i.key, { quantity: v })}
                        options={Array.from(
                          { length: i.stock_qty || 1 },
                          (_, n) => ({
                            value: String(n + 1),
                            label: String(n + 1),
                          }),
                        )}
                      />
                    ) : (
                      <input
                        type="number"
                        min="1"
                        max={i.from_stock ? 1 : 10000}
                        required
                        readOnly={!!i.from_stock}
                        disabled={!!i.from_stock}
                        value={i.quantity}
                        onChange={(e) =>
                          update(i.key, { quantity: e.target.value })
                        }
                      />
                    )}
                  </Field>
                  {!sponsor ? (
                    <>
                      <Field label="Ajuste del ítem">
                        <Pick
                          label="Ajuste del ítem"
                          value={i.discount_mode}
                          onChange={(v) =>
                            update(i.key, {
                              discount_mode:
                                v === 'fixed' ? 'fixed' : 'percent',
                              discount: '0.00',
                            })
                          }
                          options={[
                            { value: 'percent', label: 'Descuento (%)' },
                            {
                              value: 'fixed',
                              label: 'Precio fijo de venta',
                            },
                          ]}
                        />
                      </Field>
                      <Field
                        label={
                          i.discount_mode === 'fixed'
                            ? 'Precio fijo de venta'
                            : 'Descuento (%)'
                        }
                      >
                        <input
                          inputMode="decimal"
                          value={i.discount}
                          onChange={(e) =>
                            update(i.key, { discount: e.target.value })
                          }
                        />
                      </Field>
                    </>
                  ) : null}
                  {i.supplier_id === NEW_SUPPLIER ? (
                    <Field
                      label="Proveedor nuevo *"
                      wide
                      pending={!i.new_supplier?.name.trim()}
                    >
                      <div className="field-with-action">
                        <p className="hint">
                          Se crea el proveedor al guardar el pedido.
                        </p>
                        <input
                          required
                          value={i.new_supplier?.name || ''}
                          onChange={(e) =>
                            update(i.key, {
                              new_supplier: {
                                ...(i.new_supplier || emptyNewSupplier()),
                                name: e.target.value,
                              },
                            })
                          }
                          placeholder="Nombre / empresa *"
                        />
                        <input
                          value={i.new_supplier?.contact || ''}
                          onChange={(e) =>
                            update(i.key, {
                              new_supplier: {
                                ...(i.new_supplier || emptyNewSupplier()),
                                contact: e.target.value,
                              },
                            })
                          }
                          placeholder="Persona de contacto"
                        />
                        <input
                          value={i.new_supplier?.phone || ''}
                          onChange={(e) =>
                            update(i.key, {
                              new_supplier: {
                                ...(i.new_supplier || emptyNewSupplier()),
                                phone: e.target.value,
                              },
                            })
                          }
                          placeholder="Teléfono (54911…)"
                        />
                        <input
                          type="email"
                          value={i.new_supplier?.email || ''}
                          onChange={(e) =>
                            update(i.key, {
                              new_supplier: {
                                ...(i.new_supplier || emptyNewSupplier()),
                                email: e.target.value,
                              },
                            })
                          }
                          placeholder="Email"
                        />
                        <button
                          type="button"
                          className="secondary"
                          disabled={!!i.from_stock}
                          onClick={() =>
                            update(i.key, {
                              supplier_id: '',
                              new_supplier: undefined,
                            })
                          }
                        >
                          Elegir proveedor existente
                        </button>
                      </div>
                    </Field>
                  ) : (
                    <Field label="Proveedor *" pending={!i.supplier_id}>
                      <div className="field-with-action">
                        <Pick
                          label="Proveedor"
                          value={i.supplier_id || ''}
                          disabled={
                            !!i.from_stock ||
                            !!(i.stock_load_ids?.length || i.stock_load_id)
                          }
                          onChange={(v) =>
                            update(i.key, {
                              supplier_id: v,
                              new_supplier: undefined,
                            })
                          }
                          options={[
                            { value: '', label: 'Elegí un proveedor' },
                            ...data.contacts
                              .filter(
                                (c) =>
                                  c.kind === 'supplier' &&
                                  (!c.archived || c.id === i.supplier_id),
                              )
                              .map((c) => ({ value: c.id, label: c.name })),
                          ]}
                        />
                        {!i.from_stock ? (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() =>
                              update(i.key, {
                                supplier_id: NEW_SUPPLIER,
                                new_supplier: emptyNewSupplier(),
                              })
                            }
                          >
                            Nuevo proveedor
                          </button>
                        ) : null}
                      </div>
                    </Field>
                  )}
                  {choices ? (
                    <Field
                      label="Sale del stock"
                      wide
                      pending={
                        !i.make_to_order &&
                        !(i.stock_load_ids?.length || i.stock_load_id) &&
                        !sponsor
                      }
                    >
                      {(() => {
                        const selected = new Set(
                          i.make_to_order
                            ? []
                            : i.stock_load_ids?.length
                              ? i.stock_load_ids
                              : i.stock_load_id
                                ? [i.stock_load_id]
                                : [],
                        );
                        const missing = [...selected].filter(
                          (id) =>
                            !choices.some((row) => row.movement_id === id),
                        );
                        const rows: {
                          movement_id: string;
                          location: string;
                          supplier_id: string;
                          available: number;
                        }[] = [
                          ...choices,
                          ...missing.map((id) => ({
                            movement_id: id,
                            location: i.location || '',
                            supplier_id: i.supplier_id || '',
                            available: 0,
                          })),
                        ];
                        const selectedAvailable = rows
                          .filter((row) => selected.has(row.movement_id))
                          .reduce((sum, row) => sum + (row.available || 0), 0);
                        const qty = Number(i.quantity) || 0;
                        function toggleLoad(id: string, on: boolean) {
                          const next = new Set(selected);
                          if (on) next.add(id);
                          else next.delete(id);
                          const ids = [...next];
                          const picked = ids
                            .map((loadId) =>
                              choices.find(
                                (choice) => choice.movement_id === loadId,
                              ),
                            )
                            .filter(Boolean) as StockLoadRow[];
                          const sameLocation =
                            picked.length > 0 &&
                            picked.every(
                              (row) => row.location === picked[0]!.location,
                            );
                          const sameSupplier =
                            picked.length > 0 &&
                            picked.every(
                              (row) =>
                                row.supplier_id === picked[0]!.supplier_id,
                            );
                          const cabezadaFromLoad =
                            p && isCabezadaProduct(p) && picked[0]
                              ? tryParseCabezadaConfig(picked[0].config)
                              : null;
                          const sameCabezada =
                            !cabezadaFromLoad ||
                            picked.every(
                              (row) =>
                                (row.config_key || '') ===
                                (picked[0]!.config_key || ''),
                            );
                          update(i.key, {
                            make_to_order: false,
                            stock_load_ids: ids.length ? ids : undefined,
                            stock_load_id: ids[0],
                            location: sameLocation
                              ? picked[0]!.location
                              : undefined,
                            supplier_id: sameSupplier
                              ? picked[0]!.supplier_id || i.supplier_id
                              : i.supplier_id,
                            new_supplier: sameSupplier
                              ? undefined
                              : i.new_supplier,
                            ...(cabezadaFromLoad && sameCabezada
                              ? { config: cabezadaFromLoad }
                              : {}),
                          });
                        }
                        return (
                          <div className="stock-load-checks">
                            <p className="hint">
                              Marcá de qué carga(s) sale, o pedilas a hacer si
                              no querés sacar del depósito (obligatorio para
                              entregar).
                            </p>
                            {!rows.length ? (
                              <p className="hint">
                                No hay stock cargado de este producto
                              </p>
                            ) : (
                              rows.map((row) => (
                                <Check
                                  key={row.movement_id}
                                  label={[
                                    p && isCabezadaProduct(p)
                                      ? cabezadaRiendasLabel(
                                          tryParseCabezadaConfig(row.config),
                                        )
                                      : '',
                                    stockPlaceLabel(row.location),
                                    data.contacts.find(
                                      (c) => c.id === row.supplier_id,
                                    )?.name,
                                    loadDate(data, row.movement_id),
                                    row.available > 0
                                      ? `${quantityLabel(row.available, p?.unit)} disp.`
                                      : 'sin unidades libres',
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                  checked={selected.has(row.movement_id)}
                                  onChange={(on) =>
                                    toggleLoad(row.movement_id, on)
                                  }
                                />
                              ))
                            )}
                            <Check
                              label="Se mandan a hacer"
                              checked={!!i.make_to_order}
                              onChange={(on) =>
                                update(i.key, {
                                  make_to_order: on,
                                  ...(on
                                    ? {
                                        stock_load_ids: undefined,
                                        stock_load_id: undefined,
                                        location: undefined,
                                      }
                                    : {}),
                                })
                              }
                            />
                            {!i.make_to_order &&
                            selected.size > 0 &&
                            qty > 0 &&
                            selectedAvailable < qty ? (
                              <p className="pending-text">
                                Las cargas marcadas suman{' '}
                                {quantityLabel(selectedAvailable, p?.unit)} y
                                el ítem pide {quantityLabel(qty, p?.unit)}.
                                Marcá más cargas, bajá la cantidad o pedilas a
                                hacer.
                              </p>
                            ) : null}
                          </div>
                        );
                      })()}
                    </Field>
                  ) : null}
                  {!i.snapshot && p && isCabezadaProduct(p) ? (
                    <Field
                      label="Riendas *"
                      pending={!lineRiendas}
                    >
                      <Pick
                        label="Riendas"
                        value={lineRiendas ? String(lineRiendas.riendas) : ''}
                        disabled={
                          !!i.from_stock &&
                          !!(i.stock_load_ids?.length || i.stock_load_id) &&
                          !!lineRiendas
                        }
                        onChange={(v) =>
                          update(i.key, {
                            config:
                              v === '1' || v === '2'
                                ? parseCabezadaConfig({ riendas: Number(v) })
                                : undefined,
                            // Al cambiar riendas, las cargas marcadas pueden no aplicar.
                            ...((i.stock_load_ids?.length || i.stock_load_id) &&
                            (!lineRiendas ||
                              String(lineRiendas.riendas) !== v)
                              ? {
                                  stock_load_ids: undefined,
                                  stock_load_id: undefined,
                                }
                              : {}),
                          })
                        }
                        options={[
                          { value: '', label: 'Seleccionar' },
                          ...CABEZADA_RIENDAS_OPTIONS.map((option) => ({
                            value: option.value,
                            label: option.label,
                          })),
                        ]}
                      />
                    </Field>
                  ) : null}
                  {!i.snapshot && !sponsor && (
                    <>
                      <Field label="Precio base">
                        <Pick
                          label="Precio base"
                          value={i.price_mode}
                          onChange={(v) => update(i.key, { price_mode: v })}
                          options={[
                            { value: 'list', label: 'Lista' },
                            ...orderPriceLists.map((list) => ({
                              value: list.id,
                              label: list.name,
                            })),
                            { value: 'manual', label: 'Manual' },
                          ]}
                        />
                      </Field>
                      {i.price_mode === 'manual' && (
                        <Field label="Precio manual sin adicionales">
                          <input
                            inputMode="decimal"
                            value={i.manual_price}
                            onChange={(e) =>
                              update(i.key, { manual_price: e.target.value })
                            }
                          />
                        </Field>
                      )}
                    </>
                  )}
                </div>
                {p && canConfigure ? (
                  <Configurator
                    kind={kind!}
                    value={
                      (i.config as ProductConfig | undefined) ||
                      defaultConfig(kind!)
                    }
                    onChange={(config) => update(i.key, { config })}
                    movements={data.movements}
                    productId={p.id}
                    pricing={p.pricing}
                    currency={data.currency}
                    onError={E}
                    onBusy={B}
                  />
                ) : !i.snapshot && p && i.from_stock ? (
                  <div className="snapshot">
                    <small>
                      Esta unidad ya está en stock. La combinación y el
                      proveedor no se modifican.
                    </small>
                    {configuredKindOf(p) && i.config ? (
                      <b>{configLine(p, i.config)}</b>
                    ) : lineRiendas ? (
                      <b>{cabezadaRiendasLabel(lineRiendas)}</b>
                    ) : (
                      Object.entries(i.attributes).map(([k, v]) => (
                        <span key={k}>
                          {k}: {v}
                        </span>
                      ))
                    )}
                  </div>
                ) : !i.snapshot && p ? (
                      <>
                        <div className="option-checks">
                          {p.options.map((o) => (
                            <div key={o.id}>
                              {o.photo && (
                                <Image
                                  unoptimized
                                  width={46}
                                  height={46}
                                  src={o.photo}
                                  alt={o.name}
                                />
                              )}
                              <Check
                                label={`${o.name} (+${formatMoney(o.price, data.currency)})`}
                                checked={i.option_ids.includes(o.id)}
                                onChange={(v) =>
                                  update(i.key, {
                                    option_ids: v
                                      ? [...i.option_ids, o.id]
                                      : i.option_ids.filter(
                                          (id) => id !== o.id,
                                        ),
                                  })
                                }
                              />
                            </div>
                          ))}
                        </div>
                        <div className="form-grid">
                          {data.categories
                            .find((c) => c.id === p.category)
                            ?.fields.map((field) => (
                              <Field
                                key={field.name}
                                label={
                                  field.values.length
                                    ? `${field.name} *`
                                    : field.name
                                }
                              >
                                {field.values.length ? (
                                  <Pick
                                    label={field.name}
                                    value={i.attributes[field.name] || ''}
                                    onChange={(v) => {
                                      const fields =
                                        data.categories.find(
                                          (c) => c.id === p.category,
                                        )?.fields || [];
                                      const attributes = {
                                        ...i.attributes,
                                        [field.name]: v,
                                      };
                                      const match = findVariantProduct(
                                        data.products,
                                        p.category,
                                        attributes,
                                        fields,
                                      );
                                      update(i.key, {
                                        attributes,
                                        product_id: match?.id || i.product_id,
                                        option_ids:
                                          match && match.id !== i.product_id
                                            ? []
                                            : i.option_ids,
                                      });
                                    }}
                                    options={options(field.values)}
                                  />
                                ) : (
                                  <input
                                    value={i.attributes[field.name] || ''}
                                    onChange={(e) =>
                                      update(i.key, {
                                        attributes: {
                                          ...i.attributes,
                                          [field.name]: e.target.value,
                                        },
                                      })
                                    }
                                  />
                                )}
                              </Field>
                            ))}
                        </div>
                        {skuKeys.length && shown ? (
                          <p className="sku-line">
                            SKU <strong>{shown.sku}</strong>
                            {` · ${quantityLabel(shown.stock, shown.unit)} disponibles`}
                          </p>
                        ) : null}
                        {lineError === 'No hay un SKU para esa combinación.' ? (
                          <p className="pending-text">{lineError}</p>
                        ) : null}
                      </>
                ) : null}
                {t &&
                  (sponsor ? (
                    <div className="line-summary">
                      <span>Sponsoreo · sin cobro</span>
                      <b>Costo {formatMoney(t.cost, data.currency)}</b>
                    </div>
                  ) : (
                    <div className="line-summary">
                      <span>
                        Unitario {formatMoney(t.price, data.currency)}
                      </span>
                      <span>Costo {formatMoney(t.cost, data.currency)}</span>
                      <span>
                        Ganancia {formatMoney(t.profit, data.currency)}
                      </span>
                      <b>{formatMoney(t.total, data.currency)}</b>
                    </div>
                  ))}
                </>
                )}
              </div>
            );
          })}
          <AlertDialog
            open={!!removing}
            onOpenChange={(open) => {
              if (!open) setRemoving(null);
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Quitar producto del pedido</AlertDialogTitle>
                <AlertDialogDescription>
                  {removing?.name ? `Se quita ${removing.name} de este pedido.` : 'Se quita este producto del pedido.'}{' '}
                  El cambio se aplica cuando guardes el pedido.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => {
                    if (removing) I(items.filter((x) => x.key !== removing.key));
                    setRemoving(null);
                  }}
                >
                  Quitar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {!closed && picking === 'new' && (
            <OrderProductPicker
              data={data}
              exceptOrderId={record?.id}
              held={draftHolds()}
              onPick={(
                product,
                config,
                supplierId,
                fromStock,
                stockQty,
                location,
                loadId,
              ) =>
                applyProduct(
                  product,
                  undefined,
                  config,
                  supplierId,
                  fromStock,
                  stockQty,
                  location,
                  loadId,
                )
              }
              onCancel={() => setPicking(null)}
            />
          )}
          {!closed && !picking && (
            <button
              type="button"
              className="secondary"
              onClick={() => setPicking('new')}
            >
              <Plus size={17} /> Agregar producto
            </button>
          )}
        </section>
        <div className="form-grid">
          <div className="field">
            <Check
              label="Incluir cargos de envío"
              checked={!!f.shipping_carrier}
              onChange={(checked) =>
                set({
                  ...f,
                  shipping_carrier: checked ? f.shipping_carrier || 'DHL' : '',
                  shipping_amount: checked
                    ? f.shipping_amount || decimal(0)
                    : decimal(0),
                })
              }
            />
          </div>
          {f.shipping_carrier ? (
            <>
              <Field label="Carrier">
                <select
                  aria-label="Carrier"
                  value={f.shipping_carrier}
                  onChange={(e) =>
                    set({
                      ...f,
                      shipping_carrier:
                        e.target.value === 'FedEx' ? 'FedEx' : 'DHL',
                    })
                  }
                >
                  <option value="DHL">DHL</option>
                  <option value="FedEx">FedEx</option>
                </select>
              </Field>
              <Field label="Costo de envío">
                <input
                  inputMode="decimal"
                  value={f.shipping_amount}
                  onChange={(e) =>
                    set({ ...f, shipping_amount: e.target.value })
                  }
                />
              </Field>
            </>
          ) : null}
          <Field label="Notas del pedido" wide>
            <textarea
              value={f.notes}
              onChange={(e) => set({ ...f, notes: e.target.value })}
            />
          </Field>
        </div>
      </fieldset>
      <div className="order-totals">
        {sponsor ? (
          <span>
            Inversión en sponsoreo{' '}
            <strong>{formatMoney(cost, data.currency)}</strong>
          </span>
        ) : (
          <>
            <span>
              Costo total <b>{formatMoney(cost, data.currency)}</b>
            </span>
            <span>
              Ganancia de Iconic{' '}
              <b>{formatMoney(total - cost, data.currency)}</b>
            </span>
            {voucherTotal ? (
              <span>
                Voucher {voucherRecord?.code || record?.voucher_code} ·{' '}
                {percentLabel(voucherBp)}{' '}
                <b>−{formatMoney(voucherTotal, data.currency)}</b>
              </span>
            ) : null}
            <span>
              Total del pedido{' '}
              <strong>{formatMoney(total, data.currency)}</strong>
            </span>
          </>
        )}
        {f.shipping_carrier ? (
          <span>
            Envío {f.shipping_carrier}{' '}
            <b>
              {formatMoney(
                (() => {
                  try {
                    return parseDecimal(f.shipping_amount);
                  } catch {
                    return 0;
                  }
                })(),
                data.currency,
              )}
            </b>
          </span>
        ) : null}
      </div>
      <p className="hint">
        El ajuste del ítem puede ser un descuento % sobre el precio elegido y
        sus adicionales, o un precio fijo de venta unitario. Una unidad de
        stock queda reservada al asignarla a un pedido. Se descuenta cuando el
        pedido está entregado.
      </p>
      {onCancel ? (
        <div className="form-footer" style={{ borderTop: 0, marginTop: 0 }}>
          <button type="button" className="secondary" onClick={onCancel}>
            Volver al detalle
          </button>
        </div>
      ) : null}
      {!closed && (
        <Footer
          busy={busy}
          label={record ? 'Guardar pedido' : 'Crear pedido'}
          error={error}
        />
      )}
    </form>
  );
}
function configLine(record: Product, config: Record<string, unknown>) {
  return (
    describeConfigured(record, config) || 'Combinación sin detalle'
  );
}
function inboundForStockRow(
  movements: Movement[],
  productId: string,
  row: { config_key: string; location: string },
) {
  return movements.find(
    (movement) =>
      movement.product_id === productId &&
      movement.quantity > 0 &&
      !movement.order_id &&
      (movement.config_key || '') === row.config_key &&
      (movement.location || '') === row.location,
  );
}
function uniquePhotoUrls(urls: (string | undefined)[]) {
  const seen = new Set<string>();
  const photos: string[] = [];
  for (const url of urls) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    photos.push(url);
  }
  return photos;
}
function stockItemHeading(
  record: Product,
  config: Record<string, unknown>,
) {
  if (isCabezadaProduct(record)) {
    const riendas = tryParseCabezadaConfig(config);
    if (riendas)
      return `${record.name} · ${cabezadaRiendasLabel(riendas)}`;
    return record.name;
  }
  if (!configuredKindOf(record)) return record.name;
  return configLine(record, config).split('\n')[0] || record.name;
}
function inventoryItemContext(
  data: Data,
  record: Product,
  itemKey: string,
) {
  const row = findStockLoad(
    stockLoadRows(
      data.movements,
      reservedHolds(data.orders, data.products),
      record.id,
    ),
    itemKey,
  );
  if (!row) return null;
  return {
    row,
    inbound: loadInbound(data.movements, record.id, row),
    title: stockItemHeading(record, row.config),
  };
}
function loadInbound(
  movements: Movement[],
  productId: string,
  row: StockLoadRow,
) {
  return (
    movements.find((movement) => movement.id === row.movement_id) ||
    inboundForStockRow(movements, productId, row)
  );
}
function StockItemPhotos({ urls, name }: { urls: string[]; name: string }) {
  return (
    <div className={`stock-item-hero${urls.length > 1 ? ' has-many' : ''}`}>
      {(urls.length ? urls : ['']).map((url, i) => (
        <div className="stock-item-hero-slide" key={url || i}>
          <ProductPhoto name={name} url={url || undefined} />
        </div>
      ))}
    </div>
  );
}

function StockReservationsList({
  reservations,
  data,
  onOpenOrder,
  emptyHint,
  unit,
}: {
  reservations: StockReservation[];
  data: Data;
  onOpenOrder?: (order: Order) => void;
  emptyHint?: string;
  unit?: ProductUnit;
}) {
  if (!reservations.length) {
    return emptyHint ? <p className="hint">{emptyHint}</p> : null;
  }
  return (
    <ul className="stock-reservation-list">
      {reservations.map((reservation) => {
        const order = data.orders.find(
          (entry) => entry.id === reservation.orderId,
        );
        const customer = order
          ? data.contacts.find((contact) => contact.id === order.customer_id)
          : undefined;
        return (
          <li key={reservation.orderId} className="stock-reservation-row">
            <div className="stock-reservation-copy">
              <div className="stock-reservation-heading">
                <b>{reservation.orderNumber}</b>
                <span className="reserved-badge">
                  {unitsLabel(reservation.quantity, unit)}
                </span>
              </div>
              <small>
                {[order?.status, customer?.name].filter(Boolean).join(' · ') ||
                  'Pedido'}
              </small>
            </div>
            <button
              type="button"
              className="secondary stock-order-link"
              disabled={!order || !onOpenOrder}
              onClick={(e) => {
                e.stopPropagation();
                if (order) onOpenOrder?.(order);
              }}
            >
              Ver pedido
            </button>
          </li>
        );
      })}
    </ul>
  );
}
export function StockItemDetail({
  record,
  data,
  itemKey,
  movementId,
  onOpenOrder,
  onEdit,
  onDelete,
}: {
  record: Product;
  data: Data;
  itemKey: string;
  movementId?: string;
  onOpenOrder?: (order: Order) => void;
  onEdit?: (movement: Movement) => void;
  onDelete?: (movement: Movement, name: string) => void;
}) {
  const item = inventoryItemContext(data, record, itemKey);
  const preferred =
    (movementId &&
      data.movements.find((movement) => movement.id === movementId)) ||
    undefined;
  const inbound = preferred?.quantity && preferred.quantity > 0
    ? preferred
    : item?.inbound;
  if (!item && !inbound) {
    return <p className="hint">Esta unidad ya no está en stock.</p>;
  }
  const row = item?.row;
  const unitPhotos = uniquePhotoUrls([
    ...(inbound?.photos || []),
    ...(row && !row.movement_id
      ? data.movements
          .filter(
            (movement) =>
              movement.product_id === record.id &&
              movement.quantity > 0 &&
              (movement.config_key || '') === row.config_key &&
              (movement.location || '') === row.location,
          )
          .flatMap((movement) => movement.photos || [])
      : []),
  ]);
  const photos = unitPhotos.length
    ? unitPhotos
    : uniquePhotoUrls(record.photos);
  const kind = configuredKindOf(record);
  const config = row?.config || inbound?.config || {};
  let labels: Record<string, string> = {};
  if (kind && Object.keys(config).length) {
    try {
      labels = configLabels(kind, parseConfig(kind, config));
    } catch {
      labels = {};
    }
  } else if (isCabezadaProduct(record)) {
    const riendas = tryParseCabezadaConfig(config);
    if (riendas) labels = { Riendas: cabezadaRiendasLabel(riendas) };
  }
  const supplierId = row?.supplier_id || inbound?.supplier_id || '';
  const supplier = data.contacts.find((c) => c.id === supplierId);
  const loadPayments = inbound
    ? (data.entries || []).filter(
        (entry) =>
          entry.concept === 'pago_proveedor' &&
          (entry.stock_movement_id === inbound.id ||
            (entry.stock_movement_ids || []).includes(inbound.id)),
      )
    : [];
  // Con varios pagos (reparto entre socios), cada uno con lo que puso.
  const paidBy = !inbound?.cost_paid
    ? ''
    : loadPayments.length > 1
      ? loadPayments
          .map(
            (entry) =>
              `${actorName(data.partners, entry.partner_id) || 'Sin socio'} ${formatMoney(entry.amount, entry.currency || data.currency)}`,
          )
          .join(' · ')
      : actorName(data.partners, inbound.paid_partner_id) || 'Sin socio';
  const heading = stockItemHeading(record, config);
  const location = row?.location || inbound?.location || '';
  const unitCost = stockUnitCost(record, config, inbound?.unit_cost);
  return (
    <div className="pdp stock-item-detail">
      <StockItemPhotos urls={photos} name={record.name} />
      {inbound && (onEdit || onDelete) ? (
        <div className="pdp-actions">
          {onEdit ? (
            <button
              type="button"
              className="primary"
              onClick={() => onEdit(inbound)}
            >
              <Pencil size={16} /> Editar
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              className="secondary danger"
              disabled={!!row?.reserved}
              title={
                row?.reserved
                  ? 'No se puede borrar: hay pedidos que reservan esta unidad.'
                  : 'Borrar del stock'
              }
              onClick={() => onDelete(inbound, heading)}
            >
              <Trash2 size={16} /> Borrar
            </button>
          ) : null}
        </div>
      ) : null}
      <section
        className="form-section"
        style={{ borderTop: 0, marginTop: 0, paddingTop: 8 }}
      >
        <div className="pdp-facts stock-item-facts">
          <Fact
            label="Cantidad"
            value={unitsLabel(
              row?.quantity ?? inbound?.quantity ?? 0,
              record.unit,
            )}
          />
          {row ? (
            <>
              <Fact
                label="Disponible"
                value={unitsLabel(row.available, record.unit)}
              />
              {row.reserved ? (
                <Fact
                  label="Reservadas"
                  value={unitsLabel(row.reserved, record.unit)}
                />
              ) : null}
            </>
          ) : null}
          <Fact
            label="Dónde está"
            value={stockPlaceLabel(location) || 'Sin ubicación'}
          />
          <Fact
            label="Proveedor"
            value={supplier?.name || 'Sin proveedor'}
            pending={!supplier}
          />
          <Fact
            label={inbound?.unit_cost ? 'Precio costo · especial' : 'Precio costo · de lista'}
            value={
              unitCost.pending
                ? 'Pendiente de definir'
                : formatMoney(unitCost.cost, data.currency)
            }
            pending={unitCost.pending}
          />
          <Fact
            label="Costo al proveedor"
            value={inbound?.cost_paid ? 'Pagado' : 'Pendiente'}
            pending={!inbound?.cost_paid}
          />
          {paidBy ? <Fact label="Pagado por" value={paidBy} /> : null}
          {inbound?.reason ? (
            <Fact label="Motivo" value={inbound.reason} />
          ) : null}
          {inbound?.created_at ? (
            <Fact
              label="Ingreso"
              value={movementWhen(data.partners, inbound)}
            />
          ) : null}
          {Object.keys(labels).length ? (
            <>
              <h3 className="stock-item-facts-heading">Características</h3>
              {Object.entries(labels).map(([label, value]) => (
                <Fact key={label} label={label} value={value} />
              ))}
            </>
          ) : null}
        </div>
      </section>
      <section className="form-section">
        <div className="section-heading">
          <h3>Pedidos con este stock</h3>
          {row?.reserved ? (
            <span className="reserved-badge">
              {unitsLabel(row.reserved, record.unit)} reservadas
            </span>
          ) : null}
        </div>
        <StockReservationsList
          reservations={row?.reservations || []}
          data={data}
          onOpenOrder={onOpenOrder}
          unit={record.unit}
          emptyHint={`Ningún pedido reserva est${unitAgree('', record.unit)} ${unitWord(record.unit)}. Quedan tod${unitAgree('', record.unit)} disponibles para el próximo pedido.`}
        />
      </section>
    </div>
  );
}
export function StockOverview({
  record,
  data,
  onEdit,
  onOpen,
  onOpenOrder,
  onDelete,
}: {
  record: Product;
  data: Data;
  onEdit: (movement: Movement) => void;
  onOpen: (itemKey: string) => void;
  onOpenOrder?: (order: Order) => void;
  onDelete?: (movement: Movement, name: string) => void;
}) {
  const rows = stockLoadRows(
    data.movements,
    reservedHolds(data.orders, data.products),
    record.id,
  );
  const available = rows.reduce((sum, row) => sum + row.available, 0);
  const reserved = rows.reduce((sum, row) => sum + row.reserved, 0);
  const productReservations = aggregateStockReservations(
    rows.flatMap((row) => row.reservations),
  );
  const rowCosts = new Map(
    rows.map((row) => {
      const unit = stockUnitCost(
        record,
        row.config,
        data.movements.find((m) => m.id === row.movement_id)?.unit_cost,
      );
      return [
        row.key,
        { total: unit.cost * row.quantity, pending: unit.pending },
      ];
    }),
  );
  const placeCost = (placeId: string) =>
    rows
      .filter((row) => row.location === placeId)
      .reduce(
        (sum, row) => {
          const cost = rowCosts.get(row.key);
          return {
            total: sum.total + (cost?.total || 0),
            pending: sum.pending || !!cost?.pending,
          };
        },
        { total: 0, pending: false },
      );
  return (
    <div className="stock-overview">
      <div className="stock-current stock-summary">
        <div>
          <span>Disponible</span>
          <strong>
            {available} <small>{unitWord(record.unit, available)}</small>
          </strong>
          {reserved ? (
            <small className="stock-reserved-total">
              {unitsLabel(reserved, record.unit)}{' '}
              {unitAgree('reservad', record.unit, reserved)} · solo el resto
              se puede asignar a un pedido nuevo
            </small>
          ) : null}
        </div>
        <div className="stock-places">
          {STOCK_PLACES.map((place) => {
            const cost = placeCost(place.id);
            return (
              <span key={place.id}>
                {place.label}
                <span className="stock-place-value">
                  <b>{stockAtPlace(data.movements, record.id, place.id)}</b>
                  <em className={cost.pending ? 'pending-text' : undefined}>
                    {formatMoney(cost.total, data.currency)}
                    {cost.pending ? ' *' : ''}
                  </em>
                </span>
              </span>
            );
          })}
        </div>
      </div>
      <section className="form-section stock-product-orders">
        <div className="section-heading">
          <h3>Pedidos con este stock</h3>
          {reserved ? (
            <span className="reserved-badge">
              {unitsLabel(reserved, record.unit)}
            </span>
          ) : null}
        </div>
        <StockReservationsList
          reservations={productReservations}
          data={data}
          onOpenOrder={onOpenOrder}
          unit={record.unit}
          emptyHint={`Ningún pedido abierto o cerrado reserva ${unitWord(record.unit)} de este producto.`}
        />
      </section>
      {rows.length ? (
        rows.map((row) => {
          const inbound = loadInbound(data.movements, record.id, row);
          const title = stockItemHeading(record, row.config);
          return (
            <div
              className={`stock-item clickable-row${row.reserved ? ' is-reserved' : ''}`}
              key={row.key}
            >
              <button
                type="button"
                className="row-hit"
                aria-label={`Ver detalle de ${title.replace(/\n/g, ' ')}`}
                onClick={() => onOpen(row.key)}
              />
              <div className="stock-item-copy">
                <ProductPhoto
                  name={record.name}
                  url={inbound?.photos?.[0] || record.photos[0]}
                />
                <div>
                  <b>{title}</b>
                  <small>
                    {metaLine([
                      stockPlaceLabel(row.location),
                      data.contacts.find((c) => c.id === row.supplier_id)?.name,
                      inbound?.cost_paid
                        ? `Pagado · ${loadPayersLabel(data, inbound)}`
                        : inbound
                          ? COST_PENDING
                          : '',
                      inbound?.unit_cost ? 'Costo especial' : '',
                      inbound
                        ? actorName(data.partners, inbound.created_by)
                        : '',
                    ])}
                  </small>
                  {row.reservations.length ? (
                    <div className="stock-reserve-actions">
                      <span className="reserved-badge">
                        {unitsLabel(row.reserved, record.unit)}{' '}
                        {unitAgree('reservad', record.unit)} ·{' '}
                        {unitsLabel(row.available, record.unit)} libres
                      </span>
                      {row.reservations.map((reservation) => {
                        const order = data.orders.find(
                          (item) => item.id === reservation.orderId,
                        );
                        const customer = order
                          ? data.contacts.find(
                              (contact) => contact.id === order.customer_id,
                            )?.name
                          : '';
                        return (
                          <button
                            key={reservation.orderId}
                            type="button"
                            className="secondary stock-order-link"
                            title={`Pedido ${reservation.orderNumber}`}
                            disabled={!order || !onOpenOrder}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (order) onOpenOrder?.(order);
                            }}
                          >
                            {customer || reservation.orderNumber} ·{' '}
                            {unitsLabel(reservation.quantity, record.unit)}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="stock-item-side row-actions">
                <div className="stock-item-amounts">
                  <strong>
                    {row.quantity}{' '}
                    <small>{unitShort(record.unit, row.quantity)}</small>
                  </strong>
                  <small
                    className={
                      rowCosts.get(row.key)?.pending
                        ? 'pending-text'
                        : undefined
                    }
                    title={
                      rowCosts.get(row.key)?.pending
                        ? 'Hay costos sin definir en este producto.'
                        : `Costo total de est${unitAgree('', record.unit)} ${unitWord(record.unit)}`
                    }
                  >
                    {formatMoney(
                      rowCosts.get(row.key)?.total || 0,
                      data.currency,
                    )}
                    {rowCosts.get(row.key)?.pending ? ' *' : ''}
                  </small>
                </div>
                {inbound ? (
                  <button
                    type="button"
                    className="icon-button"
                    title="Editar registro"
                    aria-label="Editar registro"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(inbound);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                ) : null}
                {inbound && onDelete ? (
                  <button
                    type="button"
                    className="icon-button danger"
                    title={
                      row.reserved
                        ? 'No se puede borrar: hay pedidos que reservan esta unidad.'
                        : 'Borrar del stock'
                    }
                    aria-label={`Borrar ${title.replace(/\n/g, ' ')}`}
                    disabled={!!row.reserved}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(inbound, title.replace(/\n/g, ' · '));
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                ) : null}
              </div>
            </div>
          );
        })
      ) : (
        <p className="hint">
          Todavía no hay {unitWord(record.unit)}{' '}
          {unitAgree('cargad', record.unit)}.
        </p>
      )}
    </div>
  );
}
export function StockForm({
  record,
  data,
  save,
  movement,
  onConfigDirtyChange,
  onCancel,
  onRequestClose,
  onEditMovement,
}: {
  record: Product;
  data: Data;
  save: Save;
  movement?: Movement;
  onConfigDirtyChange?: (dirty: boolean) => void;
  onCancel?: () => void;
  onRequestClose?: () => void;
  onEditMovement?: (movement: Movement) => void;
}) {
  const configured = configuredKindOf(record);
  const isCabezada = isCabezadaProduct(record);
  const editing = !!movement;
  const initialRiendas = tryParseCabezadaConfig(movement?.config);
  const partners = data.partners.filter((partner) => !partner.archived);
  const [q, Q] = useState(
      movement ? String(Math.abs(movement.quantity)) : '1',
    ),
    [kind, K] = useState(movement && movement.quantity < 0 ? 'out' : 'in'),
    [place, setPlace] = useState(movement?.location || ''),
    [supplier, setSupplier] = useState(
      movement?.supplier_id || record.supplier_id || '',
    ),
    [reason, R] = useState(movement?.reason || ''),
    [photos, setPhotos] = useState<string[]>(movement?.photos || []),
    [riendas, setRiendas] = useState(
      initialRiendas ? String(initialRiendas.riendas) : '',
    ),
    [paidPartner, setPaidPartner] = useState(
      movement?.cost_paid ? movement.paid_partner_id || '' : '',
    ),
    [costMode, setCostMode] = useState(
      movement?.unit_cost ? 'especial' : 'de_lista',
    ),
    [specialCost, setSpecialCost] = useState(
      movement?.unit_cost ? decimal(movement.unit_cost) : '',
    ),
    [uploading, U] = useState(false),
    [config, setConfig] = useState<ProductConfig>(() => {
      if (!configured) return defaultConfig('montura');
      if (movement?.config && Object.keys(movement.config).length) {
        try {
          return parseConfig(configured, movement.config);
        } catch {
          return defaultConfig(configured);
        }
      }
      return defaultConfig(configured);
    }),
    [error, E] = useState(''),
    [busy, B] = useState(false);
  const configBaseline = useRef(snapshotConfig(config));
  useEffect(() => {
    onConfigDirtyChange?.(
      !!configured && snapshotConfig(config) !== configBaseline.current,
    );
  }, [configured, config, onConfigDirtyChange]);
  const cabezadaConfig =
    isCabezada && (riendas === '1' || riendas === '2')
      ? parseCabezadaConfig({ riendas: Number(riendas) })
      : null;
  const configKey = configured
    ? stockKey(configured, config)
    : cabezadaConfig
      ? cabezadaStockKey(cabezadaConfig)
      : '';
  const available = stockForConfig(
    data.movements,
    record.id,
    configKey,
    place || undefined,
  );
  const inbound = editing ? (movement?.quantity || 0) > 0 : kind === 'in';
  const listCost = stockUnitCost(
    record,
    configured ? config : cabezadaConfig || {},
  );
  // Pagos al proveedor cargados a mano que cubren esta carga (una compra
  // puede pagarse entre varios socios y repartirse en varias cargas).
  const coveringPayments = movement
    ? (data.entries || []).filter(
        (entry) =>
          entry.concept === 'pago_proveedor' &&
          (entry.stock_movement_ids || []).includes(movement.id),
      )
    : [];
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        B(true);
        try {
          if (configured) parseConfig(configured, config);
          if (!place) throw new Error('Elegí si el stock está en Ivan o Kriko.');
          const unitCost =
            inbound && costMode === 'especial' ? parseDecimal(specialCost) : 0;
          if (inbound && costMode === 'especial' && !unitCost)
            throw new Error('Precio costo: ingresá el costo especial.');
          if (inbound && paidPartner) {
            if (!partners.length)
              throw new Error(
                'Agregá un socio en Configuración para indicar quién pagó el costo.',
              );
            if (!partners.some((partner) => partner.id === paidPartner))
              throw new Error('Elegí el socio que pagó el costo al proveedor.');
          }
          const movementConfig = configured
            ? config
            : cabezadaConfig || undefined;
          const payment = inbound
            ? {
                cost_paid: paidPartner ? 1 : 0,
                paid_partner_id: paidPartner || '',
                cost_mode: costMode,
                unit_cost: unitCost,
              }
            : { cost_paid: 0, paid_partner_id: '' };
          await save(
            editing
              ? {
                  action: 'stock_update',
                  id: movement.id,
                  product_id: record.id,
                  quantity: Number(q),
                  reason,
                  location: place,
                  supplier_id: supplier,
                  config: movementConfig,
                  photos,
                  ...payment,
                }
              : {
                  action: 'stock',
                  product_id: record.id,
                  quantity: Number(q) * (kind === 'in' ? 1 : -1),
                  reason,
                  location: place,
                  supplier_id: supplier,
                  config: movementConfig,
                  photos,
                  ...payment,
                },
          );
        } catch (e) {
          E((e as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      <div className="stock-current">
        <span>
          {configured || cabezadaConfig ? 'Esta combinación' : 'Disponible'}
          {place ? ` · ${stockPlaceLabel(place)}` : ''}
          {cabezadaConfig
            ? ` · ${cabezadaRiendasLabel(cabezadaConfig)}`
            : ''}
        </span>
        <strong>
          {available} <small>{unitWord(record.unit, available)}</small>
        </strong>
      </div>
      {configured ? (
        <>
          <p className="hint">
            Elegí las variantes como en un pedido. Este movimiento no se asocia
            a un cliente.
          </p>
          <Configurator
            kind={configured}
            value={config}
            onChange={setConfig}
            movements={data.movements}
            productId={record.id}
            pricing={record.pricing}
            currency={data.currency}
            onError={E}
            onBusy={B}
          />
        </>
      ) : null}
      <div className="form-grid">
        {editing ? null : (
          <Field label="Movimiento">
            <Pick
              label="Movimiento"
              value={kind}
              onChange={K}
              options={[
                { value: 'in', label: 'Stock' },
                { value: 'out', label: 'Devolución' },
              ]}
            />
          </Field>
        )}
        {isCabezada ? (
          <Field label="Riendas">
            <Pick
              label="Riendas"
              value={riendas}
              onChange={setRiendas}
              options={[
                { value: '', label: 'Sin especificar' },
                ...CABEZADA_RIENDAS_OPTIONS.map((option) => ({
                  value: option.value,
                  label: option.label,
                })),
              ]}
            />
          </Field>
        ) : null}
        <Field label={`${unitInfo(record.unit).field} *`}>
          <input
            type="number"
            min="1"
            max="100000"
            required
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </Field>
        <Field label="Dónde está *">
          <Pick
            label="Dónde está"
            value={place}
            onChange={setPlace}
            options={STOCK_PLACES.map((item) => ({
              value: item.id,
              label: item.label,
            }))}
          />
        </Field>
        <Field label="Proveedor">
          <Pick
            label="Proveedor"
            value={supplier}
            onChange={setSupplier}
            options={[
              { value: '', label: 'Sin proveedor' },
              ...data.contacts
                .filter(
                  (c) =>
                    c.kind === 'supplier' &&
                    (!c.archived || c.id === supplier),
                )
                .map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </Field>
        {inbound && coveringPayments.length ? (
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <span>Pago al proveedor</span>
            <p className="stock-covered">
              {coveringPayments
                .map(
                  (entry) =>
                    `${actorName(data.partners, entry.partner_id) || 'Sin socio'} ${formatMoney(entry.amount, entry.currency || data.currency)}`,
                )
                .join(' · ')}
            </p>
            <small className="hint">
              Esta carga está cubierta por{' '}
              {coveringPayments.length === 1 ? 'ese pago' : 'esos pagos'} al
              proveedor. Se editan desde Estado de cuenta → Movimientos.
            </small>
          </div>
        ) : inbound ? (
          <Field label="Quién pagó el costo al proveedor">
            <Pick
              label="Quién pagó el costo al proveedor"
              value={paidPartner}
              onChange={setPaidPartner}
              options={[
                { value: '', label: 'Pendiente de pago' },
                ...partners.map((partner) => ({
                  value: partner.id,
                  label: partner.name,
                })),
              ]}
            />
            <small className="hint">
              {paidPartner
                ? 'Se registra un pago a proveedor por el costo de esta carga, a nombre de quien pagó.'
                : 'Si la compra la pagaron entre varios socios o cubre varias cargas, cargá los pagos desde Estado de cuenta → Movimientos y elegí las cargas que pagan.'}
            </small>
          </Field>
        ) : null}
        {inbound ? (
          <Field label="Precio costo">
            <Pick
              label="Precio costo"
              value={costMode}
              onChange={setCostMode}
              options={[
                {
                  value: 'de_lista',
                  label: `De lista · ${
                    listCost.pending
                      ? 'pendiente de definir'
                      : formatMoney(listCost.cost, data.currency)
                  }`,
                },
                { value: 'especial', label: 'Especial' },
              ]}
            />
          </Field>
        ) : null}
        {inbound && costMode === 'especial' ? (
          <Field label="Costo especial por unidad *">
            <input
              inputMode="decimal"
              required
              value={specialCost}
              onChange={(e) => setSpecialCost(e.target.value)}
              placeholder="0,00"
            />
          </Field>
        ) : null}
        <Field label="Motivo" wide>
          <input
            value={reason}
            onChange={(e) => R(e.target.value)}
            placeholder="Opcional"
          />
        </Field>
        <Field label="Foto de la unidad" wide>
          <Photos
            value={photos}
            max={4}
            camera
            onChange={setPhotos}
            onBusy={U}
            onError={E}
          />
        </Field>
      </div>
      {editing ? null : (
        <p className="hint">
          El movimiento queda registrado. Las correcciones se realizan editando
          el registro o con un movimiento inverso.
        </p>
      )}
      {editing ? null : (
        <>
          <h3 className="form-section">Últimos movimientos</h3>
          <p className="hint">
            Tocá el lápiz de un ingreso para editar ubicación, proveedor y quién
            pagó el costo.
          </p>
          {data.movements
            .filter((m) => m.product_id === record.id)
            .slice(0, 8)
            .map((m) => (
              <div className="history-line" key={m.id}>
                {m.photos?.[0] ? (
                  <ProductPhoto name={record.name} url={m.photos[0]} />
                ) : null}
                <span>
                  {m.reason || (m.quantity > 0 ? 'Stock' : 'Devolución')}
                  <small>
                    {metaLine([
                      stockPlaceLabel(m.location),
                      data.contacts.find((c) => c.id === m.supplier_id)?.name,
                      m.quantity > 0 && !m.order_id
                        ? m.cost_paid
                          ? `Pagado · ${loadPayersLabel(data, m)}`
                          : COST_PENDING
                        : '',
                    ])}
                  </small>
                  <small>{movementWhen(data.partners, m)}</small>
                </span>
                <b>
                  {m.quantity > 0 ? '+' : ''}
                  {m.quantity}
                </b>
                {onEditMovement && m.quantity > 0 && !m.order_id ? (
                  <button
                    type="button"
                    className="icon-button"
                    title="Editar stock y quién pagó el costo"
                    aria-label="Editar stock y quién pagó el costo"
                    onClick={() => onEditMovement(m)}
                  >
                    <Pencil size={16} />
                  </button>
                ) : null}
              </div>
            ))}
        </>
      )}
      {onCancel ? (
        <div className="form-footer" style={{ borderTop: 0, marginTop: 0 }}>
          <button type="button" className="secondary" onClick={onCancel}>
            Volver al detalle
          </button>
        </div>
      ) : null}
      <Footer
        busy={busy || uploading}
        label={editing ? 'Guardar cambios' : 'Registrar movimiento'}
        error={error}
        onCancel={onRequestClose}
      />
    </form>
  );
}
function PriceListsSettings({
  data,
  save,
  busy,
  setBusy,
  setError,
}: {
  data: Data;
  save: Save;
  busy: boolean;
  setBusy: (v: boolean) => void;
  setError: (v: string) => void;
}) {
  const lists = data.price_lists || [];
  const [name, setName] = useState('');
  const [discount, setDiscount] = useState('10');
  const [copiedId, setCopiedId] = useState('');
  const [drafts, setDrafts] = useState(() =>
    Object.fromEntries(
      lists.map((list) => [
        list.id,
        { name: list.name, discount: percent(list.discount) },
      ]),
    ),
  );
  useEffect(() => {
    setDrafts(
      Object.fromEntries(
        lists.map((list) => [
          list.id,
          { name: list.name, discount: percent(list.discount) },
        ]),
      ),
    );
  }, [data.price_lists]);
  async function run(body: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      await save(body);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="form-section">
      <h3>Listas de precios</h3>
      <p className="hint">
        Definí descuentos genéricos (Friends & Family, Organizaciones,
        Promoción, etc.). Se pueden aplicar al pedido o a cada ítem; en el
        producto podés fijar un precio exacto por lista. Cada lista activa
        tiene una página pública para compartir con organizaciones y un
        cashflow privado con los pedidos hechos con esa lista.
      </p>
      {lists.length ? (
        <ul className="settings-partners">
          {lists.map((list) => {
            const draft = drafts[list.id] || {
              name: list.name,
              discount: percent(list.discount),
            };
            return (
              <li key={list.id} className="settings-price-list-row">
                <input
                  aria-label={`Nombre de ${list.name}`}
                  value={draft.name}
                  disabled={!!list.archived}
                  onChange={(e) =>
                    setDrafts({
                      ...drafts,
                      [list.id]: { ...draft, name: e.target.value },
                    })
                  }
                />
                <label className="settings-partner-share">
                  <input
                    inputMode="decimal"
                    aria-label={`Descuento de ${list.name}`}
                    value={draft.discount}
                    disabled={!!list.archived}
                    onChange={(e) =>
                      setDrafts({
                        ...drafts,
                        [list.id]: { ...draft, discount: e.target.value },
                      })
                    }
                  />
                  <span>%</span>
                </label>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy || !!list.archived}
                  onClick={() => {
                    try {
                      void run({
                        action: 'price_list',
                        id: list.id,
                        name: draft.name.trim(),
                        discount: parsePercent(draft.discount, 'Descuento'),
                        archived: 0,
                      });
                    } catch (err) {
                      setError((err as Error).message);
                    }
                  }}
                >
                  Guardar
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      action: 'price_list',
                      id: list.id,
                      name: list.name,
                      discount: list.discount,
                      archived: list.archived ? 0 : 1,
                    })
                  }
                >
                  {list.archived ? 'Restaurar' : 'Archivar'}
                </button>
                {!list.archived ? (
                  <>
                    <a
                      className="secondary"
                      href={`${SITIO_LISTAS}/lista/${direccionLista(list)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Ver pública
                    </a>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      onClick={() => {
                        const url = `${SITIO_LISTAS}/lista/${direccionLista(list)}`;
                        void navigator.clipboard.writeText(url).then(
                          () => {
                            setError('');
                            setCopiedId(list.id);
                            window.setTimeout(() => {
                              setCopiedId((current) =>
                                current === list.id ? '' : current,
                              );
                            }, 2000);
                          },
                          () =>
                            setError(
                              'No se pudo copiar el enlace. Abrí “Ver pública” y copiá la URL.',
                            ),
                        );
                      }}
                    >
                      {copiedId === list.id ? 'Copiado' : 'Copiar enlace'}
                    </button>
                    {direccionCashflow(list) ? (
                      <div className="settings-price-list-cashflow">
                        <span>
                          <b>Cashflow de pedidos</b>
                          <small>
                            Pedidos con esta lista, sin costos. Enlace privado
                            para el reseller.
                          </small>
                        </span>
                        <a
                          className="secondary"
                          href={`${SITIO_LISTAS}/cashflow/${direccionCashflow(list)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Ver cashflow
                        </a>
                        <button
                          type="button"
                          className="secondary"
                          disabled={busy}
                          onClick={() => {
                            const url = `${SITIO_LISTAS}/cashflow/${direccionCashflow(list)}`;
                            const key = `cashflow-${list.id}`;
                            void navigator.clipboard.writeText(url).then(
                              () => {
                                setError('');
                                setCopiedId(key);
                                window.setTimeout(() => {
                                  setCopiedId((current) =>
                                    current === key ? '' : current,
                                  );
                                }, 2000);
                              },
                              () =>
                                setError(
                                  'No se pudo copiar el enlace. Abrí “Ver cashflow” y copiá la URL.',
                                ),
                            );
                          }}
                        >
                          {copiedId === `cashflow-${list.id}`
                            ? 'Copiado'
                            : 'Copiar enlace'}
                        </button>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="hint">Todavía no hay listas.</p>
      )}
      <form
        className="settings-partner-form"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            void run({
              action: 'price_list',
              name: name.trim(),
              discount: parsePercent(discount, 'Descuento'),
            }).then((ok) => {
              if (ok) {
                setName('');
                setDiscount('10');
              }
            });
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <div className="settings-partner-fields">
          <Field label="Nombre">
            <input
              value={name}
              placeholder="Ej. Organizaciones"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="%">
            <input
              inputMode="decimal"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </Field>
        </div>
        <button className="secondary" disabled={busy || !name.trim()}>
          {busy ? 'Guardando…' : 'Agregar lista'}
        </button>
      </form>
    </section>
  );
}

export function SettingsForm({
  data,
  save,
  user,
  onLogout,
}: {
  data: Data;
  save: Save;
  user?: { name: string; email: string };
  onLogout?: () => Promise<void>;
}) {
  const [currency, C] = useState(data.currency),
    [cat, S] = useState(data.categories[0]?.id || ''),
    [fields, F] = useState(
      JSON.stringify(data.categories[0]?.fields || [], null, 2),
    ),
    [partnerName, setPartnerName] = useState(''),
    [partnerShare, setPartnerShare] = useState(''),
    [shares, setShares] = useState(() =>
      Object.fromEntries(
        data.partners
          .filter((partner) => !partner.archived)
          .map((partner) => [partner.id, shareInput(partner.share)]),
      ),
    ),
    [emails, setEmails] = useState(() =>
      Object.fromEntries(
        data.partners
          .filter((partner) => !partner.archived)
          .map((partner) => [partner.id, partner.email || '']),
      ),
    ),
    [passwords, setPasswords] = useState<Record<string, string>>({}),
    [error, E] = useState(''),
    [busy, B] = useState(false);
  const partners = data.partners.filter((partner) => !partner.archived);
  useEffect(() => {
    setShares(
      Object.fromEntries(
        data.partners
          .filter((partner) => !partner.archived)
          .map((partner) => [partner.id, shareInput(partner.share)]),
      ),
    );
    setEmails(
      Object.fromEntries(
        data.partners
          .filter((partner) => !partner.archived)
          .map((partner) => [partner.id, partner.email || '']),
      ),
    );
  }, [data.partners]);
  function draftShare(value: string) {
    try {
      return parseShare(value);
    } catch {
      return null;
    }
  }
  const draftPartners = partners.map((partner) => ({
    ...partner,
    share: draftShare(shares[partner.id] ?? '') ?? 0,
  }));
  const newShare = draftShare(partnerShare);
  const draftTotal =
    sharesTotal(draftPartners) +
    (partnerName.trim() && newShare != null ? newShare : 0);
  const sharesReady =
    partners.every((partner) => draftShare(shares[partner.id] ?? '') != null) &&
    (!partnerName.trim() || newShare != null) &&
    (partners.length || partnerName.trim()) &&
    draftTotal === SHARE_TOTAL;
  async function run(body: Record<string, unknown>) {
    B(true);
    E('');
    try {
      await save(body);
      return true;
    } catch (e) {
      E((e as Error).message);
      return false;
    } finally {
      B(false);
    }
  }
  return (
    <div>
      <ErrorBox message={error} />
      {user ? (
        <div className="settings-session">
          <p className="hint">
            Sesión de {user.name}
            {user.email ? ` · ${user.email}` : ''}
          </p>
          {onLogout ? (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => void onLogout()}
            >
              Cerrar sesión
            </button>
          ) : null}
        </div>
      ) : null}
      <h3>Moneda comercial</h3>
      <p className="hint">
        Inicialmente ARS. Sólo puede cambiarse antes de cargar productos o
        pedidos; no realiza conversiones.
      </p>
      <div className="toolbar">
        <Pick
          label="Moneda"
          value={currency}
          onChange={C}
          options={options(['ARS', 'USD', 'EUR'])}
        />
        <button
          className="secondary"
          disabled={busy || data.products.length > 0 || data.orders.length > 0}
          onClick={() => run({ action: 'currency', currency })}
        >
          Guardar moneda
        </button>
      </div>
      <PriceListsSettings data={data} save={save} busy={busy} setBusy={B} setError={E} />
      <section className="form-section">
        <h3>Socios</h3>
        <p className="hint">
          Cada socio tiene un % de la ganancia. Los porcentajes deben sumar
          100%.
        </p>
        {partners.length ? (
          <ul className="settings-partners">
            {partners.map((partner) => (
              <li key={partner.id}>
                <span>{partner.name}</span>
                <label className="settings-partner-share">
                  <input
                    inputMode="decimal"
                    aria-label={`Porcentaje de ${partner.name}`}
                    value={shares[partner.id] ?? ''}
                    onChange={(e) =>
                      setShares({ ...shares, [partner.id]: e.target.value })
                    }
                  />
                  <span>%</span>
                </label>
              </li>
            ))}
            <li
              className={`settings-partners-total${
                draftTotal === SHARE_TOTAL ? '' : ' is-invalid'
              }`}
            >
              <span>Total</span>
              <strong>{shareLabel(draftTotal)}</strong>
            </li>
          </ul>
        ) : (
          <p className="hint">Todavía no hay socios.</p>
        )}
        <form
          className="settings-partner-form"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const next = [
                ...partners.map((partner) => ({
                  id: partner.id,
                  name: partner.name,
                  share: parseShare(shares[partner.id] ?? ''),
                })),
                ...(partnerName.trim()
                  ? [
                      {
                        name: partnerName.trim(),
                        share: parseShare(partnerShare),
                      },
                    ]
                  : []),
              ];
              void run({ action: 'partner_shares', partners: next }).then(
                (ok) => {
                  if (ok) {
                    setPartnerName('');
                    setPartnerShare('');
                  }
                },
              );
            } catch (err) {
              E((err as Error).message);
            }
          }}
        >
          <div className="settings-partner-fields">
            <Field label="Nombre">
              <input
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
              />
            </Field>
            <Field label="%">
              <input
                inputMode="decimal"
                value={partnerShare}
                onChange={(e) => setPartnerShare(e.target.value)}
              />
            </Field>
          </div>
          <button className="secondary" disabled={busy || !sharesReady}>
            {busy
              ? 'Guardando…'
              : partnerName.trim()
                ? 'Agregar socio'
                : 'Guardar porcentajes'}
          </button>
        </form>
      </section>
      <section className="form-section">
        <h3>Acceso de socios</h3>
        <p className="hint">
          Cada socio ingresa con email y contraseña. Dejá la contraseña en
          blanco para no cambiarla.
        </p>
        {partners.length ? (
          partners.map((partner) => (
            <form
              className="settings-partner-access"
              key={partner.id}
              onSubmit={(e) => {
                e.preventDefault();
                void run({
                  action: 'partner_access',
                  id: partner.id,
                  email: emails[partner.id] || '',
                  password: passwords[partner.id] || undefined,
                }).then((ok) => {
                  if (ok)
                    setPasswords({ ...passwords, [partner.id]: '' });
                });
              }}
            >
              <div className="settings-partner-access-head">
                <b>{partner.name}</b>
                <small>
                  {partner.has_password ? 'Acceso activo' : 'Sin contraseña'}
                </small>
              </div>
              <div className="settings-partner-fields settings-partner-access-fields">
                <Field label="Email">
                  <input
                    type="email"
                    required
                    value={emails[partner.id] || ''}
                    onChange={(e) =>
                      setEmails({ ...emails, [partner.id]: e.target.value })
                    }
                  />
                </Field>
                <Field
                  label={
                    partner.has_password
                      ? 'Nueva contraseña'
                      : 'Contraseña'
                  }
                >
                  <input
                    type="password"
                    autoComplete="new-password"
                    placeholder={
                      partner.has_password
                        ? 'Dejá en blanco para no cambiar'
                        : 'Mínimo 8 caracteres'
                    }
                    value={passwords[partner.id] || ''}
                    onChange={(e) =>
                      setPasswords({
                        ...passwords,
                        [partner.id]: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
              <button className="secondary" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar acceso'}
              </button>
            </form>
          ))
        ) : (
          <p className="hint">Todavía no hay socios.</p>
        )}
      </section>
      <section className="form-section">
        <h3>Características por categoría</h3>
        <p className="hint">
          Definí campos y valores permitidos. Una lista vacía permite texto
          libre. Los pedidos anteriores conservan sus características.
        </p>
        <Pick
          label="Categoría a configurar"
          value={cat}
          onChange={(v) => {
            S(v);
            F(
              JSON.stringify(
                data.categories.find((c) => c.id === v)?.fields || [],
                null,
                2,
              ),
            );
          }}
          options={data.categories.map((c) => ({ value: c.id, label: c.name }))}
        />
        <div className="category-fields">
          {(() => {
            try {
              const current = JSON.parse(fields) as {
                name: string;
                values: string[];
              }[];
              return current.map((field, i) => (
                <div className="category-field" key={i}>
                  <Field label="Característica">
                    <input
                      value={field.name}
                      onChange={(e) =>
                        F(
                          JSON.stringify(
                            current.map((f, n) =>
                              n === i ? { ...f, name: e.target.value } : f,
                            ),
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field label="Valores separados por coma">
                    <input
                      value={field.values.join(',')}
                      onChange={(e) =>
                        F(
                          JSON.stringify(
                            current.map((f, n) =>
                              n === i
                                ? {
                                    ...f,
                                    values: e.target.value
                                      ? e.target.value.split(',')
                                      : [],
                                  }
                                : f,
                            ),
                          ),
                        )
                      }
                    />
                  </Field>
                  <button
                    className="icon-button"
                    aria-label="Quitar característica"
                    onClick={() =>
                      F(JSON.stringify(current.filter((_, n) => n !== i)))
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ));
            } catch {
              return null;
            }
          })()}
        </div>
        <button
          className="secondary"
          onClick={() =>
            F(JSON.stringify([...JSON.parse(fields), { name: '', values: [] }]))
          }
        >
          <Plus size={16} /> Agregar característica
        </button>
        <div className="form-footer">
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              run({
                action: 'category',
                id: cat,
                fields: JSON.parse(fields).map(
                  (f: { name: string; values: string[] }) => ({
                    ...f,
                    values: f.values.map((v) => v.trim()).filter(Boolean),
                  }),
                ),
              })
            }
          >
            Guardar características
          </button>
        </div>
      </section>
    </div>
  );
}
