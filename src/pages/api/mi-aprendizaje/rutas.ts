import type { APIRoute } from 'astro';
import {
  evaluateRouteLaunchReadiness,
  EXTERNAL_SERVICE_NODE_STATES,
  EXTERNAL_STORE_NODE_STATES,
  generateInitialMilestonesFromRoute,
  hydrateRoutePersonalStatus,
} from '../../../lib/kh12-routes-core.mjs';
import { hydrateActiveRoutesForUser, loadUserRouteHydrationSources } from '../../../lib/kh12-personal-routes';
import { loadPublishedRoutesCatalog, loadRouteDetailBySlug } from '../../../lib/kh12-routes-loader';
import { deriveRouteProjectCode, generateMilestoneCode, validateProjectOwnership } from '../../../lib/kh-projects-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiCreate, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}

function inferProjectDomainFromCategory(cat?: string | null): string {
  switch (String(cat || '').trim()) {
    case 'agroecologia-meliponicultura':
      return 'meliponas';
    case 'arquitectura-mobiliario-espacios':
      return 'carpinteria_espacios';
    case 'cafe-gastronomia-origen':
      return 'cafe';
    case 'tierras-finanzas-gestion-rural':
      return 'tierras';
    default:
      return 'general';
  }
}

/**
 * Proyecto del estudiante asociado a una ruta, si existe. KH-14.2 I0.6 (R-I05-02): se llama dos veces
 * en `iniciar_ruta` —antes de escribir, para acotar la ventana de carrera, y después de un INSERT
 * fallido, para recuperar el proyecto que la otra instancia (o el otro request) ya confirmó—. No filtra
 * `estado` a propósito: el dominio es "un proyecto por (estudiante, ruta)", así que uno en pausa o
 * completado tampoco se vuelve a crear.
 */
async function findRouteProjectBySubject(subjectKey: string, rutaDocumentId: string) {
  const res = await strapiFetch<Record<string, any>>('proyectos-usuario', {
    filters: {
      subject_key: { $eq: subjectKey },
      ruta_conocimiento: { documentId: { $eq: rutaDocumentId } },
    },
    pagination: { pageSize: 1 },
  }).catch(() => ({ data: [] }));
  return (res.data || [])[0] || null;
}

export const GET: APIRoute = async ({ request }) => {
  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  try {
    const [sources, publishedRoutes] = await Promise.all([
      loadUserRouteHydrationSources({
        subjectKey: session.subjectKey,
        estudianteDocumentId: session.estudianteDocumentId,
        email: session.email,
      }),
      loadPublishedRoutesCatalog(),
    ]);

    if (!sources) {
      return json({ ok: true, reservasDegraded: false, rutasActivas: [] });
    }

    const result = await hydrateActiveRoutesForUser(sources, publishedRoutes);
    return json({ ok: true, ...result });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error cargando rutas activas' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || '').trim();
  const sources = await loadUserRouteHydrationSources({
    subjectKey: session.subjectKey,
    estudianteDocumentId: session.estudianteDocumentId,
    email: session.email,
  });

  if (!sources) {
    return json({ ok: false, error: 'Perfil de estudiante no encontrado', code: 'student_not_found' }, 404);
  }

  try {
    if (action === 'iniciar_ruta') {
      const rutaSlug = String(body.rutaSlug || '').trim();
      if (!rutaSlug) {
        return json({ ok: false, error: 'rutaSlug es obligatorio' }, 400);
      }

      const detail = await loadRouteDetailBySlug(rutaSlug);
      if (!detail.ruta) {
        return json({ ok: false, error: 'Ruta no encontrada o no publicada' }, 404);
      }

      const existing = sources.proyectos.find(
        (p) => String(p?.ruta_conocimiento?.documentId || '') === String(detail.ruta!.documentId),
      );

      let proyecto = existing || null;
      let created = false;
      if (!proyecto) {
        // KH-14.2 I0.5 (HU-01-02 / R02-UX05): única regla autorizada de viabilidad, evaluada
        // por el servidor ANTES de cualquier escritura. Un proyecto ya iniciado no se re-gatea
        // (recorrido histórico intacto, D-KH12-08.3).
        const launch = evaluateRouteLaunchReadiness({
          ruta: detail.ruta,
          etapas: detail.etapas,
          reservasCatalogBySlug: detail.reservasMap,
          reservasDegraded: Boolean(detail.reservasDegraded),
        });
        if (!launch.iniciable) {
          return json(
            {
              ok: false,
              code: 'ped01_readiness_required',
              error: launch.blockers[0]?.message || 'La ruta no puede iniciarse en este momento.',
              blockers: launch.blockers.map((b) => ({
                dimension: b.dimension,
                code: b.code,
                message: b.message,
                ...(b.nodoCodigo ? { nodoCodigo: b.nodoCodigo } : {}),
              })),
              unknownState: launch.unknownState,
            },
            409,
          );
        }

        // Re-chequeo dirigido justo antes de crear: acota la ventana de carrera entre requests
        // concurrentes. No la cierra —dos instancias pueden leer a la vez—, por eso la escritura va
        // con `codigo` derivado y con recuperación después del fallo (KH-14.2 I0.6, R-I05-02).
        const raced = await findRouteProjectBySubject(sources.subjectKey, detail.ruta.documentId);

        if (raced) {
          proyecto = raced;
        } else {
          const title = String(body.tituloProyecto || '').trim() || `Mi proyecto: ${detail.ruta.titulo}`;
          try {
            const createRes = await strapiCreate<Record<string, any>>('proyectos-usuario', {
              // Clave derivada de (subject_key, ruta): si otra instancia del BFF está insertando el
              // mismo proyecto en este instante, la Unique de `codigo` decide aquí y no se duplica.
              codigo: deriveRouteProjectCode(sources.subjectKey, detail.ruta.documentId),
              subject_key: sources.subjectKey,
              titulo: title.slice(0, 160),
              descripcion: String(detail.ruta.objetivo_central || '').slice(0, 1000),
              dominio: inferProjectDomainFromCategory(detail.ruta.categoria_slug),
              estado: 'activo',
              fecha_inicio: new Date().toISOString(),
              consentimiento_portafolio: false,
              estudiante: sources.estudianteDocumentId,
              ruta_conocimiento: detail.ruta.documentId,
              metadata_json: {
                ruta_slug: detail.ruta.slug,
                ruta_nodos_externos: {},
              },
            });
            proyecto = createRes.data;
            created = true;
          } catch (err) {
            // Perder la carrera no es un fallo del estudiante: la fila que impedía el INSERT ES el
            // proyecto que pidió. Se relee y se responde idempotente (200, created:false). Si además
            // la lectura está vacía, el error era otro (Strapi caído, validación) y se propaga.
            const recovery = await findRouteProjectBySubject(sources.subjectKey, detail.ruta.documentId);
            if (!recovery) throw err;
            proyecto = recovery;
          }
        }
      }

      const existingHitosRes = await strapiFetch<Record<string, any>>('hitos-proyecto', {
        filters: { proyecto: { documentId: { $eq: proyecto.documentId } } },
        pagination: { pageSize: 100 },
      }).catch(() => ({ data: [] }));
      const existingHitoNodeCodes = new Set(
        (existingHitosRes.data || []).map((h) => String(h?.metadata_json?.nodo_codigo || '').trim()).filter(Boolean),
      );

      const templates = generateInitialMilestonesFromRoute({ ruta: detail.ruta, etapas: detail.etapas });
      let hitosCreados = 0;
      for (const tpl of templates) {
        if (existingHitoNodeCodes.has(tpl.nodoCodigo)) continue;
        await strapiCreate('hitos-proyecto', {
          codigo: generateMilestoneCode(),
          subject_key: sources.subjectKey,
          titulo: tpl.titulo,
          descripcion: tpl.descripcion,
          orden: tpl.orden,
          estado: 'pendiente',
          ...(tpl.dia_objetivo ? { dia_objetivo: tpl.dia_objetivo } : {}),
          app_origen: tpl.app_origen,
          metadata_json: tpl.metadata_json,
          proyecto: proyecto.documentId,
        });
        hitosCreados += 1;
      }

      return json(
        {
          ok: true,
          action: 'iniciar_ruta',
          created,
          hitosCreados,
          proyecto: {
            documentId: proyecto.documentId,
            codigo: proyecto.codigo,
            titulo: proyecto.titulo,
          },
        },
        created ? 201 : 200,
      );
    }

    if (action === 'actualizar_nodo_externo') {
      const proyectoDocumentId = String(body.proyectoDocumentId || '').trim();
      const nodoCodigo = String(body.nodoCodigo || '').trim();
      const estado = String(body.estado || '').trim();
      const nota = typeof body.nota === 'string' ? body.nota.trim().slice(0, 400) : '';

      if (!proyectoDocumentId || !nodoCodigo || !estado) {
        return json({ ok: false, error: 'proyectoDocumentId, nodoCodigo y estado son obligatorios' }, 400);
      }

      const projRes = await strapiFetchOne<Record<string, any>>('proyectos-usuario', proyectoDocumentId, {
        populate: ['ruta_conocimiento', 'estudiante'],
      }).catch(() => null);
      const proyecto = projRes?.data || null;
      if (!proyecto) return json({ ok: false, error: 'Proyecto no encontrado' }, 404);
      if (!validateProjectOwnership(proyecto, sources.subjectKey)) {
        return json({ ok: false, error: 'No tienes permiso sobre este proyecto', code: 'forbidden_project' }, 403);
      }

      const rutaSlug = String(proyecto?.ruta_conocimiento?.slug || proyecto?.metadata_json?.ruta_slug || '').trim();
      if (!rutaSlug) return json({ ok: false, error: 'El proyecto no está asociado a una ruta' }, 400);

      const detail = await loadRouteDetailBySlug(rutaSlug);
      const targetNode = detail.etapas
        .flatMap((e) => e.nodos || [])
        .find((n) => String(n.codigo || '') === nodoCodigo);
      if (!targetNode) return json({ ok: false, error: 'Nodo no encontrado en la ruta' }, 404);

      if (targetNode.tipo_nodo === 'bien_fisico_tienda' && !EXTERNAL_STORE_NODE_STATES.includes(estado)) {
        return json({ ok: false, error: `Estado inválido para bien físico (${estado}).` }, 400);
      }
      if (targetNode.tipo_nodo === 'servicio_fisico_tienda' && !EXTERNAL_SERVICE_NODE_STATES.includes(estado)) {
        return json({ ok: false, error: `Estado inválido para servicio físico (${estado}).` }, 400);
      }
      if (!['bien_fisico_tienda', 'servicio_fisico_tienda'].includes(targetNode.tipo_nodo)) {
        return json({ ok: false, error: 'Solo los nodos de tienda/servicio externo admiten actualización autodeclarada' }, 400);
      }

      const prevMeta = proyecto.metadata_json && typeof proyecto.metadata_json === 'object' ? proyecto.metadata_json : {};
      const prevExt =
        prevMeta.ruta_nodos_externos && typeof prevMeta.ruta_nodos_externos === 'object'
          ? prevMeta.ruta_nodos_externos
          : {};
      const nextMeta = {
        ...prevMeta,
        ruta_nodos_externos: {
          ...prevExt,
          [nodoCodigo]: {
            estado,
            nota,
            actualizadoAt: new Date().toISOString(),
          },
        },
      };

      await strapiUpdate('proyectos-usuario', proyecto.documentId, {
        metadata_json: nextMeta,
      });

      return json({
        ok: true,
        action: 'actualizar_nodo_externo',
        nodoCodigo,
        estado,
      });
    }

    if (action === 'publicar_logro_ruta') {
      const proyectoDocumentId = String(body.proyectoDocumentId || '').trim();
      const resumenLogro = String(body.resumenLogro || '').trim().slice(0, 1500);
      const publicarEnComunidad = Boolean(body.publicarEnComunidad);

      if (!proyectoDocumentId) {
        return json({ ok: false, error: 'proyectoDocumentId es obligatorio' }, 400);
      }

      const projRes = await strapiFetchOne<Record<string, any>>('proyectos-usuario', proyectoDocumentId, {
        populate: ['ruta_conocimiento', 'hitos', 'estudiante'],
      }).catch(() => null);
      const proyecto = projRes?.data || null;
      if (!proyecto) return json({ ok: false, error: 'Proyecto no encontrado' }, 404);
      if (!validateProjectOwnership(proyecto, sources.subjectKey)) {
        return json({ ok: false, error: 'No tienes permiso sobre este proyecto', code: 'forbidden_project' }, 403);
      }

      const rutaSlug = String(proyecto?.ruta_conocimiento?.slug || '').trim();
      if (!rutaSlug) return json({ ok: false, error: 'Proyecto sin ruta asociada' }, 400);

      const detail = await loadRouteDetailBySlug(rutaSlug);
      if (!detail.ruta) return json({ ok: false, error: 'Ruta no encontrada' }, 404);

      const hydrated = hydrateRoutePersonalStatus({
        ruta: detail.ruta,
        etapas: detail.etapas,
        reservasCatalogBySlug: detail.reservasMap,
        concesiones: sources.concesiones,
        derechos: sources.derechos,
        matriculas: sources.matriculas,
        progresosLeccion: sources.progresosLeccion,
        proyectoUsuario: proyecto,
        hitosProyecto: Array.isArray(proyecto.hitos) ? proyecto.hitos : [],
        entregas: sources.entregas,
      });

      if (!hydrated.progreso.canCloseLogro) {
        return json(
          {
            ok: false,
            code: 'ped01_milestones_required',
            error: 'Debes completar con evidencia verificada los hitos obligatorios antes de cerrar el logro de la ruta.',
          },
          422,
        );
      }

      const prevMeta = proyecto.metadata_json && typeof proyecto.metadata_json === 'object' ? proyecto.metadata_json : {};
      const nowIso = new Date().toISOString();
      await strapiUpdate('proyectos-usuario', proyecto.documentId, {
        estado: 'completado',
        consentimiento_portafolio: publicarEnComunidad,
        ...(resumenLogro ? { descripcion: resumenLogro } : {}),
        metadata_json: {
          ...prevMeta,
          logro_cerrado_at: nowIso,
          publicado_en_ruta: publicarEnComunidad,
        },
      });

      return json({
        ok: true,
        action: 'publicar_logro_ruta',
        estado: 'completado',
        consentimiento_portafolio: publicarEnComunidad,
      });
    }

    return json({ ok: false, error: `Acción no soportada: ${action || '(vacía)'}` }, 400);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error procesando solicitud de ruta' }, 500);
  }
};
