<?php
declare(strict_types=1);

/**
 * Formateadores tipados para garantizar compatibilidad exacta con los schemas Pydantic/React.
 */
final class Formatters
{
    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function modalidad(array $row): array
    {
        return [
            'id'          => (int) $row['id'],
            'nombre'      => (string) $row['nombre'],
            'descripcion' => $row['descripcion'] !== null ? (string) $row['descripcion'] : null,
            'activa'      => (bool) $row['activa'],
        ];
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    public static function docente(array $row): array
    {
        return [
            'id'                 => (int) $row['id'],
            'nombre'             => (string) $row['nombre'],
            'apellido_paterno'   => (string) $row['apellido_paterno'],
            'apellido_materno'   => $row['apellido_materno'] !== null ? (string) $row['apellido_materno'] : null,
            'cedula_profesional' => $row['cedula_profesional'] !== null ? (string) $row['cedula_profesional'] : null,
            'grado_academico'    => $row['grado_academico'] !== null ? (string) $row['grado_academico'] : null,
            'correo'             => $row['correo'] !== null ? (string) $row['correo'] : null,
            'telefono'           => $row['telefono'] !== null ? (string) $row['telefono'] : null,
            'especialidad'       => $row['especialidad'] !== null ? (string) $row['especialidad'] : null,
            'activo'             => (bool) $row['activo'],
        ];
    }

    /**
     * @param array<string, mixed>      $row
     * @param array<string, mixed>|null $modalidad
     * @return array<string, mixed>
     */
    public static function alumno(array $row, ?array $modalidad = null): array
    {
        return [
            'id'               => (int) $row['id'],
            'matricula'        => (string) $row['matricula'],
            'nombre'           => (string) $row['nombre'],
            'apellido_paterno' => (string) $row['apellido_paterno'],
            'apellido_materno' => $row['apellido_materno'] !== null ? (string) $row['apellido_materno'] : null,
            'correo'           => $row['correo'] !== null ? (string) $row['correo'] : null,
            'telefono'         => $row['telefono'] !== null ? (string) $row['telefono'] : null,
            'carrera'          => $row['carrera'] !== null ? (string) $row['carrera'] : null,
            'modalidad_id'     => $row['modalidad_id'] !== null ? (int) $row['modalidad_id'] : null,
            'modalidad'        => $modalidad,
            'estado'           => (string) $row['estado'],
            'periodo'          => $row['periodo'] !== null ? (string) $row['periodo'] : null,
            'observaciones'    => $row['observaciones'] !== null ? (string) $row['observaciones'] : null,
            'created_at'       => $row['created_at'] !== null ? (string) $row['created_at'] : null,
        ];
    }

    /**
     * @param array<string, mixed>      $row
     * @param array<string, mixed>|null $docente
     * @return array<string, mixed>
     */
    public static function disponibilidad(array $row, ?array $docente = null): array
    {
        return [
            'id'          => (int) $row['id'],
            'docente_id'  => (int) $row['docente_id'],
            'docente'     => $docente,
            'dia_semana'  => (string) $row['dia_semana'],
            'hora_inicio' => (string) $row['hora_inicio'],
            'hora_fin'    => (string) $row['hora_fin'],
            'disponible'  => (bool) $row['disponible'],
            'notas'       => $row['notas'] !== null ? (string) $row['notas'] : null,
        ];
    }

    /**
     * Convierte cadenas vacías a null y recorta espacios.
     */
    public static function nullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $s = trim((string) $value);
        return $s === '' ? null : $s;
    }

    /**
     * Normaliza horas a formato HH:MM:SS y valida sintaxis.
     */
    public static function normalizeTime(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $s = trim((string) $value);
        if (preg_match('/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/', $s, $m)) {
            $sec = $m[3] ?? '00';
            return sprintf('%s:%s:%s', $m[1], $m[2], $sec);
        }
        return null;
    }

    /**
     * Carga un mapa id => ModalidadOut para evitar consultas N+1.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function fetchModalidadesMap(PDO $pdo): array
    {
        $rows = $pdo->query('SELECT id, nombre, descripcion, activa FROM modalidades')->fetchAll();
        $map = [];
        foreach ($rows as $row) {
            $map[(int) $row['id']] = self::modalidad($row);
        }
        return $map;
    }

    /**
     * Carga un mapa id => DocenteOut para evitar consultas N+1.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function fetchDocentesMap(PDO $pdo): array
    {
        $rows = $pdo->query(
            'SELECT id, nombre, apellido_paterno, apellido_materno, cedula_profesional,
                    grado_academico, correo, telefono, especialidad, activo
             FROM docentes'
        )->fetchAll();
        $map = [];
        foreach ($rows as $row) {
            $map[(int) $row['id']] = self::docente($row);
        }
        return $map;
    }

    /**
     * Hidrata una lista de filas de `asignaciones` con alumno (y modalidad) + docentes del jurado.
     *
     * @param array<int, array<string, mixed>> $rows
     * @return array<int, array<string, mixed>>
     */
    public static function hydrateAsignaciones(PDO $pdo, array $rows): array
    {
        if ($rows === []) {
            return [];
        }

        $modalidadesMap = self::fetchModalidadesMap($pdo);
        $docentesMap = self::fetchDocentesMap($pdo);

        $alumnoIds = array_values(array_unique(array_map(static fn($r) => (int) $r['alumno_id'], $rows)));
        $placeholders = implode(',', array_fill(0, count($alumnoIds), '?'));
        $stmtAlu = $pdo->prepare(
            "SELECT id, matricula, nombre, apellido_paterno, apellido_materno, correo, telefono,
                    carrera, modalidad_id, estado, periodo, observaciones, created_at
             FROM alumnos WHERE id IN ($placeholders)"
        );
        $stmtAlu->execute($alumnoIds);
        $alumnosMap = [];
        foreach ($stmtAlu->fetchAll() as $aRow) {
            $modId = $aRow['modalidad_id'] !== null ? (int) $aRow['modalidad_id'] : null;
            $alumnosMap[(int) $aRow['id']] = self::alumno(
                $aRow,
                $modId !== null ? ($modalidadesMap[$modId] ?? null) : null
            );
        }

        $result = [];
        foreach ($rows as $row) {
            $asesorId = $row['docente_asesor_id'] !== null ? (int) $row['docente_asesor_id'] : null;
            $sin1Id   = $row['docente_sinodal1_id'] !== null ? (int) $row['docente_sinodal1_id'] : null;
            $sin2Id   = $row['docente_sinodal2_id'] !== null ? (int) $row['docente_sinodal2_id'] : null;

            $result[] = [
                'id'                  => (int) $row['id'],
                'alumno_id'           => (int) $row['alumno_id'],
                'alumno'              => $alumnosMap[(int) $row['alumno_id']] ?? null,
                'docente_asesor_id'   => $asesorId,
                'docente_asesor'      => $asesorId !== null ? ($docentesMap[$asesorId] ?? null) : null,
                'docente_sinodal1_id' => $sin1Id,
                'docente_sinodal1'    => $sin1Id !== null ? ($docentesMap[$sin1Id] ?? null) : null,
                'docente_sinodal2_id' => $sin2Id,
                'docente_sinodal2'    => $sin2Id !== null ? ($docentesMap[$sin2Id] ?? null) : null,
                'fecha'               => (string) $row['fecha'],
                'hora_inicio'         => (string) $row['hora_inicio'],
                'hora_fin'            => (string) $row['hora_fin'],
                'aula'                => $row['aula'] !== null ? (string) $row['aula'] : null,
                'estado'              => (string) $row['estado'],
                'observaciones'       => $row['observaciones'] !== null ? (string) $row['observaciones'] : null,
                'created_at'          => $row['created_at'] !== null ? (string) $row['created_at'] : null,
            ];
        }

        return $result;
    }
}
