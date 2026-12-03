import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

function readSchema(relPath) {
  return JSON.parse(readFileSync(join(appRoot, relPath), 'utf8'));
}

test('existen las 6 colecciones aditivas KH-02 con atributos, invariantes y metadatos D-PED-02 sin VAK', () => {
  const recurso = readSchema('strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json');
  const version = readSchema('strapi/src/api/version-recurso/content-types/version-recurso/schema.json');
  const activo = readSchema('strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json');
  const oferta = readSchema('strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json');
  const concesion = readSchema('strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json');
  const relacion = readSchema('strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json');

  assert.equal(recurso.collectionName, 'recursos_conocimiento');
  assert.ok(recurso.attributes.tipo_recurso.enum.includes('kit_tecnico'));
  assert.ok(recurso.attributes.momentos_necesidad);
  assert.ok(recurso.attributes.contextos_uso);
  assert.ok(recurso.attributes.objetivos_aplicacion_json);
  assert.ok(recurso.attributes.competencias_tags_json);
  assert.ok(recurso.attributes.modalidad_ayuda_inmediata);
  assert.equal(recurso.attributes.estilo_vak, undefined);
  assert.equal(recurso.attributes.programa_aprendizaje.relation, 'oneToOne');

  assert.equal(version.collectionName, 'versiones_recurso');
  assert.equal(version.attributes.es_vigente.default, false);
  assert.deepEqual(version.attributes.estado.enum, ['borrador', 'publicada', 'archivada']);

  assert.equal(activo.collectionName, 'activos_conocimiento');
  assert.equal(activo.attributes.asset_key.unique, true);
  assert.deepEqual(activo.attributes.storage_driver.enum, ['private_fs', 'external_url']);

  assert.equal(oferta.collectionName, 'ofertas_comerciales');
  assert.equal(oferta.attributes.disponibilidad_comercial.default, 'pausada');
  assert.deepEqual(oferta.attributes.version_scope.enum, ['fixed_version', 'minor_updates', 'all_versions', 'time_boxed']);

  // N:1 opcional AccessGrant -> matricula y unique en origin_dedup_key (AJ-02)
  assert.equal(concesion.collectionName, 'concesiones_acceso');
  assert.equal(concesion.attributes.origin_dedup_key.unique, true);
  assert.equal(concesion.attributes.origin_dedup_key.required, true);
  assert.equal(concesion.attributes.matricula.relation, 'manyToOne');
  assert.equal(concesion.attributes.matricula.target, 'api::matricula.matricula');
  assert.notEqual(concesion.attributes.matricula.required, true);

  assert.equal(relacion.collectionName, 'relaciones_recurso');
  assert.ok(relacion.attributes.tipo_relacion.enum.includes('derived_from'));
  assert.ok(relacion.attributes.tipo_relacion.enum.includes('requires'));
});

test('extensiones aditivas conservan campos legacy y añaden relaciones KH-02', () => {
  const concesion = readSchema('strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json');
  const estudiante = readSchema('strapi/src/api/estudiante/content-types/estudiante/schema.json');
  const matricula = readSchema('strapi/src/api/matricula/content-types/matricula/schema.json');
  const programa = readSchema('strapi/src/api/programa/content-types/programa/schema.json');
  const edicion = readSchema('strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json');
  const marca = readSchema('strapi/src/api/marca-origen/content-types/marca-origen/schema.json');
  const inbox = readSchema('strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json');
  const descargaCmp = readSchema('strapi/src/components/leccion/recurso-descargable.json');
  const entrega = readSchema('strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json');

  assert.equal(estudiante.attributes.subject_key.unique, true);
  assert.ok(estudiante.attributes.reservas_user_id);
  assert.equal(estudiante.attributes.concesiones.relation, 'oneToMany');
  assert.equal(matricula.attributes.concesiones.relation, 'oneToMany');
  assert.equal(programa.attributes.recurso_conocimiento.relation, 'oneToOne');
  assert.equal(edicion.attributes.recurso.relation, 'manyToOne');
  assert.deepEqual(edicion.attributes.tipo_evento.enum, ['taller', 'cohorte', 'evento', 'jornada', 'actividad']);
  assert.deepEqual(edicion.attributes.modalidad.enum, ['presencial', 'virtual', 'hibrido']);
  assert.equal(edicion.attributes.requiere_qr.default, true);
  assert.ok(edicion.attributes.agenda_sesiones_json);
  assert.ok(edicion.attributes.config_disponibilidad_json);
  assert.equal(edicion.attributes.concesiones.relation, 'oneToMany');

  assert.equal(concesion.attributes.edicion.relation, 'manyToOne');
  assert.equal(concesion.attributes.qr_token.unique, true);
  assert.ok(concesion.attributes.asistencia_confirmada_at);
  assert.ok(concesion.attributes.checkin_metadata_json);
  assert.equal(marca.attributes.recursos_conocimiento.relation, 'oneToMany');
  assert.equal(inbox.attributes.concesiones.relation, 'oneToMany');
  assert.ok(descargaCmp.attributes.activo_key);
  assert.deepEqual(entrega.attributes.privacidad.enum, [
    'privada_titular',
    'compartible_anonimizada',
    'publicable_autorizada',
  ]);
  assert.ok(entrega.attributes.rubrica_evaluacion_json);
  assert.ok(entrega.attributes.reflexion_metacognitiva);
  assert.ok(entrega.attributes.error_observado_emt);

  const certificado = readSchema('strapi/src/api/certificado/content-types/certificado/schema.json');
  assert.ok(certificado.attributes.horas_digitales_minutos);
  assert.ok(certificado.attributes.horas_practica_minutos);
  assert.ok(certificado.attributes.desglose_horas_json);
  assert.ok(certificado.attributes.competencias_validadas_json);
  assert.ok(certificado.attributes.nivel_rubrica_alcanzado);
  assert.ok(programa.attributes.minutos_practica_campo);

  // Extensiones KH-07: gobernanza editorial por marca y trazabilidad append-only
  const recurso = readSchema('strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json');
  const registroEditorial = readSchema('strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json');
  assert.ok(recurso.attributes.gobernanza_json);
  assert.equal(recurso.attributes.registros_editoriales.relation, 'oneToMany');
  assert.equal(recurso.attributes.registros_editoriales.target, 'api::registro-editorial.registro-editorial');
  assert.equal(registroEditorial.collectionName, 'registros_editoriales');
  assert.equal(registroEditorial.options.draftAndPublish, false);
  assert.equal(registroEditorial.attributes.event_key.unique, true);
  assert.equal(registroEditorial.attributes.recurso.relation, 'manyToOne');
  assert.ok(registroEditorial.attributes.accion.enum.includes('aprobacion_pedagogica'));
  assert.ok(registroEditorial.attributes.accion.enum.includes('cambio_madurez'));

  // Extensiones KH-08: proyectos personales, hitos privados, eventos xAPI-ready y portafolio revocable
  const proyecto = readSchema('strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json');
  const hito = readSchema('strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json');
  const eventoXapi = readSchema('strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json');

  assert.equal(proyecto.collectionName, 'proyectos_usuario');
  assert.equal(proyecto.options.draftAndPublish, false);
  assert.equal(proyecto.attributes.codigo.unique, true);
  assert.equal(proyecto.attributes.subject_key.required, true);
  assert.equal(proyecto.attributes.hitos.relation, 'oneToMany');
  assert.ok(proyecto.attributes.seguimiento_dias_json);
  assert.ok(proyecto.attributes.seguimiento_checks_json);

  assert.equal(hito.collectionName, 'hitos_proyecto');
  assert.equal(hito.options.draftAndPublish, false);
  assert.equal(hito.attributes.codigo.unique, true);
  assert.equal(hito.attributes.proyecto.relation, 'manyToOne');
  assert.ok(hito.attributes.app_origen.enum.includes('espacios_plus'));

  assert.equal(eventoXapi.collectionName, 'eventos_aprendizaje');
  assert.equal(eventoXapi.options.draftAndPublish, false);
  assert.equal(eventoXapi.attributes.event_id.unique, true);
  assert.ok(eventoXapi.attributes.verb.enum.includes('logged_error'));
  assert.ok(eventoXapi.attributes.verb.enum.includes('verified_field_check'));
  assert.ok(eventoXapi.attributes.verb.enum.includes('transferred_followup'));

  assert.ok(entrega.attributes.origen.enum.includes('espacios_plus'));
  assert.equal(entrega.attributes.proyecto.relation, 'manyToOne');
  assert.equal(entrega.attributes.hito.relation, 'manyToOne');
  assert.ok(entrega.attributes.consentimiento_publicacion_at);
  assert.ok(entrega.attributes.consentimiento_revocado_at);
  assert.ok(entrega.attributes.revisiones_pares_json);

  // Extensiones KH-09: red de aliados multi-marca, licencias institucionales, comunidad curada y Open Badges 3.0
  assert.deepEqual(marca.attributes.tipo_marca.enum, ['hub', 'aliado']);
  assert.ok(marca.attributes.reservas_aliado_id);
  assert.deepEqual(marca.attributes.estado_curaduria.enum, ['pendiente', 'activo', 'suspendido']);
  assert.deepEqual(marca.attributes.nivel_confianza.enum, ['curado', 'verificado_autonomo']);
  assert.equal(marca.attributes.productores.relation, 'oneToMany');

  const oferta = readSchema('strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json');
  assert.ok(oferta.attributes.reservas_aliado_id);
  assert.ok(oferta.attributes.comision_override_pct);

  assert.ok(registroEditorial.attributes.accion.enum.includes('cambio_confianza_aliado'));
  assert.ok(registroEditorial.attributes.accion.enum.includes('cambio_curaduria_marca'));
  assert.ok(registroEditorial.attributes.accion.enum.includes('moderacion_comunidad'));

  assert.ok(certificado.attributes.open_badge_json);
  assert.ok(certificado.attributes.open_badge_emitido_at);
  assert.equal(certificado.attributes.open_badge_version.default, '3.0');

  const perfilProd = readSchema('strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json');
  const licenciaInst = readSchema('strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json');
  const contribucion = readSchema('strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json');

  assert.equal(perfilProd.collectionName, 'perfiles_productores');
  assert.equal(perfilProd.options.draftAndPublish, false);
  assert.equal(perfilProd.attributes.codigo.unique, true);
  assert.equal(perfilProd.attributes.slug.unique, true);

  assert.equal(licenciaInst.collectionName, 'licencias_institucionales');
  assert.equal(licenciaInst.options.draftAndPublish, false);
  assert.equal(licenciaInst.attributes.codigo.unique, true);
  assert.equal(licenciaInst.attributes.codigo_redencion_hash.unique, true);

  assert.equal(contribucion.collectionName, 'contribuciones_comunidad');
  assert.equal(contribucion.options.draftAndPublish, false);
  assert.equal(contribucion.attributes.codigo.unique, true);
  assert.equal(contribucion.attributes.actor_subject_key.required, true);
  assert.deepEqual(contribucion.attributes.estado_moderacion.enum, ['pendiente', 'publicada', 'oculta', 'resuelta']);

  // Campos aditivos de conciliación Reservas y ruta atómica de versiones
  assert.ok(oferta.attributes.sincronizado_reservas_at);
  assert.deepEqual(oferta.attributes.sincronizado_reservas_estado.enum, ['pendiente', 'ok', 'error', 'omitida']);
  assert.ok(oferta.attributes.sincronizado_reservas_error);
  assert.ok(oferta.attributes.sincronizado_reservas_slug);
  assert.deepEqual(edicion.attributes.sincronizado_reservas_estado.enum, ['pendiente', 'ok', 'error', 'omitida']);
  assert.ok(edicion.attributes.sincronizado_reservas_error);
  const customVerRoute = readFileSync(join(appRoot, 'strapi/src/api/version-recurso/routes/custom-version-recurso.ts'), 'utf8');
  assert.match(customVerRoute, /promover-vigente/);
  assert.match(customVerRoute, /promoverVigente/);
  const strapiBootstrap = readFileSync(join(appRoot, 'strapi/src/index.ts'), 'utf8');
  assert.match(strapiBootstrap, /api::version-recurso\.version-recurso\.promoverVigente/);
});
