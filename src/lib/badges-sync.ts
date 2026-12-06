import { evaluateBadgeEligibilities, generateBadgeVerificationCode } from './badges-pulse-core.mjs';
import { notificarEventoFormacion } from './notificar';
import { strapiCreate, strapiFetch } from './strapi';

export async function syncStudentBadges(input: {
  subjectKey?: string | null;
  estudianteDocumentId?: string | null;
  titularNombre?: string | null;
  email?: string | null;
  progresos?: Array<Record<string, any>>;
  entregas?: Array<Record<string, any>>;
  proyectos?: Array<Record<string, any>>;
}): Promise<{
  insignias: Array<Record<string, any>>;
  newlyIssued: Array<Record<string, any>>;
}> {
  const subjectKey = String(input.subjectKey || '').trim();
  if (!subjectKey) {
    return { insignias: [], newlyIssued: [] };
  }

  let progresos = Array.isArray(input.progresos) ? input.progresos : null;
  let entregas = Array.isArray(input.entregas) ? input.entregas : null;
  let proyectos = Array.isArray(input.proyectos) ? input.proyectos : null;

  if ((!progresos || !entregas) && input.estudianteDocumentId) {
    const matRes = await strapiFetch<Record<string, any>>('matriculas', {
      filters: { estudiante: { documentId: { $eq: input.estudianteDocumentId } } },
      populate: ['progresos', 'entregas'],
      pagination: { pageSize: 50 },
    }).catch(() => ({ data: [] }));
    const mats = matRes.data || [];
    if (!progresos) progresos = mats.flatMap((m: any) => (Array.isArray(m.progresos) ? m.progresos : []));
    if (!entregas) entregas = mats.flatMap((m: any) => (Array.isArray(m.entregas) ? m.entregas : []));
  }

  if (!proyectos) {
    const pryRes = await strapiFetch<Record<string, any>>('proyectos-usuario', {
      filters: { subject_key: { $eq: subjectKey } },
      populate: ['hitos'],
      pagination: { pageSize: 50 },
    }).catch(() => ({ data: [] }));
    proyectos = pryRes.data || [];
  }

  const eligible = evaluateBadgeEligibilities({
    progresos: progresos || [],
    entregas: entregas || [],
    proyectos: proyectos || [],
  });

  const existingRes = await strapiFetch<Record<string, any>>('insignias-emitidas', {
    filters: { subject_key: { $eq: subjectKey } },
    sort: ['emitida_at:desc'],
    pagination: { pageSize: 50 },
  }).catch(() => ({ data: [] }));

  const existingList = existingRes.data || [];
  const existingCodes = new Set(existingList.map((b: any) => String(b.insignia_codigo || '')));
  const newlyIssued: Array<Record<string, any>> = [];

  for (const item of eligible) {
    if (existingCodes.has(item.insignia_codigo)) continue;
    try {
      const created = await strapiCreate<Record<string, any>>('insignias-emitidas', {
        codigo_verificacion: generateBadgeVerificationCode(),
        insignia_codigo: item.insignia_codigo,
        nombre_insignia: item.nombre_insignia,
        criterio_cumplido: item.criterio_cumplido,
        titular_nombre_snapshot: String(input.titularNombre || 'Participante Hub').trim(),
        subject_key: subjectKey,
        es_publica: false,
        emitida_at: new Date().toISOString(),
        evidencia_ref: item.evidencia_ref,
        ...(input.estudianteDocumentId ? { estudiante: input.estudianteDocumentId } : {}),
        ...(item.entregaDocumentId ? { entrega: item.entregaDocumentId } : {}),
        ...(item.proyectoDocumentId ? { proyecto: item.proyectoDocumentId } : {}),
      });
      if (created?.data) {
        newlyIssued.push(created.data);
        existingCodes.add(item.insignia_codigo);
        const recipientEmail = String(input.email || '').trim();
        if (recipientEmail) {
          notificarEventoFormacion({
            eventType: 'insignia.emitida',
            eventId: `insignia_${subjectKey}_${item.insignia_codigo}`,
            data: {
              email: recipientEmail,
              nombre: input.titularNombre || 'Estudiante',
              nombreInsignia: item.nombre_insignia,
              codigoVerificacion: created.data.codigo_verificacion,
            },
          }).catch(() => {});
        }
      }
    } catch {
      // Idempotencia ante colisiones concurrentes por índice único (subject_key, insignia_codigo)
    }
  }

  if (newlyIssued.length > 0) {
    const refreshed = await strapiFetch<Record<string, any>>('insignias-emitidas', {
      filters: { subject_key: { $eq: subjectKey } },
      sort: ['emitida_at:desc'],
      pagination: { pageSize: 50 },
    }).catch(() => ({ data: [...newlyIssued, ...existingList] }));
    return { insignias: refreshed.data || [], newlyIssued };
  }

  return { insignias: existingList, newlyIssued: [] };
}
