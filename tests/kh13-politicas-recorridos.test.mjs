import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { POLITICAS, findPolitica, findPoliticaBySlug, politicasContractuales, politicasPorConcepto } from '../src/lib/kh13-politicas-framework.ts';
import { resolverAplicabilidad, verificarVigenciaPoliticas } from '../src/lib/kh13-aplicabilidad-resolver.ts';
import { TRATAMIENTOS, findTratamiento, tratamientosPorBaseLegal, tratamientosConMenores } from '../src/lib/kh13-tratamientos-datos.ts';
import { RECORRIDOS, findRecorrido, recorridosConAceptacion, recorridosConRetrato } from '../src/lib/kh13-recorridos-contractuales.ts';

describe('KH-13.4 — Framework de políticas', () => {
  describe('KH-13.4.01: mapa de políticas CF-01 a CF-12', () => {
    it('POLITICAS tiene 12 entradas (CF-01 a CF-12)', () => {
      assert.equal(POLITICAS.length, 12);
      assert.equal(POLITICAS[0].id, 'CF-01');
      assert.equal(POLITICAS[11].id, 'CF-12');
    });

    it('cada política tiene id, titulo, alcance, responsable, clasificación y slug', () => {
      for (const pol of POLITICAS) {
        assert.ok(pol.id, `${pol.id} missing id`);
        assert.ok(pol.titulo, `${pol.id} missing titulo`);
        assert.ok(pol.alcance, `${pol.id} missing alcance`);
        assert.ok(pol.responsablePropuesto, `${pol.id} missing responsable`);
        assert.ok(pol.slugPropuesto, `${pol.id} missing slug`);
        assert.ok(['informativa', 'contractual', 'mixta'].includes(pol.clasificacion), `${pol.id} invalid clasificacion`);
        assert.equal(pol.estado, 'autorizada', `${pol.id} should be autorizada (DIR approved 2026-12-08)`);
      }
    });

    it('cada política tiene al menos un concepto POL asociado', () => {
      for (const pol of POLITICAS) {
        assert.ok(pol.conceptosPol.length > 0, `${pol.id} has no POL concepts`);
      }
    });

    it('cada política tiene trazabilidad MCN', () => {
      for (const pol of POLITICAS) {
        assert.ok(pol.trazabilidadMCN.length > 0, `${pol.id} has no MCN traceability`);
      }
    });

    it('findPolitica() encuentra por id', () => {
      const cf02 = findPolitica('CF-02');
      assert.ok(cf02);
      assert.equal(cf02.titulo, 'Política de tratamiento de datos y aviso de privacidad');
    });

    it('findPoliticaBySlug() encuentra por slug', () => {
      const cf05 = findPoliticaBySlug('retracto-devoluciones');
      assert.ok(cf05);
      assert.equal(cf05.id, 'CF-05');
    });

    it('politicasContractuales() retorna contractuales y mixtas', () => {
      const contractuales = politicasContractuales();
      assert.ok(contractuales.length >= 4);
      for (const pol of contractuales) {
        assert.ok(
          pol.clasificacion === 'contractual' || pol.clasificacion === 'mixta',
          `${pol.id} should be contractual or mixta`
        );
      }
    });

    it('politicasPorConcepto() mapea POL a CF correctamente', () => {
      const pol25 = politicasPorConcepto('POL-25');
      assert.ok(pol25);
      assert.equal(pol25.id, 'CF-01');
    });
  });

  describe('KH-13.4.03: resolución de aplicabilidad', () => {
    it('modalidad individual activa CF-01 a CF-05', () => {
      const result = resolverAplicabilidad({
        modalidad: 'individual',
        fechaContratacion: '2026-12-08',
      });
      assert.ok(result.ok);
      assert.ok(result.politicasAplicables.includes('CF-01'));
      assert.ok(result.politicasAplicables.includes('CF-05'));
    });

    it('modalidad presencial activa CF-06 (acompañamiento)', () => {
      const result = resolverAplicabilidad({
        modalidad: 'presencial',
        fechaContratacion: '2026-12-08',
      });
      assert.ok(result.ok);
      assert.ok(result.politicasAplicables.includes('CF-06'));
    });

    it('modalidad paquete activa CF-12 (aliados)', () => {
      const result = resolverAplicabilidad({
        modalidad: 'paquete',
        fechaContratacion: '2026-12-08',
      });
      assert.ok(result.ok);
      assert.ok(result.politicasAplicables.includes('CF-12'));
    });

    it('modalidad gratuito NO activa CF-05 (retracto)', () => {
      const result = resolverAplicabilidad({
        modalidad: 'gratuito',
        fechaContratacion: '2026-12-08',
      });
      assert.ok(result.ok);
      assert.ok(!result.politicasAplicables.includes('CF-05'));
    });

    it('modalidad desconocida retorna error con ambigüedad', () => {
      const result = resolverAplicabilidad({
        modalidad: 'desconocida',
        fechaContratacion: '2026-12-08',
      });
      assert.ok(!result.ok);
      assert.equal(result.code, 'modalidad_desconocida');
      assert.ok(result.ambiguedad);
    });

    it('sin fecha de contratación retorna error', () => {
      const result = resolverAplicabilidad({
        modalidad: 'individual',
        fechaContratacion: '',
      });
      assert.ok(!result.ok);
      assert.equal(result.code, 'fecha_requerida');
    });

    it('contexto con evidencias activa CF-08 (portafolio)', () => {
      const result = resolverAplicabilidad({
        modalidad: 'individual',
        fechaContratacion: '2026-12-08',
        contextoAdicional: { evidencias: 'true' },
      });
      assert.ok(result.ok);
      assert.ok(result.politicasAplicables.includes('CF-08'));
    });
  });

  describe('KH-13.4.06: verificación de vigencia', () => {
    it('políticas sin cambios no requieren reaceptación', () => {
      const snapshot = [{ id: 'CF-01', numero: 1, digest: 'abc123' }];
      const vigentes = [{ id: 'CF-01', numero: 1, digest: 'abc123' }];
      const result = verificarVigenciaPoliticas(snapshot, vigentes);
      assert.ok(result.ok);
      assert.ok(!result.reaceptacionRequerida);
    });

    it('política con digest diferente requiere reaceptación', () => {
      const snapshot = [{ id: 'CF-01', numero: 1, digest: 'abc123' }];
      const vigentes = [{ id: 'CF-01', numero: 2, digest: 'def456' }];
      const result = verificarVigenciaPoliticas(snapshot, vigentes);
      assert.ok(result.ok);
      assert.ok(result.reaceptacionRequerida);
      assert.deepEqual(result.politicasCambiadas, ['CF-01']);
    });

    it('política retirada retorna error', () => {
      const snapshot = [{ id: 'CF-01', numero: 1, digest: 'abc123' }];
      const vigentes = [];
      const result = verificarVigenciaPoliticas(snapshot, vigentes);
      assert.ok(!result.ok);
      assert.equal(result.code, 'politica_retirada');
    });
  });
});

describe('KH-13.5 — Recorridos contractuales y tratamientos', () => {
  describe('KH-13.5.01: mapa de recorridos', () => {
    it('RECORRIDOS tiene 6 recorridos', () => {
      assert.equal(RECORRIDOS.length, 6);
    });

    it('cada recorrido tiene id, endpoint, entradas, salidas y casos negativos', () => {
      for (const rec of RECORRIDOS) {
        assert.ok(rec.id);
        assert.ok(rec.endpoint);
        assert.ok(rec.entradas.length > 0);
        assert.ok(rec.salidas.length > 0);
        assert.ok(rec.casosNegativos.length > 0);
      }
    });

    it('recorridosConAceptacion() retorna los que exigen aceptación', () => {
      const conAcept = recorridosConAceptacion();
      assert.ok(conAcept.length >= 4);
      for (const rec of conAcept) {
        assert.ok(rec.exigeAceptacion);
      }
    });

    it('recorridosConRetrato() retorna los que exigen retracto', () => {
      const conRetrato = recorridosConRetrato();
      assert.ok(conRetrato.length >= 2);
      for (const rec of conRetrato) {
        assert.ok(rec.exigeRetrato);
      }
    });

    it('acceso_existente NO exige nueva aceptación por defecto', () => {
      const acceso = findRecorrido('acceso_existente');
      assert.ok(acceso);
      assert.ok(!acceso.exigeAceptacion);
    });

    it('checkout_individual exige aceptación y retracto', () => {
      const checkout = findRecorrido('checkout_individual');
      assert.ok(checkout);
      assert.ok(checkout.exigeAceptacion);
      assert.ok(checkout.exigeRetrato);
    });
  });

  describe('KH-13.5.06: inventario de tratamientos', () => {
    it('TRATAMIENTOS tiene al menos 6 tratamientos', () => {
      assert.ok(TRATAMIENTOS.length >= 6);
    });

    it('cada tratamiento tiene id, nombre, finalidad, base legal y categorías', () => {
      for (const trt of TRATAMIENTOS) {
        assert.ok(trt.id);
        assert.ok(trt.nombre);
        assert.ok(trt.finalidad);
        assert.ok(['consentimiento', 'contrato', 'obligacion_legal', 'interes_legitimo'].includes(trt.baseLegal));
        assert.ok(trt.categoriasDato.length > 0);
        assert.ok(trt.proveedores.length > 0);
      }
    });

    it('cada tratamiento tiene mecanismo de supresión', () => {
      for (const trt of TRATAMIENTOS) {
        assert.ok(trt.mecanismoSupresion, `${trt.id} missing supresion mechanism`);
      }
    });

    it('tratamientosPorBaseLegal() filtra correctamente', () => {
      const consentimiento = tratamientosPorBaseLegal('consentimiento');
      assert.ok(consentimiento.length >= 1);
      for (const trt of consentimiento) {
        assert.equal(trt.baseLegal, 'consentimiento');
      }
    });

    it('tratamientosConMenores() identifica tratamientos con menores', () => {
      const menores = tratamientosConMenores();
      for (const trt of menores) {
        assert.ok(trt.incluyeMenores);
      }
    });

    it('findTratamiento() encuentra por id', () => {
      const trt02 = findTratamiento('TRT-02');
      assert.ok(trt02);
      assert.equal(trt02.nombre, 'Procesamiento de pagos');
    });
  });
});
