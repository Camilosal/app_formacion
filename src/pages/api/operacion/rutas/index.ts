import type { APIRoute } from 'astro';
import { GOVERNANCE_CAPABILITIES } from '../../../../lib/kh-governance-core.mjs';
import { normalizeEtapas } from '../../../../lib/kh12-routes-core.mjs';
import {
  assertOperatorBrandScope,
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { strapiCreate, strapiFetch } from '../../../../lib/strapi';

function slugify(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export const GET: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  try {
    const [pubRes, draftRes] = await Promise.all([
      strapiFetch<Record<string, any>>('rutas-conocimiento', {
        status: 'published',
        populate: {
          marca: true,
          etapas: { populate: ['nodos'] },
        },
        sort: ['updatedAt:desc'],
        pagination: { pageSize: 100 },
      }),
      strapiFetch<Record<string, any>>('rutas-conocimiento', {
        status: 'draft',
        populate: {
          marca: true,
          etapas: { populate: ['nodos'] },
        },
        sort: ['updatedAt:desc'],
        pagination: { pageSize: 100 },
      }),
    ]);

    const merged = new Map<string, Record<string, any>>();
    for (const r of draftRes.data || []) merged.set(r.documentId, { ...r, _status: 'draft' });
    for (const r of pubRes.data || []) merged.set(r.documentId, { ...r, _status: 'published' });

    const rutas = Array.from(merged.values())
      .filter((r) => !assertOperatorBrandScope(auth.session, r))
      .map((r) => ({
        ...r,
        etapas: normalizeEtapas(r.etapas || []),
      }));

    return opJson({ ok: true, rutas });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando rutas en Studio' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const titulo = String(body.titulo || '').trim();
  const objetivoCentral = String(body.objetivo_central || '').trim();
  const resultadoEsperado = String(body.resultado_esperado || '').trim();
  if (!titulo || !objetivoCentral || !resultadoEsperado) {
    return opJson(
      { ok: false, error: 'titulo, objetivo_central y resultado_esperado son obligatorios' },
      400,
    );
  }

  try {
    let marcaRecord: Record<string, any> | null = null;
    const marcaSlug = String(body.marcaSlug || '').trim();
    if (marcaSlug) {
      const mRes = await strapiFetch<Record<string, any>>('marcas-origen', {
        status: 'published',
        filters: { slug: { $eq: marcaSlug } },
        pagination: { pageSize: 1 },
      });
      marcaRecord = mRes.data?.[0] || null;
      if (!marcaRecord) return opJson({ ok: false, error: 'Marca origen no encontrada' }, 404);
    }

    const capErr = assertOperatorCapability(
      auth.session,
      marcaRecord ? { marca: marcaRecord } : null,
      GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT,
    );
    if (capErr) return capErr;

    const slug = slugify(String(body.slug || titulo)) || `ruta-${Date.now()}`;
    const created = await strapiCreate<Record<string, any>>(
      'rutas-conocimiento',
      {
        titulo,
        slug,
        subtitulo: String(body.subtitulo || '').trim() || null,
        objetivo_central: objetivoCentral,
        resultado_esperado: resultadoEsperado,
        resumen: String(body.resumen || '').trim() || null,
        ...(body.categoria_slug ? { categoria_slug: String(body.categoria_slug).trim() } : {}),
        nivel: String(body.nivel || 'todos').trim() || 'todos',
        duracion_estimada_texto: String(body.duracion_estimada_texto || '').trim() || null,
        estado_editorial: 'borrador',
        madurez_tecnica: 'preliminar',
        ...(marcaRecord ? { marca: marcaRecord.documentId } : {}),
      },
      { status: 'draft' },
    );

    return opJson({ ok: true, ruta: created.data }, 201);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error creando ruta' }, 500);
  }
};
