/**
 * KH-13.5.01 — Mapa de recorridos contractuales.
 *
 * Inventario de POST de checkout con entradas, salidas, casos negativos
 * y regla de exigencia de aceptación por modalidad.
 *
 * ESTADO: Esqueleto de diseño. Requiere validación de COM/JUR.
 */

export type RecorridoId =
  | 'checkout_individual'
  | 'checkout_paquete'
  | 'reserva_presencial'
  | 'acceso_gratuito'
  | 'acceso_existente'
  | 'tienda_externa';

export interface RecorridoDefinicion {
  id: RecorridoId;
  nombre: string;
  endpoint: string;
  metodo: string;
  entradas: string[];
  salidas: string[];
  casosNegativos: string[];
  exigeAceptacion: boolean;
  exigeRetrato: boolean;
  politicasBase: string[];
  notas: string;
}

export const RECORRIDOS: RecorridoDefinicion[] = [
  {
    id: 'checkout_individual',
    nombre: 'Checkout individual (curso/taller en línea)',
    endpoint: '/api/checkout/iniciar',
    metodo: 'POST',
    entradas: ['oferta_id', 'nombre', 'email', 'telefono', 'snapshot_id'],
    salidas: ['orden_id', 'pago_url', 'politicas_ref'],
    casosNegativos: [
      'oferta no vigente',
      'snapshot expirado',
      'snapshot reutilizado (replay)',
      'email ya inscrito en oferta activa',
      'pago rechazado por pasarela',
    ],
    exigeAceptacion: true,
    exigeRetrato: true,
    politicasBase: ['CF-01', 'CF-02', 'CF-03', 'CF-04', 'CF-05'],
    notas: 'Requiere aceptación explícita de términos antes de crear pago. Retracto aplicable según modalidad de acceso.',
  },
  {
    id: 'checkout_paquete',
    nombre: 'Checkout de paquete (múltiples recursos)',
    endpoint: '/api/checkout/iniciar',
    metodo: 'POST',
    entradas: ['paquete_id', 'nombre', 'email', 'telefono', 'snapshot_id'],
    salidas: ['orden_id', 'pago_url', 'politicas_ref'],
    casosNegativos: [
      'paquete no vigente',
      'snapshot sin componente de paquete',
      'aliado sin contrato bilateral',
    ],
    exigeAceptacion: true,
    exigeRetrato: true,
    politicasBase: ['CF-01', 'CF-02', 'CF-03', 'CF-04', 'CF-05', 'CF-12'],
    notas: 'El paquete puede incluir recursos de aliados. CF-12 aplica si hay terceros.',
  },
  {
    id: 'reserva_presencial',
    nombre: 'Reserva presencial (visita en campo, taller presencial)',
    endpoint: '/api/reservas',
    metodo: 'POST',
    entradas: ['kh11_snapshot', 'nombre', 'email', 'telefono', 'fecha'],
    salidas: ['reserva_id', 'politicas_ref'],
    casosNegativos: [
      'snapshot no verificado',
      'cupos agotados',
      'fecha no disponible',
      'especialista no habilitado',
    ],
    exigeAceptacion: true,
    exigeRetrato: false,
    politicasBase: ['CF-01', 'CF-02', 'CF-03', 'CF-04', 'CF-05', 'CF-06'],
    notas: 'No cobra en línea (WOMPI_ONLINE_ENABLED=false). CF-06 aplica por presencia de especialista. Retracto no aplica por excepción de inicio de servicio en fecha específica.',
  },
  {
    id: 'acceso_gratuito',
    nombre: 'Acceso gratuito (recurso sin cobro)',
    endpoint: '/api/mi-aprendizaje/inscribir',
    metodo: 'POST',
    entradas: ['recurso_slug', 'email'],
    salidas: ['inscripcion_id'],
    casosNegativos: [
      'recurso no público',
      'email ya inscrito',
      'recurso archivado',
    ],
    exigeAceptacion: true,
    exigeRetrato: false,
    politicasBase: ['CF-01', 'CF-02', 'CF-03', 'CF-04'],
    notas: 'Sin cobro: no aplica CF-05 (retracto/devolución). Sí aplica aceptación de términos y privacidad.',
  },
  {
    id: 'acceso_existente',
    nombre: 'Acceso con inscripción previa (ya tiene derecho)',
    endpoint: '/api/mi-aprendizaje/acceder',
    metodo: 'POST',
    entradas: ['inscripcion_id'],
    salidas: ['sesion_url'],
    casosNegativos: [
      'inscripción no vigente',
      'inscripción de otro titular',
      'recurso retirado',
    ],
    exigeAceptacion: false,
    exigeRetrato: false,
    politicasBase: ['CF-01', 'CF-02', 'CF-04'],
    notas: 'No requiere nueva aceptación si las políticas no cambiaron. Si cambiaron, verificar con verificarVigenciaPoliticas().',
  },
  {
    id: 'tienda_externa',
    nombre: 'Tienda externa (aliado con contrato bilateral)',
    endpoint: '/api/checkout/tienda',
    metodo: 'POST',
    entradas: ['aliado_id', 'sku_externo', 'nombre', 'email'],
    salidas: ['referencia_externa'],
    casosNegativos: [
      'aliado sin contrato vigente',
      'SKU no mapeado',
      'identidad jurídica de aliado no verificada',
    ],
    exigeAceptacion: true,
    exigeRetrato: true,
    politicasBase: ['CF-01', 'CF-02', 'CF-03', 'CF-04', 'CF-05'],
    notas: 'Requiere contrato bilateral con aliado (CF-12). Identidad jurídica verificada según DN-01.',
  },
];

export function findRecorrido(id: RecorridoId): RecorridoDefinicion | undefined {
  return RECORRIDOS.find((r) => r.id === id);
}

export function recorridosConAceptacion(): RecorridoDefinicion[] {
  return RECORRIDOS.filter((r) => r.exigeAceptacion);
}

export function recorridosConRetrato(): RecorridoDefinicion[] {
  return RECORRIDOS.filter((r) => r.exigeRetrato);
}
