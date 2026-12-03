import { resolveProgramaCategoria, resolveProgramaCover } from './categorias-marketplace.mjs';
import { classifyResourcePresentation } from './kh-catalog-core.mjs';
import { compareSemver, evaluateVersionAccess } from './kh-domain-core.mjs';
import { buildPersonalAgendaEntries } from './kh-events-core.mjs';
import { isGrantCurrentlyActive } from './kh-grant-core.mjs';
import { strapiFetch } from './strapi';

export async function loadPersonalLibraryByIdentity(input: {
  subjectKey?: string | null;
  estudianteDocumentId?: string | null;
  email?: string | null;
}) {
  let estudiante: Record<string, any> | null = null;

  if (input.estudianteDocumentId) {
    const res = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { documentId: { $eq: input.estudianteDocumentId } },
      pagination: { pageSize: 1 },
    });
    estudiante = res.data?.[0] || null;
  } else if (input.subjectKey) {
    const res = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { subject_key: { $eq: input.subjectKey } },
      pagination: { pageSize: 1 },
    });
    estudiante = res.data?.[0] || null;
  } else if (input.email) {
    const res = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { email: { $eqi: input.email.trim().toLowerCase() } },
      pagination: { pageSize: 1 },
    });
    estudiante = res.data?.[0] || null;
  }

  if (!estudiante?.documentId) {
    return {
      subjectKey: null,
      items: [],
      grantsCount: 0,
    };
  }

  const subjectKey = estudiante.subject_key || null;
  const grantFilter = subjectKey
    ? { subject_key: { $eq: subjectKey } }
    : { estudiante: { documentId: { $eq: estudiante.documentId } } };

  const grantsRes = await strapiFetch<Record<string, any>>('concesiones-acceso', {
    filters: grantFilter,
    populate: {
      recurso: {
        populate: ['marca', 'portada', 'programa_aprendizaje', 'programa_aprendizaje.portada', 'versiones'],
      },
      edicion: true,
      matricula: {
        populate: ['certificado', 'edicion'],
      },
    },
    sort: ['otorgado_at:desc'],
    pagination: { pageSize: 100 },
  });

  const grants = grantsRes.data || [];
  const grouped = new Map<string, Record<string, any>>();
  const now = new Date();

  for (const grant of grants) {
    const recurso = grant.recurso;
    if (!recurso?.documentId) continue;

    let entry = grouped.get(recurso.documentId);
    if (!entry) {
      const cat = resolveProgramaCategoria({
        slug: recurso.slug,
        titulo: recurso.titulo,
        tema_categoria: recurso.categoria_slug,
        marca: recurso.marca,
      });
      entry = {
        recursoDocumentId: recurso.documentId,
        recursoSlug: recurso.slug,
        titulo: recurso.titulo,
        subtitulo: recurso.subtitulo || null,
        resumen: recurso.resumen || null,
        portadaUrl: resolveProgramaCover({
          slug: recurso.slug,
          portada: recurso.portada || recurso.programa_aprendizaje?.portada,
          tema_categoria: cat.slug,
          marca: recurso.marca,
        }),
        categoriaSlug: cat.slug,
        categoriaNombre: cat.nombreCorto,
        tipoRecurso: recurso.tipo_recurso,
        presentacion: classifyResourcePresentation(recurso.tipo_recurso),
        modalidadEntrega: recurso.modalidad_entrega,
        licenciaActual: recurso.licencia_tipo || null,
        marcaNombre: recurso.marca?.nombre || 'Iwagé Conocimiento',
        programaSlug: recurso.programa_aprendizaje?.slug || null,
        accesoVigente: false,
        actualizacionDisponible: false,
        ultimaVersionPublicada: null,
        origenes: [],
        matricula: null,
        edicion: null,
        qrToken: null,
        asistenciaConfirmadaAt: null,
        versionesAccesibles: [],
        _rawGrants: [],
        _versions: Array.isArray(recurso.versiones) ? recurso.versiones : [],
      };
      grouped.set(recurso.documentId, entry);
    }

    const activeNow = isGrantCurrentlyActive(grant, now);
    if (activeNow) entry.accesoVigente = true;

    const slotMeta =
      grant.condiciones_comerciales_json &&
      typeof grant.condiciones_comerciales_json === 'object' &&
      grant.condiciones_comerciales_json.slot
        ? grant.condiciones_comerciales_json.slot
        : null;

    entry.origenes.push({
      grantCodigo: grant.codigo,
      estado: grant.estado,
      activoVigente: activeNow,
      origenActivacion: grant.origen_activacion,
      referenciaExterna: grant.referencia_externa || null,
      ofertaCodigo: grant.oferta_codigo || null,
      versionInicial: grant.version_inicial || null,
      versionScope: grant.version_scope,
      versionScopeBase: grant.version_scope_base || null,
      licenciaSnapshot: grant.licencia_snapshot || null,
      otorgadoAt: grant.otorgado_at,
      expiraAt: grant.expira_at || null,
      revocadoAt: grant.revocado_at || null,
      slot: slotMeta,
    });

    const resolvedEdicion = grant.edicion || grant.matricula?.edicion || null;
    if (resolvedEdicion && !entry.edicion) {
      entry.edicion = {
        codigo: resolvedEdicion.codigo,
        titulo: resolvedEdicion.titulo || resolvedEdicion.codigo,
        tipoEvento: resolvedEdicion.tipo_evento || 'evento',
        modalidad: resolvedEdicion.modalidad || 'presencial',
        estado: resolvedEdicion.estado || 'abierta',
        fechaInicio: resolvedEdicion.fecha_inicio || null,
        fechaFin: resolvedEdicion.fecha_fin || null,
        horarioTexto: resolvedEdicion.horario_texto || null,
        ubicacion: resolvedEdicion.ubicacion_o_url || null,
        instructor: resolvedEdicion.instructor_nombre || null,
        requiereQr: resolvedEdicion.requiere_qr !== false,
        agendaSesiones: Array.isArray(resolvedEdicion.agenda_sesiones_json)
          ? resolvedEdicion.agenda_sesiones_json
          : [],
      };
    }

    if (!entry.qrToken && grant.qr_token) {
      entry.qrToken = grant.qr_token;
    }
    if (!entry.asistenciaConfirmadaAt && grant.asistencia_confirmada_at) {
      entry.asistenciaConfirmadaAt = grant.asistencia_confirmada_at;
    }

    if (grant.matricula && !entry.matricula) {
      entry.matricula = {
        codigo: grant.matricula.codigo,
        estado: grant.matricula.estado,
        progresoPct: Number(grant.matricula.progreso_pct ?? 0),
        certificadoCodigo: grant.matricula.certificado?.codigo_verificacion || null,
        edicionCodigo: grant.matricula.edicion?.codigo || null,
      };
      if (grant.matricula.qr_token) {
        entry.qrToken = grant.matricula.qr_token;
      }
      if (!entry.asistenciaConfirmadaAt && grant.matricula.asistencia_confirmada_at) {
        entry.asistenciaConfirmadaAt = grant.matricula.asistencia_confirmada_at;
      }
    }

    entry._rawGrants.push(grant);
  }

  // Resolver versiones y activos descargables (solo asset_key, nunca ruta_privada física)
  const items: Array<Record<string, any>> = [];
  for (const entry of grouped.values()) {
    const versionDocs: Array<Record<string, any>> = [];
    for (const v of entry._versions) {
      const allowed = entry._rawGrants.some((g: any) =>
        evaluateVersionAccess({
          targetSemver: v.semver,
          versionEstado: v.estado,
          grant: g,
          now,
        }).allowed,
      );
      if (!allowed) continue;

      const actRes = await strapiFetch<Record<string, any>>('activos-conocimiento', {
        filters: {
          version: { documentId: { $eq: v.documentId } },
          activo: { $eq: true },
        },
        sort: ['orden:asc'],
        pagination: { pageSize: 25 },
      });

      versionDocs.push({
        semver: v.semver,
        tituloVersion: v.titulo_version || null,
        estado: v.estado,
        esVigente: Boolean(v.es_vigente),
        activos: (actRes.data || []).map((a: any) => ({
          assetKey: a.asset_key,
          titulo: a.titulo,
          formato: a.formato,
          rolEntregable: a.rol_entregable,
          visibilidad: a.visibilidad,
          nombreArchivo: a.nombre_archivo || null,
          tamanoBytes: a.tamano_bytes ? Number(a.tamano_bytes) : null,
          sha256: a.sha256 || null,
          downloadUrl: a.storage_driver === 'private_fs' ? `/api/assets/${encodeURIComponent(a.asset_key)}/download` : null,
          urlExterna: a.visibilidad !== 'solo_grant' && a.storage_driver === 'external_url' ? a.url_externa || null : null,
        })),
      });
    }

    const publishedVersions = (entry._versions || [])
      .filter((v: any) => v && v.estado === 'publicada')
      .sort((a: any, b: any) => (compareSemver(b.semver, a.semver) ?? 0));
    const latestPublished = publishedVersions[0] || null;
    entry.ultimaVersionPublicada = latestPublished?.semver || null;

    const latestAccessibleSemver = versionDocs
      .map((v) => v.semver)
      .sort((a, b) => (compareSemver(b, a) ?? 0))[0];
    if (
      entry.accesoVigente &&
      latestPublished?.semver &&
      latestAccessibleSemver &&
      (compareSemver(latestPublished.semver, latestAccessibleSemver) ?? 0) > 0
    ) {
      entry.actualizacionDisponible = true;
    }

    delete entry._rawGrants;
    delete entry._versions;
    entry.versionesAccesibles = versionDocs;
    items.push(entry);
  }

  return {
    subjectKey,
    items,
    grantsCount: grants.length,
    agenda: buildPersonalAgendaEntries({ libraryItems: items }),
  };
}
