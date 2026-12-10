# Sistema de Titulación — TESSFEP

Gestión del proceso de titulación de la División de Ingeniería en Informática (TESSFEP).

**Stack:** FastAPI + SQLAlchemy + SQLite (backend) · React 18 + Vite + Tailwind (frontend).

## Requisitos
- Python 3.10 o superior
- Node.js 18 o superior

## Ejecutar
```powershell
cd C:\Proyectos\Sistema_Titulacion
.\start.ps1
```
Si PowerShell bloquea el script: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

El script instala dependencias, abre dos ventanas (API y frontend) y el navegador en <http://localhost:5173>.
Documentación interactiva de la API: <http://localhost:8000/docs>.

## Usuarios iniciales
| Rol | Usuario | Contraseña |
|---|---|---|
| Jefa de División (ADMIN) | `jefa.division` | `Tessfep2024!` |
| Secretaria | `secretaria` | `Secretaria2024!` |

Cambia estas contraseñas antes de usar el sistema con datos reales.

## Permisos
| Acción | Jefa | Secretaria |
|---|:-:|:-:|
| Dashboard, alumnos, docentes, disponibilidad, programar/confirmar/cancelar defensas | ✅ | ✅ |
| Marcar alumno TITULADO/RECHAZADO, marcar defensa REALIZADA | ✅ | ❌ |
| Eliminar alumnos, docentes y defensas; gestionar usuarios | ✅ | ❌ |

## Reglas de programación de defensas
Al programar una defensa, el sistema exige:
1. El alumno tiene modalidad asignada y no tiene otra defensa activa.
2. Cada docente (asesor, sinodal 1, sinodal 2) está activo, no se repite y tiene un bloque de **disponibilidad** que cubre todo el horario.
3. Ningún docente ni el aula tienen otra defensa pendiente/confirmada que se empalme.

Si algo falla, la API responde `409` con el motivo y el mensaje se muestra en el formulario.
Cancelar una defensa libera a los docentes y regresa al alumno a `EN_PROCESO`.

## Flujo de uso recomendado
1. **Docentes** → registrar asesores/sinodales.
2. **Disponibilidad** → agregar los bloques de horario de cada docente.
3. **Alumnos** → registrar por matrícula y asignar modalidad.
4. **Defensas** → programar buscando al alumno por matrícula.

## Modalidades
DUAL · ESTANCIA · INFORME TÉCNICO · PROYECTO DE INNOVACIÓN · RESIDENCIA · TESIS.

## Integridad de archivos
`.\verificar.ps1` lista los archivos y detecta los de 0 bytes. `.\verificar.ps1 -Respaldo` crea un `.zip` en `respaldo\`.
**No coloques el proyecto dentro de OneDrive**: ya vació archivos una vez.

## Estructura
```
backend/app/   main.py, models.py, schemas.py, auth.py, seed.py, routers/
frontend/src/  App.jsx, api/, contexts/, components/Layout/, pages/
```
La base de datos `backend/titulacion.db` se crea sola en el primer arranque.

