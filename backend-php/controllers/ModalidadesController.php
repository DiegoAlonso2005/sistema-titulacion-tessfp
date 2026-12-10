<?php
declare(strict_types=1);

/**
 * Controlador de Modalidades Oficiales (/api/modalidades).
 */
final class ModalidadesController
{
    public static function listar(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);
        $rows = $pdo->query(
            'SELECT id, nombre, descripcion, activa FROM modalidades WHERE activa = 1 ORDER BY nombre ASC'
        )->fetchAll();

        Response::json(array_map([Formatters::class, 'modalidad'], $rows));
    }
}
