/**
 * Vouchers de descuento: un código con un % que se aplica al total del pedido.
 *
 * El % se reparte por ítem (cada línea guarda lo que le descontó el voucher en
 * `selections.voucher_amount`), así la suma de los ítems sigue siendo el total
 * del pedido y la ganancia, el cashflow y el estado de cuenta no cambian de
 * forma de calcular.
 *
 * Lógica pura: la usan el servidor, el formulario y los tests.
 */
import { discounted } from './money';

export type Voucher = {
  id: string;
  /** En mayúsculas, sin espacios: ICONIC20. */
  code: string;
  /** Basis points: 2000 = 20%. */
  discount: number;
  /** Último día válido, `YYYY-MM-DD` (hora de Buenos Aires). */
  expires_on: string;
  /** Tope de pedidos que lo pueden usar. 0 = sin tope. */
  max_uses: number;
  /** 1 = se suma al descuento de una lista de precios. */
  stackable: number;
  note: string;
  /** Evento al que pertenece (grupo generado en lote). Vacío = suelto. */
  event: string;
  archived: number;
  created_at: string;
  created_by?: string;
  version: number;
};

export type VoucherStatus = 'activo' | 'vencido' | 'agotado' | 'archivado';

export const VOUCHER_STATUS_LABELS: Record<VoucherStatus, string> = {
  activo: 'Activo',
  vencido: 'Vencido',
  agotado: 'Agotado',
  archivado: 'Archivado',
};

/** Pedido mínimo que necesitan estas funciones. */
type OrderLike = {
  id: string;
  deleted?: number;
  voucher_id?: string;
};

export function normalizeVoucherCode(value: unknown) {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function validVoucherCode(code: string) {
  return /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code);
}

/** Pedidos no borrados que usan el voucher (las cotizaciones también cuentan). */
export function voucherOrders<T extends OrderLike>(
  voucher: { id: string },
  orders: T[],
  exceptOrderId = '',
) {
  return orders.filter(
    (order) =>
      order.voucher_id === voucher.id &&
      !order.deleted &&
      order.id !== exceptOrderId,
  );
}

export function voucherStatus(
  voucher: Pick<Voucher, 'archived' | 'expires_on' | 'max_uses'>,
  uses: number,
  today: string,
): VoucherStatus {
  if (voucher.archived) return 'archivado';
  if (voucher.expires_on && today > voucher.expires_on) return 'vencido';
  if (voucher.max_uses > 0 && uses >= voucher.max_uses) return 'agotado';
  return 'activo';
}

/**
 * Por qué no se puede aplicar el voucher a un pedido, o null si se puede.
 * `date` es la fecha del pedido: lo que vale es que el pedido se haya hecho
 * antes del vencimiento, aunque se cargue en el CRM después.
 */
export function voucherBlockReason(
  voucher: Pick<
    Voucher,
    'code' | 'archived' | 'expires_on' | 'max_uses' | 'stackable'
  >,
  context: { date: string; uses: number; listDiscount: boolean; sponsor?: boolean },
): string | null {
  if (context.sponsor) return 'Un sponsoreo no lleva voucher.';
  if (voucher.archived) return `El voucher ${voucher.code} está archivado.`;
  if (voucher.expires_on && context.date > voucher.expires_on)
    return `El voucher ${voucher.code} venció el ${formatVoucherDate(voucher.expires_on)}.`;
  if (voucher.max_uses > 0 && context.uses >= voucher.max_uses)
    return voucher.max_uses === 1
      ? `El voucher ${voucher.code} ya se usó.`
      : `El voucher ${voucher.code} ya se usó ${voucher.max_uses} veces, su tope.`;
  if (context.listDiscount && !voucher.stackable)
    return `El voucher ${voucher.code} no se acumula con una lista de precios con descuento.`;
  return null;
}

/** Lo que descuenta el voucher de una línea, en centavos. */
export function voucherLineAmount(lineTotal: number, bp: number) {
  if (!bp || lineTotal <= 0) return 0;
  return lineTotal - discounted(lineTotal, bp);
}

/** Descuento total del voucher en un pedido guardado. */
export function orderVoucherAmount(order: {
  items: { selections: { voucher_amount?: number } }[];
}) {
  return order.items.reduce(
    (sum, item) => sum + (Number(item.selections.voucher_amount) || 0),
    0,
  );
}

function formatVoucherDate(value: string) {
  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}-${month}-${year}` : value;
}

/** Prefijo sugerido a partir de un código: COPARANQUELES04 → COPARANQUELES. */
export function voucherCodePrefix(code: string) {
  return normalizeVoucherCode(code).replace(/\d+$/, '');
}

/**
 * Códigos para un lote: el prefijo + un número correlativo que sigue al más
 * alto que ya existe con ese prefijo (COPA01, COPA02… → COPA03). Al menos dos
 * dígitos, y los que ya use el prefijo.
 */
export function batchVoucherCodes(prefix: string, count: number, existing: string[]) {
  const base = normalizeVoucherCode(prefix);
  const pattern = new RegExp(`^${base.replace(/[-]/g, '\\-')}(\\d+)$`);
  let last = 0;
  let width = 2;
  for (const code of existing) {
    const match = pattern.exec(normalizeVoucherCode(code));
    if (!match) continue;
    last = Math.max(last, Number(match[1]));
    width = Math.max(width, match[1].length);
  }
  width = Math.max(width, String(last + count).length);
  return Array.from(
    { length: Math.max(0, count) },
    (_, i) => base + String(last + 1 + i).padStart(width, '0'),
  );
}
