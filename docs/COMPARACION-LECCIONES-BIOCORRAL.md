# Comparación de las ocho lecciones iniciales de BioCorral

La Ruta Maestra contiene los ocho temas dentro de sus 14 módulos. Cada ficha inicial también tiene un programa y una lección independientes. El análisis se realizó sobre las versiones publicadas en Strapi el 4 de diciembre de 2026.

| Ficha inicial | Lección de la Ruta Maestra | Práctica conservada en la ficha inicial |
| --- | --- | --- |
| Manejo y bienestar | RM03.L01, Leer el espacio como lo usan los animales | Recorrido del alojamiento y revisión de bebederos y cama. |
| Nutrición y bodega | RM04.L02, Hacer un conteo y cuadrar bodega | Medición de ración, salida de bodega y cobertura. |
| Sanidad y bioseguridad | RM05.L01, Reconocer el cambio y describirlo | Señales tempranas, alertas sanitarias y tiempos de retiro. |
| Producción y calidad | RM06.L01, Registrar lo que realmente se produjo | Recolección o peso y comparación con curvas de análisis. |
| Gestión económica | RM09.L03, Leer el margen con nombre y apellido | Registro de egreso y revisión analítica por especie o lote. |
| Comercialización y red | RM10.L02, Calcular qué se puede ofrecer con seguridad | Registro de venta, comprador, precio y crédito. |
| Tecnología de campo | RM02.L03, Seguir trabajando cuando no hay señal | Escáner QR y revisión de pendientes de sincronización. |
| Sostenibilidad y mejora | RM11.L01, Dibujar por dónde se pierde un recurso | Registro de compostaje y destino de autoconsumo. |

Cada lección inicial contiene un bloque de campo en diez pasos, una lista de verificación y una referencia a BioCorral. Cada equivalente tiene contenido desarrollado, lista, evaluación, ficha imprimible y enlace a la aplicación. Los bloques iniciales contienen instrucciones y metadatos específicos que requieren incorporación o revisión editorial antes de eliminar los registros.

La consulta de concesiones y matrículas vinculadas a las ocho fichas devolvió cero. Los ocho bloques de campo se incorporaron a sus lecciones maestras y se conservaron en [los datos de siembra](../src/lib/biocorral-practicas-consolidadas.json). La migración retiró las ofertas y fichas, eliminó las ocho relaciones redundantes y liberó los slugs de las fichas antiguas. El catálogo público muestra una sola Ruta Maestra. El índice de búsqueda se actualizó y BioCorral envía las prácticas nuevas a la escuela.

Los metadatos originales indican que siete de las ocho prácticas tienen una revisión especializada pendiente. Se conservaron íntegros para su revisión editorial. La copia de seguridad anterior a la migración está en `backups/formacion-biocorral-consolidacion-20261204/formacion-pre.dump` en la raíz del servidor.
