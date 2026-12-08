import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  POLITICAS, politicasContractuales, politicasPublicadas, findPoliticaBySlug,
} from '../src/lib/kh13-politicas-framework.ts';
import {
  validarAceptacionInput, construirRegistroAceptacion,
  finalidadBloqueaCheckout, esFinalidadOpcional, esFinalidadNecesaria,
} from '../src/lib/kh13-aceptaciones-core.ts';
import { findRecorrido } from '../src/lib/kh13-recorridos-contractuales.ts';
import { resolverAplicabilidad } from '../src/lib/kh13-aplicabilidad-resolver.ts';

describe('KH-13.4 · Cierre del Centro de Confianza', () => {
  it('las 12 políticas tienen contenido autorizado', () => {
    assert.equal(POLITICAS.length, 12);
    for (const pol of POLITICAS) {
      assert.ok(pol.contenido.length > 50, `${pol.id} debe tener contenido sustancial`);
      assert.equal(pol.estado, 'autorizada', `${pol.id} debe estar autorizada`);
      assert.ok(pol.version, `${pol.id} debe tener versión`);
      assert.ok(pol.autorizadaEn, `${pol.id} debe tener fecha de autorización`);
    }
  });

  it('las políticas cubren todos los conceptos POL-01 a POL-25', () => {
    const todosPol = POLITICAS.flatMap((p) => p.conceptosPol);
    for (let i = 1; i <= 25; i++) {
      const polId = `POL-${String(i).padStart(2, '0')}`;
      assert.ok(todosPol.includes(polId), `${polId} debe estar referenciado en al menos una política`);
    }
  });

  it('las políticas contractuales y mixtas son identificables', () => {
    const contractuales = politicasContractuales();
    assert.ok(contractuales.length > 0, 'debe haber políticas contractuales');
    assert.ok(contractuales.length < POLITICAS.length, 'no todas deben ser contractuales');
    for (const p of contractuales) {
      assert.ok(
        p.clasificacion === 'contractual' || p.clasificacion === 'mixta',
        `${p.id} debe ser contractual o mixta`,
      );
    }
  });

  it('cada política tiene trazabilidad MCN', () => {
    for (const pol of POLITICAS) {
      assert.ok(pol.trazabilidadMCN.length > 0, `${pol.id} debe tener al menos un control MCN`);
      for (const mcn of pol.trazabilidadMCN) {
        assert.match(mcn, /^MCN-/, `${mcn} en ${pol.id} debe seguir formato MCN-*`);
      }
    }
  });

  it('findPoliticaBySlug resuelve correctamente', () => {
    const pol = findPoliticaBySlug('privacidad-y-datos-personales');
    assert.ok(pol, 'debe encontrar CF-02 por slug');
    assert.equal(pol.id, 'CF-02');
  });

  it('politicasPublicadas retorna solo autorizadas y publicadas', () => {
    const publicadas = politicasPublicadas();
    assert.equal(publicadas.length, 12, 'todas las políticas están autorizadas');
    for (const p of publicadas) {
      assert.ok(p.estado === 'autorizada' || p.estado === 'publicada');
    }
  });

  it('las páginas de confianza leen del framework', async () => {
    const fs = await import('node:fs');
    const index = fs.readFileSync('src/pages/confianza/index.astro', 'utf8');
    assert.match(index, /politicasPublicadas/, 'el índice debe usar politicasPublicadas()');
    assert.match(index, /politicas\.map/, 'debe iterar sobre las políticas');

    const slug = fs.readFileSync('src/pages/confianza/[slug].astro', 'utf8');
    assert.match(slug, /findPoliticaBySlug/, 'el detalle debe usar findPoliticaBySlug()');
    assert.match(slug, /politica\.contenido/, 'debe renderizar el contenido');
  });
});

describe('KH-13.5 · Cierre de aceptaciones y contrato comercial', () => {
  it('el registro de aceptaciones valida campos obligatorios', () => {
    assert.equal(validarAceptacionInput({}).ok, false);
    assert.equal(
      validarAceptacionInput({
        sujetoId: '', snapshotId: 's1', documentoRef: 'd', versionRef: 'v',
        finalidad: 'contratacion_individual', politicasAceptadas: ['CF-04'],
      }).ok,
      false,
      'sujetoId vacío debe fallar',
    );
    assert.equal(
      validarAceptacionInput({
        sujetoId: 'u1', snapshotId: '', documentoRef: 'd', versionRef: 'v',
        finalidad: 'contratacion_individual', politicasAceptadas: ['CF-04'],
      }).ok,
      false,
      'snapshotId vacío debe fallar (idempotencia)',
    );
    assert.equal(
      validarAceptacionInput({
        sujetoId: 'u1', snapshotId: 's1', documentoRef: 'd', versionRef: 'v',
        finalidad: 'contratacion_individual', politicasAceptadas: [],
      }).ok,
      false,
      'politicasAceptadas vacío debe fallar',
    );
  });

  it('el registro de aceptaciones rechaza finalidad inválida', () => {
    const result = validarAceptacionInput({
      sujetoId: 'u1', snapshotId: 's1', documentoRef: 'd', versionRef: 'v',
      finalidad: 'invalida', politicasAceptadas: ['CF-04'],
    });
    assert.equal(result.ok, false);
  });

  it('construirRegistroAceptacion produce registro con integrity hash', () => {
    const reg = construirRegistroAceptacion({
      sujetoId: 'user-123',
      sujetoTipo: 'usuario',
      snapshotId: 'snap-abc',
      documentoRef: 'politicas_ref',
      versionRef: 'kh11.quote.v1',
      digest: 'kh13.digest.v1:abcd1234',
      finalidad: 'contratacion_individual',
      canal: 'web',
      politicasAceptadas: ['CF-04', 'CF-02'],
    });
    assert.ok(reg.id.startsWith('acept-'), 'id debe tener prefijo acept-');
    assert.equal(reg.sujetoId, 'user-123');
    assert.equal(reg.finalidad, 'contratacion_individual');
    assert.match(reg.integrityHash, /^kh13\.acept\.v1:[0-9a-f]{64}$/, 'hash debe ser kh13.acept.v1');
    assert.ok(reg.aceptadoEn, 'debe tener timestamp');
  });

  it('cada aceptación produce id único y hash válido independientemente del timing', () => {
    const input = {
      sujetoId: 'u1', sujetoTipo: 'usuario', snapshotId: 's1',
      documentoRef: 'd', versionRef: 'v', digest: null,
      finalidad: 'contratacion_individual', canal: 'web',
      politicasAceptadas: ['CF-04'],
    };
    const r1 = construirRegistroAceptacion(input);
    const r2 = construirRegistroAceptacion(input);
    assert.notEqual(r1.id, r2.id, 'los ids deben ser distintos (UUID)');
    assert.match(r1.integrityHash, /^kh13\.acept\.v1:[0-9a-f]{64}$/, 'r1 hash válido');
    assert.match(r2.integrityHash, /^kh13\.acept\.v1:[0-9a-f]{64}$/, 'r2 hash válido');
    assert.ok(r1.aceptadoEn, 'r1 tiene timestamp');
    assert.ok(r2.aceptadoEn, 'r2 tiene timestamp');
  });

  it('las finalidades opcionales no bloquean el checkout', () => {
    assert.equal(esFinalidadOpcional('publicacion_portafolio'), true);
    assert.equal(esFinalidadOpcional('comunicaciones_comerciales'), true);
    assert.equal(esFinalidadOpcional('cookies_analiticas'), true);
    assert.equal(esFinalidadNecesaria('contratacion_individual'), true);
    assert.equal(esFinalidadNecesaria('contratacion_paquete'), true);
    assert.equal(finalidadBloqueaCheckout('publicacion_portafolio'), false, 'portafolio no debe bloquear checkout');
    assert.equal(finalidadBloqueaCheckout('contratacion_individual'), true, 'contratación debe bloquear checkout');
  });

  it('el mapa de recorridos contractuales existe y tiene 6 recorridos', () => {
    const ids = ['checkout_individual', 'checkout_paquete', 'reserva_presencial', 'acceso_gratuito', 'acceso_existente', 'tienda_externa'];
    for (const id of ids) {
      const r = findRecorrido(id);
      assert.ok(r, `${id} debe existir`);
      assert.ok(r.endpoint, `${id} debe tener endpoint`);
      assert.ok(Array.isArray(r.politicasBase), `${id} debe tener politicasBase`);
    }
  });

  it('el inventario de tratamientos tiene 6 tratamientos', async () => {
    const fs = await import('node:fs');
    const content = fs.readFileSync('src/lib/kh13-tratamientos-datos.ts', 'utf8');
    for (let i = 1; i <= 6; i++) {
      const id = `TRT-${String(i).padStart(2, '0')}`;
      assert.ok(content.includes(id), `${id} debe estar definido`);
    }
  });

  it('el resolvedor de aplicabilidad falla cerrado con modalidad desconocida', () => {
    const result = resolverAplicabilidad({
      modalidad: 'desconocida',
      fechaContratacion: '2026-12-08',
    });
    assert.equal(result.ok, false, 'debe fallar con modalidad desconocida');
  });
});
