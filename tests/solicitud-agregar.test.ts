import assert from 'node:assert/strict';
import test from 'node:test';

import {
  appendSolicitudNotes,
  ordersForSolicitud,
  solicitudCustomerId,
} from '../lib/solicitud-agregar.ts';
import type { OrderPrefill } from '../lib/solicitud.ts';

const prefill = (patch: Partial<OrderPrefill> = {}) =>
  ({
    solicitud_id: 's',
    customer_id: '',
    customer: { name: 'X', phone: '', email: 'Ana@Mail.com ', address: '', country: '', club: '', notes: '' },
    notes: '',
    items: [],
    avisos: [],
    ...patch,
  }) as OrderPrefill;

const contacts = [
  { id: 'ana', kind: 'customer', email: 'ana@mail.com', deleted: 0 },
  { id: 'prov', kind: 'supplier', email: 'otro@mail.com', deleted: 0 },
] as never;

test('el cliente sale del id o, si no, del email', () => {
  assert.equal(solicitudCustomerId(prefill({ customer_id: 'z' }), contacts), 'z');
  assert.equal(solicitudCustomerId(prefill(), contacts), 'ana');
  assert.equal(
    solicitudCustomerId(prefill({ customer: { ...prefill().customer, email: '' } }), contacts),
    '',
  );
});

test('pedidos ofrecidos: sin cerrados, entregados, archivados ni borrados; primero los del cliente', () => {
  const o = (id: string, customer_id: string, date: string, patch = {}) =>
    ({ id, number: id, customer_id, date, status: 'nuevo', archived: 0, deleted: 0, ...patch }) as never;
  const list = ordersForSolicitud(
    [
      o('1', 'otro', '2026-12-01'),
      o('2', 'ana', '2026-10-01'),
      o('3', 'otro', '2026-12-05', { status: 'cerrado' }),
      o('4', 'otro', '2026-12-06', { status: 'entregado' }),
      o('5', 'otro', '2026-12-07', { archived: 1 }),
      o('6', 'ana', '2026-11-01', { status: 'cotización' }),
      o('7', 'otro', '2026-12-03'),
    ],
    'ana',
  );
  assert.deepEqual(
    list.map((x: { id: string }) => x.id),
    ['6', '2', '7', '1'],
  );
});

test('las notas se suman una sola vez', () => {
  assert.equal(appendSolicitudNotes('', 'hola'), 'hola');
  assert.equal(appendSolicitudNotes('previo', 'hola'), 'previo\n\nhola');
  assert.equal(appendSolicitudNotes('previo\n\nhola', 'hola'), 'previo\n\nhola');
  assert.equal(appendSolicitudNotes('previo', '  '), 'previo');
});
