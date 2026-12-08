import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// KH-14.2 · HU-14-02 — Rendimiento y recuperación en campo.
// Guardas DETERMINÍSTICAS (corren siempre, sin navegador ni build): protegen los invariantes del
// criterio que ya vive en código — «sin falso guardado offline», «recuperar formularios según
// soporte» y «no PWA nueva implícita» — y fijan la base MEDIDA del presupuesto CLS (fuentes
// locales + viewport). La medición dinámica (LCP/INP/CLS + red lenta) está en
// tests/hu14-02-performance-recovery-playwright.test.mjs.

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');
const LECCION = 'src/pages/aula/[programa]/[leccion].astro';

// ---------------------------------------------------------------------------
// No PWA nueva implícita (criterio explícito de la historia).
// ---------------------------------------------------------------------------
test('HU-14-02: no registra service worker ni enlaza manifest (no PWA implícita)', () => {
  const layout = read('src/components/PortalLayout.astro');
  assert.doesNotMatch(
    layout,
    /rel=["']?manifest/i,
    'PortalLayout no debe enlazar un manifest PWA: la historia prohíbe una PWA implícita',
  );

  // Ningún archivo de la app registra un service worker.
  const swRefs = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(join(appRoot, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules') walk(rel);
      } else if (/\.(astro|ts|tsx|js|mjs)$/.test(entry.name)) {
        if (/navigator\.serviceWorker|serviceWorkerRegistration|\.register\(\s*['"`]\/?(sw|service-worker)/i.test(read(rel))) {
          swRefs.push(rel);
        }
      }
    }
  };
  walk('src');
  assert.deepEqual(swRefs, [], `la app registraría un service worker (PWA): ${swRefs.join(', ')}`);

  // No hay artefacto de service worker ni manifest servido desde public/.
  const publicDir = join(appRoot, 'public');
  const publicFiles = fs.existsSync(publicDir)
    ? fs.readdirSync(publicDir, { recursive: true }).map(String)
    : [];
  const pwa = publicFiles.filter((f) =>
    /(^|\/)(sw|service-worker)\.js$|manifest\.(web)?manifest$|site\.webmanifest$/i.test(f),
  );
  assert.deepEqual(pwa, [], `existen artefactos PWA en public/: ${pwa.join(', ')}`);
});

// ---------------------------------------------------------------------------
// Base medida del presupuesto CLS: tipografías locales + viewport, sin fuentes web bloqueantes.
// ---------------------------------------------------------------------------
test('HU-14-02: viewport responsive y sin fuentes web/@font-face (sostiene CLS cercano a 0)', () => {
  const layout = read('src/components/PortalLayout.astro');
  assert.match(
    layout,
    /<meta\s+name=["']viewport["']\s+content=["'][^"']*width=device-width/,
    'debe declarar viewport responsive: sin él, las superficies móviles reflowean',
  );
  assert.doesNotMatch(
    layout,
    /@font-face|fonts\.(googleapis|gstatic)|\bpreload\b[^>]*font|\.woff2?/i,
    'PortalLayout no debe cargar fuentes web: los stacks locales evitan el desplazamiento por intercambio de fuente',
  );
  const tokens = read('src/styles/tokens.css');
  assert.match(
    tokens,
    /--font-display:[^;]*?(Iowan Old Style|Palatino|Georgia|system-ui|-apple-system)/,
    'la pila --font-display debe seguir siendo de fuentes locales del sistema',
  );
});

// ---------------------------------------------------------------------------
// Sin falso guardado offline: el único "éxito" se alcanza solo tras una respuesta ok.
// ---------------------------------------------------------------------------
test("HU-14-02: el Aula solo afirma 'sincronizado' tras res.ok; offline/fallo quedan en advertencia", () => {
  const src = read(LECCION);
  const i = src.indexOf('function setOfflineStatus');
  const j = src.indexOf("document.querySelectorAll('.lesson-quiz-block'");
  assert.ok(i > 0 && j > i, 'no se localizó el bloque de estado offline del Aula');
  const bloque = src.slice(i, j);

  // Exactamente UN estado con tono 'success', y afirma sincronización.
  const exito = bloque.match(/setOfflineStatus\(\s*['"`]([^'"`]+)['"`]\s*,\s*['"]success['"]\s*\)/g) || [];
  assert.equal(exito.length, 1, `debe haber exactamente un estado de éxito, hay ${exito.length}`);
  assert.match(exito[0], /sincronizado/i, 'el único éxito debe decir "sincronizado"');

  // Orden en el código: guarda de fallo → borrador marcado como sincronizado → éxito. Así el éxito
  // no es alcanzable sin una respuesta 2xx del servidor.
  const idxExito = bloque.indexOf(exito[0]);
  const idxGuarda = bloque.indexOf('if (!res.ok)');
  const idxLimpio = bloque.indexOf('writeLocalDraft({ checklistDirty: false })');
  assert.ok(idxGuarda > 0, 'falta la guarda de fallo (!res.ok)');
  assert.ok(idxLimpio > idxGuarda, 'el borrador solo se marca sincronizado tras descartar !res.ok');
  assert.ok(idxExito > idxLimpio, 'el éxito sigue al marcado de sincronizado, no lo antecede');

  // La rama sin conexión aborta antes de tocar la red: guarda local y return false (no afirma éxito).
  assert.match(
    bloque,
    /if \(navigator\.onLine === false\) \{[\s\S]{0,240}?writeLocalDraft\([\s\S]{0,240}?return false;/,
    'offline debe guardar localmente y devolver false sin afirmar sincronización',
  );

  // Todos los estados offline/pendiente usan tono 'warning' (nunca éxito).
  const offline = bloque.match(/setOfflineStatus\(\s*['"`]Sin conexión[^'"`]*['"`]\s*,\s*['"](\w+)['"]\s*\)/g) || [];
  assert.ok(offline.length >= 2, 'debe señalar explícitamente el estado sin conexión');
  for (const m of offline) {
    assert.match(m, /['"]warning['"]/, 'el estado offline debe ser advertencia, nunca éxito');
  }
  const pendiente = bloque.match(/setOfflineStatus\(\s*['"`]Respaldo local[^'"`]*['"`]\s*,\s*['"](\w+)['"]\s*\)/);
  assert.ok(pendiente && /warning/.test(pendiente[0]), 'el respaldo "pendiente por sincronizar" debe ser advertencia');
});

// ---------------------------------------------------------------------------
// Recuperación de formularios según soporte (localStorage): persistir, leer y restaurar.
// ---------------------------------------------------------------------------
test('HU-14-02: el Aula persiste y restaura el borrador del formulario según soporte', () => {
  const src = read(LECCION);
  assert.match(src, /window\.localStorage\.setItem\(/, 'persiste el borrador del formulario en localStorage');
  assert.match(src, /window\.localStorage\.getItem\(/, 'lee el borrador guardado desde localStorage');
  assert.match(
    src,
    /\(function restoreLocalDraft\(\) \{[\s\S]{0,1400}?readLocalDraft\(\)/,
    'restaura el borrador al cargar la lección',
  );
  // Claves estables por matrícula+lección: el soporte del borrador depende de ellas.
  assert.match(
    src,
    /import \{[^}]*\bbuildAulaDraftKey\b[^}]*\} from '[^']*aula-offline-core\.mjs'/,
    'usa las claves estables del núcleo offline (aula-offline-core)',
  );
});
