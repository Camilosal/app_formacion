export default {
  routes: [
    {
      method: 'POST',
      path: '/derechos-acompanamiento/otorgar',
      handler: 'api::derecho-acompanamiento.derecho-acompanamiento.otorgar',
    },
    {
      method: 'POST',
      path: '/derechos-acompanamiento/operar',
      handler: 'api::derecho-acompanamiento.derecho-acompanamiento.operar',
    },
  ],
};
