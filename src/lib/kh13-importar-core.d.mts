export function planImport(input: {
  items: Array<Record<string, any>>;
  existentes: Array<Record<string, any>>;
}): {
  crear: any[];
  omitir: any[];
  conflictos: Array<{ clave: string; motivo: string }>;
  // R1/Important-2 (KH-13.1-R1): el cubo `variantes` LO devuelve `planImport`
  // (src/lib/kh13-importar-core.mjs:58, entries construidos en :34-40) y el script lo consume
  // (scripts/kh13-importar-editorial.mjs:51,55). Sin esta línea el contrato de tipos mentía y
  // cualquier consumidor `.ts` —Task 8 lo pide— peta en compilación al tocar `.variantes`.
  variantes: Array<{ clave: string; almacenada: string; clave_canonica: string; motivo: string }>;
};
