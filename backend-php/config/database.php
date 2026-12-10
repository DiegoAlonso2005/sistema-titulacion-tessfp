<?php
declare(strict_types=1);

/**
 * Configuración de conexión MySQL (PDO) y seguridad JWT — Sistema de Titulación TESSFP
 *
 * INSTRUCCIONES PARA EL ADMINISTRADOR DEL HOSTING:
 * Ajusta los valores por defecto de DB_HOST, DB_NAME, DB_USER, DB_PASS y JWT_SECRET
 * con las credenciales proporcionadas en cPanel / phpMyAdmin (o defínelos vía SetEnv en Apache).
 */

date_default_timezone_set('America/Mexico_City');

// ── Credenciales de MySQL ────────────────────────────────────────────────────
define('DB_HOST', getenv('DB_HOST') ?: 'localhost');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'tessfp_titulacion');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') !== false ? (string) getenv('DB_PASS') : '');

// ── Seguridad JWT (cambia JWT_SECRET por una clave larga y única en producción)
define('JWT_SECRET', getenv('JWT_SECRET') ?: 'tessfp-sistema-titulacion-secret-key-cambiar-en-produccion-2026');
define('JWT_EXPIRE_MINUTES', (int) (getenv('JWT_EXPIRE_MINUTES') ?: 480)); // 8 horas

// ── Orígenes CORS permitidos ('*' o dominio institucional ej. 'https://titulacion.tecsanfe.edu.mx')
define('CORS_ORIGIN', getenv('CORS_ORIGIN') ?: '*');

/**
 * Devuelve una instancia única de PDO configurada con UTF-8 (utf8mb4) y excepciones.
 */
function getDbConnection(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        DB_HOST,
        DB_PORT,
        DB_NAME
    );

    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
    $pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");

    return $pdo;
}
