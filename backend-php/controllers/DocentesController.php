<?php
declare(strict_types=1);

/**
 * Controlador CRUD de Docentes (/api/docentes).
 */
final class DocentesController
{
    public static function listar(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);

        $soloActivos = filter_var($_GET['solo_activos'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $busqueda = isset($_GET['busqueda']) ? trim((string) $_GET['busqueda']) : '';

        $where = [];
        $params = [];

        if ($soloActivos) {
            $where[] = 'activo = 1';
        }
        if ($busqueda !== '') {
            $term = '%' . $busqueda . '%';
            $where[] = '(nombre LIKE :q1 OR apellido_paterno LIKE :q2 OR apellido_materno LIKE :q3 OR cedula_profesional LIKE :q4)';
            $params['q1'] = $term;
            $params['q2'] = $term;
            $params['q3'] = $term;
            $params['q4'] = $term;
        }

        $sql = 'SELECT id, nombre, apellido_paterno, apellido_materno, cedula_profesional,
                       grado_academico, correo, telefono, especialidad, activo
                FROM docentes';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY apellido_paterno ASC, nombre ASC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        Response::json(array_map([Formatters::class, 'docente'], $rows));
    }

    public static function obtener(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAuth($pdo);
        $row = self::findOr404($pdo, $id);
        Response::json(Formatters::docente($row));
    }

    public static function crear(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);
        $body = Response::body();

        $nombre = trim((string) ($body['nombre'] ?? ''));
        $apellidoPaterno = trim((string) ($body['apellido_paterno'] ?? ''));
        if ($nombre === '' || $apellidoPaterno === '') {
            Response::error(400, 'Nombre y apellido paterno son obligatorios');
        }

        $cedula = Formatters::nullableString($body['cedula_profesional'] ?? null);
        if ($cedula !== null) {
            $chk = $pdo->prepare('SELECT id FROM docentes WHERE cedula_profesional = :c LIMIT 1');
            $chk->execute(['c' => $cedula]);
            if ($chk->fetch()) {
                Response::error(400, "Ya existe un docente con la cédula '{$cedula}'");
            }
        }

        $stmt = $pdo->prepare(
            'INSERT INTO docentes
                (nombre, apellido_paterno, apellido_materno, cedula_profesional, grado_academico, correo, telefono, especialidad, activo)
             VALUES
                (:nombre, :apellido_paterno, :apellido_materno, :cedula_profesional, :grado_academico, :correo, :telefono, :especialidad, 1)'
        );
        $stmt->execute([
            'nombre'             => $nombre,
            'apellido_paterno'   => $apellidoPaterno,
            'apellido_materno'   => Formatters::nullableString($body['apellido_materno'] ?? null),
            'cedula_profesional' => $cedula,
            'grado_academico'    => Formatters::nullableString($body['grado_academico'] ?? null),
            'correo'             => Formatters::nullableString($body['correo'] ?? null),
            'telefono'           => Formatters::nullableString($body['telefono'] ?? null),
            'especialidad'       => Formatters::nullableString($body['especialidad'] ?? null) ?? 'Ingeniería en Informática',
        ]);

        $created = self::findOr404($pdo, (int) $pdo->lastInsertId());
        Response::json(Formatters::docente($created), 201);
    }

    public static function actualizar(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAuth($pdo);
        $actual = self::findOr404($pdo, $id);
        $body = Response::body();

        if (array_key_exists('cedula_profesional', $body)) {
            $nuevaCedula = Formatters::nullableString($body['cedula_profesional']);
            if ($nuevaCedula !== null && $nuevaCedula !== $actual['cedula_profesional']) {
                $chk = $pdo->prepare('SELECT id FROM docentes WHERE cedula_profesional = :c AND id != :id LIMIT 1');
                $chk->execute(['c' => $nuevaCedula, 'id' => $id]);
                if ($chk->fetch()) {
                    Response::error(400, "Ya existe otro docente con la cédula '{$nuevaCedula}'");
                }
            }
        }

        $fields = [];
        $params = ['id' => $id];

        $stringCols = [
            'nombre', 'apellido_paterno', 'apellido_materno',
            'cedula_profesional', 'grado_academico', 'correo', 'telefono', 'especialidad',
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

        if (array_key_exists('activo', $body) && $body['activo'] !== null) {
            $fields[] = 'activo = :activo';
            $params['activo'] = (bool) $body['activo'] ? 1 : 0;
        }

        if ($fields !== []) {
            $sql = 'UPDATE docentes SET ' . implode(', ', $fields) . ' WHERE id = :id';
            $pdo->prepare($sql)->execute($params);
        }

        $updated = self::findOr404($pdo, $id);
        Response::json(Formatters::docente($updated));
    }

    public static function eliminar(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAdmin($pdo);
        self::findOr404($pdo, $id);

        $enUso = $pdo->prepare(
            'SELECT id FROM asignaciones
             WHERE docente_asesor_id = :d1 OR docente_sinodal1_id = :d2 OR docente_sinodal2_id = :d3
             LIMIT 1'
        );
        $enUso->execute(['d1' => $id, 'd2' => $id, 'd3' => $id]);
        if ($enUso->fetch()) {
            Response::error(409, 'El docente tiene defensas asignadas. Desactívelo en lugar de eliminarlo.');
        }

        $pdo->prepare('DELETE FROM docentes WHERE id = :id')->execute(['id' => $id]);
        Response::noContent();
    }

    /**
     * @return array<string, mixed>
     */
    private static function findOr404(PDO $pdo, int $id): array
    {
        $stmt = $pdo->prepare(
            'SELECT id, nombre, apellido_paterno, apellido_materno, cedula_profesional,
                    grado_academico, correo, telefono, especialidad, activo
             FROM docentes WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error(404, 'Docente no encontrado');
        }
        return $row;
    }
}
