export declare const DEFAULT_PRIVATE_DIR: string;

export declare function detectMimeType(filename: string): string;
export declare function sanitizeSegment(value: string, fallback?: string): string;
export declare function sanitizeFilename(filename: string, fallback?: string): string;

export declare function contentDispositionHeader(input: {
  filename?: string;
  mimeType?: string;
  disposicion?: string;
}): string;
export declare function esPrevisualizable(formato?: string): boolean;

export declare function resolvePrivateFilePath(
  baseDir: string,
  relativePath: string,
):
  | { ok: true; baseDir: string; relativePath: string; targetPath: string }
  | { ok: false; status: number; error: string };

export declare function readPrivateFileSafe(
  baseDir: string,
  relativePath: string,
): Promise<
  | {
      ok: true;
      status: 200;
      buffer: Buffer;
      filename: string;
      mimeType: string;
      sizeBytes: number;
    }
  | { ok: false; status: number; error: string }
>;

export declare function writePrivateResourceFile(input: {
  baseDir?: string;
  recursoSlug?: string;
  semver?: string;
  originalName?: string;
  buffer: Buffer | Uint8Array;
}): Promise<{
  rutaPrivada: string;
  targetPath: string;
  filename: string;
  sizeBytes: number;
  sha256: string;
  mimeType: string;
}>;

export declare function writePrivateEvidenciaFile(input: {
  baseDir?: string;
  subjectKey: string;
  entregaId: string;
  originalName?: string;
  buffer: Buffer | Uint8Array;
}): Promise<{
  rutaPrivada: string;
  targetPath: string;
  filename: string;
  sizeBytes: number;
  sha256: string;
  mimeType: string;
}>;
