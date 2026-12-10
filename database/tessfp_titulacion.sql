-- ============================================================================
-- Sistema de Gestión de Titulación — División de Ingeniería en Informática
-- Tecnológico de Estudios Superiores de San Felipe del Progreso (TESSFP)
-- Base de Datos: MySQL 8.0+ / MariaDB 10.4+ (phpMyAdmin Ready)
-- Motor: InnoDB | Codificación: utf8mb4_unicode_ci
-- ============================================================================

-- Si vas a crear la base de datos manualmente desde cero (opcional en cPanel/phpMyAdmin,
-- descomenta las dos líneas siguientes si tienes privilegios CREATE DATABASE):
-- CREATE DATABASE IF NOT EXISTS `tessfp_titulacion`
--   CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE `tessfp_titulacion`;

SET NAMES utf8mb4;
SET time_zone = '-06:00';
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. Tabla: usuarios_sistema
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `usuarios_sistema` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `nombre_completo` VARCHAR(150) NOT NULL,
  `hashed_password` VARCHAR(255) NOT NULL,
  `rol` ENUM('ADMIN', 'SECRETARIA') NOT NULL DEFAULT 'SECRETARIA',
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_usuarios_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabla: modalidades
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `modalidades` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(100) NOT NULL,
  `descripcion` VARCHAR(500) DEFAULT NULL,
  `activa` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_modalidades_nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabla: docentes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `docentes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(100) NOT NULL,
  `apellido_paterno` VARCHAR(100) NOT NULL,
  `apellido_materno` VARCHAR(100) DEFAULT NULL,
  `cedula_profesional` VARCHAR(50) DEFAULT NULL,
  `grado_academico` VARCHAR(20) DEFAULT NULL,
  `correo` VARCHAR(150) DEFAULT NULL,
  `telefono` VARCHAR(20) DEFAULT NULL,
  `especialidad` VARCHAR(200) DEFAULT 'Ingeniería en Informática',
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_docentes_cedula` (`cedula_profesional`),
  KEY `idx_docentes_apellido` (`apellido_paterno`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Tabla: alumnos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `alumnos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `matricula` VARCHAR(20) NOT NULL,
  `nombre` VARCHAR(100) NOT NULL,
  `apellido_paterno` VARCHAR(100) NOT NULL,
  `apellido_materno` VARCHAR(100) DEFAULT NULL,
  `correo` VARCHAR(150) DEFAULT NULL,
  `telefono` VARCHAR(20) DEFAULT NULL,
  `carrera` VARCHAR(150) NOT NULL DEFAULT 'Ingeniería Informática',
  `modalidad_id` INT UNSIGNED DEFAULT NULL,
  `estado` ENUM('REGISTRADO', 'EN_PROCESO', 'DEFENSA_PROGRAMADA', 'TITULADO', 'RECHAZADO') NOT NULL DEFAULT 'REGISTRADO',
  `periodo` VARCHAR(20) DEFAULT NULL,
  `observaciones` VARCHAR(500) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_alumnos_matricula` (`matricula`),
  KEY `idx_alumnos_modalidad` (`modalidad_id`),
  KEY `idx_alumnos_estado` (`estado`),
  KEY `idx_alumnos_apellido` (`apellido_paterno`, `nombre`),
  CONSTRAINT `fk_alumnos_modalidad`
    FOREIGN KEY (`modalidad_id`) REFERENCES `modalidades` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Tabla: disponibilidad_docente
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `disponibilidad_docente` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `docente_id` INT UNSIGNED NOT NULL,
  `dia_semana` ENUM('Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado') NOT NULL,
  `hora_inicio` TIME NOT NULL,
  `hora_fin` TIME NOT NULL,
  `disponible` TINYINT(1) NOT NULL DEFAULT 1,
  `notas` VARCHAR(300) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_disp_docente_dia` (`docente_id`, `dia_semana`),
  CONSTRAINT `fk_disp_docente`
    FOREIGN KEY (`docente_id`) REFERENCES `docentes` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Tabla: asignaciones (Defensas / Actos Recepcionales)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `asignaciones` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `alumno_id` INT UNSIGNED NOT NULL,
  `docente_asesor_id` INT UNSIGNED DEFAULT NULL,
  `docente_sinodal1_id` INT UNSIGNED DEFAULT NULL,
  `docente_sinodal2_id` INT UNSIGNED DEFAULT NULL,
  `fecha` DATE NOT NULL,
  `hora_inicio` TIME NOT NULL,
  `hora_fin` TIME NOT NULL,
  `aula` VARCHAR(50) DEFAULT NULL,
  `estado` ENUM('PENDIENTE', 'CONFIRMADA', 'REALIZADA', 'CANCELADA') NOT NULL DEFAULT 'PENDIENTE',
  `observaciones` VARCHAR(500) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_asig_alumno` (`alumno_id`),
  KEY `idx_asig_fecha_estado` (`fecha`, `estado`),
  KEY `idx_asig_asesor` (`docente_asesor_id`),
  KEY `idx_asig_sinodal1` (`docente_sinodal1_id`),
  KEY `idx_asig_sinodal2` (`docente_sinodal2_id`),
  CONSTRAINT `fk_asig_alumno`
    FOREIGN KEY (`alumno_id`) REFERENCES `alumnos` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_asig_asesor`
    FOREIGN KEY (`docente_asesor_id`) REFERENCES `docentes` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_asig_sinodal1`
    FOREIGN KEY (`docente_sinodal1_id`) REFERENCES `docentes` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_asig_sinodal2`
    FOREIGN KEY (`docente_sinodal2_id`) REFERENCES `docentes` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- DATOS INICIALES (SEED OFICIAL TESSFP — IDEMPOTENTE CON INSERT IGNORE)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Usuarios administrativos base (hashes bcrypt $2y$10$ compatibles con password_verify)
--   jefa.division  /  Tessfep2024!      (ADMIN)
--   secretaria     /  Secretaria2024!   (SECRETARIA)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `usuarios_sistema` (`id`, `username`, `nombre_completo`, `hashed_password`, `rol`, `activo`) VALUES
  (1, 'jefa.division', 'Jefa de División — Ing. Informática TESSFP', '$2y$10$FExECtPAPJ4rM3dQRw9pYO6w.jlBIpB1euq47TaAyxTBspngJk5NC', 'ADMIN', 1),
  (2, 'secretaria', 'Secretaria — División Ing. Informática TESSFP', '$2y$10$GNp9ntJ62YIU3ZK1SgG5EexT1j7ja7v/FgdBoJAW8/Yc5ei0eieju', 'SECRETARIA', 1);

-- ----------------------------------------------------------------------------
-- 6 Modalidades Oficiales de Titulación del TecNM
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `modalidades` (`id`, `nombre`, `descripcion`, `activa`) VALUES
  (1, 'DUAL', 'Titulación en modalidad dual, combinando formación académica y empresarial.', 1),
  (2, 'ESTANCIA', 'Titulación mediante estancia profesional en empresa u organización.', 1),
  (3, 'INFORME TÉCNICO', 'Elaboración y presentación de un informe técnico documentado.', 1),
  (4, 'PROYECTO DE INNOVACIÓN', 'Desarrollo de un proyecto innovador con impacto tecnológico o social.', 1),
  (5, 'RESIDENCIA', 'Titulación a través de residencia profesional.', 1),
  (6, 'TESIS', 'Investigación y elaboración de tesis para obtención del título.', 1);

-- ----------------------------------------------------------------------------
-- Plantilla Oficial: 21 Docentes de la División de Ingeniería en Informática (TESSFP)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `docentes` (`id`, `grado_academico`, `nombre`, `apellido_paterno`, `apellido_materno`, `cedula_profesional`, `correo`, `telefono`, `especialidad`, `activo`) VALUES
  (1,  'MTRA.', 'Guillermina',      'Reyes',     'Juárez',     '10887470', NULL, NULL, 'Ingeniería en Informática', 1),
  (2,  'MTRA.', 'Ana Luisa',        'Ramírez',   'Noriega',    '9498545',  NULL, NULL, 'Ingeniería en Informática', 1),
  (3,  'ING.',  'José Luis',        'García',    'Morales',    '4751841',  NULL, NULL, 'Ingeniería en Informática', 1),
  (4,  'MTRA.', 'Martha Patricia',  'Sánchez',   'Guadarrama', '11923598', NULL, NULL, 'Ingeniería en Informática', 1),
  (5,  'MTRO.', 'Andrés Felipe',    'Eguía',     'Rodríguez',  '9120404',  NULL, NULL, 'Ingeniería en Informática', 1),
  (6,  'ING.',  'Lizeth',           'José',      'Ángeles',    '12679972', NULL, NULL, 'Ingeniería en Informática', 1),
  (7,  'ING.',  'Alondra Elvia',    'Gaspar',    'Bernal',     '13048261', NULL, NULL, 'Ingeniería en Informática', 1),
  (8,  'ING.',  'Annel Viridiana',  'Franco',    'Madrid',     '8391295',  NULL, NULL, 'Ingeniería en Informática', 1),
  (9,  'MTRO.', 'Miguel Ángel',     'López',     'Pérez',      '14011582', NULL, NULL, 'Ingeniería en Informática', 1),
  (10, 'ING.',  'David',            'Martínez',  'Eulogio',    NULL,       NULL, NULL, 'Ingeniería en Informática', 1),
  (11, 'ING.',  'Mayra',            'González',  'Benigno',    '13563397', NULL, NULL, 'Ingeniería en Informática', 1),
  (12, 'ING.',  'Mariana',          'Garduño',   'Hernández',  '14734275', NULL, NULL, 'Ingeniería en Informática', 1),
  (13, 'ING.',  'Cristina',         'Rojas',     'Cecilio',    '13316102', NULL, NULL, 'Ingeniería en Informática', 1),
  (14, 'ING.',  'Belen Guadalupe',  'Tapia',     'Mondragón',  '14869712', NULL, NULL, 'Ingeniería en Informática', 1),
  (15, 'ING.',  'Elizabeth',        'Escobar',   'López',      '13651349', NULL, NULL, 'Ingeniería en Informática', 1),
  (16, 'MTRO.', 'Alex',             'Ramírez',   'Galindo',    '10631069', NULL, NULL, 'Ingeniería en Informática', 1),
  (17, 'MTRA.', 'Azucena',          'Hernández', 'Crisóstomo', '13709978', NULL, NULL, 'Ingeniería en Informática', 1),
  (18, 'DR.',   'Octavio',          'Catarino',  'Aguilar',    '13722912', NULL, NULL, 'Ingeniería en Informática', 1),
  (19, 'ING.',  'Luis Ángel',       'González',  'Flores',     '12674736', NULL, NULL, 'Ingeniería en Informática', 1),
  (20, 'DR.',   'Jesús Alberto',    'García',    'Rojas',      '11642583', NULL, NULL, 'Ingeniería en Informática', 1),
  (21, 'MTRA.', 'Norma Elsa',       'Reyes',     'Piña',       '14123751', NULL, NULL, 'Ingeniería en Informática', 1);

-- ----------------------------------------------------------------------------
-- Bloques de Disponibilidad Base (primeros 10 docentes)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO `disponibilidad_docente` (`id`, `docente_id`, `dia_semana`, `hora_inicio`, `hora_fin`, `disponible`, `notas`) VALUES
  (1,  1,  'Lunes',     '09:00:00', '13:00:00', 1, 'Horario matutino de asesorías y sinodales'),
  (2,  2,  'Martes',    '10:00:00', '14:00:00', 1, 'Evaluación de proyectos de titulación'),
  (3,  3,  'Miércoles', '09:00:00', '13:00:00', 1, 'Revisiones y comité de titulación'),
  (4,  4,  'Jueves',    '11:00:00', '15:00:00', 1, 'Defensas programadas en sala'),
  (5,  5,  'Viernes',   '09:00:00', '13:00:00', 1, 'Jurado y actos recepcionales'),
  (6,  6,  'Lunes',     '09:00:00', '13:00:00', 1, 'Horario matutino de asesorías y sinodales'),
  (7,  7,  'Martes',    '10:00:00', '14:00:00', 1, 'Evaluación de proyectos de titulación'),
  (8,  8,  'Miércoles', '09:00:00', '13:00:00', 1, 'Revisiones y comité de titulación'),
  (9,  9,  'Jueves',    '11:00:00', '15:00:00', 1, 'Defensas programadas en sala'),
  (10, 10, 'Viernes',   '09:00:00', '13:00:00', 1, 'Jurado y actos recepcionales');

SET FOREIGN_KEY_CHECKS = 1;
