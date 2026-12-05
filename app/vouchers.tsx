'use client';
import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react';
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Field, ErrorBox, DateCalendar, Check as CheckField } from './ui';
import {
  formatDate,
  formatDateTime,
  orderIsQuote,
  todayInBuenosAires,
  type Data,
  type Order,
} from '@/lib/types';
import { formatMoney, parsePercent, percent, percentLabel } from '@/lib/money';
import {
  VOUCHER_STATUS_LABELS,
  normalizeVoucherCode,
  orderVoucherAmount,
  voucherOrders,
  voucherStatus,
  type Voucher,
  type VoucherStatus,
} from '@/lib/vouchers';
import type { Save } from './forms';

type Draft = {
  code: string;
  discount: string;
  expires_on: string;
  max_uses: string;
  stackable: boolean;
  note: string;
};

function emptyDraft(): Draft {
  return {
    code: '',
    discount: '20',
    expires_on: '',
    max_uses: '',
    stackable: false,
    note: '',
  };
}

function draftFrom(voucher: Voucher): Draft {
  return {
    code: voucher.code,
    discount: percent(voucher.discount),
    expires_on: voucher.expires_on,
    max_uses: voucher.max_uses ? String(voucher.max_uses) : '',
    stackable: !!voucher.stackable,
    note: voucher.note,
  };
}

/** Un uso del voucher: el pedido y lo que descontó. */
type Use = {
  order: Order;
  customer: string;
  discount: number;
  /** Total antes del voucher. */
  subtotal: number;
};

function usesOf(voucher: Voucher, data: Data): Use[] {
  return voucherOrders(voucher, data.orders).map((order) => {
    const discount = orderVoucherAmount(order);
    return {
      order,
      customer:
        data.contacts.find((contact) => contact.id === order.customer_id)
          ?.name || 'Sin cliente',
      discount,
      subtotal: order.total + discount,
    };
  });
}

/** Totales de las ventas confirmadas: las cotizaciones todavía no son plata. */
function salesTotals(uses: Use[]) {
  const sales = uses.filter((use) => !orderIsQuote(use.order.status));
  return {
    count: sales.length,
    total: sales.reduce((sum, use) => sum + use.order.total, 0),
    discount: sales.reduce((sum, use) => sum + use.discount, 0),
  };
}

function usesLabel(voucher: Voucher, uses: number) {
  return voucher.max_uses
    ? `${uses} de ${voucher.max_uses}`
    : `${uses} · sin tope`;
}

export function VouchersBoard({
  data,
  save,
  onOpenOrder,
}: {
  data: Data;
  save: Save;
  onOpenOrder: (order: Order) => void;
}) {
  const [filter, setFilter] = useState<'vigentes' | 'todos' | 'archivados'>(
    'vigentes',
  );
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Voucher | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<Voucher | null>(null);
  const [remove, setRemove] = useState<Voucher | null>(null);
  const today = todayInBuenosAires();
  const money = (cents: number) => formatMoney(cents, data.currency);

  const rows = useMemo(
    () =>
      (data.vouchers || []).map((voucher) => {
        const uses = usesOf(voucher, data);
        return {
          voucher,
          uses,
          status: voucherStatus(voucher, uses.length, today) as VoucherStatus,
          totals: salesTotals(uses),
        };
      }),
    [data, today],
  );
  const visible = rows.filter((row) =>
    filter === 'archivados'
      ? row.status === 'archivado'
      : filter === 'vigentes'
        ? row.status === 'activo'
        : row.status !== 'archivado',
  );
  const detailRow = detail
    ? rows.find((row) => row.voucher.id === detail.id) || null
    : null;

  function openCreate() {
    setEditing(null);
    setDraft(emptyDraft());
    setError('');
    setOpen(true);
  }

  function openEdit(voucher: Voucher) {
    setEditing(voucher);
    setDraft(draftFrom(voucher));
    setError('');
    setOpen(true);
  }

  function submit() {
    try {
      const code = normalizeVoucherCode(draft.code);
      if (!code) throw new Error('Escribí el código del voucher.');
      if (!draft.expires_on) throw new Error('Indicá hasta cuándo vale.');
      const discount = parsePercent(draft.discount, 'Descuento');
      if (!discount) throw new Error('El descuento tiene que ser mayor a 0%.');
      const maxUses = draft.max_uses.trim() ? Number(draft.max_uses) : 0;
      if (!Number.isInteger(maxUses) || maxUses < 0)
        throw new Error('Usos máximos: un número entero, o vacío para sin tope.');
      setBusy(true);
      setError('');
      void save({
        action: 'voucher',
        ...(editing
          ? {
              id: editing.id,
              version: editing.version,
              archived: editing.archived,
            }
          : {}),
        code,
        discount,
        expires_on: draft.expires_on,
        max_uses: maxUses,
        stackable: draft.stackable ? 1 : 0,
        note: draft.note,
      })
        .then(() => setOpen(false))
        .catch((err) => setError((err as Error).message))
        .finally(() => setBusy(false));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function toggleArchived(voucher: Voucher) {
    void save({
      action: 'voucher',
      id: voucher.id,
      version: voucher.version,
      code: voucher.code,
      discount: voucher.discount,
      expires_on: voucher.expires_on,
      max_uses: voucher.max_uses,
      stackable: voucher.stackable,
      note: voucher.note,
      archived: voucher.archived ? 0 : 1,
    }).catch((err) => setError((err as Error).message));
  }

  return (
    <section className="panel records tasks-panel vouchers-panel">
      <div className="toolbar">
        <div className="toolbar-filters">
          {(
            [
              { id: 'vigentes', label: 'Activos' },
              { id: 'todos', label: 'Todos' },
              { id: 'archivados', label: 'Archivados' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`secondary ${filter === item.id ? 'selected' : ''}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="primary" onClick={openCreate}>
          <Plus size={18} /> Nuevo voucher
        </button>
      </div>

      <ErrorBox message={error && !open ? error : ''} onClose={() => setError('')} />

      {!visible.length ? (
        <Empty className="empty">
          <EmptyHeader>
            <EmptyTitle>
              {filter === 'archivados'
                ? 'No hay vouchers archivados'
                : filter === 'vigentes'
                  ? 'No hay vouchers activos'
                  : 'Todavía no hay vouchers'}
            </EmptyTitle>
            <EmptyDescription>
              Un voucher es un código con un % de descuento y un vencimiento.
              El cliente lo carga en el sitio y se aplica al pedido.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="task-list voucher-list">
          {visible.map(({ voucher, uses, status, totals }) => (
            <li key={voucher.id} className={`task-card voucher-card voucher-${status}`}>
              <div className="task-card-top">
                <button
                  type="button"
                  className="voucher-code"
                  onClick={() => setDetail(voucher)}
                >
                  {voucher.code}
                  <span>{percentLabel(voucher.discount)}</span>
                </button>
                <span className={`voucher-status voucher-status-${status}`}>
                  {VOUCHER_STATUS_LABELS[status]}
                </span>
              </div>
              {voucher.note ? (
                <p className="task-description">{voucher.note}</p>
              ) : null}
              <dl className="task-meta">
                <div>
                  <dt>Vence</dt>
                  <dd>{formatDate(voucher.expires_on)}</dd>
                </div>
                <div>
                  <dt>Usos</dt>
                  <dd>{usesLabel(voucher, uses.length)}</dd>
                </div>
                <div>
                  <dt>Ventas</dt>
                  <dd>{money(totals.total)}</dd>
                </div>
                <div>
                  <dt>Descontado</dt>
                  <dd>{money(totals.discount)}</dd>
                </div>
              </dl>
              <div className="task-card-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setDetail(voucher)}
                >
                  Ver usos
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Editar voucher"
                  onClick={() => openEdit(voucher)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={voucher.archived ? 'Desarchivar voucher' : 'Archivar voucher'}
                  title={voucher.archived ? 'Desarchivar' : 'Archivar'}
                  onClick={() => toggleArchived(voucher)}
                >
                  {voucher.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
                </button>
                {!uses.length ? (
                  <button
                    type="button"
                    className="icon-button danger"
                    aria-label="Borrar voucher"
                    onClick={() => setRemove(voucher)}
                  >
                    <Trash2 size={16} />
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setError('');
        }}
      >
        <DialogContent className="crm-dialog crm-dialog-movement max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          <DialogHeader>
            <DialogTitle>{editing ? `Editar ${editing.code}` : 'Nuevo voucher'}</DialogTitle>
            <DialogDescription>
              El cliente lo carga en el sitio y se aplica al total del pedido.
              Vale para pedidos hechos hasta el día de vencimiento, inclusive.
            </DialogDescription>
          </DialogHeader>
          <ErrorBox message={error} />
          <form
            className="cashout-form"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <div className="form-grid">
              <Field label="Código *">
                <input
                  value={draft.code}
                  autoCapitalize="characters"
                  placeholder="ICONIC20"
                  onChange={(event) =>
                    setDraft({ ...draft, code: normalizeVoucherCode(event.target.value) })
                  }
                />
              </Field>
              <Field label="Descuento % *">
                <input
                  inputMode="numeric"
                  value={draft.discount}
                  onChange={(event) =>
                    setDraft({ ...draft, discount: event.target.value })
                  }
                />
              </Field>
              <Field label="Vence *" wide>
                <DateCalendar
                  label="Vence"
                  value={draft.expires_on}
                  onChange={(value) => setDraft({ ...draft, expires_on: value })}
                />
              </Field>
              <Field label="Usos máximos">
                <input
                  inputMode="numeric"
                  placeholder="Sin tope"
                  value={draft.max_uses}
                  onChange={(event) =>
                    setDraft({ ...draft, max_uses: event.target.value.replace(/\D/g, '') })
                  }
                />
              </Field>
              <div className="field voucher-stack-field">
                <span>Listas de precios</span>
                <CheckField
                  label="Se acumula con el descuento de una lista"
                  checked={draft.stackable}
                  onChange={(value) => setDraft({ ...draft, stackable: value })}
                />
              </div>
              <Field label="Nota interna" wide>
                <textarea
                  value={draft.note}
                  placeholder="Ej. reel de diciembre, regalo para…"
                  onChange={(event) => setDraft({ ...draft, note: event.target.value })}
                />
              </Field>
            </div>
            {editing && rows.find((row) => row.voucher.id === editing.id)?.uses.length ? (
              <p className="hint">
                Los pedidos que ya lo usan conservan el % con que se aplicó.
              </p>
            ) : null}
            <div className="form-footer">
              <button type="button" className="secondary" onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <button type="submit" className="primary" disabled={busy}>
                {editing ? 'Guardar cambios' : 'Crear voucher'}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detailRow} onOpenChange={(next) => !next && setDetail(null)}>
        <DialogContent className="crm-dialog voucher-detail-dialog max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          {detailRow ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {detailRow.voucher.code} · {percentLabel(detailRow.voucher.discount)}
                </DialogTitle>
                <DialogDescription>
                  {VOUCHER_STATUS_LABELS[detailRow.status]} · vence el{' '}
                  {formatDate(detailRow.voucher.expires_on)} ·{' '}
                  {detailRow.voucher.stackable
                    ? 'se acumula con listas de precios'
                    : 'no se acumula con listas de precios'}
                  {detailRow.voucher.created_at
                    ? ` · creado el ${formatDateTime(detailRow.voucher.created_at)}`
                    : ''}
                </DialogDescription>
              </DialogHeader>
              <dl className="task-meta voucher-summary">
                <div>
                  <dt>Usos</dt>
                  <dd>{usesLabel(detailRow.voucher, detailRow.uses.length)}</dd>
                </div>
                <div>
                  <dt>Ventas confirmadas</dt>
                  <dd>{detailRow.totals.count}</dd>
                </div>
                <div>
                  <dt>Total vendido</dt>
                  <dd>{money(detailRow.totals.total)}</dd>
                </div>
                <div>
                  <dt>Total descontado</dt>
                  <dd>{money(detailRow.totals.discount)}</dd>
                </div>
              </dl>
              {detailRow.uses.length ? (
                <div className="voucher-uses-wrap">
                  <table className="voucher-uses">
                    <thead>
                      <tr>
                        <th>Pedido</th>
                        <th>Fecha</th>
                        <th>Cliente</th>
                        <th>Estado</th>
                        <th className="num">Antes del voucher</th>
                        <th className="num">Descuento</th>
                        <th className="num">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailRow.uses.map((use) => (
                        <tr key={use.order.id}>
                          <td>
                            <button
                              type="button"
                              className="link-button"
                              onClick={() => {
                                setDetail(null);
                                onOpenOrder(use.order);
                              }}
                            >
                              {use.order.number}
                            </button>
                          </td>
                          <td>{formatDate(use.order.date)}</td>
                          <td>{use.customer}</td>
                          <td>{use.order.status}</td>
                          <td className="num">{money(use.subtotal)}</td>
                          <td className="num">
                            −{money(use.discount)}
                            {use.order.voucher_discount &&
                            use.order.voucher_discount !== detailRow.voucher.discount ? (
                              <small> ({percentLabel(use.order.voucher_discount)})</small>
                            ) : null}
                          </td>
                          <td className="num">{money(use.order.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="hint">
                    Las cotizaciones cuentan como uso pero no suman en las
                    ventas hasta que se confirman.
                  </p>
                </div>
              ) : (
                <p className="hint">Todavía no se usó en ningún pedido.</p>
              )}
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!remove} onOpenChange={(next) => !next && setRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar el voucher {remove?.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              No se usó en ningún pedido. Si ya lo compartiste, el código va a
              dejar de funcionar en el sitio. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="danger"
              onClick={() => {
                const target = remove;
                setRemove(null);
                if (target)
                  void save({ action: 'voucher_delete', id: target.id }).catch((err) =>
                    setError((err as Error).message),
                  );
              }}
            >
              Borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
