export interface SectionHelpEntry {
  title: string;
  summary: string;
  steps: string[];
  tips: string[];
  variables?: Array<{ name: string; desc: string }>;
}

export interface FieldHelpEntry {
  title: string;
  text: string;
  example?: string;
}

export const SECTION_HELP: Record<string, SectionHelpEntry>;
export const FIELD_HELP: Record<string, FieldHelpEntry>;

export function helpAttrs(key: string): Record<string, string>;
