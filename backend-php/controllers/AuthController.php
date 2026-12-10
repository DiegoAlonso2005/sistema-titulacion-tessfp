<?php
declare(strict_types=1);

/**
 * Controlador de Autenticación y Gestión de Usuarios (/api/auth/*).
 */
final class AuthController
{
    public static function login(PDO $pdo): void
    {
        $body = Response::body();
        $username = trim((string) ($body['username'] ?? ''));
        $password = (string) ($body['password'] ?? '');

        if ($username === '' || $password === '') {
            Response::error(400, 'Ingresa tu usuario y contraseña');
        }

        $stmt = $pdo->prepare(
            'SELECT id, username, nombre_completo, hashed_password, rol, activo
             FROM usuarios_sistema WHERE username = :username LIMIT 1'
        );
        $stmt->execute(['username' => $username]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, (string) $user['hashed_password'])) {
            Response::error(401, 'Usuario o contraseña incorrectos');
        }

        if (!(bool) $user['activo']) {
            Response::error(403, 'Usuario desactivado');
        }

        $token = Jwt::encode(
            ['sub' => (string) $user['username'], 'rol' => (string) $user['rol']],
            JWT_SECRET,
            JWT_EXPIRE_MINUTES
        );

        Response::json([
            'access_token'    => $token,
            'token_type'      => 'bearer',
            'rol'             => (string) $user['rol'],
            'nombre_completo' => (string) $user['nombre_completo'],
        ]);
    }

    public static function me(PDO $pdo): void
    {
        $user = AuthMiddleware::requireAuth($pdo);
        Response::json($user);
    }

    public static function listarUsuarios(PDO $pdo): void
    {
        AuthMiddleware::requireAdmin($pdo);
        $rows = $pdo->query(
            'SELECT id, username, nombre_completo, rol, activo FROM usuarios_sistema ORDER BY id ASC'
        )->fetchAll();

        $out = array_map(static fn($r) => [
            'id'              => (int) $r['id'],
            'username'        => (string) $r['username'],
            'nombre_completo' => (string) $r['nombre_completo'],
            'rol'             => (string) $r['rol'],
            'activo'          => (bool) $r['activo'],
        ], $rows);

        Response::json($out);
    }

    public static function crearUsuario(PDO $pdo): void
    {
        AuthMiddleware::requireAdmin($pdo);
        $body = Response::body();

        $username = trim((string) ($body['username'] ?? ''));
        $nombreCompleto = trim((string) ($body['nombre_completo'] ?? ''));
        $password = (string) ($body['password'] ?? '');
        $rol = strtoupper(trim((string) ($body['rol'] ?? 'SECRETARIA')));

        if ($username === '' || $nombreCompleto === '' || $password === '') {
            Response::error(400, 'username, nombre_completo y password son obligatorios');
        }
        if (!in_array($rol, ['ADMIN', 'SECRETARIA'], true)) {
            Response::error(400, 'Rol inválido. Use ADMIN o SECRETARIA');
        }

        $check = $pdo->prepare('SELECT id FROM usuarios_sistema WHERE username = :u LIMIT 1');
        $check->execute(['u' => $username]);
        if ($check->fetch()) {
            Response::error(400, 'El nombre de usuario ya existe');
        }

        $stmt = $pdo->prepare(
            'INSERT INTO usuarios_sistema (username, nombre_completo, hashed_password, rol, activo)
             VALUES (:username, :nombre_completo, :hashed_password, :rol, 1)'
        );
        $stmt->execute([
            'username'        => $username,
            'nombre_completo' => $nombreCompleto,
            'hashed_password' => password_hash($password, PASSWORD_BCRYPT),
            'rol'             => $rol,
        ]);

        $id = (int) $pdo->lastInsertId();
        Response::json([
            'id'              => $id,
            'username'        => $username,
            'nombre_completo' => $nombreCompleto,
            'rol'             => $rol,
            'activo'          => true,
        ], 201);
    }

    public static function actualizarUsuario(PDO $pdo, int $id): void
    {
        AuthMiddleware::requireAdmin($pdo);
        $body = Response::body();

        $stmt = $pdo->prepare(
            'SELECT id, username, nombre_completo, rol, activo FROM usuarios_sistema WHERE id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $user = $stmt->fetch();
        if (!$user) {
            Response::error(404, 'Usuario no encontrado');
        }

        $fields = [];
        $params = ['id' => $id];

        if (array_key_exists('nombre_completo', $body) && $body['nombre_completo'] !== null) {
            $fields[] = 'nombre_completo = :nombre_completo';
            $params['nombre_completo'] = trim((string) $body['nombre_completo']);
        }
        if (array_key_exists('password', $body) && $body['password'] !== null && (string) $body['password'] !== '') {
            $fields[] = 'hashed_password = :hashed_password';
            $params['hashed_password'] = password_hash((string) $body['password'], PASSWORD_BCRYPT);
        }
        if (array_key_exists('rol', $body) && $body['rol'] !== null) {
            $rol = strtoupper(trim((string) $body['rol']));
            if (!in_array($rol, ['ADMIN', 'SECRETARIA'], true)) {
                Response::error(400, 'Rol inválido');
            }
            $fields[] = 'rol = :rol';
            $params['rol'] = $rol;
        }
        if (array_key_exists('activo', $body) && $body['activo'] !== null) {
            $fields[] = 'activo = :activo';
            $params['activo'] = (bool) $body['activo'] ? 1 : 0;
        }

        if ($fields !== []) {
            $sql = 'UPDATE usuarios_sistema SET ' . implode(', ', $fields) . ' WHERE id = :id';
            $pdo->prepare($sql)->execute($params);
        }

        $stmt->execute(['id' => $id]);
        $updated = $stmt->fetch();
        Response::json([
            'id'              => (int) $updated['id'],
            'username'        => (string) $updated['username'],
            'nombre_completo' => (string) $updated['nombre_completo'],
            'rol'             => (string) $updated['rol'],
            'activo'          => (bool) $updated['activo'],
        ]);
    }
}
