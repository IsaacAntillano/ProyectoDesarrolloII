import type { UsuarioSistema } from '../services/usuarioSistemaService';

/**
 * Cupos del sistema (rol y clientes por entrenador).
 *
 * Los valores ya no viven aquí: son configurables por el administrador y el
 * backend es la fuente de verdad (`/api/admin/configuracion/cupos`). Estas
 * funciones reciben los cupos ya cargados para no duplicar la regla.
 */
export interface Cupos {
  maxAdministradores: number;
  maxSecretarias: number;
  maxEntrenadores: number;
  maxClientesPorEntrenador: number;
}

/** Máximo configurado para un rol concreto. */
export function cupoMaximo(rol: UsuarioSistema['rol'], cupos: Cupos): number {
  switch (rol) {
    case 'ADMINISTRADOR':
      return cupos.maxAdministradores;
    case 'SECRETARIA':
      return cupos.maxSecretarias;
    case 'ENTRENADOR':
      return cupos.maxEntrenadores;
  }
}

/**
 * Indica si aún cabe un usuario del rol dado.
 *
 * Todos los roles cuentan solo usuarios activos, igual que el backend: asi
 * desactivar a alguien libera su cupo y permite crear o reactivar otro.
 */
export function cupoDisponible(
  rol: UsuarioSistema['rol'],
  usuarios: UsuarioSistema[],
  cupos: Cupos,
  excluirId?: number
): boolean {
  const max = cupoMaximo(rol, cupos);
  const enUso = usuarios.filter(
    (u) => u.rol === rol && u.estado && (excluirId === undefined || u.idUsuarioSistema !== excluirId)
  ).length;
  return enUso < max;
}

export function mensajeCupo(rol: UsuarioSistema['rol'], cupos: Cupos): string {
  const max = cupoMaximo(rol, cupos);
  if (rol === 'ADMINISTRADOR') {
    return `Cupo de administradores completo (máximo ${max}). Amplía el cupo en Configuración.`;
  }
  return `Cupo de ${rol.toLowerCase()} completado (máximo ${max}). Amplía el cupo en Configuración.`;
}
