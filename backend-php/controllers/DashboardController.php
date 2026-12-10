<?php
declare(strict_types=1);

/**
 * Controlador de Estadísticas del Dashboard (/api/dashboard/stats).
 */
final class DashboardController
{
    public static function stats(PDO $pdo): void
    {
        AuthMiddleware::requireAuth($pdo);

        $totalAlumnos = (int) $pdo->query('SELECT COUNT(*) FROM alumnos')->fetchColumn();

        $porEstado = [
            'REGISTRADO'         => 0,
            'EN_PROCESO'         => 0,
            'DEFENSA_PROGRAMADA' => 0,
            'TITULADO'           => 0,
            'RECHAZADO'          => 0,
        ];
        $estadoRows = $pdo->query('SELECT estado, COUNT(*) AS total FROM alumnos GROUP BY estado')->fetchAll();
        foreach ($estadoRows as $row) {
            $key = (string) $row['estado'];
            if (array_key_exists($key, $porEstado)) {
                $porEstado[$key] = (int) $row['total'];
            }
        }

        $modRows = $pdo->query(
            'SELECT m.id, m.nombre, COUNT(a.id) AS total
             FROM modalidades m
             LEFT JOIN alumnos a ON a.modalidad_id = m.id
             GROUP BY m.id, m.nombre
             ORDER BY m.nombre ASC'
        )->fetchAll();

        $porModalidad = array_map(static fn($r) => [
            'id'     => (int) $r['id'],
            'nombre' => (string) $r['nombre'],
            'total'  => (int) $r['total'],
        ], $modRows);

        $hoy = date('Y-m-d');
        $proxStmt = $pdo->prepare(
            "SELECT id, alumno_id, docente_asesor_id, docente_sinodal1_id, docente_sinodal2_id,
                    fecha, hora_inicio, hora_fin, aula, estado, observaciones, created_at
             FROM asignaciones
             WHERE fecha >= :hoy AND estado IN ('PENDIENTE', 'CONFIRMADA')
             ORDER BY fecha ASC, hora_inicio ASC
             LIMIT 5"
        );
        $proxStmt->execute(['hoy' => $hoy]);
        $proximas = Formatters::hydrateAsignaciones($pdo, $proxStmt->fetchAll());

        $totalDocentes = (int) $pdo->query('SELECT COUNT(*) FROM docentes')->fetchColumn();
        $docentesActivos = (int) $pdo->query('SELECT COUNT(*) FROM docentes WHERE activo = 1')->fetchColumn();

        Response::json([
            'total_alumnos'     => $totalAlumnos,
            'por_estado'        => $porEstado,
            'por_modalidad'     => $porModalidad,
            'proximas_defensas' => $proximas,
            'total_docentes'    => $totalDocentes,
            'docentes_activos'  => $docentesActivos,
        ]);
    }
}
