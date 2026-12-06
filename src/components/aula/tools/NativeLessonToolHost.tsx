import type { NativeToolId } from '../../../lib/native-calculators-core.mjs';
import BarnizadoCalculator from './BarnizadoCalculator';
import BioCorralRacionCalculator from './BioCorralRacionCalculator';
import VapMatrixTool from './VapMatrixTool';

interface NativeLessonToolHostProps {
  toolId: NativeToolId | string;
  matriculaDocumentId?: string | null;
  leccionDocumentId?: string | null;
  isPreview?: boolean;
}

export default function NativeLessonToolHost({
  toolId,
  matriculaDocumentId = null,
  leccionDocumentId = null,
  isPreview = false,
}: NativeLessonToolHostProps) {
  if (toolId === 'biocorral_racion') {
    return (
      <BioCorralRacionCalculator
        matriculaDocumentId={matriculaDocumentId}
        leccionDocumentId={leccionDocumentId}
        isPreview={isPreview}
      />
    );
  }
  if (toolId === 'vap_matrix') {
    return (
      <VapMatrixTool
        matriculaDocumentId={matriculaDocumentId}
        leccionDocumentId={leccionDocumentId}
        isPreview={isPreview}
      />
    );
  }
  if (toolId === 'barnizado_calc') {
    return (
      <BarnizadoCalculator
        matriculaDocumentId={matriculaDocumentId}
        leccionDocumentId={leccionDocumentId}
        isPreview={isPreview}
      />
    );
  }
  return (
    <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-warning-soft)] p-3 text-xs text-[var(--color-warning)]">
      Calculadora nativa no reconocida en la lección.
    </p>
  );
}
