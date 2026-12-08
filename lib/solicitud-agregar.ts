/**
 * "Agregar a otro pedido": la solicitud del sitio se suma a un pedido que ya
 * existe, para cuando el cliente pidió en dos mails lo que es un solo pedido.
 *
 * Lógica pura: la usan el selector de pedidos, el formulario y los tests.
 */
import { orderIsLocked, type Contact, type Order } from './types';
import type { OrderPrefill } from './solicitud';

/** El cliente del CRM que corresponde a la solicitud, si hay uno. */
export function solicitudCustomerId(prefill: OrderPrefill, contacts: Contact[]) {
  if (prefill.customer_id) return prefill.customer_id;
  const email = prefill.customer.email.trim().toLowerCase();
  if (!email) return '';
  return (
    contacts.find(
      (c) => c.kind === 'customer' && !c.deleted && c.email.trim().toLowerCase() === email,
    )?.id || ''
  );
}

/**
 * Pedidos a los que se puede sumar la solicitud: vigentes y no cerrados ni
 * entregados (esos no se editan). Primero los del mismo cliente, después el
 * resto; dentro de cada grupo, los más nuevos primero.
 */
export function ordersForSolicitud(orders: Order[], customerId: string) {
  return orders
    .filter((o) => !o.archived && !o.deleted && !orderIsLocked(o.status))
    .sort((a, b) => {
      const mine = Number(b.customer_id === customerId) - Number(a.customer_id === customerId);
      if (customerId && mine) return mine;
      return b.date.localeCompare(a.date) || b.number.localeCompare(a.number);
    });
}

/** Las notas del pedido más las de la solicitud, sin repetirlas. */
export function appendSolicitudNotes(existing: string, extra: string) {
  const add = extra.trim();
  const base = existing.trim();
  if (!add || base.includes(add)) return existing;
  return base ? `${base}\n\n${add}` : add;
}
