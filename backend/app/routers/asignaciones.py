from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import date, time

from ..database import get_db
from ..models import (
    Asignacion, Alumno, Docente, DisponibilidadDocente, UsuarioSistema,
    EstadoAlumno, EstadoAsignacion, RolUsuario,
)
from ..auth import get_current_user, require_admin
from ..schemas import AsignacionCreate, AsignacionUpdate, AsignacionOut

router = APIRouter(prefix="/asignaciones", tags=["Asignaciones / Defensas"])

ACTIVAS = [EstadoAsignacion.PENDIENTE, EstadoAsignacion.CONFIRMADA]


def _nombre(d: Docente) -> str:
    return f"{d.nombre} {d.apellido_paterno}"


def _obtener_dia_semana(fecha: date) -> str:
    dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
    return dias[fecha.weekday()]


def _verificar_docentes(db: Session, docentes: dict, fecha: date, h_ini: time, h_fin: time,
                        excluir_id: Optional[int] = None):
    """Valida cada docente: existe/activo, sin repetirse, con disponibilidad declarada
    que cubra todo el horario y sin empalme con otra defensa PENDIENTE/CONFIRMADA."""
    ids = [i for i in docentes.values() if i is not None]
    if len(ids) != len(set(ids)):
        raise HTTPException(status_code=400, detail="Un mismo docente no puede ocupar dos roles en la defensa")

    dia_str = _obtener_dia_semana(fecha)

    for rol, did in docentes.items():
        if did is None:
            continue
        doc = db.query(Docente).filter(Docente.id == did, Docente.activo.is_(True)).first()
        if not doc:
            raise HTTPException(status_code=404, detail=f"Docente ({rol}) no encontrado o inactivo (ID {did})")

        # Disponibilidad declarada: debe existir un bloque disponible que cubra el horario completo
        cubre = db.query(DisponibilidadDocente).filter(
            DisponibilidadDocente.docente_id == did,
            DisponibilidadDocente.dia_semana == dia_str,
            DisponibilidadDocente.disponible.is_(True),
            DisponibilidadDocente.hora_inicio <= h_ini,
            DisponibilidadDocente.hora_fin >= h_fin,
        ).first()
        if not cubre:
            raise HTTPException(
                status_code=409,
                detail=f"{rol} ({_nombre(doc)}) no tiene disponibilidad registrada que cubra "
                       f"el {dia_str} de {h_ini} a {h_fin}.",
            )

        q = db.query(Asignacion).filter(
            Asignacion.fecha == fecha,
            Asignacion.estado.in_(ACTIVAS),
            Asignacion.hora_inicio < h_fin,
            Asignacion.hora_fin > h_ini,
            (Asignacion.docente_asesor_id == did) |
            (Asignacion.docente_sinodal1_id == did) |
            (Asignacion.docente_sinodal2_id == did),
        )
        if excluir_id:
            q = q.filter(Asignacion.id != excluir_id)
        conflicto = q.first()
        if conflicto:
            raise HTTPException(
                status_code=409,
                detail=f"Conflicto: {rol} ({_nombre(doc)}) ya tiene una defensa el {fecha} "
                       f"de {conflicto.hora_inicio} a {conflicto.hora_fin}.",
            )


def _verificar_aula(db: Session, aula: Optional[str], fecha: date, h_ini: time, h_fin: time,
                    excluir_id: Optional[int] = None):
    if not aula:
        return
    q = db.query(Asignacion).filter(
        Asignacion.aula == aula, Asignacion.fecha == fecha,
        Asignacion.estado.in_(ACTIVAS),
        Asignacion.hora_inicio < h_fin, Asignacion.hora_fin > h_ini,
    )
    if excluir_id:
        q = q.filter(Asignacion.id != excluir_id)
    if q.first():
        raise HTTPException(status_code=409, detail=f"El aula '{aula}' ya está ocupada en ese horario.")


@router.get("", response_model=list[AsignacionOut])
def listar_asignaciones(
    estado: Optional[EstadoAsignacion] = Query(None),
    fecha: Optional[date] = Query(None),
    skip: int = 0, limit: int = 200,
    db: Session = Depends(get_db),
    _: UsuarioSistema = Depends(get_current_user),
):
    q = db.query(Asignacion)
    if estado:
        q = q.filter(Asignacion.estado == estado)
    if fecha:
        q = q.filter(Asignacion.fecha == fecha)
    return q.order_by(Asignacion.fecha, Asignacion.hora_inicio).offset(skip).limit(limit).all()


@router.get("/{asignacion_id}", response_model=AsignacionOut)
def obtener_asignacion(asignacion_id: int, db: Session = Depends(get_db),
                       _: UsuarioSistema = Depends(get_current_user)):
    a = db.query(Asignacion).filter(Asignacion.id == asignacion_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Asignación no encontrada")
    return a


@router.post("", response_model=AsignacionOut, status_code=201)
def crear_asignacion(data: AsignacionCreate, db: Session = Depends(get_db),
                     _: UsuarioSistema = Depends(get_current_user)):
    alumno = db.query(Alumno).filter(Alumno.id == data.alumno_id).first()
    if not alumno:
        raise HTTPException(status_code=404, detail="Alumno no encontrado")
    if alumno.estado in (EstadoAlumno.TITULADO, EstadoAlumno.RECHAZADO):
        raise HTTPException(status_code=400, detail=f"El alumno ya está {alumno.estado.value}")
    if not alumno.modalidad_id:
        raise HTTPException(status_code=400, detail="Asigne una modalidad al alumno antes de programar su defensa")

    if db.query(Asignacion).filter(Asignacion.alumno_id == alumno.id, Asignacion.estado.in_(ACTIVAS)).first():
        raise HTTPException(status_code=400, detail="El alumno ya tiene una defensa programada activa")

    _verificar_docentes(db, {
        "Asesor": data.docente_asesor_id,
        "Sinodal 1": data.docente_sinodal1_id,
        "Sinodal 2": data.docente_sinodal2_id,
    }, data.fecha, data.hora_inicio, data.hora_fin)
    _verificar_aula(db, data.aula, data.fecha, data.hora_inicio, data.hora_fin)

    asig = Asignacion(**data.model_dump())
    db.add(asig)
    alumno.estado = EstadoAlumno.DEFENSA_PROGRAMADA
    db.commit()
    db.refresh(asig)
    return asig


@router.put("/{asignacion_id}", response_model=AsignacionOut)
def actualizar_asignacion(asignacion_id: int, data: AsignacionUpdate, db: Session = Depends(get_db),
                          current_user: UsuarioSistema = Depends(get_current_user)):
    asig = db.query(Asignacion).filter(Asignacion.id == asignacion_id).first()
    if not asig:
        raise HTTPException(status_code=404, detail="Asignación no encontrada")
    if asig.estado in (EstadoAsignacion.CANCELADA, EstadoAsignacion.REALIZADA):
        raise HTTPException(status_code=400, detail=f"La defensa ya está {asig.estado.value} y no puede modificarse")

    if data.estado == EstadoAsignacion.REALIZADA and current_user.rol != RolUsuario.ADMIN:
        raise HTTPException(status_code=403, detail="Solo la Jefa de División puede marcar una defensa como REALIZADA")

    cambios = data.model_dump(exclude_unset=True)
    fecha = cambios.get("fecha", asig.fecha)
    h_ini = cambios.get("hora_inicio", asig.hora_inicio)
    h_fin = cambios.get("hora_fin", asig.hora_fin)
    if h_fin <= h_ini:
        raise HTTPException(status_code=400, detail="La hora de fin debe ser posterior a la de inicio")

    reprograma = any(k in cambios for k in (
        "fecha", "hora_inicio", "hora_fin", "aula",
        "docente_asesor_id", "docente_sinodal1_id", "docente_sinodal2_id"))
    cancela = cambios.get("estado") == EstadoAsignacion.CANCELADA
    if reprograma and not cancela:
        _verificar_docentes(db, {
            "Asesor": cambios.get("docente_asesor_id", asig.docente_asesor_id),
            "Sinodal 1": cambios.get("docente_sinodal1_id", asig.docente_sinodal1_id),
            "Sinodal 2": cambios.get("docente_sinodal2_id", asig.docente_sinodal2_id),
        }, fecha, h_ini, h_fin, excluir_id=asignacion_id)
        _verificar_aula(db, cambios.get("aula", asig.aula), fecha, h_ini, h_fin, excluir_id=asignacion_id)

    for k, v in cambios.items():
        setattr(asig, k, v)

    if data.estado == EstadoAsignacion.REALIZADA:
        asig.alumno.estado = EstadoAlumno.TITULADO
    elif data.estado == EstadoAsignacion.CANCELADA:
        asig.alumno.estado = EstadoAlumno.EN_PROCESO

    db.commit()
    db.refresh(asig)
    return asig


@router.delete("/{asignacion_id}", status_code=204)
def eliminar_asignacion(asignacion_id: int, db: Session = Depends(get_db),
                        _: UsuarioSistema = Depends(require_admin)):
    asig = db.query(Asignacion).filter(Asignacion.id == asignacion_id).first()
    if not asig:
        raise HTTPException(status_code=404, detail="Asignación no encontrada")
    if asig.alumno and asig.estado in ACTIVAS:
        asig.alumno.estado = EstadoAlumno.EN_PROCESO
    db.delete(asig)
    db.commit()

