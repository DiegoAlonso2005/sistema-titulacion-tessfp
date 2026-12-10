from sqlalchemy import (
    Column, Integer, String, Boolean, Date, Time, ForeignKey,
    DateTime, Enum as SAEnum
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from .database import Base


class RolUsuario(str, enum.Enum):
    ADMIN = "ADMIN"
    SECRETARIA = "SECRETARIA"


class EstadoAlumno(str, enum.Enum):
    REGISTRADO = "REGISTRADO"
    EN_PROCESO = "EN_PROCESO"
    DEFENSA_PROGRAMADA = "DEFENSA_PROGRAMADA"
    TITULADO = "TITULADO"
    RECHAZADO = "RECHAZADO"


class EstadoAsignacion(str, enum.Enum):
    PENDIENTE = "PENDIENTE"
    CONFIRMADA = "CONFIRMADA"
    REALIZADA = "REALIZADA"
    CANCELADA = "CANCELADA"


class UsuarioSistema(Base):
    __tablename__ = "usuarios_sistema"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    nombre_completo = Column(String(150), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    rol = Column(SAEnum(RolUsuario), nullable=False, default=RolUsuario.SECRETARIA)
    activo = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Modalidad(Base):
    __tablename__ = "modalidades"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), unique=True, nullable=False)
    descripcion = Column(String(500), nullable=True)
    activa = Column(Boolean, default=True)

    alumnos = relationship("Alumno", back_populates="modalidad")


class Alumno(Base):
    __tablename__ = "alumnos"

    id = Column(Integer, primary_key=True, index=True)
    matricula = Column(String(20), unique=True, nullable=False, index=True)
    nombre = Column(String(100), nullable=False)
    apellido_paterno = Column(String(100), nullable=False)
    apellido_materno = Column(String(100), nullable=True)
    correo = Column(String(150), nullable=True)
    telefono = Column(String(20), nullable=True)
    carrera = Column(String(150), default="Ingeniería Informática")
    modalidad_id = Column(Integer, ForeignKey("modalidades.id"), nullable=True)
    estado = Column(SAEnum(EstadoAlumno), default=EstadoAlumno.REGISTRADO, nullable=False)
    periodo = Column(String(20), nullable=True)
    observaciones = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    modalidad = relationship("Modalidad", back_populates="alumnos")
    asignaciones = relationship("Asignacion", back_populates="alumno", cascade="all, delete-orphan")


class GradoAcademico(str, enum.Enum):
    LIC = "Lic."
    ING = "Ing."
    MTRO = "Mtro."
    MTRA = "Mtra."
    DR = "Dr."
    DRA = "Dra."


class Docente(Base):
    __tablename__ = "docentes"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    apellido_paterno = Column(String(100), nullable=False)
    apellido_materno = Column(String(100), nullable=True)
    cedula_profesional = Column(String(50), unique=True, index=True, nullable=True)
    grado_academico = Column(String(20), nullable=True)
    correo = Column(String(150), nullable=True)
    telefono = Column(String(20), nullable=True)
    especialidad = Column(String(200), nullable=True)
    activo = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    disponibilidades = relationship("DisponibilidadDocente", back_populates="docente", cascade="all, delete-orphan")


class DiaSemana(str, enum.Enum):
    LUNES = "Lunes"
    MARTES = "Martes"
    MIERCOLES = "Miércoles"
    JUEVES = "Jueves"
    VIERNES = "Viernes"
    SABADO = "Sábado"


class DisponibilidadDocente(Base):
    __tablename__ = "disponibilidad_docente"

    id = Column(Integer, primary_key=True, index=True)
    docente_id = Column(Integer, ForeignKey("docentes.id", ondelete="CASCADE"), nullable=False)
    dia_semana = Column(SAEnum(DiaSemana), nullable=False)
    hora_inicio = Column(Time, nullable=False)
    hora_fin = Column(Time, nullable=False)
    disponible = Column(Boolean, default=True)
    notas = Column(String(300), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    docente = relationship("Docente", back_populates="disponibilidades")


class Asignacion(Base):
    __tablename__ = "asignaciones"

    id = Column(Integer, primary_key=True, index=True)
    # Un alumno puede tener varias asignaciones históricas (p. ej. una cancelada y otra nueva)
    alumno_id = Column(Integer, ForeignKey("alumnos.id"), nullable=False, index=True)
    docente_asesor_id = Column(Integer, ForeignKey("docentes.id"), nullable=True)
    docente_sinodal1_id = Column(Integer, ForeignKey("docentes.id"), nullable=True)
    docente_sinodal2_id = Column(Integer, ForeignKey("docentes.id"), nullable=True)
    fecha = Column(Date, nullable=False)
    hora_inicio = Column(Time, nullable=False)
    hora_fin = Column(Time, nullable=False)
    aula = Column(String(50), nullable=True)
    estado = Column(SAEnum(EstadoAsignacion), default=EstadoAsignacion.PENDIENTE, nullable=False)
    observaciones = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    alumno = relationship("Alumno", back_populates="asignaciones")
    docente_asesor = relationship("Docente", foreign_keys=[docente_asesor_id])
    docente_sinodal1 = relationship("Docente", foreign_keys=[docente_sinodal1_id])
    docente_sinodal2 = relationship("Docente", foreign_keys=[docente_sinodal2_id])

