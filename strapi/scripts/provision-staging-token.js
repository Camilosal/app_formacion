/**
 * provision-staging-token.js
 *
 * Provisiona o rota un API Token granular (type: 'custom', con expiración explícita)
 * para el BFF de staging (formacion_staging_app), reemplazando tokens full-access.
 *
 * Uso dentro del contenedor Strapi:
 *   node /app/scripts/provision-staging-token.js
 */
'use strict';

const { createStrapi } = require('@strapi/strapi');

const TOKEN_NAME = process.env.TOKEN_NAME || 'formacion-staging-bff-granular';
const TOKEN_DESCRIPTION =
  process.env.TOKEN_DESCRIPTION || 'Token granular KH-01.5 con expiración 90d para formacion_staging_app';
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

const REQUIRED_ACTIONS = [
  'api::marca-origen.marca-origen.find',
  'api::marca-origen.marca-origen.findOne',
  'api::marca-origen.marca-origen.create',
  'api::marca-origen.marca-origen.update',

  'api::programa.programa.find',
  'api::programa.programa.findOne',
  'api::programa.programa.create',
  'api::programa.programa.update',
  'api::programa.programa.delete',

  'api::modulo.modulo.find',
  'api::modulo.modulo.findOne',
  'api::modulo.modulo.create',
  'api::modulo.modulo.update',
  'api::modulo.modulo.delete',

  'api::leccion.leccion.find',
  'api::leccion.leccion.findOne',
  'api::leccion.leccion.create',
  'api::leccion.leccion.update',
  'api::leccion.leccion.delete',

  'api::edicion-cohorte.edicion-cohorte.find',
  'api::edicion-cohorte.edicion-cohorte.findOne',
  'api::edicion-cohorte.edicion-cohorte.create',
  'api::edicion-cohorte.edicion-cohorte.update',
  'api::edicion-cohorte.edicion-cohorte.delete',

  'api::estudiante.estudiante.find',
  'api::estudiante.estudiante.findOne',
  'api::estudiante.estudiante.create',
  'api::estudiante.estudiante.update',

  'api::matricula.matricula.find',
  'api::matricula.matricula.findOne',
  'api::matricula.matricula.create',
  'api::matricula.matricula.update',
  'api::matricula.matricula.activarDesdeEvento',

  'api::progreso-leccion.progreso-leccion.find',
  'api::progreso-leccion.progreso-leccion.findOne',
  'api::progreso-leccion.progreso-leccion.create',
  'api::progreso-leccion.progreso-leccion.update',

  'api::entrega-practica.entrega-practica.find',
  'api::entrega-practica.entrega-practica.findOne',
  'api::entrega-practica.entrega-practica.create',
  'api::entrega-practica.entrega-practica.update',

  'api::certificado.certificado.find',
  'api::certificado.certificado.findOne',
  'api::certificado.certificado.create',
  'api::certificado.certificado.update',

  'api::evento-inbox.evento-inbox.find',
  'api::evento-inbox.evento-inbox.findOne',
  'api::evento-inbox.evento-inbox.create',
  'api::evento-inbox.evento-inbox.update',

  // Seis colecciones aditivas KH-02
  'api::recurso-conocimiento.recurso-conocimiento.find',
  'api::recurso-conocimiento.recurso-conocimiento.findOne',
  'api::recurso-conocimiento.recurso-conocimiento.create',
  'api::recurso-conocimiento.recurso-conocimiento.update',
  'api::recurso-conocimiento.recurso-conocimiento.delete',

  'api::version-recurso.version-recurso.find',
  'api::version-recurso.version-recurso.findOne',
  'api::version-recurso.version-recurso.create',
  'api::version-recurso.version-recurso.update',
  'api::version-recurso.version-recurso.delete',

  'api::activo-conocimiento.activo-conocimiento.find',
  'api::activo-conocimiento.activo-conocimiento.findOne',
  'api::activo-conocimiento.activo-conocimiento.create',
  'api::activo-conocimiento.activo-conocimiento.update',
  'api::activo-conocimiento.activo-conocimiento.delete',

  'api::oferta-comercial.oferta-comercial.find',
  'api::oferta-comercial.oferta-comercial.findOne',
  'api::oferta-comercial.oferta-comercial.create',
  'api::oferta-comercial.oferta-comercial.update',
  'api::oferta-comercial.oferta-comercial.delete',

  'api::concesion-acceso.concesion-acceso.find',
  'api::concesion-acceso.concesion-acceso.findOne',
  'api::concesion-acceso.concesion-acceso.create',
  'api::concesion-acceso.concesion-acceso.update',
  'api::concesion-acceso.concesion-acceso.delete',
  'api::concesion-acceso.concesion-acceso.procesarEvento',

  'api::relacion-recurso.relacion-recurso.find',
  'api::relacion-recurso.relacion-recurso.findOne',
  'api::relacion-recurso.relacion-recurso.create',
  'api::relacion-recurso.relacion-recurso.update',
  'api::relacion-recurso.relacion-recurso.delete',

  // Colecciones y favoritos privados KH-04.5
  'api::coleccion-usuario.coleccion-usuario.find',
  'api::coleccion-usuario.coleccion-usuario.findOne',
  'api::coleccion-usuario.coleccion-usuario.create',
  'api::coleccion-usuario.coleccion-usuario.update',
  'api::coleccion-usuario.coleccion-usuario.delete',

  // Bitácora append-only de gobernanza editorial KH-07 (sin update/delete por principio mínimo de privilegio)
  'api::registro-editorial.registro-editorial.find',
  'api::registro-editorial.registro-editorial.findOne',
  'api::registro-editorial.registro-editorial.create',

  // Laboratorio, proyectos personales, hitos y trazabilidad xAPI-ready KH-08
  'api::proyecto-usuario.proyecto-usuario.find',
  'api::proyecto-usuario.proyecto-usuario.findOne',
  'api::proyecto-usuario.proyecto-usuario.create',
  'api::proyecto-usuario.proyecto-usuario.update',
  'api::proyecto-usuario.proyecto-usuario.delete',

  'api::hito-proyecto.hito-proyecto.find',
  'api::hito-proyecto.hito-proyecto.findOne',
  'api::hito-proyecto.hito-proyecto.create',
  'api::hito-proyecto.hito-proyecto.update',
  'api::hito-proyecto.hito-proyecto.delete',

  // Trazabilidad interna xAPI-ready append-only KH-08.2 (sin update/delete)
  'api::evento-aprendizaje.evento-aprendizaje.find',
  'api::evento-aprendizaje.evento-aprendizaje.findOne',
  'api::evento-aprendizaje.evento-aprendizaje.create',

  // Red de aliados, licencias institucionales y comunidad curada KH-09 (sin delete destructivo)
  'api::perfil-productor.perfil-productor.find',
  'api::perfil-productor.perfil-productor.findOne',
  'api::perfil-productor.perfil-productor.create',
  'api::perfil-productor.perfil-productor.update',

  'api::licencia-institucional.licencia-institucional.find',
  'api::licencia-institucional.licencia-institucional.findOne',
  'api::licencia-institucional.licencia-institucional.create',
  'api::licencia-institucional.licencia-institucional.update',

  'api::contribucion-comunidad.contribucion-comunidad.find',
  'api::contribucion-comunidad.contribucion-comunidad.findOne',
  'api::contribucion-comunidad.contribucion-comunidad.create',
  'api::contribucion-comunidad.contribucion-comunidad.update',

  // Solo carga/lectura de imágenes públicas para portadas/bloques visuales (KH-01.2 prohíbe subir descargables/evidencias aquí)
  'plugin::upload.content-api.upload',
  'plugin::upload.content-api.find',
  'plugin::upload.content-api.findOne',
];

(async () => {
  const strapi = await createStrapi({ distDir: './dist' }).load();
  try {
    const tokenService = strapi.service('admin::api-token') || strapi.admin?.services?.token;
    if (!tokenService) {
      throw new Error('No se pudo resolver el servicio admin::api-token en Strapi');
    }

    const availableKeys = new Set(strapi.contentAPI.permissions.providers.action.keys());
    const validPermissions = REQUIRED_ACTIONS.filter((action) => availableKeys.has(action));
    const missingPermissions = REQUIRED_ACTIONS.filter((action) => !availableKeys.has(action));
    if (missingPermissions.length > 0) {
      throw new Error(`Permisos no registrados en Strapi contentAPI: ${missingPermissions.join(', ')}`);
    }

    // Revocar versiones anteriores del token granular o tokens full-access heredados en staging
    const existingTokens = await strapi.db.query('admin::api-token').findMany({});
    for (const tok of existingTokens) {
      if (tok.name === TOKEN_NAME || tok.type === 'full-access') {
        await tokenService.revoke(tok.id);
      }
    }

    const created = await tokenService.create({
      name: TOKEN_NAME,
      description: TOKEN_DESCRIPTION,
      kind: 'content-api',
      type: 'custom',
      lifespan: NINETY_DAYS_MS,
      permissions: validPermissions,
    });

    if (!created?.accessKey) {
      throw new Error('Strapi no devolvió accessKey al crear el token granular');
    }

    console.log(
      JSON.stringify({
        ok: true,
        id: created.id,
        name: created.name,
        type: created.type,
        kind: created.kind,
        lifespan: created.lifespan,
        expiresAt: created.expiresAt,
        permissionsCount: Array.isArray(created.permissions) ? created.permissions.length : validPermissions.length,
      }),
    );
    console.log(`TOKEN_GENERADO:${created.accessKey}`);
    await strapi.destroy();
    process.exit(0);
  } catch (err) {
    console.error('ERROR_PROVISION_TOKEN:', err?.message || err);
    try {
      await strapi.destroy();
    } catch {}
    process.exit(1);
  }
})();
