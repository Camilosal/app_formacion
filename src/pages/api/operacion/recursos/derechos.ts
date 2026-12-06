import type { APIRoute } from 'astro';
import {
  GOVERNANCE_CAPABILITIES,
  operatorMatchesResourceBrand,
} from '../../../../lib/kh-governance-core.mjs';
import { reconcileEntitlementBalance } from '../../../../lib/kh11-entitlements-core.mjs';
import {
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { strapiAction, strapiFetch } from '../../../../lib/strapi';

function parseStrapiHttpError(err: any): { status: number; payload: Record<string, any> } | null {
  const msg = String(err?.message || '');
  const match = msg.match(/HTTP\s+(4\d\d|5\d\d):\s*(.*)$/s);
  if (!match) return null;
  const status = Number(match[1]);
  try {
    const parsed = JSON.parse(match[2]);
    if (parsed && typeof parsed === 'object') {
      return { status, payload: parsed };
    }
  } catch {
    // fallback
  }
  return { status, payload: { ok: false, error: match[2] || msg } };
}

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const beneficiarioSubjectKey = (url.searchParams.get('beneficiarioSubjectKey') || '').trim();
  const ordenId = (url.searchParams.get('ordenId') || '').trim();
  const codigo = (url.searchParams.get('codigo') || '').trim();
  const recursoSlug = (url.searchParams.get('recursoSlug') || '').trim();

  try {
    const filters: Record<string, any> = {};
    if (beneficiarioSubjectKey) filters.beneficiario_subject_key = { $eq: beneficiarioSubjectKey };
    if (ordenId) filters.orden_id = { $eq: ordenId };
    if (codigo) filters.codigo = { $eq: codigo };
    if (recursoSlug) filters.recurso = { slug: { $eq: recursoSlug } };

    const res = await strapiFetch<Record<string, any>>('derechos-acompanamiento', {
      filters,
      populate: ['recurso', 'recurso.marca', 'concesion_acceso', 'movimientos'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 100 },
    });

    const visible = (res.data || []).filter((item) => {
      if (!item.recurso) return auth.session.role === 'superadmin' || (auth.session.marcas || []).includes('*');
      return operatorMatchesResourceBrand(auth.session, item.recurso);
    });

    const derechos = visible.map((d) => {
      const movs = Array.isArray(d.movimientos)
        ? [...d.movimientos].sort((a, b) => Date.parse(String(a.createdAt || 0)) - Date.parse(String(b.createdAt || 0)))
        : [];
      const reconcile = reconcileEntitlementBalance(d, movs);
      return {
        documentId: d.documentId,
        codigo: d.codigo,
        origen: d.origen,
        ordenId: d.orden_id,
        lineaId: d.linea_id,
        componenteId: d.componente_id,
        beneficiarioSubjectKey: d.beneficiario_subject_key,
        tipoDerecho: d.tipo_derecho,
        estado: d.estado,
        recursoSlug: d.recurso?.slug || null,
        concesionCodigo: d.concesion_acceso?.codigo || null,
        saldo: {
          otorgadas: Number(d.unidades_otorgadas || 0),
          disponibles: Number(d.unidades_disponibles || 0),
          retenidas: Number(d.unidades_retenidas || 0),
          comprometidas: Number(d.unidades_comprometidas || 0),
          consumidas: Number(d.unidades_consumidas || 0),
          penalizadas: Number(d.unidades_penalizadas || 0),
          revocadas: Number(d.unidades_revocadas || 0),
          expiradas: Number(d.unidades_expiradas || 0),
        },
        vigenciaDesde: d.vigencia_desde || null,
        vigenciaHasta: d.vigencia_hasta || null,
        movimientosCount: movs.length,
        movimientos: movs,
        reconcile,
      };
    });

    const resumen = {
      totalDerechos: derechos.length,
      totalDisponibles: derechos.reduce((s, d) => s + d.saldo.disponibles, 0),
      totalRetenidas: derechos.reduce((s, d) => s + d.saldo.retenidas, 0),
      totalComprometidas: derechos.reduce((s, d) => s + d.saldo.comprometidas, 0),
      totalConsumidas: derechos.reduce((s, d) => s + d.saldo.consumidas, 0),
    };

    return opJson({ ok: true, resumen, derechos });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando derechos' }, 500);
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

  const capErr = assertOperatorCapability(
    auth.session,
    body.marcaSlug ? { marca: { slug: body.marcaSlug } } : null,
    GOVERNANCE_CAPABILITIES.MANAGE_SPECIALIST_HABILITATIONS,
  );
  if (capErr) return capErr;

  const action = String(body.action || (body.tipoMovimiento || body.tipo_movimiento ? 'operar' : 'otorgar')).trim();

  try {
    if (action === 'otorgar') {
      const res = await strapiAction('derechos-acompanamiento/otorgar', 'POST', {
        ...body,
        actor: auth.session.username,
      });
      return opJson(res, 200);
    }

    if (action === 'operar') {
      const res = await strapiAction('derechos-acompanamiento/operar', 'POST', {
        ...body,
        actor: auth.session.username,
      });
      return opJson(res, 200);
    }

    return opJson({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    const parsed = parseStrapiHttpError(err);
    if (parsed) {
      return opJson(parsed.payload, parsed.status);
    }
    return opJson({ ok: false, error: err?.message || 'Error operando ledger de derechos' }, 500);
  }
};
