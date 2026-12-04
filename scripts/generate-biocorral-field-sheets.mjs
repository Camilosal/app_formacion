#!/usr/bin/env node
import path from 'node:path';
import { FULL_LESSON_SPEC_BY_KEY } from '../src/lib/biocorral-lesson-content.mjs';
import { generateAllBioCorralFieldSheets } from '../src/lib/biocorral-field-sheets.mjs';

const basePrivateDir = path.resolve(
  process.env.PRIVATE_FILES_DIR || path.resolve(process.cwd(), 'strapi/private-files'),
);

async function main() {
  const generated = await generateAllBioCorralFieldSheets(basePrivateDir, FULL_LESSON_SPEC_BY_KEY);
  console.log(
    JSON.stringify({
      ok: true,
      basePrivateDir,
      sheetsGenerated: generated.length,
      items: generated,
    }),
  );
}

main().catch((err) => {
  console.error('Error generando fichas PDF BioCorral:', err?.message || err);
  process.exit(1);
});
