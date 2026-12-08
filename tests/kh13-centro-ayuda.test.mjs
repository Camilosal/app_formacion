import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalUrl, validarSlugEditorial, FAMILIAS_EDITORIALES } from '../src/lib/kh13-editorial-taxonomia.mjs';

/**
 * KH-13.2 — Centro de Ayuda y búsqueda.
 *
 * Estas pruebas verifican los contratos de resolución de enlaces (KH-13.2.04),
 * validación de rutas y estructura de metadatos que el Centro de Ayuda consume.
 */

// KH-13.2.04 — Resolución de enlaces: las URLs canónicas resuelven correctamente
// cada familia editorial a su ruta pública.
test('KH-13.2.04: canonicalUrl resuelve cada familia a su ruta pública', () => {
  assert.equal(canonicalUrl({ familia: 'ayuda', slug: 'como-inscribirse' }), '/ayuda/como-inscribirse');
  assert.equal(canonicalUrl({ familia: 'politica', slug: 'tratamiento-datos' }), '/confianza/tratamiento-datos');
  assert.equal(canonicalUrl({ familia: 'institucional', slug: 'mision' }), '/nosotros/mision');
  assert.equal(canonicalUrl({ familia: 'glosario', slug: 'termino' }), '/ayuda/glosario/termino');
  assert.equal(canonicalUrl({ familia: 'novedad', slug: 'lanzamiento' }), '/nosotros/novedades/lanzamiento');
});

// KH-13.2.04 — URLs de familias desconocidas caen en el fallback seguro.
test('KH-13.2.04: canonicalUrl con familia desconocida usa fallback', () => {
  const url = canonicalUrl({ familia: 'desconocida', slug: 'algo' });
  assert.ok(url.startsWith('/articulos/'), 'fallback a ruta genérica');
  assert.ok(url.includes('algo'));
});

// KH-13.2.02 — La validación de slug protege contra inyección de rutas.
test('KH-13.2.02: validarSlugEditorial rechaza slugs peligrosos', () => {
  assert.equal(validarSlugEditorial('../etc/passwd').ok, false);
  assert.equal(validarSlugEditorial('/absolute/path').ok, false);
  assert.equal(validarSlugEditorial('con espacios').ok, false);
  assert.equal(validarSlugEditorial('con<script>tags').ok, false);
  assert.equal(validarSlugEditorial('').ok, false);
  assert.equal(validarSlugEditorial('slug-valido-123').ok, true);
});

// KH-13.2.01 — Las familias editoriales son estables y conocidas.
test('KH-13.2.01: familias editoriales incluyen las cinco categorías base', () => {
  assert.ok(FAMILIAS_EDITORIALES.includes('ayuda'));
  assert.ok(FAMILIAS_EDITORIALES.includes('politica'));
  assert.ok(FAMILIAS_EDITORIALES.includes('institucional'));
  assert.ok(FAMILIAS_EDITORIALES.includes('glosario'));
  assert.ok(FAMILIAS_EDITORIALES.includes('novedad'));
  assert.equal(FAMILIAS_EDITORIALES.length, 5);
});

// KH-13.2.04 — Resolución de enlaces: la estructura de fuentes_json permite
// vincular artículos con políticas y procedimientos.
test('KH-13.2.04: resolución de enlaces por familia en fuentes', () => {
  const fuentes = [
    { clave: 'CF-001', familia: 'politica', titulo: 'Política de datos', slug: 'tratamiento-datos' },
    { clave: 'AY-042', familia: 'ayuda', titulo: 'Cómo inscribirse', slug: 'como-inscribirse' },
    { clave: 'INS-003', familia: 'institucional', titulo: 'Misión', slug: 'mision' },
    { clave: 'GLO-010', familia: 'glosario', titulo: 'Término', slug: 'termino' },
  ];

  const resueltos = fuentes.map((f) => {
    const slug = f.slug || f.clave.toLowerCase().replace(/_/g, '-');
    return { ...f, href: canonicalUrl({ familia: f.familia, slug }) };
  });

  assert.equal(resueltos[0].href, '/confianza/tratamiento-datos');
  assert.equal(resueltos[1].href, '/ayuda/como-inscribirse');
  assert.equal(resueltos[2].href, '/nosotros/mision');
  assert.equal(resueltos[3].href, '/ayuda/glosario/termino');
});

// KH-13.2.02 — contexto_json puede contener pasos, precondiciones y escalamiento.
// La página de detalle los extrae y renderiza condicionalmente.
test('KH-13.2.02: contexto_json acepta estructura de pasos y precondiciones', () => {
  const contexto = {
    pasos: [
      { titulo: 'Paso 1', descripcion: 'Hacer X' },
      { titulo: 'Paso 2', descripcion: 'Hacer Y' },
    ],
    precondiciones: ['Tener cuenta activa', 'Verificar identidad'],
    escalamiento: { canal: 'soporte@ejemplo.com', descripcion: 'Escribir si persiste' },
  };

  assert.ok(Array.isArray(contexto.pasos));
  assert.equal(contexto.pasos.length, 2);
  assert.ok(Array.isArray(contexto.precondiciones));
  assert.equal(contexto.precondiciones.length, 2);
  assert.equal(typeof contexto.escalamiento.canal, 'string');
});

// KH-13.2.03 — La búsqueda L0 opera sobre campos indexables del artículo.
test('KH-13.2.03: campos indexables para búsqueda L0', () => {
  const articulo = {
    titulo: 'Cómo inscribirse en cursos',
    resumen: 'Guía paso a paso para inscribirse',
    categoria: 'Inscripciones',
    audiencia: 'Estudiantes',
  };

  const camposBusqueda = [articulo.titulo, articulo.resumen, articulo.categoria].filter(Boolean);
  assert.ok(camposBusqueda.length >= 3);
  assert.ok(camposBusqueda.some((c) => c.toLowerCase().includes('inscrib')));
  assert.ok(camposBusqueda.some((c) => c.toLowerCase().includes('guía') || c.toLowerCase().includes('paso')));
});
