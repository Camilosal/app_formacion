export default {
  routes: [
    {
      method: 'POST',
      path: '/revisiones-articulo/promover-vigente',
      handler: 'api::revision-articulo.revision-articulo.promoverVigenteArticulo',
    },
  ],
};
