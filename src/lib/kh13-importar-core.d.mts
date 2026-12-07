export function planImport(input: {
  items: Array<Record<string, any>>;
  existentes: Array<Record<string, any>>;
}): {
  crear: any[];
  omitir: any[];
  conflictos: Array<{ clave: string; motivo: string }>;
};
