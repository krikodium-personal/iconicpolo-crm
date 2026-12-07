/**
 * Registro de actividad: qué cambió cada usuario, para las notificaciones del
 * encabezado. Se escribe después de cada cambio que pasa por `/api/crm` y los
 * demás usuarios lo leen consultando `/api/activity` cada pocos segundos.
 *
 * El texto se arma en el servidor en el momento del cambio: si después se
 * borra el pedido o el contacto, la notificación sigue diciendo de cuál era.
 */
import { db } from '@/db';
import { obj, stmt } from './server';

export type Activity = {
  id: string;
  actor_id: string;
  actor_name: string;
  action: string;
  /** "cargó el pedido IC-2026-1A2B (Juan Pérez)". Va después del nombre. */
  text: string;
  /** Sección del CRM a la que lleva la notificación. */
  module: string;
  /** Pedido a abrir al hacer clic, si corresponde. */
  order_id: string;
  created_at: string;
};

/** Cuánto se guarda: lo viejo se borra al escribir. */
const KEEP_DAYS = 30;

let ready = false;
export async function ensureActivity() {
  if (ready) return;
  await db().batch([
    db().prepare(
      "CREATE TABLE IF NOT EXISTS activity (id text PRIMARY KEY NOT NULL, actor_id text NOT NULL, actor_name text NOT NULL DEFAULT '', action text NOT NULL, text text NOT NULL, module text NOT NULL DEFAULT '', order_id text NOT NULL DEFAULT '', created_at text NOT NULL)",
    ),
    db().prepare(
      'CREATE INDEX IF NOT EXISTS activity_created ON activity(created_at)',
    ),
  ]);
  ready = true;
}

type Described = { text: string; module: string; order_id?: string };

const STATUS: Record<string, string> = {
  cotización: 'Cotización',
  nuevo: 'Nuevo',
  abierto: 'Abierto',
  'en producción': 'En producción',
  cerrado: 'Cerrado',
  entregado: 'Entregado',
};

function s(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function short(text: string, max = 60) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

async function orderLabel(id: string) {
  if (!id) return '';
  const row = obj(
    await stmt(
      'SELECT o.number, c.name FROM orders o LEFT JOIN contacts c ON c.id=o.customer_id WHERE o.id=?',
      id,
    ).first(),
  );
  if (!row.number) return 'un pedido';
  return row.name ? `${row.number} (${row.name})` : String(row.number);
}

async function nameOf(table: 'contacts' | 'products', id: string) {
  if (!id) return '';
  const row = obj(await stmt(`SELECT name FROM ${table} WHERE id=?`, id).first());
  return s(row.name);
}

async function movementProduct(id: string) {
  const row = obj(
    await stmt(
      'SELECT p.name FROM stock_movements m JOIN products p ON p.id=m.product_id WHERE m.id=?',
      id,
    ).first(),
  );
  return s(row.name);
}

/**
 * Lo que hay que leer antes del cambio porque el cambio lo borra (el número
 * del pedido que se elimina, el código del voucher, etc.).
 */
export async function activityBefore(b: Record<string, unknown>) {
  try {
    const id = s(b.id);
    switch (b.action) {
      case 'order_delete':
        return { label: await orderLabel(id) };
      case 'order_payment_delete': {
        const row = obj(await stmt('SELECT order_id FROM order_payments WHERE id=?', id).first());
        return { label: await orderLabel(s(row.order_id)), order_id: s(row.order_id) };
      }
      case 'stock_delete':
        return { label: await movementProduct(id) };
      case 'supplier_delete':
        return { label: await nameOf('contacts', id) };
      case 'voucher_delete': {
        const row = obj(await stmt('SELECT code FROM vouchers WHERE id=?', id).first());
        return { label: s(row.code) };
      }
      case 'task_delete': {
        const row = obj(await stmt('SELECT description FROM tasks WHERE id=?', id).first());
        return { label: short(s(row.description)) };
      }
      case 'task': {
        if (!id) return null;
        const row = obj(await stmt('SELECT done FROM tasks WHERE id=?', id).first());
        return { done: Number(row.done) ? 1 : 0 };
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

type Before = Awaited<ReturnType<typeof activityBefore>>;

/** Texto de la notificación, o null si el cambio no se anuncia. */
export async function describeActivity(
  b: Record<string, unknown>,
  result: unknown,
  before: Before,
): Promise<Described | null> {
  const id = s(b.id);
  const created = obj(result);
  const label = s(before?.label);
  switch (b.action) {
    case 'order': {
      const orderId = id || s(created.id);
      return {
        text: `${id ? 'editó' : 'cargó'} el pedido ${await orderLabel(orderId)}`,
        module: 'pedidos',
        order_id: orderId,
      };
    }
    case 'order_quick': {
      const order = await orderLabel(id);
      const text =
        b.status !== undefined
          ? `pasó el pedido ${order} a ${STATUS[s(b.status)] || s(b.status)}`
          : b.delivery !== undefined
            ? `cambió la entrega del pedido ${order}`
            : b.invoice !== undefined
              ? `cambió la factura del pedido ${order}`
              : `cambió el envío del pedido ${order}`;
      return { text, module: 'pedidos', order_id: id };
    }
    case 'reopen':
      return { text: `reabrió el pedido ${await orderLabel(id)}`, module: 'pedidos', order_id: id };
    case 'order_delete':
      return { text: `borró el pedido ${label || ''}`.trim(), module: 'pedidos' };
    case 'order_payment': {
      const orderId = s(b.order_id);
      return {
        text: `${id ? 'editó un cobro' : 'registró un cobro'} del pedido ${await orderLabel(orderId)}`,
        module: 'pedidos',
        order_id: orderId,
      };
    }
    case 'order_payment_delete':
      return {
        text: `borró un cobro del pedido ${label}`.trim(),
        module: 'pedidos',
        order_id: s(before?.order_id),
      };
    case 'archive': {
      const entity = s(b.entity);
      const verb = Number(b.archived) ? 'archivó' : 'desarchivó';
      if (entity === 'orders')
        return { text: `${verb} el pedido ${await orderLabel(id)}`, module: 'pedidos', order_id: id };
      if (entity === 'products')
        return { text: `${verb} el producto ${await nameOf('products', id)}`, module: 'productos' };
      return { text: `${verb} el contacto ${await nameOf('contacts', id)}`, module: 'clientes' };
    }
    case 'contact':
      return {
        text: `${id ? 'editó' : 'agregó'} el contacto ${s(b.name) || 'sin nombre'}`,
        module: s(b.kind) === 'supplier' ? 'proveedores' : 'clientes',
      };
    case 'supplier_delete':
      return { text: `borró el proveedor ${label}`.trim(), module: 'proveedores' };
    case 'product':
      return { text: `${id ? 'editó' : 'creó'} el producto ${s(b.name) || ''}`.trim(), module: 'productos' };
    case 'products_bulk':
      return { text: 'editó varios productos a la vez', module: 'productos' };
    case 'stock': {
      const qty = Number(b.quantity) || 0;
      const name = await nameOf('products', s(b.product_id));
      return {
        text: `registró ${qty > 0 ? 'un ingreso' : 'una salida'} de stock de ${name || 'un producto'} (${qty > 0 ? '+' : ''}${qty})`,
        module: 'productos',
      };
    }
    case 'stock_update':
      return { text: `editó un movimiento de stock de ${(await movementProduct(id)) || 'un producto'}`, module: 'productos' };
    case 'stock_delete':
      return { text: `borró un movimiento de stock de ${label || 'un producto'}`, module: 'productos' };
    case 'task': {
      const description = short(s(b.description));
      if (!id) return { text: `creó la tarea «${description}»`, module: 'tareas' };
      const done = Number(b.done) ? 1 : 0;
      if (before && 'done' in before && before.done !== done)
        return {
          text: `${done ? 'completó' : 'reabrió'} la tarea «${description}»`,
          module: 'tareas',
        };
      return { text: `editó la tarea «${description}»`, module: 'tareas' };
    }
    case 'task_delete':
      return { text: `borró la tarea «${label}»`, module: 'tareas' };
    case 'voucher':
      return { text: `${id ? 'editó' : 'creó'} el voucher ${s(b.code)}`, module: 'vouchers' };
    case 'voucher_batch': {
      const codes = Array.isArray(created.codes) ? created.codes.length : Number(b.count) || 0;
      return { text: `creó ${codes} vouchers del evento ${s(b.event)}`, module: 'vouchers' };
    }
    case 'voucher_event':
      return {
        text:
          b.expires_on !== undefined
            ? `cambió el vencimiento del evento ${s(b.event)}`
            : `${Number(b.archived) ? 'archivó' : 'desarchivó'} el evento ${s(b.event)}`,
        module: 'vouchers',
      };
    case 'voucher_delete':
      return { text: `borró el voucher ${label}`.trim(), module: 'vouchers' };
    case 'expense':
    case 'month_expense':
      return { text: 'cargó un gasto', module: 'dashboard' };
    case 'cashout':
      return { text: 'registró un cashout', module: 'dashboard' };
    case 'account_entry':
      return { text: `${id ? 'editó' : 'cargó'} un movimiento de caja`, module: 'dashboard' };
    case 'currency':
      return { text: `cambió la moneda a ${s(b.currency)}`, module: 'dashboard' };
    case 'price_list':
      return { text: `${id ? 'editó' : 'creó'} la lista de precios ${s(b.name)}`.trim(), module: 'clientes' };
    case 'category':
      return { text: 'editó las categorías de productos', module: 'productos' };
    case 'partner':
    case 'partner_shares':
      return { text: 'editó los socios', module: 'dashboard' };
    default:
      // Accesos y contraseñas no se anuncian.
      return null;
  }
}

export async function recordActivity(
  actor: { id: string; name: string },
  b: Record<string, unknown>,
  result: unknown,
  before: Before,
) {
  try {
    const described = await describeActivity(b, result, before);
    if (!described) return;
    await ensureActivity();
    const now = new Date();
    const oldest = new Date(now.getTime() - KEEP_DAYS * 86400000).toISOString();
    await db().batch([
      stmt(
        'INSERT INTO activity(id,actor_id,actor_name,action,text,module,order_id,created_at) VALUES(?,?,?,?,?,?,?,?)',
        crypto.randomUUID(),
        actor.id,
        actor.name,
        String(b.action),
        short(described.text, 200),
        described.module,
        described.order_id || '',
        now.toISOString(),
      ),
      stmt('DELETE FROM activity WHERE created_at<?', oldest),
    ]);
  } catch (error) {
    // La notificación nunca hace fallar el cambio que ya se guardó.
    console.error('[activity]', error);
  }
}

/** Lo último, más nuevo primero. Con `after` sólo lo posterior. */
export async function listActivity(after = '', limit = 40) {
  await ensureActivity();
  const rows = after
    ? await stmt(
        'SELECT * FROM activity WHERE created_at>? ORDER BY created_at DESC LIMIT ?',
        after,
        limit,
      ).all()
    : await stmt('SELECT * FROM activity ORDER BY created_at DESC LIMIT ?', limit).all();
  return rows.results.map((row) => {
    const v = obj(row);
    return {
      id: s(v.id),
      actor_id: s(v.actor_id),
      actor_name: s(v.actor_name),
      action: s(v.action),
      text: s(v.text),
      module: s(v.module),
      order_id: s(v.order_id),
      created_at: s(v.created_at),
    } satisfies Activity;
  });
}
