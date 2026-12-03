/**
 * Datos frescos del cashflow de una lista, para que la página se actualice
 * sola. Mismo código secreto que la página y los mismos datos: sólo venta.
 */
import { loadListCashflow } from '@/lib/cashflow-lista';
import { cashflowViewModel } from '@/lib/cashflow-view-model';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const cashflow = await loadListCashflow(decodeURIComponent(id));
  if (!cashflow)
    return Response.json({ error: 'No encontrado' }, { status: 404 });
  return Response.json(cashflowViewModel(cashflow), {
    headers: {
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
