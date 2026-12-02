package com.victuscaf.gimnasio.models;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import lombok.Data;

/**
 * Configuracion unica de cupos del sistema (fila unica, {@code id = 1}).
 *
 * <p>Es la fuente de verdad de los limites que antes estaban hardcodeados en
 * los servicios: cuantos administradores, secretarias y entrenadores puede
 * haber, y cuantos clientes activos admite cada entrenador. El administrador
 * los edita desde {@code /api/admin/configuracion/cupos}.
 */
@Entity
@Data
public class ConfiguracionCupos {

    /** Identificador fijo: solo existe una configuracion. */
    public static final Long ID_UNICO = 1L;

    @Id
    private Long id;

    private int maxAdministradores;
    private int maxSecretarias;
    private int maxEntrenadores;
    private int maxClientesPorEntrenador;
}
