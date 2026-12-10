<?php
declare(strict_types=1);

/**
 * Utilidades de entrada/salida JSON compatibles con el contrato esperado por el frontend React.
 */
final class Response
{
    public static function json(mixed $data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    /**
     * Respuesta de error en formato {"detail": "..."} compatible con frontend/src/api/client.js.
     */
    public static function error(int $status, string $detail): void
    {
        self::json(['detail' => $detail], $status);
    }

    public static function noContent(): void
    {
        http_response_code(204);
        exit;
    }

    /**
     * Lee y decodifica el cuerpo JSON de la petición HTTP.
     *
     * @return array<string, mixed>
     */
    public static function body(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            self::error(400, 'El cuerpo de la petición debe ser un JSON válido');
        }

        return $decoded;
    }
}
