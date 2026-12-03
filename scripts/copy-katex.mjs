import { cpSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const distDir = join(appRoot, 'node_modules', 'katex', 'dist');
const outDir = join(appRoot, 'public', 'vendor', 'katex');

if (!existsSync(distDir)) {
  console.error('[copy-katex] No se encontró node_modules/katex/dist. Ejecuta npm install primero.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(join(distDir, 'katex.min.css'), join(outDir, 'katex.min.css'));
copyFileSync(join(distDir, 'katex.min.js'), join(outDir, 'katex.min.js'));
cpSync(join(distDir, 'fonts'), join(outDir, 'fonts'), { recursive: true, force: true });

console.log('[copy-katex] KaTeX CSS, JS y fuentes copiados a public/vendor/katex/');
