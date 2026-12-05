/**
 * PDF del voucher para entregar al cliente: el mismo diseño del voucher de
 * regalo (panel negro con el logo y ticket claro), con el código, el % y el
 * vencimiento de cada voucher.
 *
 * Se dibuja en un canvas y se envuelve en un PDF de una página con el mismo
 * `jpegToPdf` que usan las fichas. Todo pasa en el navegador.
 */
import { jpegPagesToPdf } from '@/lib/ficha';
import type { Voucher } from '@/lib/vouchers';

const W = 1600;
const H = 800;
const ESCALA = 2;
const NEGRO = '#0B0B0B';
const CARBON = '#1A1A1A';
const ALABASTRO = '#F9F8F6';
const TAUPE = '#EBE5DE';
const GRIS = '#6C6863';
const DORADO = '#D4AF37';
const SERIF = "'Playfair Display', Georgia, serif";
const SANS = "Inter, 'Helvetica Neue', Arial, sans-serif";
const FUENTES =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Playfair+Display:wght@400;600&display=swap';

async function cargarFuentes() {
  if (!document.querySelector(`link[href="${FUENTES}"]`)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FUENTES;
    document.head.appendChild(link);
    await new Promise((listo) => {
      link.onload = listo;
      link.onerror = listo;
    });
  }
  await Promise.all(
    [
      `600 100px ${SERIF}`,
      `400 100px ${SERIF}`,
      `400 20px ${SANS}`,
      `500 20px ${SANS}`,
      `600 20px ${SANS}`,
    ].map((fuente) => document.fonts.load(fuente).catch(() => null)),
  );
}

async function cargarLogoBlanco() {
  const img = new Image();
  img.src = '/images/logo.png';
  await img.decode();
  // El logo es negro sobre transparente: se pinta de blanco con source-in.
  const lienzo = document.createElement('canvas');
  lienzo.width = img.naturalWidth;
  lienzo.height = img.naturalHeight;
  const ctx = lienzo.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  return lienzo;
}

/** Ancho de un texto con espaciado entre letras (em). */
function ancho(ctx: CanvasRenderingContext2D, texto: string, espacio: number, size: number) {
  const letras = [...texto];
  return (
    letras.reduce((suma, letra) => suma + ctx.measureText(letra).width, 0) +
    espacio * size * Math.max(0, letras.length - 1)
  );
}

/** Dibuja con espaciado; `x` según `alinear`. Devuelve el ancho. */
function escribir(
  ctx: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  opciones: { font: string; size: number; color: string; espacio?: number; alinear?: 'left' | 'center' | 'right' },
) {
  ctx.font = opciones.font;
  ctx.fillStyle = opciones.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const espacio = opciones.espacio || 0;
  const total = ancho(ctx, texto, espacio, opciones.size);
  let cursor =
    opciones.alinear === 'center' ? x - total / 2 : opciones.alinear === 'right' ? x - total : x;
  for (const letra of texto) {
    ctx.fillText(letra, cursor, y);
    cursor += ctx.measureText(letra).width + espacio * opciones.size;
  }
  return total;
}

function fecha(iso: string) {
  const [anio, mes, dia] = iso.split('-');
  return anio && mes && dia ? `${dia}/${mes}/${anio}` : iso;
}

export function condicionesVoucher(voucher: Voucher) {
  return [
    `Válido hasta el ${fecha(voucher.expires_on)}`,
    voucher.max_uses === 1
      ? 'Un solo uso'
      : voucher.max_uses > 1
        ? `Hasta ${voucher.max_uses} usos`
        : '',
    voucher.stackable ? '' : 'No acumulable con otras promociones',
  ].filter(Boolean);
}

async function dibujarHorizontal(voucher: Voucher) {
  await cargarFuentes();
  const logo = await cargarLogoBlanco();
  const lienzo = document.createElement('canvas');
  lienzo.width = W * ESCALA;
  lienzo.height = H * ESCALA;
  const ctx = lienzo.getContext('2d')!;
  ctx.scale(ESCALA, ESCALA);

  // Fondos.
  ctx.fillStyle = NEGRO;
  ctx.fillRect(0, 0, W, H);
  const corte = 720;
  ctx.fillStyle = ALABASTRO;
  ctx.fillRect(corte, 0, W - corte, H);
  // Muescas y línea de corte.
  ctx.fillStyle = NEGRO;
  for (const y of [0, H]) {
    ctx.beginPath();
    ctx.arc(corte, y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(108,104,99,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(corte + 1, 36);
  ctx.lineTo(corte + 1, H - 36);
  ctx.stroke();
  ctx.restore();

  // Marca, centrada en el panel negro.
  const logoW = 120;
  const logoH = (logo.height / logo.width) * logoW;
  const bloque = logoH + 40 + 44 + 14 + 14 + 30 + 1;
  let y = (H - bloque) / 2;
  ctx.drawImage(logo, corte / 2 - logoW / 2, y, logoW, logoH);
  y += logoH + 40 + 38;
  escribir(ctx, 'ICONIC', corte / 2, y, {
    font: `400 44px ${SERIF}`,
    size: 44,
    color: ALABASTRO,
    espacio: 0.42,
    alinear: 'center',
  });
  y += 14 + 18;
  ctx.globalAlpha = 0.75;
  escribir(ctx, 'POLO EQUIPMENT', corte / 2, y, {
    font: `400 14px ${SANS}`,
    size: 14,
    color: TAUPE,
    espacio: 0.5,
    alinear: 'center',
  });
  ctx.globalAlpha = 1;
  y += 30;
  ctx.fillStyle = DORADO;
  ctx.fillRect(corte / 2 - 28, y, 56, 1);

  // Ticket.
  const x0 = corte + 88;
  const x1 = W - 80;
  const eyebrow = escribir(ctx, 'VOUCHER DE REGALO', x0, 64 + 14, {
    font: `400 14px ${SANS}`,
    size: 14,
    color: GRIS,
    espacio: 0.4,
  });
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = DORADO;
  ctx.fillRect(x0 + eyebrow + 24, 64 + 9, x1 - (x0 + eyebrow + 24), 1);
  ctx.globalAlpha = 1;

  // 20 % OFF — el número se achica si no entra.
  const numero = numeroVoucher(voucher);
  let tam = 260;
  const medir = () => {
    ctx.font = `600 ${tam}px ${SERIF}`;
    const n = ctx.measureText(numero).width - 0.03 * tam * (numero.length - 1);
    ctx.font = `400 ${tam * 0.46}px ${SERIF}`;
    const p = ctx.measureText('%').width;
    ctx.font = `600 40px ${SANS}`;
    const off = Math.max(ancho(ctx, 'OFF', 0.18, 40), (ctx.font = `400 21px ${SANS}`, ancho(ctx, 'COMPRA ONLINE', 0.24, 21)));
    return { n, p, off, total: n + 8 + p + 30 + off };
  };
  let m = medir();
  while (m.total > x1 - x0 && tam > 120) {
    tam -= 10;
    m = medir();
  }
  const base = 470;
  escribir(ctx, numero, x0, base, {
    font: `600 ${tam}px ${SERIF}`,
    size: tam,
    color: CARBON,
    espacio: -0.03,
  });
  const alto = tam * 0.71;
  escribir(ctx, '%', x0 + m.n + 8, base - alto + tam * 0.46 * 0.71 + tam * 0.1, {
    font: `400 ${tam * 0.46}px ${SERIF}`,
    size: tam * 0.46,
    color: DORADO,
  });
  const xOff = x0 + m.n + 8 + m.p + 30;
  escribir(ctx, 'OFF', xOff, base - 14 - 34 * 2 + 6, {
    font: `600 40px ${SANS}`,
    size: 40,
    color: CARBON,
    espacio: 0.18,
  });
  escribir(ctx, 'EN TU PRÓXIMA', xOff, base - 14 - 34, {
    font: `400 21px ${SANS}`,
    size: 21,
    color: GRIS,
    espacio: 0.24,
  });
  escribir(ctx, 'COMPRA ONLINE', xOff, base - 14, {
    font: `400 21px ${SANS}`,
    size: 21,
    color: GRIS,
    espacio: 0.24,
  });

  // Código.
  escribir(ctx, 'CÓDIGO', x0, 604, {
    font: `400 12px ${SANS}`,
    size: 12,
    color: GRIS,
    espacio: 0.38,
  });
  // La caja no puede pisar el sitio, que va a la derecha.
  ctx.font = `400 26px ${SERIF}`;
  const anchoSitio = ancho(ctx, 'www.iconicpolo.com', 0.04, 26);
  const maxCaja = x1 - x0 - anchoSitio - 40;
  let tamCodigo = 32;
  ctx.font = `500 ${tamCodigo}px ${SANS}`;
  while (ancho(ctx, voucher.code, 0.34, tamCodigo) + 60 > maxCaja && tamCodigo > 14) {
    tamCodigo -= 1;
    ctx.font = `500 ${tamCodigo}px ${SANS}`;
  }
  const anchoCodigo = ancho(ctx, voucher.code, 0.34, tamCodigo);
  const caja = { x: x0, y: 618, w: anchoCodigo + 60, h: 66 };
  ctx.strokeStyle = CARBON;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(caja.x, caja.y, caja.w, caja.h);
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = DORADO;
  ctx.lineWidth = 1;
  ctx.strokeRect(caja.x + 5.5, caja.y + 5.5, caja.w - 11, caja.h - 11);
  ctx.globalAlpha = 1;
  escribir(ctx, voucher.code, caja.x + 30, caja.y + caja.h / 2 + tamCodigo * 0.36, {
    font: `500 ${tamCodigo}px ${SANS}`,
    size: tamCodigo,
    color: CARBON,
    espacio: 0.34,
  });

  // Sitio.
  escribir(ctx, 'Canjéalo en', x1, 648, { font: `400 13px ${SANS}`, size: 13, color: GRIS, alinear: 'right' });
  escribir(ctx, 'www.iconicpolo.com', x1, 682, {
    font: `400 26px ${SERIF}`,
    size: 26,
    color: CARBON,
    espacio: 0.04,
    alinear: 'right',
  });

  // Condiciones.
  ctx.fillStyle = 'rgba(108,104,99,0.25)';
  ctx.fillRect(x0, 706, x1 - x0, 1);
  escribir(ctx, condicionesVoucher(voucher).join(' · '), x0, 734, {
    font: `400 12px ${SANS}`,
    size: 12,
    color: GRIS,
    espacio: 0.04,
  });

  return lienzo;
}

function numeroVoucher(voucher: Voucher) {
  return (voucher.discount / 100).toLocaleString('es-AR');
}

/** Formato reel (1080×1920): logo arriba y el ticket debajo, centrado. */
async function dibujarVertical(voucher: Voucher) {
  await cargarFuentes();
  const logo = await cargarLogoBlanco();
  const VW = 1080;
  const VH = 1920;
  const lienzo = document.createElement('canvas');
  lienzo.width = VW * ESCALA;
  lienzo.height = VH * ESCALA;
  const ctx = lienzo.getContext('2d')!;
  ctx.scale(ESCALA, ESCALA);
  const cx = VW / 2;

  const corte = 610;
  ctx.fillStyle = NEGRO;
  ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = ALABASTRO;
  ctx.fillRect(0, corte, VW, VH - corte);
  ctx.fillStyle = NEGRO;
  for (const x of [0, VW]) {
    ctx.beginPath();
    ctx.arc(x, corte, 28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(108,104,99,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(40, corte + 1);
  ctx.lineTo(VW - 40, corte + 1);
  ctx.stroke();
  ctx.restore();

  // Marca.
  const logoW = 170;
  const logoH = (logo.height / logo.width) * logoW;
  const bloque = logoH + 34 + 50 + 14 + 14;
  let y = (corte - bloque) / 2;
  ctx.drawImage(logo, cx - logoW / 2, y, logoW, logoH);
  y += logoH + 34 + 50;
  escribir(ctx, 'ICONIC', cx, y, { font: `400 64px ${SERIF}`, size: 64, color: ALABASTRO, espacio: 0.42, alinear: 'center' });
  y += 14 + 18;
  ctx.globalAlpha = 0.75;
  escribir(ctx, 'POLO EQUIPMENT', cx, y, { font: `400 18px ${SANS}`, size: 18, color: TAUPE, espacio: 0.5, alinear: 'center' });
  ctx.globalAlpha = 1;

  // Encabezado con dos líneas doradas.
  const eyebrow = escribir(ctx, 'VOUCHER DE REGALO', cx, 742, {
    font: `400 23px ${SANS}`,
    size: 23,
    color: GRIS,
    espacio: 0.42,
    alinear: 'center',
  });
  ctx.fillStyle = DORADO;
  ctx.fillRect(cx - eyebrow / 2 - 22 - 90, 734, 90, 1);
  ctx.fillRect(cx + eyebrow / 2 + 22, 734, 90, 1);

  // 20 % OFF, centrado como grupo; el número se achica si no entra.
  const numero = numeroVoucher(voucher);
  let tam = 400;
  const medir = () => {
    ctx.font = `600 ${tam}px ${SERIF}`;
    const n = ctx.measureText(numero).width - 0.03 * tam * (numero.length - 1);
    ctx.font = `400 ${tam * 0.45}px ${SERIF}`;
    const p = ctx.measureText('%').width;
    ctx.font = `600 74px ${SANS}`;
    const off = ancho(ctx, 'OFF', 0.2, 74);
    // El % va arriba, sobre el arranque de OFF: suma lo que sobresalga.
    return { n, total: n + Math.max(26 + off, 12 + p) };
  };
  let m = medir();
  while (m.total > VW - 140 && tam > 160) {
    tam -= 10;
    m = medir();
  }
  const base = 1125;
  const xNum = cx - m.total / 2;
  escribir(ctx, numero, xNum, base, { font: `600 ${tam}px ${SERIF}`, size: tam, color: CARBON, espacio: -0.03 });
  escribir(ctx, '%', xNum + m.n + 12, base - tam * 0.71 + tam * 0.45 * 0.71 + tam * 0.08, {
    font: `400 ${tam * 0.45}px ${SERIF}`,
    size: tam * 0.45,
    color: DORADO,
  });
  escribir(ctx, 'OFF', xNum + m.n + 26, base, { font: `600 74px ${SANS}`, size: 74, color: CARBON, espacio: 0.2 });
  escribir(ctx, 'EN TU PRÓXIMA COMPRA ONLINE', cx, 1232, {
    font: `400 30px ${SANS}`,
    size: 30,
    color: GRIS,
    espacio: 0.24,
    alinear: 'center',
  });

  // Código.
  escribir(ctx, 'CÓDIGO', cx, 1392, { font: `400 20px ${SANS}`, size: 20, color: GRIS, espacio: 0.4, alinear: 'center' });
  let tamCodigo = 58;
  ctx.font = `500 ${tamCodigo}px ${SANS}`;
  while (ancho(ctx, voucher.code, 0.3, tamCodigo) + 128 > VW - 140 && tamCodigo > 24) {
    tamCodigo -= 2;
    ctx.font = `500 ${tamCodigo}px ${SANS}`;
  }
  const anchoCodigo = ancho(ctx, voucher.code, 0.3, tamCodigo);
  const caja = { w: anchoCodigo + 128, h: 112, y: 1412 };
  const cajaX = cx - caja.w / 2;
  ctx.strokeStyle = CARBON;
  ctx.lineWidth = 2;
  ctx.strokeRect(cajaX, caja.y, caja.w, caja.h);
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = DORADO;
  ctx.lineWidth = 1;
  ctx.strokeRect(cajaX + 7.5, caja.y + 7.5, caja.w - 15, caja.h - 15);
  ctx.globalAlpha = 1;
  escribir(ctx, voucher.code, cx, caja.y + caja.h / 2 + tamCodigo * 0.36, {
    font: `500 ${tamCodigo}px ${SANS}`,
    size: tamCodigo,
    color: CARBON,
    espacio: 0.3,
    alinear: 'center',
  });

  // Sitio y condiciones.
  escribir(ctx, 'Canjéalo en', cx, 1660, { font: `400 23px ${SANS}`, size: 23, color: GRIS, alinear: 'center' });
  escribir(ctx, 'www.iconicpolo.com', cx, 1724, {
    font: `400 48px ${SERIF}`,
    size: 48,
    color: CARBON,
    espacio: 0.03,
    alinear: 'center',
  });
  const condiciones = condicionesVoucher(voucher);
  const lineas = [condiciones.slice(0, 2).join(' · '), condiciones.slice(2).join(' · ')].filter(Boolean);
  lineas.forEach((linea, i) =>
    escribir(ctx, linea, cx, 1802 + i * 31, {
      font: `400 19px ${SANS}`,
      size: 19,
      color: GRIS,
      espacio: 0.03,
      alinear: 'center',
    }),
  );

  return lienzo;
}

export type FormatoVoucher = 'horizontal' | 'vertical';

async function pagina(voucher: Voucher, formato: FormatoVoucher) {
  const lienzo = formato === 'vertical' ? await dibujarVertical(voucher) : await dibujarHorizontal(voucher);
  const blob = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.92));
  if (!blob) throw new Error('No se pudo generar el voucher.');
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), width: lienzo.width, height: lienzo.height };
}

function bajar(pdf: Uint8Array, nombre: string) {
  const archivo = new Blob([new Uint8Array(pdf)], { type: 'application/pdf' });
  const url = URL.createObjectURL(archivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = nombre;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function descargarVoucherPdf(voucher: Voucher, formato: FormatoVoucher) {
  bajar(jpegPagesToPdf([await pagina(voucher, formato)]), `voucher-${voucher.code}-${formato}.pdf`);
}

/** Un PDF con una página por voucher, en el orden recibido. */
export async function descargarVouchersPdf(
  vouchers: Voucher[],
  formato: FormatoVoucher,
  nombre: string,
) {
  if (!vouchers.length) throw new Error('No hay vouchers para el PDF.');
  const paginas = [];
  for (const voucher of vouchers) paginas.push(await pagina(voucher, formato));
  const archivo =
    nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'evento';
  bajar(jpegPagesToPdf(paginas), `vouchers-${archivo}-${formato}.pdf`);
}
