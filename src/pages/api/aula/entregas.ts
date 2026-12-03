import type { APIRoute } from 'astro';
import { validateEntregaPayload } from '../../../lib/entregas-core.mjs';
import { resolveSubjectKey } from '../../../lib/evidencias-acl.mjs';
import { validateEntregaPedagogicaFields } from '../../../lib/kh-competencias-rubrica.mjs';
import { emitLearningEvent } from '../../../lib/kh-xapi';
import { notificarEventoFormacion } from '../../../lib/notificar';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { DEFAULT_PRIVATE_DIR, writePrivateEvidenciaFile } from '../../../lib/private-storage.mjs';
import { strapiCreate, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Inicia sesión para enviar tu entrega práctica.' }, 401);
  }

  let matriculaDocumentId = '';
  let leccionDocumentId = '';
  let evidenciaTexto = '';
  let externalPracticeRef = '';
  let reflexionMetacognitiva = '';
  let errorObservadoEmt = '';
  let file: File | null = null;

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  try {
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      matriculaDocumentId = String(form.get('matriculaDocumentId') || '').trim();
      leccionDocumentId = String(form.get('leccionDocumentId') || '').trim();
      evidenciaTexto = String(form.get('evidenciaTexto') || '').trim();
      externalPracticeRef = String(form.get('externalPracticeRef') || '').trim();
      reflexionMetacognitiva = String(form.get('reflexionMetacognitiva') || '').trim();
      errorObservadoEmt = String(form.get('errorObservadoEmt') || '').trim();
      const rawFile = form.get('archivo');
      if (rawFile instanceof File && rawFile.size > 0) {
        file = rawFile;
      }
    } else {
      const body = await request.json();
      matriculaDocumentId = typeof body?.matriculaDocumentId === 'string' ? body.matriculaDocumentId.trim() : '';
      leccionDocumentId = typeof body?.leccionDocumentId === 'string' ? body.leccionDocumentId.trim() : '';
      evidenciaTexto = typeof body?.evidenciaTexto === 'string' ? body.evidenciaTexto.trim() : '';
      externalPracticeRef = typeof body?.externalPracticeRef === 'string' ? body.externalPracticeRef.trim() : '';
      reflexionMetacognitiva =
        typeof body?.reflexionMetacognitiva === 'string' ? body.reflexionMetacognitiva.trim() : '';
      errorObservadoEmt = typeof body?.errorObservadoEmt === 'string' ? body.errorObservadoEmt.trim() : '';
    }
  } catch {
    return json({ ok: false, error: 'Formato de solicitud inválido.' }, 400);
  }

  if (!matriculaDocumentId || !leccionDocumentId) {
    return json({ ok: false, error: 'matriculaDocumentId y leccionDocumentId son requeridos.' }, 400);
  }

  const validation = validateEntregaPayload({
    evidenciaTexto,
    externalPracticeRef,
    file: file ? { size: file.size, type: file.type, name: file.name } : null,
  });
  if (!validation.ok) {
    return json({ ok: false, error: validation.error }, 400);
  }

  try {
    const matRes = await strapiFetchOne<Record<string, any>>('matriculas', matriculaDocumentId, {
      populate: ['estudiante', 'programa'],
    });
    const matricula = matRes.data;
    if (!matricula || matricula.estudiante?.documentId !== session.estudianteDocumentId) {
      return json({ ok: false, error: 'La matrícula no pertenece al estudiante autenticado.' }, 403);
    }
    if (matricula.estado !== 'activa' && matricula.estado !== 'completada') {
      return json({ ok: false, error: 'La matrícula no está activa.' }, 403);
    }

    const requiereReflexion = Boolean(matricula.programa?.reglas_certificado_json?.requiereReflexionMetacognitiva);
    const pedValidation = validateEntregaPedagogicaFields({
      reflexionMetacognitiva,
      errorObservadoEmt,
      requiereReflexion,
    });
    if (!pedValidation.ok) {
      return json({ ok: false, error: pedValidation.error }, 400);
    }

    const existingRes = await strapiFetch<Record<string, any>>('entregas-practicas', {
      filters: {
        matricula: { documentId: { $eq: matriculaDocumentId } },
        leccion: { documentId: { $eq: leccionDocumentId } },
      },
      populate: ['archivo'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 1 },
    });
    const existing = existingRes.data[0];
    if (existing?.estado_revision === 'aprobada') {
      return json({ ok: false, error: 'Tu entrega práctica en esta lección ya fue aprobada.' }, 409);
    }

    const basePayload: Record<string, unknown> = {
      origen: 'aula',
      evidencia_texto: evidenciaTexto || null,
      external_practice_ref: externalPracticeRef || null,
      reflexion_metacognitiva: pedValidation.reflexionMetacognitiva,
      error_observado_emt: pedValidation.errorObservadoEmt,
      estado_revision: 'pendiente',
      feedback_instructor: null,
      revisado_at: null,
      privacidad: 'privada_titular',
    };

    let saved: Record<string, any>;
    if (existing?.documentId) {
      const upd = await strapiUpdate<Record<string, any>>('entregas-practicas', existing.documentId, basePayload);
      saved = upd.data;
    } else {
      const created = await strapiCreate<Record<string, any>>('entregas-practicas', {
        ...basePayload,
        matricula: matriculaDocumentId,
        leccion: leccionDocumentId,
      });
      saved = created.data;
    }

    let privateMeta: {
      rutaPrivada: string;
      filename: string;
      mimeType: string;
      sha256: string;
    } | null = null;

    if (file && saved?.documentId) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const subjectKey = resolveSubjectKey(matricula.estudiante);
      const written = await writePrivateEvidenciaFile({
        baseDir: DEFAULT_PRIVATE_DIR,
        subjectKey,
        entregaId: saved.documentId,
        originalName: file.name || 'evidencia.bin',
        buffer,
      });
      privateMeta = {
        rutaPrivada: written.rutaPrivada,
        filename: written.filename,
        mimeType: written.mimeType,
        sha256: written.sha256,
      };
      const patched = await strapiUpdate<Record<string, any>>('entregas-practicas', saved.documentId, {
        archivo: null,
        archivo_privado_ruta: written.rutaPrivada,
        archivo_privado_nombre: written.filename,
        archivo_privado_mime: written.mimeType,
        archivo_privado_sha256: written.sha256,
        privacidad: 'privada_titular',
      });
      saved = patched.data || saved;
    }

    notificarEventoFormacion({
      eventType: 'entrega.enviada',
      eventId: `frm_ent_${saved.documentId || Date.now()}_${Date.now()}`,
      data: {
        entregaDocumentId: saved.documentId || null,
        matriculaCodigo: matricula.codigo || matriculaDocumentId,
        programaSlug: matricula.programa?.slug || null,
        programaTitulo: matricula.programa?.titulo || null,
        leccionDocumentId,
        email: session.email,
        nombre: session.nombre,
        hasArchivo: Boolean(privateMeta || saved.archivo_privado_ruta || existing?.archivo?.url),
      },
    }).catch(() => {});

    const hasPrivateOrLegacy = Boolean(
      privateMeta?.rutaPrivada || saved.archivo_privado_ruta || existing?.archivo_privado_ruta || existing?.archivo?.url,
    );

    const subjectKey = resolveSubjectKey(matricula.estudiante) || session.subjectKey;
    if (saved?.documentId) {
      emitLearningEvent({
        actorSubjectKey: subjectKey,
        verb: pedValidation.errorObservadoEmt ? 'logged_error' : 'submitted_artifact',
        objectType: 'entrega-practica',
        objectId: saved.documentId,
        objectSlug: matricula.programa?.slug || null,
        channel: 'aula_web',
        result: {
          hasArchivo: hasPrivateOrLegacy,
          hasEmt: Boolean(pedValidation.errorObservadoEmt),
          hasReflexion: Boolean(pedValidation.reflexionMetacognitiva),
        },
        estudianteDocumentId: matricula.estudiante?.documentId || session.estudianteDocumentId,
      }).catch(() => {});
    }

    return json({
      ok: true,
      entrega: {
        documentId: saved.documentId || null,
        estado_revision: 'pendiente',
        privacidad: saved.privacidad || 'privada_titular',
        archivoUrl: hasPrivateOrLegacy && saved.documentId ? `/api/evidencias/${saved.documentId}/archivo` : null,
        archivoNombre:
          privateMeta?.filename ||
          saved.archivo_privado_nombre ||
          existing?.archivo_privado_nombre ||
          existing?.archivo?.name ||
          null,
      },
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error guardando la entrega práctica.' }, 500);
  }
};
