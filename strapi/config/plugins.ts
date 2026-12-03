type StrapiEnv = typeof import('@strapi/utils').env;

export default ({ env }: { env: StrapiEnv }) => ({
  'users-permissions': {
    config: {
      jwtSecret: env('JWT_SECRET', 'formacion-jwt-secret-change-me'),
    },
  },
});
