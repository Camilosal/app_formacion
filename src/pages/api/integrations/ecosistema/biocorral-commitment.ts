import type { APIRoute } from 'astro';
import { createHash } from 'node:crypto';
import { verifyCanonicalRequest } from '../../../../lib/hmac.mjs';
import { strapiCreate, strapiFetch } from '../../../../lib/strapi';

type Metadata = Record<string, unknown>;
type Milestone = { codigo: string; titulo: string; metadata_json?: Metadata };
type Project = {
  codigo: string;
  titulo: string;
  estado: string;
  hitos?: Milestone[];
  matricula?: { estado: string; metadata?: Metadata; edicion?: { estado: string; documentId: string } };
};
type Evidence = { id: string; activity: string; confirmedAt: string };
type CommitmentRequest = {
  action: 'status' | 'accept' | 'preview' | 'share' | 'revoke';
  userId: string;
  farmId: string;
  projectId?: string;
  commitmentId?: string;
  version?: string;
  evidence?: Evidence;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
}

const digest = (...values: unknown[]) => createHash('sha256').update(JSON.stringify(values)).digest('hex');
const uuid = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

async function hasEvent(eventId: string) {
  const result = await strapiFetch('eventos-inbox', {
    filters: { event_id: { $eq: eventId } }, pagination: { pageSize: 1 },
  });
  return Boolean(result.data?.length);
}

async function saveEvent(eventId: string, kind: string, reference: string, summary: Metadata) {
  if (await hasEvent(eventId)) return;
  try {
    await strapiCreate('eventos-inbox', {
      event_id: eventId,
      origen: 'iwagranja',
      tipo_evento: kind,
      referencia: reference,
      estado: 'procesado',
      payload_resumen_json: summary,
      procesado_at: new Date().toISOString(),
    });
  } catch (error) {
    // La clave única resuelve reenvíos concurrentes.
    if (!await hasEvent(eventId)) throw error;
  }
}

export const POST: APIRoute = async ({ request, url }) => {
  const rawBody = await request.text();
  const secret = process.env.BIOCORRAL_PROJECT_HMAC_SECRET?.trim() || process.env.IWAGRANJA_PROJECT_HMAC_SECRET?.trim() || '';
  if (!secret || !verifyCanonicalRequest({
    secret, rawBody, method: request.method, pathAndQuery: url.pathname + url.search,
    timestampHeader: request.headers.get('x-formacion-timestamp'),
    signatureHeader: request.headers.get('x-formacion-signature'),
  }).ok) return json({ error: 'Solicitud de integración inválida.' }, 401);

  let body: CommitmentRequest;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ error: 'JSON inválido.' }, 400);
  }
  if (!body || !uuid(body.userId) || !uuid(body.farmId) ||
    !['status', 'accept', 'preview', 'share', 'revoke'].includes(body.action)) {
    return json({ error: 'Acción inválida.' }, 400);
  }

  try {
    const rows = await strapiFetch<Project>('proyectos-usuario', {
      filters: { estado: { $eq: 'activo' }, estudiante: { iwagranja_user_id: { $eq: body.userId } } },
      populate: { hitos: true, matricula: { populate: ['edicion'] } },
      pagination: { pageSize: 100 },
    });
    const eligible = (rows.data ?? []).flatMap((project) => {
      const membership = project.matricula;
      if (membership?.estado !== 'activa' || membership.metadata?.iwagranjaFarmId !== body.farmId ||
        !membership.edicion?.documentId || !['abierta', 'llena', 'en_curso'].includes(membership.edicion.estado)) return [];
      return (project.hitos ?? []).flatMap((milestone) => {
        const config = milestone.metadata_json;
        const activities = Array.isArray(config?.iwagranjaActivities)
          ? config.iwagranjaActivities.filter((value): value is string => typeof value === 'string').sort() : [];
        if (!activities.length || typeof config?.iwagranjaVersion !== 'string' || !config.iwagranjaVersion.trim()) return [];
        const version = digest(milestone.titulo, config.iwagranjaVersion, activities);
        return [{
          projectId: project.codigo, projectTitle: project.titulo, commitmentId: milestone.codigo,
          commitmentTitle: milestone.titulo, activities, version, cohortId: membership.edicion!.documentId,
        }];
      });
    });
    const consentId = (item: { projectId: string; commitmentId: string; version: string }) =>
      digest(body.userId, body.farmId, item.projectId, item.commitmentId, item.version);
    if (body.action === 'status') {
      return json({ commitments: await Promise.all(eligible.map(async (item) => {
        const consent = consentId(item);
        const revoked = await hasEvent('iwagranja-revoke-' + consent);
        const { cohortId, ...visible } = item;
        return { ...visible, revoked, accepted: !revoked && await hasEvent('iwagranja-accept-' + consent) };
      })) });
    }
    const selected = eligible.find((item) => item.projectId === body.projectId &&
      item.commitmentId === body.commitmentId && item.version === body.version);
    if (!selected) return json({ error: 'El compromiso o la vinculación cambió.' }, 409);

    const consent = consentId(selected);
    const identity = { userId: body.userId, farmId: body.farmId, projectId: selected.projectId,
      commitmentId: selected.commitmentId, version: selected.version };
    const accepted = await hasEvent('iwagranja-accept-' + consent);
    if (body.action === 'revoke') {
      if (!accepted) return json({ error: 'No existe un compromiso aceptado.' }, 409);
      await saveEvent('iwagranja-revoke-' + consent, 'iwagranja.commitment.revoked', selected.cohortId, identity);
      return json({ revoked: true });
    }
    if (await hasEvent('iwagranja-revoke-' + consent)) return json({ error: 'El consentimiento fue revocado.' }, 409);
    if (body.action === 'accept') {
      await saveEvent('iwagranja-accept-' + consent, 'iwagranja.commitment.accepted', selected.cohortId, identity);
      return json({ accepted: true });
    }
    const evidence = body.evidence;
    if (!accepted || !evidence || !/^[a-f0-9]{64}$/.test(evidence.id) ||
      !selected.activities.includes(evidence.activity) ||
      !/^\d{4}-\d{2}-\d{2}T/.test(evidence.confirmedAt) || !Number.isFinite(Date.parse(evidence.confirmedAt))) {
      return json({ error: 'La evidencia no corresponde al compromiso.' }, 409);
    }
    if (body.action === 'preview') {
      return json({ confirmationId: evidence.id, project: selected.projectTitle,
        commitment: selected.commitmentTitle, activity: evidence.activity, confirmedAt: evidence.confirmedAt });
    }
    await saveEvent('iwagranja-evidence-' + evidence.id, 'iwagranja.commitment.evidence', selected.cohortId, {
      ...identity, activity: evidence.activity, confirmedAt: evidence.confirmedAt,
    });
    return json({ confirmed: true, evidenceId: evidence.id });
  } catch {
    return json({ error: 'No se pudo verificar el compromiso en Formación.' }, 503);
  }
};
