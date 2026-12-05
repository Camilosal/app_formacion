# 01 — Informe de reconciliación arquitectónica

**Estado:** índice de continuidad para KH-11.0-E, 2026-12-05. El informe rector completo permanece en [KH-11.0 v0.2.0](KH-11.0-Informe-reconciliacion-v0.2.0.md). Esa versión describe la auditoría bilateral estática de los commits `176b7f327b0906fd0a9d72d39b9876f53d987b95` y `663a82d453acd92f88fde7f4ae9ace4a480b5ad7`; no se le cambió la fecha, su contenido ni su carácter propuesto.

La [reconciliación del entorno efectivo](02-reconciliacion-entorno-efectivo.md) actualiza la evidencia, clasifica H-01–H-15 y contiene la matriz ADR–entorno. La [línea base](03-linea-base-regresion.md) separa pruebas nuevas, antecedentes y recorridos pendientes; el [gate](GATE-ENTRADA-KH11.md) fija decisiones y condiciones. La [adenda propuesta](04-propuesta-adenda-adr-009.md) recoge los cambios materiales sin aprobar ni reescribir el ADR.

La distinción entre código local, contenedor y base efectiva es esencial: el checkout de Formación avanzó tres commits, el de Reservas coincide con la auditoría, pero la identidad Git de las imágenes desplegadas no está demostrada. No se interpreta un hallazgo estático como incidente productivo. Los resultados de auditorías anteriores conservan únicamente su vigencia histórica.
