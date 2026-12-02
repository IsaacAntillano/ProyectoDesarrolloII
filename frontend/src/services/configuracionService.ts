import api from './api';
import { type ApiResponse, unwrap } from './apiTypes';

/**
 * Cupos configurables del sistema. Es la única fuente de verdad: el backend
 * valida con ellos y esta capa los muestra en la UI (no hay valores fijos en
 * el frontend).
 */
export interface CuposSistema {
  maxAdministradores: number;
  maxSecretarias: number;
  maxEntrenadores: number;
  maxClientesPorEntrenador: number;
}

export type CuposSistemaInput = CuposSistema;

export const obtenerCupos = () =>
  api.get<ApiResponse<CuposSistema>>('/admin/configuracion/cupos').then(unwrap);

/**
 * Lectura de cupos para cualquier sesión autenticada. Sirve para que las
 * pantallas de entrenador/secretaria muestren el mismo límite que el backend
 * (el endpoint de administración solo lo puede leer un admin).
 */
export const obtenerCuposGenerales = () =>
  api.get<ApiResponse<CuposSistema>>('/configuracion/cupos').then(unwrap);

export const actualizarCupos = (data: CuposSistemaInput) =>
  api.put<ApiResponse<CuposSistema>>('/admin/configuracion/cupos', data).then(unwrap);
