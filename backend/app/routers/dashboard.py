from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import date

from ..database import get_db
from ..models import Alumno, Docente, Asignacion, Modalidad, UsuarioSistema, EstadoAlumno, EstadoAsignacion
from ..auth import get_current_user
from ..schemas import DashboardStats

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStats)
def get_stats(db: Session = Depends(get_db), _: UsuarioSistema = Depends(get_current_user)):
    total_alumnos = db.query(Alumno).count()

    conteo_estado = dict(db.query(Alumno.estado, func.count(Alumno.id)).group_by(Alumno.estado).all())
    por_estado = {e.value: conteo_estado.get(e, 0) for e in EstadoAlumno}

    conteo_mod = dict(
        db.query(Alumno.modalidad_id, func.count(Alumno.id)).group_by(Alumno.modalidad_id).all()
    )
    por_modalidad = [
        {"id": m.id, "nombre": m.nombre, "total": conteo_mod.get(m.id, 0)}
        for m in db.query(Modalidad).order_by(Modalidad.nombre).all()
    ]

    proximas = (
        db.query(Asignacion)
        .filter(Asignacion.fecha >= date.today(),
                Asignacion.estado.in_([EstadoAsignacion.PENDIENTE, EstadoAsignacion.CONFIRMADA]))
        .order_by(Asignacion.fecha, Asignacion.hora_inicio)
        .limit(5).all()
    )

    return DashboardStats(
        total_alumnos=total_alumnos,
        por_estado=por_estado,
        por_modalidad=por_modalidad,
        proximas_defensas=proximas,
        total_docentes=db.query(Docente).count(),
        docentes_activos=db.query(Docente).filter(Docente.activo.is_(True)).count(),
    )

