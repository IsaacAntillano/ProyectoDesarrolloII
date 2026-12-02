package com.victuscaf.gimnasio.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.victuscaf.gimnasio.dto.ApiResponse;
import com.victuscaf.gimnasio.models.ConfiguracionCupos;
import com.victuscaf.gimnasio.service.ConfiguracionCuposService;

import lombok.RequiredArgsConstructor;

/**
 * Lectura de cupos para cualquier usuario autenticado.
 *
 * <p>Solo expone los limites (no datos sensibles) para que las pantallas de
 * entrenador, secretaria y administrador muestren el mismo cupo que valida el
 * backend. La edicion sigue siendo exclusiva del administrador en
 * {@link AdminController}.
 */
@RestController
@RequestMapping("/api/configuracion")
@RequiredArgsConstructor
public class ConfiguracionController {

    private final ConfiguracionCuposService configuracionCuposService;

    @GetMapping("/cupos")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<ConfiguracionCupos>> obtenerCupos() {
        return ResponseEntity.ok(
                ApiResponse.success("Configuracion de cupos", configuracionCuposService.obtener()));
    }
}
