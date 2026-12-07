# Staging local de KH-11

Un solo proyecto Docker `kh11_staging` ejecuta Formación y Reservas con dos PostgreSQL y dos Redis de prueba. Los siete contenedores comparten un namespace `network_mode: none`; no usan redes, bases, volúmenes ni credenciales de producción. El acceso HTTP pasa por un proxy del host vinculado solo a `127.0.0.1` y requiere acceso local o túnel SSH. Wompi está deshabilitado y el correo se captura en un receptor sintético.

```bash
bash scripts/kh11-staging/staging.sh up
bash scripts/kh11-staging/staging.sh status
bash scripts/kh11-staging/staging.sh down
```

Formación: `http://127.0.0.1:4338`; Reservas: `http://127.0.0.1:4339`; Strapi de Formación (reenvío para la puerta KH-13): `http://127.0.0.1:4348`. En una conexión remota se deben reenviar los puertos mediante SSH. El usuario de operación sintético es `kh11-operador`; la contraseña generada está en `KH11_LAB_ADMIN_PASS` dentro de `/tmp/kh11-staging-<uid>/fixture.env`, archivo legible solo por su propietario. No compartir credenciales ni usar cuentas reales.

Las bases y los archivos de prueba se mantienen en memoria y **se pierden al detener o reiniciar** los contenedores. Las copias temporales de código y builds viven juntas en `/tmp/kh11-staging-<uid>`; `down` retira únicamente el proyecto identificado y ese directorio. El arranque reutiliza imágenes y dependencias instaladas, sin descargas; toma los archivos de trabajo de ambos checkouts en `main` y excluye `.env`, datos privados y uploads. Tras cambios de código, detener y volver a arrancar recompila el snapshot y reinicia los datos sintéticos.

El proxy impide conexiones del servidor a producción por el aislamiento de red y aplica CSP para restringir recursos del navegador. No sustituye una prueba completa de seguridad ni de Wompi Sandbox. El Strapi de Formación se reenvía en `4348` solo para que la puerta KH-13 lo sondee; ese reenvío publica el API de Strapi —y con él el administrador— únicamente en `127.0.0.1` del anfitrión, dentro del namespace `network_mode: none` del ancla, así que no hay que navegar el panel por él ni reenviarlo por SSH. Los dos diagnósticos TS18047 anteriores se corrigieron en el checkout; el próximo arranque exige que el tipado completo de Strapi pase sin excepciones. El staging en ejecución conserva el snapshot con el que se arrancó hasta que se reinicie.
