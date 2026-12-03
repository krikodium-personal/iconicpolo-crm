/** Precio de lista de los ítems y desglose de descuentos de un pedido. */
import { configuredKindOf, extraTotals, parseConfig } from './configure';
import { orderPriceBreakdown, percentLabel } from './money';
import type { Order, PriceList, Product } from './types';

/** Precio de lista unitario (sin lista especial ni dto.) del ítem. */
export function itemListUnitPrice(
  item: Order['items'][number],
  product: Product | undefined,
) {
  if (
    item.selections.list_unit_price != null &&
    item.selections.list_unit_price >= 0
  )
    return item.selections.list_unit_price;
  if (product) {
    const kind = configuredKindOf(product);
    if (kind && item.selections.config) {
      try {
        const extras = extraTotals(
          kind,
          parseConfig(kind, item.selections.config),
          product.pricing,
        );
        return product.price + extras.price;
      } catch {
        return product.price;
      }
    }
    const optionExtra = (item.selections.options || []).reduce(
      (sum, option) => sum + option.price,
      0,
    );
    return product.price + optionExtra;
  }
  return item.unit_price;
}

/** Desglose del pedido: subtotal a precio de lista, listas aplicadas y otros dtos. */
export function orderPricing(
  order: Order,
  products: Product[],
  lists: PriceList[],
) {
  const units = order.items.map((item) =>
    itemListUnitPrice(
      item,
      products.find((product) => product.id === item.product_id),
    ),
  );
  return {
    listUnits: units,
    ...orderPriceBreakdown(
      {
        ...order,
        items: order.items.map((item) => ({
          ...item,
          selections: {
            ...item.selections,
            // Ítems viejos sin lista guardada: usan la del pedido.
            price_list_id:
              item.selections.price_list_id ||
              (item.selections.sale_mode !== 'fixed' &&
              item.unit_price * item.quantity !==
                units[order.items.indexOf(item)] * item.quantity
                ? order.price_list_id
                : '') ||
              '',
          },
        })),
      },
      lists,
      (index) => units[index],
    ),
  };
}

/** Lista de precios del pedido, si tiene una. */
export function orderPriceList(order: Order, lists: PriceList[]) {
  return order.price_list_id
    ? lists.find((list) => list.id === order.price_list_id) || null
    : null;
}

/** «Good Polo · 5%». */
export function priceListLabel(list: { name: string; discount: number }) {
  return list.discount ? `${list.name} · ${percentLabel(list.discount)}` : list.name;
}
