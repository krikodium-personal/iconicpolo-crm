/** Lo que ve el navegador: montos ya formateados, sin ids ni costos. */
import { formatMoney, percentLabel } from "@/lib/money";
import type { ListCashflow } from "@/lib/cashflow-lista";

export function cashflowViewModel(cashflow: ListCashflow) {
  const money = (cents: number) => formatMoney(cents, cashflow.currency);
  return {
    name: cashflow.name,
    discountLabel: cashflow.discount ? percentLabel(cashflow.discount) : "",
    currency: cashflow.currency,
    updatedAt: new Date().toISOString(),
    totals: {
      orders: cashflow.totals.orders,
      subtotal: money(cashflow.totals.subtotal),
      listDiscount: money(cashflow.totals.listDiscount),
      total: money(cashflow.totals.total),
      paid: money(cashflow.totals.paid),
      due: money(cashflow.totals.due),
      hasDue: cashflow.totals.due > 0,
    },
    orders: cashflow.orders.map((order) => ({
      number: order.number,
      date: order.date,
      customer: order.customer,
      status: order.status,
      quote: order.quote,
      items: order.items.map((item) => ({
        name: item.name,
        detail: item.detail,
        quantity: item.quantity,
        listTotal: money(item.listTotal),
      })),
      subtotal: money(order.subtotal),
      listDiscount: order.listDiscount ? money(order.listDiscount) : "",
      otherDiscount: order.otherDiscount
        ? `${order.otherDiscount > 0 ? "−" : "+"}${money(Math.abs(order.otherDiscount))}`
        : "",
      total: money(order.total),
      payment: order.quote
        ? ""
        : order.paid >= order.total
          ? "Pagado"
          : order.paid > 0
            ? `Cobrado ${money(order.paid)}`
            : "Pendiente de pago",
      paid: !order.quote && order.paid >= order.total,
    })),
  };
}

export type CashflowViewModel = ReturnType<typeof cashflowViewModel>;
