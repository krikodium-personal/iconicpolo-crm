'use client';
import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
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
import { Camera, Package, Upload, X } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { es } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import {
  formatDate,
  orderIsLocked,
  orderIsQuote,
  todayInBuenosAires,
  type Item,
  type Order,
  type Partner,
} from '@/lib/types';
import { decimal, formatMoney, parseDecimal } from '@/lib/money';
import { orderProductionItems } from '@/lib/account';
import { describeConfigured, stockUnitCost } from '@/lib/configure';
import type { AccountEntry, Movement, Product } from '@/lib/types';
function selectFieldInput(e: { target: EventTarget }) {
  const input = e.target;
  if (!(input instanceof HTMLInputElement) || input.readOnly || input.disabled)
    return;
  if (
    ['checkbox', 'radio', 'file', 'button', 'submit', 'hidden', 'color'].includes(
      input.type,
    )
  )
    return;
  requestAnimationFrame(() => input.select());
}

const PHOTO_MAX_EDGE = 1600;
const PHOTO_MAX_BYTES = 350_000;

async function preparePhoto(file: File) {
  if (file.size <= PHOTO_MAX_BYTES && file.type === 'image/jpeg') return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height),
  );
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('No se pudo preparar la foto.');
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (next) =>
        next
          ? resolve(next)
          : reject(new Error('No se pudo comprimir la foto.')),
      'image/jpeg',
      0.82,
    );
  });
  return new File(
    [blob],
    file.name.replace(/\.[^.]+$/i, '.jpg'),
    { type: 'image/jpeg' },
  );
}
export function Field({
  label,
  children,
  wide = false,
  pending = false,
  pendingLabel = 'Pendiente de definir',
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
  pending?: boolean;
  pendingLabel?: string;
}) {
  return (
    <label
      className={`field ${wide ? 'wide' : ''} ${pending ? 'pending' : ''}`}
      onFocus={selectFieldInput}
    >
      <span>{label}</span>
      {children}
      {pending ? <small className="pending-text">{pendingLabel}</small> : null}
    </label>
  );
}
export function Pick({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange(v ?? '')}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label} className="picker">
        <SelectValue>
          {options.find((o) => o.value === value)?.label || 'Seleccionar'}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function parseIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatIsoDate(day: Date) {
  const year = day.getFullYear();
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
}

export function DateCalendar({
  value,
  onChange,
  label = 'Fecha',
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const selected = parseIsoDate(value);
  return (
    <div className="date-calendar">
      <DayPicker
        mode="single"
        locale={es}
        defaultMonth={selected}
        selected={selected}
        onSelect={(day) => {
          if (day) onChange(formatIsoDate(day));
        }}
        aria-label={label}
      />
    </div>
  );
}
export function SelectCheck({
  label,
  checked,
  mixed = false,
  onChange,
}: {
  label: string;
  checked: boolean;
  mixed?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Checkbox
      aria-label={label}
      checked={checked}
      indeterminate={mixed}
      onCheckedChange={(value) => onChange(value === true)}
    />
  );
}
export function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="check">
      <Checkbox
        checked={checked}
        onCheckedChange={(v) => onChange(v === true)}
      />
      {label}
    </label>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className={`status ${value.replaceAll(' ', '-')}`}>{value}</span>
  );
}
export function StatusMenu({
  value,
  options,
  title,
  description,
  onPick,
  extra,
}: {
  value: string;
  options: string[];
  title: string;
  description?: string;
  onPick: (value: string) => void | Promise<void>;
  extra?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError('');
      }}
    >
      <button
        type="button"
        className={`status ${value.replaceAll(' ', '-')} status-pick`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Cambiar ${title.toLowerCase()}: ${value}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {value}
      </button>
      <SheetContent side="bottom" className="status-sheet">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? (
            <SheetDescription>{description}</SheetDescription>
          ) : null}
        </SheetHeader>
        <div className="status-sheet-options">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              disabled={busy}
              className={`status ${option.replaceAll(' ', '-')}${
                option === value ? ' is-current' : ''
              }`}
              onClick={async () => {
                if (option === value) {
                  setOpen(false);
                  return;
                }
                setBusy(true);
                setError('');
                try {
                  await onPick(option);
                  setOpen(false);
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {option}
            </button>
          ))}
        </div>
        {error ? <p className="status-sheet-error">{error}</p> : null}
        {extra}
      </SheetContent>
    </Sheet>
  );
}
function payStatus(order: Order) {
  return order.paid === 0 && order.total > 0
    ? 'no pagado'
    : order.paid < order.total
      ? 'pago parcial'
      : 'pagado';
}
export function OrderProductionItemPicker({
  order,
  selectedIds,
  onChange,
  currency,
}: {
  order: Order;
  selectedIds: string[];
  onChange: (ids: string[], selectedCost: number) => void;
  currency?: string;
}) {
  const items = orderProductionItems(order);
  if (!items.length) {
    return (
      <p className="hint">
        Este pedido no tiene productos a medida con costo para asociar.
      </p>
    );
  }
  const selected = new Set(selectedIds);
  function toggle(item: Item, on: boolean) {
    const next = on
      ? [...selectedIds, item.id]
      : selectedIds.filter((id) => id !== item.id);
    const cost = items
      .filter((row) => next.includes(row.id))
      .reduce((sum, row) => sum + row.cost, 0);
    onChange(next, cost);
  }
  return (
    <div className="order-payment-items">
      {items.map((item) => (
        <label className="check" key={item.id}>
          <Checkbox
            checked={selected.has(item.id)}
            onCheckedChange={(value) => toggle(item, value === true)}
          />
          <span>
            <b>{item.name}</b>
            <small>
              {item.quantity} ud.
              {item.cost > 0
                ? ` · ${formatMoney(item.cost, currency || order.currency)}`
                : ''}
            </small>
          </span>
        </label>
      ))}
    </div>
  );
}

export type StockLoadChoice = {
  id: string;
  label: string;
  detail: string;
  cost: number;
};

/**
 * Cargas de stock (ingresos) del proveedor que un pago manual puede cubrir.
 * Una carga puede tener varios pagos (socios que pagaron partes de la misma
 * compra); las que ya tienen otro se marcan. Más nuevas primero.
 */
export function stockLoadChoices(
  movements: Movement[],
  products: Product[],
  entries: AccountEntry[],
  supplierId: string,
  exceptEntryId = '',
): StockLoadChoice[] {
  const taken = new Set(
    entries
      .filter((entry) => entry.id !== exceptEntryId)
      .flatMap((entry) => entry.stock_movement_ids || []),
  );
  const byId = new Map(products.map((product) => [product.id, product]));
  return movements
    .filter(
      (movement) =>
        movement.quantity > 0 &&
        !movement.order_id &&
        (!supplierId || movement.supplier_id === supplierId),
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .flatMap((movement) => {
      const product = byId.get(movement.product_id);
      if (!product) return [];
      const unit = stockUnitCost(product, movement.config || {}, movement.unit_cost).cost;
      const config = describeConfigured(product, movement.config || {});
      return [
        {
          id: movement.id,
          label: config ? `${product.name} · ${config}` : product.name,
          detail: `${movement.quantity} ud. · ${formatDate(movement.created_at.slice(0, 10))}${taken.has(movement.id) ? ' · ya tiene otro pago' : ''}`,
          cost: unit * movement.quantity,
        },
      ];
    });
}

/** Elegir qué cargas de stock paga un pago a proveedor. */
export function StockLoadPicker({
  choices,
  selectedIds,
  onChange,
  currency,
}: {
  choices: StockLoadChoice[];
  selectedIds: string[];
  onChange: (ids: string[], selectedCost: number) => void;
  currency: string;
}) {
  // Las ya asociadas se muestran aunque el proveedor no coincida.
  if (!choices.length) {
    return (
      <p className="hint">
        No hay cargas de stock de este proveedor sin pago asociado.
      </p>
    );
  }
  const selected = new Set(selectedIds);
  function toggle(id: string, on: boolean) {
    const next = on
      ? [...selectedIds, id]
      : selectedIds.filter((row) => row !== id);
    const cost = choices
      .filter((row) => next.includes(row.id))
      .reduce((sum, row) => sum + row.cost, 0);
    onChange(next, cost);
  }
  return (
    <div className="order-payment-items">
      {choices.map((choice) => (
        <label className="check" key={choice.id}>
          <Checkbox
            checked={selected.has(choice.id)}
            onCheckedChange={(value) => toggle(choice.id, value === true)}
          />
          <span>
            <b>{choice.label}</b>
            <small>
              {choice.detail}
              {choice.cost > 0 ? ` · ${formatMoney(choice.cost, currency)}` : ''}
            </small>
          </span>
        </label>
      ))}
    </div>
  );
}

export function OrderPayMenu({
  order,
  partners,
  onChange,
}: {
  order: Order;
  partners: Partner[];
  onChange: (
    pay: string,
    paid?: number,
    paid_partner_id?: string,
    cost_partner_id?: string,
  ) => Promise<void>;
}) {
  const value = payStatus(order);
  const activePartners = partners.filter((partner) => !partner.archived);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(value);
  const [amount, setAmount] = useState(decimal(order.paid));
  // Sin socio preseleccionado: quien cobró se elige a propósito.
  const [partnerId, setPartnerId] = useState(order.paid_partner_id || '');
  const [error, setError] = useState('');
  async function submit(option: string, paidAmount?: number) {
    if (option !== 'no pagado' && !partnerId) {
      setError('Elegí qué socio recibió el cobro.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onChange(
        option,
        paidAmount,
        option === 'no pagado' ? '' : partnerId,
      );
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function pick(option: string) {
    // Pago parcial pide el importe antes de guardar; pagado guarda directo.
    if (option === 'pago parcial') {
      setPicked(option);
      setError('');
      return;
    }
    await submit(option);
  }
  async function savePartial() {
    await submit('pago parcial', parseDecimal(amount));
  }
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setPicked(value);
          setAmount(decimal(order.paid));
          setPartnerId(order.paid_partner_id || '');
          setError('');
        }
      }}
    >
      <button
        type="button"
        className={`status ${value.replaceAll(' ', '-')} status-pick`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Cambiar pago: ${value}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {value}
      </button>
      <SheetContent side="bottom" className="status-sheet">
        <SheetHeader>
          <SheetTitle>Estado de pago</SheetTitle>
          <SheetDescription>
            Elegí qué socio recibió el dinero y marcá si está cobrado. Si es
            parcial, cargá el importe.
          </SheetDescription>
        </SheetHeader>
        <label className="status-sheet-amount">
          Socio que recibió el cobro
          <select
            aria-label="Socio que recibió el cobro"
            value={partnerId}
            disabled={busy || !activePartners.length}
            onChange={(e) => setPartnerId(e.target.value)}
          >
            <option value="" disabled>
              {activePartners.length ? 'Elegí un socio' : 'Sin socios activos'}
            </option>
            {activePartners.map((partner) => (
              <option key={partner.id} value={partner.id}>
                {partner.name}
              </option>
            ))}
          </select>
        </label>
        <div className="status-sheet-options">
          {['no pagado', 'pago parcial', 'pagado'].map((option) => (
            <button
              key={option}
              type="button"
              // Pagado y pago parcial se habilitan recién con el socio elegido.
              disabled={busy || (option !== 'no pagado' && !partnerId)}
              title={
                option !== 'no pagado' && !partnerId
                  ? 'Primero elegí qué socio recibió el cobro'
                  : undefined
              }
              className={`status ${option.replaceAll(' ', '-')}${
                option === picked ? ' is-current' : ''
              }`}
              onClick={() => void pick(option)}
            >
              {option}
            </button>
          ))}
        </div>
        {picked === 'pago parcial' ? (
          <>
            <label className="status-sheet-amount">
              Importe parcial
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <div className="status-sheet-options">
              <button
                type="button"
                disabled={busy || !partnerId}
                className="status pago-parcial"
                onClick={() => void savePartial()}
              >
                Guardar importe
              </button>
            </div>
          </>
        ) : null}
        {error ? <p className="pending-text">{error}</p> : null}
      </SheetContent>
    </Sheet>
  );
}
function cardDate(value: string) {
  return value ? formatDate(value) : '';
}
export function OrderDeliveryMenu({
  delivery,
  status,
  onChange,
}: {
  delivery: string;
  status?: string;
  onChange: (delivery: string) => Promise<void>;
}) {
  const due =
    !!delivery &&
    !!status &&
    !orderIsLocked(status) &&
    !orderIsQuote(status) &&
    delivery.slice(0, 10) <= todayInBuenosAires();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [value, setValue] = useState(delivery);
  const [error, setError] = useState('');
  const label = delivery
    ? `Entrega · ${cardDate(delivery)}`
    : 'Entrega · Sin definir';
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setValue(delivery);
          setError('');
        }
      }}
    >
      <button
        type="button"
        className={`status ${delivery ? 'entrega' : 'sin-definir'} ${due ? 'entrega-vencida' : ''} status-pick`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Cambiar entrega: ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {label}
      </button>
      <SheetContent side="bottom" className="status-sheet">
        <SheetHeader>
          <SheetTitle>Fecha de entrega</SheetTitle>
          <SheetDescription>
            Definí el día o dejalo sin fecha.
          </SheetDescription>
        </SheetHeader>
        <label className="status-sheet-amount">
          Entrega
          <input
            type="date"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <div className="status-sheet-options">
          <button
            type="button"
            disabled={busy}
            className="status sin-definir"
            onClick={async () => {
              setBusy(true);
              setError('');
              try {
                await onChange('');
                setOpen(false);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Sin definir
          </button>
          <button
            type="button"
            disabled={busy || !value}
            className="status entrega"
            onClick={async () => {
              setBusy(true);
              setError('');
              try {
                await onChange(value);
                setOpen(false);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Guardar fecha
          </button>
        </div>
        {error ? <p className="pending-text">{error}</p> : null}
      </SheetContent>
    </Sheet>
  );
}
export function ProductPhoto({ url, name }: { url?: string; name: string }) {
  return url ? (
    <Image
      unoptimized
      width={110}
      height={110}
      className="product-photo"
      src={url}
      alt={name}
    />
  ) : (
    <span className="product-photo no-photo">
      <Package size={23} />
    </span>
  );
}
export function Photos({
  value,
  onChange,
  onError,
  onBusy,
  max = 10,
  camera = false,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  onError: (v: string) => void;
  onBusy: (v: boolean) => void;
  max?: number;
  camera?: boolean;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [removeAt, setRemoveAt] = useState<number | null>(null);
  async function upload(files: FileList | null) {
    if (!files) return;
    onBusy(true);
    try {
      if (files.length + value.length > max)
        throw new Error(`Máximo ${max} fotos.`);
      const result = [...value];
      for (const file of Array.from(files)) {
        const photo = await preparePhoto(file);
        const form = new FormData();
        form.set('file', photo);
        const r = await fetch('/api/images', { method: 'POST', body: form });
        const data = (await r.json()) as { error: string; url: string };
        if (!r.ok) throw new Error(data.error);
        result.push(data.url);
      }
      onChange(result);
    } catch (e) {
      onError(e instanceof Error ? e.message : 'No se pudo cargar.');
    } finally {
      onBusy(false);
    }
  }
  const pick = (multiple: boolean, capture?: 'environment') => (
    <input
      type="file"
      accept={capture ? 'image/*' : 'image/jpeg,image/png,image/webp'}
      capture={capture}
      multiple={multiple}
      onChange={(e) => {
        void upload(e.target.files);
        e.target.value = '';
      }}
    />
  );
  return (
    <div className="photos">
      {value.map((url, i) => (
        <div className="photo-wrap" key={url}>
          {/* Botón (no img suelta) para que el <label> del Field no active la cruz. */}
          <button
            type="button"
            className="photo-open"
            aria-label={`Ver foto ${i + 1}`}
            onClick={() => setPreview(url)}
          >
            <Image
              unoptimized
              width={110}
              height={110}
              src={url}
              alt={`Foto ${i + 1}`}
            />
          </button>
          <button
            type="button"
            className="photo-remove"
            aria-label={`Quitar foto ${i + 1}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setRemoveAt(i);
            }}
          >
            <X size={15} />
          </button>
        </div>
      ))}
      <AlertDialog
        open={removeAt !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveAt(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Quitar foto</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Querés quitar esta foto? Esta acción no se puede deshacer desde
              acá.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (removeAt === null) return;
                onChange(value.filter((_, n) => n !== removeAt));
                setRemoveAt(null);
              }}
            >
              Quitar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {value.length < max && camera ? (
        <>
          <label className="upload">
            <Camera size={20} />
            <span>Sacar foto</span>
            <small>Cámara del teléfono</small>
            {pick(false, 'environment')}
          </label>
          <label className="upload">
            <Upload size={20} />
            <span>Subir foto</span>
            <small>JPG, PNG, WebP · 5 MB</small>
            {pick(max > 1)}
          </label>
        </>
      ) : value.length < max ? (
        <label className="upload">
          <Upload size={20} />
          <span>Subir foto</span>
          <small>JPG, PNG, WebP · 5 MB</small>
          {pick(max > 1)}
        </label>
      ) : null}
      {preview && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="photo-lightbox"
              role="dialog"
              aria-modal="true"
              aria-label="Foto ampliada"
              onClick={() => setPreview(null)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setPreview(null);
              }}
            >
              <button
                type="button"
                className="photo-lightbox-close"
                aria-label="Cerrar foto"
                onClick={() => setPreview(null)}
              >
                <X size={20} />
              </button>
              <Image
                unoptimized
                width={960}
                height={960}
                src={preview}
                alt="Foto ampliada"
                className="photo-lightbox-image"
                onClick={(e) => e.stopPropagation()}
              />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
export function ErrorBox({
  message,
  onClose,
}: {
  message: string;
  onClose?: () => void;
}) {
  const [hidden, setHidden] = useState('');
  if (!message) {
    if (hidden) setHidden('');
    return null;
  }
  if (message === hidden) return null;
  return (
    <p className="error" role="alert">
      <span>{message}</span>
      <button
        type="button"
        className="error-close"
        aria-label="Cerrar mensaje"
        onClick={() => {
          setHidden(message);
          onClose?.();
        }}
      >
        <X size={16} />
      </button>
    </p>
  );
}
