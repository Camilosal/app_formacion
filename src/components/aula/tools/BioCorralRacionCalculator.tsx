import { useEffect, useMemo, useState } from 'react';
import { computeBiocorralRacion } from '../../../lib/native-calculators-core.mjs';
import {
  loadSavedToolState,
  persistLocalToolState,
  recordToolExecution,
  type ToolContextProps,
} from './toolPersistence';

interface BiocorralInputs {
  birds: number;
  gramPerBird: number;
  gainKg: number;
}

const DEFAULTS: BiocorralInputs = { birds: 90, gramPerBird: 120, gainKg: 5.8 };

export default function BioCorralRacionCalculator(props: Omit<ToolContextProps, 'toolId'>) {
  const ctx: ToolContextProps = { ...props, toolId: 'biocorral_racion' };
  const [inputs, setInputs] = useState<BiocorralInputs>(DEFAULTS);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const saved = loadSavedToolState<BiocorralInputs>(ctx);
    if (saved.data) setInputs({ ...DEFAULTS, ...saved.data });
    if (saved.savedLabel) setSavedLabel(saved.savedLabel);
  }, [ctx.matriculaDocumentId, ctx.leccionDocumentId]);

  const result = useMemo(() => computeBiocorralRacion(inputs), [inputs]);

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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="bc-birds" className="text-xs font-medium text-[var(--color-text-muted)] block mb-1">
            Aves en el lote
          </label>
          <input
            id="bc-birds"
            type="number"
            min={5}
            value={inputs.birds}
            onChange={(e) => setInputs((p) => ({ ...p, birds: Number(e.target.value) || 0 }))}
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-sm font-semibold text-[var(--color-text)]"
          />
        </div>
        <div>
          <label htmlFor="bc-grams" className="text-xs font-medium text-[var(--color-text-muted)] block mb-1">
            Ración (g/ave/día)
          </label>
          <input
            id="bc-grams"
            type="number"
            min={40}
            value={inputs.gramPerBird}
            onChange={(e) => setInputs((p) => ({ ...p, gramPerBird: Number(e.target.value) || 0 }))}
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-sm font-semibold text-[var(--color-text)]"
          />
        </div>
        <div>
          <label htmlFor="bc-gain" className="text-xs font-medium text-[var(--color-text-muted)] block mb-1">
            Ganancia lote (kg/día)
          </label>
          <input
            id="bc-gain"
            type="number"
            step="0.1"
            min={0.5}
            value={inputs.gainKg}
            onChange={(e) => setInputs((p) => ({ ...p, gainKg: Number(e.target.value) || 0 }))}
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-sm font-semibold text-[var(--color-text)]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-center">
        <div>
          <div className="text-[11px] text-[var(--color-text-muted)]">Alimento diario</div>
          <div className="text-base font-bold text-[var(--color-brand)]">{result.dailyKg.toFixed(1)} kg</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--color-text-muted)]">Consumo semanal</div>
          <div className="text-base font-bold text-[var(--color-brand)]">{result.weeklyKg.toFixed(1)} kg</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--color-text-muted)]">Conversión estimada</div>
          <div className="text-base font-bold text-[var(--color-success)]">{result.conversionEst.toFixed(2)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2.5 rounded-xl bg-[var(--color-brand)] text-white text-xs font-semibold hover:bg-[var(--color-brand-hover)] cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Guardando...' : 'Calcular y guardar escenario'}
        </button>
        {(statusMsg || savedLabel) && (
          <p className="text-xs text-[var(--color-success)]">
            {statusMsg || `Último escenario guardado: ${savedLabel}`}
          </p>
        )}
      </div>
    </div>
  );
}
