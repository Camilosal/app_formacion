/**
 * KH-13.5.02 — Registro de aceptaciones contractuales.
 *
 * Append-only. Cada aceptación registra: sujeto, documento/version/digest,
 * cotización, servidor, finalidad y correlación. No backfill de históricos.
 * La idempotencia se garantiza por `snapshot_id`: un mismo snapshot solo se
 * acepta una vez por sujeto.
 */

import { createHash, randomUUID } from 'node:crypto';

export type FinalidadAceptacion =
  | 'contratacion_individual'
  | 'contratacion_paquete'
  | 'reserva_presencial'
  | 'publicacion_portafolio'
  | 'comunicaciones_comerciales'
  | 'cookies_analiticas';

export interface AceptacionInput {
  sujetoId: string;
  sujetoTipo: 'usuario' | 'comprador_verificado';
  snapshotId: string;
  documentoRef: string;
  versionRef: string;
  digest: string | null;
  finalidad: FinalidadAceptacion;
  canal: 'web' | 'api' | 'manual';
  cotizacionRef?: string;
  politicasAceptadas: string[];
  ip?: string;
  userAgent?: string;
}

export interface AceptacionRegistro {
  id: string;
  sujetoId: string;
  sujetoTipo: string;
  snapshotId: string;
  documentoRef: string;
  versionRef: string;
  digest: string | null;
  finalidad: string;
  canal: string;
  cotizacionRef: string | null;
  politicasAceptadas: string[];
  ip: string | null;
  userAgent: string | null;
  aceptadoEn: string;
  integrityHash: string;
}

export function validarAceptacionInput(input: AceptacionInput): { ok: true } | { ok: false; error: string } {
  if (!input.sujetoId || !String(input.sujetoId).trim()) {
    return { ok: false, error: 'sujetoId es obligatorio' };
  }
  if (!input.snapshotId || !String(input.snapshotId).trim()) {
    return { ok: false, error: 'snapshotId es obligatorio (idempotencia)' };
  }
  if (!input.documentoRef || !String(input.documentoRef).trim()) {
    return { ok: false, error: 'documentoRef es obligatorio' };
  }
  if (!input.versionRef || !String(input.versionRef).trim()) {
    return { ok: false, error: 'versionRef es obligatorio' };
  }
  if (!input.finalidad) {
    return { ok: false, error: 'finalidad es obligatoria' };
  }
  if (!Array.isArray(input.politicasAceptadas) || input.politicasAceptadas.length === 0) {
    return { ok: false, error: 'politicasAceptadas debe tener al menos una política' };
  }
  const finalidades: FinalidadAceptacion[] = [
    'contratacion_individual', 'contratacion_paquete', 'reserva_presencial',
    'publicacion_portafolio', 'comunicaciones_comerciales', 'cookies_analiticas',
  ];
  if (!finalidades.includes(input.finalidad)) {
    return { ok: false, error: `finalidad inválida: ${input.finalidad}` };
  }
  return { ok: true };
}

export function construirRegistroAceptacion(input: AceptacionInput): AceptacionRegistro {
  const aceptadoEn = new Date().toISOString();
  const material = JSON.stringify({
    sujetoId: input.sujetoId,
    snapshotId: input.snapshotId,
    documentoRef: input.documentoRef,
    versionRef: input.versionRef,
    digest: input.digest,
    finalidad: input.finalidad,
    politicasAceptadas: input.politicasAceptadas,
    aceptadoEn,
  });
  const integrityHash = createHash('sha256').update(material, 'utf8').digest('hex');

  return {
    id: `acept-${randomUUID()}`,
    sujetoId: input.sujetoId,
    sujetoTipo: input.sujetoTipo,
    snapshotId: input.snapshotId,
    documentoRef: input.documentoRef,
    versionRef: input.versionRef,
    digest: input.digest,
    finalidad: input.finalidad,
    canal: input.canal || 'web',
    cotizacionRef: input.cotizacionRef || null,
    politicasAceptadas: input.politicasAceptadas,
    ip: input.ip || null,
    userAgent: input.userAgent || null,
    aceptadoEn,
    integrityHash: `kh13.acept.v1:${integrityHash}`,
  };
}

/**
 * KH-13.5.05 — Autorizaciones por finalidad.
 * Separa consentimientos necesarios de opcionales.
 * Los necesarios no requieren consentimiento explícito (base legal: ejecución contractual).
 * Los opcionales requieren opt-in activo sin casillas preseleccionadas.
 */

export const FINALIDADES_OPCIONALES: FinalidadAceptacion[] = [
  'publicacion_portafolio',
  'comunicaciones_comerciales',
  'cookies_analiticas',
];

export const FINALIDADES_NECESARIAS: FinalidadAceptacion[] = [
  'contratacion_individual',
  'contratacion_paquete',
  'reserva_presencial',
];

export function esFinalidadOpcional(finalidad: FinalidadAceptacion): boolean {
  return FINALIDADES_OPCIONALES.includes(finalidad);
}

export function esFinalidadNecesaria(finalidad: FinalidadAceptacion): boolean {
  return FINALIDADES_NECESARIAS.includes(finalidad);
}

/**
 * Rechazar un consentimiento opcional NO debe impedir la contratación.
 * Esta función verifica que una finalidad sea bloqueante o no para el checkout.
 */
export function finalidadBloqueaCheckout(finalidad: FinalidadAceptacion): boolean {
  return esFinalidadNecesaria(finalidad);
}
