<?php
declare(strict_types=1);

/**
 * Controlador de Disponibilidad Docente (/api/disponibilidad).
 */
final class DisponibilidadController
{
    private const DIAS_VALIDOS = [
        'Lunes',
        'Martes',
        'Miércoles',
        'Jueves',
        'Viernes',
        'Sábado',
    ];

    public static function listar(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);

        $docenteId = isset($_GET['docente_id']) && $_GET['docente_id'] !== '' ? (int) $_GET['docente_id'] : null;
        $diaSemana = isset($_GET['dia_semana']) && $_GET['dia_semana'] !== '' ? trim((string) $_GET['dia_semana']) : null;
        $soloDisponible = filter_var($_GET['solo_disponible'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $where = [];
        $params = [];

        if ($docenteId !== null) {
            $where[] = 'docente_id = :docente_id';
            $params['docente_id'] = $docenteId;
        }
        if ($diaSemana !== null) {
            if (!in_array($diaSemana, self::DIAS_VALIDOS, true)) {
                Response::error(400, 'Día de la semana no válido');
            }
            $where[] = 'dia_semana = :dia_semana';
            $params['dia_semana'] = $diaSemana;
        }
        if ($soloDisponible) {
            $where[] = 'disponible = 1';
        }

        $sql = 'SELECT id, docente_id, dia_semana, hora_inicio, hora_fin, disponible, notas
                FROM disponibilidad_docente';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= " ORDER BY FIELD(dia_semana, 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'), hora_inicio ASC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $docentesMap = Formatters::fetchDocentesMap($pdo);
        $out = [];
        foreach ($rows as $row) {
            $out[] = Formatters::disponibilidad($row, $docentesMap[(int) $row['docente_id']] ?? null);
        }

        Response::json($out);
    }

    public static function agregar(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);
        $body = Response::body();

        $docenteId = isset($body['docente_id']) ? (int) $body['docente_id'] : 0;
        $diaSemana = trim((string) ($body['dia_semana'] ?? ''));
        $horaInicio = Formatters::normalizeTime($body['hora_inicio'] ?? null);
        $horaFin = Formatters::normalizeTime($body['hora_fin'] ?? null);
        $notas = Formatters::nullableString($body['notas'] ?? null);

        if ($docenteId <= 0) {
            Response::error(400, 'Debe indicar un docente válido');
        }
        if (!in_array($diaSemana, self::DIAS_VALIDOS, true)) {
            Response::error(400, 'Día de la semana no válido');
        }
        if ($horaInicio === null || $horaFin === null) {
            Response::error(400, 'Formato de hora inválido (use HH:MM o HH:MM:SS)');
        }
        if ($horaFin <= $horaInicio) {
            Response::error(422, 'La hora de fin debe ser posterior a la hora de inicio');
        }

        $docStmt = $pdo->prepare(
            'SELECT id, nombre, apellido_paterno, apellido_materno, cedula_profesional,
                    grado_academico, correo, telefono, especialidad, activo
             FROM docentes WHERE id = :id LIMIT 1'
        );
        $docStmt->execute(['id' => $docenteId]);
        $docRow = $docStmt->fetch();
        if (!$docRow) {
            Response::error(404, 'Docente no encontrado');
        }

        // Validación de solapamiento de horario del mismo docente en el mismo día
        $overlapStmt = $pdo->prepare(
            'SELECT hora_inicio, hora_fin FROM disponibilidad_docente
             WHERE docente_id = :docente_id
               AND dia_semana = :dia_semana
               AND hora_inicio < :hora_fin
               AND hora_fin > :hora_inicio
             LIMIT 1'
        );
        $overlapStmt->execute([
            'docente_id'  => $docenteId,
            'dia_semana'  => $diaSemana,
            'hora_inicio' => $horaInicio,
            'hora_fin'    => $horaFin,
        ]);
        $solapado = $overlapStmt->fetch();
        if ($solapado) {
            Response::error(
                409,
                "El docente ya tiene un bloque que se solapa ({$solapado['hora_inicio']} - {$solapado['hora_fin']})"
            );
        }

        $insert = $pdo->prepare(
            'INSERT INTO disponibilidad_docente (docente_id, dia_semana, hora_inicio, hora_fin, disponible, notas)
             VALUES (:docente_id, :dia_semana, :hora_inicio, :hora_fin, 1, :notas)'
        );
        $insert->execute([
            'docente_id'  => $docenteId,
            'dia_semana'  => $diaSemana,
            'hora_inicio' => $horaInicio,
            'hora_fin'    => $horaFin,
            'notas'       => $notas,
        ]);

        $newId = (int) $pdo->lastInsertId();
        $row = self::findOr404($pdo, $newId);
        Response::json(Formatters::disponibilidad($row, Formatters::docente($docRow)), 201);
    }

    public static function actualizar(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAuth($pdo);
        self::findOr404($pdo, $id);
        $body = Response::body();

        $fields = [];
        $params = ['id' => $id];

        if (array_key_exists('disponible', $body) && $body['disponible'] !== null) {
            $fields[] = 'disponible = :disponible';
            $params['disponible'] = (bool) $body['disponible'] ? 1 : 0;
        }
        if (array_key_exists('notas', $body)) {
            $fields[] = 'notas = :notas';
            $params['notas'] = Formatters::nullableString($body['notas']);
        }

        if ($fields !== []) {
            $sql = 'UPDATE disponibilidad_docente SET ' . implode(', ', $fields) . ' WHERE id = :id';
            $pdo->prepare($sql)->execute($params);
        }

        $updated = self::findOr404($pdo, $id);
        $docStmt = $pdo->prepare(
            'SELECT id, nombre, apellido_paterno, apellido_materno, cedula_profesional,
                    grado_academico, correo, telefono, especialidad, activo
             FROM docentes WHERE id = :id LIMIT 1'
        );
        $docStmt->execute(['id' => (int) $updated['docente_id']]);
        $docRow = $docStmt->fetch();

        Response::json(Formatters::disponibilidad($updated, $docRow ? Formatters::docente($docRow) : null));
    }

    public static function eliminar(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAuth($pdo);
        self::findOr404($pdo, $id);
        $pdo->prepare('DELETE FROM disponibilidad_docente WHERE id = :id')->execute(['id' => $id]);
        Response::noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private static function findOr404(PDO $pdo, int $id): array
    {
        $stmt = $pdo->prepare(
            'SELECT id, docente_id, dia_semana, hora_inicio, hora_fin, disponible, notas
             FROM disponibilidad_docente WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error(404, 'Registro no encontrado');
        }
        return $row;
    }
}
