<?php
declare(strict_types=1);

/**
 * Controlador CRUD de Alumnos (/api/alumnos).
 */
final class AlumnosController
{
    private const ESTADOS_VALIDOS = [
        'REGISTRADO',
        'EN_PROCESO',
        'DEFENSA_PROGRAMADA',
        'TITULADO',
        'RECHAZADO',
    ];

    public static function listar(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);

        $modalidadId = isset($_GET['modalidad_id']) && $_GET['modalidad_id'] !== '' ? (int) $_GET['modalidad_id'] : null;
        $estado = isset($_GET['estado']) && $_GET['estado'] !== '' ? trim((string) $_GET['estado']) : null;
        $busqueda = isset($_GET['busqueda']) ? trim((string) $_GET['busqueda']) : '';
        $skip = max(0, (int) ($_GET['skip'] ?? 0));
        $limit = min(500, max(1, (int) ($_GET['limit'] ?? 200)));

        $where = [];
        $params = [];

        if ($modalidadId !== null) {
            $where[] = 'modalidad_id = :modalidad_id';
            $params['modalidad_id'] = $modalidadId;
        }
        if ($estado !== null) {
            if (!in_array($estado, self::ESTADOS_VALIDOS, true)) {
                Response::error(400, 'Estado de alumno no válido');
            }
            $where[] = 'estado = :estado';
            $params['estado'] = $estado;
        }
        if ($busqueda !== '') {
            $term = '%' . $busqueda . '%';
            $where[] = '(matricula LIKE :q1 OR nombre LIKE :q2 OR apellido_paterno LIKE :q3 OR apellido_materno LIKE :q4)';
            $params['q1'] = $term;
            $params['q2'] = $term;
            $params['q3'] = $term;
            $params['q4'] = $term;
        }

        $sql = 'SELECT id, matricula, nombre, apellido_paterno, apellido_materno, correo, telefono,
                       carrera, modalidad_id, estado, periodo, observaciones, created_at
                FROM alumnos';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= " ORDER BY apellido_paterno ASC, nombre ASC LIMIT {$limit} OFFSET {$skip}";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $modalidadesMap = Formatters::fetchModalidadesMap($pdo);
        $out = [];
        foreach ($rows as $row) {
            $modId = $row['modalidad_id'] !== null ? (int) $row['modalidad_id'] : null;
            $out[] = Formatters::alumno($row, $modId !== null ? ($modalidadesMap[$modId] ?? null) : null);
        }

        Response::json($out);
    }

    public static function buscarPorMatricula(PDO $pdo, string $matricula): void
    {
        AuthMiddleware::requireAuth($pdo);
        $norm = strtoupper(trim($matricula));

        $stmt = $pdo->prepare(
            'SELECT id, matricula, nombre, apellido_paterno, apellido_materno, correo, telefono,
                    carrera, modalidad_id, estado, periodo, observaciones, created_at
             FROM alumnos WHERE matricula = :m LIMIT 1'
        );
        $stmt->execute(['m' => $norm]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error(404, "No se encontró alumno con matrícula '{$matricula}'");
        }

        Response::json(self::hydrateOne($pdo, $row));
    }

    public static function obtener(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAuth($pdo);
        $row = self::findOr404($pdo, $id);
        Response::json(self::hydrateOne($pdo, $row));
    }

    public static function crear(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);
        $body = Response::body();

        $matricula = strtoupper(trim((string) ($body['matricula'] ?? '')));
        if (!preg_match('/^\d{8,12}$/', $matricula)) {
            Response::error(422, 'La matrícula debe tener entre 8 y 12 dígitos numéricos (ej. 10 dígitos)');
        }

        $nombre = trim((string) ($body['nombre'] ?? ''));
        $apellidoPaterno = trim((string) ($body['apellido_paterno'] ?? ''));
        if ($nombre === '' || $apellidoPaterno === '') {
            Response::error(400, 'Nombre y apellido paterno son obligatorios');
        }

        $chk = $pdo->prepare('SELECT id FROM alumnos WHERE matricula = :m LIMIT 1');
        $chk->execute(['m' => $matricula]);
        if ($chk->fetch()) {
            Response::error(400, "Ya existe un alumno con matrícula '{$matricula}'");
        }

        $modalidadId = isset($body['modalidad_id']) && $body['modalidad_id'] !== '' && $body['modalidad_id'] !== null
            ? (int) $body['modalidad_id']
            : null;
        self::validarModalidad($pdo, $modalidadId);

        $stmt = $pdo->prepare(
            'INSERT INTO alumnos
                (matricula, nombre, apellido_paterno, apellido_materno, correo, telefono, carrera, modalidad_id, estado, periodo, observaciones)
             VALUES
                (:matricula, :nombre, :apellido_paterno, :apellido_materno, :correo, :telefono, :carrera, :modalidad_id, :estado, :periodo, :observaciones)'
        );
        $stmt->execute([
            'matricula'        => $matricula,
            'nombre'           => $nombre,
            'apellido_paterno' => $apellidoPaterno,
            'apellido_materno' => Formatters::nullableString($body['apellido_materno'] ?? null),
            'correo'           => Formatters::nullableString($body['correo'] ?? null),
            'telefono'         => Formatters::nullableString($body['telefono'] ?? null),
            'carrera'          => Formatters::nullableString($body['carrera'] ?? null) ?? 'Ingeniería Informática',
            'modalidad_id'     => $modalidadId,
            'estado'           => 'REGISTRADO',
            'periodo'          => Formatters::nullableString($body['periodo'] ?? null),
            'observaciones'    => Formatters::nullableString($body['observaciones'] ?? null),
        ]);

        $created = self::findOr404($pdo, (int) $pdo->lastInsertId());
        Response::json(self::hydrateOne($pdo, $created), 201);
    }

    public static function actualizar(PDO $pdo, int $id): void
    {
        $user = AuthMiddleware::requireAuth($pdo);
        self::findOr404($pdo, $id);
        $body = Response::body();

        if (array_key_exists('estado', $body) && $body['estado'] !== null) {
            $nuevoEstado = trim((string) $body['estado']);
            if (!in_array($nuevoEstado, self::ESTADOS_VALIDOS, true)) {
                Response::error(400, 'Estado de alumno no válido');
            }
            if (in_array($nuevoEstado, ['TITULADO', 'RECHAZADO'], true) && $user['rol'] !== 'ADMIN') {
                Response::error(403, 'Solo la Jefa de División puede marcar un alumno como TITULADO o RECHAZADO');
            }
        }

        $fields = [];
        $params = ['id' => $id];

        $stringCols = [
            'nombre', 'apellido_paterno', 'apellido_materno',
            'correo', 'telefono', 'carrera', 'periodo', 'observaciones',
        ];
        foreach ($stringCols as $col) {
            if (array_key_exists($col, $body)) {
                $val = Formatters::nullableString($body[$col]);
                if (in_array($col, ['nombre', 'apellido_paterno'], true) && $val === null) {
                    Response::error(400, "El campo '{$col}' no puede quedar vacío");
                }
                $fields[] = "{$col} = :{$col}";
                $params[$col] = $val;
            }
        }

        if (array_key_exists('modalidad_id', $body)) {
            $modalidadId = ($body['modalidad_id'] !== null && $body['modalidad_id'] !== '')
                ? (int) $body['modalidad_id']
                : null;
            self::validarModalidad($pdo, $modalidadId);
            $fields[] = 'modalidad_id = :modalidad_id';
            $params['modalidad_id'] = $modalidadId;
        }

        if (array_key_exists('estado', $body) && $body['estado'] !== null) {
            $fields[] = 'estado = :estado';
            $params['estado'] = trim((string) $body['estado']);
        }

        if ($fields !== []) {
            $sql = 'UPDATE alumnos SET ' . implode(', ', $fields) . ' WHERE id = :id';
            $pdo->prepare($sql)->execute($params);
        }

        $updated = self::findOr404($pdo, $id);
        Response::json(self::hydrateOne($pdo, $updated));
    }

    public static function eliminar(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAdmin($pdo);
        self::findOr404($pdo, $id);
        $pdo->prepare('DELETE FROM alumnos WHERE id = :id')->execute(['id' => $id]);
        Response::noContent();
    }

    private static function validarModalidad(PDO $pdo, ?int $modalidadId): void
    {
        if ($modalidadId === null) {
            return;
        }
        $stmt = $pdo->prepare('SELECT id FROM modalidades WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $modalidadId]);
        if (!$stmt->fetch()) {
            Response::error(400, 'La modalidad indicada no existe');
        }
    }

    /**
     * @return array<string, mixed>
     */
    private static function findOr404(PDO $pdo, int $id): array
    {
        $stmt = $pdo->prepare(
            'SELECT id, matricula, nombre, apellido_paterno, apellido_materno, correo, telefono,
                    carrera, modalidad_id, estado, periodo, observaciones, created_at
             FROM alumnos WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error(404, 'Alumno no encontrado');
        }
        return $row;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function hydrateOne(PDO $pdo, array $row): array
    {
        $modalidad = null;
        if ($row['modalidad_id'] !== null) {
            $stmt = $pdo->prepare('SELECT id, nombre, descripcion, activa FROM modalidades WHERE id = :id LIMIT 1');
            $stmt->execute(['id' => (int) $row['modalidad_id']]);
            $mRow = $stmt->fetch();
            if ($mRow) {
                $modalidad = Formatters::modalidad($mRow);
            }
        }
        return Formatters::alumno($row, $modalidad);
    }
}
