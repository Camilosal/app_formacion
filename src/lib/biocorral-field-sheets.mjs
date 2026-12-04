import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { toWinAnsiSafe } from './certificados-core.mjs';
import {
  BIOCORRAL_MODULES,
  BIOCORRAL_SEED_MICROLESSONS,
  findMasterLessonByKey,
  getStageByKey,
} from './biocorral-taxonomy.mjs';

const PROGRAM_SLUG = 'escuela-operacion-iwagranja';
const SHEET_VERSION = 'v1.0.0';

function wrapLines(text, maxWidth, font, size) {
  const safe = toWinAnsiSafe(text);
  if (!safe) return [];
  const words = safe.split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function getFieldWorksheetDescriptor(moduleMeta, isFreePreview = false) {
  if (!moduleMeta) return null;
  const filename = `ficha-campo-${moduleMeta.slug}.pdf`;
  return {
    moduleKey: moduleMeta.moduleKey,
    filename,
    titulo: `Ficha de campo imprimible: ${moduleMeta.title}`,
    descripcion:
      'Hoja práctica A4 para trabajar sin señal con pregunta de campo, lista de verificación y cuadro de registro manual.',
    tipo_archivo: 'pdf',
    requiere_matricula: !isFreePreview,
    ruta_privada: `recursos/${PROGRAM_SLUG}/${SHEET_VERSION}/${filename}`,
  };
}

export function getFieldWorksheetBlockForLessonKey(canonicalKey) {
  const cleanKey = String(canonicalKey || '').trim();
  const mod = BIOCORRAL_MODULES.find((m) => m.inauguralLessonKey === cleanKey);
  if (!mod) return null;
  const master = findMasterLessonByKey(cleanKey);
  const desc = getFieldWorksheetDescriptor(mod, Boolean(master?.isFreePreview));
  if (!desc) return null;
  return {
    __component: 'leccion.recurso-descargable',
    titulo: desc.titulo,
    descripcion: desc.descripcion,
    tipo_archivo: desc.tipo_archivo,
    requiere_matricula: desc.requiere_matricula,
    ruta_privada: desc.ruta_privada,
  };
}

export async function buildFieldWorksheetPdfBytes({
  moduleMeta,
  stageMeta = null,
  fullSpec = null,
  microLessons = [],
}) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4 portrait
  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const green = rgb(0.086, 0.396, 0.204);
  const greenSoft = rgb(0.941, 0.992, 0.957);
  const ink = rgb(0.09, 0.12, 0.16);
  const muted = rgb(0.37, 0.42, 0.48);
  const border = rgb(0.82, 0.86, 0.89);
  const marginX = 42;
  const contentWidth = 595.28 - marginX * 2;

  // Header band
  page.drawRectangle({ x: 0, y: 748, width: 595.28, height: 94, color: green });
  page.drawText('ESCUELA BIOCORRAL · FICHA DE CAMPO SIN SENAL', {
    x: marginX,
    y: 814,
    size: 9,
    font: fontBold,
    color: rgb(0.85, 0.96, 0.88),
  });

  const titleLines = wrapLines(moduleMeta.title, contentWidth, fontBold, 16).slice(0, 2);
  let headerY = 792;
  for (const line of titleLines) {
    page.drawText(line, { x: marginX, y: headerY, size: 16, font: fontBold, color: rgb(1, 1, 1) });
    headerY -= 19;
  }

  const stageLabel = stageMeta ? `Tramo: ${stageMeta.title}` : 'Ruta Maestra BioCorral';
  page.drawText(toWinAnsiSafe(`${stageLabel} · Orden ${moduleMeta.order} de 14`), {
    x: marginX,
    y: 757,
    size: 9,
    font: fontRegular,
    color: rgb(0.87, 0.97, 0.9),
  });

  let y = 724;
  const drawParagraph = (heading, text, fontSize = 9.5) => {
    if (!text) return;
    page.drawText(toWinAnsiSafe(heading), { x: marginX, y, size: 9, font: fontBold, color: green });
    y -= 13;
    const lines = wrapLines(text, contentWidth, fontRegular, fontSize);
    for (const line of lines.slice(0, 5)) {
      page.drawText(line, { x: marginX, y, size: fontSize, font: fontRegular, color: ink });
      y -= fontSize + 3.5;
    }
    y -= 6;
  };

  drawParagraph('OBJETIVO EN GRANJA', moduleMeta.objective);

  if (fullSpec?.conceptoResumen) {
    drawParagraph('CRITERIO CENTRAL DE APLICACION', fullSpec.conceptoResumen);
  }

  // Practice checklists
  const checks = [];
  for (const mic of microLessons.slice(0, 3)) {
    if (mic.fieldQuestion) {
      checks.push(`Pregunta: ${mic.fieldQuestion}`);
    }
    for (const c of (mic.checklist || []).slice(0, 2)) {
      checks.push(`[ ] ${c}`);
    }
  }
  if (Array.isArray(fullSpec?.criteriosLogro)) {
    for (const item of fullSpec.criteriosLogro.slice(0, 3)) {
      checks.push(`[ ] ${item}`);
    }
  }

  const uniqueChecks = Array.from(new Set(checks)).slice(0, 9);
  if (uniqueChecks.length > 0 && y > 380) {
    page.drawRectangle({
      x: marginX,
      y: y - 16 - uniqueChecks.length * 14.5,
      width: contentWidth,
      height: 24 + uniqueChecks.length * 14.5,
      color: greenSoft,
      borderColor: border,
      borderWidth: 0.8,
    });
    page.drawText('LISTA DE COMPROBACION EN SITIO', {
      x: marginX + 10,
      y: y - 4,
      size: 9,
      font: fontBold,
      color: green,
    });
    let boxY = y - 20;
    for (const chk of uniqueChecks) {
      const wrapped = wrapLines(chk, contentWidth - 20, fontRegular, 9);
      const line = wrapped[0] || '';
      page.drawText(line, { x: marginX + 10, y: boxY, size: 9, font: fontRegular, color: ink });
      boxY -= 14.5;
    }
    y = boxY - 14;
  }

  // Offline manual log grid
  const tableTop = Math.min(y, 330);
  if (tableTop > 130) {
    page.drawText('BITACORA MANUAL SIN SENAL (TRANSCRIBIR DESPUES EN BIOCORRAL)', {
      x: marginX,
      y: tableTop,
      size: 9,
      font: fontBold,
      color: green,
    });

    const cols = [
      { label: 'Fecha', width: 68 },
      { label: 'Lote / Especie', width: 112 },
      { label: 'Dato u observacion real', width: 175 },
      { label: 'Accion o ajuste acordado', width: contentWidth - 68 - 112 - 175 },
    ];
    const rowCount = 5;
    const rowHeight = 32;
    const headerHeight = 20;
    const startY = tableTop - 10;

    // Header row
    page.drawRectangle({
      x: marginX,
      y: startY - headerHeight,
      width: contentWidth,
      height: headerHeight,
      color: rgb(0.93, 0.95, 0.96),
      borderColor: border,
      borderWidth: 0.8,
    });

    let curX = marginX;
    for (const col of cols) {
      page.drawText(col.label, {
        x: curX + 5,
        y: startY - 13,
        size: 8,
        font: fontBold,
        color: ink,
      });
      curX += col.width;
    }

    for (let r = 0; r < rowCount; r += 1) {
      const rowY = startY - headerHeight - (r + 1) * rowHeight;
      let cellX = marginX;
      for (const col of cols) {
        page.drawRectangle({
          x: cellX,
          y: rowY,
          width: col.width,
          height: rowHeight,
          borderColor: border,
          borderWidth: 0.7,
        });
        cellX += col.width;
      }
    }
  }

  // Footer
  const routesStr = (moduleMeta.connectedRoutes || []).join(', ');
  page.drawText(
    toWinAnsiSafe(`Pantallas en BioCorral (${routesStr}) · Portal: https://formacion.iwage.co`),
    { x: marginX, y: 42, size: 8, font: fontRegular, color: muted },
  );
  page.drawText(
    'Evaluacion LTEM: Autonomo | Con apoyo (anotar cual) | No demostrado | No observable.',
    { x: marginX, y: 30, size: 8, font: fontBold, color: muted },
  );

  return pdf.save();
}

export async function generateAllBioCorralFieldSheets(basePrivateDir, specByKey = new Map()) {
  const outDir = path.resolve(basePrivateDir || '/app/private-files', 'recursos', PROGRAM_SLUG, SHEET_VERSION);
  await fs.mkdir(outDir, { recursive: true, mode: 0o755 });

  const generated = [];
  for (const mod of BIOCORRAL_MODULES) {
    const master = findMasterLessonByKey(mod.inauguralLessonKey);
    const descriptor = getFieldWorksheetDescriptor(mod, Boolean(master?.isFreePreview));
    const stageMeta = getStageByKey(mod.stageKey);
    const microLessons = BIOCORRAL_SEED_MICROLESSONS.filter((m) => m.moduleKey === mod.moduleKey);
    const fullSpec = specByKey.get(mod.inauguralLessonKey) || null;
    const pdfBytes = await buildFieldWorksheetPdfBytes({
      moduleMeta: mod,
      stageMeta,
      fullSpec,
      microLessons,
    });
    const outPath = path.join(outDir, descriptor.filename);
    await fs.writeFile(outPath, Buffer.from(pdfBytes), { mode: 0o644 });
    generated.push({
      moduleKey: mod.moduleKey,
      inauguralLessonKey: mod.inauguralLessonKey,
      rutaPrivada: descriptor.ruta_privada,
      bytes: pdfBytes.length,
    });
  }
  return generated;
}
