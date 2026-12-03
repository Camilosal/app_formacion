import crypto from 'node:crypto';
import type { APIRoute } from 'astro';
import {
  normalizePartnerBrand,
  serializeProducerProfile,
  validatePartnerBrandInput,
  validateProducerProfileInput,
} from '../../../lib/kh-aliados-core.mjs';
import { GOVERNANCE_CAPABILITIES, operatorMatchesResourceBrand } from '../../../lib/kh-governance-core.mjs';
import { recordGovernanceAudit } from '../../../lib/kh-governance-audit';
import { assertOperatorBrandScope, assertOperatorCapability, opJson, requireOperator } from '../../../lib/operacion-recursos-auth';
import { strapiCreate, strapiFetch, strapiUpdate } from '../../../lib/strapi';

function isSuperadmin(session: Record<string, any>) {
  return String(session?.role || '').toLowerCase() === 'superadmin';
}

export const GET: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  try {
    const [marcasRes, prodRes, licRes] = await Promise.all([
      strapiFetch<Record<string, any>>('marcas-origen', {
        status: 'published',
        populate: ['productores'],
        sort: ['nombre:asc'],
        pagination: { pageSize: 100 },
      }),
      strapiFetch<Record<string, any>>('perfiles-productores', {
        populate: ['marca'],
        sort: ['nombre_publico:asc'],
        pagination: { pageSize: 200 },
      }),
      isSuperadmin(auth.session)
        ? strapiFetch<Record<string, any>>('licencias-institucionales', {
            populate: ['recursos', 'ediciones'],
            sort: ['createdAt:desc'],
            pagination: { pageSize: 100 },
          })
        : Promise.resolve({ data: [] }),
    ]);

    const marcas = (marcasRes.data || [])
      .map(normalizePartnerBrand)
      .filter((m): m is Record<string, any> => Boolean(m))
      .filter((m) => isSuperadmin(auth.session) || operatorMatchesResourceBrand(auth.session, { marcaSlug: m.slug }));

    const productores = (prodRes.data || [])
      .map(serializeProducerProfile)
      .filter((p): p is Record<string, any> => Boolean(p))
      .filter((p) => isSuperadmin(auth.session) || operatorMatchesResourceBrand(auth.session, { marcaSlug: p.marcaSlug }));

    return opJson({
      ok: true,
      isSuperadmin: isSuperadmin(auth.session),
      marcas,
      productores,
      licencias: licRes.data || [],
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error cargando red de aliados.' }, 500);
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

  const action = String(body.action || '').trim();

  try {
    if (action === 'upsert_marca_aliado' || action === 'set_confianza') {
      if (!isSuperadmin(auth.session)) {
        return opJson(
          { ok: false, code: 'superadmin_required', error: 'Solo superadmin puede curar o promover marcas aliadas.' },
          403,
        );
      }

      if (action === 'set_confianza') {
        const slug = String(body.slug || '').trim().toLowerCase();
        if (!slug) return opJson({ ok: false, error: 'slug de marca requerido.' }, 400);
        const existingRes = await strapiFetch<Record<string, any>>('marcas-origen', {
          status: 'published',
          filters: { slug: { $eq: slug } },
          pagination: { pageSize: 1 },
        });
        const existing = existingRes.data?.[0];
        if (!existing?.documentId) return opJson({ ok: false, error: 'Marca no encontrada.' }, 404);

        const nextConfianza = body.nivel_confianza || existing.nivel_confianza || 'curado';
        const nextCuraduria = body.estado_curaduria || existing.estado_curaduria || 'activo';
        if (!['curado', 'verificado_autonomo'].includes(nextConfianza)) {
          return opJson({ ok: false, error: `nivel_confianza inválido: ${nextConfianza}` }, 400);
        }
        if (!['pendiente', 'activo', 'suspendido'].includes(nextCuraduria)) {
          return opJson({ ok: false, error: `estado_curaduria inválido: ${nextCuraduria}` }, 400);
        }

        const updated = await strapiUpdate<Record<string, any>>(
          'marcas-origen',
          existing.documentId,
          {
            nivel_confianza: nextConfianza,
            estado_curaduria: nextCuraduria,
            activa: nextCuraduria !== 'suspendido',
          },
          { status: 'published' },
        );

        const auditAction =
          nextCuraduria !== (existing.estado_curaduria || 'activo')
            ? 'cambio_curaduria_marca'
            : 'cambio_confianza_aliado';

        await recordGovernanceAudit({
          recurso: { slug: `marca:${slug}`, titulo: existing.nombre, marca: { slug } },
          operatorSession: auth.session,
          accion: auditAction,
          observaciones:
            String(body.observaciones || '').trim() ||
            `Marca ${slug}: curaduria=${nextCuraduria}, confianza=${nextConfianza}`,
          metadata: {
            marcaSlug: slug,
            estadoCuraduriaAnterior: existing.estado_curaduria || 'activo',
            estadoCuraduriaNuevo: nextCuraduria,
            nivelConfianzaAnterior: existing.nivel_confianza || 'curado',
            nivelConfianzaNuevo: nextConfianza,
          },
        });

        return opJson({ ok: true, marca: normalizePartnerBrand(updated.data) });
      }

      const validated = validatePartnerBrandInput({ ...body, tipo_marca: body.tipo_marca || 'aliado' });
      if (!validated.ok) return opJson({ ok: false, error: validated.error }, 400);

      const existingRes = await strapiFetch<Record<string, any>>('marcas-origen', {
        status: 'published',
        filters: { slug: { $eq: validated.data.slug } },
        pagination: { pageSize: 1 },
      });
      const existing = existingRes.data?.[0];
      const saved = existing?.documentId
        ? await strapiUpdate<Record<string, any>>('marcas-origen', existing.documentId, validated.data, { status: 'published' })
        : await strapiCreate<Record<string, any>>('marcas-origen', validated.data, { status: 'published' });

      await recordGovernanceAudit({
        recurso: { slug: `marca:${validated.data.slug}`, titulo: validated.data.nombre, marca: { slug: validated.data.slug } },
        operatorSession: auth.session,
        accion: 'cambio_curaduria_marca',
        observaciones: `${existing ? 'Actualizada' : 'Creada'} marca aliada ${validated.data.slug} (${validated.data.estado_curaduria})`,
        metadata: validated.data,
      });

      return opJson({ ok: true, marca: normalizePartnerBrand(saved.data) }, existing ? 200 : 201);
    }

    if (action === 'upsert_productor') {
      const marcaSlug = String(body.marcaSlug || body.marca_slug || '').trim().toLowerCase();
      if (!marcaSlug) return opJson({ ok: false, error: 'marcaSlug es requerido.' }, 400);

      const scopeErr = assertOperatorBrandScope(auth.session, { marcaSlug });
      if (scopeErr) return scopeErr;

      const marcaRes = await strapiFetch<Record<string, any>>('marcas-origen', {
        status: 'published',
        filters: { slug: { $eq: marcaSlug } },
        pagination: { pageSize: 1 },
      });
      const marca = marcaRes.data?.[0];
      if (!marca?.documentId) return opJson({ ok: false, error: 'Marca no encontrada.' }, 404);

      const val = validateProducerProfileInput(body);
      if (!val.ok) return opJson({ ok: false, error: val.error }, 400);

      const existingRes = await strapiFetch<Record<string, any>>('perfiles-productores', {
        filters: { slug: { $eq: val.data.slug } },
        pagination: { pageSize: 1 },
      });
      const existing = existingRes.data?.[0];
      const slugHash = crypto.createHash('sha256').update(val.data.slug).digest('hex').slice(0, 6).toUpperCase();
      const payload = {
        ...val.data,
        codigo: existing?.codigo || `PRD-${val.data.slug.toUpperCase().slice(0, 16)}-${slugHash}`,
        marca: marca.documentId,
        reservas_aliado_id: val.data.reservas_aliado_id || marca.reservas_aliado_id || null,
      };
      const saved = existing?.documentId
        ? await strapiUpdate<Record<string, any>>('perfiles-productores', existing.documentId, payload)
        : await strapiCreate<Record<string, any>>('perfiles-productores', payload);

      return opJson({ ok: true, productor: serializeProducerProfile({ ...saved.data, marca }) }, existing ? 200 : 201);
    }

    if (action === 'link_recurso_productores') {
      const recursoSlug = String(body.recursoSlug || '').trim();
      const productorSlugs: string[] = Array.isArray(body.productorSlugs)
        ? body.productorSlugs.map((s: any) => String(s || '').trim()).filter(Boolean)
        : [];
      if (!recursoSlug) return opJson({ ok: false, error: 'recursoSlug requerido.' }, 400);

      const recRes = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'published',
        filters: { slug: { $eq: recursoSlug } },
        populate: ['marca'],
        pagination: { pageSize: 1 },
      });
      const draftRes = !recRes.data?.[0]
        ? await strapiFetch<Record<string, any>>('recursos-conocimiento', {
            status: 'draft',
            filters: { slug: { $eq: recursoSlug } },
            populate: ['marca'],
            pagination: { pageSize: 1 },
          })
        : null;
      const recurso = recRes.data?.[0] || draftRes?.data?.[0];
      if (!recurso?.documentId) return opJson({ ok: false, error: 'Recurso no encontrado.' }, 404);

      const capErr = assertOperatorCapability(auth.session, recurso, GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT);
      if (capErr) return capErr;

      const prodRes =
        productorSlugs.length > 0
          ? await strapiFetch<Record<string, any>>('perfiles-productores', {
              filters: { slug: { $in: productorSlugs } },
              pagination: { pageSize: 50 },
            })
          : { data: [] };

      const producerIds = (prodRes.data || []).map((p: any) => p.documentId).filter(Boolean);
      const persistStatus = recRes.data?.[0] ? 'published' : 'draft';
      await strapiUpdate<Record<string, any>>(
        'recursos-conocimiento',
        recurso.documentId,
        { productores: { set: producerIds } },
        { status: persistStatus },
      );

      return opJson({ ok: true, linkedCount: producerIds.length });
    }

    return opJson({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error operando red de aliados.' }, 500);
  }
};
