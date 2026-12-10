# Guía de Despliegue Institucional — Hosting Apache + PHP 8 + MySQL (TESSFP)

Esta guía está dirigida al administrador de sistemas del **Tecnológico de Estudios Superiores de San Felipe del Progreso (TESSFP)** para desplegar el **Sistema de Titulación de la División de Ingeniería en Informática** en un servidor web tradicional **Apache + PHP 8+ + MySQL/MariaDB (phpMyAdmin)**, sin requerir Python, Node.js ni Composer en producción.

---

## Requisitos del Servidor

- **Servidor Web**: Apache 2.4+ con módulos `mod_rewrite` y `mod_headers` habilitados (`AllowOverride All`).
- **PHP**: Versión **8.0 o superior** (recomendado PHP 8.1 / 8.2 / 8.3) con extensión `pdo_mysql` activa.
- **Base de Datos**: MySQL 8.0+ o MariaDB 10.4+ (administrable desde **phpMyAdmin**).
- **HTTPS (SSL)**: Recomendado (obligatorio para proteger las credenciales y tokens JWT en tránsito).

---

## Estructura Final en el Servidor (`public_html/`)

Al finalizar el despliegue, la carpeta pública del dominio o subdominio (por ejemplo `titulacion.tecsanfe.edu.mx` o `public_html/`) debe quedar exactamente así:

```text
public_html/
├── .htaccess                  # Redirección SPA de React Router (respetando /api/)
├── index.html                 # Archivo generado desde frontend/dist/
├── logo-tessfp.png            # Logotipo institucional copiado desde frontend/dist/
├── assets/                    # Archivos JS y CSS compilados desde frontend/dist/assets/
└── api/                       # Contenido completo de la carpeta backend-php/
    ├── .htaccess              # Enrutamiento de /api/* a index.php + encabezado Authorization
    ├── index.php              # Front controller REST JSON
    ├── config/
    │   ├── .htaccess          # Bloquea acceso web directo
    │   └── database.php       # Credenciales MySQL + JWT_SECRET
    ├── core/
    │   ├── .htaccess
    │   ├── AuthMiddleware.php
    │   ├── Formatters.php
    │   ├── Jwt.php
    │   └── Response.php
    └── controllers/
        ├── .htaccess
        ├── AlumnosController.php
        ├── AsignacionesController.php
        ├── AuthController.php
        ├── DashboardController.php
        ├── DisponibilidadController.php
        ├── DocentesController.php
        └── ModalidadesController.php
```

> **Nota sobre despliegue en subcarpeta**: Si el sistema se publicará en el dominio raíz o subdominio dedicado (ej. `https://titulacion.tecsanfe.edu.mx`), el compilado actual funciona directo sin modificar nada porque el frontend consume `/api`. Si se instalara dentro de una subcarpeta (ej. `https://tecsanfe.edu.mx/titulacion/`), recompila el frontend ajustando `base: '/titulacion/'` en `frontend/vite.config.js` y `baseURL: '/titulacion/api'` en `frontend/src/api/client.js`.

---

## Paso 1: Crear e Importar la Base de Datos en phpMyAdmin

1. Ingresa al panel del hosting (cPanel / Plesk / DirectAdmin) y crea una base de datos MySQL nueva (por ejemplo `tessfp_titulacion`) junto con un usuario MySQL con **todos los privilegios** sobre dicha base de datos.
2. Abre **phpMyAdmin** y selecciona en el panel izquierdo la base de datos recién creada.
3. Haz clic en la pestaña **Importar** (Import).
4. Selecciona el archivo `database/tessfp_titulacion.sql` del proyecto.
5. Verifica que el juego de caracteres sea **utf-8** (`utf8mb4`) y pulsa **Importar / Continuar**.
6. Al finalizar sin errores, deberás ver **6 tablas creadas** con motor `InnoDB` y cotejamiento `utf8mb4_unicode_ci`:
   - `usuarios_sistema` (2 usuarios administrativos precargados)
   - `modalidades` (6 modalidades oficiales del TecNM)
   - `docentes` (21 docentes oficiales de Ingeniería en Informática con sus cédulas profesionales)
   - `disponibilidad_docente` (10 bloques horarios base)
   - `alumnos` (vacía, lista para capturas)
   - `asignaciones` (vacía, lista para programar defensas)

### Credenciales Iniciales Precargadas

| Usuario | Contraseña inicial | Rol | Permisos |
| :--- | :--- | :--- | :--- |
| `jefa.division` | `Tessfep2024!` | `ADMIN` | Control total (gestión de usuarios, eliminación, marcar alumnos como Titulado/Rechazado y defensas como Realizada) |
| `secretaria` | `Secretaria2024!` | `SECRETARIA` | Registro y edición de alumnos, docentes, disponibilidad y programación de defensas |

> **Recomendación de seguridad**: Cambia las contraseñas iniciales desde el sistema o mediante `PUT /api/auth/usuarios/{id}` una vez verificado el acceso en producción.

---

## Paso 2: Configurar Credenciales de MySQL y Seguridad en `api/config/database.php`

Edita el archivo `backend-php/config/database.php` (que quedará en `public_html/api/config/database.php`) y coloca los datos reales de tu servidor MySQL:

```php
define('DB_HOST', getenv('DB_HOST') ?: 'localhost');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'NOMBRE_REAL_DE_TU_BD');
define('DB_USER', getenv('DB_USER') ?: 'USUARIO_REAL_MYSQL');
define('DB_PASS', getenv('DB_PASS') !== false ? (string) getenv('DB_PASS') : 'CONTRASENA_SEGURA_MYSQL');

// Genera una clave aleatoria larga (mínimo 32 caracteres) exclusiva para producción:
define('JWT_SECRET', getenv('JWT_SECRET') ?: 'REEMPLAZAR-POR-CLAVE-ALEATORIA-LARGA-UNICA');

// Restringe CORS al dominio institucional exacto en producción:
define('CORS_ORIGIN', getenv('CORS_ORIGIN') ?: 'https://titulacion.tecsanfe.edu.mx');
```

> **Alternativa recomendada (sin contraseñas en código)**: Si el servidor Apache permite directivas `SetEnv` en el VirtualHost o `.htaccess`, puedes definir `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `JWT_SECRET` y `CORS_ORIGIN` como variables de entorno y `database.php` las tomará automáticamente.

---

## Paso 3: Compilar el Frontend React y Subir Archivos al Servidor

### 3.1 Generar la carpeta `dist/` (en equipo de desarrollo)
Si aún no has generado el paquete de producción más reciente:

```powershell
cd frontend
npm install
npm run build
```

Esto generará la carpeta `frontend/dist/` con `index.html`, `logo-tessfp.png` y `assets/`.

### 3.2 Subir Frontend y Backend por FTP / Administrador de Archivos
1. **Frontend**: Sube todo el **contenido** de `frontend/dist/` a la raíz pública del sitio (`public_html/`).
2. **Backend PHP**: Crea la carpeta `public_html/api/` y sube dentro todo el **contenido** de `backend-php/` (asegurándote de incluir los archivos ocultos `.htaccess` tanto en `api/` como en `api/config/`, `api/core/` y `api/controllers/`).

### 3.3 Crear `public_html/.htaccess` para React Router (SPA)
Crea el archivo `.htaccess` en la raíz `public_html/` con el siguiente contenido para que al recargar cualquier vista (`/docentes`, `/alumnos`, `/disponibilidad`, `/asignaciones`, `/login`) Apache entregue `index.html` sin interceptar las peticiones a `/api/`:

```apache
Options -Indexes

<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteBase /

    # No interceptar peticiones dirigidas a la API PHP
    RewriteRule ^api(/|$) - [L]

    # Servir archivos y directorios existentes normalmente
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d

    # Redirigir el resto de rutas al SPA de React
    RewriteRule ^ index.html [L]
</IfModule>
```

---

## Paso 4: Verificación Post-Despliegue

1. **Verificar salud de la API**:
   Abre en el navegador `https://tu-dominio/api/` y confirma que responde JSON:
   ```json
   {
     "sistema": "Sistema de Titulación TESSFP (PHP 8 + PDO MySQL)",
     "version": "1.0.0",
     "status": "ok"
   }
   ```
2. **Verificar protección de archivos internos**:
   Intenta abrir `https://tu-dominio/api/config/database.php`; Apache debe devolver **403 Forbidden**.
3. **Verificar inicio de sesión y carga de módulos**:
   - Entra a `https://tu-dominio/` e inicia sesión con `jefa.division` / `Tessfep2024!`.
   - Comprueba que cargan:
     - **Dashboard** (`/api/dashboard/stats`)
     - **Docentes** (`/api/docentes` — deben aparecer los 21 docentes del TESSFP con sus grados y cédulas)
     - **Disponibilidad** (`/api/disponibilidad` — 10 bloques horarios iniciales)
     - **Alumnos** (`/api/alumnos`) y **Defensas** (`/api/asignaciones`, incluyendo la validación automática de empalmes de horarios y sinodales).

---

## Solución de Problemas Comunes en Hosting Compartido

- **Error `401 No se pudieron validar las credenciales` inmediatamente después de iniciar sesión**:
  Algunos hostings Apache con FastCGI/PHP-FPM bloquean el encabezado `Authorization` si `mod_rewrite` no está habilitado o si `AllowOverride` está desactivado. Confirma que `public_html/api/.htaccess` se subió correctamente y que el hosting permite `RewriteRule` con `E=HTTP_AUTHORIZATION:%{HTTP:Authorization}`.
- **Error `500 Error de conexión o consulta en la base de datos MySQL`**:
  Revisa las credenciales en `api/config/database.php`, verifica que la extensión `pdo_mysql` esté activa en el selector de PHP del panel (cPanel → *Select PHP Version*) y revisa el archivo `error_log` del servidor.
- **Error `404` al recargar una página interna (ej. `/docentes`)**:
  Falta el archivo `public_html/.htaccess` del Paso 3.3 o `mod_rewrite` no está habilitado en el servidor Apache.
