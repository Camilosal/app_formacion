export interface ToolContextProps {
  toolId: 'biocorral_racion' | 'vap_matrix' | 'barnizado_calc';
  matriculaDocumentId?: string | null;
  leccionDocumentId?: string | null;
  isPreview?: boolean;
}

export function buildToolStorageKey({ toolId, matriculaDocumentId, leccionDocumentId }: ToolContextProps): string {
  const mat = (matriculaDocumentId || 'preview').trim() || 'preview';
  const lec = (leccionDocumentId || 'lesson').trim() || 'lesson';
  return `iwage:tool:${mat}:${lec}:${toolId}`;
}

export function loadSavedToolState<T>(props: ToolContextProps): { data: T | null; savedLabel: string | null } {
  if (typeof window === 'undefined') return { data: null, savedLabel: null };
  try {
    const raw = window.localStorage.getItem(buildToolStorageKey(props));
    if (!raw) return { data: null, savedLabel: null };
    const parsed = JSON.parse(raw);
    return {
      data: (parsed?.data as T) ?? null,
      savedLabel: typeof parsed?.savedLabel === 'string' ? parsed.savedLabel : null,
    };
  } catch {
    return { data: null, savedLabel: null };
  }
}

export function persistLocalToolState<T>(props: ToolContextProps, data: T, savedLabel: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      buildToolStorageKey(props),
      JSON.stringify({ data, savedLabel, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // storage unavailable
  }
}

function readDomChecklistKeys(): string[] {
  if (typeof document === 'undefined') return [];
  return Array.from(document.querySelectorAll('.lesson-checklist-item:checked'))
    .map((el) => el.getAttribute('data-check-key') || '')
    .filter(Boolean);
}

export async function recordToolExecution(
  props: ToolContextProps,
  summary: string,
): Promise<{ synced: boolean; message: string }> {
  if (!props.matriculaDocumentId || !props.leccionDocumentId || props.isPreview) {
    return {
      synced: false,
      message: 'Simulación calculada localmente (vista previa).',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      synced: false,
      message: 'Sin conexión · escenario guardado en este dispositivo.',
    };
  }

  try {
    const cBtn = typeof document !== 'undefined' ? document.getElementById('complete-lesson-btn') : null;
    const isCompleted = cBtn?.getAttribute('data-completed') === 'true';
    const checklistSet = new Set(readDomChecklistKeys());
    checklistSet.add(`herramienta:${props.toolId}`);

    const res = await fetch('/api/aula/progreso', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        matriculaDocumentId: props.matriculaDocumentId,
        leccionDocumentId: props.leccionDocumentId,
        estado: isCompleted ? 'completada' : 'en_progreso',
        checklistMarcado: Array.from(checklistSet),
        herramientaEjecutada: props.toolId,
        herramientaResumen: summary,
      }),
    });

    if (!res.ok) {
      return {
        synced: false,
        message: 'Guardado en este dispositivo · se sincronizará luego.',
      };
    }

    return {
      synced: true,
      message: 'Escenario calculado y guardado en tu avance ✓',
    };
  } catch {
    return {
      synced: false,
      message: 'Sin conexión · escenario guardado en este dispositivo.',
    };
  }
}
