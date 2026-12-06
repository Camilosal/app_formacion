export interface RenderedPdfPreviewPage {
  pageNumber: number;
  filename: string;
  buffer: Buffer;
  mimeType: 'image/png';
}

export interface PdfPreviewResult {
  ok: boolean;
  pages: RenderedPdfPreviewPage[];
  warning?: string;
}

export function renderPdfPreviewPages(
  pdfBuffer: Buffer,
  options?: { maxPages?: number; dpi?: number; slug?: string },
): Promise<PdfPreviewResult>;
