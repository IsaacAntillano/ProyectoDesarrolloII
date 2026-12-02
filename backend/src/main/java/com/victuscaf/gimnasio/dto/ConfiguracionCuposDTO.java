package com.victuscaf.gimnasio.dto;

import jakarta.validation.constraints.Min;

/**
 * Cupos editables por el administrador. Todos son obligatorios y deben ser
 * al menos 1.
 */
public record ConfiguracionCuposDTO(
        @Min(value = 1, message = "Debe permitir al menos 1 administrador")
        int maxAdministradores,
        @Min(value = 1, message = "Debe permitir al menos 1 secretaria")
        int maxSecretarias,
        @Min(value = 1, message = "Debe permitir al menos 1 entrenador")
        int maxEntrenadores,
        @Min(value = 1, message = "Cada entrenador debe poder atender al menos 1 cliente")
        int maxClientesPorEntrenador
) {
}
