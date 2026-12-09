package com.victuscaf.gimnasio.service;

import com.victuscaf.gimnasio.dto.UsuarioSistemaRequestDTO;
import com.victuscaf.gimnasio.models.*;
import com.victuscaf.gimnasio.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UsuarioSistemaService {

    private final UsuarioSistemaRepository usuarioSistemaRepository;
    private final AdministradorRepository administradorRepository;
    private final SecretariaRepository secretariaRepository;
    private final EntrenadorRepository entrenadorRepository;
    private final PasswordEncoder passwordEncoder;
    private final ConfiguracionCuposService configuracionCuposService;

    public List<UsuarioSistema> listarTodos() {
        return usuarioSistemaRepository.findAll();
    }

    public UsuarioSistema buscarPorDocumento(Long numeroDocumento) {
        return usuarioSistemaRepository.findByNumeroDeDocumento(numeroDocumento)
                .orElseThrow(() -> new RuntimeException("Usuario del sistema no encontrado"));
    }

    @Transactional
    public UsuarioSistema crear(UsuarioSistemaRequestDTO dto) {
        if (dto.getContrasena() == null || dto.getContrasena().isBlank()) {
            throw new RuntimeException("La contraseña es obligatoria al crear un usuario");
        }
        validarTipoDocumento(dto.getTipoDeDocumento());
        if (usuarioSistemaRepository.existsByNumeroDeDocumento(dto.getNumeroDeDocumento())) {
            throw new RuntimeException("Ya existe un usuario con ese número de documento");
        }
        validarCupoRol(dto.getRol(), null);

        String encoded = passwordEncoder.encode(dto.getContrasena());
        return crearEntidad(dto, encoded);
    }

    @Transactional
    public UsuarioSistema actualizar(Long id, UsuarioSistemaRequestDTO dto) {
        UsuarioSistema existente = usuarioSistemaRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        if (dto.getRol() != null && dto.getRol() != existente.getRol()) {
            throw new RuntimeException("No se permite cambiar el rol de un usuario existente");
        }
        validarTipoDocumento(dto.getTipoDeDocumento());
        existente.setTipoDeDocumento(dto.getTipoDeDocumento());
        existente.setNombreCompleto(dto.getNombreCompleto());
        existente.setTelefono(dto.getTelefono());
        existente.setCorreoElectronico(dto.getCorreoElectronico());
        if (dto.getContrasena() != null && !dto.getContrasena().isBlank()) {
            existente.setContrasena(passwordEncoder.encode(dto.getContrasena()));
        }
        aplicarCamposPorRol(existente, dto);
        return usuarioSistemaRepository.save(existente);
    }

    @Transactional
    public void desactivar(Long id) {
        UsuarioSistema usuario = usuarioSistemaRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
        // Se permite desactivar un administrador siempre que quede otro activo.
        if (usuario.getRol() == Rol.ADMINISTRADOR && Boolean.TRUE.equals(usuario.getEstado())
                && usuarioSistemaRepository.countByRolAndEstado(Rol.ADMINISTRADOR, true) <= 1) {
            throw new RuntimeException("No se puede desactivar al ultimo administrador activo");
        }
        usuario.setEstado(false);
        usuarioSistemaRepository.save(usuario);
    }

    @Transactional
    public UsuarioSistema reactivar(Long id) {
        UsuarioSistema usuario = usuarioSistemaRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
        validarCupoRol(usuario.getRol(), id);
        usuario.setEstado(true);
        return usuarioSistemaRepository.save(usuario);
    }

    private void validarTipoDocumento(String tipo) {
        if (!List.of("CC", "TI", "CE").contains(tipo)) {
            throw new RuntimeException("Tipo de documento inválido. Use CC, TI o CE");
        }
    }

    private void validarCupoRol(Rol rol, Long idExcluir) {
        ConfiguracionCupos cupos = configuracionCuposService.obtener();
        long count;
        int max;
        switch (rol) {
            case ADMINISTRADOR -> {
                max = cupos.getMaxAdministradores();
                // Igual que secretarias y entrenadores, solo cuentan los activos:
                // asi desactivar un administrador libera espacio para crear otro.
                count = usuarioSistemaRepository.countByRolAndEstado(rol, true);
            }
            case SECRETARIA -> {
                max = cupos.getMaxSecretarias();
                count = usuarioSistemaRepository.countByRolAndEstado(rol, true);
            }
            case ENTRENADOR -> {
                max = cupos.getMaxEntrenadores();
                count = usuarioSistemaRepository.countByRolAndEstado(rol, true);
            }
            default -> throw new RuntimeException("Rol no válido");
        }
        if (idExcluir != null) {
            UsuarioSistema actual = usuarioSistemaRepository.findById(idExcluir).orElse(null);
            if (actual != null && actual.getRol() == rol && Boolean.TRUE.equals(actual.getEstado())) {
                count = Math.max(0, count - 1);
            }
        }
        if (count >= max) {
            throw new RuntimeException(switch (rol) {
                case ADMINISTRADOR -> "Cupo de administradores completado (máximo " + max + ")";
                case SECRETARIA -> "Cupo de secretarias completado (máximo " + max + ")";
                case ENTRENADOR -> "Cupo de entrenadores completado (máximo " + max + ")";
                default -> "Cupo de rol completado";
            });
        }
    }

    private UsuarioSistema crearEntidad(UsuarioSistemaRequestDTO dto, String encoded) {
        return switch (dto.getRol()) {
            case ADMINISTRADOR -> {
                Administrador a = new Administrador();
                copiarCampos(a, dto, encoded);
                yield administradorRepository.save(a);
            }
            case SECRETARIA -> {
                Secretaria s = new Secretaria();
                copiarCampos(s, dto, encoded);
                s.setTurno(dto.getTurno() != null ? dto.getTurno() : Turno.MANANA);
                yield secretariaRepository.save(s);
            }
            case ENTRENADOR -> {
                Entrenador e = new Entrenador();
                copiarCampos(e, dto, encoded);
                e.setEspecialidad(dto.getEspecialidad() != null && !dto.getEspecialidad().isBlank() ? dto.getEspecialidad().trim() : "General");
                e.setSalario(dto.getSalario() != null ? dto.getSalario() : 0);
                e.setCantidadClientesActivos(0);
                yield entrenadorRepository.save(e);
            }
        };
    }

    private void copiarCampos(UsuarioSistema u, UsuarioSistemaRequestDTO dto, String encoded) {
        u.setTipoDeDocumento(dto.getTipoDeDocumento());
        u.setNumeroDeDocumento(dto.getNumeroDeDocumento());
        u.setNombreCompleto(dto.getNombreCompleto());
        u.setTelefono(dto.getTelefono());
        u.setCorreoElectronico(dto.getCorreoElectronico());
        u.setContrasena(encoded);
        u.setRol(dto.getRol());
        u.setEstado(true);
    }

    /** Actualiza campos propios del rol (especialidad/salario/turno) sin cambiar el rol. */
    private void aplicarCamposPorRol(UsuarioSistema existente, UsuarioSistemaRequestDTO dto) {
        if (existente instanceof Entrenador entrenador) {
            if (dto.getEspecialidad() != null && !dto.getEspecialidad().isBlank()) {
                entrenador.setEspecialidad(dto.getEspecialidad().trim());
            }
            if (dto.getSalario() != null) {
                if (dto.getSalario() < 0) {
                    throw new RuntimeException("El salario no puede ser negativo");
                }
                entrenador.setSalario(dto.getSalario());
            }
        } else if (existente instanceof Secretaria secretaria) {
            if (dto.getTurno() != null) {
                secretaria.setTurno(dto.getTurno());
            }
        }
    }
}
