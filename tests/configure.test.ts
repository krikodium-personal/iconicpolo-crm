import assert from 'node:assert/strict';
import test from 'node:test';

import {
  configLabels,
  defaultBota,
  defaultCasco,
  defaultMontura,
  defaultRodillera,
  extraCharges,
  extraTotals,
  adjustedConfiguredPrices,
  parseBota,
  parseCasco,
  parseMontura,
  parsePricing,
  parseRodillera,
  selectedReferenceIds,
  reservedHolds,
  stockAvailability,
  allocateStockLoads,
  stockLoadBalances,
  stockLoadIdsOf,
  stockLoadRows,
  findStockLoad,
  stockByConfig,
  stockKey,
  summarizeConfig,
  configDesignPhoto,
  configDesignPhotos,
  changeCascoMaterial,
  cascoPrintUrl,
  cascoCanEnableKind,
  cascoFreeSlots,
  cascoKindAtSlot,
  firstCascoColor,
  isNewCascoConfig,
  BOTA_COLORS,
  BOTA_MODELOS,
  botaCalidadOf,
  botaCueroOf,
  botaModeloOf,
  CASCO_DISENO_MAX,
  CASCO_PALETTE_IDS,
  CASCO_SLOT_FULL_MESSAGE,
  INITIAL_COLORS,
  LEGACY_BODY_COLORS,
  LEATHER_HEX,
  MONTURA_COLORS,
  RODILLERA_COLORS,
  type CascoConfigV2,
} from '../lib/configure.ts';
import {
  CASCO_PALETA_BARBIJO,
  CASCO_PALETA_LOGO_HILO,
  CASCO_PALETA_OJALES,
  CASCO_PALETAS_TELA,
} from '../lib/casco-catalog.ts';

const LEGACY_CASCO = {
  modelo: 'h1' as const,
  vicera: 'lock' as const,
  tamano: '57',
  materialExterno: 'softshell' as const,
  colorCasco: 'negro',
  colorViceraArriba: 'negro',
  colorViceraAbajo: 'negro',
  colorBandaVicera: 'negro',
  colorTapones: 'negro',
  correaje: false,
  correajeColor: 'negro',
  iniciales: false,
  inicialesTexto: '',
  inicialesColor: 'negro',
  inicialesTipografia: 'trajan',
  inicialesUbicacion: 'derecha' as const,
  inicialesTamano: '16' as const,
  bandera: false,
  banderaUbicacion: 'derecha' as const,
  banderaPais: 'Argentina',
  logoIcUbicacion: 'derecha' as const,
  logoIcColorPersonalizado: false,
  logoIcColor: 'negro',
  logoPersonalizado: false,
  logoPersonalizadoPosicion: 'izquierda' as const,
  logoPersonalizadoTamano: 'mediano' as const,
  logoPersonalizadoImagen: '',
  disenoImagen: '',
  disenoImagenes: [] as string[],
};

function talle57() {
  return { cm: 57, pulgadas: '22 1/2', talleUS: '7' };
}

function validCasco(patch: Record<string, unknown> = {}) {
  return parseCasco({
    ...defaultCasco(),
    talle: talle57(),
    ...patch,
  });
}

test('montura defaults are valid and porta estribera starts off', () => {
  const config = parseMontura(defaultMontura());
  assert.equal(config.portaEstriberaIngles, false);
  assert.equal(config.iniciales, false);
  assert.match(stockKey('montura', config), /americana/);
});

test('montura gamuza is the same as descarne gamusado', () => {
  const fromGamuza = parseMontura({
    ...defaultMontura(),
    material: 'gamuza',
    materialAsiento: 'gamuza',
  });
  const fromDescarne = parseMontura({
    ...defaultMontura(),
    material: 'descarne',
    materialAsiento: 'descarne',
  });
  assert.equal(fromGamuza.material, 'descarne');
  assert.equal(fromGamuza.materialAsiento, 'descarne');
  assert.equal(
    stockKey('montura', fromGamuza),
    stockKey('montura', fromDescarne),
  );
  const labels = configLabels('montura', fromDescarne);
  assert.equal(labels.Material, 'Descarne gamusado');
  assert.equal(labels['Material asiento'], 'Descarne gamusado');
  const pricing = parsePricing({
    extras: {
      material_gamuza: { cost: 10, price: 20 },
      asiento_gamuza: { cost: 3, price: 4 },
    },
  });
  assert.deepEqual(pricing.extras.material_descarne, { cost: 10, price: 20 });
  assert.deepEqual(pricing.extras.asiento_descarne, { cost: 3, price: 4 });
  assert.equal(pricing.extras.material_gamuza, undefined);
  assert.equal(pricing.extras.asiento_gamuza, undefined);
});

test('montura initials require text', () => {
  assert.throws(
    () =>
      parseMontura({
        ...defaultMontura(),
        iniciales: true,
        inicialesTexto: '',
      }),
    /iniciales/i,
  );
});

test('casco argentina visor requires band color and lock does not', () => {
  const lock = parseCasco(LEGACY_CASCO);
  assert.equal(lock.vicera, 'lock');
  const argentina = parseCasco({
    ...LEGACY_CASCO,
    vicera: 'argentina',
    colorBandaVicera: 'rojo',
  });
  assert.equal(argentina.colorBandaVicera, 'rojo');
  const lockKey = stockKey('casco', lock);
  const argKey = stockKey('casco', argentina);
  assert.notEqual(lockKey, argKey);
  assert.equal(lockKey.includes('colorBandaVicera'), true);
});

test('new casco defaults to Argentina visera, Softshell, correaje and empty talle', () => {
  const draft = defaultCasco();
  assert.equal(isNewCascoConfig(draft), true);
  assert.equal(draft.version, 2);
  assert.equal(draft.visera, 'argentine');
  assert.equal(draft.material, 'softshell');
  assert.equal(draft.talle, '');
  assert.equal(draft.colores.top?.palette, 'softshell');
  assert.equal(draft.colores.peakBand?.nombre, draft.colores.top?.nombre);
  assert.ok(draft.colores.strap);
  assert.equal(draft.colores.strap?.palette, CASCO_PALETTE_IDS.barbijo);
  assert.throws(() => parseCasco(draft), /talle/i);
  const parsed = validCasco();
  assert.equal(isNewCascoConfig(parsed), true);
  assert.equal(parsed.talle.cm, 57);
  const labels = configLabels('casco', parsed);
  assert.equal(labels.Estilo, 'Argentina');
  assert.equal(labels.Material, 'Softshell');
  assert.equal(labels['Logo Iconic'], parsed.logoIconic.nombre);
  assert.equal(labels.Correaje, parsed.colores.strap?.nombre);
});

test('new casco english visera drops the peak band', () => {
  const argentina = validCasco();
  assert.ok(argentina.colores.peakBand);
  const english = validCasco({ visera: 'english', colores: {
    ...argentina.colores,
    peakBand: undefined,
  } });
  assert.equal(english.visera, 'english');
  assert.equal(english.colores.peakBand, undefined);
  assert.notEqual(stockKey('casco', argentina), stockKey('casco', english));
});

test('casco design reference images are optional, multiple, and ignored by stock', () => {
  const base = validCasco();
  assert.deepEqual(base.disenoImagenes, []);
  assert.equal(base.disenoImagen, '');
  assert.equal(configDesignPhoto('casco', base), undefined);
  assert.deepEqual(configDesignPhotos('casco', base), []);
  const legacy = validCasco({
    disenoImagen: '/api/images/abc123',
  });
  assert.deepEqual(legacy.disenoImagenes, ['/api/images/abc123']);
  assert.equal(legacy.disenoImagen, '/api/images/abc123');
  assert.equal(configDesignPhoto('casco', legacy), '/api/images/abc123');
  const many = validCasco({
    disenoImagenes: ['/api/images/abc123', '/api/images/def456'],
  });
  assert.deepEqual(many.disenoImagenes, [
    '/api/images/abc123',
    '/api/images/def456',
  ]);
  assert.equal(many.disenoImagen, '/api/images/abc123');
  assert.deepEqual(configDesignPhotos('casco', many), many.disenoImagenes);
  assert.equal(stockKey('casco', base), stockKey('casco', legacy));
  assert.equal(stockKey('casco', base), stockKey('casco', many));
  assert.equal(configLabels('casco', legacy).Diseño, 'Imagen adjunta');
  assert.equal(configLabels('casco', many).Diseño, '2 imágenes adjuntas');
  assert.equal(configLabels('casco', base).Diseño, undefined);
  assert.throws(
    () =>
      parseCasco({
        ...defaultCasco(),
        talle: talle57(),
        disenoImagen: 'https://example.com/x.png',
      }),
    /imagen/i,
  );
  assert.throws(
    () =>
      parseCasco({
        ...defaultCasco(),
        talle: talle57(),
        disenoImagenes: ['/api/images/abc123', 'https://example.com/x.png'],
      }),
    /imagen/i,
  );
  assert.throws(
    () =>
      parseCasco({
        ...defaultCasco(),
        talle: talle57(),
        disenoImagenes: Array.from(
          { length: CASCO_DISENO_MAX + 1 },
          (_, i) => `/api/images/${i.toString().padStart(8, '0')}`,
        ),
      }),
    /máximo/i,
  );
});

test('personalization extras do not change the stock key', () => {
  const base = parseMontura(defaultMontura());
  const withInitials = parseMontura({
    ...defaultMontura(),
    iniciales: true,
    inicialesTexto: 'IC',
    inicialesColor: 'dorado',
    inicialesTipografia: 'didot',
    personalizacionUbicacion: 'faldon',
  });
  assert.equal(stockKey('montura', base), stockKey('montura', withInitials));
  assert.equal(
    extraCharges('montura', withInitials).some((c) => c.id === 'iniciales'),
    true,
  );
});

test('montura logo xor initials and migrates old location', () => {
  assert.throws(
    () =>
      parseMontura({
        ...defaultMontura(),
        iniciales: true,
        inicialesTexto: 'IC',
        logoPersonalizado: true,
        logoPersonalizadoImagen: '/api/images/abc',
      }),
    /iniciales o logo/,
  );
  const migrated = parseMontura({
    ...defaultMontura(),
    iniciales: true,
    inicialesTexto: 'AB',
    inicialesUbicacion: 'atras',
  });
  assert.equal(migrated.personalizacionUbicacion, 'tapita');
  const withLogo = parseMontura({
    ...defaultMontura(),
    logoPersonalizado: true,
    logoPersonalizadoImagen: '/api/images/abc-123',
    personalizacionUbicacion: 'faldon',
    comentarios: 'Sin hebillas doradas',
  });
  assert.equal(withLogo.logoPersonalizado, true);
  assert.equal(withLogo.iniciales, false);
  assert.equal(
    extraCharges('montura', withLogo).some((c) => c.id === 'logoPersonalizado'),
    true,
  );
  assert.equal(
    configLabels('montura', withLogo)['Comentarios'],
    'Sin hebillas doradas',
  );
});

test('order prices use configured extras and stay pending until saved', () => {
  const config = parseMontura({
    ...defaultMontura(),
    tipo: 'bauti',
    portaEstriberaIngles: true,
  });
  const unset = extraTotals('montura', config);
  assert.equal(unset.pending, true);
  const pricing = parsePricing({
    extras: {
      tipo_americana: { cost: 0, price: 0 },
      tipo_bauti: { cost: 1000, price: 2000 },
      material_cuero_forrado: { cost: 0, price: 0 },
      asiento_cuero_forrado: { cost: 0, price: 0 },
      faldin: { cost: 0, price: 0 },
      portaEstribera: { cost: 500, price: 800 },
    },
  });
  const totals = extraTotals('montura', config, pricing);
  assert.equal(totals.pending, false);
  assert.equal(totals.price, 2800);
  assert.equal(totals.cost, 1500);
  const withPhoto = parsePricing({
    extras: pricing.extras,
    photos: {
      tipo_bauti: '/api/images/abc123',
      ignored: 'https://example.com/x.png',
    },
  });
  assert.equal(withPhoto.photos.tipo_bauti, '/api/images/abc123');
  assert.equal(withPhoto.photos.ignored, undefined);
  assert.deepEqual(selectedReferenceIds('montura', config), ['tipo_bauti']);
});

test('stock by config keeps only combinations with units', () => {
  const americana = stockKey('montura', defaultMontura());
  const bauti = stockKey(
    'montura',
    parseMontura({ ...defaultMontura(), tipo: 'bauti' }),
  );
  const rows = stockByConfig(
    [
      {
        product_id: 'm1',
        config_key: americana,
        quantity: 3,
        config: defaultMontura(),
      },
      {
        product_id: 'm1',
        config_key: americana,
        quantity: -1,
        config: defaultMontura(),
      },
      {
        product_id: 'm1',
        config_key: bauti,
        quantity: 1,
        config: { ...defaultMontura(), tipo: 'bauti' },
      },
      {
        product_id: 'other',
        config_key: americana,
        quantity: 8,
        config: defaultMontura(),
      },
    ],
    'm1',
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].quantity, 2);
  assert.equal(rows[0].key.startsWith(americana), true);
  assert.equal(rows[1].quantity, 1);
});

test('stock splits units between Ivan and Kriko', () => {
  const key = stockKey('montura', defaultMontura());
  const rows = stockByConfig(
    [
      {
        product_id: 'm1',
        config_key: key,
        location: 'ivan',
        quantity: 2,
        config: defaultMontura(),
      },
      {
        product_id: 'm1',
        config_key: key,
        location: 'kriko',
        quantity: 1,
        config: defaultMontura(),
      },
    ],
    'm1',
  );
  assert.equal(rows.length, 2);
  assert.equal(rows.find((row) => row.location === 'ivan')?.quantity, 2);
  assert.equal(rows.find((row) => row.location === 'kriko')?.quantity, 1);
});

test('reserved stock stays listed and only leftover units can be picked', () => {
  const key = stockKey('montura', defaultMontura());
  const rows = stockAvailability(
    [
      {
        product_id: 'm1',
        config_key: key,
        location: 'kriko',
        quantity: 2,
        config: defaultMontura(),
      },
    ],
    [
      {
        orderId: 'o1',
        orderNumber: 'IC-1',
        productId: 'm1',
        configKey: key,
        location: 'kriko',
        quantity: 1,
      },
    ],
    'm1',
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].quantity, 2);
  assert.equal(rows[0].reserved, 1);
  assert.equal(rows[0].available, 1);
  assert.equal(rows[0].reservations[0]?.orderNumber, 'IC-1');
});

test('stock lines split into loads, orders use the oldest load first', () => {
  const key = stockKey('montura', defaultMontura());
  const base = { product_id: 'm1', config_key: key, location: 'ivan', config: defaultMontura() };
  const moves = [
    { ...base, id: 'a', quantity: 2, supplier_id: 'gabriel', created_at: '2026-09-28T10:00' },
    { ...base, id: 'd', quantity: -2, order_id: 'o1', created_at: '2026-09-28T11:00' },
    { ...base, id: 'b', quantity: 1, supplier_id: 'martin', created_at: '2026-09-29T10:00' },
  ];
  const used = stockLoadRows(moves, [], 'm1');
  assert.equal(used.length, 1);
  assert.equal(used[0]?.movement_id, 'b');
  assert.equal(used[0]?.quantity, 1);
  assert.equal(used[0]?.supplier_id, 'martin');
  assert.equal(findStockLoad(used, `${key}\tivan`)?.movement_id, 'b');
  const returned = stockLoadRows(
    [...moves, { ...base, id: 'r', quantity: 2, order_id: 'o1', created_at: '2026-09-29T11:00' }],
    [{ orderId: 'o2', orderNumber: 'IC-2', productId: 'm1', configKey: key, location: 'ivan', quantity: 3 }],
    'm1',
  );
  assert.deepEqual(
    returned.map((row) => [row.movement_id, row.quantity, row.supplier_id, row.reserved]),
    [['a', 2, 'gabriel', 2], ['b', 1, 'martin', 1]],
  );
  assert.equal(findStockLoad(returned, `${key}\tivan\tb`)?.available, 0);
});

test('stock load ids normalize single and multi selection', () => {
  assert.deepEqual(stockLoadIdsOf({}), []);
  assert.deepEqual(stockLoadIdsOf({ stock_load_id: 'a' }), ['a']);
  assert.deepEqual(stockLoadIdsOf({ stock_load_ids: ['b', 'a', 'b'] }), [
    'b',
    'a',
  ]);
  assert.deepEqual(
    stockLoadIdsOf({ stock_load_id: 'x', stock_load_ids: ['a', 'b'] }),
    ['a', 'b'],
  );
});

test('allocate across selected loads in order until quantity is met', () => {
  const balances = new Map([
    ['old', 1],
    ['mid', 2],
    ['new', 1],
  ]);
  assert.deepEqual(allocateStockLoads(['old', 'mid', 'new'], balances, 4), [
    { loadId: 'old', quantity: 1 },
    { loadId: 'mid', quantity: 2 },
    { loadId: 'new', quantity: 1 },
  ]);
  assert.deepEqual(allocateStockLoads(['mid', 'new'], balances, 4), [
    { loadId: 'mid', quantity: 2 },
    { loadId: 'new', quantity: 1 },
  ]);
  assert.equal(
    allocateStockLoads(['old', 'mid'], balances, 4).reduce(
      (sum, part) => sum + part.quantity,
      0,
    ),
    3,
  );
});

test('multi-load holds reserve across the chosen loads', () => {
  const base = { product_id: 'e1', config_key: '', location: 'kriko', config: {} };
  const moves = [
    { ...base, id: 'a', quantity: 1, supplier_id: 's', created_at: '2026-09-01T10:00', location: 'ivan' },
    { ...base, id: 'b', quantity: 2, supplier_id: 's', created_at: '2026-09-02T10:00', location: 'ivan' },
    { ...base, id: 'c', quantity: 1, supplier_id: 's', created_at: '2026-09-03T10:00', location: 'kriko' },
  ];
  // Different locations → separate stock lines; pin hold to a+b on ivan.
  const ivanMoves = moves.filter((m) => m.location === 'ivan');
  const rows = stockLoadRows(
    ivanMoves,
    [
      {
        orderId: 'o1',
        orderNumber: 'IC-1',
        productId: 'e1',
        configKey: '',
        location: 'ivan',
        quantity: 3,
        loadIds: ['a', 'b'],
      },
    ],
    'e1',
  );
  assert.deepEqual(
    rows.map((row) => [row.movement_id, row.reserved, row.available]),
    [
      ['a', 1, 0],
      ['b', 2, 0],
    ],
  );
});

test('deliveries linked to a load are subtracted from that load', () => {
  const base = { product_id: 'e1', config_key: '', location: 'kriko', config: {} };
  const moves = [
    { ...base, id: 'martin', quantity: 6, supplier_id: 'martin', created_at: '2026-09-11T10:00' },
    { ...base, id: 'gabriel', quantity: 10, supplier_id: 'gabriel', created_at: '2026-10-01T10:00' },
    { ...base, id: 'entrega', quantity: -4, order_id: 'o1', source_movement_id: 'gabriel', created_at: '2026-10-02T10:00' },
    { ...base, id: 'vieja', quantity: -1, order_id: 'o0', created_at: '2026-09-20T10:00' },
  ];
  const balances = stockLoadBalances(moves, 'e1');
  assert.equal(balances.get('gabriel'), 6);
  assert.equal(balances.get('martin'), 5);
  const reopened = stockLoadBalances(
    [...moves, { ...base, id: 'vuelta', quantity: 4, order_id: 'o1', source_movement_id: 'gabriel', created_at: '2026-10-03T10:00' }],
    'e1',
  );
  assert.equal(reopened.get('gabriel'), 10);
  const rows = stockLoadRows(
    moves,
    [
      { orderId: 'o2', orderNumber: 'IC-2', productId: 'e1', configKey: '', location: 'kriko', quantity: 2, loadId: 'gabriel' },
      { orderId: 'o3', orderNumber: 'IC-3', productId: 'e1', configKey: '', location: 'kriko', quantity: 1 },
    ],
    'e1',
  );
  assert.deepEqual(
    rows.map((row) => [row.movement_id, row.quantity, row.reserved, row.available]),
    [['martin', 5, 1, 4], ['gabriel', 6, 2, 4]],
  );
  assert.equal(stockLoadBalances([...moves].map((m) => ({ ...m, quantity: m.id === 'gabriel' ? 0 : m.quantity })), 'e1').get('gabriel'), undefined);
});

test('a single reserved unit cannot be assigned to another order', () => {
  const key = stockKey('montura', defaultMontura());
  const rows = stockAvailability(
    [
      {
        product_id: 'm1',
        config_key: key,
        location: 'ivan',
        quantity: 1,
        config: defaultMontura(),
      },
    ],
    [
      {
        orderId: 'o1',
        orderNumber: 'IC-1',
        productId: 'm1',
        configKey: key,
        location: 'ivan',
        quantity: 1,
      },
    ],
    'm1',
  );
  assert.equal(rows[0].available, 0);
  assert.equal(rows[0].reserved, 1);
  assert.equal(rows[0].quantity, 1);
});

test('a reservation without location still locks that combination', () => {
  const key = stockKey('montura', defaultMontura());
  const rows = stockAvailability(
    [
      {
        product_id: 'm1',
        config_key: key,
        location: 'kriko',
        quantity: 1,
        config: defaultMontura(),
      },
    ],
    [
      {
        orderId: 'o1',
        orderNumber: 'IC-1',
        productId: 'm1',
        configKey: key,
        location: '',
        quantity: 1,
      },
    ],
    'm1',
  );
  assert.equal(rows[0].available, 0);
  assert.equal(rows[0].reservations[0]?.orderId, 'o1');
});

test('plain SKU orders reserve warehouse stock without from_stock', () => {
  const holds = reservedHolds(
    [
      {
        id: 'o1',
        number: 'IC-TOMY',
        archived: 0,
        status: 'nuevo',
        items: [
          {
            product_id: 'estribera',
            quantity: 4,
            selections: {
              options: [],
              attributes: {},
            },
          },
        ],
      },
    ],
    [{ id: 'estribera', category: 'accesorios', kind: 'sku' }],
  );
  assert.equal(holds.length, 1);
  assert.equal(holds[0]?.quantity, 4);
  assert.equal(holds[0]?.configKey, '');
  const rows = stockAvailability(
    [
      {
        product_id: 'estribera',
        config_key: '',
        location: 'kriko',
        quantity: 4,
        config: {},
      },
    ],
    holds,
    'estribera',
  );
  assert.equal(rows[0]?.reserved, 4);
  assert.equal(rows[0]?.available, 0);
  assert.equal(rows[0]?.reservations[0]?.orderNumber, 'IC-TOMY');
});

test('make-to-order plain SKUs do not reserve warehouse stock', () => {
  const holds = reservedHolds(
    [
      {
        id: 'o1',
        number: 'IC-MAKE',
        archived: 0,
        status: 'nuevo',
        items: [
          {
            product_id: 'estribera',
            quantity: 4,
            selections: {
              options: [],
              attributes: {},
              make_to_order: true,
            },
          },
        ],
      },
    ],
    [{ id: 'estribera', category: 'accesorios', kind: 'sku' }],
  );
  assert.equal(holds.length, 0);
});

test('delivered orders release the reservation and closed ones keep it', () => {
  const config = defaultMontura();
  const key = stockKey('montura', config);
  const item = {
    product_id: 'cfg-montura',
    quantity: 1,
    selections: {
      from_stock: true,
      config,
      location: 'kriko',
    },
  };
  const products = [
    { id: 'cfg-montura', category: 'monturas', kind: 'configured' },
  ];
  const open = reservedHolds(
    [
      {
        id: 'o1',
        number: 'IC-1',
        archived: 0,
        status: 'abierto',
        items: [item],
      },
    ],
    products,
  );
  const closed = reservedHolds(
    [
      {
        id: 'o1',
        number: 'IC-1',
        archived: 0,
        status: 'cerrado',
        items: [item],
      },
    ],
    products,
  );
  const delivered = reservedHolds(
    [
      {
        id: 'o1',
        number: 'IC-1',
        archived: 0,
        status: 'entregado',
        items: [item],
      },
    ],
    products,
  );
  assert.equal(open[0]?.configKey, key);
  assert.equal(open[0]?.quantity, 1);
  assert.equal(closed[0]?.quantity, 1);
  assert.equal(delivered.length, 0);
  assert.equal(
    reservedHolds(
      [
        {
          id: 'o1',
          number: 'IC-1',
          archived: 0,
          status: 'cotización',
          items: [item],
        },
      ],
      products,
    ).length,
    0,
  );
  assert.equal(
    reservedHolds(
      [
        {
          id: 'o1',
          number: 'IC-1',
          archived: 0,
          deleted: 1,
          status: 'abierto',
          items: [item],
        },
      ],
      products,
    ).length,
    0,
  );
});

test('montura labels list every selected option', () => {
  const labels = configLabels('montura', defaultMontura());
  assert.equal(labels.Material, 'Cuero forrado');
  assert.equal(labels.Color, 'Negro');
  assert.ok(labels.Tamaño);
  assert.equal(labels['Acabado asiento'], 'Liso');
  assert.equal(labels.Corte, 'Tapita');
});

test('montura stock summary hides default faldin and porta estribera', () => {
  const text = summarizeConfig('montura', {
    ...defaultMontura(),
    tipo: 'bauti',
    material: 'cuero_forrado',
    color: 'negro',
    tamano: '19',
    acabadoAsiento: 'liso',
    materialAsiento: 'descarne',
    corte: 'tapita',
  });
  assert.equal(
    text,
    'Montura Bauti cuero forrado negro 19 · asiento liso, descarne gamusado\nCorte: tapita',
  );
});

test('montura stock summary shows non-default faldin and porta estribera', () => {
  const text = summarizeConfig('montura', {
    ...defaultMontura(),
    faldin: false,
    portaEstriberaIngles: true,
  });
  assert.match(text, /Sin faldín/);
  assert.match(text, /Porta estribera inglés/);
  assert.doesNotMatch(text, /Faldín: /);
});

test('rodillera stock summary hides matching protector color', () => {
  const text = summarizeConfig('rodillera', {
    ...defaultRodillera(),
    modelo: 'premium',
    tipo: 'doble_velcro',
    color: 'chocolate',
    protectorCentroColor: 'chocolate',
    tamano: 'mediano',
  });
  assert.equal(
    text,
    'Rodillera premium cuero standard doble velcro chocolate.\nTamaño: mediana (27 cm)',
  );
});

test('rodillera stock summary shows a different protector color', () => {
  const text = summarizeConfig('rodillera', {
    ...defaultRodillera(),
    modelo: 'premium',
    tipo: 'doble_velcro',
    color: 'chocolate',
    protectorCentroColor: 'negro',
    tamano: 'mediano',
  });
  assert.equal(
    text,
    'Rodillera premium cuero standard doble velcro chocolate.\nTamaño: mediana (27 cm)\nProtector centro: negro',
  );
});

test('rodillera defaults are valid and extras start off', () => {
  const config = parseRodillera(defaultRodillera());
  assert.equal(config.tipo, 'doble_velcro');
  assert.equal(config.modelo, 'standard');
  assert.equal(config.color, 'negro');
  assert.equal(config.tamano, 'mediano');
  assert.equal(config.iniciales, false);
  assert.equal(config.bordado, false);
});

test('rodillera initials and embroidery require their details', () => {
  assert.throws(
    () =>
      parseRodillera({
        ...defaultRodillera(),
        iniciales: true,
        inicialesTexto: '',
      }),
    /iniciales/i,
  );
  assert.throws(
    () =>
      parseRodillera({
        ...defaultRodillera(),
        bordado: true,
        bordadoImagen: '',
      }),
    /imagen/i,
  );
});

test('rodillera personalization does not change the stock key', () => {
  const base = parseRodillera(defaultRodillera());
  const personalized = parseRodillera({
    ...defaultRodillera(),
    iniciales: true,
    inicialesTexto: 'IC',
    inicialesColor: 'dorado',
    inicialesTipografia: 'didot',
    inicialesUbicacion: 'izquierda',
    inicialesTamano: 'chica',
    bordado: true,
    bordadoImagen: '/api/images/abc123',
    bordadoTamano: 'grande',
    bordadoUbicacion: 'derecha',
  });
  assert.equal(stockKey('rodillera', base), stockKey('rodillera', personalized));
  assert.equal(
    extraCharges('rodillera', personalized).some((c) => c.id === 'iniciales'),
    true,
  );
  assert.equal(
    extraCharges('rodillera', personalized).some((c) => c.id === 'bordado'),
    true,
  );
});

test('configured line prices keep the saved amount and apply extras delta', () => {
  const previous = validCasco();
  const withInitials = validCasco({
    iniciales: {
      posicion: 'left_side',
      texto: 'MP',
      tamano: 'M',
      colorHilo: firstCascoColor(CASCO_PALETTE_IDS.logoHilo),
      tipografia: 'didot',
    },
  });
  const withPhoto = validCasco({
    disenoImagen: '/api/images/abc123',
  });
  const visera = validCasco({ visera: 'english' });
  const pricing = parsePricing({
    extras: {
      modelo_h1: { cost: 3000, price: 5000 },
      iniciales: { cost: 800, price: 2000 },
    },
  });
  const savedPrice = 10000;
  const savedCost = 4000;
  const same = adjustedConfiguredPrices(
    'casco',
    previous,
    previous,
    pricing,
    savedPrice,
    savedCost,
  );
  assert.equal(same.unit_price, savedPrice);
  assert.equal(same.unit_cost, savedCost);
  const added = adjustedConfiguredPrices(
    'casco',
    previous,
    withInitials,
    pricing,
    savedPrice,
    savedCost,
  );
  assert.equal(added.unit_price, 12000);
  assert.equal(added.unit_cost, 4800);
  const photo = adjustedConfiguredPrices(
    'casco',
    previous,
    withPhoto,
    pricing,
    savedPrice,
    savedCost,
  );
  assert.equal(photo.unit_price, savedPrice);
  assert.equal(photo.unit_cost, savedCost);
  const vis = adjustedConfiguredPrices(
    'casco',
    previous,
    visera,
    pricing,
    savedPrice,
    savedCost,
  );
  assert.equal(vis.unit_price, savedPrice);
  assert.equal(vis.unit_cost, savedCost);
  const removed = adjustedConfiguredPrices(
    'casco',
    withInitials,
    previous,
    pricing,
    12000,
    4800,
  );
  assert.equal(removed.unit_price, savedPrice);
  assert.equal(removed.unit_cost, savedCost);
  const broken = adjustedConfiguredPrices(
    'casco',
    { garbage: true },
    withInitials,
    pricing,
    savedPrice,
    savedCost,
  );
  assert.equal(broken.unit_price, savedPrice);
  assert.equal(broken.unit_cost, savedCost);
});

test('casco h1 adds its price over standard', () => {
  const standard = validCasco({
    modelo: 'standard',
  });
  const h1 = validCasco();
  const pricing = parsePricing({
    extras: {
      modelo_h1: { cost: 3000, price: 5000 },
    },
  });
  assert.equal(extraTotals('casco', standard, pricing).price, 0);
  assert.equal(extraTotals('casco', h1, pricing).price, 5000);
  assert.equal(extraTotals('casco', h1, pricing).cost, 3000);
});

test('rodillera premium adds its price over standard', () => {
  const standard = parseRodillera(defaultRodillera());
  const premium = parseRodillera({
    ...defaultRodillera(),
    modelo: 'premium',
  });
  const pricing = parsePricing({
    extras: {
      combo_premium_doble_velcro: { cost: 2000, price: 4000 },
    },
  });
  assert.equal(extraTotals('rodillera', standard, pricing).price, 0);
  assert.equal(extraTotals('rodillera', premium, pricing).price, 4000);
  assert.equal(extraTotals('rodillera', premium, pricing).cost, 2000);
});

test('rodillera: premium cuero de bota tiene su precio y el velcro simple sigue leyéndose', () => {
  const bota = parseRodillera({ ...defaultRodillera(), modelo: 'premium_bota', tipo: 'triple_velcro' });
  const pricing = parsePricing({
    extras: {
      combo_premium_doble_velcro: { cost: 5500, price: 7000 },
      combo_premium_bota_triple_velcro: { cost: 8000, price: 10000 },
    },
  });
  assert.equal(extraTotals('rodillera', bota, pricing).cost, 8000);
  assert.equal(extraTotals('rodillera', bota, pricing).price, 10000);
  const labels = configLabels('rodillera', bota);
  assert.equal(labels.Modelo, 'Premium cuero de bota');
  assert.equal(labels.Tipo, 'Triple velcro');
  // Registros viejos con «Velcro» simple siguen siendo válidos.
  const viejo = parseRodillera({ ...defaultRodillera(), tipo: 'velcro' });
  assert.equal(configLabels('rodillera', viejo).Tipo, 'Velcro');
});

test('rodillera labels list the selected options', () => {
  const labels = configLabels('rodillera', defaultRodillera());
  assert.equal(labels.Tipo, 'Doble velcro');
  assert.equal(labels.Modelo, 'Standard');
  assert.equal(labels.Color, 'Negro');
  assert.equal(labels.Tamaño, 'Mediana (27 cm)');
  assert.equal(labels['Protector centro'], 'Negro');
  const tabaco = configLabels(
    'rodillera',
    parseRodillera({
      ...defaultRodillera(),
      protectorCentroColor: 'tabaco',
    }),
  );
  assert.equal(tabaco['Protector centro'], 'Tabaco');
});

const botaMeasures = {
  altoCana: '42',
  largoPie: '27',
  contornoSuperior: '38',
  contornoMedio: '36',
  contornoTobillo: '24',
  contornoTalon: '32',
  contornoEmpeine: '26.5',
};

const customBota = () => ({
  ...defaultBota(),
  medidasMode: 'personalizadas' as const,
  talle: '' as const,
});

test('bota defaults to standard size and extras start off', () => {
  const config = parseBota(defaultBota());
  assert.equal(config.modelo, 'standard_doble_cuero');
  assert.equal(config.material, 'cuero_vaca');
  assert.equal(config.color, 'negro');
  assert.equal(config.acabado, 'brillante');
  assert.equal(config.medidasMode, 'talle');
  assert.equal(config.talle, '40');
  assert.equal(config.parche, false);
  assert.equal(config.iniciales, false);
  assert.throws(() => parseBota(customBota()), /número/i);
});

test('bota calidad and cuero map to the stored modelo', () => {
  assert.equal(botaModeloOf('clasica', 'doble'), 'standard_doble_cuero');
  assert.equal(botaModeloOf('clasica', 'triple'), 'standard_triple_cuero');
  assert.equal(botaModeloOf('premium', 'doble'), 'polo_argentino_doble_cuero');
  assert.equal(botaModeloOf('premium', 'triple'), 'polo_argentino_triple_cuero');
  assert.equal(botaModeloOf('texanas', 'triple'), 'texanas');
  for (const modelo of BOTA_MODELOS.map((item) => item.id)) {
    assert.equal(
      botaModeloOf(botaCalidadOf(modelo), botaCueroOf(modelo)),
      modelo,
    );
  }
});

test('bota can use generic size instead of custom measures', () => {
  assert.throws(
    () =>
      parseBota({
        ...defaultBota(),
        medidasMode: 'talle',
        talle: '',
      }),
    /talle/i,
  );
  const config = parseBota({
    ...defaultBota(),
    medidasMode: 'talle',
    talle: '42',
    medidas: botaMeasures,
  });
  assert.equal(config.medidasMode, 'talle');
  assert.equal(config.talle, '42');
  assert.equal(config.medidas.altoCana, '');
  assert.match(stockKey('bota', config), /"talle":"42"/);
  assert.doesNotMatch(stockKey('bota', config), /26\.5/);
  const labels = configLabels('bota', config);
  assert.equal(labels.Talle, '42');
  assert.equal(labels['1. Alto de caña'], undefined);
});

test('bota measures must be numbers and initials require text', () => {
  assert.throws(
    () =>
      parseBota({
        ...customBota(),
        medidas: { ...botaMeasures, altoCana: 'alto' },
      }),
    /solo números/i,
  );
  assert.throws(
    () =>
      parseBota({
        ...customBota(),
        medidas: botaMeasures,
        iniciales: true,
        inicialesTexto: '',
      }),
    /iniciales/i,
  );
});

test('bota initials do not change the stock key and flags do', () => {
  const base = parseBota({
    ...customBota(),
    medidas: botaMeasures,
  });
  const withInitials = parseBota({
    ...customBota(),
    medidas: botaMeasures,
    iniciales: true,
    inicialesTexto: 'IC',
    inicialesColor: 'dorado',
    inicialesTipografia: 'didot',
    inicialesUbicacion: 'derecha',
  });
  const withPatch = parseBota({
    ...customBota(),
    medidas: botaMeasures,
    parche: true,
  });
  assert.equal(stockKey('bota', base), stockKey('bota', withInitials));
  assert.notEqual(stockKey('bota', base), stockKey('bota', withPatch));
  assert.match(stockKey('bota', base), /26\.5/);
  assert.equal(
    extraCharges('bota', withInitials).some((c) => c.id === 'iniciales'),
    true,
  );
});

test('bota modelo extras add their price over standard doble cuero', () => {
  const standard = parseBota({
    ...customBota(),
    medidas: botaMeasures,
  });
  const polo = parseBota({
    ...customBota(),
    modelo: 'polo_argentino_doble_cuero',
    medidas: botaMeasures,
  });
  const texanas = parseBota({
    ...customBota(),
    modelo: 'texanas',
    medidas: botaMeasures,
  });
  const pricing = parsePricing({
    extras: {
      modelo_polo_argentino_doble_cuero: { cost: 2000, price: 4000 },
      modelo_texanas: { cost: 1500, price: 3000 },
    },
  });
  assert.equal(extraTotals('bota', standard, pricing).price, 0);
  assert.equal(extraTotals('bota', polo, pricing).price, 4000);
  assert.equal(extraTotals('bota', texanas, pricing).price, 3000);
});

test('bota a medida adds the same surcharge to any model', () => {
  const pricing = parsePricing({
    extras: {
      modelo_polo_argentino_doble_cuero: { cost: 21000, price: 15000 },
      a_medida: { cost: 0, price: 5000 },
      material_cuero_vaca: { cost: 0, price: 0 },
    },
  });
  const talle = parseBota({
    ...defaultBota(),
    modelo: 'polo_argentino_doble_cuero',
    talle: '41',
  });
  const medida = parseBota({
    ...customBota(),
    modelo: 'polo_argentino_doble_cuero',
    medidas: botaMeasures,
  });
  assert.deepEqual(extraTotals('bota', talle, pricing), {
    price: 15000,
    cost: 21000,
    pending: false,
  });
  assert.deepEqual(extraTotals('bota', medida, pricing), {
    price: 20000,
    cost: 21000,
    pending: false,
  });
  assert.equal(configLabels('bota', medida)['A medida'], 'Sí');
  assert.equal(configLabels('bota', talle)['A medida'], undefined);
  assert.throws(() =>
    parsePricing({ extras: { modelo_texanas: { cost: -1, price: 0 } } }),
  );
});

test('bota labels list the selected options and measures', () => {
  const labels = configLabels(
    'bota',
    parseBota({
      ...customBota(),
      medidas: botaMeasures,
      parche: true,
      engrasado: true,
    }),
  );
  assert.equal(labels.Modelo, 'Clásica doble cuero');
  assert.equal(labels.Material, 'Cuero vaca');
  assert.equal(labels.Color, 'Negro');
  assert.equal(labels.Acabado, 'Brillante');
  assert.equal(labels['2. Largo de pie'], '27');
  assert.equal(labels.Parche, 'Con');
  assert.equal(labels.Engrasado, 'Sí');
});

test('changing casco material resets fabric colors to the new palette', () => {
  const softshell = validCasco();
  assert.equal(softshell.colores.top?.palette, 'softshell');
  const leather = changeCascoMaterial(softshell, 'leather');
  assert.equal(leather.colores.top?.palette, 'leather');
  assert.equal(leather.colores.peak?.palette, 'leather');
  assert.equal(leather.colores.underPeak?.palette, 'leather');
  assert.equal(leather.colores.peakBand?.palette, 'leather');
  assert.equal(leather.colores.airholes.palette, CASCO_PALETTE_IDS.ojales);
  assert.deepEqual(leather.colores.strap, softshell.colores.strap);
  assert.notEqual(leather.colores.top?.hex, softshell.colores.top?.hex);
  parseCasco({ ...leather, talle: talle57() });
  assert.throws(
    () =>
      parseCasco({ ...softshell, material: 'leather', talle: talle57() }),
    /paleta/i,
  );
});

test('print mode hides fabric colors, keeps strap and airholes and needs an image', () => {
  const softshell = validCasco();
  const printed = changeCascoMaterial(softshell, 'prints');
  assert.equal(printed.material, 'prints');
  assert.equal(printed.printImagen, '');
  assert.equal(printed.estampado, undefined);
  assert.equal(printed.colores.top, undefined);
  assert.equal(printed.colores.peak, undefined);
  assert.equal(printed.colores.peakBand, undefined);
  assert.equal(printed.colores.underPeak, undefined);
  assert.equal(printed.colores.peakStrip, undefined);
  assert.deepEqual(printed.colores.strap, softshell.colores.strap);
  assert.equal(printed.colores.airholes.palette, CASCO_PALETTE_IDS.ojales);
  assert.throws(
    () => parseCasco({ ...printed, talle: talle57() }),
    /Elegí un print o subí una imagen/,
  );
  const image = '/api/images/print-1';
  const parsed = parseCasco({ ...printed, printImagen: image, talle: talle57() });
  assert.equal(isNewCascoConfig(parsed) && parsed.printImagen, image);
  const labels = configLabels('casco', parsed);
  assert.equal(labels.Material, 'Print');
  assert.equal(labels.Print, 'Imagen del cliente');
  assert.equal(labels.Casquete, undefined);
  assert.notEqual(
    stockKey('casco', parsed),
    stockKey('casco', { ...parsed, printImagen: '/api/images/print-2' }),
  );
  const back = changeCascoMaterial(parsed as CascoConfigV2, 'cloth');
  assert.equal(back.printImagen, undefined);
  assert.ok(back.colores.top);
});

test('print from the catalog needs no upload and shows its name and image', () => {
  const printed = changeCascoMaterial(validCasco(), 'prints');
  const parsed = parseCasco({
    ...printed,
    printCatalogoId: 'camo-azul',
    talle: talle57(),
  }) as CascoConfigV2;
  assert.equal(parsed.printCatalogoId, 'camo-azul');
  assert.equal(parsed.printImagen, undefined);
  assert.equal(cascoPrintUrl(parsed), '/prints/camo-azul.webp');
  assert.equal(configLabels('casco', parsed).Print, 'Camuflaje azul');
  assert.equal(configLabels('casco', parsed, 'en').Print, 'Blue camo');
  assert.throws(
    () =>
      parseCasco({ ...printed, printCatalogoId: 'inventado', talle: talle57() }),
    /catálogo/,
  );
  const back = changeCascoMaterial(parsed, 'cloth');
  assert.equal(back.printCatalogoId, undefined);
  assert.equal(cascoPrintUrl(back), '');
});

test('casco without peak strip keeps the stock key it had before the zone existed', () => {
  const withStrip = validCasco() as CascoConfigV2;
  const { peakStrip, ...rest } = withStrip.colores;
  assert.ok(peakStrip);
  const before = { ...withStrip, colores: rest };
  assert.ok(!stockKey('casco', before).includes('peakStrip'));
  assert.ok(stockKey('casco', withStrip).includes('peakStrip'));
  assert.notEqual(stockKey('casco', before), stockKey('casco', withStrip));
});

test('casco stock groups catalog prints by id and keeps old keys', () => {
  const printed = changeCascoMaterial(validCasco(), 'prints');
  const camo = { ...printed, printCatalogoId: 'camo-azul', printImagen: '' };
  // El mismo dibujo en un pedido y en un movimiento de stock es el mismo casco.
  assert.equal(stockKey('casco', camo), stockKey('casco', { ...camo }));
  assert.ok(stockKey('casco', camo).includes('catalogo:camo-azul'));
  assert.notEqual(
    stockKey('casco', camo),
    stockKey('casco', { ...camo, printCatalogoId: 'tribal-azul' }),
  );
  assert.notEqual(
    stockKey('casco', camo),
    stockKey('casco', { ...printed, printImagen: '/api/images/print-1' }),
  );
  // Sin print la clave no gana campos: el stock ya guardado sigue coincidiendo.
  assert.ok(!stockKey('casco', printed).includes('"print"'));
  assert.ok(!stockKey('casco', validCasco()).includes('"print"'));
});

test('legacy print orders with a catalog estampado stay readable', () => {
  const printed = changeCascoMaterial(validCasco(), 'prints');
  const legacy = { ...printed, printImagen: undefined, estampado: 'topographic' };
  const parsed = parseCasco({ ...legacy, talle: talle57() });
  assert.equal(isNewCascoConfig(parsed) && parsed.estampado, 'topographic');
  assert.equal(configLabels('casco', parsed).Estampado, 'Topográfico');
  // Al subir la imagen, la imagen reemplaza al estampado.
  const withImage = parseCasco({
    ...legacy,
    printImagen: '/api/images/print-1',
    talle: talle57(),
  });
  assert.equal(isNewCascoConfig(withImage) && withImage.estampado, undefined);
});

test('legacy casco configs still parse and keep their labels', () => {
  const config = parseCasco(LEGACY_CASCO);
  assert.equal(isNewCascoConfig(config), false);
  assert.equal(config.vicera, 'lock');
  assert.equal(config.materialExterno, 'softshell');
  const labels = configLabels('casco', config);
  assert.equal(labels['Tipo de vicera'], 'Lock/English');
  assert.equal(labels['Material externo'], 'Softshell');
  assert.equal(labels['Color casco'], 'Negro');
});

function inicialesAt(posicion: 'left_side' | 'back', patch = {}) {
  return {
    posicion,
    texto: 'IC',
    tamano: 'M' as const,
    colorHilo: firstCascoColor(CASCO_PALETTE_IDS.logoHilo),
    tipografia: 'trajan',
    ...patch,
  };
}

test('new casco stock key ignores photos and personalization', () => {
  const base = validCasco();
  const personalized = validCasco({
    iniciales: inicialesAt('left_side'),
    bandera: { posicion: 'back', pais: 'Argentina' },
    disenoImagenes: ['/api/images/abc123'],
    logoIconic: firstCascoColor(CASCO_PALETTE_IDS.logoHilo),
  });
  assert.equal(stockKey('casco', base), stockKey('casco', personalized));
  const charges = extraCharges('casco', personalized);
  assert.equal(charges.some((c) => c.id === 'iniciales'), true);
  assert.equal(charges.some((c) => c.id === 'bandera'), true);
  assert.equal(charges.some((c) => c.id === 'logoIcColor'), false);
  const withLogo = validCasco({
    logoPropio: {
      posicion: 'left_side',
      imagen: '/api/images/logo123',
      tamano: 'M',
      colorHilo: firstCascoColor(CASCO_PALETTE_IDS.logoHilo),
    },
  });
  assert.equal(stockKey('casco', base), stockKey('casco', withLogo));
  assert.equal(
    extraCharges('casco', withLogo).some((c) => c.id === 'logoPersonalizado'),
    true,
  );
});

test('initials millimetres depend on the slot and keep the typography', () => {
  const left = validCasco({ iniciales: inicialesAt('left_side', { tamano: 'S' }) });
  const leftLabels = configLabels('casco', left);
  assert.match(leftLabels.Iniciales, /IC/);
  assert.match(leftLabels.Iniciales, /12 mm/);
  assert.equal(leftLabels['Ubicación iniciales'], 'Lateral izquierdo');
  const back = validCasco({
    iniciales: inicialesAt('back', { texto: 'MP', tamano: 'L', tipografia: 'didot' }),
  });
  const backLabels = configLabels('casco', back);
  assert.match(backLabels.Iniciales, /MP/);
  assert.match(backLabels.Iniciales, /18 mm/);
  assert.equal(backLabels['Ubicación iniciales'], 'Atrás');
  assert.equal(backLabels.Tipografía, 'Didot');
});

test('each personalization needs a single valid slot', () => {
  assert.throws(
    () => validCasco({ iniciales: inicialesAt('right_side' as 'back') }),
    /posición de iniciales/i,
  );
  assert.throws(
    () => validCasco({ bandera: { pais: 'Argentina' } }),
    /posición de bandera/i,
  );
  assert.throws(
    () => validCasco({ bandera: { posicion: ['back'], pais: 'Argentina' } }),
    /posición de bandera/i,
  );
  assert.throws(
    () =>
      validCasco({
        logoPropio: {
          posicion: ['left_side', 'back'],
          imagen: '/api/images/logo123',
          tamano: 'S',
        },
      }),
    /posición de logo propio/i,
  );
});

test('two personalizations cannot share a slot', () => {
  assert.throws(
    () =>
      validCasco({
        iniciales: inicialesAt('back'),
        bandera: { posicion: 'back', pais: 'Argentina' },
      }),
    new RegExp(CASCO_SLOT_FULL_MESSAGE),
  );
  const ok = validCasco({
    iniciales: inicialesAt('left_side'),
    bandera: { posicion: 'back', pais: 'Argentina' },
  });
  assert.equal(isNewCascoConfig(ok) && ok.iniciales?.posicion, 'left_side');
  assert.equal(isNewCascoConfig(ok) && ok.bandera?.posicion, 'back');
});

test('free slots shrink as personalizations take them and block the fourth', () => {
  const empty = defaultCasco();
  assert.deepEqual(cascoFreeSlots(empty), ['left_side', 'back']);
  assert.equal(cascoKindAtSlot(empty, 'left_side'), null);

  const one = { ...empty, iniciales: inicialesAt('left_side') };
  assert.equal(cascoKindAtSlot(one, 'left_side'), 'iniciales');
  assert.deepEqual(cascoFreeSlots(one), ['back']);
  // The kind already holding a slot still sees it, so it can stay put.
  assert.deepEqual(cascoFreeSlots(one, 'iniciales'), ['left_side', 'back']);
  assert.equal(cascoCanEnableKind(one, 'bandera'), true);

  const two = { ...one, bandera: { posicion: 'back' as const, pais: 'Argentina' } };
  assert.equal(cascoKindAtSlot(two, 'back'), 'bandera');
  assert.deepEqual(cascoFreeSlots(two), []);
  // Logo Iconic is always on the right, so it never competes for a slot.
  assert.equal(cascoCanEnableKind(two, 'logoPropio'), false);
  assert.equal(cascoCanEnableKind(two, 'iniciales'), true);
  assert.equal(cascoCanEnableKind(two, 'bandera'), true);

  const freed = { ...two, bandera: undefined };
  assert.equal(cascoCanEnableKind(freed, 'logoPropio'), true);
  assert.deepEqual(cascoFreeSlots(freed, 'logoPropio'), ['back']);
});

test('logo Iconic stays on the right and adds no extra of its own', () => {
  const config = validCasco({
    iniciales: inicialesAt('left_side'),
    bandera: { posicion: 'back', pais: 'Argentina' },
  });
  const labels = configLabels('casco', config);
  assert.equal(labels['Ubicación logo Iconic'], 'Lado derecho');
  assert.equal(labels['Logo Iconic'], firstCascoColor(CASCO_PALETTE_IDS.logoHilo).nombre);
  assert.equal(
    extraCharges('casco', config).some((c) => c.id === 'logoIcColor'),
    false,
  );
});

test('blanco is available in every selectable color palette', () => {
  for (const [name, colors] of [
    ['cloth', CASCO_PALETAS_TELA.cloth],
    ['leather', CASCO_PALETAS_TELA.leather],
    ['softshell', CASCO_PALETAS_TELA.softshell],
    ['barbijo', CASCO_PALETA_BARBIJO],
    ['ojales', CASCO_PALETA_OJALES],
    ['logoHilo', CASCO_PALETA_LOGO_HILO],
  ] as const) {
    const hit = colors.find((color) => color.nombre === 'Blanco');
    assert.ok(hit, `${name} missing Blanco`);
    assert.equal(hit.hex, '#ffffff');
    assert.equal(hit.nombreEn, 'White');
  }

  assert.ok(INITIAL_COLORS.some((color) => color.name === 'Blanco'));
  assert.ok(LEGACY_BODY_COLORS.some((color) => color.id === 'blanco'));
  assert.ok(MONTURA_COLORS.some((color) => color.id === 'blanco'));
  assert.ok(RODILLERA_COLORS.some((color) => color.id === 'blanco'));
  assert.ok(BOTA_COLORS.some((color) => color.id === 'blanco'));
  assert.equal(LEATHER_HEX.blanco, '#ffffff');

  assert.equal(parseMontura({ ...defaultMontura(), color: 'blanco' }).color, 'blanco');
  assert.equal(parseRodillera({ ...defaultRodillera(), color: 'blanco' }).color, 'blanco');
  assert.equal(
    parseBota({ ...customBota(), color: 'blanco', medidas: botaMeasures }).color,
    'blanco',
  );
});


test('casco: el extra de softshell sólo suma en el Standard', async () => {
  const { CASCO_TALLES, defaultConfig, extraTotals, parseConfig, parsePricing } = await import('../lib/configure');
  const pricing = parsePricing({
    extras: {
      modelo_h1: { cost: 20000, price: 30000 },
      material_softshell: { cost: 1000, price: 2000 },
    },
  });
  const base = { ...(defaultConfig('casco') as Record<string, unknown>), talle: CASCO_TALLES[0] };
  const standard = parseConfig('casco', { ...base, modelo: 'standard', material: 'softshell' });
  const h1 = parseConfig('casco', { ...base, modelo: 'h1', material: 'softshell' });
  assert.equal(extraTotals('casco', standard, pricing).cost, 1000);
  assert.equal(extraTotals('casco', h1, pricing).cost, 20000);
});

test('casco: el ICONIX homologado no se puede guardar en tela', async () => {
  const { CASCO_TALLES, changeCascoMaterial, defaultCasco, parseConfig } = await import('../lib/configure');
  const base = { ...defaultCasco(), talle: CASCO_TALLES[0] };
  const tela = changeCascoMaterial({ ...base, modelo: 'standard' }, 'cloth');
  assert.doesNotThrow(() => parseConfig('casco', tela));
  assert.throws(() => parseConfig('casco', { ...tela, modelo: 'h1' }), /no se hace en tela/);
});

test('rodillera: cada combinación de modelo y cierre tiene su precio', async () => {
  const { RODILLERA_COMBOS, defaultRodillera, extraTotals, parsePricing, parseRodillera, selectedPriceKeys } = await import('../lib/configure');
  assert.equal(RODILLERA_COMBOS.length, 9);
  const pricing = parsePricing({
    extras: {
      combo_standard_hebilla: { cost: 500, price: 1000 },
      combo_premium_doble_velcro: { cost: 5500, price: 7000 },
    },
  });
  const base = parseRodillera(defaultRodillera());
  assert.deepEqual(selectedPriceKeys('rodillera', base), []);
  const hebilla = parseRodillera({ ...defaultRodillera(), tipo: 'hebilla' });
  assert.equal(extraTotals('rodillera', hebilla, pricing).price, 1000);
  // El velcro simple viejo cotiza como doble velcro.
  const viejo = parseRodillera({ ...defaultRodillera(), modelo: 'premium', tipo: 'velcro' });
  assert.equal(extraTotals('rodillera', viejo, pricing).price, 7000);
  // Una combinación sin precio cargado queda pendiente.
  const sinPrecio = parseRodillera({ ...defaultRodillera(), modelo: 'premium_bota', tipo: 'hebilla' });
  assert.equal(extraTotals('rodillera', sinPrecio, pricing).pending, true);
});
