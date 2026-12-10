/**
 * KH-13.5.06 — Inventario de tratamientos de datos personales.
 *
 * Registro estructurado de cada tratamiento: finalidad, base legal,
 * proveedores, países, retención, categorías de datos, acceso y supresión.
 *
 * ESTADO: Esqueleto de trabajo. Requiere revisión de DAT con profesional habilitado.
 * No es una declaración de conformidad; es el inventario que la conformidad debe validar.
 */

import { NOMBRE_PRODUCTO } from './marca-producto.mjs';

export type BaseLegal = 'consentimiento' | 'contrato' | 'obligacion_legal' | 'interes_legitimo';
export type CategoriaDato = 'identificacion' | 'contacto' | 'pago' | 'pedagogico' | 'tecnico' | 'ubicacion' | 'salud' | 'menores';

export interface TratamientoDefinicion {
  id: string;
  nombre: string;
  finalidad: string;
  baseLegal: BaseLegal;
  categoriasDato: CategoriaDato[];
  proveedores: Array<{ nombre: string; pais: string; funcion: string }>;
  retentionPeriod: string;
  incluyeMenores: boolean;
  incluyeDatosSensibles: boolean;
  accesoInterno: string[];
  mecanismoSupresion: string;
  estado: 'inventariado' | 'en_revision' | 'conforme' | 'no_conforme';
}

export const TRATAMIENTOS: TratamientoDefinicion[] = [
  {
    id: 'TRT-01',
    nombre: 'Registro de cuenta de usuario',
    finalidad: 'Crear y mantener la cuenta del usuario en la plataforma',
    baseLegal: 'contrato',
    categoriasDato: ['identificacion', 'contacto'],
    proveedores: [{ nombre: `${NOMBRE_PRODUCTO} (propio)`, pais: 'CO', funcion: 'almacenamiento principal' }],
    retentionPeriod: 'Durante la vigencia de la cuenta + 5 años',
    incluyeMenores: false,
    incluyeDatosSensibles: false,
    accesoInterno: ['SOP', 'TEC'],
    mecanismoSupresion: 'Solicitud por canal PQR, supresión en 30 días hábiles',
    estado: 'inventariado',
  },
  {
    id: 'TRT-02',
    nombre: 'Procesamiento de pagos',
    finalidad: 'Cobro de ofertas comerciales y emisión de comprobantes',
    baseLegal: 'contrato',
    categoriasDato: ['identificacion', 'contacto', 'pago'],
    proveedores: [
      { nombre: 'Wompi', pais: 'CO', funcion: 'pasarela de pagos' },
      { nombre: `${NOMBRE_PRODUCTO} (propio)`, pais: 'CO', funcion: 'registro de transacciones' },
    ],
    retentionPeriod: '10 años (obligación fiscal)',
    incluyeMenores: false,
    incluyeDatosSensibles: false,
    accesoInterno: ['FIN', 'SOP'],
    mecanismoSupresion: 'Conservación por obligación legal; supresión de datos no fiscales al vencer',
    estado: 'inventariado',
  },
  {
    id: 'TRT-03',
    nombre: 'Progreso de aprendizaje',
    finalidad: 'Seguimiento pedagógico, lecciones completadas, evidencias y certificaciones',
    baseLegal: 'contrato',
    categoriasDato: ['pedagogico', 'contacto'],
    proveedores: [{ nombre: `${NOMBRE_PRODUCTO} (propio)`, pais: 'CO', funcion: 'almacenamiento pedagógico' }],
    retentionPeriod: 'Durante la vigencia del acceso + 3 años',
    incluyeMenores: false,
    incluyeDatosSensibles: false,
    accesoInterno: ['PED', 'OP', 'SOP'],
    mecanismoSupresion: 'Solicitud por canal PQR; exportación previa si el titular lo solicita',
    estado: 'inventariado',
  },
  {
    id: 'TRT-04',
    nombre: 'Portafolio de evidencias',
    finalidad: 'Publicación de evidencias con consentimiento explícito del titular',
    baseLegal: 'consentimiento',
    categoriasDato: ['pedagogico', 'identificacion'],
    proveedores: [{ nombre: `${NOMBRE_PRODUCTO} (propio)`, pais: 'CO', funcion: 'publicación web' }],
    retentionPeriod: 'Hasta revocación del consentimiento',
    incluyeMenores: false,
    incluyeDatosSensibles: false,
    accesoInterno: ['PED', 'COMU'],
    mecanismoSupresion: 'Revocación desde configuración de portafolio; supresión en 72 horas',
    estado: 'inventariado',
  },
  {
    id: 'TRT-05',
    nombre: 'Comunicaciones y marketing',
    finalidad: 'Envío de novedades, ofertas y contenido relevante',
    baseLegal: 'consentimiento',
    categoriasDato: ['contacto'],
    proveedores: [{ nombre: `${NOMBRE_PRODUCTO} (propio)`, pais: 'CO', funcion: 'envío de correos' }],
    retentionPeriod: 'Hasta revocación del consentimiento',
    incluyeMenores: false,
    incluyeDatosSensibles: false,
    accesoInterno: ['COMU'],
    mecanismoSupresion: 'Enlace de baja en cada correo; revocación inmediata',
    estado: 'inventariado',
  },
  {
    id: 'TRT-06',
    nombre: 'Datos técnicos y analítica',
    finalidad: 'Operación de la plataforma, seguridad y mejora del servicio',
    baseLegal: 'interes_legitimo',
    categoriasDato: ['tecnico'],
    proveedores: [
      { nombre: `${NOMBRE_PRODUCTO} (propio)`, pais: 'CO', funcion: 'logs y métricas' },
      { nombre: 'Oracle Cloud', pais: 'BR', funcion: 'infraestructura de servidor' },
    ],
    retentionPeriod: 'Logs: 90 días. Métricas agregadas: indefinido (anonimizado)',
    incluyeMenores: false,
    incluyeDatosSensibles: false,
    accesoInterno: ['TEC'],
    mecanismoSupresion: 'Rotación automática de logs; datos anonimizados no son suprimibles',
    estado: 'inventariado',
  },
];

export function findTratamiento(id: string): TratamientoDefinicion | undefined {
  return TRATAMIENTOS.find((t) => t.id === id);
}

export function tratamientosPorBaseLegal(base: BaseLegal): TratamientoDefinicion[] {
  return TRATAMIENTOS.filter((t) => t.baseLegal === base);
}

export function tratamientosConMenores(): TratamientoDefinicion[] {
  return TRATAMIENTOS.filter((t) => t.incluyeMenores);
}

export function tratamientosConSensibles(): TratamientoDefinicion[] {
  return TRATAMIENTOS.filter((t) => t.incluyeDatosSensibles);
}
