from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional, List
from datetime import date, time, datetime
from .models import RolUsuario, EstadoAlumno, EstadoAsignacion, GradoAcademico, DiaSemana


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ── AUTH ──────────────────────────────────────
class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    rol: RolUsuario
    nombre_completo: str


class UsuarioSistemaOut(ORM):
    id: int
    username: str
    nombre_completo: str
    rol: RolUsuario
    activo: bool


class UsuarioSistemaCreate(BaseModel):
    username: str
    nombre_completo: str
    password: str
    rol: RolUsuario = RolUsuario.SECRETARIA


class UsuarioSistemaUpdate(BaseModel):
    nombre_completo: Optional[str] = None
    password: Optional[str] = None
    rol: Optional[RolUsuario] = None
    activo: Optional[bool] = None


# ── MODALIDADES ───────────────────────────────
class ModalidadOut(ORM):
    id: int
    nombre: str
    descripcion: Optional[str] = None
    activa: bool


# ── ALUMNOS ───────────────────────────────────
class AlumnoCreate(BaseModel):
    matricula: str
    nombre: str
    apellido_paterno: str
    apellido_materno: Optional[str] = None
    correo: Optional[str] = None
    telefono: Optional[str] = None
    carrera: Optional[str] = "Ingeniería Informática"
    modalidad_id: Optional[int] = None
    periodo: Optional[str] = None
    observaciones: Optional[str] = None

    @field_validator("matricula")
    @classmethod
    def matricula_valida(cls, v: str) -> str:
        v = v.strip().upper()
        if not v or not v.isdigit() or len(v) < 8 or len(v) > 12:
            raise ValueError("La matrícula debe tener entre 8 y 12 dígitos numéricos (ej. 10 dígitos)")
        return v


class AlumnoUpdate(BaseModel):
    nombre: Optional[str] = None
    apellido_paterno: Optional[str] = None
    apellido_materno: Optional[str] = None
    correo: Optional[str] = None
    telefono: Optional[str] = None
    carrera: Optional[str] = None
    modalidad_id: Optional[int] = None
    estado: Optional[EstadoAlumno] = None
    periodo: Optional[str] = None
    observaciones: Optional[str] = None


class AlumnoOut(ORM):
    id: int
    matricula: str
    nombre: str
    apellido_paterno: str
    apellido_materno: Optional[str] = None
    correo: Optional[str] = None
    telefono: Optional[str] = None
    carrera: Optional[str] = None
    modalidad_id: Optional[int] = None
    modalidad: Optional[ModalidadOut] = None
    estado: EstadoAlumno
    periodo: Optional[str] = None
    observaciones: Optional[str] = None
    created_at: Optional[datetime] = None


# ── DOCENTES ──────────────────────────────────
class DocenteCreate(BaseModel):
    nombre: str
    apellido_paterno: str
    apellido_materno: Optional[str] = None
    cedula_profesional: Optional[str] = None
    grado_academico: Optional[str] = None
    correo: Optional[str] = None
    telefono: Optional[str] = None
    especialidad: Optional[str] = None

    @field_validator("cedula_profesional", "grado_academico", mode="before")
    @classmethod
    def empty_to_none(cls, v):
        if v is None:
            return None
        s = str(v).strip()
        return s if s else None


class DocenteUpdate(BaseModel):
    nombre: Optional[str] = None
    apellido_paterno: Optional[str] = None
    apellido_materno: Optional[str] = None
    cedula_profesional: Optional[str] = None
    grado_academico: Optional[str] = None
    correo: Optional[str] = None
    telefono: Optional[str] = None
    especialidad: Optional[str] = None
    activo: Optional[bool] = None

    @field_validator("cedula_profesional", "grado_academico", mode="before")
    @classmethod
    def empty_to_none(cls, v):
        if v is None:
            return None
        s = str(v).strip()
        return s if s else None


class DocenteOut(ORM):
    id: int
    nombre: str
    apellido_paterno: str
    apellido_materno: Optional[str] = None
    cedula_profesional: Optional[str] = None
    grado_academico: Optional[str] = None
    correo: Optional[str] = None
    telefono: Optional[str] = None
    especialidad: Optional[str] = None
    activo: bool


# ── DISPONIBILIDAD ────────────────────────────
class DisponibilidadCreate(BaseModel):
    docente_id: int
    dia_semana: DiaSemana
    hora_inicio: time
    hora_fin: time
    notas: Optional[str] = None

    @field_validator("hora_fin")
    @classmethod
    def hora_fin_posterior(cls, v: time, info) -> time:
        if "hora_inicio" in info.data and v <= info.data["hora_inicio"]:
            raise ValueError("La hora de fin debe ser posterior a la hora de inicio")
        return v


class DisponibilidadOut(ORM):
    id: int
    docente_id: int
    docente: Optional[DocenteOut] = None
    dia_semana: DiaSemana
    hora_inicio: time
    hora_fin: time
    disponible: bool
    notas: Optional[str] = None


class DisponibilidadUpdate(BaseModel):
    disponible: Optional[bool] = None
    notas: Optional[str] = None


# ── ASIGNACIONES ──────────────────────────────
class AsignacionCreate(BaseModel):
    alumno_id: int
    docente_asesor_id: Optional[int] = None
    docente_sinodal1_id: Optional[int] = None
    docente_sinodal2_id: Optional[int] = None
    fecha: date
    hora_inicio: time
    hora_fin: time
    aula: Optional[str] = None
    observaciones: Optional[str] = None

    @field_validator("hora_fin")
    @classmethod
    def hora_fin_posterior(cls, v: time, info) -> time:
        if "hora_inicio" in info.data and v <= info.data["hora_inicio"]:
            raise ValueError("La hora de fin debe ser posterior a la hora de inicio")
        return v


class AsignacionUpdate(BaseModel):
    docente_asesor_id: Optional[int] = None
    docente_sinodal1_id: Optional[int] = None
    docente_sinodal2_id: Optional[int] = None
    fecha: Optional[date] = None
    hora_inicio: Optional[time] = None
    hora_fin: Optional[time] = None
    aula: Optional[str] = None
    estado: Optional[EstadoAsignacion] = None
    observaciones: Optional[str] = None


class AsignacionOut(ORM):
    id: int
    alumno_id: int
    alumno: Optional[AlumnoOut] = None
    docente_asesor_id: Optional[int] = None
    docente_asesor: Optional[DocenteOut] = None
    docente_sinodal1_id: Optional[int] = None
    docente_sinodal1: Optional[DocenteOut] = None
    docente_sinodal2_id: Optional[int] = None
    docente_sinodal2: Optional[DocenteOut] = None
    fecha: date
    hora_inicio: time
    hora_fin: time
    aula: Optional[str] = None
    estado: EstadoAsignacion
    observaciones: Optional[str] = None
    created_at: Optional[datetime] = None


# ── DASHBOARD ─────────────────────────────────
class DashboardStats(BaseModel):
    total_alumnos: int
    por_estado: dict
    por_modalidad: List[dict]
    proximas_defensas: List[AsignacionOut]
    total_docentes: int
    docentes_activos: int

