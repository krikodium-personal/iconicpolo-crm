'use client';
/**
 * Campana del encabezado: lo que cambiaron los otros usuarios.
 *
 * Consulta `/api/activity` cada 15 segundos mientras la pestaña está a la
 * vista (y al volver a ella). Cuando llega algo nuevo de otro usuario avisa con
 * el contador y pide recargar los datos, así la pantalla queda al día sin tocar
 * nada. Lo leído se recuerda por usuario en este navegador.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import type { Activity } from '@/lib/activity';
import { formatDateTime } from '@/lib/types';
import { useCrmNav } from './crm-nav';

const EVERY_MS = 15000;

function seenKey(userId: string) {
  return `iconic:avisos-vistos:${userId}`;
}

/**
 * Con novedades, el favicon lleva un círculo rojo arriba a la derecha del
 * isologo. Se dibuja una vez sobre el ícono de 192 px y se reemplazan todos
 * los `<link rel="icon">`; sin novedades vuelven los originales.
 */
let conPunto: Promise<string> | null = null;
function faviconConPunto() {
  conPunto ??= new Promise<string>((listo, falla) => {
    const img = new Image();
    img.onload = () => {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, size, size);
      const r = size * 0.2;
      ctx.beginPath();
      ctx.arc(size - r - 1, r + 1, r, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.lineWidth = size * 0.05;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      listo(canvas.toDataURL('image/png'));
    };
    img.onerror = falla;
    img.src = '/icons/icon-192.png';
  }).catch((error) => {
    conPunto = null;
    throw error;
  });
  return conPunto;
}

let turno = 0;
async function marcarFavicon(activo: boolean) {
  const mio = ++turno;
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')];
  for (const link of links) link.dataset.original ??= link.getAttribute('href') || '';
  if (!activo) {
    for (const link of links) {
      link.href = link.dataset.original || link.href;
      link.type = link.dataset.originalType ?? link.type;
    }
    return;
  }
  try {
    const url = await faviconConPunto();
    if (mio !== turno) return;
    for (const link of links) {
      link.dataset.originalType ??= link.type;
      link.type = 'image/png';
      link.href = url;
    }
  } catch {
    /* Sin el ícono base queda el favicon de siempre. */
  }
}

function ago(iso: string, now: number) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'recién';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'ayer' : formatDateTime(iso);
}

export function NotificationsBell({
  userId,
  onRemoteChange,
  onOpenOrder,
}: {
  userId: string;
  /** Otro usuario cambió algo: recargar los datos. */
  onRemoteChange: () => void;
  /** Abrir el pedido de la notificación; false si ya no existe. */
  onOpenOrder: (orderId: string) => boolean;
}) {
  const { navigate } = useCrmNav();
  const [items, setItems] = useState<Activity[]>([]);
  const [seen, setSeen] = useState('');
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const newest = useRef('');
  const box = useRef<HTMLDivElement>(null);
  const remote = useRef(onRemoteChange);
  remote.current = onRemoteChange;

  // Primera vez en este navegador: lo anterior cuenta como visto.
  useEffect(() => {
    const stored = localStorage.getItem(seenKey(userId));
    const start = stored || new Date().toISOString();
    if (!stored) localStorage.setItem(seenKey(userId), start);
    setSeen(start);
  }, [userId]);

  const poll = useCallback(async () => {
    try {
      const after = newest.current;
      const response = await fetch(
        `/api/activity${after ? `?after=${encodeURIComponent(after)}` : ''}`,
        { cache: 'no-store' },
      );
      if (!response.ok) return;
      const { items: fresh } = (await response.json()) as { items: Activity[] };
      const others = fresh.filter((item) => item.actor_id !== userId);
      if (fresh.length) newest.current = fresh[0].created_at;
      if (!others.length) return;
      setItems((current) =>
        after ? [...others, ...current].slice(0, 60) : others,
      );
      if (after) remote.current();
    } catch {
      /* Sin conexión: se reintenta en la próxima vuelta. */
    }
  }, [userId]);

  useEffect(() => {
    void poll();
    const tick = () => {
      if (document.visibilityState === 'visible') {
        setNow(Date.now());
        void poll();
      }
    };
    const timer = window.setInterval(tick, EVERY_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [poll]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !box.current?.contains(event.target as Node))
        setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const unread = items.filter((item) => item.created_at > seen).length;

  useEffect(() => {
    void marcarFavicon(unread > 0);
  }, [unread]);

  function toggle() {
    const next = !open;
    setOpen(next);
    setNow(Date.now());
    if (next && items[0] && items[0].created_at > seen) {
      // Se marcan al abrir; los nuevos se resaltan mientras el panel siga abierto.
      localStorage.setItem(seenKey(userId), items[0].created_at);
      window.setTimeout(() => setSeen(items[0].created_at), 4000);
    }
  }

  function go(item: Activity) {
    setOpen(false);
    navigate(item.module === 'dashboard' || !item.module ? '/' : `/${item.module}`);
    if (item.order_id) onOpenOrder(item.order_id);
  }

  return (
    <div className="notifications" ref={box}>
      <button
        type="button"
        className="icon-button notifications-bell"
        aria-label={unread ? `Notificaciones: ${unread} nuevas` : 'Notificaciones'}
        aria-expanded={open}
        onClick={toggle}
      >
        <Bell size={17} />
        {unread ? <span className="notifications-count">{unread > 9 ? '9+' : unread}</span> : null}
      </button>
      {open ? (
        <div className="notifications-panel" role="dialog" aria-label="Notificaciones">
          <div className="notifications-head">Novedades del equipo</div>
          {items.length ? (
            <ul>
              {items.map((item) => (
                <li key={item.id} className={item.created_at > seen ? 'unread' : ''}>
                  <button type="button" onClick={() => go(item)}>
                    <span className="notifications-text">
                      <strong>{item.actor_name}</strong> {item.text}
                    </span>
                    <time dateTime={item.created_at} title={formatDateTime(item.created_at)}>
                      {ago(item.created_at, now)}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="notifications-empty">
              Todavía no hay cambios de otros usuarios. Cuando alguien cargue o edite algo, aparece acá.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
