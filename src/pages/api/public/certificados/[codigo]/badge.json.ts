import type { APIRoute } from 'astro';
import { buildOpenBadge3Assertion } from '../../../../../lib/kh-openbadges-core.mjs';
import { strapiFetch } from '../../../../../lib/strapi';

export const GET: APIRoute = async ({ params, url }) => {
  const cleanCode = String(params.codigo || '').trim().toUpperCase();
  if (!cleanCode) {
    return new Response(JSON.stringify({ ok: false, error: 'Código de certificado requerido.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  try {
    const res = await strapiFetch<Record<string, any>>('certificados', {
      filters: { codigo_verificacion: { $eq: cleanCode } },
      populate: {
        matricula: {
          populate: {
            estudiante: true,
            entregas: { populate: ['leccion'] },
            programa: { populate: ['marca', 'recurso_conocimiento'] },
          },
        },
      },
      pagination: { pageSize: 1 },
    });

    const cert = res.data?.[0];
    if (!cert) {
      return new Response(JSON.stringify({ ok: false, error: 'Certificado no encontrado.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    if (cert.revocado_at) {
      return new Response(JSON.stringify({ ok: false, code: 'certificate_revoked', error: 'Certificado revocado.' }), {
        status: 410,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    const appUrl = (process.env.APP_URL || url.origin).replace(/\/+$/, '');
    const mat = cert.matricula || null;
    const recurso = mat?.programa?.recurso_conocimiento || null;
    const entregas = Array.isArray(mat?.entregas) ? mat.entregas : [];

    // Reconstruimos en vivo las evidencias publicables para respetar revocaciones recientes de consentimiento
    const generated = buildOpenBadge3Assertion({
      certificado: cert,
      matricula: mat,
      recurso,
      entregas,
      appUrl,
    });

    if (!generated.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: generated.reason,
          error: 'Este certificado no cumple umbral de rúbrica Tier 6 (>= 3) para emisión Open Badges 3.0.',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } },
      );
    }

    return new Response(JSON.stringify(generated.badge, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/ld+json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Error consultando insignia OB3.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
};
