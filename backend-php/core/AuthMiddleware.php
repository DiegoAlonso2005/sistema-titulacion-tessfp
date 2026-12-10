<?php
declare(strict_types=1);

/**
 * Middleware de autenticación Bearer JWT y control de roles (ADMIN / SECRETARIA).
 */
final class AuthMiddleware
{
    public static function getBearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? null;

        if ($header === null && function_exists('getallheaders')) {
            $headers = getallheaders();
            if (is_array($headers)) {
                foreach ($headers as $key => $value) {
                    if (strtolower((string) $key) === 'authorization') {
                        $header = (string) $value;
                        break;
                    }
                }
            }
        }

        if ($header === null && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            if (is_array($headers)) {
                foreach ($headers as $key => $value) {
                    if (strtolower((string) $key) === 'authorization') {
                        $header = (string) $value;
                        break;
                    }
                }
            }
        }

        if ($header === null) {
            return null;
        }

        if (preg_match('/Bearer\s+(\S+)/i', $header, $matches)) {
            return $matches[1];
        }

        return null;
    }

    /**
     * Valida el token Bearer y retorna el usuario activo desde la base de datos.
     *
     * @return array<string, mixed>
     */
    public static function requireAuth(PDO $pdo): array
    {
        $token = self::getBearerToken();
        if ($token === null) {
            header('WWW-Authenticate: Bearer');
            Response::error(401, 'No se pudieron validar las credenciales');
        }

        $payload = Jwt::decode($token, JWT_SECRET);
        $username = $payload['sub'] ?? null;
        if (!is_string($username) || $username === '') {
            header('WWW-Authenticate: Bearer');
            Response::error(401, 'No se pudieron validar las credenciales');
        }

        $stmt = $pdo->prepare(
            'SELECT id, username, nombre_completo, rol, activo FROM usuarios_sistema WHERE username = :username LIMIT 1'
        );
        $stmt->execute(['username' => $username]);
        $user = $stmt->fetch();

        if (!$user || !(bool) $user['activo']) {
            header('WWW-Authenticate: Bearer');
            Response::error(401, 'No se pudieron validar las credenciales');
        }

        return [
            'id'              => (int) $user['id'],
            'username'        => (string) $user['username'],
            'nombre_completo' => (string) $user['nombre_completo'],
            'rol'             => (string) $user['rol'],
            'activo'          => (bool) $user['activo'],
        ];
    }

    /**
     * Exige rol ADMIN (Jefa de División).
     *
     * @return array<string, mixed>
     */
    public static function requireAdmin(PDO $pdo): array
    {
        $user = self::requireAuth($pdo);
        if ($user['rol'] !== 'ADMIN') {
            Response::error(403, 'Acción reservada para la Jefa de División (ADMIN)');
        }
        return $user;
    }
}
