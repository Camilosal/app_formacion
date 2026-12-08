import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('KH-13.7 · Studio editorial', () => {
  describe('KH-13.7.02 · Experiencia editorial — navegación y rutas', () => {
    it('la ruta /operacion/articulos/nuevo existe como archivo Astro', async () => {
      const fs = await import('node:fs');
      const path = 'src/pages/operacion/articulos/nuevo.astro';
      assert.ok(fs.existsSync(path), `${path} debe existir`);
      const content = fs.readFileSync(path, 'utf8');
      assert.match(content, /form-articulo/, 'debe contener el formulario de creación');
      assert.match(content, /\/api\/operacion\/editorial\/articulos/, 'debe POSTear al endpoint correcto');
    });

    it('el formulario de nuevo valida familia, clave y título como obligatorios', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/articulos/nuevo.astro', 'utf8');
      assert.match(content, /required/, 'los campos clave deben ser required');
      assert.match(content, /familia.*required|required.*familia/s, 'familia debe ser required');
      assert.match(content, /clave.*required|required.*clave/s, 'clave debe ser required');
      assert.match(content, /titulo.*required|required.*titulo/s, 'titulo debe ser required');
    });

    it('el formulario de nuevo incluye selector de familias editoriales', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/articulos/nuevo.astro', 'utf8');
      assert.match(content, /FAMILIAS_EDITORIALES/, 'debe importar las familias editoriales');
      assert.match(content, /PREFIJO_POR_FAMILIA/, 'debe importar los prefijos para el placeholder dinámico');
    });

    it('la ficha de artículo tiene controles de transición por estado', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/articulos/[clave].astro', 'utf8');
      assert.match(content, /TRANSICIONES/, 'debe definir el mapa de transiciones');
      assert.match(content, /SUBMIT_REVISION/, 'debe incluir la transición de envío a revisión');
      assert.match(content, /APPROVE/, 'debe incluir la transición de aprobación');
      assert.match(content, /RETURN/, 'debe incluir la transición de devolución');
      assert.match(content, /PUBLISH/, 'debe incluir la transición de publicación');
      assert.match(content, /ARCHIVE/, 'debe incluir la transición de archivo');
    });

    it('la ficha de artículo tiene formulario de nueva revisión', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/articulos/[clave].astro', 'utf8');
      assert.match(content, /form-revision/, 'debe contener el formulario de nueva revisión');
      assert.match(content, /rev-cuerpo/, 'debe tener campo de cuerpo');
      assert.match(content, /\/api\/operacion\/editorial\/articulos\/.*\/revisiones/, 'debe POSTear al endpoint de revisiones');
    });

    it('la ficha de artículo muestra el estado del sello digest', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/articulos/[clave].astro', 'utf8');
      assert.match(content, /digest/, 'debe mostrar información del digest');
      assert.match(content, /sellada/, 'debe mostrar badge de sellada');
      assert.match(content, /vigente/, 'debe mostrar badge de vigente');
    });

    it('la ficha de artículo muestra la URL canónica esperada', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/articulos/[clave].astro', 'utf8');
      assert.match(content, /canonicalUrl/, 'debe importar canonicalUrl');
      assert.match(content, /urlCanonica/, 'debe mostrar la URL canónica');
    });

    it('las transiciones que exigen motivo abren modal de confirmación', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/articulos/[clave].astro', 'utf8');
      assert.match(content, /modal-motivo/, 'debe tener modal de motivo');
      assert.match(content, /exige-motivo/, 'debe marcar qué transiciones exigen motivo');
      assert.match(content, /modal-confirm/, 'debe tener botón de confirmar');
    });
  });

  describe('KH-13.7.04 · Tablero de revisiones', () => {
    it('la ruta del tablero existe como archivo Astro', async () => {
      const fs = await import('node:fs');
      const path = 'src/pages/operacion/editorial/revisiones.astro';
      assert.ok(fs.existsSync(path), `${path} debe existir`);
    });

    it('el tablero carga revisiones en tres estados: en_revision, aprobada, publicada', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/editorial/revisiones.astro', 'utf8');
      assert.match(content, /en_revision/, 'debe cargar revisiones en revisión');
      assert.match(content, /aprobada/, 'debe cargar revisiones aprobadas');
      assert.match(content, /publicada/, 'debe cargar revisiones publicadas');
    });

    it('el tablero muestra métricas de conteo por estado', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/editorial/revisiones.astro', 'utf8');
      assert.match(content, /En revisión/, 'debe tener sección de en revisión');
      assert.match(content, /Aprobadas sin publicar/, 'debe tener sección de aprobadas');
      assert.match(content, /Publicadas vigentes/, 'debe tener sección de publicadas');
    });

    it('el tablero muestra tiempo de espera para revisiones pendientes', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/editorial/revisiones.astro', 'utf8');
      assert.match(content, /tiempoEnEstado/, 'debe calcular el tiempo en estado');
      assert.match(content, /Espera/, 'debe mostrar columna de espera');
    });

    it('el tablero enlaza cada revisión a la ficha del artículo', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/editorial/revisiones.astro', 'utf8');
      assert.match(content, /\/operacion\/articulos\//, 'debe enlazar a la ficha del artículo');
    });

    it('el tablero requiere sesión de operador', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/editorial/revisiones.astro', 'utf8');
      assert.match(content, /getAdminSession/, 'debe verificar sesión');
      assert.match(content, /\/operacion\/login/, 'debe redirigir a login si no hay sesión');
    });

    it('el endpoint API de revisiones filtra por estado', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/api/operacion/editorial/revisiones.ts', 'utf8');
      assert.match(content, /estado.*searchParams/, 'debe leer estado de query params');
      assert.match(content, /assertArticleCapability/, 'debe verificar permisos');
      assert.match(content, /VIEW_PRIVATE/, 'debe exigir VIEW_PRIVATE');
    });

    it('el listing de artículos enlaza al tablero de revisiones', async () => {
      const fs = await import('node:fs');
      const content = fs.readFileSync('src/pages/operacion/articulos/index.astro', 'utf8');
      assert.match(content, /\/operacion\/editorial\/revisiones/, 'debe enlazar al tablero');
      assert.match(content, /Tablero de revisiones/, 'debe mostrar el texto del enlace');
    });
  });

  describe('KH-13.7.05 · Control de importación y seguridad', () => {
    it('sanitizeCuerpo bloquea javascript: en href', async () => {
      const { sanitizeCuerpo } = await import('../src/lib/kh13-editorial-core.mjs');
      const result = sanitizeCuerpo('<a href="javascript:alert(1)">click</a>');
      assert.ok(!result.includes('javascript:'), 'debe eliminar javascript:');
    });

    it('sanitizeCuerpo bloquea data: en src', async () => {
      const { sanitizeCuerpo } = await import('../src/lib/kh13-editorial-core.mjs');
      const result = sanitizeCuerpo('<img src="data:text/html,<script>alert(1)</script>">');
      assert.ok(!result.includes('data:'), 'debe eliminar data:');
    });

    it('sanitizeCuerpo bloquea event handlers (on*)', async () => {
      const { sanitizeCuerpo } = await import('../src/lib/kh13-editorial-core.mjs');
      const result = sanitizeCuerpo('<div onmouseover="alert(1)">test</div>');
      assert.ok(!result.includes('onmouseover'), 'debe eliminar on* handlers');
    });

    it('sanitizeCuerpo permite etiquetas del allowlist', async () => {
      const { sanitizeCuerpo } = await import('../src/lib/kh13-editorial-core.mjs');
      const result = sanitizeCuerpo('<p><strong>bold</strong> <em>italic</em> <a href="https://example.com">link</a></p>');
      assert.match(result, /<p>/, 'debe permitir <p>');
      assert.match(result, /<strong>/, 'debe permitir <strong>');
      assert.match(result, /<em>/, 'debe permitir <em>');
      assert.match(result, /<a href/, 'debe permitir <a> con href');
    });

    it('sanitizeCuerpo elimina etiquetas fuera del allowlist', async () => {
      const { sanitizeCuerpo } = await import('../src/lib/kh13-editorial-core.mjs');
      const result = sanitizeCuerpo('<script>alert(1)</script><p>safe</p>');
      assert.ok(!result.includes('<script>'), 'debe eliminar <script>');
      assert.match(result, /<p>safe<\/p>/, 'debe conservar <p>');
    });

    it('sanitizeCuerpo conserva atributos permitidos en <a>', async () => {
      const { sanitizeCuerpo } = await import('../src/lib/kh13-editorial-core.mjs');
      const result = sanitizeCuerpo('<a href="https://example.com" title="Example" target="_blank">link</a>');
      assert.match(result, /href="https:\/\/example\.com"/, 'debe conservar href');
      assert.match(result, /title="Example"/, 'debe conservar title');
      assert.match(result, /target="_blank"/, 'debe conservar target');
    });

    it('sanitizeCuerpo permite regiones verbatim (pre y fenced code)', async () => {
      const { sanitizeCuerpo } = await import('../src/lib/kh13-editorial-core.mjs');
      const result = sanitizeCuerpo('<pre><code>const x = 1;</code></pre>');
      assert.match(result, /<pre>/, 'debe permitir <pre>');
      assert.match(result, /<code>/, 'debe permitir <code>');
    });

    it('assertArticleCapability deniega por defecto sin roles', async () => {
      const { hasArticleCapability } = await import('../src/lib/kh13-editorial-core.mjs');
      assert.equal(hasArticleCapability([], 'create_draft'), false);
      assert.equal(hasArticleCapability(null, 'create_draft'), false);
      assert.equal(hasArticleCapability(undefined, 'approve'), false);
    });

    it('assertArticleCapability respeta la matriz de roles', async () => {
      const { hasArticleCapability } = await import('../src/lib/kh13-editorial-core.mjs');
      assert.equal(hasArticleCapability(['autor_productor'], 'create_draft'), true);
      assert.equal(hasArticleCapability(['autor_productor'], 'approve'), false);
      assert.equal(hasArticleCapability(['revisor'], 'approve'), true);
      assert.equal(hasArticleCapability(['revisor'], 'create_draft'), false);
      assert.equal(hasArticleCapability(['superadmin'], 'publish'), true);
    });

    it('la proyección pública exige flag activo y revisión publicada+vigente', async () => {
      const { proyeccionPermitida } = await import('../src/lib/kh13-editorial-core.mjs');
      const rev = { estado: 'publicada', es_vigente: true };
      assert.equal(proyeccionPermitida({ publicEnabled: false, revision: rev }).ok, false);
      assert.equal(proyeccionPermitida({ publicEnabled: true, revision: null }).ok, false);
      assert.equal(proyeccionPermitida({ publicEnabled: true, revision: { estado: 'borrador', es_vigente: false } }).ok, false);
      assert.equal(proyeccionPermitida({ publicEnabled: true, revision: rev }).ok, true);
    });

    it('esRevisionInmutable bloquea edición de publicadas y aprobadas con digest', async () => {
      const { esRevisionInmutable } = await import('../src/lib/kh13-editorial-core.mjs');
      assert.equal(esRevisionInmutable({ estado: 'publicada' }), true);
      assert.equal(esRevisionInmutable({ estado: 'aprobada', digest: 'kh13.digest.v1:abc' }), true);
      assert.equal(esRevisionInmutable({ estado: 'aprobada', digest: '' }), false);
      assert.equal(esRevisionInmutable({ estado: 'borrador' }), false);
      assert.equal(esRevisionInmutable({ estado: 'en_revision' }), false);
      assert.equal(esRevisionInmutable(null), false);
    });
  });
});
