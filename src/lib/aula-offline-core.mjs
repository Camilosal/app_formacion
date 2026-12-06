export const AULA_OFFLINE_DEBOUNCE_MS = 400;

export function buildAulaDraftKey({ matriculaId, leccionId }) {
  const mat = String(matriculaId || 'anon').trim() || 'anon';
  const lec = String(leccionId || '').trim();
  if (!lec) return '';
  return `iwage:aula:draft:${mat}:${lec}`;
}

export function sanitizeAulaDraftPayload(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const checklist = Array.isArray(raw.checklist)
    ? Array.from(new Set(raw.checklist.map((k) => String(k || '').trim()).filter(Boolean)))
    : [];

  const entregaRaw = raw.entrega && typeof raw.entrega === 'object' ? raw.entrega : {};
  const entrega = {
    evidenciaTexto: typeof entregaRaw.evidenciaTexto === 'string' ? entregaRaw.evidenciaTexto.slice(0, 8000) : '',
    errorObservadoEmt:
      typeof entregaRaw.errorObservadoEmt === 'string' ? entregaRaw.errorObservadoEmt.slice(0, 4000) : '',
    reflexionMetacognitiva:
      typeof entregaRaw.reflexionMetacognitiva === 'string'
        ? entregaRaw.reflexionMetacognitiva.slice(0, 4000)
        : '',
    externalPracticeRef:
      typeof entregaRaw.externalPracticeRef === 'string' ? entregaRaw.externalPracticeRef.slice(0, 500) : '',
  };

  return {
    version: 1,
    checklist,
    checklistDirty: Boolean(raw.checklistDirty),
    quizScore: Number.isFinite(Number(raw.quizScore)) ? Number(raw.quizScore) : null,
    entrega,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function hasPendingEntregaDraft(entrega) {
  if (!entrega || typeof entrega !== 'object') return false;
  return Boolean(
    String(entrega.evidenciaTexto || '').trim() ||
      String(entrega.errorObservadoEmt || '').trim() ||
      String(entrega.reflexionMetacognitiva || '').trim() ||
      String(entrega.externalPracticeRef || '').trim(),
  );
}

export function mergeAulaDraftWithServer({ serverChecklist = [], serverEntrega = null, draft = null }) {
  const cleanServerChecks = Array.isArray(serverChecklist)
    ? Array.from(new Set(serverChecklist.map((k) => String(k || '').trim()).filter(Boolean)))
    : [];

  if (!draft) {
    return {
      checklist: cleanServerChecks,
      entrega: {
        evidenciaTexto: serverEntrega?.evidencia_texto || '',
        errorObservadoEmt: serverEntrega?.error_observado_emt || '',
        reflexionMetacognitiva: serverEntrega?.reflexion_metacognitiva || '',
        externalPracticeRef: serverEntrega?.external_practice_ref || '',
      },
      restoredChecklist: false,
      restoredEntrega: false,
    };
  }

  const safeDraft = sanitizeAulaDraftPayload(draft);
  const useDraftChecks = safeDraft.checklistDirty;
  const checklist = useDraftChecks ? safeDraft.checklist : cleanServerChecks;

  const baseEntrega = {
    evidenciaTexto: serverEntrega?.evidencia_texto || '',
    errorObservadoEmt: serverEntrega?.error_observado_emt || '',
    reflexionMetacognitiva: serverEntrega?.reflexion_metacognitiva || '',
    externalPracticeRef: serverEntrega?.external_practice_ref || '',
  };

  const canRestoreEntrega = hasPendingEntregaDraft(safeDraft.entrega);
  const mergedEntrega = canRestoreEntrega
    ? {
        evidenciaTexto: safeDraft.entrega.evidenciaTexto || baseEntrega.evidenciaTexto,
        errorObservadoEmt: safeDraft.entrega.errorObservadoEmt || baseEntrega.errorObservadoEmt,
        reflexionMetacognitiva: safeDraft.entrega.reflexionMetacognitiva || baseEntrega.reflexionMetacognitiva,
        externalPracticeRef: safeDraft.entrega.externalPracticeRef || baseEntrega.externalPracticeRef,
      }
    : baseEntrega;

  return {
    checklist,
    entrega: mergedEntrega,
    restoredChecklist: useDraftChecks,
    restoredEntrega:
      canRestoreEntrega &&
      (mergedEntrega.evidenciaTexto !== baseEntrega.evidenciaTexto ||
        mergedEntrega.errorObservadoEmt !== baseEntrega.errorObservadoEmt ||
        mergedEntrega.reflexionMetacognitiva !== baseEntrega.reflexionMetacognitiva ||
        mergedEntrega.externalPracticeRef !== baseEntrega.externalPracticeRef),
  };
}
