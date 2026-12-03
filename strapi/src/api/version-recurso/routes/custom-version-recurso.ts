export default {
  routes: [
    {
      method: 'POST',
      path: '/versiones-recurso/promover-vigente',
      handler: 'api::version-recurso.version-recurso.promoverVigente',
    },
  ],
};
