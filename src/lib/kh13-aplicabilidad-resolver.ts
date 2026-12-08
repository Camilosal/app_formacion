/**
 * KH-13.4.03 — Resolución determinística de aplicabilidad de políticas.
 *
 * Dada una oferta/modalidad/contexto, determina qué políticas aplican.
 * La ambigüedad bloquea nueva contratación (no fallback silencioso).
 *
 * ESTADO: Esqueleto de trabajo. Requiere dictamen de JUR para llenar reglas.
 */

export type Modalidad = 'individual' | 'paquete' | 'presencial' | 'gratuito' | 'acceso_existente' | 'tienda';

export interface ContextoAplicabilidad {
  operador?: string;
  vendedor?: string;
  ofertaId?: string;
  modalidad: Modalidad;
  linea?: string;
  componente?: string;
  fechaContratacion: string;
  contextoAdicional?: Record<string, string>;
}

export interface ResultadoAplicabilidad {
  ok: boolean;
  politicasAplicables: string[];
  code?: string;
  ambiguedad?: string;
}

/**
 * Reglas de aplicabilidad por modalidad.
 * Cada modalidad activa un conjunto base de políticas.
 * Las reglas adicionales dependen de contexto (vendedor, línea, componente).
 *
 * ESTADO: Borrador. JUR debe validar que el mapeo sea jurídicamente correcto.
 */
const BASE_POR_MODALIDAD: Record<Modalidad, string[]> = {
  individual: ['CF-01', 'CF-02', 'CF-03', 'CF-04', 'CF-05'],
  paquete: ['CF-01', 'CF-02', 'CF-03', 'CF-04', 'CF-05', 'CF-12'],
  presencial: ['CF-01', 'CF-02', 'CF-03', 'CF-04', 'CF-05', 'CF-06'],
  gratuito: ['CF-01', 'CF-02', 'CF-03', 'CF-04'],
  acceso_existente: ['CF-01', 'CF-02', 'CF-04'],
  tienda: ['CF-01', 'CF-02', 'CF-03', 'CF-04', 'CF-05'],
};

/**
 * Reglas condicionales: si el contexto tiene cierto valor, se agregan políticas.
 * ESTADO: Ejemplos de estructura. JUR debe definir las reglas reales.
 */
const REGLAS_CONDICIONALES: Array<{
  condicion: (ctx: ContextoAplicabilidad) => boolean;
  politicas: string[];
  descripcion: string;
}> = [
  {
    condicion: (ctx) => ctx.modalidad === 'individual' || ctx.modalidad === 'paquete',
    politicas: ['CF-07'],
    descripcion: 'Oferta formativa: aplica certificación/constancia',
  },
  {
    condicion: (ctx) => Boolean(ctx.contextoAdicional?.evidencias),
    politicas: ['CF-08'],
    descripcion: 'Con evidencias: aplica portafolio',
  },
  {
    condicion: (ctx) => ctx.modalidad === 'presencial' || ctx.contextoAdicional?.campo === 'true',
    politicas: ['CF-06'],
    descripcion: 'Actividad con especialista: aplica acompañamiento',
  },
];

export function resolverAplicabilidad(ctx: ContextoAplicabilidad): ResultadoAplicabilidad {
  if (!ctx.modalidad || !BASE_POR_MODALIDAD[ctx.modalidad]) {
    return {
      ok: false,
      politicasAplicables: [],
      code: 'modalidad_desconocida',
      ambiguedad: `Modalidad "${ctx.modalidad}" no mapeada. Bloqueante para nueva contratación.`,
    };
  }

  if (!ctx.fechaContratacion) {
    return {
      ok: false,
      politicasAplicables: [],
      code: 'fecha_requerida',
      ambiguedad: 'La fecha de contratación es requerida para determinar políticas vigentes.',
    };
  }

  const aplicables = new Set<string>(BASE_POR_MODALIDAD[ctx.modalidad]);

  for (const regla of REGLAS_CONDICIONALES) {
    if (regla.condicion(ctx)) {
      for (const pol of regla.politicas) {
        aplicables.add(pol);
      }
    }
  }

  return {
    ok: true,
    politicasAplicables: Array.from(aplicables).sort(),
  };
}

/**
 * KH-13.4.06 — Verifica que las políticas aplicables en una fecha de contratación
 * no hayan cambiado respecto a las referenciadas en un snapshot.
 * Si cambiaron, determina si se necesita reaceptación.
 */
export interface VerificacionVigencia {
  ok: boolean;
  reaceptacionRequerida: boolean;
  politicasCambiadas: string[];
  code?: string;
}

export function verificarVigenciaPoliticas(
  politicasSnapshot: Array<{ id: string; numero: number; digest: string }>,
  politicasVigentes: Array<{ id: string; numero: number; digest: string }>,
): VerificacionVigencia {
  const vigentesMap = new Map(politicasVigentes.map((p) => [p.id, p]));
  const cambiadas: string[] = [];

  for (const pol of politicasSnapshot) {
    const vigente = vigentesMap.get(pol.id);
    if (!vigente) {
      return {
        ok: false,
        reaceptacionRequerida: true,
        politicasCambiadas: [pol.id],
        code: 'politica_retirada',
      };
    }
    if (vigente.digest !== pol.digest) {
      cambiadas.push(pol.id);
    }
  }

  return {
    ok: true,
    reaceptacionRequerida: cambiadas.length > 0,
    politicasCambiadas: cambiadas,
  };
}
