import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { loadListCashflow } from '@/lib/cashflow-lista';
import { cashflowViewModel } from '@/lib/cashflow-view-model';
import { CashflowView } from './view';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const cashflow = await loadListCashflow(decodeURIComponent(id));
  return {
    title: cashflow
      ? `Pedidos ${cashflow.name} · Iconic Polo`
      : 'Pedidos · Iconic Polo',
    description: 'Pedidos hechos con tu lista de precios.',
    robots: { index: false, follow: false },
  };
}

export const dynamic = 'force-dynamic';

export default async function CashflowPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cashflow = await loadListCashflow(decodeURIComponent(id));
  if (!cashflow) notFound();
  // Si la lista cambió de nombre: a la dirección de hoy.
  if (cashflow.address !== id) redirect(`/cashflow/${cashflow.address}`);

  return <CashflowView model={cashflowViewModel(cashflow)} />;
}
