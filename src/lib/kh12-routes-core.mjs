import { evaluatePriorRightsRecognition, KH11_ROUTE_EXTENSION_SCHEMA_VERSION } from './kh11-extensibility-contract.mjs';

export const ROUTE_NODE_TYPES = [
  'recurso_interno',
  'acompanamiento',
  'bien_fisico_tienda',
  'servicio_fisico_tienda',
  'hito_aplicacion',
  'cierre_logro',
];

export const ROUTE_NODE_TYPE_LABELS = {
  recurso_interno: 'Recurso de conocimiento',
  acompanamiento: 'Acompañamiento especializado',
  bien_fisico_tienda: 'Tienda · Bien físico',
  servicio_fisico_tienda: 'Ecosistema · Servicio físico',
  hito_aplicacion: 'Hito en campo',
  cierre_logro: 'Cierre y publicación de logro',
};

export const ROUTE_NODE_CRITICITIES = ['obligatorio', 'recomendado', 'opcional'];

export const EXTERNAL_STORE_NODE_STATES = ['pendiente', 'en_gestion', 'adquirido', 'ya_lo_tenia'];
export const EXTERNAL_SERVICE_NODE_STATES = ['pendiente', 'reservado', 'realizado', 'no_aplica'];

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
}

export function normalizeEtapas(rawEtapas = []) {
  const list = Array.isArray(rawEtapas) ? rawEtapas : [];
  return [...list]
    .sort((a, b) => Number(a?.orden ?? 999) - Number(b?.orden ?? 999))
    .map((etapa, eIdx) => {
      const nodosRaw = Array.isArray(etapa?.nodos) ? etapa.nodos : [];
      const nodos = [...nodosRaw]
        .sort((a, b) => Number(a?.orden ?? 999) - Number(b?.orden ?? 999))
        .map((nodo, nIdx) => ({
          ...nodo,
          orden: Number(nodo?.orden ?? nIdx + 1) || nIdx + 1,
          tipo_nodo: cleanStr(nodo?.tipo_nodo),
          criticidad: ROUTE_NODE_CRITICITIES.includes(cleanStr(nodo?.criticidad))
            ? cleanStr(nodo?.criticidad)
            : 'obligatorio',
        }));
      return {
        ...etapa,
        orden: Number(etapa?.orden ?? eIdx + 1) || eIdx + 1,
        nodos,
      };
    });
}

/**
 * Valida estructura, invariantes de ADR-010 (no anidamiento v1, bloqueo de Grupo 2c)
 * y readiness editorial de una ruta agregadora.
 */
export function validateRouteStructureAndReadiness({
  ruta = {},
  etapas = [],
  reservasCatalogBySlug = new Map(),
} = {}) {
  const blockers = [];
  const warnings = [];
  const normalizedEtapas = normalizeEtapas(etapas);

  if (!cleanStr(ruta.titulo)) blockers.push('La ruta requiere título.');
  if (!cleanStr(ruta.objetivo_central)) blockers.push('La ruta requiere objetivo_central.');
  if (!cleanStr(ruta.resultado_esperado)) blockers.push('La ruta requiere resultado_esperado.');

  if (normalizedEtapas.length === 0) {
    blockers.push('La ruta debe tener al menos una etapa.');
  }

  let totalNodos = 0;
  const countsByType = {
    recurso_interno: 0,
    acompanamiento: 0,
    bien_fisico_tienda: 0,
    servicio_fisico_tienda: 0,
    hito_aplicacion: 0,
    cierre_logro: 0,
  };
  const internalRecursoIds = [];
  const auxRelations = [];

  for (let eIdx = 0; eIdx < normalizedEtapas.length; eIdx += 1) {
    const etapa = normalizedEtapas[eIdx];
    const eLabel = cleanStr(etapa.titulo) || `Etapa ${eIdx + 1}`;
    if (!cleanStr(etapa.titulo)) blockers.push(`Etapa ${eIdx + 1} requiere título.`);
    if (!Array.isArray(etapa.nodos) || etapa.nodos.length === 0) {
      blockers.push(`La etapa "${eLabel}" debe incluir al menos un nodo.`);
      continue;
    }

    for (let nIdx = 0; nIdx < etapa.nodos.length; nIdx += 1) {
      const nodo = etapa.nodos[nIdx];
      totalNodos += 1;
      const tipo = cleanStr(nodo.tipo_nodo);
      const isMandatory = nodo.criticidad === 'obligatorio';

      if (!ROUTE_NODE_TYPES.includes(tipo)) {
        blockers.push(`Nodo inválido en "${eLabel}" (${tipo || 'vacío'}).`);
        continue;
      }
      countsByType[tipo] += 1;

      if (!cleanStr(nodo.rol_en_ruta)) {
        blockers.push(`Cada nodo debe explicar su rol_en_ruta ("${eLabel}", posición ${nIdx + 1}).`);
      }

      if (tipo === 'recurso_interno' || tipo === 'acompanamiento') {
        const rec = nodo.recurso && typeof nodo.recurso === 'object' ? nodo.recurso : null;
        if (!rec || !cleanStr(rec.slug || rec.documentId)) {
          blockers.push(`Nodo ${tipo} en "${eLabel}" no referencia un recurso de Formación.`);
          continue;
        }
        if (cleanStr(rec.tipo_recurso) === 'programa_ruta') {
          blockers.push(`No se permite anidar programa_ruta (${rec.slug}) en v1 (D-KH12-08).`);
        }
        if (tipo === 'acompanamiento' && cleanStr(rec.tipo_recurso) !== 'acompanamiento') {
          blockers.push(`El nodo acompañamiento en "${eLabel}" apunta a un recurso tipo "${rec.tipo_recurso}" en lugar de "acompanamiento".`);
        }
        if (tipo === 'recurso_interno' && cleanStr(rec.tipo_recurso) === 'acompanamiento') {
          warnings.push(`El recurso "${rec.slug}" es de tipo acompañamiento; conviene registrarlo con tipo_nodo = "acompanamiento".`);
        }
        const estadoEd = cleanStr(rec.estado_editorial || 'borrador');
        if (estadoEd !== 'publicado') {
          const msg = `El recurso hijo "${rec.titulo || rec.slug}" está en estado "${estadoEd}" (no publicado).`;
          if (isMandatory) blockers.push(msg);
          else warnings.push(msg);
        }
        if (rec.documentId) internalRecursoIds.push(rec.documentId);
      } else if (tipo === 'bien_fisico_tienda' || tipo === 'servicio_fisico_tienda') {
        const resSlug = cleanStr(nodo.reserva_recurso_slug);
        if (!resSlug) {
          blockers.push(`Nodo ${tipo} en "${eLabel}" requiere reserva_recurso_slug.`);
          continue;
        }
        const expectedCls = tipo === 'bien_fisico_tienda' ? 'bien_fisico_tienda' : 'servicio_fisico_tienda';
        const expectedSubgrupo = tipo === 'bien_fisico_tienda' ? 'bien_fisico_2a' : 'servicio_fisico_2b';
        if (cleanStr(nodo.reserva_subgrupo) && cleanStr(nodo.reserva_subgrupo) !== expectedSubgrupo) {
          blockers.push(`Inconsistencia de subgrupo en nodo "${resSlug}": esperado ${expectedSubgrupo}.`);
        }
        const ext = reservasCatalogBySlug instanceof Map ? reservasCatalogBySlug.get(resSlug) : null;
        if (ext) {
          if (cleanStr(ext.clasificacion_ecosistema) === 'servicio_tecnico_pendiente_formacion') {
            blockers.push(`El recurso "${resSlug}" pertenece al Grupo 2c y debe formalizarse bajo ADR-009 antes de entrar en rutas.`);
          } else if (cleanStr(ext.clasificacion_ecosistema) !== expectedCls) {
            blockers.push(`El recurso externo "${resSlug}" tiene clasificación "${ext.clasificacion_ecosistema}", incompatible con ${tipo}.`);
          }
          if (ext.activo === false || cleanStr(ext.estado_publicacion) !== 'publicado') {
            const msg = `El elemento externo "${resSlug}" no está activo/publicado en Reservas.`;
            if (isMandatory) blockers.push(msg);
            else warnings.push(msg);
          }
        }
      } else if (tipo === 'hito_aplicacion') {
        const hitoTpl = nodo.config_json?.hito_template || {};
        if (!cleanStr(nodo.titulo_override || hitoTpl.titulo)) {
          blockers.push(`El nodo hito_aplicacion en "${eLabel}" requiere título.`);
        }
      } else if (tipo === 'cierre_logro') {
        if (!cleanStr(nodo.titulo_override || nodo.config_json?.cierre?.titulo)) {
          blockers.push(`El nodo cierre_logro en "${eLabel}" requiere título.`);
        }
      }
    }
  }

  // Proyección auxiliar hacia relacion-recurso entre nodos internos consecutivos (sin duplicados)
  for (let i = 0; i < internalRecursoIds.length - 1; i += 1) {
    const origenId = internalRecursoIds[i + 1];
    const destinoId = internalRecursoIds[i];
    if (origenId && destinoId && origenId !== destinoId) {
      auxRelations.push({
        origen_document_id: origenId,
        destino_document_id: destinoId,
        tipo_relacion: 'requires',
        orden: i + 1,
        notas: `Derivado de ruta ${cleanStr(ruta.slug || ruta.titulo)}`,
      });
    }
  }

  return {
    ok: blockers.length === 0,
    eligible: blockers.length === 0,
    blockers,
    warnings,
    stats: {
      totalEtapas: normalizedEtapas.length,
      totalNodos,
      countsByType,
    },
    auxRelations,
  };
}

/**
 * Regla autorizada única de viabilidad de inicio de ruta (KH-14.2 I0.5 / HU-01-01, R02-UX05).
 *
 * Responde «¿puede un estudiante iniciar AHORA esta ruta?» — pregunta distinta del readiness
 * editorial de publicación (`validateRouteStructureAndReadiness`, D-KH12-08.2): una ruta puede
 * estar bien formada para publicar y aun así no ser iniciable (insumo obligatorio retirado,
 * disponibilidad desconocida, madurez experimental). El servidor evalúa esta única regla en el
 * punto de mutación (`iniciar_ruta`) y la UI la consume sin calcular permiso propio.
 *
 * Dimensiones distinguibles (HU-01-01):
 *  - estructura: ruta sin etapas/nodos.
 *  - estado_editorial: recurso hijo obligatorio no publicado (retirado/revisión/borrador).
 *  - madurez: ruta experimental no autorizada a inicio (V06).
 *  - disponibilidad: ítem externo 2a/2b inactivo/no publicado, o Grupo 2c no formalizado (ADR-009).
 *  - desconocido: catálogo de Reservas degradado o ítem ausente => fail-closed (AJ-05);
 *    «estado desconocido no equivale a disponible» (PM-01 §2).
 *  - derechos: los derechos de acceso NO bloquean el inicio (recorrido modular D-KH12-04: se
 *    adquiere al llegar a la etapa); se listan como avisos para que la UI los comunique.
 *
 * `criticidad === 'obligatorio'` es la única que bloquea; recomendado/opcional generan aviso.
 * Un proyecto ya iniciado nunca se re-gatea aquí (el recorrido histórico permanece intacto,
 * D-KH12-08.3); el llamador lo comprueba antes de invocar.
 */
export const RUTA_MATURIZES_NO_INICIABLES = ['experimental'];
export const RUTA_ESTADOS_INICIABLES = ['publicado', 'en_actualizacion'];
const RUTA_ESTADOS_CONOCIDOS = [
  'borrador',
  'revision_tecnica',
  'revision_editorial',
  'publicado',
  'en_actualizacion',
  'archivado',
  'retirado',
];

export function evaluateRouteLaunchReadiness({
  ruta = null,
  etapas = [],
  reservasCatalogBySlug = new Map(),
  reservasDegraded = false,
} = {}) {
  const blockers = [];
  const warnings = [];
  const derechosRequeridos = [];
  const normalizedEtapas = normalizeEtapas(etapas);

  const push = (sink, dimension, code, message, extra = {}) => {
    sink.push({ dimension, code, message, ...extra });
  };

  if (!ruta) {
    return {
      iniciable: false,
      unknownState: true,
      blockers: [{ dimension: 'estructura', code: 'ruta_no_encontrada', message: 'La ruta no existe o no está publicada.' }],
      warnings,
      derechosRequeridos,
      stats: { totalEtapas: 0, totalNodos: 0, obligatorios: 0 },
    };
  }

  const estadoRuta = cleanStr(ruta.estado_editorial);
  if (!RUTA_ESTADOS_CONOCIDOS.includes(estadoRuta)) {
    push(blockers, 'desconocido', 'estado_editorial_desconocido', `El estado editorial de la ruta ("${estadoRuta || 'vacío'}") no es reconocido; no se inicia con estado desconocido.`);
  } else if (!RUTA_ESTADOS_INICIABLES.includes(estadoRuta)) {
    push(blockers, 'estado_editorial', `ruta_estado_${estadoRuta}`, `La ruta está en estado "${estadoRuta}" y no puede iniciarse.`);
  }
  if (RUTA_MATURIZES_NO_INICIABLES.includes(cleanStr(ruta.madurez_tecnica))) {
    push(blockers, 'madurez', 'madurez_experimental', 'La ruta está clasificada como experimental; aún no está autorizada para iniciar proyectos.');
  }
  if (estadoRuta === 'en_actualizacion') {
    push(warnings, 'estado_editorial', 'ruta_en_actualizacion', 'La ruta está en actualización temporal; puedes iniciar si sus dependencias obligatorias están disponibles.');
  }

  const nodos = normalizedEtapas.flatMap((etapa) => (etapa.nodos || []));
  if (normalizedEtapas.length === 0 || nodos.length === 0) {
    push(blockers, 'estructura', 'ruta_sin_nodos', 'La ruta aún no tiene etapas ni nodos definidos.');
  }

  for (const nodo of nodos) {
    const tipo = cleanStr(nodo.tipo_nodo);
    const isMandatory = nodo.criticidad === 'obligatorio';
    const sink = isMandatory ? blockers : warnings;
    const ref = { nodoCodigo: cleanStr(nodo.codigo) || null, criticidad: nodo.criticidad };

    if (tipo === 'recurso_interno' || tipo === 'acompanamiento') {
      const rec = nodo.recurso && typeof nodo.recurso === 'object' ? nodo.recurso : null;
      const recLabel = cleanStr(rec?.titulo || rec?.slug) || cleanStr(nodo.codigo) || '(sin referencia)';
      if (!rec || (!cleanStr(rec.slug) && !cleanStr(rec.documentId))) {
        push(sink, 'estructura', 'nodo_hijo_sin_referencia', `El nodo obligatorio "${recLabel}" no referencia ningún recurso publicable.`, ref);
        continue;
      }
      const estadoHijo = cleanStr(rec.estado_editorial);
      if (!RUTA_ESTADOS_CONOCIDOS.includes(estadoHijo)) {
        push(sink, 'desconocido', 'hijo_estado_desconocido', `El estado del recurso "${recLabel}" no es reconocido; se asume no disponible hasta confirmar.`, ref);
      } else if (estadoHijo !== 'publicado') {
        push(sink, 'estado_editorial', 'hijo_no_publicado', `El recurso "${recLabel}" está en estado "${estadoHijo}" (no publicado).`, ref);
      }
      if (tipo === 'acompanamiento') {
        derechosRequeridos.push({
          nodoCodigo: ref.nodoCodigo,
          recursoSlug: cleanStr(rec.slug) || null,
          titulo: recLabel,
          motivo: 'sesion_acompanamiento',
        });
      }
    } else if (tipo === 'bien_fisico_tienda' || tipo === 'servicio_fisico_tienda') {
      const resSlug = cleanStr(nodo.reserva_recurso_slug);
      const label = cleanStr(nodo.titulo_override) || resSlug || cleanStr(nodo.codigo);
      if (!resSlug) {
        push(sink, 'estructura', 'externo_sin_slug', `El nodo de tienda "${label || cleanStr(nodo.codigo)}" no tiene referencia externa.`, ref);
        continue;
      }
      if (reservasDegraded) {
        push(sink, 'desconocido', 'disponibilidad_desconocida', `No se pudo confirmar la disponibilidad de "${label}" en el catálogo del ecosistema ahora mismo; reintenta más tarde.`, ref);
        continue;
      }
      const ext = reservasCatalogBySlug instanceof Map ? reservasCatalogBySlug.get(resSlug) : null;
      if (!ext) {
        push(sink, 'desconocido', 'externo_fuente_ausente', `El catálogo del ecosistema no lista "${resSlug}" (ítem retirado o aún no clasificado).`, ref);
        continue;
      }
      if (cleanStr(ext.clasificacion_ecosistema) === 'servicio_tecnico_pendiente_formacion') {
        push(sink, 'disponibilidad', 'externo_grupo_2c', `El ítem "${label}" es un servicio técnico pendiente de formalización (Grupo 2c) y no puede integrarse aún.`, ref);
      } else if (ext.activo === false || cleanStr(ext.estado_publicacion) !== 'publicado') {
        push(sink, 'disponibilidad', 'externo_no_disponible', `El ítem "${label}" no está activo/publicado en el ecosistema en este momento.`, ref);
      }
    } else if (!ROUTE_NODE_TYPES.includes(tipo)) {
      push(sink, 'estructura', 'nodo_tipo_invalido', `Nodo con tipo no reconocido (${tipo || 'vacío'}).`, ref);
    }
  }

  return {
    iniciable: blockers.length === 0,
    unknownState: blockers.some((b) => b.dimension === 'desconocido'),
    blockers,
    warnings,
    derechosRequeridos,
    stats: {
      totalEtapas: normalizedEtapas.length,
      totalNodos: nodos.length,
      obligatorios: nodos.filter((n) => n.criticidad === 'obligatorio').length,
    },
  };
}

/**
 * Adapta una ruta normalizada al contrato kh11.route-extension.v1 para ejecutar evaluatePriorRightsRecognition.
 */
export function buildRouteExtensionSpecForPriorRights({ ruta = {}, etapas = [] } = {}) {
  const normalizedEtapas = normalizeEtapas(etapas);
  const stagesWithInternalNodes = [];

  for (const etapa of normalizedEtapas) {
    const nodosInternos = (etapa.nodos || [])
      .filter((n) => n.tipo_nodo === 'recurso_interno' || n.tipo_nodo === 'acompanamiento')
      .map((n) => ({
        tipoNodo: n.tipo_nodo === 'acompanamiento' ? 'acompanamiento' : 'recurso',
        recursoSlug: cleanStr(n.recurso?.slug),
        recursoId: cleanStr(n.recurso?.documentId),
        requiereDerecho: n.tipo_nodo === 'acompanamiento',
        unidadesRequeridas: Math.max(1, Number(n.config_json?.unidades_sugeridas || 1)),
      }))
      .filter((n) => n.recursoSlug || n.recursoId);

    if (nodosInternos.length > 0) {
      stagesWithInternalNodes.push({
        etapaId: cleanStr(etapa.codigo || etapa.documentId || `etapa-${etapa.orden}`),
        nodos: nodosInternos,
      });
    }
  }

  return {
    schemaVersion: KH11_ROUTE_EXTENSION_SCHEMA_VERSION,
    rutaId: cleanStr(ruta.slug || ruta.documentId || 'ruta-sin-slug'),
    titulo: cleanStr(ruta.titulo || 'Ruta'),
    preservaAutonomiaFase1: true,
    estructuraPedagogica: stagesWithInternalNodes,
  };
}

export function generateInitialMilestonesFromRoute({ ruta = {}, etapas = [] } = {}) {
  const normalizedEtapas = normalizeEtapas(etapas);
  const milestones = [];
  let order = 1;
  for (const etapa of normalizedEtapas) {
    for (const nodo of etapa.nodos || []) {
      if (nodo.tipo_nodo !== 'hito_aplicacion') continue;
      const tpl = nodo.config_json?.hito_template || {};
      milestones.push({
        nodoCodigo: cleanStr(nodo.codigo),
        titulo: cleanStr(nodo.titulo_override || tpl.titulo || `Hito ${order}`),
        descripcion: cleanStr(tpl.descripcion || nodo.rol_en_ruta),
        orden: order,
        dia_objetivo: Number.isInteger(Number(tpl.dia_objetivo)) && Number(tpl.dia_objetivo) > 0 ? Number(tpl.dia_objetivo) : null,
        app_origen: cleanStr(tpl.app_origen || 'formacion') || 'formacion',
        metadata_json: {
          ruta_slug: cleanStr(ruta.slug),
          etapa_codigo: cleanStr(etapa.codigo),
          nodo_codigo: cleanStr(nodo.codigo),
          evidencia_esperada: cleanStr(tpl.evidencia_esperada || ''),
        },
      });
      order += 1;
    }
  }
  return milestones;
}

/**
 * Hidrata progreso derivado por usuario sin duplicar fuentes y preservando PED-01.
 */
export function hydrateRoutePersonalStatus({
  ruta = {},
  etapas = [],
  reservasCatalogBySlug = new Map(),
  concesiones = [],
  derechos = [],
  matriculas = [],
  progresosLeccion = [],
  proyectoUsuario = null,
  hitosProyecto = [],
  entregas = [],
  now = new Date(),
} = {}) {
  const normalizedEtapas = normalizeEtapas(etapas);
  const extSpec = buildRouteExtensionSpecForPriorRights({ ruta, etapas: normalizedEtapas });
  const priorRights = extSpec.estructuraPedagogica.length > 0
    ? evaluatePriorRightsRecognition({
        routeSpec: extSpec,
        concesionesPrevias: concesiones,
        derechosPrevios: derechos,
        now,
      })
    : { ok: true, reconocidos: [], complementosRecomendados: [], itemsExcluidosDeCobro: [] };

  const recognizedBySlug = new Map();
  for (const r of priorRights.reconocidos || []) {
    if (r.recursoSlug) recognizedBySlug.set(r.recursoSlug, r);
  }

  const matriculasBySlug = new Map();
  for (const m of matriculas || []) {
    const slug = cleanStr(m?.edicion?.recurso?.slug || m?.recurso?.slug || m?.programa?.recurso_conocimiento?.slug);
    if (slug) matriculasBySlug.set(slug, m);
  }

  const progressByProgramDocId = new Map();
  for (const p of progresosLeccion || []) {
    const progId = cleanStr(p?.matricula?.programa?.documentId || p?.leccion?.modulo?.programa?.documentId);
    if (!progId) continue;
    const entry = progressByProgramDocId.get(progId) || { completed: 0, total: 0 };
    entry.total += 1;
    if (p?.completada === true || cleanStr(p?.estado) === 'completada') entry.completed += 1;
    progressByProgramDocId.set(progId, entry);
  }

  const externalStateMap =
    proyectoUsuario?.metadata_json?.ruta_nodos_externos &&
    typeof proyectoUsuario.metadata_json.ruta_nodos_externos === 'object'
      ? proyectoUsuario.metadata_json.ruta_nodos_externos
      : {};

  const approvedHitoRefs = new Set(
    (entregas || [])
      .filter((e) => ['aprobada', 'validada'].includes(cleanStr(e?.estado_revision || e?.estado)))
      .map((e) => cleanStr(e?.hito?.documentId || e?.hito?.codigo)),
  );

  const hitosByNodeCode = new Map();
  for (const h of hitosProyecto || []) {
    const code = cleanStr(h?.metadata_json?.nodo_codigo);
    if (code) hitosByNodeCode.set(code, h);
  }

  let mandatoryTotal = 0;
  let mandatoryCompleted = 0;
  let requiredHitosTotal = 0;
  let requiredHitosVerified = 0;
  const yaDisponibles = [];
  const pendientesAdquirir = [];
  const nextActions = [];

  // Primera pasada: evaluar todos excepto cierre_logro para determinar elegibilidad PED-01
  const hydratedEtapas = normalizedEtapas.map((etapa) => {
    const nodos = (etapa.nodos || []).map((nodo) => {
      const tipo = nodo.tipo_nodo;
      const isMandatory = nodo.criticidad === 'obligatorio';

      if (tipo === 'recurso_interno') {
        const rec = nodo.recurso || {};
        const recSlug = cleanStr(rec.slug);
        const recRec = recognizedBySlug.get(recSlug);
        const mat = matriculasBySlug.get(recSlug);
        const progId = cleanStr(rec?.programa_aprendizaje?.documentId);
        const progStats = progId ? progressByProgramDocId.get(progId) : null;
        const unavailable = cleanStr(rec.estado_editorial) !== 'publicado';

        let estadoNodo = 'no_adquirido';
        let completado = false;
        if (mat && progStats && progStats.total > 0 && progStats.completed >= progStats.total) {
          estadoNodo = 'completado';
          completado = true;
        } else if (mat && progStats && progStats.completed > 0) {
          estadoNodo = 'en_progreso';
        } else if (recRec || mat) {
          estadoNodo = rec.modalidad_entrega === 'descargable' ? 'adquirido_sin_iniciar' : 'adquirido_sin_iniciar';
          if (rec.modalidad_entrega === 'descargable' && recRec) {
            // Para descargables, tener licencia vigente ya habilita su aplicación en la ruta
            completado = true;
          }
        }

        if (recRec || mat) {
          yaDisponibles.push({
            nodoCodigo: nodo.codigo,
            titulo: rec.titulo || recSlug,
            tipo: 'recurso_interno',
            recursoSlug: recSlug,
          });
        } else if (!unavailable) {
          pendientesAdquirir.push({
            nodoCodigo: nodo.codigo,
            titulo: rec.titulo || recSlug,
            tipo: 'recurso_interno',
            recursoSlug: recSlug,
            href: `/p/${recSlug}`,
          });
        }

        if (isMandatory) {
          mandatoryTotal += 1;
          if (completado) mandatoryCompleted += 1;
        }
        if (!completado && !unavailable && nextActions.length < 3) {
          nextActions.push({
            nodoCodigo: nodo.codigo,
            etapaTitulo: etapa.titulo,
            titulo: rec.titulo || recSlug,
            tipoNodo: tipo,
            estado: estadoNodo,
            ctaLabel: recRec || mat ? (rec.modalidad_entrega === 'descargable' ? 'Abrir recurso' : 'Continuar en aula') : 'Ver recurso',
            href: recRec || mat ? (rec.modalidad_entrega === 'descargable' ? '/mi-aprendizaje' : `/p/${recSlug}`) : `/p/${recSlug}`,
          });
        }

        return {
          ...nodo,
          tituloVisible: cleanStr(nodo.titulo_override || rec.titulo || recSlug),
          disponibleEnCuenta: Boolean(recRec || mat),
          noDisponibleTemporalmente: unavailable,
          estadoPersonal: estadoNodo,
          completado,
          href: `/p/${recSlug}`,
        };
      }

      if (tipo === 'acompanamiento') {
        const rec = nodo.recurso || {};
        const recSlug = cleanStr(rec.slug);
        const recRec = recognizedBySlug.get(recSlug);
        const unavailable = cleanStr(rec.estado_editorial) !== 'publicado';
        const matchingRights = (derechos || []).filter(
          (d) => cleanStr(d?.recurso?.slug || d?.recurso_slug) === recSlug,
        );
        const sesionesPrestadas = matchingRights.reduce(
          (acc, d) => acc + Math.max(0, Number(d?.unidades_consumidas || 0)),
          0,
        );
        const estadoNodo = sesionesPrestadas > 0
          ? 'sesion_prestada'
          : recRec
            ? 'derecho_disponible'
            : 'no_adquirido';
        const completado = sesionesPrestadas > 0;

        if (recRec || sesionesPrestadas > 0) {
          yaDisponibles.push({
            nodoCodigo: nodo.codigo,
            titulo: rec.titulo || recSlug,
            tipo: 'acompanamiento',
            recursoSlug: recSlug,
          });
        } else if (!unavailable) {
          pendientesAdquirir.push({
            nodoCodigo: nodo.codigo,
            titulo: rec.titulo || recSlug,
            tipo: 'acompanamiento',
            recursoSlug: recSlug,
            href: `/p/${recSlug}`,
          });
        }

        if (isMandatory) {
          mandatoryTotal += 1;
          if (completado) mandatoryCompleted += 1;
        }
        if (!completado && !unavailable && nextActions.length < 3) {
          nextActions.push({
            nodoCodigo: nodo.codigo,
            etapaTitulo: etapa.titulo,
            titulo: rec.titulo || recSlug,
            tipoNodo: tipo,
            estado: estadoNodo,
            ctaLabel: recRec ? 'Agendar sesión' : 'Solicitar acompañamiento',
            href: recRec ? '/mi-aprendizaje/acompanamiento' : `/p/${recSlug}`,
          });
        }

        return {
          ...nodo,
          tituloVisible: cleanStr(nodo.titulo_override || rec.titulo || recSlug),
          disponibleEnCuenta: Boolean(recRec || sesionesPrestadas > 0),
          noDisponibleTemporalmente: unavailable,
          estadoPersonal: estadoNodo,
          sesionesPrestadas,
          completado,
          href: recRec ? '/mi-aprendizaje/acompanamiento' : `/p/${recSlug}`,
        };
      }

      if (tipo === 'bien_fisico_tienda' || tipo === 'servicio_fisico_tienda') {
        const resSlug = cleanStr(nodo.reserva_recurso_slug);
        const ext = reservasCatalogBySlug instanceof Map ? reservasCatalogBySlug.get(resSlug) : null;
        const saved = externalStateMap[nodo.codigo] || {};
        const defaultEstado = 'pendiente';
        const estadoNodo = cleanStr(saved.estado || defaultEstado) || defaultEstado;
        const doneStates = tipo === 'bien_fisico_tienda'
          ? ['adquirido', 'ya_lo_tenia']
          : ['realizado', 'no_aplica'];
        const completado = doneStates.includes(estadoNodo);
        const tituloVisible = cleanStr(nodo.titulo_override || ext?.nombre || resSlug);
        const rawUrl = cleanStr(ext?.url_publica);
        let href = null;
        if (rawUrl) {
          try {
            const parsedUrl = new URL(rawUrl);
            if (!parsedUrl.searchParams.has('utm_source')) parsedUrl.searchParams.set('utm_source', 'formacion');
            if (!parsedUrl.searchParams.has('utm_medium')) parsedUrl.searchParams.set('utm_medium', 'ruta');
            if (cleanStr(ruta.slug)) parsedUrl.searchParams.set('ruta_slug', cleanStr(ruta.slug));
            if (cleanStr(nodo.codigo)) parsedUrl.searchParams.set('nodo_codigo', cleanStr(nodo.codigo));
            href = parsedUrl.toString();
          } catch {
            const sep = rawUrl.includes('?') ? '&' : '?';
            href = `${rawUrl}${sep}utm_source=formacion&utm_medium=ruta&ruta_slug=${encodeURIComponent(cleanStr(ruta.slug))}&nodo_codigo=${encodeURIComponent(cleanStr(nodo.codigo))}`;
          }
        }
        const rawPrecio = Number(ext?.precio_base);
        const precioReferenciaCop = Number.isFinite(rawPrecio) && rawPrecio > 0 ? rawPrecio : null;
        const monedaReferencia = cleanStr(ext?.moneda) || 'COP';
        const disponibleTienda = Boolean(ext && ext.activo !== false && ext.estado_publicacion === 'publicado');
        const estadoSincronizacionOrigen = cleanStr(saved.origen || '') || null;

        if (completado) {
          yaDisponibles.push({
            nodoCodigo: nodo.codigo,
            titulo: tituloVisible,
            tipo,
            reservaSlug: resSlug,
          });
        } else {
          pendientesAdquirir.push({
            nodoCodigo: nodo.codigo,
            titulo: tituloVisible,
            tipo,
            reservaSlug: resSlug,
            href,
          });
        }

        if (isMandatory) {
          mandatoryTotal += 1;
          if (completado) mandatoryCompleted += 1;
        }
        if (!completado && nextActions.length < 3) {
          nextActions.push({
            nodoCodigo: nodo.codigo,
            etapaTitulo: etapa.titulo,
            titulo: tituloVisible,
            tipoNodo: tipo,
            estado: estadoNodo,
            ctaLabel: tipo === 'bien_fisico_tienda' ? 'Ver en tienda' : 'Ver servicio físico',
            href: href || '#nodos-externos',
          });
        }

        return {
          ...nodo,
          tituloVisible,
          disponibleEnCuenta: completado,
          noDisponibleTemporalmente: ext ? ext.activo === false || ext.estado_publicacion !== 'publicado' : false,
          disponibleTienda,
          precioReferenciaCop,
          monedaReferencia,
          estadoSincronizacionOrigen,
          estadoPersonal: estadoNodo,
          completado,
          href,
          externo: ext || null,
        };
      }

      if (tipo === 'hito_aplicacion') {
        const tpl = nodo.config_json?.hito_template || {};
        const tituloVisible = cleanStr(nodo.titulo_override || tpl.titulo || 'Hito de aplicación');
        const hito = hitosByNodeCode.get(nodo.codigo);
        const hasVerifiedEvidence = Boolean(
          hito &&
            (approvedHitoRefs.has(cleanStr(hito.documentId)) ||
              approvedHitoRefs.has(cleanStr(hito.codigo)) ||
              hito.estado === 'completado'),
        );
        const estadoNodo = hasVerifiedEvidence
          ? 'completado'
          : cleanStr(hito?.estado || 'pendiente') || 'pendiente';
        const completado = estadoNodo === 'completado';

        if (isMandatory) {
          mandatoryTotal += 1;
          requiredHitosTotal += 1;
          if (completado) {
            mandatoryCompleted += 1;
            requiredHitosVerified += 1;
          }
        }
        if (!completado && nextActions.length < 3) {
          nextActions.push({
            nodoCodigo: nodo.codigo,
            etapaTitulo: etapa.titulo,
            titulo: tituloVisible,
            tipoNodo: tipo,
            estado: estadoNodo,
            ctaLabel: 'Registrar evidencia en proyecto',
            href: '/mi-aprendizaje/proyectos',
          });
        }

        return {
          ...nodo,
          tituloVisible,
          estadoPersonal: estadoNodo,
          completado,
          hitoDocumentId: hito?.documentId || null,
          href: '/mi-aprendizaje/proyectos',
        };
      }

      return { ...nodo, tipo_nodo: 'cierre_logro' };
    });

    return { ...etapa, nodos };
  });

  // Segunda pasada: resolver cierre_logro estrictamente bajo PED-01
  const canCloseLogro =
    Boolean(proyectoUsuario) &&
    (requiredHitosTotal === 0 || requiredHitosVerified >= requiredHitosTotal);

  const etapasFinales = hydratedEtapas.map((etapa) => ({
    ...etapa,
    nodos: etapa.nodos.map((nodo) => {
      if (nodo.tipo_nodo !== 'cierre_logro') return nodo;
      const tituloVisible = cleanStr(nodo.titulo_override || nodo.config_json?.cierre?.titulo || 'Publicación del logro de ruta');
      const isMandatory = nodo.criticidad === 'obligatorio';
      let estadoPersonal = 'bloqueado_por_hitos';
      let completado = false;

      if (proyectoUsuario?.estado === 'completado' && proyectoUsuario?.consentimiento_portafolio === true) {
        estadoPersonal = 'publicado';
        completado = true;
      } else if (proyectoUsuario?.estado === 'completado') {
        estadoPersonal = 'completado_privado';
        completado = true;
      } else if (canCloseLogro) {
        estadoPersonal = 'listo_para_cerrar';
      }

      if (isMandatory) {
        mandatoryTotal += 1;
        if (completado) mandatoryCompleted += 1;
      }
      if (estadoPersonal === 'listo_para_cerrar' && nextActions.length < 3) {
        nextActions.push({
          nodoCodigo: nodo.codigo,
          etapaTitulo: etapa.titulo,
          titulo: tituloVisible,
          tipoNodo: 'cierre_logro',
          estado: estadoPersonal,
          ctaLabel: 'Consolidar y publicar logro',
          href: '#cierre-logro',
        });
      }

      return {
        ...nodo,
        tituloVisible,
        estadoPersonal,
        canCloseLogro,
        completado,
        href: '#cierre-logro',
      };
    }),
  }));

  const porcentajeAvance =
    mandatoryTotal > 0 ? Math.round((mandatoryCompleted / mandatoryTotal) * 100) : 0;

  return {
    etapas: etapasFinales,
    progreso: {
      porcentaje: porcentajeAvance,
      obligatoriosCompletados: mandatoryCompleted,
      obligatoriosTotal: mandatoryTotal,
      hitosObligatoriosVerificados: requiredHitosVerified,
      hitosObligatoriosTotal: requiredHitosTotal,
      hitoCompletadoPorConsumo: false,
      canCloseLogro,
    },
    resumenCuenta: {
      yaDisponibles,
      pendientesAdquirir,
    },
    siguientesAcciones: nextActions.slice(0, 3),
  };
}
