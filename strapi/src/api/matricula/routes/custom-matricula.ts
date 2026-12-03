export default {
  routes: [
    {
      method: 'POST',
      path: '/matriculas/activar-desde-evento',
      handler: 'api::matricula.matricula.activarDesdeEvento',
    },
  ],
};
