package com.victuscaf.gimnasio.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.victuscaf.gimnasio.dto.ConfiguracionCuposDTO;
import com.victuscaf.gimnasio.models.ConfiguracionCupos;
import com.victuscaf.gimnasio.repository.ConfiguracionCuposRepository;

import lombok.RequiredArgsConstructor;

/**
 * Lee y actualiza la configuracion unica de cupos.
 *
 * <p>Si la fila no existe (base nueva o proyecto anterior a esta funcionalidad)
 * se crea con los valores por defecto. Asi los servicios que necesitan un cupo
 * siempre obtienen un numero valido sin depender del orden de arranque.
 */
@Service
@RequiredArgsConstructor
public class ConfiguracionCuposService {

    public static final int DEFAULT_MAX_ADMINISTRADORES = 2;
    public static final int DEFAULT_MAX_SECRETARIAS = 4;
    public static final int DEFAULT_MAX_ENTRENADORES = 6;
    public static final int DEFAULT_MAX_CLIENTES_POR_ENTRENADOR = 4;

    private final ConfiguracionCuposRepository repository;

    /** Configuracion vigente; la crea con valores por defecto si no existe. */
    @Transactional
    public ConfiguracionCupos obtener() {
        return repository.findById(ConfiguracionCupos.ID_UNICO)
                .orElseGet(this::crearPorDefecto);
    }

    @Transactional
    public ConfiguracionCupos actualizar(ConfiguracionCuposDTO dto) {
        ConfiguracionCupos config = obtener();
        config.setMaxAdministradores(dto.maxAdministradores());
        config.setMaxSecretarias(dto.maxSecretarias());
        config.setMaxEntrenadores(dto.maxEntrenadores());
        config.setMaxClientesPorEntrenador(dto.maxClientesPorEntrenador());
        return repository.save(config);
    }

    /** Cupo vigente de clientes activos por entrenador. */
    @Transactional
    public int cupoMaximoClientesPorEntrenador() {
        return obtener().getMaxClientesPorEntrenador();
    }

    private ConfiguracionCupos crearPorDefecto() {
        ConfiguracionCupos config = new ConfiguracionCupos();
        config.setId(ConfiguracionCupos.ID_UNICO);
        config.setMaxAdministradores(DEFAULT_MAX_ADMINISTRADORES);
        config.setMaxSecretarias(DEFAULT_MAX_SECRETARIAS);
        config.setMaxEntrenadores(DEFAULT_MAX_ENTRENADORES);
        config.setMaxClientesPorEntrenador(DEFAULT_MAX_CLIENTES_POR_ENTRENADOR);
        return repository.save(config);
    }
}
