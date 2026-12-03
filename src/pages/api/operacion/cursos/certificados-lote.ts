import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { CERTIFICATE_POPULATE_GRAPH, issueCertificateForMatricula } from '../../../../lib/certificado-emision';
import { strapiFetch } from '../../../../lib/strapi';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return jsonRes({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return jsonRes({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const programaDocumentId = String(body.programaDocumentId || '').trim();
  const edicionDocumentId = String(body.edicionDocumentId || '').trim();
  if (!programaDocumentId) {
    return jsonRes({ ok: false, error: 'programaDocumentId es obligatorio.' }, 400);
  }

  try {
    const filters: Record<string, unknown> = {
      programa: { documentId: { $eq: programaDocumentId } },
    };
    if (edicionDocumentId) {
      filters.edicion = { documentId: { $eq: edicionDocumentId } };
    }

    const matRes = await strapiFetch<Record<string, any>>('matriculas', {
      filters,
      populate: CERTIFICATE_POPULATE_GRAPH,
      sort: ['createdAt:asc'],
      pagination: { pageSize: 200 },
    });

    const emitidos: Array<{ matriculaCodigo: string; codigoVerificacion: string; email: string }> = [];
    const yaCertificados: string[] = [];
    const noElegibles: Array<{ matriculaCodigo: string; reasons: string[] }> = [];
    const omitidosEstado: string[] = [];
    const errores: Array<{ matriculaCodigo: string; error: string }> = [];

    for (const mat of matRes.data || []) {
      const mCode = String(mat.codigo || mat.documentId);
      try {
        const result = await issueCertificateForMatricula(mat);
        if (!result.ok) {
          if (result.status === 409) {
            omitidosEstado.push(mCode);
          } else {
            noElegibles.push({ matriculaCodigo: mCode, reasons: result.missingReasons || [result.error] });
          }
          continue;
        }
        if (result.existing) {
          yaCertificados.push(mCode);
        } else {
          emitidos.push({
            matriculaCodigo: mCode,
            codigoVerificacion: result.codigo_verificacion,
            email: mat.estudiante?.email || '',
          });
        }
      } catch (err: any) {
        errores.push({ matriculaCodigo: mCode, error: err?.message || 'Error emitiendo certificado' });
      }
    }

    return jsonRes({
      ok: true,
      emitidos,
      yaCertificados,
      noElegibles,
      omitidosEstado,
      errores,
    });
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error ejecutando emisión masiva de certificados.' }, 500);
  }
};
