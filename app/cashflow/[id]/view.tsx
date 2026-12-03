'use client';

import { useEffect, useState } from 'react';
import type { CashflowViewModel } from '@/lib/cashflow-view-model';

/** Cada cuánto se vuelven a pedir los datos mientras la página está abierta. */
const REFRESCO_MS = 30_000;

const ESTADOS: Record<string, string> = {
  cotización: 'Cotización',
  nuevo: 'Nuevo',
  abierto: 'Abierto',
  'en producción': 'En producción',
  cerrado: 'Cerrado',
  entregado: 'Entregado',
};

function fecha(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
}

function hora(iso: string) {
  return new Date(iso).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CashflowView({
  model: initial,
}: {
  model: CashflowViewModel;
}) {
  const [model, setModel] = useState(initial);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const url = `${window.location.pathname.replace(/\/+$/, '')}/datos`;
    let activo = true;
    const refrescar = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const respuesta = await fetch(url, { cache: 'no-store' });
        if (!respuesta.ok) return;
        const datos = (await respuesta.json()) as CashflowViewModel;
        if (activo) setModel(datos);
      } catch {
        /* Sin conexión: queda lo último que se vio. */
      }
    };
    const timer = window.setInterval(refrescar, REFRESCO_MS);
    document.addEventListener('visibilitychange', refrescar);
    return () => {
      activo = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refrescar);
    };
  }, []);

  return (
    <main className="public-lista cashflow">
      <div className="public-lista-logo">
        <img src="/images/logo.png" alt="" width={133} height={150} />
        <div>
          <span className="public-lista-logo-name">ICONIC</span>
          <span className="public-lista-logo-sub">Polo Equipment</span>
        </div>
      </div>

      <header className="public-lista-hero">
        <h1>Pedidos · {model.name}</h1>
        <p className="public-lista-lead">
          Pedidos hechos con la lista {model.name}
          {model.discountLabel ? ` (${model.discountLabel} de descuento)` : ''}.
          Valores de venta en {model.currency}.{' '}
          {mounted ? (
            <span className="cashflow-live">
              <span aria-hidden className="cashflow-dot" /> En vivo · actualizado{' '}
              {hora(model.updatedAt)}
            </span>
          ) : null}
        </p>
      </header>

      <section className="cashflow-summary" aria-label="Resumen">
        <div>
          <span>Pedidos</span>
          <strong>{model.totals.orders}</strong>
        </div>
        <div>
          <span>A precio de lista</span>
          <strong>{model.totals.subtotal}</strong>
        </div>
        <div>
          <span>Descuento de la lista</span>
          <strong className="cashflow-discount">
            −{model.totals.listDiscount}
          </strong>
        </div>
        <div>
          <span>Total vendido</span>
          <strong>{model.totals.total}</strong>
        </div>
        <div>
          <span>Cobrado</span>
          <strong>{model.totals.paid}</strong>
        </div>
        <div>
          <span>Pendiente de cobro</span>
          <strong className={model.totals.hasDue ? 'cashflow-due' : ''}>
            {model.totals.due}
          </strong>
        </div>
      </section>
      <p className="cashflow-note">
        Los totales no incluyen cotizaciones ni costos de envío.
      </p>

      {model.orders.length ? (
        <div className="cashflow-orders">
          {model.orders.map((order) => (
            <article
              key={order.number}
              className={`cashflow-order${order.quote ? ' is-quote' : ''}`}
            >
              <header>
                <div>
                  <b>{order.customer}</b>
                  <small>
                    {order.number} · {fecha(order.date)}
                  </small>
                </div>
                <div className="cashflow-chips">
                  <span className="cashflow-chip">
                    {ESTADOS[order.status] || order.status}
                  </span>
                  {order.payment ? (
                    <span
                      className={`cashflow-chip ${order.paid ? 'is-paid' : 'is-due'}`}
                    >
                      {order.payment}
                    </span>
                  ) : null}
                </div>
              </header>
              <ul className="cashflow-items">
                {order.items.map((item, index) => (
                  <li key={index}>
                    <span>
                      {item.quantity > 1 ? `${item.quantity} × ` : ''}
                      {item.name}
                      {item.detail ? <small>{item.detail}</small> : null}
                    </span>
                    <b>{item.listTotal}</b>
                  </li>
                ))}
              </ul>
              <ul className="cashflow-totals">
                {order.listDiscount || order.otherDiscount ? (
                  <li>
                    <span>Subtotal a precio de lista</span>
                    <b>{order.subtotal}</b>
                  </li>
                ) : null}
                {order.listDiscount ? (
                  <li className="cashflow-discount">
                    <span>
                      Descuento {model.name}
                      {model.discountLabel ? ` · ${model.discountLabel}` : ''}
                    </span>
                    <b>−{order.listDiscount}</b>
                  </li>
                ) : null}
                {order.otherDiscount ? (
                  <li className="cashflow-discount">
                    <span>Otros descuentos</span>
                    <b>{order.otherDiscount}</b>
                  </li>
                ) : null}
                <li className="cashflow-total">
                  <span>{order.quote ? 'Total cotizado' : 'Total'}</span>
                  <b>{order.total}</b>
                </li>
              </ul>
            </article>
          ))}
        </div>
      ) : (
        <p className="public-lista-empty">
          Todavía no hay pedidos hechos con esta lista.
        </p>
      )}

      <footer className="public-lista-foot">
        Iconic Polo Equipment · Pedidos {model.name}
      </footer>
    </main>
  );
}
