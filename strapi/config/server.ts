type StrapiEnv = typeof import('@strapi/utils').env;

export default ({ env }: { env: StrapiEnv }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  app: { keys: env.array('APP_KEYS') },
  url: env('APP_URL', 'https://formacion.iwage.co'),
  proxy: true,
});
