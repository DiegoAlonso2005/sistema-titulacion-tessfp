from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional

from ..database import get_db
from ..models import Alumno, Modalidad, UsuarioSistema, EstadoAlumno, RolUsuario
from ..auth import get_current_user, require_admin
from ..schemas import AlumnoCreate, AlumnoUpdate, AlumnoOut

router = APIRouter(prefix="/alumnos", tags=["Alumnos"])


def _validar_modalidad(db: Session, modalidad_id: Optional[int]):
    if modalidad_id is not None and not db.query(Modalidad).filter(Modalidad.id == modalidad_id).first():
        raise HTTPException(status_code=400, detail="La modalidad indicada no existe")


@router.get("", response_model=list[AlumnoOut])
def listar_alumnos(
    modalidad_id: Optional[int] = Query(None),
    estado: Optional[EstadoAlumno] = Query(None),
    busqueda: Optional[str] = Query(None, description="Nombre o matrícula"),
    skip: int = 0,
    limit: int = 200,
    db: Session = Depends(get_db),
    _: UsuarioSistema = Depends(get_current_user),
):
    q = db.query(Alumno)
    if modalidad_id:
        q = q.filter(Alumno.modalidad_id == modalidad_id)
    if estado:
        q = q.filter(Alumno.estado == estado)
    if busqueda:
        term = f"%{busqueda.strip()}%"
        q = q.filter(
            Alumno.matricula.ilike(term) | Alumno.nombre.ilike(term) |
            Alumno.apellido_paterno.ilike(term) | Alumno.apellido_materno.ilike(term)
        )
    return q.order_by(Alumno.apellido_paterno, Alumno.nombre).offset(skip).limit(limit).all()


@router.get("/matricula/{matricula}", response_model=AlumnoOut)
def buscar_por_matricula(matricula: str, db: Session = Depends(get_db),
                         _: UsuarioSistema = Depends(get_current_user)):
    alumno = db.query(Alumno).filter(Alumno.matricula == matricula.strip().upper()).first()
    if not alumno:
        raise HTTPException(status_code=404, detail=f"No se encontró alumno con matrícula '{matricula}'")
    return alumno


@router.get("/{alumno_id}", response_model=AlumnoOut)
def obtener_alumno(alumno_id: int, db: Session = Depends(get_db),
                   _: UsuarioSistema = Depends(get_current_user)):
    alumno = db.query(Alumno).filter(Alumno.id == alumno_id).first()
    if not alumno:
        raise HTTPException(status_code=404, detail="Alumno no encontrado")
    return alumno


@router.post("", response_model=AlumnoOut, status_code=201)
def crear_alumno(data: AlumnoCreate, db: Session = Depends(get_db),
                 _: UsuarioSistema = Depends(get_current_user)):
    if db.query(Alumno).filter(Alumno.matricula == data.matricula).first():
        raise HTTPException(status_code=400, detail=f"Ya existe un alumno con matrícula '{data.matricula}'")
    _validar_modalidad(db, data.modalidad_id)
    alumno = Alumno(**data.model_dump())
    db.add(alumno)
    db.commit()
    db.refresh(alumno)
    return alumno


@router.put("/{alumno_id}", response_model=AlumnoOut)
def actualizar_alumno(alumno_id: int, data: AlumnoUpdate, db: Session = Depends(get_db),
                      current_user: UsuarioSistema = Depends(get_current_user)):
    alumno = db.query(Alumno).filter(Alumno.id == alumno_id).first()
    if not alumno:
        raise HTTPException(status_code=404, detail="Alumno no encontrado")

    if data.estado in (EstadoAlumno.TITULADO, EstadoAlumno.RECHAZADO) and current_user.rol != RolUsuario.ADMIN:
        raise HTTPException(status_code=403,
                            detail="Solo la Jefa de División puede marcar un alumno como TITULADO o RECHAZADO")

    cambios = data.model_dump(exclude_unset=True)
    if "modalidad_id" in cambios:
        _validar_modalidad(db, cambios["modalidad_id"])
    for k, v in cambios.items():
        setattr(alumno, k, v)
    db.commit()
    db.refresh(alumno)
    return alumno


@router.delete("/{alumno_id}", status_code=204)
def eliminar_alumno(alumno_id: int, db: Session = Depends(get_db),
                    _: UsuarioSistema = Depends(require_admin)):
    alumno = db.query(Alumno).filter(Alumno.id == alumno_id).first()
    if not alumno:
        raise HTTPException(status_code=404, detail="Alumno no encontrado")
    db.delete(alumno)
    db.commit()

