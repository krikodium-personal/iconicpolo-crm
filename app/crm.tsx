'use client';
import Image from 'next/image';
import {
  useCallback,
  useEffect,
  useRef,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import type { LucideIcon } from 'lucide-react';
import {
  ListTodo,
  Ticket,
  Package,
  Users,
  Truck,
  ShoppingBag,
  Plus,
  ArrowUpRight,
  Search,
  Settings,
  Archive,
  RotateCcw,
  ArrowDownUp,
  Trash2,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ArrowRight,
  ChartLine,
  Check,
  Pencil,
  LogOut,
  FileText,
} from 'lucide-react';
import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
  SidebarFooter,
} from '@/components/ui/sidebar';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import { AuthSkeleton, ModuleSkeleton } from './screen-skeletons';
import { CrmLink } from './crm-nav';
import { NotificationsBell } from './notifications';
import { ClientFilters } from './client-filters';
import { SolicitudOrderPicker } from './solicitud-picker';
import {
  EMPTY_CLIENT_FILTER,
  matchesClientFilter,
  purchasesByCustomer,
  type ClientFilter,
} from '@/lib/client-filter';
import { TasksBoard } from './tasks';
import {
  ContactForm,
  ProductForm,
  ProductDetail,
  ProductBulkBar,
  OrderForm,
  OrderDetail,
  StockForm,
  StockOverview,
  StockItemDetail,
  SettingsForm,
  whatsapp,
  whatsappGroup,
} from './forms';
import { BUILD } from '@/lib/build';
import type { OrderPrefill } from '@/lib/solicitud';
import {
  AccountBoard,
  MovementDetail,
  MovementForm,
  movementTitle,
} from './account';
import { canEditMovement, type MovementRef } from '@/lib/account';
import { AuthScreen } from './login';
import {
  StatusMenu,
  OrderPayMenu,
  OrderDeliveryMenu,
  ProductPhoto,
  Pick,
  ErrorBox,
  SelectCheck,
} from './ui';
import {
  formatMoney,
  friendsPrice,
  margin,
  orderDiscountPercent,
  percentLabel,
} from '@/lib/money';
import {
  describeConfigured,
  extraTotals,
  isConfiguredCategory,
  isConfiguredProduct,
  configuredKindOf,
  parseConfig,
  reservedHolds,
  stockAvailability,
  stockLoadRows,
  findStockLoad,
} from '@/lib/configure';
import {
  cabezadaRiendasLabel,
  isCabezadaProduct,
  tryParseCabezadaConfig,
} from '@/lib/cabezada';
import { TypeCards, TypeConfigForm } from './type-config';
import {
  ORDER_STATUSES,
  orderIsLive,
  orderIsLocked,
  orderIsQuote,
  orderIsSponsor,
  orderPipelineStatus,
  formatDate,
  quantityLabel,
  todayInBuenosAires,
  type Data,
  type Contact,
  type Product,
  type Order,
  type Movement,
  type Partner,
  type AccountView,
  type PriceList,
} from '@/lib/types';
import {
  itemListUnitPrice,
  orderPriceList,
  priceListLabel,
} from '@/lib/order-pricing';
import { taskIsOpen, tasksNeedAttention } from '@/lib/tasks';
import { VouchersBoard } from './vouchers';

const nav: { id: string; title: string; short: string; icon: LucideIcon }[] = [
  {
    id: 'dashboard',
    title: 'Estado de cuenta',
    short: 'Inicio',
    icon: ChartLine,
  },
  { id: 'pedidos', title: 'Pedidos', short: 'Pedidos', icon: ShoppingBag },
  { id: 'tareas', title: 'Tareas', short: 'Tareas', icon: ListTodo },
  {
    id: 'productos',
    title: 'Productos / Stock',
    short: 'Productos',
    icon: Package,
  },
  { id: 'clientes', title: 'Clientes', short: 'Clientes', icon: Users },
  { id: 'vouchers', title: 'Vouchers', short: 'Vouchers', icon: Ticket },
  {
    id: 'proveedores',
    title: 'Proveedores',
    short: 'Proveedores',
    icon: Truck,
  },
];
type Panel =
  | { type: 'supplier' | 'customer'; record?: Contact }
  | { type: 'product'; record?: Product; editing?: boolean }
  | {
      type: 'order';
      record?: Order;
      editing?: boolean;
      quote?: boolean;
      /** Borrador traído de una solicitud del sitio. */
      prefill?: OrderPrefill;
    }
  | {
      type: 'stock';
      record: Product;
      movement?: Movement;
      back?: 'inventory';
      itemKey?: string;
    }
  | { type: 'inventory'; record: Product; itemKey?: string; movementId?: string }
  | {
      type: 'movement';
      source: MovementRef['source'];
      id?: string;
      order_id?: string;
      editing?: boolean;
    }
  | { type: 'settings' };
type SessionUser = { id: string; name: string; email: string };
type AuthMode = 'loading' | 'setup' | 'login' | 'ready';
function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'IC';
}
function panelIdentity(panel: Panel | null) {
  if (!panel) return '';
  if (panel.type === 'stock') {
    return `stock:${panel.record.id}:${panel.movement?.id || 'new'}`;
  }
  if (panel.type === 'inventory') {
    return `inventory:${panel.record.id}:${panel.itemKey || 'list'}:${panel.movementId || ''}`;
  }
  if (panel.type === 'order') {
    return `order:${panel.record?.id || panel.prefill?.solicitud_id || 'new'}:${panel.editing ? 'edit' : panel.quote ? 'quote' : 'view'}`;
  }
  if (panel.type === 'movement') {
    return `movement:${panel.source}:${panel.id || panel.order_id || 'legacy'}:${panel.editing ? 'edit' : 'view'}`;
  }
  return panel.type;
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
  const inbound =
    data.movements.find((movement) => movement.id === row.movement_id) ||
    data.movements.find(
      (movement) =>
        movement.product_id === record.id &&
        movement.quantity > 0 &&
        !movement.order_id &&
        (movement.config_key || '') === row.config_key &&
        (movement.location || '') === row.location,
    );
  const described = describeConfigured(record, row.config);
  const cabezada = isCabezadaProduct(record)
    ? tryParseCabezadaConfig(row.config)
    : null;
  const title = cabezada
    ? `${record.name} · ${cabezadaRiendasLabel(cabezada)}`
    : (described.split('\n')[0] || record.name).trim() || record.name;
  return {
    row,
    inbound,
    title,
  };
}
/** Product catalog supplier, falling back to latest inbound stock movement. */
function catalogSupplierId(
  product: Product,
  movements: Movement[],
) {
  if (product.supplier_id) return product.supplier_id;
  const inbound = movements.find(
    (movement) =>
      movement.product_id === product.id &&
      movement.quantity > 0 &&
      !!movement.supplier_id,
  );
  return inbound?.supplier_id || '';
}
function availableProductStock(data: Data, productId: string) {
  return stockAvailability(
    data.movements,
    reservedHolds(data.orders, data.products),
    productId,
  ).reduce((sum, row) => sum + row.available, 0);
}
type Archived = {
  entity: 'products' | 'orders' | 'contacts';
  record: Product | Order | Contact;
};
const PENDING = 'Pendiente de definir';
function isPending(value: string | undefined) {
  return value === PENDING;
}
function ProductCard({
  product,
  categoryName,
  supplierName,
  selected,
  archived,
  money,
  stockAvailable,
  onOpen,
  onToggle,
  onStock,
  archiveButton,
}: {
  product: Product;
  categoryName?: string;
  supplierName?: string;
  selected: boolean;
  archived: boolean;
  money: (n: number, tentativo?: boolean) => React.ReactNode;
  stockAvailable: number;
  onOpen: () => void;
  onToggle: (checked: boolean) => void;
  onStock: () => void;
  archiveButton: ReactNode;
}) {
  const costPending = isPending(product.attributes.Costo);
  const pricePending = isPending(product.attributes['Precio de lista']);
  const ffPending = isPending(product.attributes['Precio F&F']);
  const ff = friendsPrice(product);
  const listMargin =
    costPending || pricePending ? null : margin(product.price, product.cost);
  const ffDiscount =
    !ffPending && product.price
      ? Math.round((1 - ff / product.price) * 10000) / 100
      : null;
  return (
    <article
      className={`record-card clickable-row${selected ? ' is-selected' : ''}`}
    >
      <button
        type="button"
        className="row-hit"
        aria-label={`Ver ficha de ${product.name}`}
        onClick={onOpen}
      />
      <div className="record-card-top">
        <div className="row-select">
          <SelectCheck
            label={`Seleccionar ${product.name}`}
            checked={selected}
            onChange={onToggle}
          />
        </div>
        <ProductPhoto name={product.name} url={product.photos[0]} />
        <div className="record-card-id">
          <span className="record-link">{product.name}</span>
          <small>
            {isConfiguredProduct(product) ? 'Configurable' : product.sku}
          </small>
          <small className={supplierName ? undefined : 'pending-text'}>
            {[categoryName, supplierName || 'Sin proveedor']
              .filter(Boolean)
              .join(' · ')}
          </small>
        </div>
      </div>
      <div className="record-card-meta">
        <span className={`stock-pill ${stockAvailable <= 2 ? 'low' : ''}`}>
          {quantityLabel(stockAvailable, product.unit)}
        </span>
        <div className="row-actions">
          {!archived && (
            <button
              type="button"
              className="icon-button"
              title="Registrar movimiento"
              aria-label={`Registrar stock de ${product.name}`}
              onClick={onStock}
            >
              <ArrowDownUp size={17} />
            </button>
          )}
          {archiveButton}
        </div>
      </div>
      <dl className="record-card-facts">
        <div>
          <dt>Costo</dt>
          <dd className="amount">
            {costPending ? (
              <span className="pending-text">Pendiente</span>
            ) : (
              money(product.cost)
            )}
          </dd>
        </div>
        <div>
          <dt>Lista</dt>
          <dd className="amount">
            {pricePending ? (
              <span className="pending-text">Pendiente</span>
            ) : (
              money(product.price)
            )}
          </dd>
        </div>
        <div>
          <dt>F&F</dt>
          <dd className="amount">
            {ffPending ? (
              <span className="pending-text">Pendiente</span>
            ) : (
              money(ff)
            )}
            {ffDiscount != null ? <small>{ffDiscount}% dto.</small> : null}
          </dd>
        </div>
        <div>
          <dt>Margen</dt>
          <dd className="amount">
            {listMargin == null ? (
              <span className="pending-text">Pendiente</span>
            ) : (
              `${listMargin}%`
            )}
          </dd>
        </div>
      </dl>
    </article>
  );
}
function ContactCard({
  contact,
  productCount,
  lastPurchase,
  orderCount,
  archiveButton,
  onOpen,
}: {
  contact: Contact;
  productCount?: number;
  lastPurchase?: string;
  orderCount?: number;
  archiveButton: ReactNode;
  onOpen: () => void;
}) {
  const supplier = contact.kind === 'supplier';
  return (
    <article className="record-card clickable-row">
      <button
        type="button"
        className="row-hit"
        aria-label={`Ver ficha de ${contact.name}`}
        onClick={onOpen}
      />
      <div className="record-card-top">
        <span className="avatar">{initials(contact.name)}</span>
        <div className="record-card-id">
          <span className="record-link">{contact.name}</span>
          <small>
            {contact.contact || 'Sin persona de contacto'}
            {supplier && contact.title ? ` · ${contact.title}` : ''}
          </small>
        </div>
        <div className="record-card-meta record-card-meta-inline">
          <div className="row-actions">{archiveButton}</div>
        </div>
      </div>
      <div className="record-card-links">
        {contact.phone ? (
          <a
            className="contact-phone"
            href={whatsapp(contact.phone) || '#'}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={15} />
            {contact.phone}
          </a>
        ) : null}
        {supplier && whatsappGroup(contact.whatsapp_group) ? (
          <a
            className="contact-phone"
            href={whatsappGroup(contact.whatsapp_group) || '#'}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={15} />
            Grupo WhatsApp
          </a>
        ) : null}
        {contact.email ? (
          <a className="email" href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
        ) : (
          <small>Sin email</small>
        )}
        {contact.website ? (
          <a
            className="email"
            href={contact.website}
            target="_blank"
            rel="noreferrer"
          >
            Página web ↗
          </a>
        ) : null}
      </div>
      <dl className="record-card-facts">
        <div>
          <dt>Ubicación</dt>
          <dd>{contact.address || 'Sin dirección'}</dd>
        </div>
        <div>
          <dt>{supplier ? 'Productos' : 'Última compra'}</dt>
          <dd>
            {supplier
              ? `${productCount ?? 0} productos`
              : lastPurchase || 'Sin compras'}
            {!supplier ? <small>{orderCount ?? 0} pedidos</small> : null}
          </dd>
        </div>
      </dl>
    </article>
  );
}
function discountLabel(
  order: Order,
  products: Product[] = [],
  lists: PriceList[] = [],
) {
  const list = orderPriceList(order, lists);
  const voucher = order.voucher_code
    ? `Voucher ${order.voucher_code}${
        order.voucher_discount ? ` · ${percentLabel(order.voucher_discount)}` : ''
      }`
    : '';
  if (list) return [`${priceListLabel(list)} dto.`, voucher].filter(Boolean).join(' + ');
  if (voucher) return voucher;
  const pct = orderDiscountPercent({
    total: order.total,
    items: order.items.map((item) => ({
      unit_price: item.unit_price,
      quantity: item.quantity,
      list_unit_price: itemListUnitPrice(
        item,
        products.find((product) => product.id === item.product_id),
      ),
    })),
  });
  if (pct <= 0) return '';
  return `${pct.toLocaleString('es-AR')}% dto.`;
}
function orderUnits(order: Order) {
  return order.items.reduce((total, item) => total + item.quantity, 0);
}
function unitsLabel(quantity: number) {
  return quantity === 1 ? '1 ud.' : `${quantity} uds.`;
}
function cardDate(value: string) {
  return value ? formatDate(value) : '';
}
function orderIsOpen(order: Order) {
  return orderIsLive(order) && !orderIsLocked(order.status);
}
function openOrderClass(order: Order) {
  if (!orderIsOpen(order)) return '';
  const delivery = /^\d{4}-\d{2}-\d{2}/.test(order.delivery || '')
    ? order.delivery.slice(0, 10)
    : '';
  const today = todayInBuenosAires();
  if (delivery && delivery < today) return 'order-open order-overdue';
  if (delivery === today) return 'order-open order-due-today';
  return 'order-open';
}
/** Clases de fila en listados: abiertos + cotizaciones en gris clarito. */
function orderListClass(order: Order) {
  const open = openOrderClass(order);
  if (!orderIsQuote(order.status)) return open;
  return [open, 'order-quote'].filter(Boolean).join(' ');
}
function OrderCard({
  order,
  customerName,
  money,
  products = [],
  priceLists = [],
  compact = false,
  archiveButton,
  deleteButton,
  onOpen,
  onStatus,
  onPay,
  onDelivery,
  partners,
}: {
  order: Order;
  customerName: string;
  money: (n: number, tentativo?: boolean) => React.ReactNode;
  products?: Product[];
  priceLists?: PriceList[];
  compact?: boolean;
  archiveButton: ReactNode;
  deleteButton?: ReactNode;
  onOpen: () => void;
  onStatus: (status: string) => Promise<void>;
  onPay: (
    pay: string,
    paid?: number,
    paid_partner_id?: string,
    cost_partner_id?: string,
  ) => Promise<void>;
  onDelivery: (delivery: string) => Promise<void>;
  partners: Partner[];
}) {
  const units = orderUnits(order);
  const discount = discountLabel(order, products, priceLists);
  const sponsor = orderIsSponsor(order);
  return (
    <article
      className={`record-card clickable-row ${compact ? '' : orderListClass(order)}`}
    >
      <button
        type="button"
        className="row-hit"
        aria-label={`Abrir ${customerName || order.number}`}
        onClick={onOpen}
      />
      <div className="record-card-top">
        <div className="record-card-id">
          <span className="record-link">{customerName || 'Sin cliente'}</span>
          <small>
            {order.number} · {cardDate(order.date) || order.date}
          </small>
        </div>
        {sponsor ? (
          <span className="sponsor-badge">Sponsoreo</span>
        ) : discount ? (
          <span className="discount-badge">{discount}</span>
        ) : null}
        <div className="record-card-meta record-card-meta-inline">
          <div className="row-actions">
            {compact ? (
              <button
                type="button"
                aria-label={`Abrir ${customerName || order.number}`}
                className="icon-button"
                onClick={onOpen}
              >
                <ChevronRight size={18} />
              </button>
            ) : (
              <>
                {archiveButton}
                {deleteButton}
              </>
            )}
          </div>
        </div>
      </div>
      <div className="record-card-status">
        <StatusMenu
          value={order.status}
          title="Estado del pedido"
          description="Las cotizaciones no reservan stock ni entran en cuenta. El stock reservado se descuenta cuando el pedido está entregado."
          options={[...ORDER_STATUSES]}
          onPick={onStatus}
        />
        {!orderIsQuote(order.status) ? (
          <>
            {!sponsor ? (
              <OrderPayMenu
                order={order}
                partners={partners}
                onChange={onPay}
              />
            ) : null}
            <OrderDeliveryMenu
              delivery={order.delivery}
              status={order.status}
              onChange={onDelivery}
            />
          </>
        ) : null}
      </div>
      <dl className={`record-card-facts${compact ? ' facts-compact' : ''}`}>
        <div>
          <dt>Productos</dt>
          <dd>{unitsLabel(units)}</dd>
        </div>
        {sponsor ? (
          <div>
            <dt>Inversión</dt>
            <dd className="amount">{money(order.cost)}</dd>
          </div>
        ) : (
          <>
            <div>
              <dt>Total</dt>
              <dd className="amount">{money(order.total)}</dd>
            </div>
            {!orderIsQuote(order.status) ? (
              <div>
                <dt>Cobrado</dt>
                <dd className="amount">{money(order.paid)}</dd>
              </div>
            ) : null}
            <div>
              <dt>Ganancia</dt>
              <dd className="amount">
                {money(order.total - order.cost, orderIsQuote(order.status))}
              </dd>
            </div>
          </>
        )}
      </dl>
    </article>
  );
}
function OpenOrdersCarousel({
  orders,
  renderCard,
}: {
  orders: Order[];
  renderCard: (order: Order) => ReactNode;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
  });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const sync = useCallback(() => {
    if (!emblaApi) return;
    setCanPrev(emblaApi.canScrollPrev());
    setCanNext(emblaApi.canScrollNext());
  }, [emblaApi]);
  useEffect(() => {
    if (!emblaApi) return;
    sync();
    emblaApi.on('reInit', sync);
    emblaApi.on('select', sync);
    return () => {
      emblaApi.off('reInit', sync);
      emblaApi.off('select', sync);
    };
  }, [emblaApi, sync]);
  return (
    <section className="panel open-orders">
      <div className="panel-heading">
        <h2>Pedidos activos ({orders.length})</h2>
        <div className="open-orders-tools">
          {orders.length > 1 ? (
            <div className="open-orders-nav">
              <button
                type="button"
                className="icon-button"
                aria-label="Ver pedido anterior"
                disabled={!canPrev}
                onClick={() => emblaApi?.scrollPrev()}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Ver pedido siguiente"
                disabled={!canNext}
                onClick={() => emblaApi?.scrollNext()}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          ) : null}
          <CrmLink href="/pedidos">
            Ver todos <ArrowUpRight size={15} />
          </CrmLink>
        </div>
      </div>
      {orders.length ? (
        <div className="open-orders-viewport" ref={emblaRef}>
          <div className="open-orders-track">
            {orders.map((order) => (
              <div className="open-orders-slide" key={order.id}>
                {renderCard(order)}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="hint open-orders-empty">
          No hay pedidos activos.
        </p>
      )}
    </section>
  );
}
async function post(body: Record<string, unknown>) {
  const r = await fetch('/api/crm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = (await r.json()) as {
    error?: string;
    updated?: number;
    skipped?: number;
    id?: string;
  };
  if (!r.ok) throw new Error(result.error || 'No se pudo guardar.');
  return result;
}
export default function CRM({
  module,
  initialFilter = 'all',
  accountView = 'board',
  accountYear,
  solicitud,
  agregar,
}: {
  module: string;
  initialFilter?: string;
  accountView?: AccountView;
  accountYear?: number;
  solicitud?: string;
  agregar?: boolean;
}) {
  const viewModule = module === 'tablero' ? 'dashboard' : module;
  const [data, D] = useState<Data | null>(null),
    [error, E] = useState(''),
    [notice, setNotice] = useState<{ id: number; text: string } | null>(null),
    [panel, P] = useState<Panel | null>(null),
    [query, Q] = useState(''),
    [filter, F] = useState(initialFilter),
    [archived, A] = useState(false),
    [clientFilter, setClientFilter] = useState<ClientFilter>(EMPTY_CLIENT_FILTER),
    [deletedList, setDeletedList] = useState(false),
    [confirm, C] = useState<Archived | null>(null),
    [remove, setRemove] = useState<
      | { type: 'order'; record: Order }
      | { type: 'restore-order'; record: Order }
      | { type: 'stock'; name: string; movementId: string }
      | { type: 'supplier'; record: Contact }
      | null
    >(null),
    [configDirty, setConfigDirty] = useState(false),
    [discardOpen, setDiscardOpen] = useState(false),
    /** Solicitud a sumar a un pedido existente, mientras se elige el pedido. */
    [solicitudAgregar, setSolicitudAgregar] = useState<OrderPrefill | null>(null),
    [busy, B] = useState(false),
    [selected, S] = useState<string[]>([]),
    [stocked, T] = useState(false),
    [user, setUser] = useState<SessionUser | null>(null),
    [authMode, setAuthMode] = useState<AuthMode>('loading'),
    [setupPartners, setSetupPartners] = useState<
      { id: string; name: string }[]
    >([]);
  const loadSession = useCallback(async () => {
    const response = await fetch('/api/auth/me', { cache: 'no-store' });
    const body = (await response.json()) as {
      user: SessionUser | null;
      setup?: boolean;
      partners?: { id: string; name: string }[];
      error?: string;
    };
    if (!response.ok)
      throw new Error(body.error || 'No se pudo verificar el acceso.');
    if (body.user) {
      setUser(body.user);
      setAuthMode('ready');
      setSetupPartners([]);
      return true;
    }
    setUser(null);
    setAuthMode(body.setup ? 'setup' : 'login');
    setSetupPartners(body.partners || []);
    D(null);
    return false;
  }, []);
  const refresh = useCallback(async () => {
    const response = await fetch('/api/crm', { cache: 'no-store' });
    const next = (await response.json()) as Data & { error?: string };
    if (response.status === 401) {
      D(null);
      await loadSession();
      throw new Error(next.error || 'Tenés que ingresar.');
    }
    if (!response.ok) throw new Error(next.error);
    D(next);
    return next;
  }, [loadSession]);
  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    D(null);
    P(null);
    await loadSession();
  }
  const N = (text: string) => {
    setNotice(text ? { id: Date.now(), text } : null);
  };
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    // oxlint-disable-next-line react/react-compiler -- Session and D1 data load together.
    void loadSession()
      .then((ok) => (ok ? refresh() : undefined))
      .catch((e) => E(e.message));
  }, [loadSession, refresh]);
  useEffect(() => {
    F(initialFilter);
    Q('');
    A(false);
    setDeletedList(false);
    S([]);
    T(false);
    P(null);
    C(null);
    setRemove(null);
  }, [module, initialFilter]);
  // El botón "Crear el pedido" del mail al taller llega con ?solicitud=<id>.
  // Se trae una sola vez, cuando ya hay sesión y datos, y abre el formulario
  // de pedido nuevo cargado. No guarda nada: lo confirma Christian.
  const solicitudPedida = useRef('');
  useEffect(() => {
    if (!solicitud || authMode !== 'ready' || !data) return;
    if (solicitudPedida.current === solicitud) return;
    solicitudPedida.current = solicitud;
    void (async () => {
      try {
        const response = await fetch(
          `/api/solicitud?id=${encodeURIComponent(solicitud)}`,
          { cache: 'no-store' },
        );
        const body = (await response.json()) as OrderPrefill & { error?: string };
        if (!response.ok) throw new Error(body.error || 'No se pudo leer la solicitud.');
        if (agregar) setSolicitudAgregar(body);
        else P({ type: 'order', prefill: body });
      } catch (e) {
        E(e instanceof Error ? e.message : 'No se pudo leer la solicitud.');
      }
    })();
  }, [solicitud, agregar, authMode, data]);
  useEffect(() => {
    const context = (
      document as Document & {
        modelContext?: {
          registerTool: (
            tool: unknown,
            options: { signal: AbortSignal },
          ) => void;
        };
      }
    ).modelContext;
    if (!context) return;
    const life = new AbortController();
    try {
      context.registerTool(
        {
          name: 'start_crm_record',
          title: 'Abrir un formulario de Iconic CRM',
          description:
            'Abre el formulario para crear un cliente, proveedor, producto o pedido. No guarda datos.',
          inputSchema: {
            type: 'object',
            properties: {
              entity: {
                type: 'string',
                enum: ['customer', 'supplier', 'product', 'order'],
              },
            },
            required: ['entity'],
            additionalProperties: false,
          },
          annotations: { readOnlyHint: false, untrustedContentHint: false },
          execute(input: unknown) {
            if (
              !input ||
              typeof input !== 'object' ||
              !('entity' in input) ||
              !['customer', 'supplier', 'product', 'order'].includes(
                String(input.entity),
              )
            )
              throw new Error('Entidad inválida.');
            P({
              type: input.entity as
                | 'customer'
                | 'supplier'
                | 'product'
                | 'order',
            });
            return { opened: input.entity, saved: false };
          },
        },
        { signal: life.signal },
      );
    } catch {
      /* Optional browser capability. */
    }
    return () => life.abort();
  }, []);
  const openPanel = panelIdentity(panel);
  useEffect(() => {
    setConfigDirty(false);
    setDiscardOpen(false);
  }, [openPanel]);
  function closePanel() {
    setDiscardOpen(false);
    setConfigDirty(false);
    P(null);
  }
  function requestClosePanel(details?: { cancel: () => void }) {
    if (configDirty) {
      details?.cancel();
      setDiscardOpen(true);
      return;
    }
    if (panel?.type === 'inventory' && panel.itemKey) {
      details?.cancel();
      const record =
        data?.products.find((p) => p.id === panel.record.id) ?? panel.record;
      P({ type: 'inventory', record });
      return;
    }
    closePanel();
  }
  async function patchOrder(order: Order, body: Record<string, unknown>) {
    try {
      await post({
        action: 'order_quick',
        id: order.id,
        version: order.version,
        ...body,
      });
      N('Cambios guardados.');
      const next = await refresh();
      if (panel?.type === 'order' && panel.record?.id === order.id) {
        const updated = next.orders.find((item) => item.id === order.id);
        if (updated) P({ ...panel, record: updated });
      }
    } catch (e) {
      E((e as Error).message);
      throw e;
    }
  }
  async function save(body: Record<string, unknown>) {
    const result = await post(body);
    N('Cambios guardados.');
    try {
      const next = await refresh();
      if (body.action === 'order' || body.action === 'reopen') {
        const id =
          (typeof result.id === 'string' && result.id) ||
          (typeof body.id === 'string' && body.id) ||
          '';
        const updated = next.orders.find((order) => order.id === id);
        if (updated) {
          P({ type: 'order', record: updated });
          return;
        }
      }
      if (body.action === 'product' && typeof body.id === 'string') {
        const updated = next.products.find((p) => p.id === body.id);
        if (updated && !isConfiguredProduct(updated)) {
          P({ type: 'product', record: updated });
          return;
        }
      }
      if (body.action === 'partner_shares' || body.action === 'partner' || body.action === 'partner_access') {
        P({ type: 'settings' });
        return;
      }
      if (
        (body.action === 'stock' || body.action === 'stock_update') &&
        typeof body.product_id === 'string' &&
        (panel?.type === 'inventory' ||
          (panel?.type === 'stock' && panel.back === 'inventory'))
      ) {
        const updated = next.products.find((p) => p.id === body.product_id);
        if (updated) {
          let itemKey =
            panel?.type === 'stock' && panel.itemKey
              ? panel.itemKey
              : undefined;
          if (
            itemKey &&
            body.action === 'stock_update' &&
            typeof body.id === 'string'
          ) {
            const movement = next.movements.find((item) => item.id === body.id);
            if (movement) {
              itemKey = `${movement.config_key || ''}\t${movement.location || ''}\t${movement.id}`;
            }
          }
          P({
            type: 'inventory',
            record: updated,
            ...(itemKey ? { itemKey } : {}),
          });
          return;
        }
      }
      if (
        panel?.type === 'order' &&
        ['order_payment', 'order_payment_delete', 'account_entry'].includes(
          String(body.action),
        )
      )
        return;
      if (panel?.type === 'movement') {
        if (
          body.action === 'order_payment' ||
          body.action === 'account_entry'
        ) {
          P({ ...panel, editing: false });
          return;
        }
      }
      P(null);
    } catch {
      P(null);
      E(
        'Se guardó el cambio, pero no se pudo actualizar la vista. Usá Actualizar.',
      );
    }
  }
  async function applyBulk(body: Record<string, unknown>) {
    B(true);
    E('');
    try {
      const result = await post({
        action: 'products_bulk',
        ids: liveSelected,
        ...body,
      });
      const updated = result.updated || 0;
      const skipped = result.skipped || 0;
      N(
        skipped
          ? `${updated} productos actualizados. ${skipped} se omitieron.`
          : `${updated} productos actualizados.`,
      );
      S([]);
      await refresh();
    } finally {
      B(false);
    }
  }
  async function initialize(demo: boolean) {
    B(true);
    E('');
    try {
      await post({ action: 'initialize', demo });
      await refresh();
      N(demo ? 'Datos ficticios de ejemplo cargados.' : 'Tu CRM está listo.');
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  function create() {
    P({
      type:
        module === 'proveedores'
          ? 'supplier'
          : module === 'clientes'
            ? 'customer'
            : module === 'productos'
              ? 'product'
              : 'order',
    });
  }
  const title =
    viewModule === 'dashboard' && accountView === 'movimientos'
      ? 'Movimientos'
      : nav.find((n) => n.id === viewModule)?.title || 'Estado de cuenta';
  const currency = data?.currency || 'ARS';
  /**
   * El importe formateado: en rojo cuando está en contra y en gris cuando es
   * `tentativo` (la ganancia de una cotización, que todavía no se concretó).
   */
  const money = (n: number, tentativo = false) => (
    <span className={tentativo ? 'money-tentativo' : n < 0 ? 'money-neg' : undefined}>
      {formatMoney(n, currency)}
    </span>
  );
  const search = (...values: (string | undefined)[]) =>
    values.join(' ').toLowerCase().includes(query.toLowerCase());
  const activeOrders = data?.orders.filter(orderIsLive) || [];
  const openOrders = activeOrders
    .filter(orderIsOpen)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.number.localeCompare(a.number),
    );
  const tasksAlert = tasksNeedAttention(data?.tasks || []);
  const activeOrderCount = (data?.orders || []).filter(
    (order) => orderIsLive(order) && order.status !== 'entregado',
  ).length;
  const openTaskCount = (data?.tasks || []).filter(taskIsOpen).length;
  const navCount = (id: string) =>
    id === 'pedidos' ? activeOrderCount : id === 'tareas' ? openTaskCount : 0;
  const navLabel = (id: string, title: string) =>
    id === 'tareas' && openTaskCount
      ? `${title} (${openTaskCount} por hacer${tasksAlert ? ', hay vencimientos' : ''})`
      : id === 'pedidos' && activeOrderCount
        ? `${title} (${activeOrderCount} activos)`
        : title;
  function latestOrder(customerId: string) {
    return activeOrders
      .filter((order) => order.customer_id === customerId)
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.number.localeCompare(a.number),
      )[0];
  }
  const customer = (id: string) =>
    data?.contacts.find((c) => c.id === id)?.name || 'Cliente';
  const purchases = useMemo(
    () => (data && module === 'clientes' ? purchasesByCustomer(data) : new Map()),
    [data, module],
  );
  const todayBA = todayInBuenosAires();
  const contacts =
    data?.contacts.filter(
      (c) =>
        c.kind === (module === 'proveedores' ? 'supplier' : 'customer') &&
        !c.deleted &&
        !!c.archived === archived &&
        search(c.name, c.contact, c.email, c.phone, c.club, c.country) &&
        (module !== 'clientes' ||
          matchesClientFilter(c, clientFilter, purchases, todayBA)),
    ) || [];
  const products =
    data?.products.filter(
      (p) =>
        !isConfiguredProduct(p) &&
        !!p.archived === archived &&
        search(p.name, p.sku) &&
        (filter === 'all' || p.category === filter) &&
        (!stocked || p.stock > 0),
    ) || [];
  const liveSelected =
    module === 'productos'
      ? selected.filter((id) =>
          data?.products.some((product) => product.id === id),
        )
      : [];
  const visibleIds = products.map((p) => p.id);
  const selectedVisible = liveSelected.filter((id) => visibleIds.includes(id));
  const allVisibleSelected =
    visibleIds.length > 0 && selectedVisible.length === visibleIds.length;
  const someVisibleSelected = selectedVisible.length > 0 && !allVisibleSelected;
  function selectVisible(checked: boolean) {
    S(
      checked
        ? [...new Set([...liveSelected, ...visibleIds])]
        : liveSelected.filter((id) => !visibleIds.includes(id)),
    );
  }
  function toggleProduct(id: string, checked: boolean) {
    S(
      checked
        ? [...liveSelected, id]
        : liveSelected.filter((selectedId) => selectedId !== id),
    );
  }
  const orders =
    data?.orders.filter((o) => {
      const isDeleted = !!o.deleted;
      if (deletedList) return isDeleted && search(o.number, customer(o.customer_id)) &&
        (filter === 'all' || orderPipelineStatus(o) === filter);
      return (
        !isDeleted &&
        !!o.archived === archived &&
        search(o.number, customer(o.customer_id)) &&
        (filter === 'all' || orderPipelineStatus(o) === filter)
      );
    }).sort((a, b) => Number(orderIsOpen(b)) - Number(orderIsOpen(a))) || [];
  function renderArchiveButton({ entity, record }: Archived) {
    return (
      <button
        type="button"
        className="icon-button"
        title={record.archived ? 'Restaurar' : 'Archivar'}
        aria-label={`${record.archived ? 'Restaurar' : 'Archivar'} ${'number' in record ? record.number : record.name}`}
        onClick={(event) => {
          event.stopPropagation();
          C({ entity, record });
        }}
      >
        {record.archived ? <RotateCcw size={16} /> : <Archive size={16} />}
      </button>
    );
  }
  function renderDeleteOrderButton(order: Order) {
    return (
      <button
        type="button"
        className="icon-button danger"
        title="Borrar"
        aria-label={`Borrar ${order.number}`}
        onClick={(event) => {
          event.stopPropagation();
          setRemove({ type: 'order', record: order });
        }}
      >
        <Trash2 size={16} />
      </button>
    );
  }
  function renderDeleteSupplierButton(supplier: Contact) {
    return (
      <button
        type="button"
        className="icon-button danger"
        title="Borrar"
        aria-label={`Borrar ${supplier.name}`}
        onClick={(event) => {
          event.stopPropagation();
          setRemove({ type: 'supplier', record: supplier });
        }}
      >
        <Trash2 size={16} />
      </button>
    );
  }
  function renderRestoreDeletedButton(order: Order) {
    return (
      <button
        type="button"
        className="icon-button"
        title="Restaurar"
        aria-label={`Restaurar ${order.number}`}
        onClick={(event) => {
          event.stopPropagation();
          setRemove({ type: 'restore-order', record: order });
        }}
      >
        <RotateCcw size={16} />
      </button>
    );
  }
  function renderOrderRowActions(order: Order) {
    if (order.deleted) return renderRestoreDeletedButton(order);
    return (
      <>
        {renderArchiveButton({ entity: 'orders', record: order })}
        {renderDeleteOrderButton(order)}
      </>
    );
  }
  function renderNoRows({ text }: { text: string }) {
    return (
      <Empty className="empty">
        <EmptyHeader>
          <EmptyTitle>{text}</EmptyTitle>
          <EmptyDescription>
            {query || filter !== 'all' || stocked
              ? 'Probá con otra búsqueda o filtro.'
              : deletedList
                ? 'Los pedidos borrados aparecen aquí. No entran en ganancias ni en el estado de cuenta.'
              : archived
                ? 'Los registros archivados aparecerán aquí.'
                : 'Creá el primer registro para empezar.'}
          </EmptyDescription>
        </EmptyHeader>
        {!archived && !deletedList && !query && !stocked && (
          <button className="secondary" onClick={create}>
            <Plus size={16} /> Crear registro
          </button>
        )}
      </Empty>
    );
  }
  function renderOrderTable({
    rows,
    compact = false,
  }: {
    rows: Order[];
    compact?: boolean;
  }) {
    return (
      <>
        <div className="desktop-table">
          <Table>
            <TableHeader className="[&_tr]:border-b-0">
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Productos</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Cobrado</TableHead>
                <TableHead className="text-right">Ganancia</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((o) => (
                <TableRow
                  key={o.id}
                  className={orderListClass(o) || undefined}
                >
                  <TableCell>
                    <button
                      className="record-link"
                      onClick={() => P({ type: 'order', record: o })}
                    >
                      {customer(o.customer_id) || 'Sin cliente'}
                    </button>
                    <small>
                      {o.number} · {cardDate(o.date) || o.date}
                    </small>
                    {(() => {
                      if (orderIsSponsor(o))
                        return <span className="sponsor-badge">Sponsoreo</span>;
                      const discount = discountLabel(
                        o,
                        data?.products || [],
                        data?.price_lists || [],
                      );
                      return discount ? (
                        <span className="discount-badge">{discount}</span>
                      ) : null;
                    })()}
                  </TableCell>
                  <TableCell>
                    <div className="record-card-status">
                      <StatusMenu
                        value={o.status}
                        title="Estado del pedido"
                        description="Las cotizaciones no reservan stock ni entran en cuenta. El stock reservado se descuenta cuando el pedido está entregado."
                        options={[...ORDER_STATUSES]}
                        onPick={(status) => patchOrder(o, { status })}
                      />
                      {!orderIsQuote(o.status) ? (
                        <>
                          {!orderIsSponsor(o) ? (
                            <OrderPayMenu
                              order={o}
                              partners={data?.partners || []}
                              onChange={(
                                pay,
                                paid,
                                paid_partner_id,
                                cost_partner_id,
                              ) =>
                                patchOrder(o, {
                                  pay,
                                  paid,
                                  paid_partner_id,
                                  cost_partner_id,
                                })
                              }
                            />
                          ) : null}
                          <OrderDeliveryMenu
                            delivery={o.delivery}
                            status={o.status}
                            onChange={(delivery) =>
                              patchOrder(o, { delivery })
                            }
                          />
                        </>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{unitsLabel(orderUnits(o))}</TableCell>
                  <TableCell className="text-right amount">
                    {orderIsSponsor(o) ? '—' : money(o.total)}
                  </TableCell>
                  <TableCell className="text-right amount">
                    {orderIsSponsor(o) ? '—' : money(o.paid)}
                  </TableCell>
                  <TableCell className="text-right amount">
                    {money(o.total - o.cost, orderIsQuote(o.status))}
                  </TableCell>
                  <TableCell>
                    {compact ? (
                      <button
                        aria-label={`Abrir ${customer(o.customer_id) || o.number}`}
                        className="icon-button"
                        onClick={() => P({ type: 'order', record: o })}
                      >
                        <ChevronRight size={18} />
                      </button>
                    ) : (
                      renderOrderRowActions(o)
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="record-card-list">
          {rows.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              customerName={customer(o.customer_id)}
              money={money}
              products={data?.products || []}
              priceLists={data?.price_lists || []}
              compact={compact}
              archiveButton={
                o.deleted
                  ? renderRestoreDeletedButton(o)
                  : renderArchiveButton({
                      entity: 'orders',
                      record: o,
                    })
              }
              deleteButton={o.deleted ? null : renderDeleteOrderButton(o)}
              onOpen={() => P({ type: 'order', record: o })}
              onStatus={(status) => patchOrder(o, { status })}
              onPay={(pay, paid, paid_partner_id, cost_partner_id) =>
                patchOrder(o, {
                  pay,
                  paid,
                  paid_partner_id,
                  cost_partner_id,
                })
              }
              onDelivery={(delivery) => patchOrder(o, { delivery })}
              partners={data?.partners || []}
            />
          ))}
        </div>
      </>
    );
  }
  const panelTitle =
    panel?.type === 'settings'
      ? 'Configuración'
      : panel?.type === 'stock' || panel?.type === 'inventory'
        ? `Stock · ${panel.record.name}`
        : panel?.type === 'order'
          ? panel.record
            ? customer(panel.record.customer_id) || panel.record.number
            : 'Nuevo pedido'
          : panel?.type === 'movement' && data
            ? movementTitle(data, panel)
            : panel?.type === 'product' &&
              panel.record &&
              isConfiguredProduct(panel.record)
            ? `Configurar ${panel.record.name}`
            : panel?.type === 'product'
              ? panel.record?.name || 'Nuevo producto'
            : panel?.type === 'supplier'
              ? panel.record?.name || 'Nuevo proveedor'
              : panel?.type === 'customer'
                ? panel.record?.name || 'Nuevo cliente'
                : 'Movimiento';
  const inventoryRecord =
    panel?.type === 'inventory' || panel?.type === 'stock'
      ? (data?.products.find((p) => p.id === panel.record.id) ?? panel.record)
      : undefined;
  const inventoryItem =
    panel?.type === 'inventory' && panel.itemKey && data && inventoryRecord
      ? inventoryItemContext(data, inventoryRecord, panel.itemKey)
      : null;
  const inventoryMovement =
    panel?.type === 'inventory' && panel.movementId && data
      ? data.movements.find((movement) => movement.id === panel.movementId)
      : undefined;
  const inventoryEditTarget =
    inventoryMovement && inventoryMovement.quantity > 0
      ? inventoryMovement
      : inventoryItem?.inbound;
  if (authMode === 'loading') {
    return <AuthSkeleton />;
  }
  if (authMode === 'setup' || authMode === 'login') {
    return (
      <>
        <ErrorBox message={error} onClose={() => E('')} />
        <AuthScreen
          mode={authMode}
          partners={setupPartners}
          onSuccess={async () => {
            E('');
            const ok = await loadSession();
            if (ok) await refresh();
          }}
        />
      </>
    );
  }
  return (
    <>
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader>
            <CrmLink className="brand" href="/" aria-label="Iconic CRM">
              <Image
                unoptimized
                src="/logo-iconic.png"
                alt="Iconic"
                width={89}
                height={100}
                priority
              />
            </CrmLink>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu>
              {nav.map(({ id, title, icon: Icon }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    isActive={viewModule === id}
                    render={
                      <CrmLink
                        aria-label={navLabel(id, title)}
                        href={id === 'dashboard' ? '/' : `/${id}`}
                      />
                    }
                  >
                    <span className="nav-icon-wrap">
                      <Icon />
                    </span>
                    {title}
                    {navCount(id) ? (
                      <span className="nav-count" aria-hidden>
                        {navCount(id)}
                      </span>
                    ) : null}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter>
            <button
              className="settings-button"
              onClick={() => P({ type: 'settings' })}
            >
              <Settings size={17} /> Configuración
            </button>
            <button
              className="settings-button"
              onClick={() => void logout()}
            >
              <LogOut size={17} /> Salir
            </button>
            <p className="sidebar-build">Build {BUILD}</p>
            <div className="sidebar-foot">
              <span className="avatar">{initials(user?.name || '')}</span>
              <span>
                {user?.name || 'Iconic'}
                <small>{user?.email || 'Sesión activa'}</small>
              </span>
            </div>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset>
          <header className="topbar">
            <CrmLink className="topbar-logo" href="/" aria-label="Iconic CRM">
              <Image
                unoptimized
                src="/logo-iconic.png"
                alt="Iconic"
                width={225}
                height={253}
                priority
              />
            </CrmLink>
            <SidebarTrigger />
            <div className="topbar-end">
              {user ? (
                <NotificationsBell
                  userId={user.id}
                  onRemoteChange={() => void refresh().catch(() => undefined)}
                  onOpenOrder={(orderId) => {
                    const order = data?.orders.find((o) => o.id === orderId);
                    if (order) P({ type: 'order', record: order });
                    return !!order;
                  }}
                />
              ) : null}
              <button
                className="icon-button topbar-settings"
                aria-label="Configuración"
                onClick={() => P({ type: 'settings' })}
              >
                <Settings size={17} />
              </button>
              <button
                className="icon-button"
                aria-label="Actualizar datos"
                onClick={() => {
                  E('');
                  void refresh()
                    .then(() => N('Datos actualizados.'))
                    .catch((e) => E(e.message));
                }}
              >
                <RefreshCw size={17} />
              </button>
              <button
                className="icon-button topbar-logout"
                aria-label="Salir"
                onClick={() => void logout()}
              >
                <LogOut size={17} />
              </button>
            </div>
          </header>
          <main className="workspace">
            <div className="page-title">
              <div>
                <p className="eyebrow">
                  {viewModule === 'dashboard'
                    ? 'RESULTADO Y CAJA'
                    : viewModule === 'tareas'
                      ? 'SEGUIMIENTO OPERATIVO'
                      : viewModule === 'vouchers'
                        ? 'DESCUENTOS PARA CLIENTES'
                      : 'ICONIC · GESTIÓN COMERCIAL'}
                </p>
                <div className="page-heading-row">
                  <h1>{title}</h1>
                  {viewModule === 'dashboard' && accountView !== 'board' ? (
                    <CrmLink href="/">Volver</CrmLink>
                  ) : null}
                </div>
              </div>
              {viewModule !== 'tareas' &&
                viewModule !== 'dashboard' &&
                viewModule !== 'vouchers' && (
                <button
                  className="primary"
                  disabled={!data?.categories.length}
                  onClick={create}
                >
                  <Plus size={18} />
                  {module === 'productos'
                    ? 'Nuevo producto'
                    : module === 'clientes'
                      ? 'Nuevo cliente'
                      : module === 'proveedores'
                        ? 'Nuevo proveedor'
                        : 'Nuevo pedido'}
                </button>
              )}
            </div>
            <ErrorBox message={error} onClose={() => E('')} />
            {!data ? (
              <ModuleSkeleton module={viewModule} />
            ) : !data.categories.length ? (
              <section className="onboarding">
                <span className="onboarding-icon">
                  <Package size={32} />
                </span>
                <h2>Bienvenido a Iconic</h2>
                <p>
                  Tu espacio para gestionar productos de polo, equitación y
                  salto.
                </p>
                <div>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => initialize(true)}
                  >
                    Explorar con datos de ejemplo <ArrowRight size={17} />
                  </button>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => initialize(false)}
                  >
                    Empezar con una base vacía
                  </button>
                </div>
                <small>
                  Los ejemplos incluyen productos, clientes y pedidos ficticios.
                </small>
              </section>
            ) : viewModule === 'dashboard' && accountView === 'movimientos' ? (
              <AccountBoard
                key={`movimientos-${accountYear ?? ''}`}
                data={data}
                save={save}
                view="movimientos"
                initialYear={accountYear}
                onOpenMovement={(ref) => P({ type: 'movement', ...ref })}
              />
            ) : viewModule === 'dashboard' ? (
              <>
                <div className="dashboard-grid">
                  <OpenOrdersCarousel
                    orders={openOrders}
                    renderCard={(o) => (
                      <OrderCard
                        order={o}
                        customerName={customer(o.customer_id)}
                        money={money}
                        products={data.products}
                        priceLists={data.price_lists || []}
                        compact
                        archiveButton={null}
                        onOpen={() => P({ type: 'order', record: o })}
                        onStatus={(status) => patchOrder(o, { status })}
                        onPay={(pay, paid, paid_partner_id, cost_partner_id) =>
                          patchOrder(o, {
                            pay,
                            paid,
                            paid_partner_id,
                            cost_partner_id,
                          })
                        }
                        onDelivery={(delivery) =>
                          patchOrder(o, { delivery })
                        }
                        partners={data.partners}
                      />
                    )}
                  />
                </div>
                <AccountBoard
                  data={data}
                  save={save}
                  view={accountView}
                  initialYear={accountYear}
                  onOpenMovement={(ref) => P({ type: 'movement', ...ref })}
                />
                <p className="report-note">
                  Pedidos activos · Cobrado y por cobrar según cada
                  pedido · Ganancia bruta es venta menos costo, sin impuestos
                  ni gastos.
                </p>
              </>
            ) : viewModule === 'tareas' ? (
              <TasksBoard data={data} save={save} />
            ) : viewModule === 'vouchers' ? (
              <VouchersBoard
                data={data}
                save={save}
                onOpenOrder={(order) => P({ type: 'order', record: order })}
              />
            ) : (
              <>
                {module === 'productos' && data && !archived ? (
                  <TypeCards
                    data={data}
                    onOpen={(product) => P({ type: 'product', record: product })}
                    onStock={(product) => P({ type: 'stock', record: product })}
                    onViewStock={(product) =>
                      P({ type: 'inventory', record: product })
                    }
                  />
                ) : null}
                <section
                  className={`panel records${module === 'pedidos' ? ' orders-panel' : ''}`}
                >
                <div className="toolbar">
                  <label className="search">
                    <Search size={17} />
                    <input
                      aria-label="Buscar"
                      placeholder={
                        module === 'productos'
                          ? 'Buscar producto o SKU…'
                          : module === 'pedidos'
                            ? 'Buscar pedido o cliente…'
                            : 'Buscar nombre, email o teléfono…'
                      }
                      value={query}
                      onChange={(e) => Q(e.target.value)}
                    />
                  </label>
                  {module === 'productos' && (
                    <>
                      <Pick
                        label="Filtrar categoría"
                        value={filter}
                        onChange={F}
                        options={[
                          { value: 'all', label: 'Todas las categorías' },
                          ...data.categories
                            .filter((c) => !isConfiguredCategory(c.id))
                            .map((c) => ({
                              value: c.id,
                              label: c.name,
                            })),
                        ]}
                      />
                      <fieldset className="seg">
                        <legend className="sr-only">
                          Disponibilidad de stock
                        </legend>
                        <button
                          type="button"
                          className={stocked ? '' : 'selected'}
                          aria-pressed={!stocked}
                          onClick={() => T(false)}
                        >
                          Todos
                        </button>
                        <button
                          type="button"
                          className={stocked ? 'selected' : ''}
                          aria-pressed={stocked}
                          onClick={() => T(true)}
                        >
                          Con stock
                        </button>
                      </fieldset>
                    </>
                  )}{' '}
                  {module === 'pedidos' && (
                    <Pick
                      label="Filtrar estado"
                      value={filter}
                      onChange={F}
                      options={['all', ...ORDER_STATUSES].map((value) => ({
                        value,
                        label: value === 'all' ? 'Todos los estados' : value,
                      }))}
                    />
                  )}
                  <button
                    className={`secondary ${archived && !deletedList ? 'selected' : ''}`}
                    onClick={() => {
                      if (module === 'pedidos') {
                        setDeletedList(false);
                        A(deletedList ? true : !archived);
                      } else {
                        A(!archived);
                      }
                    }}
                  >
                    <Archive size={16} />
                    {archived && !deletedList ? 'Ver activos' : 'Archivados'}
                  </button>
                  {module === 'clientes' && data ? (
                    <ClientFilters
                      value={clientFilter}
                      onChange={setClientFilter}
                      customers={data.contacts.filter(
                        (c) => c.kind === 'customer' && !c.deleted,
                      )}
                      categories={data.categories}
                      resultCount={contacts.length}
                    />
                  ) : null}
                  {module === 'pedidos' ? (
                    <button
                      className={`secondary ${deletedList ? 'selected' : ''}`}
                      onClick={() => {
                        A(false);
                        setDeletedList(!deletedList);
                      }}
                    >
                      <Trash2 size={16} />
                      {deletedList ? 'Ver activos' : 'Borrados'}
                    </button>
                  ) : null}
                  <span className="result-count">
                    {module === 'productos'
                      ? products.length
                      : module === 'pedidos'
                        ? orders.length
                        : contacts.length}{' '}
                    registros
                  </span>
                </div>
                {module === 'productos' && liveSelected.length ? (
                  <ProductBulkBar
                    count={liveSelected.length}
                    categories={data.categories}
                    suppliers={data.contacts
                      .filter(
                        (contact) =>
                          contact.kind === 'supplier' && !contact.archived,
                      )
                      .map((contact) => ({
                        id: contact.id,
                        name: contact.name,
                      }))}
                    busy={busy}
                    onClear={() => S([])}
                    onApply={applyBulk}
                  />
                ) : null}
                {module === 'productos' ? (
                  products.length ? (
                    <>
                      <div className="desktop-table">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="row-select">
                                <SelectCheck
                                  label={
                                    allVisibleSelected
                                      ? 'Quitar toda la selección visible'
                                      : 'Seleccionar todos los productos visibles'
                                  }
                                  checked={allVisibleSelected}
                                  mixed={someVisibleSelected}
                                  onChange={selectVisible}
                                />
                              </TableHead>
                              <TableHead>Stock</TableHead>
                              <TableHead>Producto</TableHead>
                              <TableHead>Categoría / proveedor</TableHead>
                              <TableHead className="text-right">
                                Precio de costo
                              </TableHead>
                              <TableHead className="text-right">
                                Precio lista
                              </TableHead>
                              <TableHead className="text-right">
                                Friends & Family
                              </TableHead>
                              <TableHead className="text-right">
                                Margen lista
                              </TableHead>
                              <TableHead>
                                <span className="sr-only">Acciones</span>
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {products.map((p) => {
                              const costPending =
                                p.attributes.Costo === 'Pendiente de definir';
                              const pricePending =
                                p.attributes['Precio de lista'] ===
                                'Pendiente de definir';
                              const ffPending =
                                p.attributes['Precio F&F'] ===
                                'Pendiente de definir';
                              const supplier = data.contacts.find(
                                (c) =>
                                  c.id ===
                                  catalogSupplierId(p, data.movements),
                              )?.name;
                              const openProduct = () =>
                                P({ type: 'product', record: p });
                              const stockAvailable = availableProductStock(
                                data,
                                p.id,
                              );
                              return (
                                <TableRow
                                  key={p.id}
                                  className={`clickable-row${liveSelected.includes(p.id) ? ' is-selected' : ''}`}
                                >
                                  <TableCell className="row-select">
                                    <SelectCheck
                                      label={`Seleccionar ${p.name}`}
                                      checked={liveSelected.includes(p.id)}
                                      onChange={(checked) =>
                                        toggleProduct(p.id, checked)
                                      }
                                    />
                                  </TableCell>
                                  <TableCell>
                                    <span
                                      className={`stock-pill ${stockAvailable <= 2 ? 'low' : ''}`}
                                    >
                                      {quantityLabel(stockAvailable, p.unit)}
                                    </span>
                                  </TableCell>
                                  <TableCell>
                                    <button
                                      type="button"
                                      className="row-hit"
                                      aria-label={`Ver ficha de ${p.name}`}
                                      onClick={openProduct}
                                    />
                                    <div className="product-cell">
                                      <ProductPhoto
                                        name={p.name}
                                        url={p.photos[0]}
                                      />
                                      <div>
                                        <span className="record-link">
                                          {p.name}
                                        </span>
                                        <small>
                                          {isConfiguredProduct(p)
                                            ? 'Configurable'
                                            : p.sku}
                                        </small>
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    {
                                      data.categories.find(
                                        (c) => c.id === p.category,
                                      )?.name
                                    }
                                    <small
                                      className={
                                        supplier ? undefined : 'pending-text'
                                      }
                                    >
                                      {supplier || 'Sin proveedor'}
                                    </small>
                                  </TableCell>
                                  <TableCell className="text-right amount">
                                    {costPending ? (
                                      <span className="pending-text">
                                        Pendiente
                                      </span>
                                    ) : (
                                      money(p.cost)
                                    )}
                                  </TableCell>
                                  <TableCell className="text-right amount">
                                    {pricePending ? (
                                      <span className="pending-text">
                                        Pendiente
                                      </span>
                                    ) : (
                                      money(p.price)
                                    )}
                                  </TableCell>
                                  <TableCell className="text-right amount">
                                    {ffPending || !p.price ? (
                                      <span className="pending-text">
                                        Pendiente
                                      </span>
                                    ) : (
                                      money(friendsPrice(p))
                                    )}
                                    <small
                                      className={
                                        ffPending || !p.price
                                          ? 'pending-text'
                                          : undefined
                                      }
                                    >
                                      {ffPending || !p.price
                                        ? 'Completar precio'
                                        : `${
                                            Math.round(
                                              (1 - friendsPrice(p) / p.price) *
                                                10000,
                                            ) / 100
                                          }% de descuento`}
                                    </small>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {costPending || pricePending ? (
                                      <span className="pending-text">
                                        Pendiente
                                      </span>
                                    ) : (
                                      `${margin(p.price, p.cost) ?? '—'}%`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <div className="row-actions">
                                      {!archived && (
                                        <button
                                          className="icon-button"
                                          title="Registrar movimiento"
                                          aria-label={`Registrar stock de ${p.name}`}
                                          onClick={() =>
                                            P({ type: 'stock', record: p })
                                          }
                                        >
                                          <ArrowDownUp size={17} />
                                        </button>
                                      )}
                                      {renderArchiveButton({
                                        entity: 'products',
                                        record: p,
                                      })}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                      <div className="record-card-list">
                        <div className="record-card-toolbar">
                          <SelectCheck
                            label={
                              allVisibleSelected
                                ? 'Quitar toda la selección visible'
                                : 'Seleccionar todos los productos visibles'
                            }
                            checked={allVisibleSelected}
                            mixed={someVisibleSelected}
                            onChange={selectVisible}
                          />
                          <span>
                            {allVisibleSelected
                              ? 'Quitar selección'
                              : 'Seleccionar visibles'}
                          </span>
                        </div>
                        {products.map((p) => (
                          <ProductCard
                            key={p.id}
                            product={p}
                            categoryName={
                              data.categories.find((c) => c.id === p.category)
                                ?.name
                            }
                            supplierName={
                              data.contacts.find(
                                (c) =>
                                  c.id ===
                                  catalogSupplierId(p, data.movements),
                              )?.name
                            }
                            selected={liveSelected.includes(p.id)}
                            archived={archived}
                            money={money}
                            stockAvailable={availableProductStock(data, p.id)}
                            onOpen={() => P({ type: 'product', record: p })}
                            onToggle={(checked) => toggleProduct(p.id, checked)}
                            onStock={() => P({ type: 'stock', record: p })}
                            archiveButton={renderArchiveButton({
                              entity: 'products',
                              record: p,
                            })}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    renderNoRows({
                      text: stocked
                        ? 'No hay productos con stock'
                        : 'No hay productos para mostrar',
                    })
                  )
                ) : module === 'pedidos' ? (
                  orders.length ? (
                    renderOrderTable({ rows: orders })
                  ) : (
                    renderNoRows({ text: 'No hay pedidos para mostrar' })
                  )
                ) : contacts.length ? (
                  <>
                    <div className="desktop-table">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>
                              {module === 'proveedores'
                                ? 'Proveedor / contacto'
                                : 'Cliente / contacto'}
                            </TableHead>
                            <TableHead>Contacto directo</TableHead>
                            <TableHead>Ubicación</TableHead>
                            <TableHead>
                              {module === 'proveedores'
                                ? 'Productos'
                                : 'Última compra'}
                            </TableHead>
                            <TableHead>
                              <span className="sr-only">Acciones</span>
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {contacts.map((c) => (
                            <TableRow key={c.id}>
                              <TableCell>
                                <div className="product-cell">
                                  <span className="avatar">
                                    {initials(c.name)}
                                  </span>
                                  <div>
                                    <button
                                      className="record-link"
                                      onClick={() =>
                                        P({ type: c.kind, record: c })
                                      }
                                    >
                                      {c.name}
                                    </button>
                                    <small>
                                      {c.contact || 'Sin persona de contacto'}
                                      {c.kind === 'supplier' && c.title
                                        ? ` · ${c.title}`
                                        : ''}
                                    </small>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                {c.phone && (
                                  <a
                                    className="contact-phone"
                                    href={whatsapp(c.phone) || '#'}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <MessageCircle size={15} />
                                    {c.phone}
                                  </a>
                                )}
                                {c.kind === 'supplier' &&
                                whatsappGroup(c.whatsapp_group) ? (
                                  <a
                                    className="contact-phone"
                                    href={
                                      whatsappGroup(c.whatsapp_group) || '#'
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <MessageCircle size={15} />
                                    Grupo WhatsApp
                                  </a>
                                ) : null}
                                {c.email ? (
                                  <a
                                    className="email"
                                    href={`mailto:${c.email}`}
                                  >
                                    {c.email}
                                  </a>
                                ) : (
                                  <small>Sin email</small>
                                )}
                                {c.website && (
                                  <a
                                    className="email"
                                    href={c.website}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Página web ↗
                                  </a>
                                )}
                              </TableCell>
                              <TableCell>
                                {c.address || 'Sin dirección'}
                              </TableCell>
                              <TableCell>
                                {c.kind === 'supplier'
                                  ? `${data.products.filter((p) => p.supplier_id === c.id && !p.archived).length} productos`
                                  : cardDate(latestOrder(c.id)?.date || '') ||
                                    'Sin compras'}
                                {c.kind === 'customer' && (
                                  <small>
                                    {
                                      data.orders.filter(
                                        (o) =>
                                          o.customer_id === c.id &&
                                          orderIsLive(o),
                                      ).length
                                    }{' '}
                                    pedidos
                                  </small>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="row-actions">
                                  {renderArchiveButton({
                                    entity: 'contacts',
                                    record: c,
                                  })}
                                  {c.kind === 'supplier' &&
                                    renderDeleteSupplierButton(c)}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    <div className="record-card-list">
                      {contacts.map((c) => (
                        <ContactCard
                          key={c.id}
                          contact={c}
                          productCount={
                            data.products.filter(
                              (p) => p.supplier_id === c.id && !p.archived,
                            ).length
                          }
                          lastPurchase={cardDate(latestOrder(c.id)?.date || '')}
                          orderCount={
                            data.orders.filter(
                              (o) => o.customer_id === c.id && orderIsLive(o),
                            ).length
                          }
                          archiveButton={
                            <>
                              {renderArchiveButton({
                                entity: 'contacts',
                                record: c,
                              })}
                              {c.kind === 'supplier' &&
                                renderDeleteSupplierButton(c)}
                            </>
                          }
                          onOpen={() => P({ type: c.kind, record: c })}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  renderNoRows({ text: `No hay ${module} para mostrar` })
                )}
              </section>
              </>
            )}
            <p className="page-build" aria-label={`Build ${BUILD}`}>
              Build {BUILD}
            </p>
          </main>
        </SidebarInset>
        <nav className="mobile-tabbar" aria-label="Navegación principal">
          {nav.map(({ id, short, icon: Icon }) => (
            <CrmLink
              key={id}
              href={id === 'dashboard' ? '/' : `/${id}`}
              className={`mobile-tab ${viewModule === id ? 'active' : ''}`}
              aria-label={
                navLabel(id, short) === short ? undefined : navLabel(id, short)
              }
              aria-current={viewModule === id ? 'page' : undefined}
            >
              <span className="nav-icon-wrap">
                <Icon size={22} />
                {navCount(id) ? (
                  <span className="nav-count nav-count-icon" aria-hidden>
                    {navCount(id)}
                  </span>
                ) : null}
              </span>
              {short}
            </CrmLink>
          ))}
        </nav>
        <Dialog
          open={!!panel}
          onOpenChange={(open, details) => {
            if (open) return;
            requestClosePanel(details);
          }}
        >
          <DialogContent
            className={`crm-dialog${
              panel?.type === 'stock' || panel?.type === 'inventory'
                ? ' crm-dialog-stock'
                : ''
            } max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none`}
          >
            <DialogHeader>
              {panel?.type === 'inventory' && panel.itemKey ? (
                <div className="stock-dialog-heading order-dialog-heading">
                  <div>
                    <button
                      type="button"
                      className="dialog-kicker"
                      onClick={() => {
                        if (!inventoryRecord) return;
                        P({ type: 'inventory', record: inventoryRecord });
                      }}
                    >
                      {panelTitle}
                    </button>
                    <DialogTitle>
                      {inventoryItem?.title || inventoryRecord?.name || panelTitle}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      Detalle de la unidad de stock.
                    </DialogDescription>
                  </div>
                  {inventoryEditTarget ? (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => {
                        if (!inventoryRecord || !inventoryEditTarget) return;
                        P({
                          type: 'stock',
                          record: inventoryRecord,
                          movement: inventoryEditTarget,
                          back: 'inventory',
                          itemKey: panel.itemKey,
                        });
                      }}
                    >
                      <Pencil size={16} /> Editar
                    </button>
                  ) : null}
                </div>
              ) : panel?.type === 'inventory' ? (
                <div className="stock-dialog-heading">
                  <div>
                    <DialogTitle>{panelTitle}</DialogTitle>
                    <DialogDescription>
                      Unidades disponibles.
                    </DialogDescription>
                  </div>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      const record =
                        data?.products.find((p) => p.id === panel.record.id) ??
                        panel.record;
                      P({
                        type: 'stock',
                        record,
                        back: 'inventory',
                      });
                    }}
                  >
                    <Plus size={16} />
                    Agregar stock
                  </button>
                </div>
              ) : panel?.type === 'movement' ? (
                <div className="stock-dialog-heading order-dialog-heading">
                  <div>
                    <p className="dialog-kicker">Movimiento</p>
                    <DialogTitle>
                      {panel.editing
                        ? panel.source === 'payment'
                          ? 'Editar cobro'
                          : 'Editar movimiento'
                        : data
                          ? movementTitle(data, panel)
                          : 'Movimiento'}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      {panel.editing
                        ? 'Editá los datos de este movimiento.'
                        : 'Detalle del movimiento.'}
                    </DialogDescription>
                  </div>
                  {!panel.editing && canEditMovement(panel) ? (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => P({ ...panel, editing: true })}
                    >
                      <Pencil size={16} /> Editar
                    </button>
                  ) : null}
                </div>
              ) : panel?.type === 'order' && panel.record && !panel.editing ? (
                <div className="stock-dialog-heading order-dialog-heading">
                  <div>
                    <p className="dialog-kicker">
                      {panel.quote ? 'Ficha cotización' : 'Pedido para:'}
                    </p>
                    <DialogTitle>{panelTitle}</DialogTitle>
                    {(() => {
                      const list = orderPriceList(
                        data?.orders.find((o) => o.id === panel.record?.id) ??
                          panel.record,
                        data?.price_lists || [],
                      );
                      return list ? (
                        <span className="price-list-pill">
                          {priceListLabel(list)}
                        </span>
                      ) : null;
                    })()}
                    <DialogDescription className="sr-only">
                      {panel.quote
                        ? `Ficha cotización de ${panelTitle}.`
                        : `Pedido para ${panelTitle}.`}
                    </DialogDescription>
                  </div>
                  <div className="order-dialog-actions">
                    {panel.quote ? (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          const record =
                            data?.orders.find(
                              (o) => o.id === panel.record?.id,
                            ) ?? panel.record;
                          if (record) P({ type: 'order', record });
                        }}
                      >
                        Volver al pedido
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => {
                            const record =
                              data?.orders.find(
                                (o) => o.id === panel.record?.id,
                              ) ?? panel.record;
                            if (record)
                              P({ type: 'order', record, quote: true });
                          }}
                        >
                          <FileText size={16} /> Ficha cotización
                        </button>
                        {orderIsLocked(
                          (
                            data?.orders.find(
                              (o) => o.id === panel.record?.id,
                            ) ?? panel.record
                          ).status,
                        ) ? (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => {
                              const record =
                                data?.orders.find(
                                  (o) => o.id === panel.record?.id,
                                ) ?? panel.record;
                              if (record)
                                void save({
                                  action: 'reopen',
                                  id: record.id,
                                  version: record.version,
                                });
                            }}
                          >
                            Reabrir pedido
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="primary"
                            onClick={() => {
                              const record =
                                data?.orders.find(
                                  (o) => o.id === panel.record?.id,
                                ) ?? panel.record;
                              if (record)
                                P({ type: 'order', record, editing: true });
                            }}
                          >
                            <Pencil size={16} /> Editar
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <DialogTitle>{panelTitle}</DialogTitle>
                  <DialogDescription>
                    {panel?.type === 'stock'
                      ? panel.movement
                        ? 'Editá cantidad, ubicación, proveedor y quién pagó el costo.'
                        : 'Cada ingreso y salida queda en el historial. Indicá quién pagó el costo al proveedor.'
                      : panel?.type === 'order'
                        ? 'Precios, costos y características se guardan con el pedido.'
                        : panel?.type === 'product' &&
                            panel.record &&
                            isConfiguredProduct(panel.record)
                          ? 'Definí el precio base y el de cada variante. El pedido usa estos valores.'
                          : panel?.type === 'product' &&
                              panel.record &&
                              !panel.editing
                            ? 'Ficha completa del producto.'
                            : panel?.type === 'product'
                              ? 'Editá precios, fotos y características.'
                              : 'Información de tu gestión comercial.'}
                  </DialogDescription>
                </>
              )}
            </DialogHeader>
            {panel &&
              data &&
              (panel.type === 'product' ? (
                panel.record &&
                isConfiguredProduct(
                  data.products.find((p) => p.id === panel.record?.id) ??
                    panel.record,
                ) ? (
                  <TypeConfigForm
                    key={
                      (
                        data.products.find((p) => p.id === panel.record?.id) ??
                        panel.record
                      ).version
                    }
                    record={
                      data.products.find((p) => p.id === panel.record?.id) ??
                      panel.record
                    }
                    data={data}
                    save={async (body) => {
                      await save(body);
                      P(null);
                    }}
                    onStock={() => {
                      const record =
                        data.products.find((p) => p.id === panel.record?.id) ??
                        panel.record;
                      if (record) P({ type: 'stock', record });
                    }}
                  />
                ) : panel.record && !panel.editing ? (
                  <ProductDetail
                    record={
                      data.products.find((p) => p.id === panel.record?.id) ??
                      panel.record
                    }
                    data={data}
                    onEdit={() => {
                      const record =
                        data.products.find((p) => p.id === panel.record?.id) ??
                        panel.record;
                      if (record) P({ type: 'product', record, editing: true });
                    }}
                    onStock={() => {
                      const record =
                        data.products.find((p) => p.id === panel.record?.id) ??
                        panel.record;
                      if (record) P({ type: 'stock', record });
                    }}
                    onViewStock={() => {
                      const record =
                        data.products.find((p) => p.id === panel.record?.id) ??
                        panel.record;
                      if (record) P({ type: 'inventory', record });
                    }}
                    onOpenStock={(itemKey, movement) => {
                      const record =
                        data.products.find((p) => p.id === panel.record?.id) ??
                        panel.record;
                      if (record)
                        P({
                          type: 'inventory',
                          record,
                          itemKey,
                          movementId: movement?.id,
                        });
                    }}
                    onOpenOrder={(order) => P({ type: 'order', record: order })}
                  />
                ) : (
                  <ProductForm
                    record={panel.record}
                    data={data}
                    save={save}
                    onCancel={
                      panel.record
                        ? () =>
                            P({
                              type: 'product',
                              record: panel.record,
                            })
                        : undefined
                    }
                  />
                )
              ) : panel.type === 'order' ? (
                panel.record && !panel.editing ? (
                  <OrderDetail
                    key={
                      (
                        data.orders.find((o) => o.id === panel.record?.id) ??
                        panel.record
                      ).version
                    }
                    record={
                      data.orders.find((o) => o.id === panel.record?.id) ??
                      panel.record
                    }
                    data={data}
                    quote={!!panel.quote}
                    onCloseQuote={() => {
                      const record =
                        data.orders.find((o) => o.id === panel.record?.id) ??
                        panel.record;
                      if (record) P({ type: 'order', record });
                    }}
                    onPatch={(body) => {
                      const record =
                        data.orders.find((o) => o.id === panel.record?.id) ??
                        panel.record;
                      if (!record) return Promise.resolve();
                      return patchOrder(record, body);
                    }}
                    save={save}
                    onOpenMovement={(ref) => P({ type: 'movement', ...ref })}
                  />
                ) : (
                  <OrderForm
                    key={panel.record?.id || panel.prefill?.solicitud_id || 'new'}
                    prefill={panel.prefill}
                    record={
                      panel.record
                        ? (data.orders.find((o) => o.id === panel.record?.id) ??
                          panel.record)
                        : undefined
                    }
                    data={data}
                    save={save}
                    onConfigDirtyChange={setConfigDirty}
                    onCancel={
                      panel.record
                        ? () => {
                            const record =
                              data.orders.find(
                                (o) => o.id === panel.record?.id,
                              ) ?? panel.record;
                            if (record) P({ type: 'order', record });
                          }
                        : undefined
                    }
                  />
                )
              ) : panel.type === 'movement' ? (
                panel.editing && panel.id ? (
                  <MovementForm
                    data={data}
                    source={panel.source}
                    id={panel.id}
                    save={save}
                    onCancel={() => P({ ...panel, editing: false })}
                  />
                ) : (
                  <MovementDetail
                    data={data}
                    source={panel.source}
                    id={panel.id}
                    orderId={panel.order_id}
                    onOpenOrder={(order) => P({ type: 'order', record: order })}
                  />
                )
              ) : panel.type === 'inventory' ? (
                panel.itemKey ? (
                  <StockItemDetail
                    record={
                      data.products.find((p) => p.id === panel.record.id) ??
                      panel.record
                    }
                    data={data}
                    itemKey={panel.itemKey}
                    movementId={panel.movementId}
                    onOpenOrder={(order) => P({ type: 'order', record: order })}
                    onEdit={(movement) =>
                      P({
                        type: 'stock',
                        record:
                          data.products.find((p) => p.id === panel.record.id) ??
                          panel.record,
                        movement,
                        back: 'inventory',
                        itemKey: panel.itemKey,
                      })
                    }
                    onDelete={(movement, name) =>
                      setRemove({
                        type: 'stock',
                        name,
                        movementId: movement.id,
                      })
                    }
                  />
                ) : (
                  <StockOverview
                    record={
                      data.products.find((p) => p.id === panel.record.id) ??
                      panel.record
                    }
                    data={data}
                    onOpen={(itemKey) =>
                      P({
                        type: 'inventory',
                        record:
                          data.products.find((p) => p.id === panel.record.id) ??
                          panel.record,
                        itemKey,
                      })
                    }
                    onEdit={(movement) =>
                      P({
                        type: 'stock',
                        record:
                          data.products.find((p) => p.id === panel.record.id) ??
                          panel.record,
                        movement,
                        back: 'inventory',
                      })
                    }
                    onDelete={(movement, name) =>
                      setRemove({
                        type: 'stock',
                        name,
                        movementId: movement.id,
                      })
                    }
                    onOpenOrder={(order) =>
                      P({ type: 'order', record: order })
                    }
                  />
                )
              ) : panel.type === 'stock' ? (
                <StockForm
                  key={panel.movement?.id || 'new'}
                  record={panel.record}
                  data={data}
                  save={save}
                  movement={panel.movement}
                  onConfigDirtyChange={setConfigDirty}
                  onRequestClose={() => requestClosePanel()}
                  onEditMovement={
                    panel.movement
                      ? undefined
                      : (movement) =>
                          P({
                            type: 'stock',
                            record:
                              data.products.find(
                                (p) => p.id === panel.record.id,
                              ) ?? panel.record,
                            movement,
                            back: panel.back,
                            itemKey: panel.itemKey,
                          })
                  }
                  onCancel={
                    panel.back === 'inventory' || panel.itemKey
                      ? () => {
                          const record =
                            data.products.find(
                              (p) => p.id === panel.record.id,
                            ) ?? panel.record;
                          P({
                            type: 'inventory',
                            record,
                            itemKey: panel.itemKey,
                          });
                        }
                      : undefined
                  }
                />
              ) : panel.type === 'settings' ? (
                <SettingsForm
                  data={data}
                  save={save}
                  user={user || undefined}
                  onLogout={logout}
                />
              ) : (
                <ContactForm
                  kind={panel.type}
                  record={panel.record}
                  data={data}
                  save={save}
                />
              ))}
          </DialogContent>
        </Dialog>
        <AlertDialog
          open={!!confirm}
          onOpenChange={(open) => {
            if (!open) C(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirm?.record.archived
                  ? 'Restaurar registro'
                  : 'Archivar registro'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirm?.record.archived
                  ? 'El registro volverá a estar disponible.'
                  : 'Se ocultará de los listados activos. Su historial se conserva y podés restaurarlo luego. Los pedidos cerrados, entregados o con cobros no se pueden archivar.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                disabled={busy}
                onClick={async () => {
                  if (!confirm) return;
                  B(true);
                  try {
                    await post({
                      action: 'archive',
                      entity: confirm.entity,
                      id: confirm.record.id,
                      version: confirm.record.version,
                      archived: confirm.record.archived ? 0 : 1,
                    });
                    C(null);
                    await refresh();
                    N('Registro actualizado.');
                  } catch (e) {
                    E((e as Error).message);
                  } finally {
                    B(false);
                  }
                }}
              >
                Confirmar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <AlertDialog
          open={!!remove}
          onOpenChange={(open) => {
            if (!open) setRemove(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {remove?.type === 'restore-order'
                  ? 'Restaurar pedido'
                  : remove?.type === 'stock'
                    ? 'Borrar de stock'
                    : remove?.type === 'supplier'
                      ? 'Borrar proveedor'
                      : 'Borrar pedido'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {remove?.type === 'restore-order'
                  ? 'El pedido vuelve a los activos y otra vez cuenta para ganancias y el estado de cuenta.'
                  : remove?.type === 'stock'
                    ? `Se borra ${remove.name} del stock. Esta acción no se puede deshacer.`
                    : remove?.type === 'supplier'
                      ? `Se borra ${remove.record.name} de Proveedores y se quita de los productos y tareas donde figura. Los movimientos anteriores conservan su nombre. Esta acción no se puede deshacer.`
                      : 'El pedido pasa a Borrados. Deja de contar para ganancias, cobros y el estado de cuenta, pero queda el registro.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                variant={remove?.type === 'restore-order' ? 'default' : 'destructive'}
                disabled={busy}
                onClick={async () => {
                  if (!remove) return;
                  B(true);
                  try {
                    if (remove.type === 'stock') {
                      await post({
                        action: 'stock_delete',
                        id: remove.movementId,
                      });
                      if (
                        panel?.type === 'inventory' &&
                        panel.itemKey
                      ) {
                        P({
                          type: 'inventory',
                          record: panel.record,
                        });
                      }
                      setRemove(null);
                      await refresh();
                      N('Unidad borrada del stock.');
                    } else if (remove.type === 'supplier') {
                      await post({
                        action: 'supplier_delete',
                        id: remove.record.id,
                      });
                      if (panel?.type === 'supplier' && panel.record?.id === remove.record.id)
                        P(null);
                      setRemove(null);
                      await refresh();
                      N('Proveedor borrado.');
                    } else {
                      await post({
                        action: 'order_delete',
                        id: remove.record.id,
                        version: remove.record.version,
                        deleted: remove.type === 'restore-order' ? 0 : 1,
                      });
                      setRemove(null);
                      await refresh();
                      N(
                        remove.type === 'restore-order'
                          ? 'Pedido restaurado.'
                          : 'Pedido borrado.',
                      );
                    }
                  } catch (e) {
                    E((e as Error).message);
                  } finally {
                    B(false);
                  }
                }}
              >
                {remove?.type === 'restore-order' ? 'Restaurar' : 'Borrar'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {solicitudAgregar && data ? (
          <SolicitudOrderPicker
            prefill={solicitudAgregar}
            data={data}
            onPick={(order) => {
              setSolicitudAgregar(null);
              P({ type: 'order', record: order, editing: true, prefill: solicitudAgregar });
            }}
            onNewOrder={() => {
              setSolicitudAgregar(null);
              P({ type: 'order', prefill: solicitudAgregar });
            }}
            onClose={() => setSolicitudAgregar(null)}
          />
        ) : null}
        <AlertDialog
          open={discardOpen}
          onOpenChange={(open) => {
            if (!open) setDiscardOpen(false);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Vas a perder los cambios</AlertDialogTitle>
              <AlertDialogDescription>
                Si cerrás la ventana, se pierden las opciones de
                personalización que modificaste.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Seguir editando</AlertDialogCancel>
              <AlertDialogAction onClick={closePanel}>
                Cerrar igual
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SidebarProvider>
      {notice ? (
        <output key={notice.id} className="notice">
          <Check size={16} strokeWidth={2.5} aria-hidden />
          <span>{notice.text}</span>
          <button onClick={() => N('')} aria-label="Cerrar aviso">
            ×
          </button>
        </output>
      ) : null}
    </>
  );
}
