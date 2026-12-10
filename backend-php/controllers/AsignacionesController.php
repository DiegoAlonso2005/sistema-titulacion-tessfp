<?php
declare(strict_types=1);

/**
 * Controlador de Asignaciones / Defensas de Titulación (/api/asignaciones).
 * Incluye validación completa de disponibilidad declarada, empalmes de sinodales y ocupación de aula.
 */
final class AsignacionesController
{
    private const ESTADOS_VALIDOS = ['PENDIENTE', 'CONFIRMADA', 'REALIZADA', 'CANCELADA'];
    private const ESTADOS_ACTIVOS = ['PENDIENTE', 'CONFIRMADA'];

    public static function listar(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);

        $estado = isset($_GET['estado']) && $_GET['estado'] !== '' ? trim((string) $_GET['estado']) : null;
        $fecha = isset($_GET['fecha']) && $_GET['fecha'] !== '' ? trim((string) $_GET['fecha']) : null;
        $skip = max(0, (int) ($_GET['skip'] ?? 0));
        $limit = min(500, max(1, (int) ($_GET['limit'] ?? 200)));

        $where = [];
        $params = [];

        if ($estado !== null) {
            if (!in_array($estado, self::ESTADOS_VALIDOS, true)) {
                Response::error(400, 'Estado de defensa no válido');
            }
            $where[] = 'estado = :estado';
            $params['estado'] = $estado;
        }
        if ($fecha !== null) {
            if (!self::isValidDate($fecha)) {
                Response::error(400, 'Formato de fecha inválido (use YYYY-MM-DD)');
            }
            $where[] = 'fecha = :fecha';
            $params['fecha'] = $fecha;
        }

        $sql = 'SELECT id, alumno_id, docente_asesor_id, docente_sinodal1_id, docente_sinodal2_id,
                       fecha, hora_inicio, hora_fin, aula, estado, observaciones, created_at
                FROM asignaciones';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= " ORDER BY fecha ASC, hora_inicio ASC LIMIT {$limit} OFFSET {$skip}";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        Response::json(Formatters::hydrateAsignaciones($pdo, $rows));
    }

    public static function obtener(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAuth($pdo);
        $row = self::findOr404($pdo, $id);
        $hydrated = Formatters::hydrateAsignaciones($pdo, [$row]);
        Response::json($hydrated[0]);
    }

    public static function crear(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);
        $body = Response::body();

        $alumnoId = isset($body['alumno_id']) ? (int) $body['alumno_id'] : 0;
        $fecha = trim((string) ($body['fecha'] ?? ''));
        $horaInicio = Formatters::normalizeTime($body['hora_inicio'] ?? null);
        $horaFin = Formatters::normalizeTime($body['hora_fin'] ?? null);
        $aula = Formatters::nullableString($body['aula'] ?? null);
        $observaciones = Formatters::nullableString($body['observaciones'] ?? null);

        $asesorId = self::nullableInt($body['docente_asesor_id'] ?? null);
        $sinodal1Id = self::nullableInt($body['docente_sinodal1_id'] ?? null);
        $sinodal2Id = self::nullableInt($body['docente_sinodal2_id'] ?? null);

        if ($alumnoId <= 0) {
            Response::error(400, 'Debe seleccionar un alumno válido');
        }
        if (!self::isValidDate($fecha)) {
            Response::error(400, 'Formato de fecha inválido (use YYYY-MM-DD)');
        }
        if ($horaInicio === null || $horaFin === null) {
            Response::error(400, 'Formato de hora inválido (use HH:MM o HH:MM:SS)');
        }
        if ($horaFin <= $horaInicio) {
            Response::error(422, 'La hora de fin debe ser posterior a la hora de inicio');
        }

        // Verificar alumno
        $aluStmt = $pdo->prepare('SELECT id, modalidad_id, estado FROM alumnos WHERE id = :id LIMIT 1');
        $aluStmt->execute(['id' => $alumnoId]);
        $alumno = $aluStmt->fetch();
        if (!$alumno) {
            Response::error(404, 'Alumno no encontrado');
        }
        if (in_array((string) $alumno['estado'], ['TITULADO', 'RECHAZADO'], true)) {
            Response::error(400, "El alumno ya está {$alumno['estado']}");
        }
        if ($alumno['modalidad_id'] === null) {
            Response::error(400, 'Asigne una modalidad al alumno antes de programar su defensa');
        }

        // Verificar si ya tiene defensa activa
        $actStmt = $pdo->prepare(
            "SELECT id FROM asignaciones
             WHERE alumno_id = :aid AND estado IN ('PENDIENTE', 'CONFIRMADA')
             LIMIT 1"
        );
        $actStmt->execute(['aid' => $alumnoId]);
        if ($actStmt->fetch()) {
            Response::error(400, 'El alumno ya tiene una defensa programada activa');
        }

        // Validar docentes (existencia, disponibilidad que cubra el horario y no empalme con otras defensas)
        self::verificarDocentes(
            $pdo,
            [
                'Asesor'    => $asesorId,
                'Sinodal 1' => $sinodal1Id,
                'Sinodal 2' => $sinodal2Id,
            ],
            $fecha,
            $horaInicio,
            $horaFin,
            null
        );

        // Validar empalme de aula
        self::verificarAula($pdo, $aula, $fecha, $horaInicio, $horaFin, null);

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                'INSERT INTO asignaciones
                    (alumno_id, docente_asesor_id, docente_sinodal1_id, docente_sinodal2_id,
                     fecha, hora_inicio, hora_fin, aula, estado, observaciones)
                 VALUES
                    (:alumno_id, :asesor_id, :sinodal1_id, :sinodal2_id,
                     :fecha, :hora_inicio, :hora_fin, :aula, :estado, :observaciones)'
            );
            $ins->execute([
                'alumno_id'     => $alumnoId,
                'asesor_id'     => $asesorId,
                'sinodal1_id'   => $sinodal1Id,
                'sinodal2_id'   => $sinodal2Id,
                'fecha'         => $fecha,
                'hora_inicio'   => $horaInicio,
                'hora_fin'      => $horaFin,
                'aula'          => $aula,
                'estado'        => 'PENDIENTE',
                'observaciones' => $observaciones,
            ]);

            $newId = (int) $pdo->lastInsertId();

            $pdo->prepare("UPDATE alumnos SET estado = 'DEFENSA_PROGRAMADA' WHERE id = :id")
                ->execute(['id' => $alumnoId]);

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $created = self::findOr404($pdo, $newId);
        $hydrated = Formatters::hydrateAsignaciones($pdo, [$created]);
        Response::json($hydrated[0], 201);
    }

    public static function actualizar(PDO $pdo, int $id): void
    {
        $user = AuthMiddleware::requireAuth($pdo);
        $asig = self::findOr404($pdo, $id);
        $body = Response::body();

        if (in_array((string) $asig['estado'], ['CANCELADA', 'REALIZADA'], true)) {
            Response::error(400, "La defensa ya está {$asig['estado']} y no puede modificarse");
        }

        $nuevoEstado = array_key_exists('estado', $body) && $body['estado'] !== null
            ? trim((string) $body['estado'])
            : null;
        if ($nuevoEstado !== null) {
            if (!in_array($nuevoEstado, self::ESTADOS_VALIDOS, true)) {
                Response::error(400, 'Estado de defensa no válido');
            }
            if ($nuevoEstado === 'REALIZADA' && $user['rol'] !== 'ADMIN') {
                Response::error(403, 'Solo la Jefa de División puede marcar una defensa como REALIZADA');
            }
        }

        $fecha = array_key_exists('fecha', $body) && $body['fecha'] !== null
            ? trim((string) $body['fecha'])
            : (string) $asig['fecha'];
        if (!self::isValidDate($fecha)) {
            Response::error(400, 'Formato de fecha inválido (use YYYY-MM-DD)');
        }

        $horaInicio = array_key_exists('hora_inicio', $body) && $body['hora_inicio'] !== null
            ? Formatters::normalizeTime($body['hora_inicio'])
            : (string) $asig['hora_inicio'];
        $horaFin = array_key_exists('hora_fin', $body) && $body['hora_fin'] !== null
            ? Formatters::normalizeTime($body['hora_fin'])
            : (string) $asig['hora_fin'];

        if ($horaInicio === null || $horaFin === null) {
            Response::error(400, 'Formato de hora inválido');
        }
        if ($horaFin <= $horaInicio) {
            Response::error(400, 'La hora de fin debe ser posterior a la de inicio');
        }

        $asesorId = array_key_exists('docente_asesor_id', $body)
            ? self::nullableInt($body['docente_asesor_id'])
            : ($asig['docente_asesor_id'] !== null ? (int) $asig['docente_asesor_id'] : null);
        $sinodal1Id = array_key_exists('docente_sinodal1_id', $body)
            ? self::nullableInt($body['docente_sinodal1_id'])
            : ($asig['docente_sinodal1_id'] !== null ? (int) $asig['docente_sinodal1_id'] : null);
        $sinodal2Id = array_key_exists('docente_sinodal2_id', $body)
            ? self::nullableInt($body['docente_sinodal2_id'])
            : ($asig['docente_sinodal2_id'] !== null ? (int) $asig['docente_sinodal2_id'] : null);
        $aula = array_key_exists('aula', $body)
            ? Formatters::nullableString($body['aula'])
            : ($asig['aula'] !== null ? (string) $asig['aula'] : null);

        $clavesReprogramacion = [
            'fecha', 'hora_inicio', 'hora_fin', 'aula',
            'docente_asesor_id', 'docente_sinodal1_id', 'docente_sinodal2_id',
        ];
        $reprograma = false;
        foreach ($clavesReprogramacion as $k) {
            if (array_key_exists($k, $body)) {
                $reprograma = true;
                break;
            }
        }
        $cancela = ($nuevoEstado === 'CANCELADA');

        if ($reprograma && !$cancela) {
            self::verificarDocentes(
                $pdo,
                [
                    'Asesor'    => $asesorId,
                    'Sinodal 1' => $sinodal1Id,
                    'Sinodal 2' => $sinodal2Id,
                ],
                $fecha,
                $horaInicio,
                $horaFin,
                $id
            );
            self::verificarAula($pdo, $aula, $fecha, $horaInicio, $horaFin, $id);
        }

        $fields = [];
        $params = ['id' => $id];

        if (array_key_exists('docente_asesor_id', $body)) {
            $fields[] = 'docente_asesor_id = :docente_asesor_id';
            $params['docente_asesor_id'] = $asesorId;
        }
        if (array_key_exists('docente_sinodal1_id', $body)) {
            $fields[] = 'docente_sinodal1_id = :docente_sinodal1_id';
            $params['docente_sinodal1_id'] = $sinodal1Id;
        }
        if (array_key_exists('docente_sinodal2_id', $body)) {
            $fields[] = 'docente_sinodal2_id = :docente_sinodal2_id';
            $params['docente_sinodal2_id'] = $sinodal2Id;
        }
        if (array_key_exists('fecha', $body) && $body['fecha'] !== null) {
            $fields[] = 'fecha = :fecha';
            $params['fecha'] = $fecha;
        }
        if (array_key_exists('hora_inicio', $body) && $body['hora_inicio'] !== null) {
            $fields[] = 'hora_inicio = :hora_inicio';
            $params['hora_inicio'] = $horaInicio;
        }
        if (array_key_exists('hora_fin', $body) && $body['hora_fin'] !== null) {
            $fields[] = 'hora_fin = :hora_fin';
            $params['hora_fin'] = $horaFin;
        }
        if (array_key_exists('aula', $body)) {
            $fields[] = 'aula = :aula';
            $params['aula'] = $aula;
        }
        if ($nuevoEstado !== null) {
            $fields[] = 'estado = :estado';
            $params['estado'] = $nuevoEstado;
        }
        if (array_key_exists('observaciones', $body)) {
            $fields[] = 'observaciones = :observaciones';
            $params['observaciones'] = Formatters::nullableString($body['observaciones']);
        }

        $pdo->beginTransaction();
        try {
            if ($fields !== []) {
                $sql = 'UPDATE asignaciones SET ' . implode(', ', $fields) . ' WHERE id = :id';
                $pdo->prepare($sql)->execute($params);
            }

            if ($nuevoEstado === 'REALIZADA') {
                $pdo->prepare("UPDATE alumnos SET estado = 'TITULADO' WHERE id = :aid")
                    ->execute(['aid' => (int) $asig['alumno_id']]);
            } elseif ($nuevoEstado === 'CANCELADA') {
                $pdo->prepare("UPDATE alumnos SET estado = 'EN_PROCESO' WHERE id = :aid")
                    ->execute(['aid' => (int) $asig['alumno_id']]);
            }

            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $updated = self::findOr404($pdo, $id);
        $hydrated = Formatters::hydrateAsignaciones($pdo, [$updated]);
        Response::json($hydrated[0]);
    }

    public static function eliminar(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAdmin($pdo);
        $asig = self::findOr404($pdo, $id);

        $pdo->beginTransaction();
        try {
            if (in_array((string) $asig['estado'], self::ESTADOS_ACTIVOS, true)) {
                $pdo->prepare("UPDATE alumnos SET estado = 'EN_PROCESO' WHERE id = :aid")
                    ->execute(['aid' => (int) $asig['alumno_id']]);
            }
            $pdo->prepare('DELETE FROM asignaciones WHERE id = :id')->execute(['id' => $id]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Response::noContent();
    }

    /**
     * Valida cada docente asignado: sin duplicados, activo, con disponibilidad declarada
     * que cubra el horario completo y sin empalme con otra defensa PENDIENTE o CONFIRMADA.
     *
     * @param array<string, int|null> $docentes
     */
    private static function verificarDocentes(
        PDO $pdo,
        array $docentes,
        string $fecha,
        string $hIni,
        string $hFin,
        ?int $excluirId
    ): void {
        $ids = array_values(array_filter($docentes, static fn($v) => $v !== null));
        if (count($ids) !== count(array_unique($ids))) {
            Response::error(400, 'Un mismo docente no puede ocupar dos roles en la defensa');
        }

        $diaStr = self::obtenerDiaSemana($fecha);

        foreach ($docentes as $rol => $did) {
            if ($did === null) {
                continue;
            }

            $docStmt = $pdo->prepare(
                'SELECT id, nombre, apellido_paterno FROM docentes WHERE id = :id AND activo = 1 LIMIT 1'
            );
            $docStmt->execute(['id' => $did]);
            $doc = $docStmt->fetch();
            if (!$doc) {
                Response::error(404, "Docente ({$rol}) no encontrado o inactivo (ID {$did})");
            }
            $nombreDoc = "{$doc['nombre']} {$doc['apellido_paterno']}";

            // 1. Verificar disponibilidad semanal declarada que cubra todo el rango horario
            $dispStmt = $pdo->prepare(
                'SELECT id FROM disponibilidad_docente
                 WHERE docente_id = :did
                   AND dia_semana = :dia
                   AND disponible = 1
                   AND hora_inicio <= :h_ini
                   AND hora_fin >= :h_fin
                 LIMIT 1'
            );
            $dispStmt->execute([
                'did'   => $did,
                'dia'   => $diaStr,
                'h_ini' => $hIni,
                'h_fin' => $hFin,
            ]);
            if (!$dispStmt->fetch()) {
                Response::error(
                    409,
                    "{$rol} ({$nombreDoc}) no tiene disponibilidad registrada que cubra el {$diaStr} de {$hIni} a {$hFin}."
                );
            }

            // 2. Verificar empalme con otra defensa activa en la misma fecha y rango
            $sqlConflicto = "SELECT hora_inicio, hora_fin FROM asignaciones
                             WHERE fecha = :fecha
                               AND estado IN ('PENDIENTE', 'CONFIRMADA')
                               AND hora_inicio < :h_fin
                               AND hora_fin > :h_ini
                               AND (docente_asesor_id = :d1 OR docente_sinodal1_id = :d2 OR docente_sinodal2_id = :d3)";
            $paramsConf = [
                'fecha' => $fecha,
                'h_fin' => $hFin,
                'h_ini' => $hIni,
                'd1'    => $did,
                'd2'    => $did,
                'd3'    => $did,
            ];
            if ($excluirId !== null) {
                $sqlConflicto .= ' AND id != :excluir_id';
                $paramsConf['excluir_id'] = $excluirId;
            }
            $sqlConflicto .= ' LIMIT 1';

            $confStmt = $pdo->prepare($sqlConflicto);
            $confStmt->execute($paramsConf);
            $conflicto = $confStmt->fetch();
            if ($conflicto) {
                Response::error(
                    409,
                    "Conflicto: {$rol} ({$nombreDoc}) ya tiene una defensa el {$fecha} de {$conflicto['hora_inicio']} a {$conflicto['hora_fin']}."
                );
            }
        }
    }

    private static function verificarAula(
        PDO $pdo,
        ?string $aula,
        string $fecha,
        string $hIni,
        string $hFin,
        ?int $excluirId
    ): void {
        if ($aula === null || $aula === '') {
            return;
        }

        $sql = "SELECT id FROM asignaciones
                WHERE aula = :aula
                  AND fecha = :fecha
                  AND estado IN ('PENDIENTE', 'CONFIRMADA')
                  AND hora_inicio < :h_fin
                  AND hora_fin > :h_ini";
        $params = [
            'aula'  => $aula,
            'fecha' => $fecha,
            'h_fin' => $hFin,
            'h_ini' => $hIni,
        ];
        if ($excluirId !== null) {
            $sql .= ' AND id != :excluir_id';
            $params['excluir_id'] = $excluirId;
        }
        $sql .= ' LIMIT 1';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        if ($stmt->fetch()) {
            Response::error(409, "El aula '{$aula}' ya está ocupada en ese horario.");
        }
    }

    private static function obtenerDiaSemana(string $fecha): string
    {
        $dt = DateTimeImmutable::createFromFormat('!Y-m-d', $fecha);
        if (!$dt) {
            Response::error(400, 'Fecha inválida');
        }
        $mapa = [
            1 => 'Lunes',
            2 => 'Martes',
            3 => 'Miércoles',
            4 => 'Jueves',
            5 => 'Viernes',
            6 => 'Sábado',
            7 => 'Domingo',
        ];
        return $mapa[(int) $dt->format('N')];
    }

    private static function isValidDate(string $fecha): bool
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha)) {
            return false;
        }
        $dt = DateTimeImmutable::createFromFormat('!Y-m-d', $fecha);
        return $dt !== false && $dt->format('Y-m-d') === $fecha;
    }

    private static function nullableInt(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }
        $int = (int) $value;
        return $int > 0 ? $int : null;
    }

    /**
     * @return array<string, mixed>
     */
    private static function findOr404(PDO $pdo, int $id): array
    {
        $stmt = $pdo->prepare(
            'SELECT id, alumno_id, docente_asesor_id, docente_sinodal1_id, docente_sinodal2_id,
                    fecha, hora_inicio, hora_fin, aula, estado, observaciones, created_at
             FROM asignaciones WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error(404, 'Asignación no encontrada');
        }
        return $row;
    }
}
