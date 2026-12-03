import type { APIRoute } from 'astro';
import { pingRedis } from '../../lib/redis';
import { strapiHealth } from '../../lib/strapi';

export const GET: APIRoute = async () => {
  const [strapiOk, redisOk] = await Promise.all([strapiHealth(), pingRedis()]);
  const ok = strapiOk; // Redis degrada silenciosamente si no está disponible, Strapi es requerido para datos
  return new Response(
    JSON.stringify({
      ok,
      service: 'app_formacion',
      strapi: strapiOk,
      redis: redisOk,
      gitSha: (process.env.APP_GIT_SHA || '').trim() || null,
      timestamp: new Date().toISOString(),
    }),
    {
      status: ok ? 200 : 503,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    },
  );
};
