---
id: CF-11
familia: confianza
titulo: Seguridad, IA e interoperabilidad
slug: confianza/seguridad-ia
audiencias: [visitante, beneficiario]
tipo_documental: politica
lote: B
prioridad: P0
estado: borrador
version_contenido: 0.1.0
---

# Seguridad, IA e interoperabilidad

**Última actualización:** 8 de diciembre de 2026

**Versión:** 0.1.0

## 1. Operador

**Estrategias Orion** — NIT 830109907-6

## 2. Seguridad del portal

El operador implementa medidas técnicas, humanas y administrativas para proteger el portal y los datos de los usuarios:

- **Infraestructura:** alojada en Oracle Cloud con protección de red mediante Cloudflare.
- **Autenticación:** contraseñas almacenadas de forma segura (hash). No se almacenan en texto plano.
- **Comunicación:** el portal utiliza HTTPS para todas las conexiones.
- **Pagos:** procesados por Wompi (PCI-DSS). El portal no almacena datos completos de tarjetas.
- **Acceso por rol:** los usuarios solo acceden a los recursos y funcionalidades que les corresponden.

**Ningún sistema es completamente seguro.** El operador no puede garantizar la seguridad absoluta. Si identificas una vulnerabilidad, repórtala responsablemente (ver §6).

## 3. Inteligencia artificial

### Estado actual

- **No se utilizan modelos de IA** para generar contenido editorial publicado.
- **No se toman decisiones automatizadas** sobre usuarios basadas en IA.
- **No se entrenan modelos** con datos de expedientes de acompañamiento ni datos personales de usuarios.

### Regla

Si en el futuro se adopta IA (generación de contenido, recomendaciones, análisis de datos):

1. Se registrará el sistema y el proveedor.
2. Se evaluará el impacto proporcional al uso.
3. Se aislará el RAG (búsqueda semántica) de datos personales y expedientes privados.
4. Se documentará como acto separado con aprobación de Dirección.

### Asistente IA futuro

Si se habilita un asistente IA para consultas de usuarios:

- Se limitará a artículos y políticas vigentes aprobados.
- Citará las fuentes consultadas.
- Se abstendrá de resolver derechos de consumidores ni consultar expedientes privados.
- Escalará a atención humana cuando no pueda responder con fundamento.

## 4. Interoperabilidad

El portal puede integrarse con servicios de terceros para funcionalidades específicas:

| Servicio | Finalidad | Datos compartidos |
|---|---|---|
| **Wompi** | Pagos | Datos de la transacción (monto, referencia). No datos de tarjeta. |
| **Jitsi Meet** | Videoconferencias | Enlace de sala opaca. Sin PII en la URL. |
| **Zoho** | Correo corporativo | Comunicaciones operativas. |
| **Oracle Cloud** | Infraestructura | Datos alojados según la política de tratamiento. |
| **Cloudflare** | CDN y protección | Tráfico web. |

Cada integración:

- Tiene una finalidad específica y documentada.
- Comparte únicamente los datos necesarios para esa finalidad.
- Se rige por la [Política de tratamiento de datos](/confianza/tratamiento-datos/) (CF-02).

### Iwagé Conecta

Actualmente **no existe integración** entre el portal e Iwagé Conecta. No se comparten datos entre las aplicaciones. Cualquier integración futura requerirá un acta específica que documente flujos, finalidades y scopes (DN-14).

## 5. Proveedores y transferencia internacional

Algunos proveedores pueden almacenar o procesar datos fuera de Colombia. El operador verifica que existan garantías contractuales conforme a la Ley 1581 de 2012.

Consulta la [Política de tratamiento de datos](/confianza/tratamiento-datos/) (CF-02) para el listado actualizado de proveedores.

## 6. Reporte responsable de vulnerabilidades

Si identificas una vulnerabilidad de seguridad en el portal:

1. Escribe a [info@iwage.co](mailto:info@iwage.co) con el asunto **«Seguridad — Reporte de vulnerabilidad»**.
2. Describe la vulnerabilidad con suficiente detalle para reproducirla.
3. No explotes la vulnerabilidad más allá de lo necesario para demostrarla.
4. No accedas a datos de otros usuarios.
5. No publiques la vulnerabilidad antes de que el operador haya tenido oportunidad de resolverla.

El operador se compromete a:

- Acknowledge el reporte en 5 días hábiles.
- Evaluar y resolver según la severidad.
- No tomar acciones legales contra quien reporte de buena fe.

## 7. Prohibiciones

- No exponer secretos, credenciales o configuraciones internas del portal.
- No realizar ataques de fuerza bruta, inyección ni escaneo no autorizado.
- No intentar acceder a áreas restringidas o datos de otros usuarios.
- No divulgar datos personales obtenidos a través del portal.

## Historial de versiones

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1.0 | 2026-12-08 | Primera versión. Borrador para revisión. |
