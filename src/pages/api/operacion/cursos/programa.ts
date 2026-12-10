import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { loadProgramCourseStructureCheck } from '../../../../lib/course-structure-server';
import { resolverCodigoOfertaExpediente, validateAndBuildProgramaPayload } from '../../../../lib/cursos-studio-core.mjs';
import { strapiCreate, strapiDelete, strapiFetch, strapiUpdate, strapiUploadFile } from '../../../../lib/strapi';

const MAX_PORTADA_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function findSlugOwner(slug: string): Promise<string | null> {
  const [pubRes, draftRes] = await Promise.all([
    strapiFetch<Record<string, any>>('programas', {
      status: 'published',
      filters: { slug: { $eq: slug } },
      fields: ['documentId', 'slug'],
      pagination: { pageSize: 1 },
    }),
    strapiFetch<Record<string, any>>('programas', {
      status: 'draft',
      filters: { slug: { $eq: slug } },
      fields: ['documentId', 'slug'],
      pagination: { pageSize: 1 },
    }),
  ]);
  const hit = pubRes.data?.[0] || draftRes.data?.[0] || null;
  return hit?.documentId || null;
}

function mapProgramaModalidadToRecurso(modalidad: string): { tipo_recurso: string; modalidad_entrega: string } {
  if (modalidad === 'taller_presencial') {
    return { tipo_recurso: 'taller', modalidad_entrega: 'presencial' };
  }
  if (modalidad === 'cohorte_hibrida') {
    return { tipo_recurso: 'taller', modalidad_entrega: 'hibrido' };
  }
  if (modalidad === 'guia_kit') {
    return { tipo_recurso: 'guia', modalidad_entrega: 'descargable' };
  }
  return { tipo_recurso: 'curso', modalidad_entrega: 'asincrono' };
}

const ALLOWED_RESOURCE_LICENSES = new Set([
  'abierta_cc_by',
  'abierta_cc_by_nc_sa',
  'uso_personal_no_redistribuible',
  'uso_comercial_proyecto',
  'institucional',
]);

async function ensureLinkedKnowledgeExpediente(
  programa: Record<string, any>,
  marcaDocId?: string | null,
  licenciaTipoRaw?: string | null,
): Promise<{
  recurso: Record<string, any> | null;
  version: Record<string, any> | null;
  oferta: Record<string, any> | null;
  createdRecurso: boolean;
  createdVersion: boolean;
  createdOferta: boolean;
  warnings: string[];
}> {
  const warnings: string[] = [];
  const slug = String(programa.slug || '').trim();
  let recurso: Record<string, any> | null = null;
  let createdRecurso = false;
  let version: Record<string, any> | null = null;
  let createdVersion = false;
  let oferta: Record<string, any> | null = null;
  let createdOferta = false;

  const [pubRec, draftRec] = await Promise.all([
    strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status: 'published',
      filters: {
        $or: [
          { programa_aprendizaje: { documentId: { $eq: programa.documentId } } },
          { slug: { $eq: slug } },
        ],
      },
      pagination: { pageSize: 1 },
    }),
    strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status: 'draft',
      filters: {
        $or: [
          { programa_aprendizaje: { documentId: { $eq: programa.documentId } } },
          { slug: { $eq: slug } },
        ],
      },
      pagination: { pageSize: 1 },
    }),
  ]);

  recurso = pubRec.data?.[0] || draftRec.data?.[0] || null;
  const mapped = mapProgramaModalidadToRecurso(String(programa.modalidad || 'asincrono'));
  const cleanLicense = String(licenciaTipoRaw || '').trim();
  const resolvedLicencia = ALLOWED_RESOURCE_LICENSES.has(cleanLicense)
    ? cleanLicense
    : 'uso_personal_no_redistribuible';

  if (!recurso?.documentId) {
    const recPayload: Record<string, any> = {
      titulo: programa.titulo,
      slug,
      subtitulo: programa.subtitulo || null,
      resumen: programa.descripcion_corta || null,
      descripcion: programa.descripcion || null,
      tipo_recurso: mapped.tipo_recurso,
      modalidad_entrega: mapped.modalidad_entrega,
      nivel: programa.nivel || 'todos',
      licencia_tipo: resolvedLicencia,
      madurez_tecnica: 'preliminar',
      estado_editorial: 'borrador',
      estado_produccion: 'en_produccion',
      programa_aprendizaje: programa.documentId,
      ...(marcaDocId || programa.marca?.documentId ? { marca: marcaDocId || programa.marca?.documentId } : {}),
    };
    const created = await strapiCreate<Record<string, any>>('recursos-conocimiento', recPayload, { status: 'draft' });
    recurso = created.data;
    createdRecurso = true;
  }

  if (recurso?.documentId) {
    const verRes = await strapiFetch<Record<string, any>>('versiones-recurso', {
      filters: { recurso: { documentId: { $eq: recurso.documentId } } },
      pagination: { pageSize: 5 },
    });
    version = verRes.data?.find((v: any) => v.es_vigente) || verRes.data?.[0] || null;
    if (!version) {
      const createdV = await strapiCreate<Record<string, any>>('versiones-recurso', {
        recurso: recurso.documentId,
        recurso_document_id: recurso.documentId,
        semver: '1.0.0',
        titulo_version: 'Versión inicial 1.0.0',
        estado: 'publicada',
        es_vigente: true,
      });
      version = createdV.data;
      createdVersion = true;
    }

    const ofRes = await strapiFetch<Record<string, any>>('ofertas-comerciales', {
      filters: { recurso: { documentId: { $eq: recurso.documentId } } },
      pagination: { pageSize: 5 },
    });
    oferta = ofRes.data?.[0] || null;
    if (!oferta) {
      const isFree = !programa.requiere_pago || Number(programa.precio_cop || 0) <= 0;
      const ofertaDatos: Record<string, any> = {
        titulo: `Oferta ${programa.titulo}`.slice(0, 120),
        recurso: recurso.documentId,
        es_gratuita: isFree,
        precio_cop: isFree ? 0 : Number(programa.precio_cop || 0),
        moneda: programa.moneda || 'COP',
        disponibilidad_comercial: 'pausada',
        version_scope: 'minor_updates',
        version_scope_base: 'minor_updates',
      };
      // `codigo` es unico y puede seguir ocupado por la oferta de un expediente
      // borrado fuera de la aplicacion: reconectarla (o tomar el siguiente sufijo
      // libre) evita que el puente quede truncado a medias.
      const candidatas = await strapiFetch<Record<string, any>>('ofertas-comerciales', {
        filters: { codigo: { $startsWith: `OF-${slug}-`.slice(0, 60) } },
        populate: { recurso: { fields: ['documentId'] } },
        pagination: { pageSize: 100 },
      });
      const resolucion = resolverCodigoOfertaExpediente(slug, candidatas.data || []);
      if (resolucion.reusarDocumentId) {
        const recuperada = await strapiUpdate<Record<string, any>>('ofertas-comerciales', resolucion.reusarDocumentId, {
          codigo: resolucion.codigo,
          ...ofertaDatos,
        });
        oferta = recuperada.data;
        warnings.push(`Se reconecto la oferta hurfana ${resolucion.codigo}.`);
      } else {
        const createdO = await strapiCreate<Record<string, any>>('ofertas-comerciales', {
          codigo: resolucion.codigo,
          ...ofertaDatos,
        });
        oferta = createdO.data;
        createdOferta = true;
      }
    }
  }

  return { recurso, version, oferta, createdRecurso, createdVersion, createdOferta, warnings };
}

export const POST: APIRoute = async ({ request }) => {
  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return jsonRes({ ok: false, error: 'Unauthorized' }, 401);
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  let raw: Record<string, any> = {};
  let portadaFile: File | null = null;

  try {
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      for (const [key, val] of form.entries()) {
        if (val instanceof File) {
          if (key === 'portada' && val.size > 0) {
            portadaFile = val;
          }
        } else {
          raw[key] = val;
        }
      }
      // Checkboxes omitidos en FormData llegan undefined -> false explícito
      raw.requiere_pago = form.has('requiere_pago')
        ? form.get('requiere_pago') === 'true' || form.get('requiere_pago') === 'on'
        : false;
      raw.certificable = form.has('certificable')
        ? form.get('certificable') === 'true' || form.get('certificable') === 'on'
        : false;
      raw.requiereAsistencia = form.has('requiereAsistencia')
        ? form.get('requiereAsistencia') === 'true' || form.get('requiereAsistencia') === 'on'
        : false;
      raw.requierePracticaAprobada = form.has('requierePracticaAprobada')
        ? form.get('requierePracticaAprobada') === 'true' || form.get('requierePracticaAprobada') === 'on'
        : false;
      raw.requiereRubrica4N = form.has('requiereRubrica4N')
        ? form.get('requiereRubrica4N') === 'true' || form.get('requiereRubrica4N') === 'on'
        : false;
      raw.requiereReflexionMetacognitiva = form.has('requiereReflexionMetacognitiva')
        ? form.get('requiereReflexionMetacognitiva') === 'true' || form.get('requiereReflexionMetacognitiva') === 'on'
        : false;
    } else {
      raw = await request.json();
    }
  } catch {
    return jsonRes({ ok: false, error: 'Formato de petición inválido.' }, 400);
  }

  const action = String(raw.action || (raw.documentId ? 'update' : 'create')).trim();
  const documentId = String(raw.documentId || '').trim();

  if (action === 'ensure_expediente') {
    if (!documentId) {
      return jsonRes({ ok: false, error: 'documentId es obligatorio para crear o vincular el expediente.' }, 400);
    }
    try {
      const [pubProg, draftProg] = await Promise.all([
        strapiFetch<Record<string, any>>('programas', {
          status: 'published',
          filters: { documentId: { $eq: documentId } },
          populate: ['marca'],
          pagination: { pageSize: 1 },
        }),
        strapiFetch<Record<string, any>>('programas', {
          status: 'draft',
          filters: { documentId: { $eq: documentId } },
          populate: ['marca'],
          pagination: { pageSize: 1 },
        }),
      ]);
      const prog = pubProg.data?.[0] || draftProg.data?.[0] || null;
      if (!prog) {
        return jsonRes({ ok: false, error: 'Programa no encontrado.' }, 404);
      }
      const linkedExpediente = await ensureLinkedKnowledgeExpediente(prog, prog.marca?.documentId || null);
      return jsonRes({
        ok: true,
        action: 'ensure_expediente',
        linkedExpediente,
        links: {
          operacionRecursoUrl: linkedExpediente.recurso?.slug ? `/operacion/recursos/${linkedExpediente.recurso.slug}` : '/operacion/recursos',
          previewUrl: linkedExpediente.recurso?.slug ? `/p/${linkedExpediente.recurso.slug}` : null,
        },
      });
    } catch (err: any) {
      return jsonRes({ ok: false, error: err?.message || 'No se pudo vincular el expediente del programa.' }, 500);
    }
  }

  if (action === 'delete') {
    if (!documentId) {
      return jsonRes({ ok: false, error: 'documentId es obligatorio para eliminar.' }, 400);
    }
    try {
      await strapiDelete('programas', documentId);
      return jsonRes({ ok: true, deleted: documentId });
    } catch (err: any) {
      return jsonRes({ ok: false, error: err?.message || 'No se pudo eliminar el curso.' }, 500);
    }
  }

  let portadaId: number | undefined;
  if (portadaFile) {
    if (portadaFile.size > MAX_PORTADA_BYTES) {
      return jsonRes({ ok: false, error: 'La imagen de portada supera el máximo permitido (5 MB).' }, 400);
    }
    const mime = String(portadaFile.type || '').toLowerCase();
    if (mime && !ALLOWED_IMAGE_MIMES.has(mime)) {
      return jsonRes({ ok: false, error: 'Formato de portada no permitido. Usa JPG, PNG, WEBP o AVIF.' }, 400);
    }
    try {
      const uploaded = await strapiUploadFile(portadaFile);
      portadaId = uploaded.id;
    } catch (err: any) {
      return jsonRes({ ok: false, error: err?.message || 'Error subiendo imagen de portada.' }, 500);
    }
  }

  const built = validateAndBuildProgramaPayload({
    ...raw,
    ...(portadaId ? { portadaId } : {}),
  });
  if (!built.ok) {
    return jsonRes({ ok: false, error: built.error }, 400);
  }

  try {
    const slugOwner = await findSlugOwner(String(built.data.slug));
    if (slugOwner && slugOwner !== documentId) {
      return jsonRes({ ok: false, error: `Ya existe otro curso con el slug "${built.data.slug}".` }, 409);
    }

    if (action === 'create') {
      if (built.publishStatus === 'published') {
        return jsonRes(
          {
            ok: false,
            code: 'course_lessons_incomplete',
            error:
              'Guarda primero el curso como borrador y completa al menos una lección con sus 4 estaciones mínimas antes de publicarlo.',
          },
          409,
        );
      }
      const res = await strapiCreate<Record<string, any>>('programas', built.data, { status: built.publishStatus });
      // El puente automático programa -> recurso queda fuera de la creación: el
      // tipo del recurso se declara en el recurso, no se deriva de `programa.modalidad`.
      // `ensureLinkedKnowledgeExpediente` solo se invoca vía action: 'ensure_expediente'.
      const linkedExpediente: Record<string, any> | null = null;
      const warnings: string[] = [];
      return jsonRes({
        ok: true,
        action: 'create',
        programa: res.data,
        publishStatus: built.publishStatus,
        linkedExpediente,
        warnings,
        links: {
          studioUrl: `/operacion/cursos/${res.data?.slug || built.data.slug}`,
          operacionRecursoUrl: linkedExpediente?.recurso?.slug ? `/operacion/recursos/${linkedExpediente.recurso.slug}` : '/operacion/recursos',
          previewUrl: `/p/${res.data?.slug || built.data.slug}`,
        },
      });
    }

    if (!documentId) {
      return jsonRes({ ok: false, error: 'documentId es obligatorio para actualizar el curso.' }, 400);
    }

    if (built.publishStatus === 'published') {
      const check = await loadProgramCourseStructureCheck(documentId);
      if (!check.ok) {
        return jsonRes(
          {
            ok: false,
            code: 'course_lessons_incomplete',
            error: check.summary,
            incompleteLessons: check.incompleteLessons,
          },
          409,
        );
      }
    }

    const res = await strapiUpdate<Record<string, any>>('programas', documentId, built.data, {
      status: built.publishStatus,
    });
    return jsonRes({ ok: true, action: 'update', programa: res.data, publishStatus: built.publishStatus });
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error guardando el curso en Strapi.' }, 500);
  }
};
