import { useEffect, useMemo, useState } from 'react';
import { computeBarnizadoFormula } from '../../../lib/native-calculators-core.mjs';
import {
  loadSavedToolState,
  persistLocalToolState,
  recordToolExecution,
  type ToolContextProps,
} from './toolPersistence';

interface BarnizadoInputs {
  area: number;
  coats: number;
}

const DEFAULTS: BarnizadoInputs = { area: 2.5, coats: 2 };

export default function BarnizadoCalculator(props: Omit<ToolContextProps, 'toolId'>) {
  const ctx: ToolContextProps = { ...props, toolId: 'barnizado_calc' };
  const [inputs, setInputs] = useState<BarnizadoInputs>(DEFAULTS);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const saved = loadSavedToolState<BarnizadoInputs>(ctx);
    if (saved.data) setInputs({ ...DEFAULTS, ...saved.data });
    if (saved.savedLabel) setSavedLabel(saved.savedLabel);
  }, [ctx.matriculaDocumentId, ctx.leccionDocumentId]);

  const result = useMemo(() => computeBarnizadoFormula(inputs), [inputs]);

  async function handleSave() {
    setSaving(true);
    persistLocalToolState(ctx, inputs, result.summary);
    setSavedLabel(result.summary);
    const syncRes = await recordToolExecution(ctx, result.summary);
    setStatusMsg(syncRes.message);
    setSaving(false);
  }

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4 sm:p-5 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="bn-area" className="text-xs font-medium text-[var(--color-text-muted)] block mb-1">
            Superficie (m²)
          </label>
          <input
            id="bn-area"
            type="number"
            step="0.5"
            min={0.5}
            value={inputs.area}
            onChange={(e) => setInputs((p) => ({ ...p, area: Number(e.target.value) || 0.5 }))}
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-sm font-semibold text-[var(--color-text)]"
          />
        </div>
        <div>
          <label htmlFor="bn-coats" className="text-xs font-medium text-[var(--color-text-muted)] block mb-1">
            Número de manos
          </label>
          <input
            id="bn-coats"
            type="number"
            min={1}
            max={5}
            value={inputs.coats}
            onChange={(e) => setInputs((p) => ({ ...p, coats: Number(e.target.value) || 1 }))}
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-sm font-semibold text-[var(--color-text)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-center">
        <div>
          <div className="text-[11px] text-[var(--color-text-muted)]">Cera carnauba</div>
          <div className="text-sm font-bold text-[var(--color-brand)]">{result.carnaubaGrams} g</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--color-text-muted)]">Cera de abejas</div>
          <div className="text-sm font-bold text-[var(--color-brand)]">{result.abejasGrams} g</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--color-text-muted)]">Aceite linaza</div>
          <div className="text-sm font-bold text-[var(--color-brand)]">{result.linazaMl} ml</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--color-text-muted)]">Aceite naranja</div>
          <div className="text-sm font-bold text-[var(--color-brand)]">{result.naranjaMl} ml</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2.5 rounded-xl bg-[var(--color-brand)] text-white text-xs font-semibold hover:bg-[var(--color-brand-hover)] cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Guardando...' : 'Calcular y guardar fórmula'}
        </button>
        {(statusMsg || savedLabel) && (
          <p className="text-xs text-[var(--color-success)]">
            {statusMsg || `Última fórmula guardada: ${savedLabel}`}
          </p>
        )}
      </div>
    </div>
  );
}
