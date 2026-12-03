export function canAccessResource({ requiereMatricula = true, matriculaEstado = null }) {
  if (!requiereMatricula) return true;
  return matriculaEstado === 'activa' || matriculaEstado === 'completada';
}
