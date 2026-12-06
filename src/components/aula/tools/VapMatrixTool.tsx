import { useEffect, useMemo, useState } from 'react';
import {
  evaluateVapMatrix,
  VAP_DIMENSIONS,
  type VapDimensionValue,
} from '../../../lib/native-calculators-core.mjs';
import {
  loadSavedToolState,
  persistLocalToolState,
  recordToolExecution,
  type ToolContextProps,
} from './toolPersistence';

type VapMatrixInputs = Record<'fisico' | 'juridico' | 'normativo' | 'ambiental', VapDimensionValue>;

const DEFAULTS: VapMatrixInputs = {
  fisico: 'viable',
  juridico: 'condicionado',
  normativo: 'condicionado',
  ambiental: 'viable',
};

export default function VapMatrixTool(props: Omit<ToolContextProps, 'toolId'>) {
  const ctx: ToolContextProps = { ...props, toolId: 'vap_matrix' };
  const [matrix, setMatrix] = useState<VapMatrixInputs>(DEFAULTS);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const saved = loadSavedToolState<VapMatrixInputs>(ctx);
    if (saved.data) setMatrix({ ...DEFAULTS, ...saved.data });
    if (saved.savedLabel) setSavedLabel(saved.savedLabel);
  }, [ctx.matriculaDocumentId, ctx.leccionDocumentId]);

  const evaluation = useMemo(() => evaluateVapMatrix(matrix), [matrix]);

  const semClass =
    evaluation.tone === 'danger'
      ? 'bg-[var(--color-danger-soft)] border-[var(--color-border)] text-[var(--color-danger)]'
      : evaluation.tone === 'warning'
        ? 'bg-[var(--color-warning-soft)] border-[var(--color-border)] text-[var(--color-warning)]'
        : 'bg-[var(--color-success-soft)] border-[var(--color-border)] text-[var(--color-success)]';

  async function handleSave() {
    setSaving(true);
    persistLocalToolState(ctx, matrix, evaluation.summary);
    setSavedLabel(evaluation.summary);
    const syncRes = await recordToolExecution(ctx, evaluation.summary);
    setStatusMsg(syncRes.message);
    setSaving(false);
  }

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 sm:p-5 space-y-4">
      <div className={`p-3.5 rounded-xl border font-semibold text-sm ${semClass}`}>
        {evaluation.statusText}
      </div>

      <div className="space-y-2.5">
        {VAP_DIMENSIONS.map((dim) => (
          <div
            key={dim.key}
            className="p-3 rounded-xl bg-[var(--color-surface-raised)] border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <label htmlFor={`vap-${dim.key}`} className="text-xs font-medium text-[var(--color-text)]">
              {dim.label}
            </label>
            <select
              id={`vap-${dim.key}`}
              value={matrix[dim.key]}
              onChange={(e) => {
                const nextVal = e.target.value as VapDimensionValue;
                const updated = { ...matrix, [dim.key]: nextVal };
                setMatrix(updated);
                persistLocalToolState(ctx, updated, evaluateVapMatrix(updated).summary);
              }}
              className="px-3 py-1.5 rounded-lg bg-[var(--color-surface-muted)] border border-[var(--color-border)] text-xs font-semibold text-[var(--color-text)]"
            >
              <option value="viable">Viable</option>
              <option value="condicionado">Condicionado</option>
              <option value="no_viable">No viable</option>
            </select>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2.5 rounded-xl bg-[var(--color-brand)] text-white text-xs font-semibold hover:bg-[var(--color-brand-hover)] cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Guardando...' : 'Guardar diagnóstico VAP'}
        </button>
        {(statusMsg || savedLabel) && (
          <p className="text-xs text-[var(--color-success)]">
            {statusMsg || `Último diagnóstico guardado: ${savedLabel}`}
          </p>
        )}
      </div>
    </div>
  );
}
