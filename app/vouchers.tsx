"use client";
import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  CalendarClock,
  ChevronDown,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RectangleHorizontal,
  RectangleVertical,
  Trash2,
} from "lucide-react";
import {
  descargarVoucherPdf,
  descargarVouchersPdf,
  type FormatoVoucher,
} from "./voucher-pdf";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, ErrorBox, DateCalendar, Check as CheckField } from "./ui";
import {
  formatDate,
  formatDateTime,
  orderIsQuote,
  todayInBuenosAires,
  type Data,
  type Order,
} from "@/lib/types";
import { formatMoney, parsePercent, percent, percentLabel } from "@/lib/money";
import {
  VOUCHER_STATUS_LABELS,
  batchVoucherCodes,
  voucherCodePrefix,
  normalizeVoucherCode,
  orderVoucherAmount,
  voucherOrders,
  voucherStatus,
  type Voucher,
  type VoucherStatus,
} from "@/lib/vouchers";
import type { Save } from "./forms";

type Draft = {
  code: string;
  /** Sólo en lote. */
  event: string;
  prefix: string;
  count: string;
  discount: string;
  expires_on: string;
  max_uses: string;
  stackable: boolean;
  note: string;
};

function emptyDraft(): Draft {
  return {
    code: "",
    event: "",
    prefix: "",
    count: "10",
    discount: "20",
    expires_on: "",
    max_uses: "",
    stackable: false,
    note: "",
  };
}

function draftFrom(voucher: Voucher): Draft {
  return {
    ...emptyDraft(),
    code: voucher.code,
    discount: percent(voucher.discount),
    expires_on: voucher.expires_on,
    max_uses: voucher.max_uses ? String(voucher.max_uses) : "",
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
          ?.name || "Sin cliente",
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
  const [filter, setFilter] = useState<"vigentes" | "todos" | "archivados">(
    "vigentes",
  );
  const [open, setOpen] = useState(false);
  /** El diálogo de alta crea un voucher suelto o un lote de un evento. */
  const [batch, setBatch] = useState(false);
  /** Eventos abiertos: arrancan todos colapsados. */
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  function toggleEvent(event: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(event)) next.delete(event);
      else next.add(event);
      return next;
    });
  }
  const [eventDate, setEventDate] = useState<{
    event: string;
    value: string;
  } | null>(null);
  const [editing, setEditing] = useState<Voucher | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<Voucher | null>(null);
  const [remove, setRemove] = useState<Voucher | null>(null);
  const [pdf, setPdf] = useState<{
    id: string;
    formato: FormatoVoucher;
  } | null>(null);
  const [pdfError, setPdfError] = useState("");

  /** `id` es el del voucher, o `evento:<nombre>` para el PDF de un grupo. */
  async function bajarPdf(
    id: string,
    formato: FormatoVoucher,
    generar: () => Promise<void>,
    nombre: string,
  ) {
    if (pdf) return;
    setPdf({ id, formato });
    setPdfError("");
    try {
      await generar();
    } catch (e) {
      console.error("[voucher-pdf]", e);
      setPdfError(`No se pudo generar el PDF de ${nombre}.`);
    } finally {
      setPdf(null);
    }
  }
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
    filter === "archivados"
      ? row.status === "archivado"
      : filter === "vigentes"
        ? row.status === "activo"
        : row.status !== "archivado",
  );
  const detailRow = detail
    ? rows.find((row) => row.voucher.id === detail.id) || null
    : null;

  // Sueltos primero; después los eventos, el más nuevo arriba. Los totales del
  // evento cuentan todos sus vouchers, no sólo los que deja ver el filtro.
  const groups = useMemo(() => {
    const byEvent = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = byEvent.get(row.voucher.event) || [];
      list.push(row);
      byEvent.set(row.voucher.event, list);
    }
    return [...byEvent.entries()]
      .map(([event, all]) => ({
        event,
        all: [...all].sort((a, b) =>
          a.voucher.code.localeCompare(b.voucher.code),
        ),
        visible: all
          .filter((row) => visible.includes(row))
          .sort((a, b) => a.voucher.code.localeCompare(b.voucher.code)),
        newest: all.reduce(
          (max, row) =>
            row.voucher.created_at > max ? row.voucher.created_at : max,
          "",
        ),
      }))
      .filter((group) => group.visible.length)
      .sort((a, b) =>
        !a.event ? -1 : !b.event ? 1 : b.newest.localeCompare(a.newest),
      );
  }, [rows, visible]);

  const batchCodes = batch
    ? batchVoucherCodes(
        draft.prefix,
        Math.min(200, Number(draft.count) || 0),
        rows.map((row) => row.voucher.code),
      )
    : [];

  function openBatch(event = "") {
    const own = rows.filter((row) => event && row.voucher.event === event);
    const base = own[0]?.voucher;
    setEditing(null);
    setBatch(true);
    setDraft({
      ...emptyDraft(),
      event,
      prefix: base ? voucherCodePrefix(base.code) : "",
      count: base ? "5" : "10",
      max_uses: "1",
      ...(base
        ? {
            discount: percent(base.discount),
            expires_on: base.expires_on,
            max_uses: base.max_uses ? String(base.max_uses) : "",
            stackable: !!base.stackable,
          }
        : {}),
    });
    setError("");
    setOpen(true);
  }

  function saveEvent(
    event: string,
    change: { archived: number } | { expires_on: string },
  ) {
    return save({ action: "voucher_event", event, ...change });
  }

  function openCreate() {
    setBatch(false);
    setEditing(null);
    setDraft(emptyDraft());
    setError("");
    setOpen(true);
  }

  function openEdit(voucher: Voucher) {
    setBatch(false);
    setEditing(voucher);
    setDraft(draftFrom(voucher));
    setError("");
    setOpen(true);
  }

  function submit() {
    try {
      const code = normalizeVoucherCode(draft.code);
      if (batch) {
        if (!draft.event.trim()) throw new Error("Poné el nombre del evento.");
        if (normalizeVoucherCode(draft.prefix).length < 2)
          throw new Error("Escribí el prefijo de los códigos.");
        const count = Number(draft.count);
        if (!Number.isInteger(count) || count < 1 || count > 200)
          throw new Error("Cantidad: de 1 a 200 vouchers.");
      } else if (!code) throw new Error("Escribí el código del voucher.");
      if (!draft.expires_on) throw new Error("Indicá hasta cuándo vale.");
      const discount = parsePercent(draft.discount, "Descuento");
      if (!discount) throw new Error("El descuento tiene que ser mayor a 0%.");
      const maxUses = draft.max_uses.trim() ? Number(draft.max_uses) : 0;
      if (!Number.isInteger(maxUses) || maxUses < 0)
        throw new Error(
          "Usos máximos: un número entero, o vacío para sin tope.",
        );
      setBusy(true);
      setError("");
      if (batch) {
        void save({
          action: "voucher_batch",
          event: draft.event.trim(),
          prefix: normalizeVoucherCode(draft.prefix),
          count: Number(draft.count),
          discount,
          expires_on: draft.expires_on,
          max_uses: maxUses,
          stackable: draft.stackable ? 1 : 0,
          note: draft.note,
        })
          .then(() => setOpen(false))
          .catch((err) => setError((err as Error).message))
          .finally(() => setBusy(false));
        return;
      }
      void save({
        action: "voucher",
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
      action: "voucher",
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
              { id: "vigentes", label: "Activos" },
              { id: "todos", label: "Todos" },
              { id: "archivados", label: "Archivados" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`secondary ${filter === item.id ? "selected" : ""}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="toolbar-filters">
          <button
            type="button"
            className="secondary"
            onClick={() => openBatch()}
          >
            <Layers size={18} /> Nuevo evento
          </button>
          <button type="button" className="primary" onClick={openCreate}>
            <Plus size={18} /> Nuevo voucher
          </button>
        </div>
      </div>

      <ErrorBox
        message={error && !open ? error : ""}
        onClose={() => setError("")}
      />
      <ErrorBox message={pdfError} onClose={() => setPdfError("")} />

      {!visible.length ? (
        <Empty className="empty">
          <EmptyHeader>
            <EmptyTitle>
              {filter === "archivados"
                ? "No hay vouchers archivados"
                : filter === "vigentes"
                  ? "No hay vouchers activos"
                  : "Todavía no hay vouchers"}
            </EmptyTitle>
            <EmptyDescription>
              Un voucher es un código con un % de descuento y un vencimiento. El
              cliente lo carga en el sitio y se aplica al pedido.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="voucher-groups">
          {groups.map((group) => {
            const active = group.all.filter((row) => row.status === "activo");
            const archived = group.all.every((row) => row.voucher.archived);
            const used = group.all.filter((row) => row.uses.length).length;
            const sales = group.all.reduce(
              (sum, row) => sum + row.totals.total,
              0,
            );
            const discount = group.all.reduce(
              (sum, row) => sum + row.totals.discount,
              0,
            );
            const expiries = [
              ...new Set(group.all.map((row) => row.voucher.expires_on)),
            ];
            return (
              <section key={group.event || "-"} className="voucher-group">
                {group.event ? (
                  <header className="voucher-event">
                    <button
                      type="button"
                      className="icon-button voucher-event-chevron"
                      aria-expanded={expanded.has(group.event)}
                      aria-label={
                        expanded.has(group.event)
                          ? `Cerrar ${group.event}`
                          : `Abrir ${group.event}`
                      }
                      title={expanded.has(group.event) ? 'Cerrar' : 'Abrir'}
                      onClick={() => toggleEvent(group.event)}
                    >
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                    <div className="voucher-event-title">
                      <h3>
                        <button
                          type="button"
                          className="voucher-event-toggle"
                          aria-expanded={expanded.has(group.event)}
                          onClick={() => toggleEvent(group.event)}
                        >
                          {group.event}
                          <span>{group.visible.length}</span>
                        </button>
                      </h3>
                      <dl className="task-meta">
                        <div>
                          <dt>Vouchers</dt>
                          <dd>
                            {used} usados de {group.all.length}
                          </dd>
                        </div>
                        <div>
                          <dt>Vence</dt>
                          <dd>
                            {expiries.length === 1
                              ? formatDate(expiries[0])
                              : "Distintas fechas"}
                          </dd>
                        </div>
                        <div>
                          <dt>Ventas</dt>
                          <dd>{money(sales)}</dd>
                        </div>
                        <div>
                          <dt>Descontado</dt>
                          <dd>{money(discount)}</dd>
                        </div>
                      </dl>
                    </div>
                    <div className="task-card-actions">
                      {!archived ? (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => openBatch(group.event)}
                        >
                          <Plus size={16} /> Agregar vouchers
                        </button>
                      ) : null}
                      {(["horizontal", "vertical"] as const).map((formato) => {
                        const id = `evento:${group.event}`;
                        const etiqueta = active.length
                          ? `PDF ${formato} con los ${active.length} vouchers activos`
                          : "No hay vouchers activos para el PDF";
                        return (
                          <button
                            key={formato}
                            type="button"
                            className="icon-button"
                            aria-label={etiqueta}
                            title={etiqueta}
                            disabled={!!pdf || !active.length}
                            onClick={() =>
                              void bajarPdf(
                                id,
                                formato,
                                () =>
                                  descargarVouchersPdf(
                                    active.map((row) => row.voucher),
                                    formato,
                                    group.event,
                                  ),
                                group.event,
                              )
                            }
                          >
                            {pdf?.id === id && pdf.formato === formato ? (
                              <Loader2 size={16} className="voucher-spin" />
                            ) : formato === "horizontal" ? (
                              <RectangleHorizontal size={16} />
                            ) : (
                              <RectangleVertical size={16} />
                            )}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="Cambiar el vencimiento del evento"
                        title="Cambiar el vencimiento de todos"
                        onClick={() =>
                          setEventDate({
                            event: group.event,
                            value: expiries.length === 1 ? expiries[0] : "",
                          })
                        }
                      >
                        <CalendarClock size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={
                          archived
                            ? "Desarchivar el evento"
                            : "Archivar el evento"
                        }
                        title={
                          archived ? "Desarchivar todos" : "Archivar todos"
                        }
                        onClick={() =>
                          void saveEvent(group.event, {
                            archived: archived ? 0 : 1,
                          }).catch((err) => setError((err as Error).message))
                        }
                      >
                        {archived ? (
                          <ArchiveRestore size={16} />
                        ) : (
                          <Archive size={16} />
                        )}
                      </button>
                    </div>
                  </header>
                ) : null}
                <ul
                  className="task-list voucher-list"
                  hidden={!!group.event && !expanded.has(group.event)}
                >
                  {group.visible.map(({ voucher, uses, status, totals }) => (
                    <li
                      key={voucher.id}
                      className={`task-card voucher-card voucher-${status}`}
                    >
                      <div className="task-card-top">
                        <button
                          type="button"
                          className="voucher-code"
                          onClick={() => setDetail(voucher)}
                        >
                          {voucher.code}
                          <span>{percentLabel(voucher.discount)}</span>
                        </button>
                        <span
                          className={`voucher-status voucher-status-${status}`}
                        >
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
                        {(["horizontal", "vertical"] as const).map(
                          (formato) => {
                            const generando =
                              pdf?.id === voucher.id && pdf.formato === formato;
                            const etiqueta = `Descargar PDF ${formato}`;
                            return (
                              <button
                                key={formato}
                                type="button"
                                className="icon-button"
                                aria-label={etiqueta}
                                title={etiqueta}
                                disabled={!!pdf}
                                onClick={() =>
                                  void bajarPdf(
                                    voucher.id,
                                    formato,
                                    () => descargarVoucherPdf(voucher, formato),
                                    voucher.code,
                                  )
                                }
                              >
                                {generando ? (
                                  <Loader2 size={16} className="voucher-spin" />
                                ) : formato === "horizontal" ? (
                                  <RectangleHorizontal size={16} />
                                ) : (
                                  <RectangleVertical size={16} />
                                )}
                              </button>
                            );
                          },
                        )}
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
                          aria-label={
                            voucher.archived
                              ? "Desarchivar voucher"
                              : "Archivar voucher"
                          }
                          title={voucher.archived ? "Desarchivar" : "Archivar"}
                          onClick={() => toggleArchived(voucher)}
                        >
                          {voucher.archived ? (
                            <ArchiveRestore size={16} />
                          ) : (
                            <Archive size={16} />
                          )}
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
              </section>
            );
          })}
        </div>
      )}

      <Dialog
        open={!!eventDate}
        onOpenChange={(next) => !next && setEventDate(null)}
      >
        <DialogContent className="crm-dialog crm-dialog-movement">
          <DialogHeader>
            <DialogTitle>Vencimiento de {eventDate?.event}</DialogTitle>
            <DialogDescription>
              Cambia la fecha de todos los vouchers del evento, también los ya
              usados.
            </DialogDescription>
          </DialogHeader>
          <ErrorBox message={error} />
          <form
            className="cashout-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!eventDate) return;
              if (!eventDate.value) {
                setError("Elegí la nueva fecha.");
                return;
              }
              setBusy(true);
              setError("");
              void saveEvent(eventDate.event, { expires_on: eventDate.value })
                .then(() => setEventDate(null))
                .catch((err) => setError((err as Error).message))
                .finally(() => setBusy(false));
            }}
          >
            <div className="form-grid">
              <Field label="Vence *" wide>
                <DateCalendar
                  label="Vence"
                  value={eventDate?.value || ""}
                  onChange={(value) =>
                    eventDate && setEventDate({ ...eventDate, value })
                  }
                />
              </Field>
            </div>
            <div className="form-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => setEventDate(null)}
              >
                Cancelar
              </button>
              <button type="submit" className="primary" disabled={busy}>
                Cambiar vencimiento
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setError("");
        }}
      >
        <DialogContent className="crm-dialog crm-dialog-movement max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? `Editar ${editing.code}`
                : batch
                  ? draft.event &&
                    rows.some((row) => row.voucher.event === draft.event)
                    ? `Agregar vouchers a ${draft.event}`
                    : "Nuevo evento"
                  : "Nuevo voucher"}
            </DialogTitle>
            <DialogDescription>
              {batch
                ? "Crea varios vouchers iguales con código correlativo, agrupados bajo el evento."
                : "El cliente lo carga en el sitio y se aplica al total del pedido."}{" "}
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
              {batch ? (
                <>
                  <Field label="Evento *" wide>
                    <input
                      value={draft.event}
                      placeholder="Copa Ranqueles"
                      onChange={(event) =>
                        setDraft({ ...draft, event: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Prefijo del código *">
                    <input
                      value={draft.prefix}
                      autoCapitalize="characters"
                      placeholder="COPARANQUELES"
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          prefix: normalizeVoucherCode(event.target.value),
                        })
                      }
                    />
                  </Field>
                  <Field label="Cantidad *">
                    <input
                      inputMode="numeric"
                      value={draft.count}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          count: event.target.value
                            .replace(/\D/g, "")
                            .slice(0, 3),
                        })
                      }
                    />
                  </Field>
                  {draft.prefix.length >= 2 && batchCodes.length ? (
                    <p className="hint voucher-batch-preview">
                      Se crean{" "}
                      <strong>
                        {batchCodes.length === 1
                          ? batchCodes[0]
                          : `${batchCodes[0]} a ${batchCodes[batchCodes.length - 1]}`}
                      </strong>{" "}
                      ({batchCodes.length}{" "}
                      {batchCodes.length === 1 ? "voucher" : "vouchers"}).
                    </p>
                  ) : null}
                </>
              ) : (
                <Field label="Código *">
                  <input
                    value={draft.code}
                    autoCapitalize="characters"
                    placeholder="ICONIC20"
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        code: normalizeVoucherCode(event.target.value),
                      })
                    }
                  />
                </Field>
              )}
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
                  onChange={(value) =>
                    setDraft({ ...draft, expires_on: value })
                  }
                />
              </Field>
              <Field label={batch ? "Usos por voucher" : "Usos máximos"}>
                <input
                  inputMode="numeric"
                  placeholder="Sin tope"
                  value={draft.max_uses}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      max_uses: event.target.value.replace(/\D/g, ""),
                    })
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
                  onChange={(event) =>
                    setDraft({ ...draft, note: event.target.value })
                  }
                />
              </Field>
            </div>
            {editing &&
            rows.find((row) => row.voucher.id === editing.id)?.uses.length ? (
              <p className="hint">
                Los pedidos que ya lo usan conservan el % con que se aplicó.
              </p>
            ) : null}
            <div className="form-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </button>
              <button type="submit" className="primary" disabled={busy}>
                {editing
                  ? "Guardar cambios"
                  : batch
                    ? `Crear ${batchCodes.length || ""} vouchers`.replace(
                        "  ",
                        " ",
                      )
                    : "Crear voucher"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!detailRow}
        onOpenChange={(next) => !next && setDetail(null)}
      >
        <DialogContent className="crm-dialog voucher-detail-dialog max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          {detailRow ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {detailRow.voucher.code} ·{" "}
                  {percentLabel(detailRow.voucher.discount)}
                </DialogTitle>
                <DialogDescription>
                  {VOUCHER_STATUS_LABELS[detailRow.status]} · vence el{" "}
                  {formatDate(detailRow.voucher.expires_on)} ·{" "}
                  {detailRow.voucher.stackable
                    ? "se acumula con listas de precios"
                    : "no se acumula con listas de precios"}
                  {detailRow.voucher.created_at
                    ? ` · creado el ${formatDateTime(detailRow.voucher.created_at)}`
                    : ""}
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
                            use.order.voucher_discount !==
                              detailRow.voucher.discount ? (
                              <small>
                                {" "}
                                ({percentLabel(use.order.voucher_discount)})
                              </small>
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

      <AlertDialog
        open={!!remove}
        onOpenChange={(next) => !next && setRemove(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Borrar el voucher {remove?.code}?
            </AlertDialogTitle>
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
                  void save({ action: "voucher_delete", id: target.id }).catch(
                    (err) => setError((err as Error).message),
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
