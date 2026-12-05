// Prueba sintética de la función pura en el commit 663a82d; no usa red ni base de datos.
// Ejecutar: node docs/kh-11/evidencias/prueba-colision-eventos.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { buildOutboxEventForFormacion } from '../../../../app_reservas/src/lib/formacion-outbox-core.mjs';
const source = new URL('../../../../app_reservas/src/lib/formacion-outbox-core.mjs', import.meta.url);
assert.equal(createHash('sha256').update(await readFile(source)).digest('hex'), '7d88801b428e5aeaf279f44d9f4feafa92c2ed1cf4e39009323b039c6da6c5f9', 'La función cambió: reconciliar la revisión antes de repetir');
const common = {
  reference: 'ORD-SINTETICA', transactionId: 'TX-SINTETICA', eventType: 'enrollment.paid',
  recurso: { metadata: { formacion_recurso_slug: 'recurso-sintetico', formacion_offer_code: 'OFERTA' } },
  cliente: { email: 'sintetico@example.invalid' },
};
const first = buildOutboxEventForFormacion({ ...common, lineId: 'linea-A', componentId: 'componente-A' });
const second = buildOutboxEventForFormacion({ ...common, lineId: 'linea-B', componentId: 'componente-B' });
assert.ok(first && second);
assert.equal(first.eventId, second.eventId);
console.log('Dos líneas y componentes sintéticos distintos producen el mismo eventId; no se consultó ni modificó producción.');
