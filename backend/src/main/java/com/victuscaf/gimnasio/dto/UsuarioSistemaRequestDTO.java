package com.victuscaf.gimnasio.dto;

import com.victuscaf.gimnasio.models.Rol;
import com.victuscaf.gimnasio.models.Turno;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;

@Data
public class UsuarioSistemaRequestDTO {
    @NotBlank
    private String tipoDeDocumento;
    @NotNull
    @Positive
    private Long numeroDeDocumento;
    @NotBlank
    private String nombreCompleto;
    @NotNull
    @Positive
    private Long telefono;
    @NotBlank
    @Email
    private String correoElectronico;
    @NotNull
    private Rol rol;
    private String contrasena;

    /** Solo para ENTRENADOR. */
    private String especialidad;
    /** Solo para ENTRENADOR. */
    @PositiveOrZero
    private Double salario;
    /** Solo para SECRETARIA. */
    private Turno turno;
}
