/**
 * Validación de un voucher para el sitio.
 *
 * El sitio la consulta de servidor a servidor con el mismo secreto que
 * `/api/precios`. Devuelve sólo lo que el cliente necesita ver (código, % y
 * vencimiento); nunca cuántas veces se usó ni en qué pedidos.
 */

import { env } from 'cloudflare:workers';
import { voucherByCode } from '@/lib/server';
import { todayInBuenosAires } from '@/lib/types';
import { normalizeVoucherCode, voucherStatus } from '@/lib/vouchers';

export type RespuestaVoucher =
  | {
      ok: true;
      voucher: {
        codigo: string;
        /** Basis points: 2000 = 20%. */
        descuento: number;
        /** Último día válido, YYYY-MM-DD. */
        vence: string;
        /** Si se suma al descuento de una lista de precios. */
        acumulable: boolean;
      };
    }
  | { ok: false; motivo: 'no-existe' | 'vencido' | 'agotado' };

function mismoSecreto(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function GET(request: Request) {
  const esperada = (env.CRM_SHARED_KEY || '').trim();
  if (!esperada)
    return Response.json({ error: 'Falta configurar CRM_SHARED_KEY.' }, { status: 503 });
  const clave = (request.headers.get('X-Iconic-Crm-Key') || '').trim();
  if (!mismoSecreto(clave, esperada))
    return Response.json({ error: 'No autorizado.' }, { status: 401 });

  const codigo = normalizeVoucherCode(new URL(request.url).searchParams.get('codigo'));
  const sinCache = { headers: { 'Cache-Control': 'no-store' } };
  if (!codigo || codigo.length > 32)
    return Response.json({ ok: false, motivo: 'no-existe' } satisfies RespuestaVoucher, sinCache);
  try {
    const encontrado = await voucherByCode(codigo);
    if (!encontrado)
      return Response.json({ ok: false, motivo: 'no-existe' } satisfies RespuestaVoucher, sinCache);
    const { voucher, uses } = encontrado;
    const estado = voucherStatus(voucher, uses, todayInBuenosAires());
    if (estado !== 'activo')
      return Response.json(
        {
          ok: false,
          // Un archivado se presenta como inexistente.
          motivo: estado === 'archivado' ? 'no-existe' : estado,
        } satisfies RespuestaVoucher,
        sinCache,
      );
    return Response.json(
      {
        ok: true,
        voucher: {
          codigo: voucher.code,
          descuento: voucher.discount,
          vence: voucher.expires_on,
          acumulable: !!voucher.stackable,
        },
      } satisfies RespuestaVoucher,
      sinCache,
    );
  } catch (error) {
    console.error('[api/voucher]', error);
    return Response.json({ error: 'No se pudo validar el voucher.' }, { status: 503 });
  }
}
