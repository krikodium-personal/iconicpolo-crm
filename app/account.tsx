'use client';
import { useEffect, useMemo, useState } from 'react';
import { CrmLink } from './crm-nav';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { ArrowUpRight, CircleHelp, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  Pick,
  ErrorBox,
  DateCalendar,
  Photos,
  OrderProductionItemPicker,
  StockLoadPicker,
  stockLoadChoices,
} from './ui';
import {
  ACCOUNT_CONCEPTS,
  MONTHS,
  accountInflow,
  accountLedger,
  cashoutLimit,
  financialSituation,
  monthlyResults,
  orderProductionItems,
  partnerBalances,
  remainingProfit,
  shareLabel,
  sharesAreComplete,
  totalsOf,
  yearSheet,
  entryFxNote,
  ledgerFilter,
  ledgerSummary,
  LEDGER_NO_PARTNER,
  conceptLabel,
  movementRefOf,
  resultDetail,
  cashBreakdown,
  RESULT_LINE_LABELS,
  type ResultLine,
  type LedgerEntry,
  type LedgerFocus,
  type MonthlyResult,
  type MovementRef,
} from '@/lib/account';
import { decimal, formatMoney, parseDecimal, previewFx } from '@/lib/money';
import {
  actorName,
  formatDate,
  orderIsLive,
  type AccountEntry,
  type AccountView,
  type Data,
  type Order,
} from '@/lib/types';

const today = () =>
  new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  });

function currentYear() {
  return Number(today().slice(0, 4));
}
const ALL_MONTHS = -1;
function sheetValue(cents: number, money: (n: number) => React.ReactNode) {
  return cents ? money(cents) : '—';
}

/** % sobre facturación, o vacío si no hay base. */
function ofBilled(amount: number, billed: number) {
  if (!billed) return '';
  const pct = Math.round((amount / billed) * 10000) / 100;
  return `${pct.toLocaleString('es-AR')}%`;
}

function MonthAmount({
  cents,
  disabled,
  label,
  onSave,
}: {
  cents: number;
  disabled: boolean;
  label: string;
  onSave: (amount: number) => Promise<void>;
}) {
  const [text, setText] = useState(cents ? decimal(cents).replace('.', ',') : '');
  useEffect(() => {
    setText(cents ? decimal(cents).replace('.', ',') : '');
  }, [cents]);
  async function commit() {
    const next = text.trim() ? parseDecimal(text) : 0;
    if (next === cents) return;
    await onSave(next);
  }
  return (
    <input
      className="sheet-amount"
      aria-label={label}
      inputMode="decimal"
      disabled={disabled}
      value={text}
      placeholder="—"
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        void commit().catch(() => {
          setText(cents ? decimal(cents).replace('.', ',') : '');
        });
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
      }}
    />
  );
}

type SituationColumn = 'investment' | 'recovered' | 'pending' | 'profit' | 'settlement';

/** Qué significa cada columna de Situación financiera y cómo se calcula. */
const SITUATION_HELP: Record<SituationColumn, { title: string; body: React.ReactNode }> = {
  investment: {
    title: 'Inversión',
    body: (
      <>
        <p>Todo lo que pagó el socio con su plata para el negocio.</p>
        <p>Se calcula sumando:</p>
        <ul>
          <li>Pagos a proveedor: de pedidos, de cargas de stock y anticipos.</li>
          <li>Gastos publicitarios, gastos extras y otros.</li>
          <li>
            Cargas de stock marcadas como pagadas por él que no tienen un pago
            registrado.
          </li>
        </ul>
      </>
    ),
  },
  recovered: {
    title: 'Capital recuperado',
    body: (
      <>
        <p>La parte de su inversión que ya le corresponde que le vuelva.</p>
        <p>Se calcula sumando:</p>
        <ul>
          <li>
            El costo de cada pedido cobrado por completo, para el socio que pagó
            ese producto (el stock o el proveedor que lo fabricó). Un pedido con
            pago parcial no suma hasta cobrarse entero.
          </li>
          <li>
            El costo de los sponsoreos, para quien pagó el producto regalado,
            sin esperar ningún cobro.
          </li>
          <li>
            Los gastos hundidos —publicidad, gastos extras, otros y pagos a
            proveedor sin pedido ni stock—, para quien los pagó, apenas se
            cargan.
          </li>
        </ul>
      </>
    ),
  },
  pending: {
    title: 'Pendiente',
    body: (
      <>
        <p>Plata del socio que todavía está puesta en el negocio.</p>
        <p>
          Se calcula como <b>Inversión − Capital recuperado</b>.
        </p>
        <p>
          Casi todo es stock sin vender, pedidos que no se cobraron del todo y
          anticipos a proveedores. Baja a medida que se venden y se cobran.
        </p>
      </>
    ),
  },
  profit: {
    title: 'Ganancia',
    body: (
      <>
        <p>La parte del socio en la ganancia neta del negocio.</p>
        <p>
          Se calcula como <b>Ganancia neta × % del socio</b>, sobre todos los
          meses. La ganancia neta es la de Resultados: facturación − costo −
          sponsoreo − gastos publicitarios − gastos operativos − comisiones.
        </p>
        <p>Si el negocio da pérdida, la ganancia de cada socio es negativa.</p>
      </>
    ),
  },
  settlement: {
    title: 'Liquidación',
    body: (
      <>
        <p>Lo que le corresponde al socio en total.</p>
        <p>
          Se calcula como <b>Capital recuperado + Ganancia</b>.
        </p>
        <p>
          Ejemplo: un producto cuesta 200 y se vende a 300. Quien pagó el
          producto recupera 200, y los 100 de ganancia se reparten por %. Con
          50 % cada uno, a quien pagó le tocan 250 y al otro 50.
        </p>
        <p>No descuenta los cashouts que el socio ya retiró.</p>
      </>
    ),
  },
};

/** Título de columna con su botón de ayuda. */
function HelpTitle({
  column,
  label,
  onHelp,
}: {
  column: SituationColumn;
  label?: string;
  onHelp: (column: SituationColumn) => void;
}) {
  const title = label || SITUATION_HELP[column].title;
  return (
    <span className="help-title">
      {title}
      <button
        type="button"
        className="help-button"
        aria-label={`Qué es ${SITUATION_HELP[column].title}`}
        onClick={(e) => {
          e.stopPropagation();
          onHelp(column);
        }}
      >
        <CircleHelp size={14} />
      </button>
    </span>
  );
}

function ResultMonth({
  row,
  money,
  busy,
  onSave,
  onOpen,
}: {
  row: MonthlyResult;
  money: (n: number) => React.ReactNode;
  busy: boolean;
  /** Sin onSave (vista anual) las comisiones son de solo lectura. */
  onSave?: (kind: 'mkt' | 'comisiones', amount: number) => Promise<void>;
  /** Abre la lista de lo que suma una fila. */
  onOpen?: (line: ResultLine) => void;
}) {
  const hasResult = !!(
    row.billed ||
    row.cost ||
    row.grossProfit ||
    row.mkt ||
    row.commissions ||
    row.operating
  );
  const marketingOnly = row.mkt - row.sponsorship;
  const grossPct = ofBilled(row.grossProfit, row.billed);
  const netPct = ofBilled(row.profit, row.billed);
  /** Una fila que se toca para ver su detalle. */
  const line = (
    id: ResultLine,
    value: React.ReactNode,
    extra?: React.ReactNode,
    className?: string,
  ) => (
    <div
      className={`result-line${onOpen ? ' is-clickable' : ''}${className ? ` ${className}` : ''}`}
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={onOpen ? `Ver detalle de ${RESULT_LINE_LABELS[id]}` : undefined}
      onClick={onOpen ? () => onOpen(id) : undefined}
      onKeyDown={
        onOpen
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpen(id);
              }
            }
          : undefined
      }
    >
      <dt>
        {RESULT_LINE_LABELS[id]}
        {extra}
      </dt>
      {value}
    </div>
  );
  const negative = (cents: number) => (
    <dd className="amount">{sheetValue(cents ? -cents : 0, money)}</dd>
  );
  return (
    <article className="result-month">
      <h3>
        {row.label} {row.year}
      </h3>
      <dl>
        <div className="result-section">Ventas</div>
        {line('billed', <dd className="amount">{sheetValue(row.billed, money)}</dd>)}
        {line('cost', negative(row.cost))}
        {line(
          'grossProfit',
          <dd className="amount">{hasResult ? money(row.grossProfit) : '—'}</dd>,
          grossPct ? <span className="result-pct">{grossPct}</span> : null,
          'result-subtotal',
        )}
        <div className="result-section">Gastos</div>
        {line('sponsorship', negative(row.sponsorship))}
        {line('ads', negative(marketingOnly))}
        {line('operating', negative(row.operating))}
        {line(
          'commissions',
          onSave ? (
            // Se edita acá mismo: tocar el monto no abre el detalle.
            <dd onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
              <MonthAmount
                cents={row.commissions}
                disabled={busy}
                label={`Comisiones ${row.label}`}
                onSave={(amount) => onSave('comisiones', amount)}
              />
            </dd>
          ) : (
            negative(row.commissions)
          ),
        )}
        <div className="result-profit-row">
          <dt>
            Ganancia neta
            {netPct ? <span className="result-pct">{netPct}</span> : null}
          </dt>
          <dd
            className={`sheet-profit${row.profit < 0 ? ' money-neg' : ''}`}
          >
            {hasResult ? money(row.profit) : '—'}
          </dd>
        </div>
      </dl>
    </article>
  );
}

/** El período de una tarjeta del resultado: el año entero o un mes. */
function resultPeriod(row: MonthlyResult) {
  return row.month.endsWith('-00') ? String(row.year) : row.month;
}

export function AccountBoard({
  data,
  save,
  view = 'board',
  initialYear,
  onOpenMovement,
}: {
  data: Data;
  save: (body: Record<string, unknown>) => Promise<void>;
  view?: AccountView;
  initialYear?: number;
  onOpenMovement?: (ref: MovementRef) => void;
}) {
  const results = useMemo(
    () =>
      monthlyResults(
        data.orders,
        data.expenses,
        data.entries || [],
        data.currency,
      ),
    [data.orders, data.expenses, data.entries, data.currency],
  );
  const years = useMemo(() => {
    const set = new Set<number>([
      currentYear(),
      ...results.map((row) => row.year),
      ...data.cashouts.map((row) => Number(row.date.slice(0, 4))),
      ...(data.entries || []).map((row) => Number(row.date.slice(0, 4))),
    ]);
    return [...set]
      .filter((year) => Number.isFinite(year))
      .sort((a, b) => b - a);
  }, [results, data.cashouts, data.entries]);
  const [year, Y] = useState(() => {
    if (initialYear && years.includes(initialYear)) return initialYear;
    const withData = years.find(
      (value) =>
        results.some((row) => row.year === value) ||
        data.cashouts.some((row) => row.date.startsWith(String(value))) ||
        (data.entries || []).some((row) =>
          row.date.startsWith(String(value)),
        ),
    );
    return withData || years[0] || currentYear();
  });
  const [monthIndex, setMonthIndex] = useState(ALL_MONTHS);
  const [ledgerMonth, setLedgerMonth] = useState('all');
  const [ledgerFocus, setLedgerFocus] = useState<LedgerFocus | null>(null);
  const [ledgerConcept, setLedgerConcept] = useState('all');
  useEffect(() => {
    if (view !== 'movimientos') return;
    const params = new URLSearchParams(window.location.search);
    const kind = params.get('tipo');
    if (kind === 'cobros' || kind === 'egresos' || kind === 'todos')
      setLedgerFocus({ partner: params.get('socio'), kind });
  }, [view]);
  const [busy, B] = useState(false);
  const [error, E] = useState('');
  const [cashoutOpen, setCashoutOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState<SituationColumn | null>(null);
  const [cashOpen, setCashOpen] = useState(false);
  /** Fila del resultado abierta: qué suma y en qué período. */
  const [resultOpen, setResultOpen] = useState<{
    line: ResultLine;
    period: string;
    title: string;
  } | null>(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const [cashout, C] = useState({
    partner_id: data.partners.find((partner) => !partner.archived)?.id || '',
    amount: '',
    date: today(),
    notes: '',
  });
  const [entry, setEntry] = useState({
    concept: 'pago_proveedor',
    detail: '',
    partner_id: data.partners.find((partner) => !partner.archived)?.id || '',
    supplier_id: '',
    order_id: '',
    order_item_ids: [] as string[],
    stock_movement_ids: [] as string[],
    receipt: '',
    amount: '',
    currency: data.currency === 'ARS' ? 'ARS' : 'USD',
    fx_rate: '',
    date: today(),
  });
  const entryOrder = entry.order_id
    ? data.orders.find((order) => order.id === entry.order_id)
    : undefined;
  const yearRows = yearSheet(year, results);
  const previewRow: MonthlyResult =
    monthIndex === ALL_MONTHS
      ? {
          ...totalsOf(yearRows),
          month: `${year}-00`,
          year,
          monthIndex: ALL_MONTHS,
          label: 'Año',
        }
      : yearRows[monthIndex] || yearRows[0];
  const boardTotals = totalsOf(results);
  const allProfit = boardTotals.profit;
  // En cuenta = cobros − MKT − comisiones − cashouts − movimientos.
  // MKT ya incluye sponsoreo; los pagos a proveedor de esos pedidos no se restan.
  const leftover = remainingProfit(
    accountInflow(boardTotals),
    data.cashouts,
    data.entries || [],
    data.currency,
    data.orders,
  );
  const yearCashouts = data.cashouts
    .filter((row) => row.date.startsWith(String(year)))
    .reduce((sum, row) => sum + row.amount, 0);
  const activeOrders = data.orders.filter(orderIsLive);
  const outstanding = activeOrders.reduce(
    (sum, order) => sum + Math.max(0, order.total - order.paid),
    0,
  );
  const unpaidOrders = activeOrders.filter((order) => order.paid < order.total);
  const partners = data.partners.filter((partner) => !partner.archived);
  const suppliers = data.contacts.filter(
    (contact) => contact.kind === 'supplier' && !contact.archived,
  );
  const supplierNames = useMemo(
    () =>
      new Map(
        data.contacts
          .filter((contact) => contact.kind === 'supplier')
          .map((contact) => [contact.id, contact.name]),
      ),
    [data.contacts],
  );
  const customerNames = useMemo(
    () =>
      new Map(
        data.contacts
          .filter((contact) => contact.kind === 'customer')
          .map((contact) => [contact.id, contact.name]),
      ),
    [data.contacts],
  );
  const entrySupplierId = entry.supplier_id || suppliers[0]?.id || '';
  const orderOptions = useMemo(() => {
    const live = data.orders.filter(
      (order) =>
        !order.archived && !order.deleted && order.status !== 'cotización',
    );
    const matched = entrySupplierId
      ? live.filter((order) =>
          order.items.some(
            (item) => item.selections.supplier_id === entrySupplierId,
          ),
        )
      : live;
    const list = matched.length ? matched : live;
    return [...list]
      .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
      .slice(0, 80)
      .map((order) => ({
        value: order.id,
        label: [
          order.number,
          customerNames.get(order.customer_id) || 'Sin cliente',
          formatDate(order.date),
        ].join(' · '),
      }));
  }, [data.orders, entrySupplierId, customerNames]);
  const sharesReady = sharesAreComplete(partners);
  const selectedPartner =
    partners.find((partner) => partner.id === cashout.partner_id) ||
    partners[0];
  const partnerAvailable = cashoutLimit(
    selectedPartner,
    allProfit,
    data.cashouts,
    partners,
  );
  const balances = partnerBalances(allProfit, partners, data.cashouts);
  const situation = financialSituation(
    allProfit,
    partners,
    data.cashouts,
    data.orders,
    data.movements,
    data.products,
    data.entries || [],
    data.currency,
  );
  const ledger = accountLedger(
    results,
    data.cashouts,
    data.partners,
    data.entries || [],
    data.currency,
    supplierNames,
    data.orders,
    customerNames,
    data.payments || [],
  );
  const yearLedger = [
    ...ledger.filter((entry) => entry.date.startsWith(String(year))),
  ].reverse();
  // Running cash ledger (cobros − cashouts − movimientos), not leftover/"En cuenta".
  // yearLedger is newest-first, so [0] is the year-end balance.
  const yearEndBalance =
    yearLedger[0]?.balance ??
    ledger.filter((entry) => entry.date < `${year}-01-01`).at(-1)?.balance ??
    0;
  const yearSummary = ledgerSummary(yearLedger, data.currency);
  const monthLedger =
    ledgerMonth === 'all'
      ? yearLedger
      : yearLedger.filter(
          (entry) =>
            entry.date.slice(5, 7) ===
            String(Number(ledgerMonth) + 1).padStart(2, '0'),
        );
  const monthSummary = ledgerSummary(monthLedger, data.currency);
  const focusedLedger = ledgerFocus
    ? ledgerFilter(monthLedger, data.currency, ledgerFocus)
    : monthLedger;
  const detailLedger =
    ledgerConcept === 'all'
      ? focusedLedger
      : focusedLedger.filter((entry) => entry.concept === ledgerConcept);
  const focusHref = (focus: LedgerFocus | null) => {
    const params = new URLSearchParams({
      vista: 'movimientos',
      anio: String(year),
    });
    if (focus?.partner) params.set('socio', focus.partner);
    if (focus) params.set('tipo', focus.kind);
    return `/?${params}`;
  };
  function pickFocus(focus: LedgerFocus | null) {
    setLedgerFocus(focus);
    window.history.replaceState(null, '', focusHref(focus));
  }
  function focusLegend(focus: LedgerFocus, count: number) {
    const [one, many] =
      focus.kind === 'cobros'
        ? ['cobro', 'cobros']
        : focus.kind === 'egresos'
          ? ['egreso', 'egresos']
          : ['movimiento', 'movimientos'];
    const who =
      focus.partner === null
        ? ''
        : focus.partner === LEDGER_NO_PARTNER
          ? ' sin socio'
          : ` de ${focus.partner}`;
    return `${count} ${count === 1 ? one : many}${who}`;
  }
  /** El importe como texto, para donde no se puede poner un elemento. */
  const montoTexto = (cents: number) => formatMoney(cents, data.currency);
  /** El importe para mostrar; en rojo cuando está en contra. */
  const money = (cents: number) => (
    <span className={cents < 0 ? 'money-neg' : undefined}>{montoTexto(cents)}</span>
  );
  function openEntryForm() {
    E('');
    setEntry({
      concept: 'pago_proveedor',
      detail: '',
      partner_id: partners[0]?.id || '',
      supplier_id: suppliers[0]?.id || '',
      order_id: '',
      order_item_ids: [],
      stock_movement_ids: [],
      receipt: '',
      amount: '',
      currency: data.currency === 'ARS' ? 'ARS' : 'USD',
      fx_rate: '',
      date: today(),
    });
    setEntryOpen(true);
  }
  function openLedgerMovement(entry: LedgerEntry) {
    const ref = movementRefOf(entry);
    if (ref) onOpenMovement?.(ref);
  }
  const fxPreview = previewFx(entry.currency, entry.amount, entry.fx_rate);
  async function run(body: Record<string, unknown>, after?: () => void) {
    B(true);
    E('');
    try {
      await save(body);
      after?.();
    } catch (e) {
      E((e as Error).message);
      throw e;
    } finally {
      B(false);
    }
  }
  function saveMonth(month: string, kind: 'mkt' | 'comisiones', amount: number) {
    return run({ action: 'month_expense', kind, month, amount });
  }
  const yearPick = (
    <Pick
      label="Año"
      value={String(year)}
      onChange={(value) => Y(Number(value))}
      options={years.map((value) => ({
        value: String(value),
        label: String(value),
      }))}
    />
  );
  const monthPick = (
    <Pick
      label="Mes"
      value={String(monthIndex)}
      onChange={(value) => setMonthIndex(Number(value))}
      options={[
        { value: String(ALL_MONTHS), label: 'Todos los meses' },
        ...MONTHS.map((label, index) => ({
          value: String(index),
          label,
        })),
      ]}
    />
  );
  const newEntryButton = (
    <button type="button" className="secondary" onClick={openEntryForm}>
      <Plus size={15} /> movimiento
    </button>
  );
  function summaryTable(summary: ReturnType<typeof ledgerSummary>) {
    const signed = (cents: number, sign: 1 | -1) =>
      cents ? money(sign * cents) : '—';
    const pick = (
      partner: string,
      kind: LedgerFocus['kind'],
      value: number,
      label: React.ReactNode,
    ) => {
      if (!value) return label;
      const focus = { partner: partner === 'Total' ? null : partner, kind };
      if (view !== 'movimientos')
        return (
          <CrmLink className="summary-pick" href={focusHref(focus)}>
            {label}
          </CrmLink>
        );
      const active =
        ledgerFocus?.partner === focus.partner && ledgerFocus.kind === kind;
      return (
        <button
          type="button"
          className={`summary-pick${active ? ' is-active' : ''}`}
          aria-pressed={active}
          onClick={() => pickFocus(active ? null : focus)}
        >
          {label}
        </button>
      );
    };
    return (
      <>
        <div className="desktop-table">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Socio</TableHead>
                <TableHead>Movimientos</TableHead>
                <TableHead className="ledger-col-amount">Cobros</TableHead>
                <TableHead className="ledger-col-amount">Egresos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.rows.length ? (
                <>
                  {[...summary.rows, { ...summary, partner: 'Total' }].map(
                    (row) => (
                      <TableRow
                        key={row.partner}
                        className={
                          'rows' in row ? 'account-total' : undefined
                        }
                      >
                        <TableCell>{row.partner}</TableCell>
                        <TableCell>
                          {pick(row.partner, 'todos', row.count, String(row.count))}
                        </TableCell>
                        <TableCell className="ledger-col-amount">
                          {pick(
                            row.partner,
                            'cobros',
                            row.collected,
                            signed(row.collected, 1),
                          )}
                        </TableCell>
                        <TableCell
                          className={`ledger-col-amount${row.outflow ? ' money-neg' : ''}`}
                        >
                          {pick(
                            row.partner,
                            'egresos',
                            row.outflow,
                            signed(row.outflow, -1),
                          )}
                        </TableCell>
                      </TableRow>
                    ),
                  )}
                </>
              ) : (
                <TableRow>
                  <TableCell colSpan={4}>
                    No hay movimientos en este período.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="record-card-list partner-balance-cards">
          {(summary.rows.length
            ? [...summary.rows, { ...summary, partner: 'Total' }]
            : []
          ).map((row) => (
            <article className="record-card" key={row.partner}>
              <div className="record-card-top">
                <b>{row.partner}</b>
              </div>
              <dl className="record-card-facts">
                <div>
                  <dt>Cobros</dt>
                  <dd>
                    {pick(
                      row.partner,
                      'cobros',
                      row.collected,
                      signed(row.collected, 1),
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Egresos</dt>
                  <dd className={row.outflow ? 'money-neg' : ''}>
                    {pick(
                      row.partner,
                      'egresos',
                      row.outflow,
                      signed(row.outflow, -1),
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Movimientos</dt>
                  <dd>
                    {pick(row.partner, 'todos', row.count, String(row.count))}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </>
    );
  }
  function ledgerList(rows: LedgerEntry[], emptyText: string) {
    return (
      <>
        <div className="desktop-table ledger-table">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="ledger-col-date">Fecha</TableHead>
                <TableHead className="ledger-col-movement">Movimiento</TableHead>
                <TableHead className="ledger-col-amount">Importe</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length ? (
                rows.map((entry, index) => {
                  const clickable =
                    !!movementRefOf(entry) && !!onOpenMovement;
                  return (
                    <TableRow
                      key={`${entry.date}-${entry.label}-${index}`}
                      className={clickable ? 'clickable-row' : undefined}
                      onClick={
                        clickable ? () => openLedgerMovement(entry) : undefined
                      }
                    >
                      <TableCell className="ledger-col-date">
                        {formatDate(entry.date)}
                      </TableCell>
                      <TableCell className="ledger-col-movement">
                        {clickable ? (
                          <button
                            type="button"
                            className="record-link"
                            onClick={(e) => {
                              e.stopPropagation();
                              openLedgerMovement(entry);
                            }}
                          >
                            {entry.label}
                          </button>
                        ) : (
                          entry.label
                        )}
                        {entry.partner ? ` · ${entry.partner}` : ''}
                        {entry.actor ? ` · Registrado por ${entry.actor}` : ''}
                        {entry.notes ? ` · ${entry.notes}` : ''}
                        {entry.receipt ? (
                          <a
                            className="entry-receipt"
                            href={entry.receipt}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Factura
                          </a>
                        ) : null}
                      </TableCell>
                      <TableCell
                        className={`ledger-col-amount${entry.amount < 0 ? ' money-neg' : ''}`}
                      >
                        {formatMoney(
                          entry.amount,
                          entry.currency || data.currency,
                        )}
                        {entry.kind === 'movimiento' && entryFxNote(entry) ? (
                          <small className="entry-fx">
                            {entryFxNote(entry)}
                          </small>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={3}>{emptyText}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="record-card-list ledger-list">
          {rows.length ? null : <p className="hint">{emptyText}</p>}
          {rows.map((entry, index) => {
            const clickable = !!movementRefOf(entry) && !!onOpenMovement;
            return (
              <article
                className={`ledger-row${clickable ? ' clickable-row' : ''}`}
                key={`${entry.date}-${entry.label}-${index}`}
                onClick={
                  clickable ? () => openLedgerMovement(entry) : undefined
                }
              >
                <div className="ledger-row-top">
                  {clickable ? (
                    <button
                      type="button"
                      className="record-link"
                      onClick={(e) => {
                        e.stopPropagation();
                        openLedgerMovement(entry);
                      }}
                    >
                      {entry.label}
                    </button>
                  ) : (
                    <b>{entry.label}</b>
                  )}
                  <span className={entry.amount < 0 ? 'money-neg' : ''}>
                    {formatMoney(
                      entry.amount,
                      entry.currency || data.currency,
                    )}
                  </span>
                </div>
                <small>
                  {formatDate(entry.date)}
                  {entry.partner ? ` · ${entry.partner}` : ''}
                  {entry.actor ? ` · Registrado por ${entry.actor}` : ''}
                  {entry.notes ? ` · ${entry.notes}` : ''}
                  {entry.receipt ? ' · factura' : ''}
                  {entry.kind === 'movimiento' && entryFxNote(entry)
                    ? ` · ${entryFxNote(entry)}`
                    : ''}
                </small>
              </article>
            );
          })}
        </div>
      </>
    );
  }
  const partnerNames = new Map(data.partners.map((p) => [p.id, p.name]));
  const resultRows = resultOpen
    ? resultDetail(
        resultOpen.line,
        resultOpen.period,
        data.orders,
        data.expenses,
        data.entries || [],
        data.currency,
        {
          customers: customerNames,
          suppliers: supplierNames,
          partners: partnerNames,
        },
      )
    : [];
  const helpDialog = (
    <Dialog
      open={!!helpOpen}
      onOpenChange={(open) => {
        if (!open) setHelpOpen(null);
      }}
    >
      <DialogContent className="crm-dialog crm-dialog-help">
        <DialogHeader>
          <DialogTitle>{helpOpen ? SITUATION_HELP[helpOpen].title : ''}</DialogTitle>
          <DialogDescription>Situación financiera</DialogDescription>
        </DialogHeader>
        <div className="help-body">{helpOpen ? SITUATION_HELP[helpOpen].body : null}</div>
      </DialogContent>
    </Dialog>
  );
  const cashLines = cashOpen
    ? cashBreakdown(
        boardTotals,
        data.cashouts,
        data.entries || [],
        data.orders,
        data.currency,
      )
    : [];
  const cashDialog = (
    <Dialog open={cashOpen} onOpenChange={setCashOpen}>
      <DialogContent className="crm-dialog crm-dialog-result max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
        <DialogHeader>
          <DialogTitle>Saldo de caja</DialogTitle>
          <DialogDescription>
            La caja del negocio: todo lo cobrado menos todo lo que salió, desde
            el inicio. Si da negativo, los socios pusieron más de lo que entró;
            esa plata vuelve a medida que se vende el stock y se cobran los
            pedidos (ver Pendiente en Situación financiera).
          </DialogDescription>
        </DialogHeader>
        <ul className="result-detail">
          {cashLines.map((line) => (
            <li key={line.key}>
              <div>
                <span className="result-detail-main">
                  <b>{line.label}</b>
                  {line.hint || line.count ? (
                    <small>
                      {[
                        line.hint,
                        line.count
                          ? `${line.count} ${line.count === 1 ? 'registro' : 'registros'}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  ) : null}
                </span>
                <span className="result-detail-amount">{money(line.amount)}</span>
              </div>
            </li>
          ))}
          <li className="result-detail-total">
            <div>
              <span className="result-detail-main">
                <b>Saldo de caja</b>
              </span>
              <span className="result-detail-amount">
                {money(cashLines.reduce((sum, line) => sum + line.amount, 0))}
              </span>
            </div>
          </li>
        </ul>
      </DialogContent>
    </Dialog>
  );
  const resultDialog = (
    <Dialog
      open={!!resultOpen}
      onOpenChange={(open) => {
        if (!open) setResultOpen(null);
      }}
    >
      <DialogContent className="crm-dialog crm-dialog-result max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
        <DialogHeader>
          <DialogTitle>
            {resultOpen ? RESULT_LINE_LABELS[resultOpen.line] : ''}
          </DialogTitle>
          <DialogDescription>
            {resultOpen?.title} · {resultRows.length}{' '}
            {resultRows.length === 1 ? 'registro' : 'registros'}
          </DialogDescription>
        </DialogHeader>
        {resultRows.length ? (
          <ul className="result-detail">
            {resultRows.map((row) => {
              const ref = row.ref;
              const content = (
                <>
                  <span className="result-detail-main">
                    <b>{row.label}</b>
                    <small>
                      {formatDate(row.date)}
                      {row.detail ? ` · ${row.detail}` : ''}
                    </small>
                  </span>
                  <span className="result-detail-amount">{money(row.amount)}</span>
                </>
              );
              return (
                <li key={row.key}>
                  {ref && onOpenMovement ? (
                    <button
                      type="button"
                      onClick={() => {
                        setResultOpen(null);
                        onOpenMovement(ref);
                      }}
                    >
                      {content}
                    </button>
                  ) : (
                    <div>{content}</div>
                  )}
                </li>
              );
            })}
            <li className="result-detail-total">
              <div>
                <span className="result-detail-main">
                  <b>Total</b>
                </span>
                <span className="result-detail-amount">
                  {money(resultRows.reduce((sum, row) => sum + row.amount, 0))}
                </span>
              </div>
            </li>
          </ul>
        ) : (
          <p className="hint">No hay registros en este período.</p>
        )}
      </DialogContent>
    </Dialog>
  );
  if (view === 'resultados') {
    return (
      <div className="account-board">
        {resultDialog}
        <ErrorBox message={error} />
        <section className="panel account-sheet">
          <div className="panel-heading">
            <h2>Resultados</h2>
          </div>
          <div className="result-tools result-tools-bar">{yearPick}</div>
          <div className="result-months">
            {yearRows.map((row) => (
              <ResultMonth
                key={row.month}
                row={row}
                money={money}
                busy={busy}
                onSave={(kind, amount) => saveMonth(row.month, kind, amount)}
                onOpen={(line) =>
                  setResultOpen({
                    line,
                    period: resultPeriod(row),
                    title: `${row.label} ${row.year}`,
                  })
                }
              />
            ))}
          </div>
        </section>
      </div>
    );
  }
  return (
    <div className="account-board">
      <ErrorBox message={error} />
      {view === 'movimientos' ? (
        <>
          <section className="panel">
            <div className="panel-heading">
              <h2>
                {ledgerMonth === 'all'
                  ? `Movimientos ${year}`
                  : `Movimientos ${MONTHS[Number(ledgerMonth)]} ${year}`}
              </h2>
              <div className="ledger-heading-actions">
                <span
                  className={`ledger-heading-saldo${yearEndBalance < 0 ? ' money-neg' : ''}`}
                >
                  Saldo {money(yearEndBalance)}
                </span>
                {newEntryButton}
              </div>
            </div>
            <div className="result-tools result-tools-bar">
              <Pick
                label="Mes"
                value={ledgerMonth}
                onChange={setLedgerMonth}
                options={[
                  { value: 'all', label: 'Todos los meses' },
                  ...MONTHS.map((label, index) => ({
                    value: String(index),
                    label,
                  })),
                ]}
              />
              {yearPick}
            </div>
            {summaryTable(monthSummary)}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>
                Detalle
                {ledgerFocus ? (
                  <span className="heading-note">
                    {' '}
                    ({focusLegend(ledgerFocus, detailLedger.length)})
                  </span>
                ) : null}
              </h2>
              <div className="ledger-heading-actions">
                <Pick
                  label="Filtrar"
                  value={ledgerConcept}
                  onChange={setLedgerConcept}
                  options={[
                    { value: 'all', label: 'Todos' },
                    ...ACCOUNT_CONCEPTS.map((item) => ({
                      value: item.id,
                      label: item.label,
                    })),
                  ]}
                />
                {ledgerFocus ? (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => pickFocus(null)}
                  >
                    Ver todos
                  </button>
                ) : (
                  <span>
                    {detailLedger.length} movimiento
                    {detailLedger.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>
            </div>
            {ledgerList(
              detailLedger,
              ledgerConcept !== 'all'
                ? `No hay ${
                    ACCOUNT_CONCEPTS.find((item) => item.id === ledgerConcept)
                      ?.label || 'movimientos'
                  }.`
                : ledgerMonth === 'all'
                  ? `No hay movimientos en ${year}.`
                  : `No hay movimientos en ${MONTHS[Number(ledgerMonth)]} ${year}.`,
            )}
          </section>
        </>
      ) : (
        <>
          <div className="seg year-seg" role="tablist" aria-label="Año">
            {years.map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={year === value}
                className={year === value ? 'selected' : ''}
                onClick={() => Y(value)}
              >
                {value}
              </button>
            ))}
          </div>
          <div className="metrics">
            {[
              {
                label: 'Por cobrar',
                value: outstanding,
                hint: unpaidOrders.length
                  ? `${unpaidOrders.length} pedido${unpaidOrders.length === 1 ? '' : 's'} con saldo`
                  : 'Sin saldos pendientes',
              },
              {
                label: 'Saldo de caja',
                value: leftover,
                hint:
                  leftover < 0
                    ? 'Lo que los socios tienen puesto en el negocio · Ver detalle'
                    : 'Cobrado − pagado · Ver detalle',
                onOpen: () => setCashOpen(true),
              },
              {
                label: 'Cashouts',
                value: yearCashouts,
                hint: `${year}`,
              },
            ].map(({ label, value, hint, onOpen }: {
              label: string;
              value: number;
              hint: string;
              onOpen?: () => void;
            }) =>
              onOpen ? (
                <button
                  type="button"
                  className="metric metric-button"
                  key={label}
                  onClick={onOpen}
                >
                  <p>{label}</p>
                  <strong className={value < 0 ? 'money-neg' : ''}>
                    {money(value)}
                  </strong>
                  <span>{hint}</span>
                </button>
              ) : (
                <article className="metric" key={label}>
                  <p>{label}</p>
                  <strong className={value < 0 ? 'money-neg' : ''}>
                    {money(value)}
                  </strong>
                  <span>{hint}</span>
                </article>
              ),
            )}
          </div>
          <section className="panel account-sheet">
            <div className="panel-heading">
              <h2>Resultados</h2>
              <CrmLink href={`/?vista=resultados&anio=${year}`}>
                Ver todo <ArrowUpRight size={15} />
              </CrmLink>
            </div>
            <div className="result-tools result-tools-bar">
              {monthPick}
              {yearPick}
            </div>
            {previewRow ? (
              <div className="result-months result-preview">
                <ResultMonth
                  row={previewRow}
                  money={money}
                  busy={busy}
                  onOpen={(line) =>
                    setResultOpen({
                      line,
                      period: resultPeriod(previewRow),
                      title:
                        previewRow.label === 'Año'
                          ? `Año ${previewRow.year}`
                          : `${previewRow.label} ${previewRow.year}`,
                    })
                  }
                  onSave={
                    monthIndex === ALL_MONTHS
                      ? undefined
                      : (kind, amount) =>
                          saveMonth(previewRow.month, kind, amount)
                  }
                />
              </div>
            ) : null}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>Situación financiera</h2>
            </div>
            <p className="hint">
              Inversión = movimientos pagados por cada socio (cada ingreso de
              stock pagado genera su movimiento). En cada venta, un socio
              recupera el costo del proveedor; la ganancia se reparte según el
              %. Ejemplo: costo 200, venta 300 → quien recupera cobra 250 y el
              otro 50.
            </p>
            {partners.length ? (
              <>
                <div className="desktop-table">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Socio</TableHead>
                        <TableHead>
                          <HelpTitle column="investment" onHelp={setHelpOpen} />
                        </TableHead>
                        <TableHead>
                          <HelpTitle column="recovered" onHelp={setHelpOpen} />
                        </TableHead>
                        <TableHead>
                          <HelpTitle column="pending" onHelp={setHelpOpen} />
                        </TableHead>
                        <TableHead>
                          <HelpTitle column="profit" onHelp={setHelpOpen} />
                        </TableHead>
                        <TableHead>
                          <HelpTitle column="settlement" onHelp={setHelpOpen} />
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {situation.map((row) => (
                        <TableRow key={row.partner.id}>
                          <TableCell>
                            {row.partner.name}
                            <small>{shareLabel(row.partner.share)}</small>
                          </TableCell>
                          <TableCell>{money(row.investment)}</TableCell>
                          <TableCell>
                            {row.recovered ? money(row.recovered) : '—'}
                          </TableCell>
                          <TableCell
                            className={row.pending > 0 ? 'money-neg' : ''}
                          >
                            {money(row.pending)}
                          </TableCell>
                          <TableCell>{money(row.profit)}</TableCell>
                          <TableCell>{money(row.settlement)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="record-card-list partner-balance-cards">
                  {situation.map((row) => (
                    <article className="record-card" key={row.partner.id}>
                      <div className="record-card-top">
                        <b>
                          {row.partner.name}
                          {row.partner.share
                            ? ` · ${shareLabel(row.partner.share)}`
                            : ''}
                        </b>
                        <span className={row.pending > 0 ? 'money-neg' : ''}>
                          {money(row.pending)}
                        </span>
                      </div>
                      <dl className="record-card-facts">
                        <div>
                          <dt>
                            <HelpTitle column="investment" onHelp={setHelpOpen} />
                          </dt>
                          <dd>{money(row.investment)}</dd>
                        </div>
                        <div>
                          <dt>
                            <HelpTitle column="recovered" label="Recuperado" onHelp={setHelpOpen} />
                          </dt>
                          <dd>{row.recovered ? money(row.recovered) : '—'}</dd>
                        </div>
                        <div>
                          <dt>
                            <HelpTitle column="pending" onHelp={setHelpOpen} />
                          </dt>
                          <dd className={row.pending > 0 ? 'money-neg' : ''}>
                            {money(row.pending)}
                          </dd>
                        </div>
                        <div>
                          <dt>
                            <HelpTitle column="profit" onHelp={setHelpOpen} />
                          </dt>
                          <dd>{money(row.profit)}</dd>
                        </div>
                        <div>
                          <dt>
                            <HelpTitle column="settlement" onHelp={setHelpOpen} />
                          </dt>
                          <dd>{money(row.settlement)}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <p className="hint">
                Agregá socios en Configuración para ver la situación financiera.
              </p>
            )}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>Caja de socios</h2>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  E('');
                  setCashoutOpen(true);
                }}
              >
                <Plus size={15} /> cashout
              </button>
            </div>
            {partners.length ? (
              <>
                <div className="desktop-table">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Socio</TableHead>
                        <TableHead>%</TableHead>
                        <TableHead>Ganancia</TableHead>
                        <TableHead>Cashouts</TableHead>
                        <TableHead>Disponible</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {balances.map((row) => (
                        <TableRow key={row.partner.id}>
                          <TableCell>{row.partner.name}</TableCell>
                          <TableCell>{shareLabel(row.partner.share)}</TableCell>
                          <TableCell>{money(row.assigned)}</TableCell>
                          <TableCell>
                            {row.taken ? money(row.taken) : '—'}
                          </TableCell>
                          <TableCell
                            className={row.available < 0 ? 'money-neg' : ''}
                          >
                            {money(row.available)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="record-card-list partner-balance-cards">
                  {balances.map((row) => (
                    <article className="record-card" key={row.partner.id}>
                      <div className="record-card-top">
                        <b>
                          {row.partner.name}
                          {row.partner.share
                            ? ` · ${shareLabel(row.partner.share)}`
                            : ''}
                        </b>
                        <span className={row.available < 0 ? 'money-neg' : ''}>
                          {money(row.available)}
                        </span>
                      </div>
                      <dl className="record-card-facts">
                        <div>
                          <dt>Ganancia</dt>
                          <dd>{money(row.assigned)}</dd>
                        </div>
                        <div>
                          <dt>Cashouts</dt>
                          <dd>{row.taken ? money(row.taken) : '—'}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <p className="hint">
                Agregá un socio en Configuración para registrar cashouts a su
                nombre.
              </p>
            )}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>Movimientos {year}</h2>
              <div className="ledger-heading-actions">
                <span
                  className={`ledger-heading-saldo${yearEndBalance < 0 ? ' money-neg' : ''}`}
                >
                  Saldo {money(yearEndBalance)}
                </span>
                {newEntryButton}
                <CrmLink
                  className="secondary"
                  href={`/?vista=movimientos&anio=${year}`}
                >
                  Ver movimientos <ArrowUpRight size={15} />
                </CrmLink>
              </div>
            </div>
            <p className="hint">
              Cobros = lo que cobró cada socio de los pedidos; es ganancia a
              repartir, no se descuenta de los egresos. Egresos = pagos a
              proveedores, gastos y cashouts.
            </p>
            {summaryTable(yearSummary)}
          </section>
        </>
      )}
      {resultDialog}
      {helpDialog}
      {cashDialog}
      <Dialog
        open={cashoutOpen}
        onOpenChange={(open) => {
          setCashoutOpen(open);
          if (!open) E('');
        }}
      >
        <DialogContent className="crm-dialog crm-dialog-cashout max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          <DialogHeader>
            <DialogTitle>Registrar cashout</DialogTitle>
            <DialogDescription>
              {sharesReady && selectedPartner
                ? `${selectedPartner.name} recibe ${shareLabel(selectedPartner.share)} de la ganancia. Puede retirar hasta ${montoTexto(partnerAvailable)}.`
                : 'Definí los % de cada socio en Configuración para repartir la ganancia.'}
            </DialogDescription>
          </DialogHeader>
          <ErrorBox message={error} />
          {!partners.length ? (
            <p className="hint">
              Agregá un socio en Configuración para registrar cashouts a su
              nombre.
            </p>
          ) : null}
          <form
            className="cashout-form"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                const amount = parseDecimal(cashout.amount);
                if (!sharesReady) {
                  throw new Error(
                    'Definí los porcentajes de los socios en Configuración.',
                  );
                }
                if (amount > partnerAvailable) {
                  throw new Error(
                    partnerAvailable <= 0
                      ? 'Este socio no tiene ganancia disponible para retirar.'
                      : 'El cashout no puede superar la parte de este socio.',
                  );
                }
                void run(
                  {
                    action: 'cashout',
                    partner_id: cashout.partner_id || partners[0]?.id,
                    amount,
                    date: cashout.date,
                    notes: cashout.notes,
                  },
                  () => {
                    C({ ...cashout, amount: '', notes: '' });
                    setCashoutOpen(false);
                  },
                );
              } catch (err) {
                E((err as Error).message);
              }
            }}
          >
            <div className="form-grid">
              <Field label="Socio *">
                <Pick
                  label="Socio"
                  value={cashout.partner_id || partners[0]?.id || ''}
                  onChange={(v) => C({ ...cashout, partner_id: v })}
                  options={partners.map((partner) => ({
                    value: partner.id,
                    label: partner.name,
                  }))}
                />
              </Field>
              <Field label="Importe *">
                <input
                  inputMode="decimal"
                  required
                  value={cashout.amount}
                  onChange={(e) => C({ ...cashout, amount: e.target.value })}
                />
              </Field>
              <Field label="Fecha *">
                <input
                  type="date"
                  required
                  value={cashout.date}
                  onChange={(e) => C({ ...cashout, date: e.target.value })}
                />
              </Field>
              <Field label="Notas" wide>
                <input
                  value={cashout.notes}
                  onChange={(e) => C({ ...cashout, notes: e.target.value })}
                />
              </Field>
            </div>
            <button
              className="primary"
              disabled={busy || !partners.length || partnerAvailable <= 0}
            >
              {busy ? 'Guardando…' : 'Cargar cashout'}
            </button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={entryOpen}
        onOpenChange={(open) => {
          setEntryOpen(open);
          if (!open) E('');
        }}
      >
        <DialogContent className="crm-dialog crm-dialog-movement max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          <DialogHeader>
            <DialogTitle>Registrar movimiento</DialogTitle>
            <DialogDescription>
              Un gasto pagado por un socio, con fecha y moneda.
            </DialogDescription>
          </DialogHeader>
          <ErrorBox message={error} />
          {!partners.length ? (
            <p className="hint">
              Agregá un socio en Configuración para indicar quién pagó.
            </p>
          ) : null}
          <form
            className="cashout-form"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                if (
                  entry.concept === 'pago_proveedor' &&
                  !(entry.supplier_id || suppliers[0]?.id)
                ) {
                  throw new Error('Elegí el proveedor.');
                }
                if (
                  entry.concept === 'pago_proveedor' &&
                  entry.order_id &&
                  entryOrder &&
                  orderProductionItems(entryOrder).length > 0 &&
                  !entry.order_item_ids.length
                ) {
                  throw new Error(
                    'Elegí qué productos a medida del pedido estás pagando.',
                  );
                }
                const amount = parseDecimal(entry.amount);
                const fxRate = parseDecimal(entry.fx_rate);
                if (!fxRate) {
                  throw new Error('Tipo de cambio: debe ser mayor a cero.');
                }
                if (!partners.length) {
                  throw new Error(
                    'Agregá un socio en Configuración para indicar quién pagó.',
                  );
                }
                void run(
                  {
                    action: 'account_entry',
                    concept: entry.concept,
                    detail: entry.detail,
                    partner_id: entry.partner_id || partners[0]?.id,
                    supplier_id: entry.supplier_id || suppliers[0]?.id,
                    order_id:
                      entry.concept === 'pago_proveedor'
                        ? entry.order_id
                        : '',
                    order_item_ids:
                      entry.concept === 'pago_proveedor' && entry.order_id
                        ? entry.order_item_ids
                        : [],
                    stock_movement_ids:
                      entry.concept === 'pago_proveedor' && !entry.order_id
                        ? entry.stock_movement_ids
                        : [],
                    receipt: entry.receipt,
                    amount,
                    currency: entry.currency,
                    fx_rate: fxRate,
                    date: entry.date,
                  },
                  () => {
                    setEntry({
                      ...entry,
                      detail: '',
                      order_id: '',
                      order_item_ids: [],
                      stock_movement_ids: [],
                      receipt: '',
                      amount: '',
                      fx_rate: '',
                    });
                    setEntryOpen(false);
                  },
                );
              } catch (err) {
                E((err as Error).message);
              }
            }}
          >
            <div className="form-grid">
              <Field label="Concepto *">
                <Pick
                  label="Concepto"
                  value={entry.concept}
                  onChange={(value) =>
                    setEntry({
                      ...entry,
                      concept: value,
                      supplier_id:
                        value === 'pago_proveedor' ? entry.supplier_id : '',
                      order_id: value === 'pago_proveedor' ? entry.order_id : '',
                      order_item_ids:
                        value === 'pago_proveedor' ? entry.order_item_ids : [],
                      receipt: value === 'pago_proveedor' ? entry.receipt : '',
                    })
                  }
                  options={ACCOUNT_CONCEPTS.map((item) => ({
                    value: item.id,
                    label: item.label,
                  }))}
                />
              </Field>
              <Field label="Pagado por *">
                <Pick
                  label="Pagado por"
                  value={entry.partner_id || partners[0]?.id || ''}
                  onChange={(value) =>
                    setEntry({ ...entry, partner_id: value })
                  }
                  options={partners.map((partner) => ({
                    value: partner.id,
                    label: partner.name,
                  }))}
                />
              </Field>
              {entry.concept === 'pago_proveedor' ? (
                <>
                  <Field label="Proveedor *" wide>
                    {suppliers.length ? (
                      <Pick
                        label="Proveedor"
                        value={entry.supplier_id || suppliers[0]?.id || ''}
                        onChange={(value) =>
                          setEntry({
                            ...entry,
                            supplier_id: value,
                            order_id: '',
                            order_item_ids: [],
                            stock_movement_ids: [],
                          })
                        }
                        options={suppliers.map((supplier) => ({
                          value: supplier.id,
                          label: supplier.name,
                        }))}
                      />
                    ) : (
                      <p className="hint">
                        Agregá un proveedor en Proveedores para registrar el
                        pago.
                      </p>
                    )}
                  </Field>
                  <Field label="Pedido asociado" wide>
                    <Pick
                      label="Pedido asociado"
                      value={entry.order_id || '__none__'}
                      onChange={(value) => {
                        const orderId = value === '__none__' ? '' : value;
                        const nextOrder = orderId
                          ? data.orders.find((order) => order.id === orderId)
                          : undefined;
                        const payable = nextOrder
                          ? orderProductionItems(nextOrder)
                          : [];
                        setEntry({
                          ...entry,
                          order_id: orderId,
                          order_item_ids: payable.map((item) => item.id),
                          stock_movement_ids: [],
                          amount: payable.length
                            ? decimal(
                                payable.reduce(
                                  (sum, item) => sum + item.cost,
                                  0,
                                ),
                              )
                            : entry.amount,
                          detail: payable.length
                            ? payable.map((item) => item.name).join(' · ')
                            : entry.detail,
                          currency:
                            nextOrder?.currency === 'ARS' ||
                            nextOrder?.currency === 'USD'
                              ? nextOrder.currency
                              : entry.currency,
                        });
                      }}
                      options={[
                        { value: '__none__', label: 'Sin pedido' },
                        ...orderOptions,
                      ]}
                    />
                  </Field>
                  {entry.order_id && entryOrder ? (
                    <Field label="Productos a medida *" wide>
                      <OrderProductionItemPicker
                        order={entryOrder}
                        selectedIds={entry.order_item_ids}
                        currency={entry.currency}
                        onChange={(ids, selectedCost) => {
                          const names = orderProductionItems(entryOrder)
                            .filter((item) => ids.includes(item.id))
                            .map((item) => item.name);
                          setEntry({
                            ...entry,
                            order_item_ids: ids,
                            amount: selectedCost
                              ? decimal(selectedCost)
                              : entry.amount,
                            detail: names.length
                              ? names.join(' · ')
                              : entry.detail,
                          });
                        }}
                      />
                    </Field>
                  ) : null}
                  {!entry.order_id ? (
                    <Field label="Cargas de stock que paga" wide>
                      <StockLoadPicker
                        choices={stockLoadChoices(
                          data.movements,
                          data.products,
                          data.entries || [],
                          entry.supplier_id || suppliers[0]?.id || '',
                        )}
                        selectedIds={entry.stock_movement_ids}
                        currency={entry.currency}
                        onChange={(ids, selectedCost) =>
                          setEntry({
                            ...entry,
                            stock_movement_ids: ids,
                            amount:
                              selectedCost && !entry.amount
                                ? decimal(selectedCost)
                                : entry.amount,
                          })
                        }
                      />
                    </Field>
                  ) : null}
                </>
              ) : null}
              <Field label="Concepto del gasto" wide>
                <input
                  value={entry.detail}
                  onChange={(e) =>
                    setEntry({ ...entry, detail: e.target.value })
                  }
                />
              </Field>
              {entry.concept === 'pago_proveedor' ? (
                <Field label="Factura o recibo" wide>
                  <Photos
                    value={entry.receipt ? [entry.receipt] : []}
                    onChange={(urls) =>
                      setEntry({ ...entry, receipt: urls[0] || '' })
                    }
                    onError={E}
                    onBusy={B}
                    max={1}
                    camera
                  />
                </Field>
              ) : null}
              <Field label="Monto *" wide>
                <div className="amount-currency">
                  <Pick
                    label="Moneda"
                    value={entry.currency}
                    onChange={(value) =>
                      setEntry({ ...entry, currency: value })
                    }
                    options={[
                      { value: 'ARS', label: 'Pesos' },
                      { value: 'USD', label: 'Dólares' },
                    ]}
                  />
                  <input
                    inputMode="decimal"
                    required
                    value={entry.amount}
                    onChange={(e) =>
                      setEntry({ ...entry, amount: e.target.value })
                    }
                  />
                </div>
              </Field>
              <Field label="Tipo de cambio *" wide>
                <input
                  inputMode="decimal"
                  required
                  placeholder="Pesos por dólar"
                  value={entry.fx_rate}
                  onChange={(e) =>
                    setEntry({ ...entry, fx_rate: e.target.value })
                  }
                />
              </Field>
              <p className="entry-fx-preview">
                {fxPreview
                  ? `Equivale a ${formatMoney(fxPreview.amount, fxPreview.currency)}`
                  : `Ingresá el monto y el tipo de cambio para ver el equivalente en ${entry.currency === 'USD' ? 'pesos' : 'dólares'}.`}
              </p>
              <Field label="Fecha *" wide>
                <DateCalendar
                  label="Fecha"
                  value={entry.date}
                  onChange={(value) => setEntry({ ...entry, date: value })}
                />
              </Field>
            </div>
            <button
              className="primary"
              disabled={
                busy ||
                !partners.length ||
                (entry.concept === 'pago_proveedor' && !suppliers.length)
              }
            >
              {busy ? 'Guardando…' : 'Cargar movimiento'}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function movementTitle(data: Data, ref: MovementRef) {
  if (ref.source === 'payment') return 'Cobro al cliente';
  if (ref.source === 'cashout') return 'Cashout';
  if (ref.source === 'sponsoreo') return 'Sponsoreo';
  const entry = data.entries.find((row) => row.id === ref.id);
  if (!entry) return 'Movimiento';
  const supplier = data.contacts.find(
    (contact) => contact.id === entry.supplier_id,
  );
  return conceptLabel(entry.concept, entry.detail, supplier?.name);
}

function movementFact(label: string, value: string, pending = false) {
  return (
    <div className="pdp-fact">
      <span>{label}</span>
      <strong className={pending ? 'pending-text' : undefined}>{value}</strong>
    </div>
  );
}

export function MovementDetail({
  data,
  source,
  id,
  orderId,
  onOpenOrder,
}: {
  data: Data;
  source: MovementRef['source'];
  id?: string;
  orderId?: string;
  onOpenOrder?: (order: Order) => void;
}) {
  const payment = (data.payments || []).find((row) => row.id === id);
  const entry = data.entries.find((row) => row.id === id);
  const cashout = data.cashouts.find((row) => row.id === id);
  const linkedOrderId =
    orderId || payment?.order_id || entry?.order_id || '';
  const order = data.orders.find((row) => row.id === linkedOrderId);
  const customer = order
    ? data.contacts.find((contact) => contact.id === order.customer_id)
    : undefined;
  let date = '';
  let amount = 0;
  let currency = data.currency;
  let partner = '';
  let actor = '';
  let notes = '';
  let receipt = '';
  let negative = false;
  if (source === 'payment') {
    date = payment?.date || order?.date || '';
    amount = payment?.amount ?? order?.paid ?? 0;
    currency = order?.currency || data.currency;
    partner = actorName(data.partners, payment?.partner_id || order?.paid_partner_id);
    actor = actorName(data.partners, payment?.created_by);
  } else if (source === 'entry' && entry) {
    date = entry.date;
    amount = entry.amount;
    currency = entry.currency;
    partner = actorName(data.partners, entry.partner_id);
    actor = actorName(data.partners, entry.created_by);
    notes = entry.detail;
    receipt = entry.receipt || '';
    negative = true;
  } else if (source === 'cashout' && cashout) {
    date = cashout.date;
    amount = cashout.amount;
    partner = actorName(data.partners, cashout.partner_id);
    actor = actorName(data.partners, cashout.created_by);
    notes = cashout.notes;
    negative = true;
  } else if (source === 'sponsoreo' && order) {
    date = order.date;
    amount = order.cost;
    currency = order.currency || data.currency;
    actor = actorName(data.partners, order.created_by);
    negative = true;
  } else {
    return <p className="hint">Este movimiento ya no está disponible.</p>;
  }
  return (
    <div className="pdp">
      <section className="form-section" style={{ borderTop: 0, marginTop: 0 }}>
        <div className="pdp-facts">
          {movementFact('Fecha', date ? formatDate(date) : 'Sin fecha')}
          {movementFact(
            'Importe',
            `${negative ? '− ' : ''}${formatMoney(amount, currency)}`,
          )}
          {partner
            ? movementFact(
                source === 'payment'
                  ? 'Socio que recibió el adelanto'
                  : source === 'cashout'
                    ? 'Socio'
                    : 'Pagó',
                partner,
              )
            : null}
          {actor ? movementFact('Registró', actor) : null}
          {notes ? movementFact('Detalle', notes) : null}
          {source === 'entry' && entry ? (
            <>
              {entryFxNote(entry)
                ? movementFact('Tipo de cambio', entryFxNote(entry))
                : null}
              {receipt ? movementFact('Comprobante', 'Hay factura o recibo') : null}
            </>
          ) : null}
        </div>
      </section>
      {order ? (
        <section className="form-section">
          <h3>Pedido asociado</h3>
          <button
            type="button"
            className="movement-order"
            onClick={() => onOpenOrder?.(order)}
          >
            <span>{order.number}</span>
            <strong>{customer?.name || 'Sin cliente'}</strong>
          </button>
        </section>
      ) : null}
    </div>
  );
}

export function MovementForm({
  data,
  source,
  id,
  save,
  onCancel,
}: {
  data: Data;
  source: MovementRef['source'];
  id: string;
  save: (body: Record<string, unknown>) => Promise<void>;
  onCancel?: () => void;
}) {
  const payment = (data.payments || []).find((row) => row.id === id);
  const entry = data.entries.find((row) => row.id === id);
  const partners = data.partners.filter(
    (partner) =>
      !partner.archived ||
      partner.id === payment?.partner_id ||
      partner.id === entry?.partner_id,
  );
  const suppliers = data.contacts.filter(
    (contact) =>
      contact.kind === 'supplier' &&
      (!contact.archived || contact.id === entry?.supplier_id),
  );
  const order = payment
    ? data.orders.find((row) => row.id === payment.order_id)
    : entry?.order_id
      ? data.orders.find((row) => row.id === entry.order_id)
      : undefined;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [paymentForm, setPaymentForm] = useState({
    amount: decimal(payment?.amount || 0),
    partner_id: payment?.partner_id || partners[0]?.id || '',
    date: payment?.date || today(),
  });
  const [entryForm, setEntryForm] = useState(() => {
    const linkedOrder = entry?.order_id
      ? data.orders.find((row) => row.id === entry.order_id)
      : undefined;
    const savedIds = entry?.order_item_ids || [];
    const fallbackIds =
      linkedOrder && !savedIds.length
        ? orderProductionItems(linkedOrder).map((item) => item.id)
        : savedIds;
    return {
      concept: (entry?.concept || 'pago_proveedor') as AccountEntry['concept'],
      detail: entry?.detail || '',
      partner_id: entry?.partner_id || partners[0]?.id || '',
      supplier_id: entry?.supplier_id || suppliers[0]?.id || '',
      order_id: entry?.order_id || '',
      order_item_ids: fallbackIds,
      stock_movement_ids: entry?.stock_movement_ids || [],
      receipt: entry?.receipt || '',
      amount: decimal(entry?.amount || 0),
      currency: (entry?.currency ||
        (data.currency === 'ARS' ? 'ARS' : 'USD')) as 'ARS' | 'USD',
      fx_rate: decimal(entry?.fx_rate || 0),
      date: entry?.date || today(),
    };
  });
  const entryFormOrder = entryForm.order_id
    ? data.orders.find((row) => row.id === entryForm.order_id)
    : undefined;
  const fxPreview = previewFx(
    entryForm.currency,
    entryForm.amount,
    entryForm.fx_rate,
  );
  const customerNames = new Map(
    data.contacts
      .filter((contact) => contact.kind === 'customer')
      .map((contact) => [contact.id, contact.name]),
  );
  const orderOptions = data.orders
    .filter(
      (row) =>
        !row.archived && !row.deleted && row.status !== 'cotización',
    )
    .sort(
      (a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number),
    )
    .slice(0, 80)
    .map((row) => ({
      value: row.id,
      label: [
        row.number,
        customerNames.get(row.customer_id) || 'Sin cliente',
        formatDate(row.date),
      ].join(' · '),
    }));
  if (source === 'payment' && !payment)
    return <p className="hint">Este cobro ya no está disponible.</p>;
  if (source === 'entry' && !entry)
    return <p className="hint">Este movimiento ya no está disponible.</p>;
  return (
    <form
      className="cashout-form"
      onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          try {
            setBusy(true);
            setError('');
            if (source === 'payment' && payment) {
              const amount = parseDecimal(paymentForm.amount);
              if (amount <= 0)
                throw new Error('El cobro tiene que ser mayor a 0.');
              const due =
                (order ? Math.max(0, order.total - order.paid) : 0) +
                payment.amount;
              if (amount > due)
                throw new Error(
                  `El cobro no puede superar el saldo (${formatMoney(due, data.currency)}).`,
                );
              if (!paymentForm.partner_id)
                throw new Error('Elegí qué socio recibió el adelanto.');
              await save({
                action: 'order_payment',
                id: payment.id,
                amount,
                partner_id: paymentForm.partner_id,
                date: paymentForm.date,
              });
              return;
            }
            if (source === 'entry' && entry) {
              if (
                entryForm.concept === 'pago_proveedor' &&
                !entryForm.supplier_id
              )
                throw new Error('Elegí el proveedor.');
              if (
                entryForm.concept === 'pago_proveedor' &&
                entryForm.order_id &&
                entryFormOrder &&
                orderProductionItems(entryFormOrder).length > 0 &&
                !entryForm.order_item_ids.length
              )
                throw new Error(
                  'Elegí qué productos a medida del pedido estás pagando.',
                );
              const amount = parseDecimal(entryForm.amount);
              const fxRate = parseDecimal(entryForm.fx_rate);
              if (!fxRate)
                throw new Error('Tipo de cambio: debe ser mayor a cero.');
              if (!entryForm.partner_id)
                throw new Error(
                  'Agregá un socio en Configuración para indicar quién pagó.',
                );
              await save({
                action: 'account_entry',
                id: entry.id,
                concept: entryForm.concept,
                detail: entryForm.detail,
                partner_id: entryForm.partner_id,
                supplier_id: entryForm.supplier_id,
                order_id:
                  entryForm.concept === 'pago_proveedor'
                    ? entryForm.order_id
                    : '',
                order_item_ids:
                  entryForm.concept === 'pago_proveedor' && entryForm.order_id
                    ? entryForm.order_item_ids
                    : [],
                stock_movement_ids:
                  entryForm.concept === 'pago_proveedor' && !entryForm.order_id
                    ? entryForm.stock_movement_ids
                    : [],
                receipt: entryForm.receipt,
                amount,
                currency: entryForm.currency,
                fx_rate: fxRate,
                date: entryForm.date,
              });
            }
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        })();
      }}
    >
      <ErrorBox message={error} />
      {source === 'payment' ? (
        <div className="form-grid">
          <Field label={`Monto · ${data.currency} *`} wide>
            <input
              inputMode="decimal"
              required
              value={paymentForm.amount}
              onChange={(e) =>
                setPaymentForm({ ...paymentForm, amount: e.target.value })
              }
            />
          </Field>
          <Field label="Socio que recibió el adelanto *" wide>
            <Pick
              label="Socio que recibió el adelanto"
              value={paymentForm.partner_id}
              onChange={(value) =>
                setPaymentForm({ ...paymentForm, partner_id: value })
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
              value={paymentForm.date}
              onChange={(value) =>
                setPaymentForm({ ...paymentForm, date: value })
              }
            />
          </Field>
        </div>
      ) : (
        <div className="form-grid">
          <Field label="Concepto *">
            <Pick
              label="Concepto"
              value={entryForm.concept}
              onChange={(value) =>
                setEntryForm({
                  ...entryForm,
                  concept: value as AccountEntry['concept'],
                })
              }
              options={ACCOUNT_CONCEPTS.map((item) => ({
                value: item.id,
                label: item.label,
              }))}
            />
          </Field>
          <Field label="Pagado por *">
            <Pick
              label="Pagado por"
              value={entryForm.partner_id}
              onChange={(value) =>
                setEntryForm({ ...entryForm, partner_id: value })
              }
              options={partners.map((partner) => ({
                value: partner.id,
                label: partner.name,
              }))}
            />
          </Field>
          {entryForm.concept === 'pago_proveedor' ? (
            <>
              <Field label="Proveedor *" wide>
                <Pick
                  label="Proveedor"
                  value={entryForm.supplier_id}
                  onChange={(value) =>
                    setEntryForm({
                      ...entryForm,
                      supplier_id: value,
                      order_id: '',
                      order_item_ids: [],
                      stock_movement_ids: [],
                    })
                  }
                  options={suppliers.map((supplier) => ({
                    value: supplier.id,
                    label: supplier.name,
                  }))}
                />
              </Field>
              <Field label="Pedido asociado" wide>
                <Pick
                  label="Pedido asociado"
                  value={entryForm.order_id || '__none__'}
                  onChange={(value) => {
                    const orderId = value === '__none__' ? '' : value;
                    const nextOrder = orderId
                      ? data.orders.find((row) => row.id === orderId)
                      : undefined;
                    const payable = nextOrder
                      ? orderProductionItems(nextOrder)
                      : [];
                    setEntryForm({
                      ...entryForm,
                      order_id: orderId,
                      order_item_ids: payable.map((item) => item.id),
                      stock_movement_ids: [],
                      amount: payable.length
                        ? decimal(
                            payable.reduce((sum, item) => sum + item.cost, 0),
                          )
                        : entryForm.amount,
                      detail: payable.length
                        ? payable.map((item) => item.name).join(' · ')
                        : entryForm.detail,
                      currency:
                        nextOrder?.currency === 'ARS' ||
                        nextOrder?.currency === 'USD'
                          ? nextOrder.currency
                          : entryForm.currency,
                    });
                  }}
                  options={[
                    { value: '__none__', label: 'Sin pedido' },
                    ...orderOptions,
                  ]}
                />
              </Field>
              {entryForm.order_id && entryFormOrder ? (
                <Field label="Productos a medida *" wide>
                  <OrderProductionItemPicker
                    order={entryFormOrder}
                    selectedIds={entryForm.order_item_ids}
                    currency={entryForm.currency}
                    onChange={(ids, selectedCost) => {
                      const names = orderProductionItems(entryFormOrder)
                        .filter((item) => ids.includes(item.id))
                        .map((item) => item.name);
                      setEntryForm({
                        ...entryForm,
                        order_item_ids: ids,
                        amount: selectedCost
                          ? decimal(selectedCost)
                          : entryForm.amount,
                        detail: names.length
                          ? names.join(' · ')
                          : entryForm.detail,
                      });
                    }}
                  />
                </Field>
              ) : null}
              {!entryForm.order_id ? (
                <Field label="Cargas de stock que paga" wide>
                  <StockLoadPicker
                    choices={stockLoadChoices(
                      data.movements,
                      data.products,
                      data.entries || [],
                      entryForm.supplier_id,
                      entry?.id || '',
                    )}
                    selectedIds={entryForm.stock_movement_ids}
                    currency={entryForm.currency}
                    onChange={(ids) =>
                      setEntryForm({ ...entryForm, stock_movement_ids: ids })
                    }
                  />
                </Field>
              ) : null}
            </>
          ) : null}
          <Field label="Concepto del gasto" wide>
            <input
              value={entryForm.detail}
              onChange={(e) =>
                setEntryForm({ ...entryForm, detail: e.target.value })
              }
            />
          </Field>
          {entryForm.concept === 'pago_proveedor' ? (
            <Field label="Factura o recibo" wide>
              <Photos
                value={entryForm.receipt ? [entryForm.receipt] : []}
                onChange={(urls) =>
                  setEntryForm({
                    ...entryForm,
                    receipt: urls[0] || '',
                  })
                }
                onError={setError}
                onBusy={setBusy}
                max={1}
                camera
              />
            </Field>
          ) : null}
          <Field label="Monto *" wide>
            <div className="amount-currency">
              <Pick
                label="Moneda"
                value={entryForm.currency}
                onChange={(value) =>
                  setEntryForm({
                    ...entryForm,
                    currency: value as 'ARS' | 'USD',
                  })
                }
                options={[
                  { value: 'ARS', label: 'Pesos' },
                  { value: 'USD', label: 'Dólares' },
                ]}
              />
              <input
                inputMode="decimal"
                required
                value={entryForm.amount}
                onChange={(e) =>
                  setEntryForm({ ...entryForm, amount: e.target.value })
                }
              />
            </div>
          </Field>
          <Field label="Tipo de cambio *" wide>
            <input
              inputMode="decimal"
              required
              placeholder="Pesos por dólar"
              value={entryForm.fx_rate}
              onChange={(e) =>
                setEntryForm({ ...entryForm, fx_rate: e.target.value })
              }
            />
          </Field>
          <p className="entry-fx-preview">
            {fxPreview
              ? `Equivale a ${formatMoney(fxPreview.amount, fxPreview.currency)}`
              : `Ingresá el monto y el tipo de cambio para ver el equivalente en ${entryForm.currency === 'USD' ? 'pesos' : 'dólares'}.`}
          </p>
          <Field label="Fecha *" wide>
            <DateCalendar
              label="Fecha"
              value={entryForm.date}
              onChange={(value) =>
                setEntryForm({ ...entryForm, date: value })
              }
            />
          </Field>
        </div>
      )}
      <div className="form-actions">
        {onCancel ? (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancelar
          </button>
        ) : null}
        <button className="primary" disabled={busy || !partners.length}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  );
}
