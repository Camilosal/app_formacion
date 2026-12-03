export default {
  routes: [
    {
      method: 'POST',
      path: '/concesiones-acceso/procesar-evento',
      handler: 'api::concesion-acceso.concesion-acceso.procesarEvento',
    },
  ],
};
