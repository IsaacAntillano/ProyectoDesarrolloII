package com.victuscaf.gimnasio.repository;

import com.victuscaf.gimnasio.models.ConfiguracionCupos;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ConfiguracionCuposRepository extends JpaRepository<ConfiguracionCupos, Long> {
}
