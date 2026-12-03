import type { APIRoute } from 'astro';
import { handleFreeAcquisition } from '../../../lib/free-acquisition-handler';

export const POST: APIRoute = async ({ request }) => {
  return handleFreeAcquisition(request);
};
