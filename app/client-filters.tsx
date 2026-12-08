'use client';
/** Botón "Filtrar" de la lista de clientes y su diálogo. */
import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  EMPTY_CLIENT_FILTER,
  activeFilterCount,
  distinctValues,
  type ClientFilter,
  type ConSin,
} from '@/lib/client-filter';
import type { Contact, Data } from '@/lib/types';
import { Field, Pick } from './ui';

const VAT = [
  'Consumidor final',
  'Responsable inscripto',
  'Monotributista',
  'Exento',
  'No informado',
];

function conSinOptions(con: string, sin: string) {
  return [
    { value: '', label: 'Indistinto' },
    { value: 'con', label: con },
    { value: 'sin', label: sin },
  ];
}

export function ClientFilters({
  value,
  onChange,
  customers,
  categories,
  resultCount,
}: {
  value: ClientFilter;
  onChange: (next: ClientFilter) => void;
  /** Todos los clientes, para armar las opciones de país y club. */
  customers: Contact[];
  categories: Data['categories'];
  resultCount: number;
}) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(value);
  const set = (patch: Partial<ClientFilter>) => onChange({ ...value, ...patch });
  const any = (label: string) => [{ value: '', label }];
  const countries = distinctValues(customers, (c) => c.country);
  const clubs = distinctValues(customers, (c) => c.club);
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));

  return (
    <>
      <button
        type="button"
        className={`secondary ${count ? 'selected' : ''}`}
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal size={16} />
        {count ? `Filtrar · ${count}` : 'Filtrar'}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="crm-dialog crm-dialog-movement max-[767px]:top-0 max-[767px]:left-0 max-[767px]:right-0 max-[767px]:bottom-0 max-[767px]:translate-x-0 max-[767px]:translate-y-0 max-[767px]:w-full max-[767px]:max-w-none max-[767px]:h-dvh max-[767px]:max-h-dvh max-[767px]:rounded-none max-[767px]:animate-none">
          <DialogHeader>
            <DialogTitle>Filtrar clientes</DialogTitle>
            <DialogDescription>
              Por los datos de la ficha y lo que compró cada cliente. Una compra
              es un pedido que no es cotización.
            </DialogDescription>
          </DialogHeader>
          <div className="cashout-form">
            <div className="form-grid">
              <Field label="País">
                <Pick
                  label="País"
                  value={value.country || '__all__'}
                  onChange={(v) => set({ country: v === '__all__' ? '' : v })}
                  options={[
                    { value: '__all__', label: 'Todos' },
                    ...countries.map((c) => ({ value: c, label: c })),
                  ]}
                />
              </Field>
              <Field label="Club">
                <Pick
                  label="Club"
                  value={value.club || '__all__'}
                  onChange={(v) => set({ club: v === '__all__' ? '' : v })}
                  options={[
                    { value: '__all__', label: 'Todos' },
                    ...clubs.map((c) => ({ value: c, label: c })),
                  ]}
                />
              </Field>
              <Field label="Condición frente al IVA">
                <Pick
                  label="Condición IVA"
                  value={value.vat || '__all__'}
                  onChange={(v) => set({ vat: v === '__all__' ? '' : v })}
                  options={[
                    { value: '__all__', label: 'Todas' },
                    ...VAT.map((v) => ({ value: v, label: v })),
                  ]}
                />
              </Field>
              <Field label="CUIT / CUIL">
                <Pick
                  label="CUIT"
                  value={value.taxId || '__all__'}
                  onChange={(v) => set({ taxId: (v === '__all__' ? '' : v) as ConSin })}
                  options={conSinOptions('Con CUIT', 'Sin CUIT').map((o) => ({
                    ...o,
                    value: o.value || '__all__',
                  }))}
                />
              </Field>
              {(
                [
                  ['email', 'Email', 'Con email', 'Sin email'],
                  ['phone', 'Teléfono', 'Con teléfono', 'Sin teléfono'],
                  ['address', 'Dirección', 'Con dirección', 'Sin dirección'],
                ] as const
              ).map(([key, label, con, sin]) => (
                <Field key={key} label={label}>
                  <Pick
                    label={label}
                    value={value[key] || '__all__'}
                    onChange={(v) => set({ [key]: (v === '__all__' ? '' : v) as ConSin })}
                    options={conSinOptions(con, sin).map((o) => ({
                      ...o,
                      value: o.value || '__all__',
                    }))}
                  />
                </Field>
              ))}
              <Field label="Compras">
                <Pick
                  label="Compras"
                  value={value.compras || '__all__'}
                  onChange={(v) => set({ compras: (v === '__all__' ? '' : v) as ConSin })}
                  options={conSinOptions('Compró alguna vez', 'Nunca compró').map((o) => ({
                    ...o,
                    value: o.value || '__all__',
                  }))}
                />
              </Field>
              <Field label="Compró">
                <Pick
                  label="Compró"
                  value={value.compro || '__all__'}
                  onChange={(v) => set({ compro: v === '__all__' ? '' : v })}
                  options={[...any('Cualquier categoría'), ...categoryOptions].map((o) => ({
                    ...o,
                    value: o.value || '__all__',
                  }))}
                />
              </Field>
              <Field label="Nunca compró">
                <Pick
                  label="Nunca compró"
                  value={value.noCompro || '__all__'}
                  onChange={(v) => set({ noCompro: v === '__all__' ? '' : v })}
                  options={[...any('Indistinto'), ...categoryOptions].map((o) => ({
                    ...o,
                    value: o.value || '__all__',
                  }))}
                />
              </Field>
              <Field label="Última compra">
                <Pick
                  label="Última compra"
                  value={value.ultima || '__all__'}
                  onChange={(v) =>
                    set({ ultima: (v === '__all__' ? '' : v) as ClientFilter['ultima'] })
                  }
                  options={[
                    { value: '__all__', label: 'Cuando sea' },
                    { value: '3', label: 'En los últimos 3 meses' },
                    { value: '6', label: 'En los últimos 6 meses' },
                    { value: '12', label: 'En el último año' },
                    { value: 'mas12', label: 'Hace más de un año' },
                  ]}
                />
              </Field>
            </div>
            <div className="form-footer">
              <button
                type="button"
                className="secondary"
                disabled={!count}
                onClick={() => onChange(EMPTY_CLIENT_FILTER)}
              >
                Limpiar filtros
              </button>
              <button type="button" className="primary" onClick={() => setOpen(false)}>
                Ver {resultCount} {resultCount === 1 ? 'cliente' : 'clientes'}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
