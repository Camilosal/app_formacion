export const KH11_ROUTE_EXTENSION_SCHEMA_VERSION = 'kh11.route-extension.v1';

export const ALLOWED_ROUTE_NODE_TYPES = ['recurso', 'acompanamiento'];

export const DEFERRED_PHASE2_DECISIONS = [
  {
    id: 'DP-013',
    titulo: 'Reconocimiento de adquisiciones previas en rutas compuestas de Fase 2',
    decisionFase1: 'Modelar contrato declarativo de compatibilidad, vigencia y exclusión de doble cobro sin implementar orquestador.',
    disparadorAdrFuturo: 'Aprobación de catálogo multi-etapa Fase 2 con ≥2 rutas piloto activas.',
    implementaOrquestadorAhora: false,
    bloqueaFase1: false,
  },
  {
    id: 'DP-014',
    titulo: 'Eventual generalización de derechos consumibles fuera de Formación/KH-11',
    decisionFase1: 'Conservar el ledger derecho-acompanamiento en Formación como autoridad única de derechos en Fase 1.',
    disparadorAdrFuturo: 'Necesidad real verificada de otro vertical de Reservas con consumibles multimarca y ADR independiente aprobado.',
    mueveLedgerAhora: false,
    bloqueaFase1: false,
  },
];

const FORBIDDEN_NODE_CLONE_KEYS = [
  'lecciones',
  'bloques',
  'contenido_md',
  'contenido_html',
  'precio_minor',
  'precio_cop',
  'monto_minor',
  'oferta_completa',
];

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
}

function isFutureOrNoExpiry(isoOrNull, nowMs) {
  const raw = cleanStr(isoOrNull);
  if (!raw) return true;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) && ms > nowMs;
}

/**
 * KH-11.11.01 — Valida contrato de composición por referencia sin clonar contenido ni precios,
 * separando la estructura pedagógica de la composición comercial y preservando la autonomía de Fase 1.
 */
export function validateAppliedRouteCompositionContract(routeSpec) {
  if (!routeSpec || typeof routeSpec !== 'object' || Array.isArray(routeSpec)) {
    return { ok: false, code: 'invalid_route_spec', errors: ['routeSpec debe ser un objeto válido.'], normalized: null };
  }

  const errors = [];
  let firstCode = null;
  const setErr = (code, msg) => {
    if (!firstCode) firstCode = code;
    errors.push(msg);
  };

  const schemaVersion = cleanStr(routeSpec.schemaVersion);
  if (schemaVersion !== KH11_ROUTE_EXTENSION_SCHEMA_VERSION) {
    setErr(
      'unsupported_schema_version',
      `schemaVersion debe ser ${KH11_ROUTE_EXTENSION_SCHEMA_VERSION}. Recibido: ${schemaVersion || '(vacío)'}`,
    );
  }

  const rutaId = cleanStr(routeSpec.rutaId);
  const titulo = cleanStr(routeSpec.titulo);
  if (!rutaId) setErr('missing_ruta_id', 'rutaId es obligatorio.');
  if (!titulo) setErr('missing_titulo', 'titulo es obligatorio.');

  if (routeSpec.preservaAutonomiaFase1 === false) {
    setErr(
      'phase1_autonomy_required',
      'Toda ruta compuesta debe preservar la autonomía e independencia de Fase 1 (preservaAutonomiaFase1 !== false).',
    );
  }

  const etapas = Array.isArray(routeSpec.estructuraPedagogica) ? routeSpec.estructuraPedagogica : [];
  if (etapas.length === 0) {
    setErr('missing_pedagogical_structure', 'estructuraPedagogica debe incluir al menos una etapa.');
  }

  const referencedNodes = [];
  for (let eIdx = 0; eIdx < etapas.length; eIdx += 1) {
    const etapa = etapas[eIdx];
    const etapaId = cleanStr(etapa?.etapaId);
    const nodos = Array.isArray(etapa?.nodos) ? etapa.nodos : [];
    if (!etapaId || nodos.length === 0) {
      setErr('invalid_stage', `estructuraPedagogica[${eIdx}] requiere etapaId y al menos un nodo referenciado.`);
      continue;
    }

    for (let nIdx = 0; nIdx < nodos.length; nIdx += 1) {
      const nodo = nodos[nIdx];
      if (!nodo || typeof nodo !== 'object') {
        setErr('invalid_node', `Nodo [${eIdx}][${nIdx}] inválido.`);
        continue;
      }

      for (const forbiddenKey of FORBIDDEN_NODE_CLONE_KEYS) {
        if (forbiddenKey in nodo && nodo[forbiddenKey] !== undefined) {
          setErr(
            'cloning_not_allowed',
            `Nodo [${eIdx}][${nIdx}] no puede clonar '${forbiddenKey}'; debe referenciar la entidad canónica por ID/slug.`,
          );
        }
      }

      const tipoNodo = cleanStr(nodo.tipoNodo || 'recurso');
      if (!ALLOWED_ROUTE_NODE_TYPES.includes(tipoNodo)) {
        setErr('invalid_node_type', `tipoNodo no soportado: ${tipoNodo}`);
      }

      const recursoSlug = cleanStr(nodo.recursoSlug || nodo.acompanamientoRef);
      const recursoId = cleanStr(nodo.recursoId);
      if (!recursoSlug && !recursoId) {
        setErr('missing_entity_reference', `Nodo [${eIdx}][${nIdx}] requiere recursoSlug, recursoId o acompanamientoRef.`);
      }

      const reqRaw = nodo.unidadesRequeridas ?? nodo.unidades_requeridas;
      const unidadesRequeridas =
        reqRaw === undefined || reqRaw === null
          ? 1
          : Number.isInteger(Number(reqRaw)) && Number(reqRaw) >= 1
            ? Number(reqRaw)
            : 1;
      if (reqRaw !== undefined && reqRaw !== null && (!Number.isInteger(Number(reqRaw)) || Number(reqRaw) < 1)) {
        setErr('invalid_required_units', `Nodo [${eIdx}][${nIdx}] unidadesRequeridas debe ser un entero >= 1.`);
      }

      referencedNodes.push({
        etapaId,
        tipoNodo,
        recursoId: recursoId || null,
        recursoSlug: recursoSlug || null,
        requiereDerecho: tipoNodo === 'acompanamiento' || nodo.requiereDerecho === true,
        obligatorio: nodo.obligatorio !== false,
        unidadesRequeridas,
      });
    }
  }

  if (routeSpec.composicionComercial !== undefined && routeSpec.composicionComercial !== null) {
    const com = routeSpec.composicionComercial;
    if (typeof com !== 'object' || Array.isArray(com)) {
      setErr('invalid_commercial_composition', 'composicionComercial debe ser un objeto.');
    } else {
      if ('etapas' in com || 'lecciones' in com || 'bloques' in com) {
        setErr(
          'commercial_pedagogical_coupling_forbidden',
          'composicionComercial no puede embeber estructura pedagógica (etapas, lecciones o bloques).',
        );
      }
      const opciones = Array.isArray(com.opciones) ? com.opciones : [];
      for (let oIdx = 0; oIdx < opciones.length; oIdx += 1) {
        const op = opciones[oIdx];
        const skuId = cleanStr(op?.skuId);
        const offerCode = cleanStr(op?.offerCode);
        if (!skuId && !offerCode) {
          setErr('missing_commercial_ref', `composicionComercial.opciones[${oIdx}] requiere skuId o offerCode.`);
        }
        if (op && ('precio_minor' in op || 'precio_cop' in op || 'lecciones' in op)) {
          setErr(
            'cloning_not_allowed',
            `composicionComercial.opciones[${oIdx}] no puede clonar precios ni contenido.`,
          );
        }
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, code: firstCode || 'validation_error', errors, normalized: null };
  }

  return {
    ok: true,
    code: null,
    errors: [],
    normalized: {
      schemaVersion,
      rutaId,
      titulo,
      preservaAutonomiaFase1: true,
      etapasCount: etapas.length,
      nodosCount: referencedNodes.length,
      referencedNodes,
      composicionComercial: routeSpec.composicionComercial || null,
    },
  };
}

/**
 * KH-11.11.02 — Reconoce concesiones y derechos previos vigentes para recomendar complementos sin doble cobro.
 */
export function evaluatePriorRightsRecognition({
  routeSpec,
  concesionesPrevias = [],
  derechosPrevios = [],
  now = new Date(),
} = {}) {
  const validation = validateAppliedRouteCompositionContract(routeSpec);
  if (!validation.ok || !validation.normalized) {
    return {
      ok: false,
      code: validation.code,
      errors: validation.errors,
      evitaDobleCobro: true,
      reconocidos: [],
      complementosRecomendados: [],
      itemsExcluidosDeCobro: [],
    };
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();

  const concesionesList = Array.isArray(concesionesPrevias) ? concesionesPrevias : [];
  const derechosList = Array.isArray(derechosPrevios) ? derechosPrevios : [];

  const remainingUnitsByRight = new Map();
  for (let idx = 0; idx < derechosList.length; idx += 1) {
    const d = derechosList[idx];
    if (!d || typeof d !== 'object') continue;
    const isActive = cleanStr(d.estado || 'activo') === 'activo';
    const isValidTime = isFutureOrNoExpiry(d.vigencia_hasta, safeNowMs);
    const units = Number(d.unidades_disponibles ?? 0);
    if (isActive && isValidTime && Number.isFinite(units) && units > 0) {
      remainingUnitsByRight.set(d, units);
    }
  }

  const reconocidos = [];
  const complementosRecomendados = [];
  const itemsExcluidosDeCobro = [];

  for (const node of validation.normalized.referencedNodes) {
    const matchNode = (item) => {
      const iSlug = cleanStr(item?.recursoSlug || item?.recurso_slug || item?.recurso?.slug);
      const iId = cleanStr(item?.recursoId || item?.recurso_id || item?.recurso?.documentId);
      return Boolean(
        (node.recursoSlug && iSlug && node.recursoSlug === iSlug) ||
          (node.recursoId && iId && node.recursoId === iId),
      );
    };

    if (node.tipoNodo === 'recurso' && !node.requiereDerecho) {
      const concesiones = concesionesList.filter(matchNode);
      const activeGrant = concesiones.find((c) => {
        const estado = cleanStr(c.estado || 'activo');
        const activeState = estado === 'activo' || estado === 'activa';
        return activeState && isFutureOrNoExpiry(c.expira_at ?? c.vigencia_hasta ?? c.expira_en, safeNowMs);
      });
      if (activeGrant) {
        reconocidos.push({
          ...node,
          motivo: 'licencia_previa_vigente',
          grantRef: cleanStr(activeGrant.documentId || activeGrant.codigo) || null,
        });
        itemsExcluidosDeCobro.push(node.recursoSlug || node.recursoId);
      } else {
        complementosRecomendados.push({
          ...node,
          motivo: concesiones.length > 0 ? 'licencia_expirada_o_inactiva' : 'no_adquirido',
        });
      }
      continue;
    }

    const unidadesRequeridas = Math.max(1, Number(node.unidadesRequeridas || 1));
    const matchingRights = derechosList.filter(matchNode);

    let needed = unidadesRequeridas;
    const asignaciones = [];
    for (const right of matchingRights) {
      if (needed <= 0) break;
      const avail = remainingUnitsByRight.get(right) || 0;
      if (avail <= 0) continue;
      const allocated = Math.min(needed, avail);
      remainingUnitsByRight.set(right, avail - allocated);
      needed -= allocated;
      asignaciones.push({
        derechoRef: cleanStr(right.documentId || right.codigo) || null,
        unidadesAsignadas: allocated,
        unidadesRemanentes: avail - allocated,
      });
    }

    const unidadesReconocidas = unidadesRequeridas - needed;
    if (unidadesReconocidas > 0) {
      reconocidos.push({
        ...node,
        motivo:
          unidadesReconocidas === unidadesRequeridas
            ? 'derecho_acompanamiento_vigente'
            : 'derecho_acompanamiento_parcial',
        derechoRef: asignaciones[0]?.derechoRef || null,
        unidadesDisponibles: asignaciones.reduce((sum, a) => sum + a.unidadesAsignadas + a.unidadesRemanentes, 0),
        unidadesRequeridas,
        unidadesReconocidas,
        asignacionesPorDerecho: asignaciones,
      });
    }

    if (unidadesReconocidas === unidadesRequeridas) {
      itemsExcluidosDeCobro.push(node.recursoSlug || node.recursoId);
    } else {
      let motivo = 'no_adquirido';
      if (unidadesReconocidas > 0) {
        motivo = 'unidades_insuficientes';
      } else if (matchingRights.length > 0) {
        const hasExpired = matchingRights.some(
          (d) => !isFutureOrNoExpiry(d.vigencia_hasta, safeNowMs) || cleanStr(d.estado) === 'expirado',
        );
        const hasZeroRemaining = matchingRights.some(
          (d) =>
            cleanStr(d.estado || 'activo') === 'activo' &&
            isFutureOrNoExpiry(d.vigencia_hasta, safeNowMs) &&
            (remainingUnitsByRight.get(d) || 0) === 0,
        );
        motivo = hasExpired && !hasZeroRemaining ? 'derecho_expirado' : 'unidades_agotadas';
      }
      complementosRecomendados.push({
        ...node,
        motivo,
        unidadesRequeridas,
        unidadesReconocidas,
        unidadesFaltantes: needed,
      });
    }
  }

  return {
    ok: true,
    code: null,
    errors: [],
    evitaDobleCobro: true,
    reconocidos,
    complementosRecomendados,
    itemsExcluidosDeCobro,
  };
}

/**
 * KH-11.11.03 — Modela la vinculación entre un encuentro de acompañamiento y un hito de Misiones Vivas,
 * asegurando que el consumo de sesiones nunca certifica progreso ni competencia por sí solo.
 */
export function linkAccompanimentToMissionMilestone({
  expedienteRef,
  reservaRef,
  proyectoUsuarioId,
  hitoProyectoId,
  objetivoId = null,
  sesionesConsumidas = 0,
  evidenciaAplicacion = null,
} = {}) {
  const cleanExp = cleanStr(expedienteRef);
  const cleanRes = cleanStr(reservaRef);
  const cleanProy = cleanStr(proyectoUsuarioId);
  const cleanHito = cleanStr(hitoProyectoId);

  if (!cleanExp || !cleanRes || !cleanProy || !cleanHito) {
    return {
      ok: false,
      code: 'missing_mission_link_references',
      error: 'expedienteRef, reservaRef, proyectoUsuarioId y hitoProyectoId son obligatorios.',
      link: null,
    };
  }

  const hasApprovedEvidence =
    Boolean(evidenciaAplicacion) &&
    typeof evidenciaAplicacion === 'object' &&
    evidenciaAplicacion.aprobada === true &&
    Boolean(cleanStr(evidenciaAplicacion.evidenciaId || evidenciaAplicacion.documentId));

  return {
    ok: true,
    code: null,
    error: null,
    link: {
      expedienteRef: cleanExp,
      reservaRef: cleanRes,
      proyectoUsuarioId: cleanProy,
      hitoProyectoId: cleanHito,
      objetivoId: cleanStr(objetivoId) || null,
      sesionesConsumidas: Math.max(0, Number(sesionesConsumidas || 0)),
      progresoIndependienteDeConsumo: true,
      hitoCompletadoPorConsumo: false,
      competenciaEmitida: hasApprovedEvidence,
      estadoAplicacion: hasApprovedEvidence ? 'aplicacion_verificada' : 'en_seguimiento_autonomo',
      evidenciaId: hasApprovedEvidence
        ? cleanStr(evidenciaAplicacion.evidenciaId || evidenciaAplicacion.documentId)
        : null,
    },
  };
}
