import { discounted } from './money';
import {
  CASCO_ESTAMPADOS,
  CASCO_MATERIAL_PRICE_KEY,
  CASCO_PALETA_LOGO_HILO,
  CASCO_PALETTE_IDS,
  CASCO_POSICIONES,
  CASCO_TAMANOS_INICIALES,
  CASCO_TAMANOS_LOGO,
  CASCO_TALLES,
  CASCO_VISERAS,
  chosenCascoColor,
  cascoChosenColorName,
  estampadoLabel,
  firstCascoColor,
  inicialesMm,
  logoTamanoLabel,
  materialLabel,
  posicionLabel,
  talleLabel,
  viseraLabel,
  type CascoEstampado,
  type CascoMaterialTipo,
  type CascoPosicion,
  type CascoTamano,
  type CascoTalle,
  type CascoVisera,
  type ColorElegido,
} from './casco-catalog.ts';
import {
  cabezadaStockKey,
  parseCabezadaConfig,
} from './cabezada.ts';
import { PRINTS_CATALOGO, urlPrint } from './print-catalogo.ts';
import {
  TACO_COLORES_NUMERO,
  TACO_FLEX,
  TACO_INICIALES_MAX,
  TACO_LACAS,
  TACO_MANIJAS,
  TACO_NATURAL,
  TACO_PESOS,
  TACO_PUNTERAS,
  TACO_TAMANOS,
  TACO_ZONAS,
  tacoLaca,
  tacoZonasPintadas,
  tacoPuntera,
  type TacoConfig,
  type TacoZona,
} from './taco-catalog.ts';

export type { TacoConfig } from './taco-catalog.ts';

export {
  CASCO_ESTAMPADOS,
  CASCO_FABRIC_PARTS,
  CASCO_MATERIAL_PRICE_KEY,
  CASCO_MATERIALES,
  CASCO_PALETA_BARBIJO,
  CASCO_PALETA_LOGO_HILO,
  CASCO_PALETA_OJALES,
  CASCO_PALETAS_TELA,
  CASCO_PALETTE_IDS,
  CASCO_POSICIONES,
  CASCO_TAMANOS_INICIALES,
  CASCO_TAMANOS_LOGO,
  CASCO_TALLES,
  CASCO_VISERAS,
  cascoPalette,
  chosenCascoColor,
  cascoChosenColorName,
  estampadoLabel,
  findCascoTalle,
  firstCascoColor,
  inicialesMm,
  inicialesTamanoLabel,
  logoTamanoLabel,
  materialLabel,
  posicionLabel,
  talleLabel,
  viseraLabel,
  type CascoEstampado,
  type CascoMaterialTipo,
  type CascoPosicion,
  type CascoTamano,
  type CascoTalle,
  type CascoVisera,
  type CatalogColor,
  type ColorElegido,
} from './casco-catalog.ts';

/**
 * Países para la bandera del casco. Incluye los territorios y las naciones del
 * Reino Unido que ofrece el sitio (ver lib/banderas.ts), además de los países.
 */
export const COUNTRIES = [
  'Afganistán',
  'Albania',
  'Alemania',
  'Andorra',
  'Angola',
  'Antigua y Barbuda',
  'Arabia Saudita',
  'Argelia',
  'Argentina',
  'Armenia',
  'Australia',
  'Austria',
  'Azerbaiyán',
  'Bahamas',
  'Bangladés',
  'Barbados',
  'Baréin',
  'Bélgica',
  'Belice',
  'Benín',
  'Bermudas',
  'Bielorrusia',
  'Birmania',
  'Bolivia',
  'Bosnia y Herzegovina',
  'Botsuana',
  'Brasil',
  'Brunéi',
  'Bulgaria',
  'Burkina Faso',
  'Burundi',
  'Bután',
  'Cabo Verde',
  'Camboya',
  'Camerún',
  'Canadá',
  'Catar',
  'Chad',
  'Chile',
  'China',
  'Chipre',
  'Colombia',
  'Comoras',
  'Congo',
  'Corea del Norte',
  'Corea del Sur',
  'Costa de Marfil',
  'Costa Rica',
  'Croacia',
  'Cuba',
  'Dinamarca',
  'Dominica',
  'Ecuador',
  'Egipto',
  'El Salvador',
  'Emiratos Árabes Unidos',
  'Eritrea',
  'Escocia',
  'Eslovaquia',
  'Eslovenia',
  'España',
  'Estados Unidos',
  'Estonia',
  'Etiopía',
  'Filipinas',
  'Finlandia',
  'Fiyi',
  'Francia',
  'Gabón',
  'Gales',
  'Gambia',
  'Georgia',
  'Ghana',
  'Gibraltar',
  'Granada',
  'Grecia',
  'Groenlandia',
  'Guadalupe',
  'Guam',
  'Guatemala',
  'Guayana Francesa',
  'Guinea',
  'Guinea Ecuatorial',
  'Guinea-Bisáu',
  'Guyana',
  'Haití',
  'Honduras',
  'Hong Kong',
  'Hungría',
  'India',
  'Indonesia',
  'Inglaterra',
  'Irak',
  'Irán',
  'Irlanda',
  'Irlanda del Norte',
  'Islandia',
  'Islas Caimán',
  'Islas Malvinas',
  'Islas Marianas del Norte',
  'Islas Marshall',
  'Islas Pitcairn',
  'Islas Salomón',
  'Islas Turcas y Caicos',
  'Islas Vírgenes Británicas',
  'Islas Vírgenes de los Estados Unidos',
  'Israel',
  'Italia',
  'Jamaica',
  'Japón',
  'Jordania',
  'Kazajistán',
  'Kenia',
  'Kirguistán',
  'Kiribati',
  'Kosovo',
  'Kuwait',
  'Laos',
  'Lesoto',
  'Letonia',
  'Líbano',
  'Liberia',
  'Libia',
  'Liechtenstein',
  'Lituania',
  'Luxemburgo',
  'Macao',
  'Macedonia del Norte',
  'Madagascar',
  'Malasia',
  'Malaui',
  'Maldivas',
  'Malí',
  'Malta',
  'Marruecos',
  'Mauricio',
  'Mauritania',
  'México',
  'Micronesia',
  'Moldavia',
  'Mónaco',
  'Mongolia',
  'Montenegro',
  'Montserrat',
  'Mozambique',
  'Namibia',
  'Nauru',
  'Nepal',
  'Nicaragua',
  'Níger',
  'Nigeria',
  'Niue',
  'Noruega',
  'Nueva Caledonia',
  'Nueva Zelanda',
  'Omán',
  'Países Bajos',
  'Pakistán',
  'Palaos',
  'Palestina',
  'Panamá',
  'Papúa Nueva Guinea',
  'Paraguay',
  'Perú',
  'Polinesia Francesa',
  'Polonia',
  'Portugal',
  'Puerto Rico',
  'Reino Unido',
  'República Centroafricana',
  'República Checa',
  'República Democrática del Congo',
  'República Dominicana',
  'Ruanda',
  'Rumania',
  'Rusia',
  'Samoa',
  'San Cristóbal y Nieves',
  'San Marino',
  'San Vicente y las Granadinas',
  'Santa Lucía',
  'Santo Tomé y Príncipe',
  'Senegal',
  'Serbia',
  'Seychelles',
  'Sierra Leona',
  'Singapur',
  'Siria',
  'Somalia',
  'Sri Lanka',
  'Suazilandia',
  'Sudáfrica',
  'Sudán',
  'Sudán del Sur',
  'Suecia',
  'Suiza',
  'Surinam',
  'Tailandia',
  'Taiwán',
  'Tanzania',
  'Tayikistán',
  'Timor Oriental',
  'Togo',
  'Tonga',
  'Trinidad y Tobago',
  'Túnez',
  'Turkmenistán',
  'Turquía',
  'Tuvalu',
  'Ucrania',
  'Uganda',
  'Uruguay',
  'Uzbekistán',
  'Vanuatu',
  'Vaticano',
  'Venezuela',
  'Vietnam',
  'Yemen',
  'Yibuti',
  'Zambia',
  'Zimbabue',
] as const;

/**
 * Categorías que sólo tienen el producto configurable: se esconden del
 * selector de categoría de los productos comunes.
 *
 * Tacos no está: además del taco configurable tiene productos comunes (las
 * taqueras y los tacos que se cargaron como SKU antes del configurador), así
 * que la categoría se comparte. Ver `KIND_BY_CATEGORY`.
 */
export const CONFIGURED_CATEGORIES = [
  'monturas',
  'cascos',
  'rodilleras',
  'botas',
] as const;
export const TEMPLATE_IDS = {
  monturas: 'cfg-montura',
  cascos: 'cfg-casco',
  rodilleras: 'cfg-rodillera',
  botas: 'cfg-bota',
  tacos: 'cfg-taco',
} as const;

export type ConfiguredKind = 'montura' | 'casco' | 'rodillera' | 'bota' | 'taco';
export type ConfigLang = 'es' | 'en';

/** Qué configurable vive en cada categoría. Incluye las compartidas, como tacos. */
export const KIND_BY_CATEGORY: Record<
  (typeof CONFIGURED_CATEGORIES)[number] | 'tacos',
  ConfiguredKind
> = {
  monturas: 'montura',
  cascos: 'casco',
  rodilleras: 'rodillera',
  botas: 'bota',
  tacos: 'taco',
};

export const CATEGORY_BY_KIND: Record<ConfiguredKind, string> = {
  montura: 'monturas',
  casco: 'cascos',
  rodillera: 'rodilleras',
  bota: 'botas',
  taco: 'tacos',
};

export const KIND_TITLES: Record<ConfiguredKind, string> = {
  montura: 'Monturas',
  casco: 'Cascos',
  rodillera: 'Rodilleras',
  bota: 'Botas',
  taco: 'Tacos',
};

export function isConfiguredCategory(id: string) {
  return (CONFIGURED_CATEGORIES as readonly string[]).includes(id);
}

export type ColorSwatch = {
  id: string;
  name: string;
  nameEn?: string;
  hex: string;
};

/** Colores de iniciales / hilo: misma paleta del logo Iconic de cascos. */
export const INITIAL_COLORS: ColorSwatch[] = CASCO_PALETA_LOGO_HILO.map(
  (color) => ({
    id: `hilo-${color.position}`,
    name: color.nombre,
    nameEn: color.nombreEn,
    hex: color.hex,
  }),
);

export const DEFAULT_INITIAL_COLOR_ID =
  INITIAL_COLORS.find((color) => color.name === 'Negro')?.id ||
  INITIAL_COLORS[0]?.id ||
  'hilo-3';

/** Paleta anterior, solo para cascos legacy (casquete, vicera, etc.). */
export const LEGACY_BODY_COLORS: ColorSwatch[] = [
  { id: 'blanco', name: 'Blanco', nameEn: 'White', hex: '#ffffff' },
  { id: 'plata', name: 'Plata', nameEn: 'Silver', hex: '#b8b8b8' },
  { id: 'grafito', name: 'Grafito', nameEn: 'Graphite', hex: '#5a5a5a' },
  { id: 'negro', name: 'Negro', nameEn: 'Black', hex: '#111111' },
  { id: 'azul-marino', name: 'Azul marino', nameEn: 'Navy blue', hex: '#0b1d3a' },
  { id: 'azul-oscuro', name: 'Azul oscuro', nameEn: 'Dark blue', hex: '#12326b' },
  { id: 'azul', name: 'Azul', nameEn: 'Blue', hex: '#2f6bdb' },
  {
    id: 'azul-petroleo',
    name: 'Azul petróleo',
    nameEn: 'Petrol blue',
    hex: '#1d5f8a',
  },
  {
    id: 'celeste-gris',
    name: 'Celeste gris',
    nameEn: 'Grey sky blue',
    hex: '#c5d5e8',
  },
  { id: 'celeste', name: 'Celeste', nameEn: 'Sky blue', hex: '#8ed0ef' },
  { id: 'cian', name: 'Cian', nameEn: 'Cyan', hex: '#12b0d0' },
  { id: 'violeta', name: 'Violeta', nameEn: 'Violet', hex: '#7b68a6' },
  { id: 'uva', name: 'Uva', nameEn: 'Grape', hex: '#6b3d7a' },
  { id: 'lavanda', name: 'Lavanda', nameEn: 'Lavender', hex: '#c8b8e0' },
  { id: 'rosa-palo', name: 'Rosa palo', nameEn: 'Dusty rose', hex: '#f5d0d0' },
  { id: 'rosa', name: 'Rosa', nameEn: 'Pink', hex: '#e8a0b0' },
  { id: 'fucsia', name: 'Fucsia', nameEn: 'Fuchsia', hex: '#e04080' },
  { id: 'bordo', name: 'Bordo', nameEn: 'Burgundy', hex: '#5c1a1a' },
  {
    id: 'rojo-oscuro',
    name: 'Rojo oscuro',
    nameEn: 'Dark red',
    hex: '#9b1c1c',
  },
  { id: 'rojo', name: 'Rojo', nameEn: 'Red', hex: '#c62828' },
  {
    id: 'naranja-intenso',
    name: 'Naranja intenso',
    nameEn: 'Bright orange',
    hex: '#ff4500',
  },
  { id: 'naranja', name: 'Naranja', nameEn: 'Orange', hex: '#ff7a1a' },
  { id: 'durazno', name: 'Durazno', nameEn: 'Peach', hex: '#ffb347' },
  { id: 'amarillo', name: 'Amarillo', nameEn: 'Yellow', hex: '#ffdd00' },
  { id: 'lima', name: 'Lima', nameEn: 'Lime', hex: '#d4ff00' },
  {
    id: 'verde-manzana',
    name: 'Verde manzana',
    nameEn: 'Apple green',
    hex: '#8fbf40',
  },
  { id: 'verde', name: 'Verde', nameEn: 'Green', hex: '#3d9b3d' },
  {
    id: 'verde-bosque',
    name: 'Verde bosque',
    nameEn: 'Forest green',
    hex: '#1f5a28',
  },
  {
    id: 'verde-botella',
    name: 'Verde botella',
    nameEn: 'Bottle green',
    hex: '#14351c',
  },
  { id: 'oliva', name: 'Oliva', nameEn: 'Olive', hex: '#5a6230' },
  { id: 'hueso', name: 'Hueso', nameEn: 'Bone', hex: '#f4efe4' },
  { id: 'beige', name: 'Beige', nameEn: 'Beige', hex: '#e2c8b0' },
  { id: 'tan', name: 'Tan', nameEn: 'Tan', hex: '#c4a06a' },
  { id: 'suela', name: 'Suela', nameEn: 'Sole brown', hex: '#8b5a2b' },
  { id: 'marron', name: 'Marrón', nameEn: 'Brown', hex: '#5c3317' },
  { id: 'crema', name: 'Crema', nameEn: 'Cream', hex: '#fff3c4' },
  { id: 'dorado', name: 'Dorado', nameEn: 'Gold', hex: '#d4a017' },
];

export function colorSwatch(id: string) {
  return (
    INITIAL_COLORS.find((color) => color.id === id) ||
    LEGACY_BODY_COLORS.find((color) => color.id === id)
  );
}

/**
 * Tipografías de bordado. Son las del personalizador del sitio, que es el que
 * ve el cliente: manda su catálogo, así que lo que elige en iconicpolo.com
 * entra al CRM tal cual, sin traducción.
 *
 * Las marcadas `webfont` se bajan de Google Fonts (ver `app/layout.tsx`). Sin
 * la descarga, cada familia cae en su alternativa local y la vista previa se
 * ve parecida pero no igual.
 */
export const FONTS = [
  // Serif
  { id: 'serif', label: 'Serif clásica' },
  { id: 'georgia', label: 'Georgia' },
  { id: 'playfair', label: 'Playfair Display' },
  { id: 'alegreya', label: 'Alegreya' },
  { id: 'cinzel', label: 'Cinzel (romana)' },
  // Sans
  { id: 'sans', label: 'Sans moderna' },
  { id: 'arimo', label: 'Arimo' },
  { id: 'verdana', label: 'Verdana' },
  { id: 'trebuchet', label: 'Trebuchet' },
  { id: 'oswald', label: 'Oswald (angosta)' },
  { id: 'fjalla', label: 'Fjalla One' },
  { id: 'syncopate', label: 'Syncopate' },
  { id: 'coda', label: 'Coda' },
  // Display y slab
  { id: 'alfa', label: 'Alfa Slab One' },
  { id: 'fugaz', label: 'Fugaz One' },
  // Monoespaciadas
  { id: 'mono', label: 'Monoespaciada' },
  { id: 'rubikmono', label: 'Rubik Mono One' },
] as const;

/** La tipografía con la que arranca un bordado nuevo, igual que en el sitio. */
export const FONT_DEFAULT = 'serif';

/**
 * Las tipografías que ofrecía el CRM antes de adoptar las del sitio. No se
 * ofrecen más, pero se siguen aceptando: hay pedidos guardados con estos ids y
 * cambiar el catálogo no puede romper su ficha ni su historial.
 */
export const LEGACY_FONTS = [
  { id: 'trajan', label: 'Trajan' },
  { id: 'didot', label: 'Didot' },
  { id: 'bodoni', label: 'Bodoni' },
  { id: 'optima', label: 'Optima' },
  { id: 'garamond', label: 'Garamond' },
  { id: 'helvetica', label: 'Helvetica' },
  { id: 'futura', label: 'Futura' },
  { id: 'copperplate', label: 'Copperplate' },
  { id: 'palatino', label: 'Palatino' },
  { id: 'baskerville', label: 'Baskerville' },
] as const;

/** Todo lo que se acepta al leer una configuración guardada. */
export const FONT_IDS = [
  ...FONTS.map((font) => font.id),
  ...LEGACY_FONTS.map((font) => font.id),
] as readonly string[];

export const FONT_STACKS: Record<string, string> = {
  // Las del sitio, con las mismas alternativas.
  serif: '"Times New Roman", Times, serif',
  georgia: 'Georgia, "Times New Roman", serif',
  playfair: '"Playfair Display", Georgia, serif',
  alegreya: 'Alegreya, Georgia, serif',
  cinzel: 'Cinzel, Georgia, serif',
  sans: 'Helvetica, Arial, sans-serif',
  arimo: 'Arimo, Arial, sans-serif',
  verdana: 'Verdana, Geneva, sans-serif',
  trebuchet: '"Trebuchet MS", Tahoma, sans-serif',
  oswald: 'Oswald, Impact, sans-serif',
  fjalla: '"Fjalla One", Impact, sans-serif',
  syncopate: 'Syncopate, "Trebuchet MS", sans-serif',
  coda: 'Coda, Verdana, sans-serif',
  alfa: '"Alfa Slab One", Georgia, serif',
  fugaz: '"Fugaz One", Impact, sans-serif',
  mono: '"Courier New", Courier, monospace',
  rubikmono: '"Rubik Mono One", "Courier New", monospace',
  // Las de antes, para los pedidos ya guardados.
  trajan: '"Trajan Pro", "Trajan Pro 3", Cinzel, "Times New Roman", serif',
  didot: 'Didot, "Didot LT STD", "Hoefler Text", "Playfair Display", serif',
  bodoni: '"Bodoni 72", "Bodoni 72 Book", "Bodoni MT", "Bodoni Moda", Didot, serif',
  optima: 'Optima, "Optima Regular", Candara, "Segoe UI", sans-serif',
  garamond: 'Garamond, "Apple Garamond", "EB Garamond", "Palatino Linotype", serif',
  helvetica: 'Helvetica, "Helvetica Neue", Arial, sans-serif',
  futura: 'Futura, "Futura Medium", "Avenir Next", "Century Gothic", sans-serif',
  copperplate:
    'Copperplate, "Copperplate Gothic Light", "Copperplate Gothic Bold", fantasy',
  palatino: 'Palatino, "Palatino Linotype", "Book Antiqua", serif',
  baskerville:
    'Baskerville, "Baskerville Old Face", "Libre Baskerville", "Times New Roman", serif',
};

/**
 * Grosor con el que se dibuja cada tipografía, igual que en el sitio. Las
 * display vienen en un solo grosor: ponerlas en negrita las engorda de más.
 */
export const FONT_WEIGHTS: Record<string, number> = {
  alfa: 400,
  fugaz: 400,
  fjalla: 400,
  rubikmono: 400,
  coda: 800,
};

export function fontWeight(id: string) {
  return FONT_WEIGHTS[id] || 700;
}

export function fontStack(id: string) {
  return FONT_STACKS[id] || 'serif';
}

export const HELMET_SIZES = [
  { id: '52', label: '52 cm · 20 1/2 in · Size 6 3/8' },
  { id: '53', label: '53 cm · 20 7/8 in · Size 6 1/2' },
  { id: '54', label: '54 cm · 21 1/4 in · Size 6 5/8' },
  { id: '55', label: '55 cm · 21 5/8 in · Size 6 3/4' },
  { id: '56', label: '56 cm · 22 in · Size 6 7/8' },
  { id: '57', label: '57 cm · 22 1/2 in · Size 7' },
  { id: '58', label: '58 cm · 22 7/8 in · Size 7 1/8' },
  { id: '59', label: '59 cm · 23 1/8 in · Size 7 1/4' },
  { id: '60', label: '60 cm · 23 5/8 in · Size 7 3/8' },
  { id: '61', label: '61 cm · 24 in · Size 7 1/2' },
  { id: '62', label: '62 cm · 24 1/2 in · Size 7 5/8' },
  { id: '63', label: '63 cm · 24 3/4 in · Size 7 3/4' },
] as const;

export const HELMET_MATERIALS = [
  { id: 'tela', label: 'Tela' },
  { id: 'cuero', label: 'Cuero' },
  { id: 'softshell', label: 'Softshell' },
  { id: 'prints', label: 'Prints' },
] as const;

export const MONTURA_MATERIALS = [
  { id: 'descarne', label: 'Descarne gamusado' },
  { id: 'cuero_forrado', label: 'Cuero forrado' },
  { id: 'suela', label: 'Suela' },
] as const;
export type MonturaMaterial = (typeof MONTURA_MATERIALS)[number]['id'];

/** Ubicación de iniciales o logo (mutuamente excluyentes). */
export const MONTURA_PERSONALIZACION_PLACES = [
  { id: 'tapita', label: 'Tapita' },
  { id: 'faldon', label: 'Faldón' },
] as const;
export type MonturaPersonalizacionUbicacion =
  (typeof MONTURA_PERSONALIZACION_PLACES)[number]['id'];

export function aliasMonturaMaterial(value: unknown) {
  return value === 'gamuza' ? 'descarne' : value;
}

/** Migra ubicaciones viejas (atrás / faldín) a tapita | faldón. */
export function aliasMonturaPersonalizacionUbicacion(
  value: unknown,
): MonturaPersonalizacionUbicacion {
  if (value === 'faldon' || value === 'faldin') return 'faldon';
  if (value === 'tapita' || value === 'atras') return 'tapita';
  return 'tapita';
}

export function rewriteMonturaGamuzaText(value: string) {
  if (!value.includes('gamuza')) return value;
  return value
    .replaceAll('"material":"gamuza"', '"material":"descarne"')
    .replaceAll('"materialAsiento":"gamuza"', '"materialAsiento":"descarne"')
    .replaceAll('"material_gamuza"', '"material_descarne"')
    .replaceAll('"asiento_gamuza"', '"asiento_descarne"');
}

function monturaMaterialLabel(id: string, lang: ConfigLang = 'es') {
  if (lang === 'en') {
    const en: Record<string, string> = {
      descarne: 'Sueded reverse leather',
      cuero_forrado: 'Lined leather',
      suela: 'Sole leather',
    };
    return en[id] || id;
  }
  return (
    MONTURA_MATERIALS.find((material) => material.id === id)?.label || id
  );
}

function leatherProductColorEn(id: string) {
  const en: Record<string, string> = {
    negro: 'Black',
    tabaco: 'Tobacco',
    chocolate: 'Chocolate',
    blanco: 'White',
    marron: 'Brown',
  };
  return en[id] || id;
}

/** Leather product color label (montura / rodillera / bota) for ES/EN sheets. */
export function leatherColorLabel(id: string, lang: ConfigLang = 'es') {
  if (lang === 'en') return leatherProductColorEn(id);
  if (id === 'marron') return 'Marrón';
  return (
    RODILLERA_COLORS.find((color) => color.id === id)?.label ||
    MONTURA_COLORS.find((color) => color.id === id)?.label ||
    id
  );
}

function monturaColorLabel(id: string, lang: ConfigLang = 'es') {
  return leatherColorLabel(id, lang);
}

/** Tipos que se ofrecen para pedidos y stock nuevos. */
export const RODILLERA_TIPOS = [
  { id: 'doble_velcro', label: 'Doble velcro' },
  { id: 'hebilla', label: 'Velcro y hebilla' },
  { id: 'triple_velcro', label: 'Triple velcro' },
] as const;

/**
 * Todos los tipos válidos, con los que ya no se ofrecen: «Velcro» (simple)
 * queda sólo en registros viejos (stock y pedidos anteriores a 2026-12).
 */
export const RODILLERA_TIPOS_TODOS = [
  ...RODILLERA_TIPOS,
  { id: 'velcro', label: 'Velcro' },
] as const;

/**
 * Premium = cuero standard (1,4/1,6 mm, curtido vegetal; el id histórico);
 * premium_bota = cuero de bota (1,8/2,0 mm, curtido al cromo).
 */
export const RODILLERA_MODELOS = [
  { id: 'standard', label: 'Standard' },
  { id: 'premium', label: 'Premium cuero standard' },
  { id: 'premium_bota', label: 'Premium cuero de bota' },
] as const;

/**
 * Cada combinación de modelo y cierre tiene su propio precio. La base
 * (Standard con doble velcro) es el precio del producto; el resto se guarda
 * como diferencia sobre esa base. El «Velcro» simple de registros viejos
 * cotiza como doble velcro.
 */
export const RODILLERA_BASE_COMBO = 'combo_standard_doble_velcro';

export function rodilleraComboPriceId(modelo: string, tipo: string) {
  return `combo_${modelo}_${tipo === 'velcro' ? 'doble_velcro' : tipo}`;
}

export const RODILLERA_COMBOS = RODILLERA_MODELOS.flatMap((modelo) =>
  RODILLERA_TIPOS.map((tipo) => ({
    id: rodilleraComboPriceId(modelo.id, tipo.id),
    label: `${modelo.label} · ${tipo.label}`,
  })),
);

export const RODILLERA_COLORS = [
  { id: 'negro', label: 'Negro' },
  { id: 'tabaco', label: 'Tabaco' },
  { id: 'chocolate', label: 'Chocolate' },
  { id: 'blanco', label: 'Blanco' },
] as const;

export const MONTURA_COLORS = [
  { id: 'negro', label: 'Negro' },
  { id: 'marron', label: 'Marrón' },
  { id: 'blanco', label: 'Blanco' },
] as const;

export const LEATHER_HEX: Record<string, string> = {
  negro: '#1c1612',
  tabaco: '#8b5a2b',
  chocolate: '#4a2a18',
  marron: '#5c3317',
  blanco: '#ffffff',
};

export const LEATHER_PHOTOS: Record<string, string> = {
  negro: '/leather-negro.png',
  tabaco: '/leather-tabaco.png',
  chocolate: '/leather-chocolate.png',
  marron: '/leather-tabaco.png',
};

export const RODILLERA_SIZES = [
  { id: 'chica', label: 'Chica' },
  { id: 'mediano', label: 'Mediano' },
  { id: 'grande', label: 'Grande' },
] as const;

/**
 * Tamaño de la rodillera (por alto). Standard: chica, mediana o grande.
 * Premium: tamaño único o a medida. Triple velcro, en cualquier calidad: un
 * solo tamaño de 32 cm. Las ids viejas (chica/mediano/grande) se mantienen.
 * Las iniciales y el bordado siguen usando RODILLERA_SIZES.
 */
export const RODILLERA_TALLES = [
  { id: 'chica', label: 'Chica (23 cm)', en: 'Small (23 cm)' },
  { id: 'mediano', label: 'Mediana (27 cm)', en: 'Medium (27 cm)' },
  { id: 'grande', label: 'Grande (31 cm)', en: 'Large (31 cm)' },
  { id: 'unico', label: 'Tamaño único', en: 'One size' },
  { id: 'a_medida', label: 'A medida', en: 'Made to measure' },
  { id: 'unico_32', label: 'Único (32 cm)', en: 'One size (32 cm)' },
] as const;

export type RodilleraTalle = (typeof RODILLERA_TALLES)[number]['id'];

/** Los tamaños que corresponden a esa calidad y cierre. */
export function rodilleraTallesValidos(
  modelo: string,
  tipo: string,
): RodilleraTalle[] {
  if (tipo === 'triple_velcro') return ['unico_32'];
  if (modelo === 'standard') return ['chica', 'mediano', 'grande'];
  return ['unico', 'a_medida'];
}

/** Si el tamaño elegido no corresponde a la calidad y el cierre, toma uno que sí. */
export function ajustarTalleRodillera<T extends { modelo: string; tipo: string; tamano: string }>(
  c: T,
): T {
  const validos = rodilleraTallesValidos(c.modelo, c.tipo);
  if ((validos as string[]).includes(c.tamano)) return c;
  return { ...c, tamano: validos.includes('mediano') ? 'mediano' : validos[0] };
}

export const RODILLERA_PLACES = [
  { id: 'izquierda', label: 'Izquierda' },
  { id: 'derecha', label: 'Derecha' },
  { id: 'centro', label: 'Centro' },
] as const;

/**
 * Los ids vienen de cuando había modelos "standard" y "polo argentino": se
 * mantienen porque están guardados en pedidos y stock.
 */
export const BOTA_MODELOS = [
  { id: 'standard_doble_cuero', label: 'Clásica doble cuero' },
  { id: 'standard_triple_cuero', label: 'Clásica triple cuero' },
  { id: 'polo_argentino_doble_cuero', label: 'Premium doble cuero' },
  { id: 'polo_argentino_triple_cuero', label: 'Premium triple cuero' },
  { id: 'texanas', label: 'Texanas' },
] as const;

export type BotaModelo = (typeof BOTA_MODELOS)[number]['id'];

export const BOTA_BASE_MODELO = BOTA_MODELOS[0].id;

export const BOTA_CALIDADES = [
  { id: 'clasica', label: 'Clásica' },
  { id: 'premium', label: 'Premium' },
  { id: 'texanas', label: 'Texanas' },
] as const;

export const BOTA_CUEROS = [
  { id: 'doble', label: 'Doble cuero' },
  { id: 'triple', label: 'Triple cuero' },
] as const;

export type BotaCalidad = (typeof BOTA_CALIDADES)[number]['id'];
export type BotaCuero = (typeof BOTA_CUEROS)[number]['id'];

export function botaCalidadOf(modelo: BotaModelo): BotaCalidad {
  if (modelo === 'texanas') return 'texanas';
  return modelo.startsWith('polo_argentino') ? 'premium' : 'clasica';
}

export function botaCueroOf(modelo: BotaModelo): BotaCuero {
  return modelo.endsWith('triple_cuero') ? 'triple' : 'doble';
}

export function botaModeloOf(
  calidad: BotaCalidad,
  cuero: BotaCuero,
): BotaModelo {
  if (calidad === 'texanas') return 'texanas';
  return `${calidad === 'premium' ? 'polo_argentino' : 'standard'}_${cuero}_cuero`;
}

export function botaModeloPriceId(modelo: BotaModelo) {
  return `modelo_${modelo}`;
}

/** Recargo por hacerla a medida: los precios de cada modelo son por talle estándar. */
export const BOTA_A_MEDIDA_PRICE_ID = 'a_medida';

export const BOTA_MATERIALS = [
  { id: 'cuero_vaca', label: 'Cuero vaca' },
  { id: 'cuero_bufalo', label: 'Cuero búfalo' },
] as const;

export const BOTA_COLORS = RODILLERA_COLORS;

export const BOTA_ACABADOS = [
  { id: 'brillante', label: 'Brillante' },
  { id: 'matte', label: 'Matte' },
] as const;

export const BOTA_PLACES = [
  { id: 'izquierda', label: 'Izquierda' },
  { id: 'derecha', label: 'Derecha' },
] as const;

export const BOTA_MEASURES = [
  { id: 'altoCana', n: 1, label: 'Alto de caña' },
  { id: 'largoPie', n: 2, label: 'Largo de pie' },
  { id: 'contornoSuperior', n: 3, label: 'Contorno superior' },
  { id: 'contornoMedio', n: 4, label: 'Contorno medio' },
  { id: 'contornoTobillo', n: 5, label: 'Contorno de tobillo' },
  { id: 'contornoTalon', n: 6, label: 'Contorno de talón' },
  { id: 'contornoEmpeine', n: 7, label: 'Contorno de empeine' },
] as const;

export type BotaMeasureId = (typeof BOTA_MEASURES)[number]['id'];

export const BOTA_TALLES = ['40', '41', '42', '43', '44', '45', '46'] as const;
export type BotaTalle = (typeof BOTA_TALLES)[number];
export type BotaMedidasMode = 'personalizadas' | 'talle';

export type PricePoint = { price: number; cost: number };
export type ExtraCharge = PricePoint & { pending: boolean };
export type ConfiguredPricing = {
  extras: Record<string, PricePoint>;
  photos: Record<string, string>;
};

export type PricedOption = { id: string; label: string };
export type PricedGroup = { id: string; label: string; options: PricedOption[] };

export const emptyPricing = (): ConfiguredPricing => ({
  extras: {},
  photos: {},
});

export const REFERENCE_PHOTO_GROUPS: Record<ConfiguredKind, PricedGroup[]> = {
  montura: [
    {
      id: 'tipo',
      label: 'Tipo',
      options: [
        { id: 'tipo_americana', label: 'Americana' },
        { id: 'tipo_bauti', label: 'Bauti' },
      ],
    },
  ],
  casco: [
    {
      id: 'modelo',
      label: 'Opción base',
      options: [
        { id: 'modelo_h1', label: 'ICONIX homologado' },
        { id: 'modelo_standard', label: 'Standard sin homologar' },
      ],
    },
  ],
  rodillera: [
    {
      id: 'tipo',
      label: 'Tipo',
      options: RODILLERA_TIPOS.map((tipo) => ({
        id: `tipo_${tipo.id}`,
        label: tipo.label,
      })),
    },
    {
      id: 'modelo',
      label: 'Modelo',
      options: [
        { id: 'modelo_standard', label: 'Standard' },
        { id: 'modelo_premium', label: 'Premium cuero standard' },
        { id: 'modelo_premium_bota', label: 'Premium cuero de bota' },
      ],
    },
  ],
  bota: [
    {
      id: 'modelo',
      label: 'Opción base',
      options: BOTA_MODELOS.map((modelo) => ({
        id: botaModeloPriceId(modelo.id),
        label: modelo.label,
      })),
    },
  ],
  taco: [],
};

export function referencePhotoIds(kind: ConfiguredKind) {
  return new Set(
    REFERENCE_PHOTO_GROUPS[kind].flatMap((group) =>
      group.options.map((option) => option.id),
    ),
  );
}

export function selectedReferenceIds(
  kind: ConfiguredKind,
  raw: ProductConfig,
) {
  if (kind === 'montura') return [`tipo_${(raw as MonturaConfig).tipo}`];
  if (kind === 'casco') return [`modelo_${(raw as CascoConfig).modelo}`];
  if (kind === 'rodillera') {
    const config = raw as RodilleraConfig;
    return [`tipo_${config.tipo}`, `modelo_${config.modelo}`];
  }
  if (kind === 'taco') return [];
  return [botaModeloPriceId((raw as BotaConfig).modelo)];
}

export const PRICED_GROUPS: Record<ConfiguredKind, PricedGroup[]> = {
  montura: [
    {
      id: 'tipo',
      label: 'Tipo',
      options: [
        { id: 'tipo_americana', label: 'Americana' },
        { id: 'tipo_bauti', label: 'Bauti' },
      ],
    },
    {
      id: 'material',
      label: 'Material',
      options: MONTURA_MATERIALS.map((material) => ({
        id: `material_${material.id}`,
        label: material.label,
      })),
    },
    {
      id: 'asiento',
      label: 'Material asiento',
      options: MONTURA_MATERIALS.map((material) => ({
        id: `asiento_${material.id}`,
        label: material.label,
      })),
    },
    {
      id: 'faldin',
      label: 'Faldín',
      options: [{ id: 'faldin', label: 'Con faldín' }],
    },
    {
      id: 'extras',
      label: 'Adicionales',
      options: [
        { id: 'portaEstribera', label: 'Porta estribera inglés' },
        { id: 'iniciales', label: 'Iniciales' },
        { id: 'logoPersonalizado', label: 'Logo personalizado' },
      ],
    },
  ],
  casco: [
    {
      id: 'modelo',
      label: 'Modelo',
      options: [
        { id: 'modelo_h1', label: 'ICONIX homologado' },
        { id: 'modelo_standard', label: 'Standard sin homologar' },
      ],
    },
    {
      id: 'material',
      label: 'Material externo',
      options: HELMET_MATERIALS.map((material) => ({
        id: `material_${material.id}`,
        label:
          material.id === 'softshell'
            ? `${material.label} · sólo Standard`
            : material.label,
      })),
    },
    {
      id: 'correaje',
      label: 'Correaje',
      options: [{ id: 'correaje', label: 'Con correaje' }],
    },
    {
      id: 'extras',
      label: 'Adicionales',
      options: [
        { id: 'iniciales', label: 'Iniciales' },
        { id: 'bandera', label: 'Bandera bordada' },
        { id: 'logoIcColor', label: 'Color personalizado logo IC' },
        { id: 'logoPersonalizado', label: 'Logo personalizado' },
      ],
    },
  ],
  rodillera: [
    {
      id: 'modelo',
      label: 'Modelo y cierre',
      options: RODILLERA_COMBOS,
    },
    {
      id: 'extras',
      label: 'Adicionales',
      options: [
        { id: 'iniciales', label: 'Iniciales' },
        { id: 'bordado', label: 'Bordado' },
      ],
    },
  ],
  bota: [
    {
      id: 'modelo',
      label: 'Modelo',
      options: BOTA_MODELOS.map((modelo) => ({
        id: botaModeloPriceId(modelo.id),
        label: modelo.label,
      })),
    },
    {
      id: 'material',
      label: 'Material',
      options: BOTA_MATERIALS.map((material) => ({
        id: `material_${material.id}`,
        label: material.label,
      })),
    },
    {
      id: 'extras',
      label: 'Adicionales',
      options: [
        { id: BOTA_A_MEDIDA_PRICE_ID, label: 'A medida' },
        { id: 'parche', label: 'Parche' },
        { id: 'pasadorRodillera', label: 'Pasador rodillera' },
        { id: 'topeEspuelas', label: 'Tope espuelas' },
        { id: 'engrasado', label: 'Engrasado' },
        { id: 'iniciales', label: 'Iniciales' },
        { id: 'bordado', label: 'Bordado' },
      ],
    },
  ],
  taco: [
    {
      // Un recargo único por opción, sea cual sea el valor elegido.
      id: 'aEleccion',
      label: 'Recargos (uno por opción, sea cual sea el valor)',
      options: [
        { id: 'flex', label: 'Flex de la caña' },
        { id: 'peso', label: 'Peso del cigarro' },
        { id: 'manija', label: 'Medida del grip' },
        // Una vez, aunque se pinte más de una zona.
        { id: 'pintura', label: 'Pintura (cualquier zona en un color que no sea Natural)' },
        { id: 'iniciales', label: 'Iniciales' },
      ],
    },
  ],
};

function moneyAmount(value: unknown, label: string) {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > 1_000_000_000_000
  )
    throw new Error(`${label}: valor inválido.`);
  return value;
}

export function parsePricing(raw: unknown): ConfiguredPricing {
  const extras: Record<string, PricePoint> = {};
  const photos: Record<string, string> = {};
  const source =
    raw && typeof raw === 'object'
      ? ((raw as { extras?: unknown }).extras ?? raw)
      : null;
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    for (const [id, value] of Object.entries(source)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const point = value as Record<string, unknown>;
      const signed = id.startsWith('talle_');
      const amount = (raw: unknown, label: string) =>
        signed && typeof raw === 'number' && raw < 0
          ? -moneyAmount(-raw, label)
          : moneyAmount(raw, label);
      extras[id] = {
        cost: amount(point.cost, `Costo de ${id}`),
        price: amount(point.price, `Precio de ${id}`),
      };
    }
    for (const [from, to] of [
      ['material_gamuza', 'material_descarne'],
      ['asiento_gamuza', 'asiento_descarne'],
    ] as const) {
      if (!(from in extras)) continue;
      if (!(to in extras)) extras[to] = extras[from];
      delete extras[from];
    }
  }
  const bag =
    raw && typeof raw === 'object'
      ? (raw as { photos?: unknown }).photos
      : null;
  if (bag && typeof bag === 'object' && !Array.isArray(bag)) {
    for (const [id, value] of Object.entries(bag)) {
      if (typeof value === 'string' && /^\/api\/images\/[a-z0-9-]+$/.test(value))
        photos[id] = value;
    }
  }
  return { extras, photos };
}

export function pricePoint(
  pricing: ConfiguredPricing,
  id: string,
): ExtraCharge {
  const extra = pricing.extras[id];
  return extra
    ? { ...extra, pending: false }
    : { cost: 0, price: 0, pending: true };
}

export function pricedLabel(kind: ConfiguredKind, id: string) {
  for (const group of PRICED_GROUPS[kind]) {
    const option = group.options.find((item) => item.id === id);
    if (option) return option.label;
  }
  return id;
}

export function selectedPriceKeys(
  kind: ConfiguredKind,
  raw: ProductConfig,
): string[] {
  if (kind === 'montura') {
    const config = raw as MonturaConfig;
    return [
      `tipo_${config.tipo}`,
      `material_${config.material}`,
      `asiento_${config.materialAsiento}`,
      ...(config.faldin ? ['faldin'] : []),
      ...(config.portaEstriberaIngles ? ['portaEstribera'] : []),
      ...(config.iniciales ? ['iniciales'] : []),
      ...(config.logoPersonalizado ? ['logoPersonalizado'] : []),
    ];
  }
  if (kind === 'rodillera') {
    const config = raw as RodilleraConfig;
    return [
      ...(rodilleraComboPriceId(config.modelo, config.tipo) !== RODILLERA_BASE_COMBO
        ? [rodilleraComboPriceId(config.modelo, config.tipo)]
        : []),
      ...(config.iniciales ? ['iniciales'] : []),
      ...(config.bordado ? ['bordado'] : []),
    ];
  }
  if (kind === 'taco') {
    const config = raw as TacoConfig;
    return [
      ...(config.conFlex ? ['flex'] : []),
      ...(config.conPeso ? ['peso'] : []),
      ...(config.conManija ? ['manija'] : []),
      ...(tacoZonasPintadas(config.colores).length ? ['pintura'] : []),
      ...(config.iniciales ? ['iniciales'] : []),
    ];
  }
  if (kind === 'bota') {
    const config = raw as BotaConfig;
    return [
      ...(config.modelo !== BOTA_BASE_MODELO
        ? [botaModeloPriceId(config.modelo)]
        : []),
      ...((config.medidasMode || 'personalizadas') === 'personalizadas'
        ? [BOTA_A_MEDIDA_PRICE_ID]
        : []),
      `material_${config.material}`,
      ...(config.parche ? ['parche'] : []),
      ...(config.pasadorRodillera ? ['pasadorRodillera'] : []),
      ...(config.topeEspuelas ? ['topeEspuelas'] : []),
      ...(config.engrasado ? ['engrasado'] : []),
      ...(config.iniciales ? ['iniciales'] : []),
      ...(config.bordado ? ['bordado'] : []),
    ];
  }
  const config = raw as CascoConfig;
  // El extra de softshell es sólo para el casco Standard: el ICONIX
  // homologado ya lo incluye en su precio.
  const material = (key: string) =>
    config.modelo === 'h1' && key === 'material_softshell' ? [] : [key];
  if (isNewCascoConfig(config)) {
    return [
      ...(config.modelo === 'h1' ? ['modelo_h1'] : []),
      ...material(CASCO_MATERIAL_PRICE_KEY[config.material]),
      ...(config.colores.strap ? ['correaje'] : []),
      ...(config.iniciales ? ['iniciales'] : []),
      ...(config.bandera ? ['bandera'] : []),
      ...(config.logoPropio ? ['logoPersonalizado'] : []),
    ];
  }
  return [
    ...(config.modelo === 'h1' ? ['modelo_h1'] : []),
    ...material(`material_${config.materialExterno}`),
    ...(config.correaje ? ['correaje'] : []),
    ...(config.iniciales ? ['iniciales'] : []),
    ...(config.bandera ? ['bandera'] : []),
    ...(config.logoIcColorPersonalizado ? ['logoIcColor'] : []),
    ...(config.logoPersonalizado ? ['logoPersonalizado'] : []),
  ];
}

export function configuredProductOf<
  T extends { kind?: string; category: string; archived?: number },
>(products: T[], kind: ConfiguredKind) {
  const category = CATEGORY_BY_KIND[kind];
  return products.find(
    (product) =>
      product.kind === 'configured' &&
      product.category === category &&
      !product.archived,
  );
}

export type MonturaColor = (typeof MONTURA_COLORS)[number]['id'];
export type LeatherProductColor = (typeof RODILLERA_COLORS)[number]['id'];

export type MonturaConfig = {
  tipo: 'americana' | 'bauti';
  material: MonturaMaterial;
  color: MonturaColor;
  tamano: '18' | '19' | '20';
  acabadoAsiento: 'perforado' | 'liso';
  materialAsiento: MonturaMaterial;
  faldin: boolean;
  /** Iniciales XOR logo: no pueden estar los dos. */
  iniciales: boolean;
  inicialesTexto: string;
  inicialesColor: string;
  inicialesTipografia: string;
  logoPersonalizado: boolean;
  logoPersonalizadoImagen: string;
  /** Color de hilo del logo bordado. */
  logoPersonalizadoColor: string;
  /** Ubicación de la personalización activa (iniciales o logo). */
  personalizacionUbicacion: MonturaPersonalizacionUbicacion;
  comentarios: string;
  corte: 'tapita' | 'costura';
  portaEstriberaIngles: boolean;
};

export type CascoConfigLegacy = {
  modelo: 'h1' | 'standard';
  vicera: 'lock' | 'argentina';
  tamano: string;
  materialExterno: 'tela' | 'cuero' | 'softshell' | 'prints';
  colorCasco: string;
  colorViceraArriba: string;
  colorViceraAbajo: string;
  colorBandaVicera: string;
  colorTapones: string;
  correaje: boolean;
  correajeColor: string;
  iniciales: boolean;
  inicialesTexto: string;
  inicialesColor: string;
  inicialesTipografia: string;
  inicialesUbicacion: 'derecha' | 'izquierda';
  inicialesTamano: '14' | '16' | '18';
  bandera: boolean;
  banderaUbicacion: 'derecha' | 'izquierda' | 'frente' | 'atras';
  banderaPais: string;
  logoIcUbicacion: 'derecha' | 'izquierda';
  logoIcColorPersonalizado: boolean;
  logoIcColor: string;
  logoPersonalizado: boolean;
  logoPersonalizadoPosicion: 'derecha' | 'izquierda' | 'frente' | 'atras';
  logoPersonalizadoTamano: 'chico' | 'mediano' | 'grande';
  logoPersonalizadoImagen: string;
  /** First reference photo; kept in sync with `disenoImagenes[0]` for legacy configs. */
  disenoImagen: string;
  disenoImagenes: string[];
};

export type CascoColores = {
  top?: ColorElegido;
  peak?: ColorElegido;
  peakBand?: ColorElegido;
  underPeak?: ColorElegido;
  peakStrip?: ColorElegido;
  strap?: ColorElegido;
  airholes: ColorElegido;
  /**
   * Tela del Fit system (la parte ovalada y las dos tiras): sale de la paleta
   * del casquete, ver `cascoFitSystemPalette`. Sólo con `fitSystem`.
   */
  fitSystem?: ColorElegido;
};

/**
 * Paleta del color del Fit system: la del casquete, como en el sitio. Con
 * Print el casquete no tiene color propio y el sitio ofrece la de Tela.
 */
export function cascoFitSystemPalette(material: CascoMaterialTipo) {
  return material === 'prints' ? CASCO_PALETTE_IDS.cloth : material;
}

export type CascoSlotKind = 'iniciales' | 'bandera' | 'logoPropio';

export const CASCO_SLOT_FULL_MESSAGE =
  'Tenés que quitar una personalización para agregar esta';

export type CascoConfigV2 = {
  version: 2;
  modelo: 'h1' | 'standard';
  visera: CascoVisera;
  material: CascoMaterialTipo;
  /**
   * Material Print: la imagen del cliente (ruta de R2) que se sublima sobre la
   * tela del casquete y, por separado, de toda la visera.
   */
  printImagen?: string;
  /** Print del catálogo (mismos ids que el sitio). Excluyente con `printImagen`. */
  printCatalogoId?: string;
  /**
   * Print de antes, cuando se elegía un estampado del catálogo viejo. Sólo lo
   * traen los pedidos guardados entonces; los nuevos llevan `printCatalogoId`
   * o `printImagen`.
   */
  estampado?: CascoEstampado;
  colores: CascoColores;
  logoIconic: ColorElegido;
  iniciales?: {
    posicion: CascoPosicion;
    texto: string;
    tamano: CascoTamano;
    colorHilo: ColorElegido;
    tipografia: string;
  };
  bandera?: {
    posicion: CascoPosicion;
    pais: string;
    /** Tamaño elegido en el sitio. Las banderas cargadas antes no lo traen. */
    tamano?: CascoTamano;
  };
  logoPropio?: {
    posicion: CascoPosicion;
    imagen: string;
    tamano: CascoTamano;
    colorHilo: ColorElegido;
  };
  talle: CascoTalle | '';
  /**
   * Fit system: soporte de nuca con ruedita de ajuste. Accesorio opcional y
   * sin cargo (desde el 2026-11-29); los cascos anteriores no lo traen.
   */
  fitSystem?: boolean;
  disenoImagen: string;
  disenoImagenes: string[];
};

export type CascoConfig = CascoConfigLegacy | CascoConfigV2;

export function isNewCascoConfig(raw: unknown): raw is CascoConfigV2 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const value = raw as Record<string, unknown>;
  if (value.version === 2) return true;
  return typeof value.visera === 'string' && !('vicera' in value);
}

export function cascoKindAtSlot(
  config: CascoConfigV2,
  slot: CascoPosicion,
): CascoSlotKind | null {
  if (config.iniciales?.posicion === slot) return 'iniciales';
  if (config.bandera?.posicion === slot) return 'bandera';
  if (config.logoPropio?.posicion === slot) return 'logoPropio';
  return null;
}

export function cascoFreeSlots(
  config: CascoConfigV2,
  kind?: CascoSlotKind,
): CascoPosicion[] {
  return CASCO_POSICIONES.map((item) => item.id).filter((slot) => {
    const occupant = cascoKindAtSlot(config, slot);
    return occupant == null || occupant === kind;
  });
}

export function cascoCanEnableKind(
  config: CascoConfigV2,
  kind: CascoSlotKind,
): boolean {
  return cascoFreeSlots(config, kind).length > 0;
}

export type RodilleraConfig = {
  tipo: 'velcro' | 'doble_velcro' | 'triple_velcro' | 'hebilla';
  modelo: 'standard' | 'premium' | 'premium_bota';
  color: LeatherProductColor;
  protectorCentroColor: LeatherProductColor;
  tamano: RodilleraTalle;
  iniciales: boolean;
  inicialesTexto: string;
  inicialesColor: string;
  inicialesTipografia: string;
  inicialesUbicacion: 'izquierda' | 'derecha' | 'centro';
  inicialesTamano: 'chica' | 'mediano' | 'grande';
  bordado: boolean;
  bordadoImagen: string;
  bordadoTamano: 'chica' | 'mediano' | 'grande';
  bordadoUbicacion: 'izquierda' | 'derecha' | 'centro';
  bordadoColor: string;
};

export type BotaConfig = {
  modelo: BotaModelo;
  material: 'cuero_vaca' | 'cuero_bufalo';
  color: LeatherProductColor;
  acabado: 'brillante' | 'matte';
  medidasMode: BotaMedidasMode;
  medidas: Record<BotaMeasureId, string>;
  talle: BotaTalle | '';
  iniciales: boolean;
  inicialesTexto: string;
  inicialesColor: string;
  inicialesTipografia: string;
  inicialesUbicacion: 'izquierda' | 'derecha';
  bordado: boolean;
  bordadoImagen: string;
  bordadoUbicacion: 'izquierda' | 'derecha';
  bordadoColor: string;
  parche: boolean;
  pasadorRodillera: boolean;
  topeEspuelas: boolean;
  engrasado: boolean;
};

export type ProductConfig =
  | MonturaConfig
  | CascoConfig
  | RodilleraConfig
  | BotaConfig
  | TacoConfig;

export function defaultMontura(): MonturaConfig {
  return {
    tipo: 'americana',
    material: 'cuero_forrado',
    color: 'negro',
    tamano: '18',
    acabadoAsiento: 'liso',
    materialAsiento: 'cuero_forrado',
    faldin: true,
    iniciales: false,
    inicialesTexto: '',
    inicialesColor: DEFAULT_INITIAL_COLOR_ID,
    inicialesTipografia: FONT_DEFAULT,
    logoPersonalizado: false,
    logoPersonalizadoImagen: '',
    logoPersonalizadoColor: DEFAULT_INITIAL_COLOR_ID,
    personalizacionUbicacion: 'tapita',
    comentarios: '',
    corte: 'tapita',
    portaEstriberaIngles: false,
  };
}

function defaultCascoFabric(material: Exclude<CascoMaterialTipo, 'prints'>) {
  const color = firstCascoColor(material);
  return {
    top: color,
    peak: color,
    peakBand: color,
    underPeak: color,
    peakStrip: color,
  };
}

export function defaultCasco(): CascoConfigV2 {
  return {
    version: 2,
    modelo: 'h1',
    visera: 'argentine',
    material: 'softshell',
    colores: {
      ...defaultCascoFabric('softshell'),
      strap: firstCascoColor(CASCO_PALETTE_IDS.barbijo),
      airholes: firstCascoColor(CASCO_PALETTE_IDS.ojales),
    },
    logoIconic: firstCascoColor(CASCO_PALETTE_IDS.logoHilo),
    talle: '',
    disenoImagen: '',
    disenoImagenes: [],
  };
}

export function findPrintCatalogo(id: string | undefined) {
  return id ? PRINTS_CATALOGO.find((print) => print.id === id) : undefined;
}

/** La imagen del Print: la del catálogo o la que subió el cliente. */
export function cascoPrintUrl(c: CascoConfigV2): string {
  if (c.material !== 'prints') return '';
  const catalogo = findPrintCatalogo(c.printCatalogoId);
  return catalogo ? urlPrint(catalogo.id) : c.printImagen || '';
}

export function cascoPrintNombre(
  c: CascoConfigV2,
  lang: ConfigLang = 'es',
): string {
  if (c.material !== 'prints') return '';
  const catalogo = findPrintCatalogo(c.printCatalogoId);
  if (catalogo) return lang === 'en' ? catalogo.en : catalogo.es;
  if (c.printImagen)
    return lang === 'en' ? 'Customer image' : 'Imagen del cliente';
  return c.estampado ? estampadoLabel(c.estampado, lang) : '';
}

export function changeCascoMaterial(
  config: CascoConfigV2,
  material: CascoMaterialTipo,
): CascoConfigV2 {
  if (material === 'prints') {
    return {
      ...config,
      material,
      printImagen: config.printImagen || '',
      printCatalogoId: config.printCatalogoId,
      colores: {
        strap: config.colores.strap,
        airholes: config.colores.airholes,
        ...fitSystemAlCambiar(config, material),
      },
    };
  }
  const fabric = defaultCascoFabric(material);
  return {
    ...config,
    material,
    printImagen: undefined,
    printCatalogoId: undefined,
    estampado: undefined,
    colores: {
      ...fabric,
      peakBand: config.visera === 'argentine' ? fabric.peakBand : undefined,
      strap: config.colores.strap,
      airholes: config.colores.airholes,
      ...fitSystemAlCambiar(config, material),
    },
  };
}

/** Al cambiar de material cambia la paleta: el Fit system arranca en su primer color. */
function fitSystemAlCambiar(config: CascoConfigV2, material: CascoMaterialTipo) {
  return config.colores.fitSystem
    ? { fitSystem: firstCascoColor(cascoFitSystemPalette(material)) }
    : {};
}

export function changeCascoVisera(
  config: CascoConfigV2,
  visera: CascoVisera,
): CascoConfigV2 {
  if (visera === 'english') {
    const { peakBand: _peakBand, ...colores } = config.colores;
    return { ...config, visera, colores };
  }
  if (config.material === 'prints') return { ...config, visera };
  const peakBand =
    config.colores.peakBand?.palette === config.material
      ? config.colores.peakBand
      : firstCascoColor(config.material);
  return {
    ...config,
    visera,
    colores: { ...config.colores, peakBand },
  };
}

export function defaultRodillera(): RodilleraConfig {
  return {
    tipo: 'doble_velcro',
    modelo: 'standard',
    color: 'negro',
    protectorCentroColor: 'negro',
    tamano: 'mediano',
    iniciales: false,
    inicialesTexto: '',
    inicialesColor: DEFAULT_INITIAL_COLOR_ID,
    inicialesTipografia: FONT_DEFAULT,
    inicialesUbicacion: 'centro',
    inicialesTamano: 'mediano',
    bordado: false,
    bordadoImagen: '',
    bordadoTamano: 'mediano',
    bordadoUbicacion: 'centro',
    bordadoColor: DEFAULT_INITIAL_COLOR_ID,
  };
}

export function emptyBotaMeasures(): Record<BotaMeasureId, string> {
  return Object.fromEntries(
    BOTA_MEASURES.map((measure) => [measure.id, '']),
  ) as Record<BotaMeasureId, string>;
}

export function defaultBota(): BotaConfig {
  return {
    modelo: BOTA_BASE_MODELO,
    material: 'cuero_vaca',
    color: 'negro',
    acabado: 'brillante',
    medidasMode: 'talle',
    medidas: emptyBotaMeasures(),
    talle: '40',
    iniciales: false,
    inicialesTexto: '',
    inicialesColor: DEFAULT_INITIAL_COLOR_ID,
    inicialesTipografia: FONT_DEFAULT,
    inicialesUbicacion: 'izquierda',
    bordado: false,
    bordadoImagen: '',
    bordadoUbicacion: 'izquierda',
    bordadoColor: DEFAULT_INITIAL_COLOR_ID,
    parche: false,
    pasadorRodillera: false,
    topeEspuelas: false,
    engrasado: false,
  };
}

/** El taco como arranca en el sitio: 52", estándar y en madera natural. */
export function defaultTaco(): TacoConfig {
  return {
    tamano: 52,
    conFlex: false,
    flex: 'media',
    conPeso: false,
    peso: 190,
    conManija: false,
    manija: 'regular',
    colores: { cigarro: TACO_NATURAL, bandas: TACO_NATURAL, extremos: TACO_NATURAL, puntas: TACO_NATURAL },
    puntera: TACO_NATURAL,
    colorNumero: 'negro',
    iniciales: false,
    inicialesTexto: '',
    disenoImagenes: [],
  };
}

export function defaultConfig(kind: ConfiguredKind): ProductConfig {
  if (kind === 'montura') return defaultMontura();
  if (kind === 'casco') return defaultCasco();
  if (kind === 'rodillera') return defaultRodillera();
  if (kind === 'taco') return defaultTaco();
  return defaultBota();
}

export function configuredKindOf(product: {
  kind?: string;
  category: string;
}): ConfiguredKind | null {
  if (product.kind !== 'configured') return null;
  return KIND_BY_CATEGORY[product.category as keyof typeof KIND_BY_CATEGORY] || null;
}

export function isConfiguredProduct(product: { kind?: string }) {
  return product.kind === 'configured';
}

function must(v: unknown, label: string) {
  if (typeof v !== 'string' || !v.trim()) throw new Error(`Elegí ${label}.`);
  return v.trim();
}

function oneOf<T extends string>(
  v: unknown,
  values: readonly T[],
  label: string,
) {
  const s = must(v, label);
  if (!values.includes(s as T)) throw new Error(`${label}: opción inválida.`);
  return s as T;
}

function text(v: unknown, fallback = '') {
  return typeof v === 'string' ? v : fallback;
}

function flag(v: unknown) {
  return v === true || v === 'si' || v === 'true' || v === 1;
}

function colorId(v: unknown, label: string) {
  const id = must(v, label);
  if (!colorSwatch(id)) throw new Error(`${label}: color inválido.`);
  return id;
}

export function parseMontura(raw: unknown): MonturaConfig {
  const b =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const config: MonturaConfig = {
    tipo: oneOf(b.tipo, ['americana', 'bauti'], 'Tipo'),
    material: oneOf(
      aliasMonturaMaterial(b.material || 'cuero_forrado'),
      MONTURA_MATERIALS.map((material) => material.id),
      'Material',
    ),
    color: oneOf(
      b.color,
      MONTURA_COLORS.map((color) => color.id),
      'Color',
    ),
    tamano: oneOf(b.tamano, ['18', '19', '20'], 'Tamaño'),
    acabadoAsiento: oneOf(
      b.acabadoAsiento,
      ['perforado', 'liso'],
      'Acabado asiento',
    ),
    materialAsiento: oneOf(
      aliasMonturaMaterial(b.materialAsiento),
      MONTURA_MATERIALS.map((material) => material.id),
      'Material asiento',
    ),
    faldin: flag(b.faldin),
    iniciales: flag(b.iniciales),
    inicialesTexto: text(b.inicialesTexto).trim(),
    inicialesColor: text(b.inicialesColor, DEFAULT_INITIAL_COLOR_ID),
    // 'trajan' y no FONT_DEFAULT: es lo que mostraba un registro viejo sin el campo.
    inicialesTipografia: text(b.inicialesTipografia, 'trajan'),
    logoPersonalizado: flag(b.logoPersonalizado),
    logoPersonalizadoImagen: text(b.logoPersonalizadoImagen).trim(),
    logoPersonalizadoColor: text(
      b.logoPersonalizadoColor,
      DEFAULT_INITIAL_COLOR_ID,
    ),
    personalizacionUbicacion: aliasMonturaPersonalizacionUbicacion(
      b.personalizacionUbicacion ?? b.inicialesUbicacion,
    ),
    comentarios: text(b.comentarios).trim(),
    corte: oneOf(b.corte, ['tapita', 'costura'], 'Corte'),
    portaEstriberaIngles: flag(b.portaEstriberaIngles),
  };
  if (config.iniciales && config.logoPersonalizado) {
    throw new Error('Elegí iniciales o logo, no los dos.');
  }
  if (config.iniciales || config.logoPersonalizado) {
    oneOf(
      config.personalizacionUbicacion,
      MONTURA_PERSONALIZACION_PLACES.map((place) => place.id),
      'Ubicación',
    );
  }
  if (config.iniciales) {
    if (!config.inicialesTexto) throw new Error('Escribí las iniciales.');
    if (config.inicialesTexto.length > 24)
      throw new Error('Iniciales: máximo 24 caracteres.');
    colorId(config.inicialesColor, 'Color de iniciales');
    oneOf(
      config.inicialesTipografia,
      FONT_IDS,
      'Tipografía',
    );
  }
  if (config.logoPersonalizado) {
    requireImage(config.logoPersonalizadoImagen, 'logo personalizado');
    colorId(config.logoPersonalizadoColor, 'Color de hilo del logo');
  }
  if (config.comentarios.length > 500)
    throw new Error('Comentarios: máximo 500 caracteres.');
  return config;
}

export function parseCasco(raw: unknown): CascoConfig {
  if (isNewCascoConfig(raw)) return parseCascoV2(raw);
  return parseCascoLegacy(raw);
}

function parseChosenColor(
  raw: unknown,
  palette: string,
  label: string,
): ColorElegido {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new Error(`Elegí ${label}.`);
  const value = raw as Record<string, unknown>;
  const storedPalette = typeof value.palette === 'string' ? value.palette : '';
  if (storedPalette && storedPalette !== palette)
    throw new Error(`${label}: color de otra paleta.`);
  const position = Number(value.position);
  const color = chosenCascoColor(palette, position);
  if (!color) throw new Error(`${label}: color inválido.`);
  return color;
}

function parseCascoPosicion(raw: unknown, label: string): CascoPosicion {
  return oneOf(
    raw,
    CASCO_POSICIONES.map((item) => item.id),
    `Posición de ${label}`,
  );
}

function parseCascoTalle(raw: unknown): CascoTalle {
  if (raw === '' || raw == null) throw new Error('Elegí el talle.');
  const value =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cm = Number(value.cm);
  const talle = CASCO_TALLES.find((item) => item.cm === cm);
  if (!talle) throw new Error('Elegí el talle.');
  return {
    cm: talle.cm,
    pulgadas: talle.pulgadas,
    talleUS: talle.talleUS,
  };
}

function occupyCascoSlot(
  slots: Partial<Record<CascoPosicion, CascoSlotKind>>,
  kind: CascoSlotKind,
  posicion: CascoPosicion,
) {
  if (slots[posicion]) throw new Error(CASCO_SLOT_FULL_MESSAGE);
  slots[posicion] = kind;
}

function parseCascoV2(raw: unknown): CascoConfigV2 {
  const b =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const disenoImagenes = parseCascoDesignPhotos(b);
  const visera = oneOf(
    b.visera,
    CASCO_VISERAS.map((item) => item.id),
    'Estilo',
  );
  const material = oneOf(
    b.material,
    ['cloth', 'leather', 'softshell', 'prints'] as const,
    'Material',
  );
  if (b.modelo === 'h1' && material === 'cloth')
    throw new Error('El ICONIX homologado no se hace en tela: elegí otro material.');
  const coloresRaw =
    b.colores && typeof b.colores === 'object' && !Array.isArray(b.colores)
      ? (b.colores as Record<string, unknown>)
      : {};
  const colores: CascoColores = {
    airholes: parseChosenColor(
      coloresRaw.airholes,
      CASCO_PALETTE_IDS.ojales,
      'Tapones',
    ),
  };
  if (coloresRaw.strap)
    colores.strap = parseChosenColor(
      coloresRaw.strap,
      CASCO_PALETTE_IDS.barbijo,
      'Correaje',
    );
  let printImagen: string | undefined;
  let printCatalogoId: string | undefined;
  let estampado: CascoEstampado | undefined;
  if (material === 'prints') {
    // Una sola fuente: dibujo del catálogo, imagen propia o, en los pedidos
    // viejos, el estampado de antes, que se sigue pudiendo abrir y guardar.
    const catalogoId = text(b.printCatalogoId).trim();
    const imagen = text(b.printImagen).trim();
    if (catalogoId) {
      if (!findPrintCatalogo(catalogoId))
        throw new Error('Print: ese dibujo no está en el catálogo.');
      printCatalogoId = catalogoId;
    } else if (imagen) {
      requireImage(imagen, 'Print');
      printImagen = imagen;
    } else if (b.estampado) {
      estampado = oneOf(
        b.estampado,
        CASCO_ESTAMPADOS.map((item) => item.id),
        'Estampado',
      );
    } else {
      throw new Error('Elegí un print o subí una imagen.');
    }
  } else {
    colores.top = parseChosenColor(coloresRaw.top, material, 'Casquete');
    colores.peak = parseChosenColor(coloresRaw.peak, material, 'Visera');
    colores.underPeak = parseChosenColor(
      coloresRaw.underPeak,
      material,
      'Bajo visera',
    );
    // Opcional a propósito: los cascos guardados antes de que existiera esta
    // zona no la traen, y rechazarlos rompería su ficha y su edición. Sin el
    // dato la zona no se muestra, que es la verdad: nadie la eligió.
    if (coloresRaw.peakStrip)
      colores.peakStrip = parseChosenColor(
        coloresRaw.peakStrip,
        material,
        'Tira de visera',
      );
    if (visera === 'argentine') {
      colores.peakBand = parseChosenColor(
        coloresRaw.peakBand,
        material,
        'Banda de visera',
      );
    }
  }
  if (b.fitSystem === true && b.modelo !== 'h1')
    throw new Error('El fit system es sólo para el ICONIX homologado.');
  if (b.fitSystem === true && coloresRaw.fitSystem)
    colores.fitSystem = parseChosenColor(
      coloresRaw.fitSystem,
      cascoFitSystemPalette(material),
      'Color del fit system',
    );
  const config: CascoConfigV2 = {
    version: 2,
    modelo: oneOf(b.modelo, ['h1', 'standard'], 'Modelo'),
    visera,
    material,
    ...(printCatalogoId ? { printCatalogoId } : {}),
    ...(printImagen ? { printImagen } : {}),
    ...(estampado ? { estampado } : {}),
    colores,
    logoIconic: parseChosenColor(
      b.logoIconic,
      CASCO_PALETTE_IDS.logoHilo,
      'Logo Iconic',
    ),
    talle: parseCascoTalle(b.talle),
    ...(b.fitSystem === true ? { fitSystem: true } : {}),
    disenoImagen: disenoImagenes[0] || '',
    disenoImagenes,
  };
  const slots: Partial<Record<CascoPosicion, CascoSlotKind>> = {};
  if (b.iniciales) {
    const rawIniciales = b.iniciales as Record<string, unknown>;
    const posicion = parseCascoPosicion(rawIniciales.posicion, 'iniciales');
    const texto = text(rawIniciales.texto).trim();
    if (!texto) throw new Error('Escribí las iniciales.');
    if (texto.length > 24)
      throw new Error('Iniciales: máximo 24 caracteres.');
    occupyCascoSlot(slots, 'iniciales', posicion);
    config.iniciales = {
      posicion,
      texto,
      tamano: oneOf(
        rawIniciales.tamano,
        CASCO_TAMANOS_INICIALES[posicion].map((item) => item.id),
        'Tamaño de iniciales',
      ),
      colorHilo: parseChosenColor(
        rawIniciales.colorHilo,
        CASCO_PALETTE_IDS.logoHilo,
        'Color de hilo',
      ),
      tipografia: oneOf(
        rawIniciales.tipografia || FONT_DEFAULT,
        FONT_IDS,
        'Tipografía',
      ),
    };
  }
  if (b.bandera) {
    const rawBandera = b.bandera as Record<string, unknown>;
    const pais = text(rawBandera.pais).trim();
    if (!(COUNTRIES as readonly string[]).includes(pais))
      throw new Error('Seleccioná el país de la bandera.');
    const posicion = parseCascoPosicion(rawBandera.posicion, 'bandera');
    occupyCascoSlot(slots, 'bandera', posicion);
    config.bandera = {
      posicion,
      pais,
      ...(rawBandera.tamano
        ? { tamano: oneOf(rawBandera.tamano, ['S', 'M', 'L'] as const, 'Tamaño de la bandera') }
        : {}),
    };
  }
  if (b.logoPropio) {
    const rawLogo = b.logoPropio as Record<string, unknown>;
    const posicion = parseCascoPosicion(rawLogo.posicion, 'logo propio');
    const imagen = text(rawLogo.imagen).trim();
    requireImage(imagen, 'logo propio');
    occupyCascoSlot(slots, 'logoPropio', posicion);
    config.logoPropio = {
      posicion,
      imagen,
      tamano: oneOf(
        rawLogo.tamano,
        CASCO_TAMANOS_LOGO.map((item) => item.id),
        'Tamaño del logo propio',
      ),
      colorHilo: parseChosenColor(
        rawLogo.colorHilo,
        CASCO_PALETTE_IDS.logoHilo,
        'Color de hilo del logo propio',
      ),
    };
  }
  return config;
}

function parseCascoLegacy(raw: unknown): CascoConfigLegacy {
  const b =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const disenoImagenes = parseCascoDesignPhotos(b);
  const config: CascoConfigLegacy = {
    modelo: oneOf(b.modelo, ['h1', 'standard'], 'Modelo'),
    vicera: oneOf(b.vicera, ['lock', 'argentina'], 'Tipo de vicera'),
    tamano: oneOf(
      b.tamano,
      HELMET_SIZES.map((size) => size.id),
      'Tamaño',
    ),
    materialExterno: oneOf(
      b.materialExterno,
      HELMET_MATERIALS.map((material) => material.id),
      'Material externo',
    ),
    colorCasco: colorId(b.colorCasco, 'Color del casco'),
    colorViceraArriba: colorId(b.colorViceraArriba, 'Color vicera arriba'),
    colorViceraAbajo: colorId(b.colorViceraAbajo, 'Color vicera abajo'),
    colorBandaVicera: text(b.colorBandaVicera, 'negro'),
    colorTapones: colorId(b.colorTapones, 'Color de tapones'),
    correaje: flag(b.correaje),
    correajeColor: text(b.correajeColor, 'negro'),
    iniciales: flag(b.iniciales),
    inicialesTexto: text(b.inicialesTexto).trim(),
    inicialesColor: text(b.inicialesColor, DEFAULT_INITIAL_COLOR_ID),
    // 'trajan' y no FONT_DEFAULT: es lo que mostraba un registro viejo sin el campo.
    inicialesTipografia: text(b.inicialesTipografia, 'trajan'),
    inicialesUbicacion: oneOf(
      b.inicialesUbicacion || 'derecha',
      ['derecha', 'izquierda'],
      'Ubicación de iniciales',
    ),
    inicialesTamano: oneOf(
      b.inicialesTamano || '16',
      ['14', '16', '18'],
      'Tamaño de iniciales',
    ),
    bandera: flag(b.bandera),
    banderaUbicacion: oneOf(
      b.banderaUbicacion || 'derecha',
      ['derecha', 'izquierda', 'frente', 'atras'],
      'Ubicación de bandera',
    ),
    banderaPais: text(b.banderaPais, 'Argentina'),
    logoIcUbicacion: oneOf(
      b.logoIcUbicacion || 'derecha',
      ['derecha', 'izquierda'],
      'Ubicación del logo IC',
    ),
    logoIcColorPersonalizado: flag(b.logoIcColorPersonalizado),
    logoIcColor: text(b.logoIcColor, 'negro'),
    logoPersonalizado: flag(b.logoPersonalizado),
    logoPersonalizadoPosicion: oneOf(
      b.logoPersonalizadoPosicion || 'izquierda',
      ['derecha', 'izquierda', 'frente', 'atras'],
      'Posición del logo personalizado',
    ),
    logoPersonalizadoTamano: oneOf(
      b.logoPersonalizadoTamano || 'mediano',
      ['chico', 'mediano', 'grande'],
      'Tamaño del logo personalizado',
    ),
    logoPersonalizadoImagen: text(b.logoPersonalizadoImagen).trim(),
    disenoImagen: disenoImagenes[0] || '',
    disenoImagenes,
  };
  if (config.vicera === 'argentina')
    colorId(config.colorBandaVicera, 'Color de banda vicera');
  if (config.correaje) colorId(config.correajeColor, 'Color de correaje');
  if (config.iniciales) {
    if (!config.inicialesTexto) throw new Error('Escribí las iniciales.');
    if (config.inicialesTexto.length > 24)
      throw new Error('Iniciales: máximo 24 caracteres.');
    colorId(config.inicialesColor, 'Color de iniciales');
    oneOf(
      config.inicialesTipografia,
      FONT_IDS,
      'Tipografía',
    );
  }
  if (config.bandera) {
    if (!(COUNTRIES as readonly string[]).includes(config.banderaPais))
      throw new Error('Seleccioná el país de la bandera.');
  }
  if (config.logoIcColorPersonalizado)
    colorId(config.logoIcColor, 'Color del logo IC');
  if (config.logoPersonalizado) {
    if (!config.logoPersonalizadoImagen)
      throw new Error('Subí la imagen del logo personalizado.');
    if (!/^\/api\/images\/[a-z0-9-]+$/.test(config.logoPersonalizadoImagen))
      throw new Error('Imagen de logo inválida.');
  }
  return config;
}

function requireInitials(config: {
  iniciales: boolean;
  inicialesTexto: string;
  inicialesColor: string;
  inicialesTipografia: string;
}) {
  if (!config.iniciales) return;
  if (!config.inicialesTexto) throw new Error('Escribí las iniciales.');
  if (config.inicialesTexto.length > 24)
    throw new Error('Iniciales: máximo 24 caracteres.');
  colorId(config.inicialesColor, 'Color de iniciales');
  oneOf(
    config.inicialesTipografia,
    FONT_IDS,
    'Tipografía',
  );
}

function requireImage(value: string, label: string) {
  if (!value) throw new Error(`Subí la imagen de ${label}.`);
  if (!/^\/api\/images\/[a-z0-9-]+$/.test(value))
    throw new Error(`Imagen de ${label} inválida.`);
}

function optionalImage(value: unknown, label: string) {
  const s = text(value).trim();
  if (!s) return '';
  requireImage(s, label);
  return s;
}

export const CASCO_DISENO_MAX = 10;

function optionalImages(value: unknown, label: string, max: number): string[] {
  if (value == null) return [];
  const list = Array.isArray(value) ? value : [value];
  const urls: string[] = [];
  for (const item of list) {
    const url = optionalImage(item, label);
    if (url && !urls.includes(url)) urls.push(url);
  }
  if (urls.length > max) throw new Error(`${label}: máximo ${max} fotos.`);
  return urls;
}

function parseCascoDesignPhotos(b: Record<string, unknown>): string[] {
  const fromArray = Array.isArray(b.disenoImagenes)
    ? optionalImages(b.disenoImagenes, 'referencia del diseño', CASCO_DISENO_MAX)
    : [];
  if (fromArray.length) return fromArray;
  return optionalImages(b.disenoImagen, 'referencia del diseño', CASCO_DISENO_MAX);
}

export function configDesignPhotos(kind: ConfiguredKind, raw: ProductConfig) {
  if (kind === 'taco') return (raw as TacoConfig).disenoImagenes.filter(Boolean);
  if (kind !== 'casco') return [];
  const config = raw as CascoConfig;
  if (Array.isArray(config.disenoImagenes) && config.disenoImagenes.length)
    return config.disenoImagenes.filter(Boolean);
  return config.disenoImagen ? [config.disenoImagen] : [];
}

export function configDesignPhoto(kind: ConfiguredKind, raw: ProductConfig) {
  return configDesignPhotos(kind, raw)[0];
}

function measureValue(value: unknown, label: string) {
  const raw =
    typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : text(value).trim().replace(',', '.');
  if (!raw) throw new Error(`${label}: ingresá un número.`);
  if (!/^\d+(\.\d{1,2})?$/.test(raw))
    throw new Error(`${label}: solo números.`);
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > 200)
    throw new Error(`${label}: número inválido.`);
  return raw;
}

function requireBotaMeasures(raw: unknown): Record<BotaMeasureId, string> {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const measures = {} as Record<BotaMeasureId, string>;
  for (const measure of BOTA_MEASURES) {
    measures[measure.id] = measureValue(
      src[measure.id],
      `${measure.n}. ${measure.label}`,
    );
  }
  return measures;
}

export function parseRodillera(raw: unknown): RodilleraConfig {
  const b =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const config: RodilleraConfig = {
    tipo: oneOf(
      b.tipo,
      RODILLERA_TIPOS_TODOS.map((tipo) => tipo.id),
      'Tipo',
    ),
    modelo: oneOf(
      b.modelo,
      RODILLERA_MODELOS.map((modelo) => modelo.id),
      'Modelo',
    ),
    color: oneOf(
      b.color,
      RODILLERA_COLORS.map((color) => color.id),
      'Color',
    ),
    protectorCentroColor: oneOf(
      b.protectorCentroColor,
      RODILLERA_COLORS.map((color) => color.id),
      'Color protector centro',
    ),
    tamano: oneOf(
      b.tamano,
      RODILLERA_TALLES.map((size) => size.id),
      'Tamaño',
    ),
    iniciales: flag(b.iniciales),
    inicialesTexto: text(b.inicialesTexto).trim(),
    inicialesColor: text(b.inicialesColor, DEFAULT_INITIAL_COLOR_ID),
    // 'trajan' y no FONT_DEFAULT: es lo que mostraba un registro viejo sin el campo.
    inicialesTipografia: text(b.inicialesTipografia, 'trajan'),
    inicialesUbicacion: oneOf(
      b.inicialesUbicacion || 'centro',
      RODILLERA_PLACES.map((place) => place.id),
      'Ubicación de iniciales',
    ),
    inicialesTamano: oneOf(
      b.inicialesTamano || 'mediano',
      RODILLERA_SIZES.map((size) => size.id),
      'Tamaño de iniciales',
    ),
    bordado: flag(b.bordado),
    bordadoImagen: text(b.bordadoImagen).trim(),
    bordadoTamano: oneOf(
      b.bordadoTamano || 'mediano',
      RODILLERA_SIZES.map((size) => size.id),
      'Tamaño de bordado',
    ),
    bordadoUbicacion: oneOf(
      b.bordadoUbicacion || 'centro',
      RODILLERA_PLACES.map((place) => place.id),
      'Ubicación de bordado',
    ),
    bordadoColor: text(b.bordadoColor, DEFAULT_INITIAL_COLOR_ID),
  };
  requireInitials(config);
  if (config.bordado) {
    requireImage(config.bordadoImagen, 'bordado');
    colorId(config.bordadoColor, 'Color de hilo del bordado');
  }
  return config;
}

export function parseBota(raw: unknown): BotaConfig {
  const b =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const medidasMode = oneOf(
    b.medidasMode || 'personalizadas',
    ['personalizadas', 'talle'] as const,
    'Tipo de talle',
  );
  const config: BotaConfig = {
    modelo: oneOf(
      b.modelo,
      BOTA_MODELOS.map((modelo) => modelo.id),
      'Modelo',
    ),
    material: oneOf(
      b.material,
      BOTA_MATERIALS.map((material) => material.id),
      'Material',
    ),
    color: oneOf(
      b.color,
      BOTA_COLORS.map((color) => color.id),
      'Color',
    ),
    acabado: oneOf(
      b.acabado,
      BOTA_ACABADOS.map((acabado) => acabado.id),
      'Acabado',
    ),
    medidasMode,
    medidas:
      medidasMode === 'personalizadas'
        ? requireBotaMeasures(b.medidas)
        : emptyBotaMeasures(),
    talle:
      medidasMode === 'talle'
        ? oneOf(b.talle, BOTA_TALLES, 'Talle')
        : '',
    iniciales: flag(b.iniciales),
    inicialesTexto: text(b.inicialesTexto).trim(),
    inicialesColor: text(b.inicialesColor, DEFAULT_INITIAL_COLOR_ID),
    // 'trajan' y no FONT_DEFAULT: es lo que mostraba un registro viejo sin el campo.
    inicialesTipografia: text(b.inicialesTipografia, 'trajan'),
    inicialesUbicacion: oneOf(
      b.inicialesUbicacion || 'izquierda',
      BOTA_PLACES.map((place) => place.id),
      'Ubicación de iniciales',
    ),
    bordado: flag(b.bordado),
    bordadoImagen: text(b.bordadoImagen).trim(),
    bordadoUbicacion: oneOf(
      b.bordadoUbicacion || 'izquierda',
      BOTA_PLACES.map((place) => place.id),
      'Ubicación de bordado',
    ),
    bordadoColor: text(b.bordadoColor, DEFAULT_INITIAL_COLOR_ID),
    parche: flag(b.parche),
    pasadorRodillera: flag(b.pasadorRodillera),
    topeEspuelas: flag(b.topeEspuelas),
    engrasado: flag(b.engrasado),
  };
  requireInitials(config);
  if (config.bordado) {
    requireImage(config.bordadoImagen, 'bordado');
    colorId(config.bordadoColor, 'Color de hilo del bordado');
  }
  return config;
}

function oneOfNumber<T extends number>(
  v: unknown,
  values: readonly T[],
  label: string,
) {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !values.includes(n as T))
    throw new Error(`${label}: opción inválida.`);
  return n as T;
}

export function parseTaco(raw: unknown): TacoConfig {
  const b =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const colores =
    b.colores && typeof b.colores === 'object'
      ? (b.colores as Record<string, unknown>)
      : {};
  const config: TacoConfig = {
    tamano: oneOfNumber(b.tamano, TACO_TAMANOS, 'Tamaño'),
    conFlex: flag(b.conFlex),
    flex: oneOf(b.flex, TACO_FLEX.map((flex) => flex.id), 'Flex de la caña'),
    conPeso: flag(b.conPeso),
    peso: oneOfNumber(b.peso, TACO_PESOS, 'Peso del cigarro'),
    conManija: flag(b.conManija),
    manija: oneOf(
      b.manija,
      TACO_MANIJAS.map((manija) => manija.id),
      'Medida del grip',
    ),
    colores: Object.fromEntries(
      TACO_ZONAS.map((zona) => [
        zona.id,
        oneOf(
          colores[zona.id],
          TACO_LACAS.map((color) => color.id),
          `Color de ${zona.label.toLowerCase()}`,
        ),
      ]),
    ) as Record<TacoZona, string>,
    puntera: oneOf(
      b.puntera,
      TACO_PUNTERAS.map((color) => color.id),
      'Color de la puntera',
    ),
    colorNumero: oneOf(
      b.colorNumero,
      TACO_COLORES_NUMERO.map((color) => color.id),
      'Color del número',
    ),
    iniciales: flag(b.iniciales),
    // Sin trim al principio: un espacio es una casilla vacía con su lugar.
    inicialesTexto: text(b.inicialesTexto).toUpperCase().slice(0, TACO_INICIALES_MAX).trimEnd(),
    disenoImagenes: optionalImages(b.disenoImagenes, 'referencia del diseño', CASCO_DISENO_MAX),
  };
  if (config.iniciales && !config.inicialesTexto.trim())
    throw new Error('Escribí las iniciales.');
  if (!config.iniciales) config.inicialesTexto = '';
  return config;
}

export function parseConfig(kind: ConfiguredKind, raw: unknown): ProductConfig {
  if (kind === 'montura') return parseMontura(raw);
  if (kind === 'casco') return parseCasco(raw);
  if (kind === 'rodillera') return parseRodillera(raw);
  if (kind === 'taco') return parseTaco(raw);
  return parseBota(raw);
}

export function stockKey(kind: ConfiguredKind, raw: ProductConfig) {
  if (kind === 'montura') {
    const c = raw as MonturaConfig;
    return JSON.stringify({
      tipo: c.tipo,
      material: aliasMonturaMaterial(c.material) as MonturaMaterial,
      color: c.color,
      tamano: c.tamano,
      acabadoAsiento: c.acabadoAsiento,
      materialAsiento: aliasMonturaMaterial(
        c.materialAsiento,
      ) as MonturaMaterial,
      faldin: c.faldin,
      corte: c.corte,
      portaEstriberaIngles: c.portaEstriberaIngles,
    });
  }
  if (kind === 'rodillera') {
    const c = raw as RodilleraConfig;
    return JSON.stringify({
      tipo: c.tipo,
      modelo: c.modelo,
      color: c.color,
      protectorCentroColor: c.protectorCentroColor,
      tamano: c.tamano,
    });
  }
  if (kind === 'taco') {
    // Las iniciales no entran: se graban al entregar, igual que en el resto.
    const c = raw as TacoConfig;
    return JSON.stringify({
      tamano: c.tamano,
      // Lo que no se eligió es el estándar, guarde el valor que guarde.
      flex: c.conFlex ? c.flex : '',
      peso: c.conPeso ? c.peso : '',
      manija: c.conManija ? c.manija : '',
      colores: TACO_ZONAS.map((zona) => c.colores[zona.id]),
      puntera: c.puntera,
      colorNumero: c.colorNumero,
    });
  }
  if (kind === 'bota') {
    const c = raw as BotaConfig;
    const medidasMode = c.medidasMode || 'personalizadas';
    return JSON.stringify({
      modelo: c.modelo,
      material: c.material,
      color: c.color,
      acabado: c.acabado,
      ...(medidasMode === 'talle'
        ? { talle: c.talle }
        : { medidas: c.medidas }),
      parche: c.parche,
      pasadorRodillera: c.pasadorRodillera,
      topeEspuelas: c.topeEspuelas,
      engrasado: c.engrasado,
    });
  }
  const c = raw as CascoConfig;
  if (isNewCascoConfig(c)) {
    const colorRef = (color?: ColorElegido) =>
      color ? `${color.palette}:${color.position}` : '';
    return JSON.stringify({
      version: 2,
      modelo: c.modelo,
      visera: c.visera,
      material: c.material,
      talle: c.talle && typeof c.talle === 'object' ? c.talle.cm : '',
      estampado: c.material === 'prints' ? c.estampado || '' : '',
      // Sin print no se agrega la clave, para no cambiar la del stock que ya
      // existe. El del catálogo agrupa por id: el mismo dibujo es el mismo casco.
      ...(c.material === 'prints'
        ? c.printCatalogoId
          ? { print: `catalogo:${c.printCatalogoId}` }
          : c.printImagen
            ? { print: c.printImagen }
            : {}
        : {}),
      top: colorRef(c.colores.top),
      peak: colorRef(c.colores.peak),
      peakBand:
        c.visera === 'argentine' && c.material !== 'prints'
          ? colorRef(c.colores.peakBand)
          : '',
      underPeak: colorRef(c.colores.underPeak),
      // Sólo si tiene color: el stock cargado antes de esta zona no la trae, y
      // un campo vacío de más cambiaría su clave.
      ...(c.colores.peakStrip
        ? { peakStrip: colorRef(c.colores.peakStrip) }
        : {}),
      strap: colorRef(c.colores.strap),
      airholes: colorRef(c.colores.airholes),
      // Sólo si lo lleva, por lo mismo: no cambiar la clave del stock ya cargado.
      ...(c.fitSystem
        ? { fitSystem: c.colores.fitSystem ? colorRef(c.colores.fitSystem) : true }
        : {}),
    });
  }
  return JSON.stringify({
    modelo: c.modelo,
    vicera: c.vicera,
    tamano: c.tamano,
    materialExterno: c.materialExterno,
    colorCasco: c.colorCasco,
    colorViceraArriba: c.colorViceraArriba,
    colorViceraAbajo: c.colorViceraAbajo,
    colorBandaVicera: c.vicera === 'argentina' ? c.colorBandaVicera : '',
    colorTapones: c.colorTapones,
    correaje: c.correaje,
    correajeColor: c.correaje ? c.correajeColor : '',
  });
}

export function colorName(id: string, lang: ConfigLang = 'es') {
  const swatch = colorSwatch(id);
  if (!swatch) return id;
  if (lang === 'en') return swatch.nameEn || swatch.name;
  return swatch.name;
}

function fontName(id: string) {
  return (
    FONTS.find((font) => font.id === id)?.label ||
    LEGACY_FONTS.find((font) => font.id === id)?.label ||
    id
  );
}

export function configLabels(
  kind: ConfiguredKind,
  raw: ProductConfig,
  lang: ConfigLang = 'es',
) {
  const yes = lang === 'en' ? 'Yes' : 'Sí';
  const no = lang === 'en' ? 'No' : 'No';
  const withWord = lang === 'en' ? 'With' : 'Con';
  const without = lang === 'en' ? 'Without' : 'Sin';
  const labels: Record<string, string> = {};
  const key = (es: string, en: string) => (lang === 'en' ? en : es);
  if (kind === 'montura') {
    const c = raw as MonturaConfig;
    labels[key('Tipo', 'Type')] =
      c.tipo === 'americana' ? 'Americana' : 'Bauti';
    labels[key('Material', 'Material')] = monturaMaterialLabel(c.material, lang);
    labels[key('Color', 'Color')] = monturaColorLabel(c.color, lang);
    labels[key('Tamaño', 'Size')] = c.tamano;
    labels[key('Acabado asiento', 'Seat finish')] =
      c.acabadoAsiento === 'perforado'
        ? lang === 'en'
          ? 'Perforated'
          : 'Perforado'
        : lang === 'en'
          ? 'Smooth'
          : 'Liso';
    labels[key('Material asiento', 'Seat material')] = monturaMaterialLabel(
      c.materialAsiento,
      lang,
    );
    labels[key('Faldín', 'Skirt')] = c.faldin ? withWord : without;
    labels[key('Corte', 'Cut')] =
      c.corte === 'tapita'
        ? lang === 'en'
          ? 'Flap'
          : 'Tapita'
        : lang === 'en'
          ? 'Stitch'
          : 'Costura';
    labels[key('Porta estribera inglés', 'English stirrup holder')] =
      c.portaEstriberaIngles ? yes : no;
    const placeLabel = {
      tapita: lang === 'en' ? 'Flap tip' : 'Tapita',
      faldon: lang === 'en' ? 'Skirt flap' : 'Faldón',
    }[c.personalizacionUbicacion];
    if (c.iniciales) {
      labels[key('Iniciales', 'Initials')] = c.inicialesTexto;
      labels[key('Color iniciales', 'Initials color')] = colorName(
        c.inicialesColor,
        lang,
      );
      labels[key('Tipografía', 'Typography')] = fontName(c.inicialesTipografia);
      labels[key('Ubicación iniciales', 'Initials placement')] = placeLabel;
    }
    if (c.logoPersonalizado) {
      labels[key('Logo personalizado', 'Custom logo')] = yes;
      labels[key('Ubicación logo', 'Logo placement')] = placeLabel;
      labels[key('Color de hilo logo', 'Logo thread color')] = colorName(
        c.logoPersonalizadoColor,
        lang,
      );
    }
    if (c.comentarios) {
      labels[key('Comentarios', 'Comments')] = c.comentarios;
    }
    return labels;
  }
  if (kind === 'rodillera') {
    const c = raw as RodilleraConfig;
    const tipoEn: Record<string, string> = {
      velcro: 'Velcro',
      doble_velcro: 'Double velcro',
      triple_velcro: 'Triple velcro',
      hebilla: 'Velcro & buckle',
    };
    const colorEn: Record<string, string> = {
      negro: 'Black',
      tabaco: 'Tobacco',
      chocolate: 'Chocolate',
      blanco: 'White',
    };
    const sizeEn: Record<string, string> = {
      chica: 'Small',
      mediano: 'Medium',
      grande: 'Large',
    };
    const placeEn: Record<string, string> = {
      izquierda: 'Left',
      derecha: 'Right',
      centro: 'Center',
    };
    labels[key('Tipo', 'Type')] =
      lang === 'en'
        ? tipoEn[c.tipo] || c.tipo
        : RODILLERA_TIPOS_TODOS.find((tipo) => tipo.id === c.tipo)?.label || c.tipo;
    labels[key('Modelo', 'Model')] =
      lang === 'en'
        ? RODILLERA_MODELOS_EN[c.modelo] || c.modelo
        : RODILLERA_MODELOS.find((modelo) => modelo.id === c.modelo)?.label ||
          c.modelo;
    labels[key('Color', 'Color')] =
      lang === 'en'
        ? colorEn[c.color] || c.color
        : RODILLERA_COLORS.find((color) => color.id === c.color)?.label ||
          c.color;
    labels[key('Protector centro', 'Center protector')] =
      lang === 'en'
        ? colorEn[c.protectorCentroColor] || c.protectorCentroColor
        : RODILLERA_COLORS.find((color) => color.id === c.protectorCentroColor)
            ?.label || c.protectorCentroColor;
    {
      const talle = RODILLERA_TALLES.find((size) => size.id === c.tamano);
      labels[key('Tamaño', 'Size')] =
        (lang === 'en' ? talle?.en : talle?.label) || c.tamano;
    }
    if (c.iniciales) {
      const sizeLabel =
        lang === 'en'
          ? sizeEn[c.inicialesTamano] || c.inicialesTamano
          : RODILLERA_SIZES.find((size) => size.id === c.inicialesTamano)
              ?.label || c.inicialesTamano;
      labels[key('Iniciales', 'Initials')] = `${c.inicialesTexto} · ${sizeLabel}`;
      labels[key('Color iniciales', 'Initials color')] = colorName(
        c.inicialesColor,
        lang,
      );
      labels[key('Tipografía', 'Typography')] = fontName(c.inicialesTipografia);
      labels[key('Ubicación iniciales', 'Initials placement')] =
        lang === 'en'
          ? placeEn[c.inicialesUbicacion] || c.inicialesUbicacion
          : RODILLERA_PLACES.find((place) => place.id === c.inicialesUbicacion)
              ?.label || c.inicialesUbicacion;
    }
    if (c.bordado) {
      labels[key('Bordado', 'Embroidery')] =
        lang === 'en'
          ? sizeEn[c.bordadoTamano] || c.bordadoTamano
          : RODILLERA_SIZES.find((size) => size.id === c.bordadoTamano)?.label ||
            c.bordadoTamano;
      labels[key('Ubicación bordado', 'Embroidery placement')] =
        lang === 'en'
          ? placeEn[c.bordadoUbicacion] || c.bordadoUbicacion
          : RODILLERA_PLACES.find((place) => place.id === c.bordadoUbicacion)
              ?.label || c.bordadoUbicacion;
      labels[key('Color bordado', 'Embroidery color')] = colorName(
        c.bordadoColor,
        lang,
      );
    }
    return labels;
  }
  if (kind === 'taco') {
    const c = raw as TacoConfig;
    const opcion = (lista: readonly { id: string; label: string; labelEn: string }[], id: string) => {
      const item = lista.find((o) => o.id === id);
      return item ? (lang === 'en' ? item.labelEn : item.label) : id;
    };
    const color = (item: { name: string; nameEn: string } | undefined, id: string) =>
      item ? (lang === 'en' ? item.nameEn : item.name) : id;
    labels[key('Tamaño', 'Size')] = `${c.tamano}"`;
    const estandar = key('Estándar', 'Standard');
    labels[key('Flex de la caña', 'Cane stiffness')] = c.conFlex
      ? opcion(TACO_FLEX, c.flex)
      : estandar;
    labels[key('Peso del cigarro', 'Head weight')] = c.conPeso ? `${c.peso} g` : estandar;
    labels[key('Grip', 'Grip size')] = c.conManija
      ? opcion(TACO_MANIJAS, c.manija)
      : estandar;
    for (const zona of TACO_ZONAS) {
      labels[lang === 'en' ? zona.labelEn : zona.label] = color(
        tacoLaca(c.colores[zona.id]),
        c.colores[zona.id],
      );
    }
    const pintadas = tacoZonasPintadas(c.colores);
    labels[key('Pintura', 'Paint')] = pintadas.length
      ? pintadas.map((zona) => (lang === 'en' ? zona.labelEn : zona.label)).join(', ')
      : key('Sin pintar', 'Unpainted');
    labels[key('Puntera', 'Binding')] = color(tacoPuntera(c.puntera), c.puntera);
    labels[key('Color del número', 'Number color')] = opcion(TACO_COLORES_NUMERO, c.colorNumero);
    labels[key('Iniciales', 'Initials')] = c.iniciales
      ? c.inicialesTexto
          .split('')
          .map((letra) => (letra.trim() ? letra : '·'))
          .join(' ')
      : without;
    return labels;
  }
  if (kind === 'bota') {
    const c = raw as BotaConfig;
    const modeloEn: Record<string, string> = {
      standard_doble_cuero: 'Classic double leather',
      standard_triple_cuero: 'Classic triple leather',
      polo_argentino_doble_cuero: 'Premium double leather',
      polo_argentino_triple_cuero: 'Premium triple leather',
      texanas: 'Western boots',
    };
    const materialEn: Record<string, string> = {
      cuero_vaca: 'Cow leather',
      cuero_bufalo: 'Buffalo leather',
    };
    const colorEn: Record<string, string> = {
      negro: 'Black',
      tabaco: 'Tobacco',
      chocolate: 'Chocolate',
      blanco: 'White',
    };
    const acabadoEn: Record<string, string> = {
      brillante: 'Glossy',
      matte: 'Matte',
    };
    const measureEn: Record<string, string> = {
      altoCana: 'Shaft height',
      largoPie: 'Foot length',
      contornoSuperior: 'Upper circumference',
      contornoMedio: 'Mid circumference',
      contornoTobillo: 'Ankle circumference',
      contornoTalon: 'Heel circumference',
      contornoEmpeine: 'Instep circumference',
    };
    const placeEn: Record<string, string> = {
      izquierda: 'Left',
      derecha: 'Right',
    };
    labels[key('Modelo', 'Model')] =
      lang === 'en'
        ? modeloEn[c.modelo] || c.modelo
        : BOTA_MODELOS.find((modelo) => modelo.id === c.modelo)?.label ||
          c.modelo;
    labels[key('Material', 'Material')] =
      lang === 'en'
        ? materialEn[c.material] || c.material
        : BOTA_MATERIALS.find((material) => material.id === c.material)?.label ||
          c.material;
    labels[key('Color', 'Color')] =
      lang === 'en'
        ? colorEn[c.color] || c.color
        : BOTA_COLORS.find((color) => color.id === c.color)?.label || c.color;
    labels[key('Acabado', 'Finish')] =
      lang === 'en'
        ? acabadoEn[c.acabado] || c.acabado
        : BOTA_ACABADOS.find((acabado) => acabado.id === c.acabado)?.label ||
          c.acabado;
    if ((c.medidasMode || 'personalizadas') === 'talle') {
      labels[key('Talle', 'Size')] = c.talle || '—';
    } else {
      labels[key('A medida', 'Made to measure')] = yes;
      for (const measure of BOTA_MEASURES) {
        const measureKey =
          lang === 'en'
            ? `${measure.n}. ${measureEn[measure.id] || measure.label}`
            : `${measure.n}. ${measure.label}`;
        labels[measureKey] = c.medidas[measure.id] || '—';
      }
    }
    labels[key('Parche', 'Patch')] = c.parche ? withWord : without;
    labels[key('Pasador rodillera', 'Knee pad strap')] = c.pasadorRodillera
      ? withWord
      : without;
    labels[key('Tope espuelas', 'Spur stop')] = c.topeEspuelas
      ? withWord
      : without;
    labels[key('Engrasado', 'Oiled')] = c.engrasado ? yes : no;
    if (c.iniciales) {
      labels[key('Iniciales', 'Initials')] = c.inicialesTexto;
      labels[key('Color iniciales', 'Initials color')] = colorName(
        c.inicialesColor,
        lang,
      );
      labels[key('Tipografía', 'Typography')] = fontName(c.inicialesTipografia);
      labels[key('Ubicación iniciales', 'Initials placement')] =
        lang === 'en'
          ? placeEn[c.inicialesUbicacion] || c.inicialesUbicacion
          : BOTA_PLACES.find((place) => place.id === c.inicialesUbicacion)
              ?.label || c.inicialesUbicacion;
    }
    if (c.bordado) {
      labels[key('Bordado', 'Embroidery')] =
        lang === 'en'
          ? placeEn[c.bordadoUbicacion] || c.bordadoUbicacion
          : BOTA_PLACES.find((place) => place.id === c.bordadoUbicacion)
              ?.label || c.bordadoUbicacion;
      labels[key('Color bordado', 'Embroidery color')] = colorName(
        c.bordadoColor,
        lang,
      );
    }
    return labels;
  }
  const c = raw as CascoConfig;
  if (isNewCascoConfig(c)) {
    labels[key('Modelo', 'Model')] =
      c.modelo === 'h1'
        ? lang === 'en'
          ? 'ICONIX Certified'
          : 'ICONIX homologado'
        : lang === 'en'
          ? 'Standard uncertified'
          : 'Standard sin homologar';
    labels[key('Estilo', 'Style')] = viseraLabel(c.visera, lang);
    labels[key('Material', 'Material')] = materialLabel(c.material, lang);
    if (c.material === 'prints' && (c.printCatalogoId || c.printImagen))
      labels[key('Print', 'Print')] = cascoPrintNombre(c, lang);
    else if (c.material === 'prints' && c.estampado)
      labels[key('Estampado', 'Print')] = estampadoLabel(c.estampado, lang);
    if (c.colores.top)
      labels[key('Casquete', 'Shell')] = cascoChosenColorName(
        c.colores.top,
        lang,
      );
    if (c.colores.peak)
      labels[key('Visera', 'Peak')] = cascoChosenColorName(
        c.colores.peak,
        lang,
      );
    if (c.visera === 'argentine' && c.colores.peakBand)
      labels[key('Banda de visera', 'Peak band')] = cascoChosenColorName(
        c.colores.peakBand,
        lang,
      );
    if (c.colores.underPeak)
      labels[key('Bajo visera', 'Under peak')] = cascoChosenColorName(
        c.colores.underPeak,
        lang,
      );
    if (c.colores.peakStrip)
      labels[key('Tira de visera', 'Peak strip')] = cascoChosenColorName(
        c.colores.peakStrip,
        lang,
      );
    labels[key('Correaje', 'Chin strap')] = c.colores.strap
      ? cascoChosenColorName(c.colores.strap, lang)
      : lang === 'en'
        ? 'No chin strap'
        : 'Sin correaje';
    labels[key('Tapones', 'Airholes')] = cascoChosenColorName(
      c.colores.airholes,
      lang,
    );
    labels[key('Logo Iconic', 'Iconic logo')] = cascoChosenColorName(
      c.logoIconic,
      lang,
    );
    labels[key('Ubicación logo Iconic', 'Iconic logo placement')] =
      lang === 'en' ? 'Right side' : 'Lado derecho';
    labels[key('Talle', 'Size')] =
      c.talle && typeof c.talle === 'object'
        ? talleLabel(c.talle)
        : lang === 'en'
          ? 'Not selected'
          : 'Sin elegir';
    labels[key('Fit system', 'Fit system')] = c.fitSystem
      ? [
          lang === 'en' ? 'Yes' : 'Sí',
          c.colores.fitSystem ? cascoChosenColorName(c.colores.fitSystem, lang) : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : 'No';
    if (c.iniciales) {
      labels[key('Iniciales', 'Initials')] =
        `${c.iniciales.texto} · ${inicialesMm(c.iniciales.posicion, c.iniciales.tamano)} mm`;
      labels[key('Ubicación iniciales', 'Initials placement')] = posicionLabel(
        c.iniciales.posicion,
        lang,
      );
      labels[key('Color de hilo', 'Thread color')] = cascoChosenColorName(
        c.iniciales.colorHilo,
        lang,
      );
      labels[key('Tipografía', 'Typography')] = fontName(c.iniciales.tipografia);
    }
    if (c.bandera) {
      labels[key('Bandera', 'Flag')] = c.bandera.tamano
        ? `${c.bandera.pais} · ${{ S: lang === 'en' ? 'Small' : 'Chico', M: lang === 'en' ? 'Medium' : 'Mediano', L: lang === 'en' ? 'Large' : 'Grande' }[c.bandera.tamano]}`
        : c.bandera.pais;
      labels[key('Ubicación bandera', 'Flag placement')] = posicionLabel(
        c.bandera.posicion,
        lang,
      );
    }
    if (c.logoPropio) {
      labels[key('Logo propio', 'Custom logo')] =
        `${logoTamanoLabel(c.logoPropio.tamano, lang)} · ${posicionLabel(c.logoPropio.posicion, lang)}`;
      labels[key('Color logo propio', 'Custom logo color')] =
        cascoChosenColorName(c.logoPropio.colorHilo, lang);
    }
    const designCount = configDesignPhotos('casco', c).length;
    if (designCount === 1)
      labels[key('Diseño', 'Design')] =
        lang === 'en' ? 'Attached image' : 'Imagen adjunta';
    else if (designCount > 1)
      labels[key('Diseño', 'Design')] =
        lang === 'en'
          ? `${designCount} attached images`
          : `${designCount} imágenes adjuntas`;
    return labels;
  }
  labels[key('Modelo', 'Model')] =
    c.modelo === 'h1'
      ? lang === 'en'
        ? 'ICONIX Certified'
        : 'ICONIX homologado'
      : lang === 'en'
        ? 'Standard uncertified'
        : 'Standard sin homologar';
  labels[key('Tipo de vicera', 'Peak type')] =
    c.vicera === 'lock'
      ? 'Lock/English'
      : lang === 'en'
        ? 'Argentine'
        : 'Argentina';
  labels[key('Tamaño', 'Size')] =
    HELMET_SIZES.find((size) => size.id === c.tamano)?.label || c.tamano;
  const helmetMaterialEn: Record<string, string> = {
    tela: 'Cloth',
    cuero: 'Leather',
    softshell: 'Softshell',
    prints: 'Print',
  };
  labels[key('Material externo', 'Outer material')] =
    lang === 'en'
      ? helmetMaterialEn[c.materialExterno] || c.materialExterno
      : HELMET_MATERIALS.find((material) => material.id === c.materialExterno)
          ?.label || c.materialExterno;
  labels[key('Color casco', 'Helmet color')] = colorName(c.colorCasco, lang);
  labels[key('Vicera arriba', 'Peak top')] = colorName(c.colorViceraArriba, lang);
  labels[key('Vicera abajo', 'Peak underside')] = colorName(
    c.colorViceraAbajo,
    lang,
  );
  if (c.vicera === 'argentina')
    labels[key('Banda vicera', 'Peak band')] = colorName(
      c.colorBandaVicera,
      lang,
    );
  labels[key('Tapones', 'Airholes')] = colorName(c.colorTapones, lang);
  labels[key('Correaje', 'Chin strap')] = c.correaje
    ? colorName(c.correajeColor, lang)
    : lang === 'en'
      ? 'No chin strap'
      : 'Sin correaje';
  labels[key('Logo IC', 'IC logo')] =
    c.logoIcUbicacion === 'derecha'
      ? lang === 'en'
        ? 'Right'
        : 'Derecha'
      : lang === 'en'
        ? 'Left'
        : 'Izquierda';
  if (c.logoIcColorPersonalizado)
    labels[key('Color logo IC', 'IC logo color')] = colorName(
      c.logoIcColor,
      lang,
    );
  if (c.iniciales) {
    labels[key('Iniciales', 'Initials')] =
      `${c.inicialesTexto} · ${c.inicialesTamano} mm`;
    labels[key('Color iniciales', 'Initials color')] = colorName(
      c.inicialesColor,
      lang,
    );
    labels[key('Tipografía', 'Typography')] = fontName(c.inicialesTipografia);
    labels[key('Ubicación iniciales', 'Initials placement')] =
      c.inicialesUbicacion === 'derecha'
        ? lang === 'en'
          ? 'Right'
          : 'Derecha'
        : lang === 'en'
          ? 'Left'
          : 'Izquierda';
  }
  if (c.bandera) {
    labels[key('Bandera', 'Flag')] = c.banderaPais;
    labels[key('Ubicación bandera', 'Flag placement')] = {
      derecha: lang === 'en' ? 'Right' : 'Derecha',
      izquierda: lang === 'en' ? 'Left' : 'Izquierda',
      frente: lang === 'en' ? 'Front' : 'Frente',
      atras: lang === 'en' ? 'Back' : 'Atrás',
    }[c.banderaUbicacion];
  }
  if (c.logoPersonalizado) {
    labels[key('Logo personalizado', 'Custom logo')] = c.logoPersonalizadoTamano;
    labels[key('Posición logo', 'Logo position')] = {
      derecha: lang === 'en' ? 'Right' : 'Derecha',
      izquierda: lang === 'en' ? 'Left' : 'Izquierda',
      frente: lang === 'en' ? 'Front' : 'Frente',
      atras: lang === 'en' ? 'Back' : 'Atrás',
    }[c.logoPersonalizadoPosicion];
  }
  const designCount = configDesignPhotos('casco', c).length;
  if (designCount === 1)
    labels[key('Diseño', 'Design')] =
      lang === 'en' ? 'Attached image' : 'Imagen adjunta';
  else if (designCount > 1)
    labels[key('Diseño', 'Design')] =
      lang === 'en'
        ? `${designCount} attached images`
        : `${designCount} imágenes adjuntas`;
  return labels;
}

export function extraCharges(
  kind: ConfiguredKind,
  raw: ProductConfig,
  pricing: ConfiguredPricing = emptyPricing(),
) {
  return selectedPriceKeys(kind, raw).map((id) => ({
    id,
    label: pricedLabel(kind, id),
    extra: pricePoint(pricing, id),
  }));
}

export function extraTotals(
  kind: ConfiguredKind,
  raw: ProductConfig,
  pricing: ConfiguredPricing = emptyPricing(),
) {
  return extraCharges(kind, raw, pricing).reduce(
    (sum, charge) => ({
      price: sum.price + charge.extra.price,
      cost: sum.cost + charge.extra.cost,
      pending: sum.pending || charge.extra.pending,
    }),
    { price: 0, cost: 0, pending: false },
  );
}

/** Costo unitario de una unidad en stock: el especial de la carga, o base del producto + extras de su combinación. */
export function stockUnitCost(
  product: {
    kind?: string;
    category: string;
    cost: number;
    pricing?: ConfiguredPricing;
    attributes?: Record<string, string>;
  },
  config: Record<string, unknown> = {},
  special = 0,
) {
  if (special > 0) return { cost: special, pending: false };
  const basePending = product.attributes?.Costo === 'Pendiente de definir';
  const kind = configuredKindOf(product);
  if (!kind) return { cost: product.cost, pending: basePending };
  try {
    const extras = extraTotals(
      kind,
      parseConfig(kind, config),
      product.pricing || emptyPricing(),
    );
    return {
      cost: product.cost + extras.cost,
      pending: basePending || extras.pending,
    };
  } catch {
    return { cost: product.cost, pending: true };
  }
}

export function adjustedConfiguredPrices(
  kind: ConfiguredKind,
  previousRaw: unknown,
  next: ProductConfig,
  pricing: ConfiguredPricing,
  unitPrice: number,
  unitCost: number,
  /** % de lista (bp) que también descuenta los extras. */
  extrasDiscount = 0,
) {
  const nextExtras = extraTotals(kind, next, pricing);
  let previousExtras = { price: 0, cost: 0, pending: false };
  try {
    previousExtras = extraTotals(kind, parseConfig(kind, previousRaw), pricing);
  } catch {
    return { unit_price: unitPrice, unit_cost: unitCost };
  }
  return {
    unit_price: Math.max(
      0,
      unitPrice +
        discounted(nextExtras.price, extrasDiscount) -
        discounted(previousExtras.price, extrasDiscount),
    ),
    unit_cost: Math.max(0, unitCost + nextExtras.cost - previousExtras.cost),
  };
}

export const STOCK_PLACES = [
  { id: 'ivan', label: 'Ivan' },
  { id: 'kriko', label: 'Kriko' },
] as const;
export type StockPlace = (typeof STOCK_PLACES)[number]['id'];

export function stockPlaceLabel(id: string) {
  return STOCK_PLACES.find((place) => place.id === id)?.label || 'Sin ubicación';
}

export function stockForConfig(
  movements: {
    product_id: string;
    config_key?: string;
    quantity: number;
    location?: string;
  }[],
  productId: string,
  key: string,
  location?: string,
) {
  return movements
    .filter(
      (movement) =>
        movement.product_id === productId &&
        (movement.config_key || '') === key &&
        (location === undefined || (movement.location || '') === location),
    )
    .reduce((sum, movement) => sum + movement.quantity, 0);
}

export function stockAtPlace(
  movements: { product_id: string; quantity: number; location?: string }[],
  productId: string,
  location: string,
) {
  return movements
    .filter(
      (movement) =>
        movement.product_id === productId &&
        (movement.location || '') === location,
    )
    .reduce((sum, movement) => sum + movement.quantity, 0);
}

export function stockByConfig(
  movements: {
    product_id: string;
    config_key?: string;
    quantity: number;
    location?: string;
    supplier_id?: string;
    config?: Record<string, unknown>;
  }[],
  productId: string,
) {
  const rows = new Map<
    string,
    {
      quantity: number;
      location: string;
      supplier_id: string;
      config: Record<string, unknown>;
      config_key: string;
    }
  >();
  for (const movement of movements) {
    if (movement.product_id !== productId) continue;
    const location = movement.location || '';
    const config_key = movement.config_key || '';
    const key = `${config_key}\t${location}`;
    const prev = rows.get(key);
    const config =
      movement.config && Object.keys(movement.config).length
        ? movement.config
        : prev?.config || {};
    const supplier_id =
      movement.quantity > 0 && movement.supplier_id
        ? movement.supplier_id
        : prev?.supplier_id || movement.supplier_id || '';
    rows.set(key, {
      quantity: (prev?.quantity || 0) + movement.quantity,
      location,
      supplier_id,
      config,
      config_key: config_key || prev?.config_key || '',
    });
  }
  return [...rows.entries()]
    .map(([key, row]) => ({ key, ...row }))
    .filter((row) => row.quantity !== 0)
    .sort(
      (a, b) =>
        b.quantity - a.quantity ||
        a.location.localeCompare(b.location) ||
        a.key.localeCompare(b.key),
    );
}

export type StockReservation = {
  orderId: string;
  orderNumber: string;
  quantity: number;
  loadId?: string;
  loadIds?: string[];
};

export type StockHold = {
  orderId: string;
  orderNumber: string;
  productId: string;
  configKey: string;
  location: string;
  quantity: number;
  /** Carga elegida en el pedido; sin carga se reserva de la más vieja. */
  loadId?: string;
  /** Varias cargas cuando el ítem sale de más de un ingreso. */
  loadIds?: string[];
};

/** Normaliza la(s) carga(s) elegida(s) en un ítem (soporta el campo viejo). */
export function stockLoadIdsOf(selections: {
  stock_load_id?: string;
  stock_load_ids?: string[];
}): string[] {
  const fromList = Array.isArray(selections.stock_load_ids)
    ? selections.stock_load_ids.filter(
        (id): id is string => typeof id === 'string' && !!id,
      )
    : [];
  if (fromList.length) return [...new Set(fromList)];
  if (selections.stock_load_id) return [selections.stock_load_id];
  return [];
}

/**
 * Reparte `quantity` entre las cargas elegidas en orden (FIFO).
 * Si no alcanza, devuelve lo que pudo; el caller compara la suma.
 */
export function allocateStockLoads(
  loadIds: string[],
  balances: Map<string, number>,
  quantity: number,
): { loadId: string; quantity: number }[] {
  if (quantity <= 0 || !loadIds.length) return [];
  const out: { loadId: string; quantity: number }[] = [];
  let left = quantity;
  for (const loadId of loadIds) {
    if (left <= 0) break;
    const avail = Math.max(0, balances.get(loadId) ?? 0);
    const take = Math.min(avail, left);
    if (take <= 0) continue;
    out.push({ loadId, quantity: take });
    left -= take;
  }
  return out;
}

function holdLoadIds(hold: { loadId?: string; loadIds?: string[] }) {
  if (hold.loadIds?.length) return hold.loadIds;
  if (hold.loadId) return [hold.loadId];
  return [];
}

export type StockAvailabilityRow = {
  key: string;
  config_key: string;
  quantity: number;
  reserved: number;
  available: number;
  location: string;
  supplier_id: string;
  config: Record<string, unknown>;
  reservations: StockReservation[];
};

export function itemStockHold(
  item: {
    product_id: string;
    quantity: number;
    selections: {
      from_stock?: boolean;
      config?: Record<string, unknown>;
      location?: string;
      stock_load_id?: string;
      stock_load_ids?: string[];
      make_to_order?: boolean;
    };
  },
  kind: ConfiguredKind | null,
  order: { id: string; number: string },
): StockHold | null {
  if (item.quantity <= 0) return null;
  if (item.selections.make_to_order) return null;
  const cabezadaRiendas =
    !kind && item.selections.config
      ? (() => {
          const raw = item.selections.config as { riendas?: unknown };
          return (
            raw.riendas === 1 ||
            raw.riendas === 2 ||
            raw.riendas === '1' ||
            raw.riendas === '2'
          );
        })()
      : false;
  // Configured / cabezada: only reserve units taken from stock.
  // Plain SKUs always reserve against warehouse (same as delivery deduction).
  if (!item.selections.from_stock && (kind || cabezadaRiendas)) return null;
  let configKey = '';
  if (kind && item.selections.config) {
    try {
      configKey = stockKey(kind, parseConfig(kind, item.selections.config));
    } catch {
      return null;
    }
  } else if (cabezadaRiendas && item.selections.config) {
    try {
      configKey = cabezadaStockKey(
        parseCabezadaConfig(item.selections.config),
      );
    } catch {
      return null;
    }
  }
  const loadIds = stockLoadIdsOf(item.selections);
  return {
    orderId: order.id,
    orderNumber: order.number,
    productId: item.product_id,
    configKey,
    location: item.selections.location || '',
    quantity: item.quantity,
    ...(loadIds.length === 1
      ? { loadId: loadIds[0], loadIds }
      : loadIds.length > 1
        ? { loadIds }
        : {}),
  };
}

export function reservedHolds(
  orders: {
    id: string;
    number: string;
    archived: number;
    deleted?: number;
    status: string;
    items: {
      product_id: string;
      quantity: number;
      selections: {
        from_stock?: boolean;
        config?: Record<string, unknown>;
        location?: string;
        stock_load_id?: string;
        stock_load_ids?: string[];
        make_to_order?: boolean;
      };
    }[];
  }[],
  products: { id: string; category: string; kind?: string }[],
  exceptOrderId?: string,
): StockHold[] {
  const kinds = new Map(
    products.map((product) => [product.id, configuredKindOf(product)]),
  );
  const holds: StockHold[] = [];
  for (const order of orders) {
    if (
      order.archived ||
      order.deleted ||
      order.status === 'entregado' ||
      order.status === 'cotización'
    )
      continue;
    if (exceptOrderId && order.id === exceptOrderId) continue;
    for (const item of order.items) {
      const hold = itemStockHold(
        item,
        kinds.get(item.product_id) ?? null,
        order,
      );
      if (hold) holds.push(hold);
    }
  }
  return holds;
}

export function stockAvailability(
  movements: Parameters<typeof stockByConfig>[0],
  holds: StockHold[],
  productId: string,
): StockAvailabilityRow[] {
  const rows: StockAvailabilityRow[] = stockByConfig(movements, productId)
    .filter((row) => row.quantity > 0)
    .map((row) => ({
      ...row,
      reserved: 0,
      available: row.quantity,
      reservations: [],
    }));
  for (const hold of holds) {
    if (hold.productId !== productId || hold.quantity <= 0) continue;
    let remaining = hold.quantity;
    const matches = rows
      .filter((row) => {
        if (row.config_key !== hold.configKey) return false;
        if (hold.location && row.location !== hold.location) return false;
        return true;
      })
      .sort((a, b) => b.available - a.available);
    const addReservation = (row: StockAvailabilityRow, quantity: number) => {
      row.reserved += quantity;
      row.available = Math.max(0, row.quantity - row.reserved);
      const holdIds = holdLoadIds(hold);
      const existing = row.reservations.find(
        (reservation) =>
          reservation.orderId === hold.orderId &&
          holdLoadIds(reservation).join('\t') === holdIds.join('\t'),
      );
      if (existing) existing.quantity += quantity;
      else
        row.reservations.push({
          orderId: hold.orderId,
          orderNumber: hold.orderNumber,
          quantity,
          ...(holdIds.length === 1
            ? { loadId: holdIds[0], loadIds: holdIds }
            : holdIds.length > 1
              ? { loadIds: holdIds }
              : {}),
        });
    };
    for (const row of matches) {
      if (remaining <= 0) break;
      const take = Math.min(Math.max(row.available, 0), remaining);
      if (take <= 0) continue;
      addReservation(row, take);
      remaining -= take;
    }
    if (remaining > 0 && matches[0]) addReservation(matches[0], remaining);
  }
  return rows;
}

export type StockLoadRow = StockAvailabilityRow & { movement_id: string };

type LoadMovement = Parameters<typeof stockByConfig>[0][number] & {
  id: string;
  order_id?: string | null;
  created_at?: string;
  source_movement_id?: string;
};

/** An inbound load: positive movement not created by an order. */
export function isStockLoad(movement: {
  quantity: number;
  order_id?: string | null;
}) {
  return movement.quantity > 0 && !movement.order_id;
}

function oldestFirst(a: LoadMovement, b: LoadMovement) {
  return (a.created_at || '').localeCompare(b.created_at || '');
}

/**
 * Units left in each inbound load. Movements linked to a load
 * (`source_movement_id`) count against it; unlinked order movements are taken
 * from the oldest loads of the same line first.
 */
export function stockLoadBalances(
  movements: LoadMovement[],
  productId: string,
): Map<string, number> {
  const lines = new Map<string, LoadMovement[]>();
  for (const movement of movements) {
    if (movement.product_id !== productId) continue;
    const key = `${movement.config_key || ''}\t${movement.location || ''}`;
    lines.set(key, [...(lines.get(key) || []), movement]);
  }
  const balances = new Map<string, number>();
  for (const line of lines.values()) {
    const loads = line.filter(isStockLoad).sort(oldestFirst);
    if (!loads.length) continue;
    const left = new Map(loads.map((load) => [load.id, load.quantity]));
    let unlinked = 0;
    for (const movement of line) {
      if (isStockLoad(movement)) continue;
      const source = movement.source_movement_id || '';
      if (left.has(source))
        left.set(source, left.get(source)! + movement.quantity);
      else unlinked += movement.quantity;
    }
    let used = Math.max(0, -unlinked);
    for (const load of loads) {
      const take = Math.min(Math.max(0, left.get(load.id)!), used);
      used -= take;
      left.set(load.id, left.get(load.id)! - take);
    }
    if (unlinked > 0) {
      const last = loads[loads.length - 1]!.id;
      left.set(last, left.get(last)! + unlinked);
    }
    for (const [id, quantity] of left) balances.set(id, quantity);
  }
  return balances;
}

/**
 * Splits each stock line into the inbound loads that compose it (see
 * `stockLoadBalances`). Reservations pinned to a load stay on it; the rest
 * fill the oldest loads first.
 */
export function stockLoadRows(
  movements: LoadMovement[],
  holds: StockHold[],
  productId: string,
): StockLoadRow[] {
  const result: StockLoadRow[] = [];
  const balances = stockLoadBalances(movements, productId);
  for (const row of stockAvailability(movements, holds, productId)) {
    const loads = movements
      .filter(
        (movement) =>
          movement.product_id === productId &&
          isStockLoad(movement) &&
          (movement.config_key || '') === row.config_key &&
          (movement.location || '') === row.location,
      )
      .sort(oldestFirst);
    if (!loads.length) {
      result.push({ ...row, movement_id: '' });
      continue;
    }
    const parts = loads.map((load) => {
      return {
        ...row,
        key: `${row.key}\t${load.id}`,
        movement_id: load.id,
        quantity: balances.get(load.id) ?? load.quantity,
        supplier_id: load.supplier_id || row.supplier_id,
        config:
          load.config && Object.keys(load.config).length
            ? load.config
            : row.config,
        reserved: 0,
        available: 0,
        reservations: [] as StockReservation[],
      };
    });
    const extra =
      row.quantity - parts.reduce((sum, part) => sum + part.quantity, 0);
    if (extra > 0) parts[parts.length - 1]!.quantity += extra;
    const live = parts.filter((part) => part.quantity > 0);
    const pinnedParts = (reservation: StockReservation) => {
      const ids = new Set(holdLoadIds(reservation));
      if (!ids.size) return [];
      return live.filter((part) => ids.has(part.movement_id));
    };
    for (const reservation of [...row.reservations].sort(
      (a, b) => pinnedParts(b).length - pinnedParts(a).length,
    )) {
      const targets = pinnedParts(reservation);
      if (targets.length) {
        let remaining = reservation.quantity;
        for (const target of targets) {
          if (remaining <= 0) break;
          const take = Math.min(
            Math.max(0, target.quantity - target.reserved),
            remaining,
          );
          if (take <= 0) continue;
          target.reserved += take;
          target.reservations.push({
            ...reservation,
            quantity: take,
            loadId: target.movement_id,
            loadIds: [target.movement_id],
          });
          remaining -= take;
        }
        if (remaining > 0 && targets[0]) {
          targets[0].reserved += remaining;
          targets[0].reservations.push({
            ...reservation,
            quantity: remaining,
            loadId: targets[0].movement_id,
            loadIds: [targets[0].movement_id],
          });
        }
        continue;
      }
      let remaining = reservation.quantity;
      for (const part of live) {
        if (remaining <= 0) break;
        const take = Math.min(part.quantity - part.reserved, remaining);
        if (take <= 0) continue;
        part.reserved += take;
        part.reservations.push({ ...reservation, quantity: take });
        remaining -= take;
      }
      if (remaining > 0 && live[0]) {
        live[0].reserved += remaining;
        live[0].reservations.push({ ...reservation, quantity: remaining });
      }
    }
    for (const part of live) {
      part.available = Math.max(0, part.quantity - part.reserved);
      result.push(part);
    }
  }
  return result;
}

/** Finds a load row by its key, accepting a line key without the load id. */
export function findStockLoad(rows: StockLoadRow[], itemKey: string) {
  return (
    rows.find((row) => row.key === itemKey) ||
    rows.find((row) => row.key.startsWith(`${itemKey}\t`))
  );
}

function lowerEs(value: string) {
  return value.toLocaleLowerCase('es');
}

function lowerEn(value: string) {
  return value.toLocaleLowerCase('en');
}

function summarizeMontura(raw: MonturaConfig, lang: ConfigLang = 'es') {
  const tipo = raw.tipo === 'americana' ? 'Americana' : 'Bauti';
  const material = monturaMaterialLabel(raw.material, lang);
  const color = monturaColorLabel(raw.color, lang);
  const asiento =
    raw.acabadoAsiento === 'perforado'
      ? lang === 'en'
        ? 'Perforated'
        : 'Perforado'
      : lang === 'en'
        ? 'Smooth'
        : 'Liso';
  const asientoMaterial = monturaMaterialLabel(raw.materialAsiento, lang);
  const corte =
    raw.corte === 'tapita'
      ? lang === 'en'
        ? 'Flap'
        : 'Tapita'
      : lang === 'en'
        ? 'Stitch'
        : 'Costura';
  const lower = lang === 'en' ? lowerEn : lowerEs;
  const lines =
    lang === 'en'
      ? [
          `Saddle ${tipo} ${lower(material)} ${lower(color)} ${raw.tamano} · seat ${lower(asiento)}, ${lower(asientoMaterial)}`,
          `Cut: ${lower(corte)}`,
        ]
      : [
          `Montura ${tipo} ${lower(material)} ${lower(color)} ${raw.tamano} · asiento ${lower(asiento)}, ${lower(asientoMaterial)}`,
          `Corte: ${lower(corte)}`,
        ];
  if (!raw.faldin)
    lines.push(lang === 'en' ? 'Without skirt' : 'Sin faldín');
  if (raw.portaEstriberaIngles)
    lines.push(
      lang === 'en' ? 'English stirrup holder' : 'Porta estribera inglés',
    );
  if (raw.iniciales && raw.inicialesTexto.trim()) {
    lines.push(
      `${lang === 'en' ? 'Initials' : 'Iniciales'}: ${raw.inicialesTexto.trim()}`,
    );
  }
  if (raw.logoPersonalizado) {
    const color = colorName(raw.logoPersonalizadoColor, lang);
    lines.push(
      lang === 'en'
        ? `Custom logo · ${color}`
        : `Logo personalizado · ${color}`,
    );
  }
  if (raw.comentarios.trim()) {
    lines.push(
      `${lang === 'en' ? 'Notes' : 'Comentarios'}: ${raw.comentarios.trim()}`,
    );
  }
  return lines.join('\n');
}

const RODILLERA_MODELOS_EN: Record<string, string> = {
  standard: 'Standard',
  premium: 'Premium standard leather',
  premium_bota: 'Premium boot leather',
};

function summarizeRodillera(raw: RodilleraConfig, lang: ConfigLang = 'es') {
  const modelo =
    lang === 'en'
      ? RODILLERA_MODELOS_EN[raw.modelo] || raw.modelo
      : RODILLERA_MODELOS.find((item) => item.id === raw.modelo)?.label ||
        raw.modelo;
  const tipoEn: Record<string, string> = {
    velcro: 'Velcro',
    doble_velcro: 'Double velcro',
    triple_velcro: 'Triple velcro',
    hebilla: 'Velcro & buckle',
  };
  const colorEn: Record<string, string> = {
    negro: 'Black',
    tabaco: 'Tobacco',
    chocolate: 'Chocolate',
    blanco: 'White',
  };
  const sizeEn: Record<string, string> = {
    chica: 'Small',
    mediano: 'Medium',
    grande: 'Large',
  };
  const tipo =
    lang === 'en'
      ? tipoEn[raw.tipo] || raw.tipo
      : RODILLERA_TIPOS_TODOS.find((item) => item.id === raw.tipo)?.label || raw.tipo;
  const color =
    lang === 'en'
      ? colorEn[raw.color] || raw.color
      : RODILLERA_COLORS.find((item) => item.id === raw.color)?.label ||
        raw.color;
  const talle = RODILLERA_TALLES.find((item) => item.id === raw.tamano);
  const tamano = (lang === 'en' ? talle?.en : talle?.label) || raw.tamano;
  const protector =
    lang === 'en'
      ? colorEn[raw.protectorCentroColor] || raw.protectorCentroColor
      : RODILLERA_COLORS.find((item) => item.id === raw.protectorCentroColor)
          ?.label || raw.protectorCentroColor;
  const lower = lang === 'en' ? lowerEn : lowerEs;
  const lines =
    lang === 'en'
      ? [
          `Knee pad ${lower(modelo)} ${lower(tipo)} ${lower(color)}.`,
          `Size: ${lower(tamano)}`,
        ]
      : [
          `Rodillera ${lower(modelo)} ${lower(tipo)} ${lower(color)}.`,
          `Tamaño: ${lower(tamano)}`,
        ];
  if (raw.protectorCentroColor !== raw.color) {
    lines.push(
      `${lang === 'en' ? 'Center protector' : 'Protector centro'}: ${lower(protector)}`,
    );
  }
  if (raw.iniciales && raw.inicialesTexto.trim()) {
    lines.push(
      `${lang === 'en' ? 'Initials' : 'Iniciales'}: ${raw.inicialesTexto.trim()}`,
    );
  }
  if (raw.bordado) lines.push(lang === 'en' ? 'Embroidery' : 'Bordado');
  return lines.join('\n');
}

export function summarizeConfig(
  kind: ConfiguredKind,
  raw: ProductConfig,
  lang: ConfigLang = 'es',
) {
  if (kind === 'montura') return summarizeMontura(raw as MonturaConfig, lang);
  if (kind === 'rodillera')
    return summarizeRodillera(raw as RodilleraConfig, lang);
  const labels = configLabels(kind, raw, lang);
  return Object.entries(labels)
    .map(([key, value]) => `${key}: ${value}`)
    .join(' · ');
}

export function describeConfigured(
  product: { kind?: string; category: string },
  config: unknown,
  lang: ConfigLang = 'es',
) {
  const kind = configuredKindOf(product);
  if (!kind || !config || typeof config !== 'object') return '';
  try {
    return summarizeConfig(kind, parseConfig(kind, config), lang);
  } catch {
    return '';
  }
}
