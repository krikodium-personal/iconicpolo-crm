'use client';
/**
 * Botón "Agregar a otro pedido" del mail al taller: elegir a qué pedido
 * existente se suma la solicitud. Al elegir se abre ese pedido en edición con
 * las piezas de la solicitud agregadas; no se guarda nada hasta confirmar.
 */
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatMoney } from '@/lib/money';
import type { OrderPrefill } from '@/lib/solicitud';
import { ordersForSolicitud, solicitudCustomerId } from '@/lib/solicitud-agregar';
import { formatDate, type Data, type Order } from '@/lib/types';

const STATUS: Record<string, string> = {
  cotización: 'Cotización',
  nuevo: 'Nuevo',
  abierto: 'Abierto',
  'en producción': 'En producción',
};

export function SolicitudOrderPicker({
  prefill,
  data,
  onPick,
  onNewOrder,
  onClose,
}: {
  prefill: OrderPrefill;
  data: Data;
  onPick: (order: Order) => void;
  onNewOrder: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const customerId = solicitudCustomerId(prefill, data.contacts);
  const nameOf = useMemo(
    () => new Map(data.contacts.map((c) => [c.id, c.name])),
    [data.contacts],
  );
  const candidates = ordersForSolicitud(data.orders, customerId);
  const q = query.trim().toLowerCase();
  const shown = q
    ? candidates.filter((o) =>
        `${o.number} ${nameOf.get(o.customer_id) || ''}`.toLowerCase().includes(q),
      )
    : candidates;
  const piezas = prefill.items.length;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="crm-dialog solicitud-picker max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
        <DialogHeader>
          <DialogTitle>Agregar la solicitud a un pedido</DialogTitle>
          <DialogDescription>
            Solicitud de {prefill.customer.name || 'un cliente'} ·{' '}
            {piezas === 1 ? '1 pieza' : `${piezas} piezas`}. Elegí el pedido: se
            abre con las piezas agregadas y no se guarda nada hasta que confirmes.
          </DialogDescription>
        </DialogHeader>
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Buscar pedido"
            placeholder="Buscar pedido o cliente…"
            value={query}
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {shown.length ? (
          <ul className="solicitud-picker-list">
            {shown.map((order) => (
              <li key={order.id}>
                <button type="button" onClick={() => onPick(order)}>
                  <span>
                    <strong>{order.number}</strong>
                    <span>{nameOf.get(order.customer_id) || 'Sin cliente'}</span>
                  </span>
                  <span className="solicitud-picker-meta">
                    {customerId && order.customer_id === customerId ? (
                      <em>Mismo cliente</em>
                    ) : null}
                    <span>
                      {formatDate(order.date)} · {STATUS[order.status] || order.status}
                    </span>
                    <span>{formatMoney(order.total, order.currency || data.currency)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pending-text">
            {candidates.length
              ? 'Ningún pedido coincide con la búsqueda.'
              : 'No hay pedidos abiertos. Los cerrados y entregados no se pueden editar.'}
          </p>
        )}
        <div className="form-footer">
          <button type="button" className="secondary" onClick={onNewOrder}>
            Crear un pedido nuevo
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
