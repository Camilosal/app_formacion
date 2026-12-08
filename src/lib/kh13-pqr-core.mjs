import { randomUUID } from 'node:crypto';

export const TIPOS_CASO = {
  queja: { id: 'queja', label: 'Queja', plazo_dias_habiles: 15, es_legal: false },
  reclamo: { id: 'reclamo', label: 'Reclamo', plazo_dias_habiles: 15, es_legal: false },
  sugerencia: { id: 'sugerencia', label: 'Sugerencia', plazo_dias_habiles: 15, es_legal: false },
  consulta: { id: 'consulta', label: 'Consulta', plazo_dias_habiles: 15, es_legal: false },
  retracto: { id: 'retracto', label: 'Retracto', plazo_dias_habiles: 15, es_legal: true },
  reversion: { id: 'reversion', label: 'Reversión', plazo_dias_habiles: 15, es_legal: true },
  devolucion: { id: 'devolucion', label: 'Devolución', plazo_dias_habiles: 15, es_legal: true },
  derecho_titular: { id: 'derecho_titular', label: 'Derechos del titular (datos)', plazo_dias_habiles: 15, es_legal: true },
};

export const ESTADOS_CASO = {
  radicado: { id: 'radicado', label: 'Radicado', terminal: false },
  en_revision: { id: 'en_revision', label: 'En revisión', terminal: false },
  en_gestion: { id: 'en_gestion', label: 'En gestión', terminal: false },
  resuelto: { id: 'resuelto', label: 'Resuelto', terminal: false },
  cerrado: { id: 'cerrado', label: 'Cerrado', terminal: true },
};

const TRANSICIONES = {
  radicado: ['en_revision'],
  en_revision: ['en_gestion', 'radicado'],
  en_gestion: ['resuelto', 'en_revision'],
  resuelto: ['cerrado'],
  cerrado: [],
};

export const CANALES = {
  email: { id: 'email', descripcion: 'Correo corporativo' },
  formulario_web: { id: 'formulario_web', descripcion: 'Formulario web de PQR' },
};

// Festivos de Colombia (Ley 51 de 1983 y Ley 57 de 1985, con traslado a lunes cuando aplica).
// Se declaran por año; se extienden según necesidad.
export const FESTIVOS_COLOMBIA = {
  2025: [
    { fecha: '2025-01-01', nombre: 'Año Nuevo' },
    { fecha: '2025-01-06', nombre: 'Reyes Magos (trasladado)' },
    { fecha: '2025-03-24', nombre: 'San José (trasladado)' },
    { fecha: '2025-04-17', nombre: 'Jueves Santo' },
    { fecha: '2025-04-18', nombre: 'Viernes Santo' },
    { fecha: '2025-05-01', nombre: 'Día del Trabajo' },
    { fecha: '2025-06-02', nombre: 'Ascensión (trasladado)' },
    { fecha: '2025-06-23', nombre: 'Corpus Christi (trasladado)' },
    { fecha: '2025-06-30', nombre: 'Sagrado Corazón (trasladado)' },
    { fecha: '2025-07-01', nombre: 'San Pedro y San Pablo (trasladado)' },
    { fecha: '2025-07-20', nombre: 'Día de la Independencia' },
    { fecha: '2025-08-07', nombre: 'Batalla de Boyacá' },
    { fecha: '2025-08-18', nombre: 'Asunción de la Virgen (trasladado)' },
    { fecha: '2025-10-13', nombre: 'Día de la Raza (trasladado)' },
    { fecha: '2025-11-03', nombre: 'Todos los Santos (trasladado)' },
    { fecha: '2025-11-17', nombre: 'Independencia de Cartagena (trasladado)' },
    { fecha: '2025-12-08', nombre: 'Inmaculada Concepción' },
    { fecha: '2025-12-25', nombre: 'Navidad' },
  ],
  2026: [
    { fecha: '2026-01-01', nombre: 'Año Nuevo' },
    { fecha: '2026-01-12', nombre: 'Reyes Magos (trasladado)' },
    { fecha: '2026-03-23', nombre: 'San José (trasladado)' },
    { fecha: '2026-04-02', nombre: 'Jueves Santo' },
    { fecha: '2026-04-03', nombre: 'Viernes Santo' },
    { fecha: '2026-05-01', nombre: 'Día del Trabajo' },
    { fecha: '2026-05-18', nombre: 'Ascensión (trasladado)' },
    { fecha: '2026-06-08', nombre: 'Corpus Christi (trasladado)' },
    { fecha: '2026-06-15', nombre: 'Sagrado Corazón (trasladado)' },
    { fecha: '2026-06-29', nombre: 'San Pedro y San Pablo (trasladado)' },
    { fecha: '2026-07-20', nombre: 'Día de la Independencia' },
    { fecha: '2026-08-07', nombre: 'Batalla de Boyacá' },
    { fecha: '2026-08-17', nombre: 'Asunción de la Virgen (trasladado)' },
    { fecha: '2026-10-12', nombre: 'Día de la Raza (trasladado)' },
    { fecha: '2026-11-02', nombre: 'Todos los Santos (trasladado)' },
    { fecha: '2026-11-16', nombre: 'Independencia de Cartagena (trasladado)' },
    { fecha: '2026-12-08', nombre: 'Inmaculada Concepción' },
    { fecha: '2026-12-25', nombre: 'Navidad' },
  ],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NOMBRE = 100;
const MAX_DESCRIPCION = 5000;

export function generarRadicado(fecha = new Date()) {
  const year = fecha.getFullYear();
  const suffix = randomUUID().replace(/-/g, '').slice(0, 5).toUpperCase();
  const num = parseInt(suffix, 36) % 100000;
  return `PQR-${year}-${String(num).padStart(5, '0')}`;
}

export function clasificarCaso(tipo) {
  const def = TIPOS_CASO[tipo];
  if (!def) throw new Error(`tipo no reconocido: ${tipo}`);
  return { ...def };
}

export function validarInputCaso(input) {
  const errores = [];
  const nombre = String(input?.nombre || '').trim();
  const email = String(input?.email || '').trim();
  const tipo = String(input?.tipo || '').trim();
  const descripcion = String(input?.descripcion || '').trim();

  if (!nombre) errores.push('nombre es obligatorio');
  else if (nombre.length > MAX_NOMBRE) errores.push(`nombre excede ${MAX_NOMBRE} caracteres`);

  if (!email) errores.push('email es obligatorio');
  else if (!EMAIL_RE.test(email)) errores.push('email no es válido');

  if (!tipo) errores.push('tipo es obligatorio');
  else if (!TIPOS_CASO[tipo]) errores.push(`tipo no reconocido: ${tipo}`);

  if (!descripcion) errores.push('descripcion es obligatoria');
  else if (descripcion.length > MAX_DESCRIPCION) errores.push(`descripcion excede ${MAX_DESCRIPCION} caracteres`);

  return { valido: errores.length === 0, errores };
}

function esDiaHabil(date) {
  const dow = date.getUTCDay();
  if (dow === 0 || dow === 6) return false;
  const iso = date.toISOString().slice(0, 10);
  const year = date.getUTCFullYear();
  const festivos = FESTIVOS_COLOMBIA[year] || [];
  return !festivos.some((f) => f.fecha === iso);
}

export function diasHabilesColombia(inicio, dias) {
  let count = 0;
  const current = new Date(inicio);
  while (count < dias) {
    current.setUTCDate(current.getUTCDate() + 1);
    if (esDiaHabil(current)) count++;
  }
  return current;
}

export function calcularPlazo(inicio, diasHabiles) {
  return diasHabilesColombia(inicio, diasHabiles);
}

export function transicionarEstado(estadoActual, estadoDestino) {
  if (!ESTADOS_CASO[estadoActual]) throw new Error(`estado origen no valido: ${estadoActual}`);
  if (estadoDestino === undefined) return [...TRANSICIONES[estadoActual]];
  if (!ESTADOS_CASO[estadoDestino]) throw new Error(`estado destino no valido: ${estadoDestino}`);
  if (ESTADOS_CASO[estadoActual].terminal) throw new Error(`estado terminal: ${estadoActual}`);
  if (!TRANSICIONES[estadoActual].includes(estadoDestino)) {
    throw new Error(`transicion no permitida: ${estadoActual} → ${estadoDestino}`);
  }
  return estadoDestino;
}
