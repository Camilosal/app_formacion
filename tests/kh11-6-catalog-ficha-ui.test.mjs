import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  buildCatalogFacets,
  filterPublicResources,
  projectPublicResource,
} from '../src/lib/kh-catalog-core.mjs';
import {
  derivarOpcionesAdquisicion,
  estadoAdquisicionUi,
} from '../src/lib/ficha-derivaciones.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const readText = (rel) => readFileSync(join(appRoot, rel), 'utf8');

test('KH-11.6.01 descubrimiento por subtipo y ocultamiento de ofertas no elegibles', () => {
  const versionVigente = { estado: 'publicada', es_vigente: true, semver: '1.0.0' };
  const items = [
    projectPublicResource({
      recurso: {
        documentId: 'r_ac_1',
        slug: 'asesoria-suelos',
        titulo: 'Asesoría de suelos',
        tipo_recurso: 'acompanamiento',
        modalidad_entrega: 'sincronico',
        estado_editorial: 'publicado',
        licencia_tipo: 'institucional',
        acompanamiento_json: {
          subtipo: 'asesoria_tecnica',
          objetivos: ['Evaluar fertilidad'],
          metodologia: 'Revisión de análisis de suelo',
          limites: ['Sin análisis de laboratorio'],
          duracion_minutos: 60,
          formato_participacion: 'individual',
          modo_agendamiento: 'disponibilidad',
          responsable_curaduria: 'cur_1',
          politica_servicio: '24h',
          especialista_habilitado: { habilitado: true, especialista_id: 'e1', prestador_id: 'p1' },
          capacidad_operativa: { verificada: true, zona_horaria: 'America/Bogota', prestador_id: 'p1' },
        },
      },
      versionVigente,
      ofertas: [
        {
          codigo: 'OF-AC-1',
          titulo: 'Sesión individual',
          disponibilidad_comercial: 'disponible',
          version_scope: 'fixed_version',
          precio_cop: 150000,
        },
      ],
    }),
    projectPublicResource({
      recurso: {
        documentId: 'r_ac_2',
        slug: 'mentoria-cafe',
        titulo: 'Mentoría de café',
        tipo_recurso: 'acompanamiento',
        modalidad_entrega: 'sincronico',
        estado_editorial: 'publicado',
        licencia_tipo: 'institucional',
        acompanamiento_json: { subtipo: 'mentoria' },
      },
      versionVigente,
      ofertas: [
        {
          codigo: 'OF-AC-2',
          titulo: 'Mentoría pausada',
          disponibilidad_comercial: 'pausada',
          version_scope: 'fixed_version',
          precio_cop: 200000,
        },
      ],
    }),
  ];

  const facets = buildCatalogFacets(items);
  assert.equal(facets.subtiposAcompanamiento.find((s) => s.value === 'asesoria_tecnica')?.count, 1);
  assert.equal(facets.subtiposAcompanamiento.find((s) => s.value === 'mentoria')?.count, 1);

  const filtered = filterPublicResources(items, { tipo: 'acompanamiento', subtipo: 'asesoria_tecnica' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].slug, 'asesoria-suelos');
  // Venta apagada -> ninguna oferta aparece adquirible
  assert.equal(filtered[0].ofertas.every((o) => o.adquirible === false), true);
});

test('KH-11.6.02 y 03 opciones de adquisición, usuario con acceso previo y sesiones agotadas', () => {
  const recurso = {
    ofertas: [
      {
        codigo: 'OF-GUIA-BASE',
        titulo: 'Guía técnica base',
        adquirible: true,
        modoComercial: 'base',
        sesionesIncluidas: 0,
      },
      {
        codigo: 'OF-GUIA-INC',
        titulo: 'Guía + 2 sesiones incluidas',
        adquirible: true,
        modoComercial: 'incluido',
        sesionesIncluidas: 2,
      },
      {
        codigo: 'OF-ACOMP-ADIC',
        titulo: 'Revisión adicional 1:1',
        adquirible: true,
        modoComercial: 'adicional',
        sesionesIncluidas: 1,
        condicionesResumen: 'Válida por 60 días',
      },
      {
        codigo: 'OF-PAUSADA',
        titulo: 'Oferta pausada no elegible',
        adquirible: false,
        modoComercial: 'adicional',
        sesionesIncluidas: 1,
      },
    ],
  };

  const sinAcceso = derivarOpcionesAdquisicion(recurso, { hasAccess: false });
  assert.equal(sinAcceso.opcionesBase.length, 2);
  assert.equal(sinAcceso.opcionesAcompanamientoAdicional.length, 1);
  assert.equal(sinAcceso.bloquearRecompraContenido, false);

  const conAccesoYAgotado = derivarOpcionesAdquisicion(recurso, { hasAccess: true, derechosDisponibles: 0 });
  assert.equal(conAccesoYAgotado.bloquearRecompraContenido, true);
  assert.equal(conAccesoYAgotado.mostrarComplementosAcompanamiento, true);
  assert.equal(conAccesoYAgotado.sesionesAgotadas, true);
  assert.equal(conAccesoYAgotado.opcionesAcompanamientoAdicional[0].codigo, 'OF-ACOMP-ADIC');

  // El diálogo siempre envía offerCode y no precio desde el cliente
  const dialogSrc = readText('src/components/recurso/ResourceEnrollmentDialog.astro');
  assert.match(dialogSrc, /offerCode:\s*checkoutForm\.getAttribute\('data-offer-code'\)/);
  assert.doesNotMatch(dialogSrc, /precioCop\s*:/);
});

test('KH-11.6.04 estados UI comprensibles y accesibles en español', () => {
  for (const code of [
    'kh11_acompanamiento_sale_disabled',
    'kh11_checkout_disabled',
    'kh11_booking_disabled',
    'provider_slot_conflict',
    'insufficient_balance',
    'pending_reconciliation',
    'review_required',
    'payment_pending',
    'activated',
  ]) {
    const ui = estadoAdquisicionUi(code);
    assert.ok(ui.titulo.length > 0);
    assert.ok(ui.mensaje.length > 0);
    assert.ok(['status', 'alert'].includes(ui.role));
  }

  const panelSrc = readText('src/components/recurso/ResourceAccessPanel.astro');
  assert.match(panelSrc, /id="unavailable-notice"[^>]*role="status"/);
});
