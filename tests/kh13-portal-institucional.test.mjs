import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { INS_PAGES, findInsBySlug, insSubpages } from '../src/lib/kh13-institucional-data.ts';
import { GLO_ENTRIES, findGloBySlug } from '../src/lib/kh13-glosario-data.ts';

describe('KH-13.6 — Portal institucional y glosario', () => {
  describe('KH-13.6.02: páginas institucionales INS', () => {
    it('INS_PAGES tiene 16 entradas (INS-01 a INS-16)', () => {
      assert.equal(INS_PAGES.length, 16);
      assert.equal(INS_PAGES[0].id, 'INS-01');
      assert.equal(INS_PAGES[15].id, 'INS-16');
    });

    it('cada INS tiene id, titulo, slug, ruta, mensaje y fuente', () => {
      for (const page of INS_PAGES) {
        assert.ok(page.id, `${page.id} missing id`);
        assert.ok(page.titulo, `${page.id} missing titulo`);
        assert.ok(page.ruta, `${page.id} missing ruta`);
        assert.ok(page.mensaje, `${page.id} missing mensaje`);
        assert.ok(page.fuente, `${page.id} missing fuente`);
        assert.ok(['L0', 'TAX/F2', 'L1'].includes(page.fase), `${page.id} has invalid fase: ${page.fase}`);
      }
    });

    it('INS-01 es la página principal (slug vacío, ruta /nosotros/)', () => {
      const ins01 = INS_PAGES.find((p) => p.id === 'INS-01');
      assert.ok(ins01);
      assert.equal(ins01.slug, '');
      assert.equal(ins01.ruta, '/nosotros/');
    });

    it('INS-16 mapea a /contacto/', () => {
      const ins16 = INS_PAGES.find((p) => p.id === 'INS-16');
      assert.ok(ins16);
      assert.equal(ins16.ruta, '/contacto/');
    });

    it('insSubpages() excluye INS-01 (principal) e INS-16 (contacto)', () => {
      const subs = insSubpages();
      assert.ok(subs.length >= 13);
      assert.ok(!subs.find((p) => p.id === 'INS-01'));
      assert.ok(!subs.find((p) => p.id === 'INS-16'));
    });

    it('findInsBySlug() encuentra páginas por slug', () => {
      const origen = findInsBySlug('origen');
      assert.ok(origen);
      assert.equal(origen.id, 'INS-02');

      const filosofia = findInsBySlug('filosofia');
      assert.ok(filosofia);
      assert.equal(filosofia.id, 'INS-03');
    });

    it('findInsBySlug() retorna undefined para slug inexistente', () => {
      assert.equal(findInsBySlug('no-existe'), undefined);
    });

    it('todas las subpáginas tienen slugs únicos', () => {
      const subs = insSubpages();
      const slugs = subs.map((p) => p.slug);
      assert.equal(new Set(slugs).size, slugs.length);
    });

    it('rutas L0 vs L1 distinguen implementado de en preparación', () => {
      const l0 = INS_PAGES.filter((p) => p.fase === 'L0');
      const l1 = INS_PAGES.filter((p) => p.fase === 'L1');
      assert.ok(l0.length >= 10, 'L0 should have at least 10 pages');
      assert.ok(l1.length >= 4, 'L1 should have at least 4 pages');
    });
  });

  describe('KH-13.6.03: glosario GLO', () => {
    it('GLO_ENTRIES tiene 35 términos (GLO-01 a GLO-35)', () => {
      assert.equal(GLO_ENTRIES.length, 35);
      assert.equal(GLO_ENTRIES[0].id, 'GLO-01');
      assert.equal(GLO_ENTRIES[34].id, 'GLO-35');
    });

    it('cada GLO tiene id, termino, slug, definicion, fuente y relacion', () => {
      for (const entry of GLO_ENTRIES) {
        assert.ok(entry.id, `${entry.id} missing id`);
        assert.ok(entry.termino, `${entry.id} missing termino`);
        assert.ok(entry.slug, `${entry.id} missing slug`);
        assert.ok(entry.definicion, `${entry.id} missing definicion`);
        assert.ok(entry.fuente, `${entry.id} missing fuente`);
        assert.ok(entry.relacion, `${entry.id} missing relacion`);
      }
    });

    it('todos los slugs son únicos', () => {
      const slugs = GLO_ENTRIES.map((e) => e.slug);
      assert.equal(new Set(slugs).size, slugs.length);
    });

    it('findGloBySlug() encuentra términos por slug', () => {
      const recurso = findGloBySlug('recurso-conocimiento');
      assert.ok(recurso);
      assert.equal(recurso.id, 'GLO-01');
      assert.equal(recurso.termino, 'Recurso de conocimiento');
    });

    it('findGloBySlug() retorna undefined para slug inexistente', () => {
      assert.equal(findGloBySlug('no-existe'), undefined);
    });

    it('GLO-01 a GLO-15 son fase L0 (núcleo base)', () => {
      const l0 = GLO_ENTRIES.filter((e) => e.fase === 'L0');
      assert.equal(l0.length, 15);
    });

    it('GLO-16 a GLO-20 son fase TAX/F2', () => {
      const tax = GLO_ENTRIES.filter((e) => e.fase === 'TAX/F2');
      assert.equal(tax.length, 5);
    });

    it('GLO-21 a GLO-35 son fase L1 (ampliación)', () => {
      const l1 = GLO_ENTRIES.filter((e) => e.fase === 'L1');
      assert.equal(l1.length, 15);
    });

    it('términos clave están presentes: curso, guía, plantilla, licencia', () => {
      const curso = findGloBySlug('curso');
      assert.ok(curso);
      assert.equal(curso.id, 'GLO-17');

      const guia = findGloBySlug('guia');
      assert.ok(guia);
      assert.equal(guia.id, 'GLO-18');

      const plantilla = findGloBySlug('plantilla');
      assert.ok(plantilla);
      assert.equal(plantilla.id, 'GLO-19');

      const licencia = findGloBySlug('licencia');
      assert.ok(licencia);
      assert.equal(licencia.id, 'GLO-03');
    });
  });
});
