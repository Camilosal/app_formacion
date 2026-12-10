import test from 'node:test';
import assert from 'node:assert/strict';

const { derivarFichaRecurso, camposFichaRecurso } = await import('../src/lib/recurso-ficha.mjs');

test('la ficha deriva url, retratos y línea de metadatos según el tipo de recurso', () => {
  // Curso certificable: la meta es la certificación
  const curso = derivarFichaRecurso({
    slug: 'curso-suelo', titulo: 'Suelo vivo', resumen: 'Fundamentos del suelo.',
    tipoRecurso: 'curso', tipoRecursoLabel: 'Curso', categoria: { nombreCorto: 'Agroecología' },
    certificable: true, horasCertificadas: 12, marca: { nombre: 'Iwagé' },
  });
  assert.equal(curso.url, '/p/curso-suelo');
  assert.equal(curso.titulo, 'Suelo vivo');
  assert.equal(curso.descripcion, 'Fundamentos del suelo.');
  assert.equal(curso.categoriaLabel, 'Agroecología');
  assert.equal(curso.metaEtiqueta, 'Certificación');
  assert.equal(curso.metaValor, '12 h certificadas');
  assert.equal(curso.marca, 'Iwagé');

  // Acompañamiento: la meta es el subtipo
  const acomp = derivarFichaRecurso({
    slug: 'mentoría', tipoRecurso: 'acompanamiento', tipoRecursoLabel: 'Acompañamiento',
    acompanamiento: { subtipoLabel: 'Mentoría 1:1' },
  });
  assert.equal(acomp.metaEtiqueta, 'Formato');
  assert.equal(acomp.metaValor, 'Mentoría 1:1');

  // Encuentro: la meta es la próxima fecha (o la modalidad de la edición si no hay fecha)
  const encuentro = derivarFichaRecurso({
    slug: 'taller-campo', tipoRecurso: 'taller', tipoRecursoLabel: 'Taller',
    edicionesAbiertas: [{ fechaInicio: '2026-03-10' }],
  });
  assert.equal(encuentro.metaEtiqueta, 'Próxima fecha');
  assert.match(encuentro.metaValor, /mar/i);
});

test('la ficha no inventa datos y cae a valores por defecto cuando la fuente viene vacía', () => {
  const vacio = derivarFichaRecurso({});
  assert.equal(vacio.slug, '');
  assert.equal(vacio.url, '/explorar', 'sin slug no debe construir un enlace huérfano a /p/');
  assert.equal(vacio.titulo, 'Recurso');
  assert.equal(vacio.imagen, '/images/cursos/hero-ecosistema.webp');
  assert.equal(vacio.marca, 'Hub Iwagé');
  assert.equal(vacio.metaEtiqueta, null);
  assert.equal(vacio.metaValor, null);
});

test('la ficha de producto lista los campos presentes, omite los vacíos y no repite la categoría', () => {
  const recurso = {
    slug: 'planos', titulo: 'Planos', tipoRecurso: 'formato', tipoRecursoLabel: 'Formato',
    categoria: { nombreCorto: 'Arquitectura' }, modalidadEntregaLabel: 'Descargable',
    madurezLabel: 'Comprobado en campo',
  };
  const campos = camposFichaRecurso(recurso);
  const etiquetas = campos.map(([e]) => e);
  assert.deepEqual(etiquetas, ['Tipo', 'Modalidad', 'Madurez', 'Marca']);
  assert.ok(!etiquetas.includes('Categoría'), 'la categoría se muestra como subtítulo, no como campo repetido');
  // Sin datos opcionales, solo sobreviven Tipo y Marca
  const minimo = camposFichaRecurso({ tipoRecursoLabel: 'Curso' });
  assert.deepEqual(minimo.map(([e]) => e), ['Tipo', 'Marca']);
});
