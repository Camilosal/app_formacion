# BioCorral en Formación

BioCorral es el nombre de la marca, la aplicación de campo y la escuela conectada al portal de Formación. Usar **BioCorral** en fichas, pantallas, comunicaciones, títulos y nueva documentación. **Granja Iwagé** identifica la granja y su oferta propia.

## Nombres para integraciones nuevas

| Uso | Nombre vigente |
| --- | --- |
| Ficha de la escuela | `/p/escuela-operacion-biocorral` |
| Datos de la escuela | `/api/public/recursos/escuela-operacion-biocorral` y `/api/public/programas/escuela-operacion-biocorral` |
| Estación y QR nuevos | `/r/escuela-operacion-biocorral` y `/go/escuela-operacion-biocorral` |
| Catálogo de rutas de campo | `/api/public/biocorral/catalogo` |
| Inicio de sesión desde BioCorral | `/auth/sso` con `source=biocorral` y `biocorralUserId` en el mensaje firmado |
| Evento de práctica | `POST /api/integrations/ecosistema/practice-event`, `origen=biocorral` y `cliente.biocorralUserId` |
| Compromiso y evidencia | `POST /api/integrations/ecosistema/biocorral-commitment`. Firmar exactamente la ruta solicitada, incluidos sus parámetros de consulta. |
| Configuración de Formación | `FORMACION_BIOCORRAL_SSO_SECRET`, `BIOCORRAL_PROJECT_HMAC_SECRET` y `BIOCORRAL_INCLUDED_SLUGS` |

## Compatibilidad y actualización de contenido

La escuela conserva su identificador de Strapi y las URL ya distribuidas. Los contratos anteriores siguen resolviendo las mismas identidades, matrículas, concesiones, eventos y QR. En el repositorio, nombres como `app_gallinero`, `app_iwagranja`, `iwagranja_user_id` o `suscripcion_iwagranja` designan un directorio, una clave persistida o un valor de compatibilidad. La API de catálogo BioCorral publica `formacionProgramHref` para el enlace de marca y conserva `formacionProgramSlug` como identificador.

La plantilla `.env.example` usa los nombres nuevos. Durante la transición, Formación acepta las variables anteriores como respaldo. Copiar los mismos valores en el gestor de configuración de cada entorno antes de cambiar los nombres en los emisores. `BIOCORRAL_INCLUDED_SLUGS` admite el slug de marca para la escuela y los identificadores originales de Strapi para los demás recursos.

La actualización de datos existente se realiza con el [script transaccional de marca](../scripts/renombrar-marca-biocorral.sql). Aplicarlo primero a una copia de staging con el esquema de Formación. Verificar en catálogo y aula el nombre de la marca y el título de la escuela. Después de aplicarlo en producción, invalidar la caché de catálogo y regenerar el índice de búsqueda para retirar las etiquetas anteriores. Verificar acceso desde un enlace anterior y uno de BioCorral con la misma cuenta.
