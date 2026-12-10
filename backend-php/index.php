<?php
declare(strict_types=1);

/**
 * Front Controller — API REST del Sistema de Titulación TESSFP (PHP 8+ / PDO MySQL)
 *
 * Compatible 100% con los endpoints del frontend React (/api/*):
 *   - POST /api/auth/login, GET /api/auth/me, GET/POST /api/auth/usuarios, PUT /api/auth/usuarios/{id}
 *   - GET /api/modalidades
 *   - GET/POST /api/docentes, GET/PUT/DELETE /api/docentes/{id}
 *   - GET/POST /api/alumnos, GET /api/alumnos/matricula/{matricula}, GET/PUT/DELETE /api/alumnos/{id}
 *   - GET/POST /api/disponibilidad, PUT/DELETE /api/disponibilidad/{id}
 *   - GET/POST /api/asignaciones, GET/PUT/DELETE /api/asignaciones/{id}
 *   - GET /api/dashboard/stats
 */

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/core/Response.php';
require_once __DIR__ . '/core/Jwt.php';
require_once __DIR__ . '/core/AuthMiddleware.php';
require_once __DIR__ . '/core/Formatters.php';
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/ModalidadesController.php';
require_once __DIR__ . '/controllers/DocentesController.php';
require_once __DIR__ . '/controllers/AlumnosController.php';
require_once __DIR__ . '/controllers/DisponibilidadController.php';
require_once __DIR__ . '/controllers/AsignacionesController.php';
require_once __DIR__ . '/controllers/DashboardController.php';

// ── Encabezados CORS y tipo de respuesta JSON ────────────────────────────────
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: ' . CORS_ORIGIN);
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Max-Age: 86400');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// ── Normalizar ruta relativa independientemente del subdirectorio (/api, /sistema/api, etc.)
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');

if ($scriptDir !== '' && $scriptDir !== '/' && str_starts_with($requestPath, $scriptDir)) {
    $route = substr($requestPath, strlen($scriptDir));
} else {
    $route = $requestPath;
}

// También soporta invocación directa con prefijo /api cuando se usa php -S en pruebas locales
if (str_starts_with($route, '/api/')) {
    $route = substr($route, 4);
} elseif ($route === '/api') {
    $route = '/';
}

$route = '/' . trim($route, '/');

try {
    // Raíz informativa de salud de la API
    if ($method === 'GET' && $route === '/') {
        Response::json([
            'sistema' => 'Sistema de Titulación TESSFP (PHP 8 + PDO MySQL)',
            'version' => '1.0.0',
            'status'  => 'ok',
        ]);
    }

    $pdo = getDbConnection();

    // ── AUTH (/api/auth/*) ───────────────────────────────────────────────────
    if ($route === '/auth/login' && $method === 'POST') {
        AuthController::login($pdo);
    }
    if ($route === '/auth/me' && $method === 'GET') {
        AuthController::me($pdo);
    }
    if ($route === '/auth/usuarios' && $method === 'GET') {
        AuthController::listarUsuarios($pdo);
    }
    if ($route === '/auth/usuarios' && $method === 'POST') {
        AuthController::crearUsuario($pdo);
    }
    if (preg_match('#^/auth/usuarios/(\d+)$#', $route, $m) && $method === 'PUT') {
        AuthController::actualizarUsuario($pdo, (int) $m[1]);
    }

    // ── MODALIDADES (/api/modalidades) ───────────────────────────────────────
    if ($route === '/modalidades' && $method === 'GET') {
        ModalidadesController::listar($pdo);
    }

    // ── DOCENTES (/api/docentes) ─────────────────────────────────────────────
    if ($route === '/docentes' && $method === 'GET') {
        DocentesController::listar($pdo);
    }
    if ($route === '/docentes' && $method === 'POST') {
        DocentesController::crear($pdo);
    }
    if (preg_match('#^/docentes/(\d+)$#', $route, $m)) {
        $id = (int) $m[1];
        if ($method === 'GET') {
            DocentesController::obtener($pdo, $id);
        }
        if ($method === 'PUT') {
            DocentesController::actualizar($pdo, $id);
        }
        if ($method === 'DELETE') {
            DocentesController::eliminar($pdo, $id);
        }
    }

    // ── ALUMNOS (/api/alumnos) ───────────────────────────────────────────────
    if ($route === '/alumnos' && $method === 'GET') {
        AlumnosController::listar($pdo);
    }
    if ($route === '/alumnos' && $method === 'POST') {
        AlumnosController::crear($pdo);
    }
    if (preg_match('#^/alumnos/matricula/([^/]+)$#', $route, $m) && $method === 'GET') {
        AlumnosController::buscarPorMatricula($pdo, rawurldecode($m[1]));
    }
    if (preg_match('#^/alumnos/(\d+)$#', $route, $m)) {
        $id = (int) $m[1];
        if ($method === 'GET') {
            AlumnosController::obtener($pdo, $id);
        }
        if ($method === 'PUT') {
            AlumnosController::actualizar($pdo, $id);
        }
        if ($method === 'DELETE') {
            AlumnosController::eliminar($pdo, $id);
        }
    }

    // ── DISPONIBILIDAD (/api/disponibilidad) ─────────────────────────────────
    if ($route === '/disponibilidad' && $method === 'GET') {
        DisponibilidadController::listar($pdo);
    }
    if ($route === '/disponibilidad' && $method === 'POST') {
        DisponibilidadController::agregar($pdo);
    }
    if (preg_match('#^/disponibilidad/(\d+)$#', $route, $m)) {
        $id = (int) $m[1];
        if ($method === 'PUT') {
            DisponibilidadController::actualizar($pdo, $id);
        }
        if ($method === 'DELETE') {
            DisponibilidadController::eliminar($pdo, $id);
        }
    }

    // ── ASIGNACIONES / DEFENSAS (/api/asignaciones) ──────────────────────────
    if ($route === '/asignaciones' && $method === 'GET') {
        AsignacionesController::listar($pdo);
    }
    if ($route === '/asignaciones' && $method === 'POST') {
        AsignacionesController::crear($pdo);
    }
    if (preg_match('#^/asignaciones/(\d+)$#', $route, $m)) {
        $id = (int) $m[1];
        if ($method === 'GET') {
            AsignacionesController::obtener($pdo, $id);
        }
        if ($method === 'PUT') {
            AsignacionesController::actualizar($pdo, $id);
        }
        if ($method === 'DELETE') {
            AsignacionesController::eliminar($pdo, $id);
        }
    }

    // ── DASHBOARD (/api/dashboard/stats) ─────────────────────────────────────
    if ($route === '/dashboard/stats' && $method === 'GET') {
        DashboardController::stats($pdo);
    }

    Response::error(404, "Ruta no encontrada: {$method} {$route}");
} catch (PDOException $e) {
    // Error de clave duplicada o restricción de integridad en MySQL
    $sqlState = (string) $e->getCode();
    if ($sqlState === '23000') {
        Response::error(409, 'Conflicto de integridad en la base de datos (registro duplicado o relacionado)');
    }
    error_log('[TESSFP API PDOException] ' . $e->getMessage());
    Response::error(500, 'Error de conexión o consulta en la base de datos MySQL');
} catch (Throwable $e) {
    error_log('[TESSFP API Error] ' . $e->getMessage());
    Response::error(500, 'Error interno del servidor');
}
