/** Notificaciones: la actividad reciente de todos los usuarios. */
import { readUser, unauthorized } from '@/lib/auth';
import { listActivity } from '@/lib/activity';

export async function GET(request: Request) {
  const user = await readUser(request);
  if (!user) return unauthorized();
  const after = new URL(request.url).searchParams.get('after') || '';
  try {
    const items = await listActivity(/^\d{4}-\d{2}-\d{2}T/.test(after) ? after : '');
    return Response.json({ items }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[api/activity]', error);
    return Response.json({ error: 'No se pudieron cargar las novedades.' }, { status: 503 });
  }
}
