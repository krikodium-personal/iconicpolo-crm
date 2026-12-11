'use client';
import { useState } from 'react';
import { Package, Plus, Settings2 } from 'lucide-react';
import {
  BOTA_BASE_MODELO,
  BOTA_MODELOS,
  KIND_TITLES,
  PRICED_GROUPS,
  REFERENCE_PHOTO_GROUPS,
  botaModeloPriceId,
  RODILLERA_BASE_COMBO,
  RODILLERA_COMBOS,
  rodilleraComboPriceId,
  configuredKindOf,
  configuredProductOf,
  referencePhotoIds,
  type ConfiguredKind,
  type ConfiguredPricing,
} from '@/lib/configure';
import { decimal, formatMoney, parseDecimal, percent } from '@/lib/money';
import type { Data, Product } from '@/lib/types';
import { ErrorBox, Field, Photos } from './ui';
import type { Save } from './forms';

function moneyField(value: string) {
  return value.trim() ? parseDecimal(value) : 0;
}

function splitModelo(kind: ConfiguredKind | null) {
  if (kind === 'rodillera') {
    return {
      baseId: RODILLERA_BASE_COMBO,
      extraIds: RODILLERA_COMBOS.map((combo) => combo.id).filter(
        (id) => id !== RODILLERA_BASE_COMBO,
      ),
    };
  }
  if (kind === 'casco') {
    return { baseId: 'modelo_standard', extraIds: ['modelo_h1'] };
  }
  if (kind === 'bota') {
    return {
      baseId: botaModeloPriceId(BOTA_BASE_MODELO),
      extraIds: BOTA_MODELOS.filter((modelo) => modelo.id !== BOTA_BASE_MODELO).map(
        (modelo) => botaModeloPriceId(modelo.id),
      ),
    };
  }
  return null;
}

function OptionPhoto({
  value,
  onChange,
  onError,
  onBusy,
}: {
  value: string;
  onChange: (url: string) => void;
  onError: (message: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  return (
    <div className="option-photo">
      <Photos
        value={value ? [value] : []}
        max={1}
        onChange={(photos) => onChange(photos[0] || '')}
        onError={onError}
        onBusy={onBusy}
      />
    </div>
  );
}

export function TypeCards({
  data,
  onOpen,
  onStock,
  onViewStock,
  onPick,
  match = '',
}: {
  data: Data;
  onOpen?: (product: Product) => void;
  onStock?: (product: Product) => void;
  onViewStock?: (product: Product) => void;
  onPick?: (product: Product) => void;
  match?: string;
}) {
  return (
    <div className="type-card-grid">
      {(['montura', 'casco', 'rodillera', 'bota', 'taco'] as ConfiguredKind[]).map((kind) => {
        const product = configuredProductOf(data.products, kind);
        if (!product) return null;
        const hay = `${KIND_TITLES[kind]} ${kind} ${product.name}`.toLowerCase();
        if (match.trim() && !hay.includes(match.trim().toLowerCase()))
          return null;
        const pending =
          product.attributes.Costo === 'Pendiente de definir' ||
          product.attributes['Precio de lista'] === 'Pendiente de definir';
        const extras = product.pricing?.extras || {};
        // Doble velcro como referencia: los otros cierres cambian el precio.
        const premium = extras[rodilleraComboPriceId('premium', 'doble_velcro')];
        const premiumBota = extras[rodilleraComboPriceId('premium_bota', 'doble_velcro')];
        const h1 = extras.modelo_h1;
        const botaExtras = BOTA_MODELOS.filter(
          (modelo) => modelo.id !== BOTA_BASE_MODELO,
        ).map((modelo) => extras[botaModeloPriceId(modelo.id)]);
        const botaShort = {
          standard_doble_cuero: 'Clásica DC',
          standard_triple_cuero: 'Clásica TC',
          polo_argentino_doble_cuero: 'Premium DC',
          polo_argentino_triple_cuero: 'Premium TC',
          texanas: 'Texanas',
        } as const;
        const copy = (
          <div className="type-card-copy">
            <strong>{KIND_TITLES[kind]}</strong>
            <p>
              {pending
                ? 'Falta definir el precio base y las variantes.'
                : kind === 'rodillera' && premium
                  ? `Doble velcro: Standard ${formatMoney(product.price, data.currency)} · Premium ${formatMoney(product.price + premium.price, data.currency)}${premiumBota ? ` · Cuero de bota ${formatMoney(product.price + premiumBota.price, data.currency)}` : ''}`
                  : kind === 'casco' && h1
                    ? `Standard ${formatMoney(product.price, data.currency)} · ICONIX ${formatMoney(product.price + h1.price, data.currency)}`
                    : kind === 'bota' && botaExtras.some(Boolean)
                      ? BOTA_MODELOS.map((modelo) => {
                          const extra =
                            modelo.id === BOTA_BASE_MODELO
                              ? null
                              : extras[botaModeloPriceId(modelo.id)];
                          return `${botaShort[modelo.id]} ${formatMoney(product.price + (extra?.price || 0), data.currency)}`;
                        }).join(' · ')
                      : `${formatMoney(product.price, data.currency)} lista`}
            </p>
          </div>
        );
        if (onPick) {
          return (
            <article key={kind} className="type-card">
              {copy}
              <div className="type-card-actions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => onPick(product)}
                >
                  Agregar y personalizar
                </button>
                {onViewStock ? (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => onViewStock(product)}
                  >
                    <Package size={16} />
                    Ver stock ({product.stock})
                  </button>
                ) : null}
              </div>
            </article>
          );
        }
        return (
          <article key={kind} className="type-card">
            {copy}
            <div className="type-card-actions">
              <button
                type="button"
                className="primary"
                onClick={() => onOpen?.(product)}
              >
                <Settings2 size={16} />
                Configurar
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => onStock?.(product)}
              >
                <Plus size={16} />
                Agregar stock
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => onViewStock?.(product)}
              >
                <Package size={16} />
                Ver stock ({product.stock})
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function TypeConfigForm({
  record,
  data,
  save,
  onStock,
}: {
  record: Product;
  data: Data;
  save: Save;
  onStock: () => void;
}) {
  const kind = configuredKindOf(record);
  const split = splitModelo(kind);
  const photoIds = kind ? referencePhotoIds(kind) : new Set<string>();
  const priceLists = (data.price_lists || []).filter((list) => !list.archived);
  const [f, set] = useState({
    cost: record.cost ? decimal(record.cost) : '',
    price: record.price ? decimal(record.price) : '',
    list_prices: Object.fromEntries(
      priceLists.map((list) => [
        list.id,
        record.list_prices?.[list.id] != null
          ? decimal(record.list_prices[list.id]!)
          : '',
      ]),
    ) as Record<string, string>,
    photos: record.pricing?.photos || {},
    extras: Object.fromEntries(
      (kind ? PRICED_GROUPS[kind] : []).flatMap((group) =>
        group.options.map((option) => {
          if (split && option.id === split.baseId) {
            return [
              option.id,
              {
                cost: record.cost ? decimal(record.cost) : '',
                price: record.price ? decimal(record.price) : '',
              },
            ];
          }
          if (split && split.extraIds.includes(option.id)) {
            const extra = record.pricing?.extras[option.id];
            return [
              option.id,
              {
                cost: extra ? decimal(record.cost + extra.cost) : '',
                price: extra ? decimal(record.price + extra.price) : '',
              },
            ];
          }
          const extra = record.pricing?.extras[option.id];
          return [
            option.id,
            {
              cost: extra ? decimal(extra.cost) : '',
              price: extra ? decimal(extra.price) : '',
            },
          ];
        }),
      ),
    ) as Record<string, { cost: string; price: string }>,
  });
  const [error, E] = useState('');
  const [busy, B] = useState(false);
  const [uploading, U] = useState(false);
  if (!kind) return <p className="hint">Este producto no es configurable.</p>;
  const setPhoto = (id: string, url: string) =>
    set({
      ...f,
      photos: url
        ? { ...f.photos, [id]: url }
        : Object.fromEntries(
            Object.entries(f.photos).filter(([key]) => key !== id),
          ),
    });
  const photoField = (id: string) =>
    photoIds.has(id) ? (
      <OptionPhoto
        value={f.photos[id] || ''}
        onChange={(url) => setPhoto(id, url)}
        onError={E}
        onBusy={U}
      />
    ) : null;
  const priceInput = (
    id: string,
    field: 'cost' | 'price',
    label: string,
    className?: string,
  ) => (
    <label className={className}>
      {label}
      <input
        required
        inputMode="decimal"
        placeholder="0.00"
        value={f.extras[id]?.[field] || ''}
        onChange={(e) =>
          set({
            ...f,
            extras: {
              ...f.extras,
              [id]: { ...f.extras[id], [field]: e.target.value },
            },
          })
        }
      />
    </label>
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        B(true);
        try {
          let cost = f.cost.trim() ? parseDecimal(f.cost) : 0;
          let price = f.price.trim() ? parseDecimal(f.price) : 0;
          const listPrices: Record<string, number> = {};
          for (const list of priceLists) {
            const raw = f.list_prices[list.id]?.trim();
            if (raw) listPrices[list.id] = parseDecimal(raw);
          }
          const extras = Object.fromEntries(
            Object.entries(f.extras).map(([id, extra]) => [
              id,
              {
                cost: moneyField(extra.cost),
                price: moneyField(extra.price),
              },
            ]),
          );
          if (split) {
            const baseCost = moneyField(f.extras[split.baseId]?.cost);
            const basePrice = moneyField(f.extras[split.baseId]?.price);
            cost = baseCost;
            price = basePrice;
            delete extras[split.baseId];
            for (const extraId of split.extraIds) {
              extras[extraId] = {
                cost: Math.max(
                  0,
                  moneyField(f.extras[extraId]?.cost) - baseCost,
                ),
                price: Math.max(
                  0,
                  moneyField(f.extras[extraId]?.price) - basePrice,
                ),
              };
            }
          }
          const pricing: ConfiguredPricing = { extras, photos: f.photos };
          await save({
            action: 'product',
            id: record.id,
            version: record.version,
            name: record.name,
            sku: record.sku,
            category: record.category,
            supplier_id: record.supplier_id,
            photos: [],
            options: [],
            cost,
            price,
            list_prices: listPrices,
            ff_discount: 0,
            ff_price: null,
            promo_kind: 'none',
            promo_value: 0,
            attributes: (() => {
              const attrs = { ...record.attributes };
              if (cost) delete attrs.Costo;
              else attrs.Costo = 'Pendiente de definir';
              delete attrs['Precio de lista'];
              return attrs;
            })(),
            pricing,
          });
        } catch (err) {
          E((err as Error).message);
        } finally {
          B(false);
        }
      }}
    >
      <ErrorBox message={error} />
      <p className="hint">
        {kind === 'rodillera'
          ? 'Cada combinación de modelo y cierre tiene su propio costo y precio de lista. Premium cuero standard: 1,4/1,6 mm, curtido vegetal. Premium cuero de bota: 1,8/2,0 mm, curtido al cromo. Iniciales y bordado se suman a ese valor.'
          : kind === 'casco'
            ? 'ICONIX y Standard sin homologar tienen su propio costo y precio de lista. El resto de las variantes se suma a ese valor.'
            : kind === 'bota'
              ? 'Cada modelo de bota tiene su costo y precio de lista por talle estándar. Hacerla a medida y el resto de los adicionales se suman a ese valor.'
              : kind === 'taco'
                ? 'El precio base es el del taco estándar en madera natural. Flex, peso y grip son a elección del cliente: cada uno suma un único recargo si lo elige, sea cual sea el valor. La pintura se cobra una sola vez si alguna zona va en un color que no sea Natural, y las iniciales aparte. Con 0, el sitio ofrece la opción sin mostrar recargo.'
              : 'Estos precios se usan en cada pedido. Las variantes se suman al precio base; dejá 0 si esa opción no cambia el valor.'}
      </p>
      <section className="form-section">
        <h3>Opción base · {data.currency}</h3>
        {split ? (
          <div className="price-variant-list">
            {PRICED_GROUPS[kind]
              .find((group) => group.id === 'modelo')
              ?.options.map((option) => (
                <div
                  key={option.id}
                  className={`price-variant-row${photoIds.has(option.id) ? ' has-photo' : ''}`}
                >
                  <span>{option.label}</span>
                  {priceInput(option.id, 'cost', 'Costo *')}
                  {priceInput(option.id, 'price', 'Precio lista *')}
                  {photoField(option.id)}
                </div>
              ))}
          </div>
        ) : (
          <div className="form-grid">
            <Field
              label="Costo base *"
              pending={!f.cost || f.cost === '0' || f.cost === '0.00'}
            >
              <input
                required
                inputMode="decimal"
                value={f.cost}
                onChange={(e) => set({ ...f, cost: e.target.value })}
              />
            </Field>
            <Field
              label="Precio lista base *"
              pending={!f.price || f.price === '0' || f.price === '0.00'}
            >
              <input
                required
                inputMode="decimal"
                value={f.price}
                onChange={(e) => set({ ...f, price: e.target.value })}
              />
            </Field>
          </div>
        )}
        {priceLists.length ? (
          <div className="form-grid" style={{ marginTop: 14 }}>
            {priceLists.map((list) => (
              <Field key={list.id} label={`Precio exacto · ${list.name}`}>
                <input
                  inputMode="decimal"
                  placeholder={`Opcional · ${percent(list.discount)}% dto.`}
                  value={f.list_prices[list.id] || ''}
                  onChange={(e) =>
                    set({
                      ...f,
                      list_prices: {
                        ...f.list_prices,
                        [list.id]: e.target.value,
                      },
                    })
                  }
                />
              </Field>
            ))}
          </div>
        ) : (
          <p className="hint" style={{ marginTop: 14 }}>
            Agregá listas de precios en Configuración para fijar precios exactos
            por lista.
          </p>
        )}
      </section>
      {PRICED_GROUPS[kind]
        .filter(
          (group) => !(split && (group.id === 'modelo' || group.id === 'talle')),
        )
        .map((group) => (
        <section key={group.id} className="form-section">
          <h3>{group.label}</h3>
          <div className="price-variant-list">
            {group.options.map((option) => (
              <div
                key={option.id}
                className={`price-variant-row${photoIds.has(option.id) ? ' has-photo' : ''}`}
              >
                <span>{option.label}</span>
                <label>
                  Costo extra
                  <input
                    inputMode="decimal"
                    placeholder="0.00"
                    value={f.extras[option.id]?.cost || ''}
                    onChange={(e) =>
                      set({
                        ...f,
                        extras: {
                          ...f.extras,
                          [option.id]: {
                            ...f.extras[option.id],
                            cost: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </label>
                <label>
                  Precio extra
                  <input
                    inputMode="decimal"
                    placeholder="0.00"
                    value={f.extras[option.id]?.price || ''}
                    onChange={(e) =>
                      set({
                        ...f,
                        extras: {
                          ...f.extras,
                          [option.id]: {
                            ...f.extras[option.id],
                            price: e.target.value,
                          },
                        },
                      })
                    }
                    />
                </label>
                {photoField(option.id)}
              </div>
            ))}
          </div>
        </section>
      ))}
      {REFERENCE_PHOTO_GROUPS[kind]
        .filter(
          (group) => !PRICED_GROUPS[kind].some((item) => item.id === group.id),
        )
        .map((group) => (
          <section key={`foto-${group.id}`} className="form-section">
            <h3>Fotos de referencia · {group.label}</h3>
            <div className="price-variant-list">
              {group.options.map((option) => (
                <div
                  key={option.id}
                  className="price-variant-row has-photo photo-only"
                >
                  <span>{option.label}</span>
                  {photoField(option.id)}
                </div>
              ))}
            </div>
          </section>
        ))}
      <div className="form-footer">
        <button type="button" className="secondary" onClick={onStock}>
          Registrar stock
        </button>
        <button className="primary" disabled={busy || uploading}>
          {busy ? 'Guardando…' : 'Guardar precios'}
        </button>
      </div>
    </form>
  );
}
