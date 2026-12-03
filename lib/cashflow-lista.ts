/**
 * Cashflow público de una lista de precios: los pedidos que se hicieron con
 * esa lista, sólo con valores de venta. Nunca sale de acá un costo, una
 * ganancia ni quién cobró.
 */

import { ensurePriceLists, stmt } from '@/lib/server';
import { codigoDeCashflow, direccionCashflow } from '@/lib/lista-direccion';
import { orderPriceBreakdown } from '@/lib/money';

export type CashflowItem = {
  name: string;
  detail: string;
  quantity: number;
  /** Precio de lista de la línea (unitario × cantidad). */
  listTotal: number;
};

export type CashflowOrder = {
  number: string;
  date: string;
  customer: string;
  status: string;
  quote: boolean;
  items: CashflowItem[];
  /** Suma a precio de lista. */
  subtotal: number;
  /** Lo que descuenta esta lista. */
  listDiscount: number;
  /** Otros ajustes por ítem (positivo = descuento). */
  otherDiscount: number;
  total: number;
  paid: number;
};

export type ListCashflow = {
  address: string;
  name: string;
  discount: number;
  currency: string;
  orders: CashflowOrder[];
  totals: {
    orders: number;
    subtotal: number;
    listDiscount: number;
    total: number;
    paid: number;
    due: number;
  };
};

function parse(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'string' || !raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

/** Lo que distingue a la línea, sin datos internos (proveedor, stock, costo). */
function itemDetail(attributes: Record<string, unknown>) {
  return ['Modelo', 'Tipo', 'Material', 'Color', 'Talle', 'Tamaño']
    .map((key) => attributes[key])
    .filter((value): value is string => typeof value === 'string' && !!value)
    .join(' · ');
}

export async function loadListCashflow(
  direccion: string,
): Promise<ListCashflow | null> {
  const codigo = codigoDeCashflow(direccion.trim());
  if (!codigo) return null;

  await ensurePriceLists();
  const list = await stmt(
    'SELECT id, name, discount, archived, orders_code FROM price_lists WHERE orders_code=? LIMIT 1',
    codigo,
  ).first<{
    id: string;
    name: string;
    discount: number;
    archived: number;
    orders_code: string;
  }>();
  if (!list || list.archived) return null;

  const currency =
    (
      await stmt('SELECT currency FROM settings WHERE id=1').first<{
        currency: string;
      }>()
    )?.currency || 'USD';

  // Pedidos con la lista en el pedido o en alguno de sus ítems. Sin borrados
  // ni sponsoreos (no son ventas).
  const orders = (
    await stmt(
      `SELECT o.id, o.number, o.date, o.status, o.price_list_id, o.total, o.paid, c.name customer
       FROM orders o LEFT JOIN contacts c ON c.id = o.customer_id
       WHERE o.deleted = 0 AND COALESCE(o.kind, 'venta') <> 'sponsoreo'
         AND (o.price_list_id = ?1 OR EXISTS (
           SELECT 1 FROM order_items i WHERE i.order_id = o.id
             AND json_extract(i.selections, '$.price_list_id') = ?1))
       ORDER BY o.date DESC, o.number DESC`,
      list.id,
    ).all<{
      id: string;
      number: string;
      date: string;
      status: string;
      price_list_id: string;
      total: number;
      paid: number;
      customer: string | null;
    }>()
  ).results;

  const items = orders.length
    ? (
        await stmt(
          `SELECT order_id, name, selections, unit_price, quantity, total
           FROM order_items WHERE order_id IN (${orders.map(() => '?').join(',')})`,
          ...orders.map((order) => order.id),
        ).all<{
          order_id: string;
          name: string;
          selections: string;
          unit_price: number;
          quantity: number;
          total: number;
        }>()
      ).results
    : [];

  const listRef = [{ id: list.id, name: list.name, discount: list.discount }];
  const result: CashflowOrder[] = orders.map((order) => {
    const lines = items
      .filter((item) => item.order_id === order.id)
      .map((item) => {
        const selections = parse(item.selections);
        const listUnit =
          typeof selections.list_unit_price === 'number' &&
          selections.list_unit_price >= 0
            ? selections.list_unit_price
            : item.unit_price;
        return {
          raw: {
            unit_price: Number(item.unit_price) || 0,
            quantity: Number(item.quantity) || 0,
            total: Number(item.total) || 0,
            selections: {
              price_list_id:
                typeof selections.price_list_id === 'string'
                  ? selections.price_list_id
                  : '',
              sale_mode:
                typeof selections.sale_mode === 'string'
                  ? selections.sale_mode
                  : undefined,
            },
          },
          listUnit,
          view: {
            name: item.name,
            detail: itemDetail(
              selections.attributes && typeof selections.attributes === 'object'
                ? (selections.attributes as Record<string, unknown>)
                : {},
            ),
            quantity: Number(item.quantity) || 0,
            listTotal: listUnit * (Number(item.quantity) || 0),
          },
        };
      });
    const breakdown = orderPriceBreakdown(
      { items: lines.map((line) => line.raw) },
      listRef,
      (index) => lines[index].listUnit,
    );
    const listDiscount =
      breakdown.lists.find((entry) => entry.id === list.id)?.amount || 0;
    return {
      number: order.number,
      date: order.date,
      customer: order.customer || 'Sin cliente',
      status: order.status,
      quote: order.status === 'cotización',
      items: lines.map((line) => line.view),
      subtotal: breakdown.subtotal,
      listDiscount,
      // Lo que no es de esta lista (otra lista o dto. por ítem) va junto.
      otherDiscount: breakdown.subtotal - listDiscount - (Number(order.total) || 0),
      total: Number(order.total) || 0,
      paid: Number(order.paid) || 0,
    };
  });

  const sales = result.filter((order) => !order.quote);
  const sum = (pick: (order: CashflowOrder) => number) =>
    sales.reduce((total, order) => total + pick(order), 0);
  return {
    address: direccionCashflow(list),
    name: list.name,
    discount: Number(list.discount) || 0,
    currency,
    orders: result,
    totals: {
      orders: sales.length,
      subtotal: sum((order) => order.subtotal),
      listDiscount: sum((order) => order.listDiscount),
      total: sum((order) => order.total),
      paid: sum((order) => Math.min(order.paid, order.total)),
      due: sum((order) => Math.max(0, order.total - order.paid)),
    },
  };
}
