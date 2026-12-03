import type { APIRoute } from 'astro';
import { handleReservasGrantWebhook } from '../../../../lib/reservas-grant-handler';

export const POST: APIRoute = async ({ request }) => {
  return handleReservasGrantWebhook(request);
};
