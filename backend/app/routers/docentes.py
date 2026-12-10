from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional

from ..database import get_db
from ..models import Docente, Asignacion, UsuarioSistema
from ..auth import get_current_user, require_admin
from ..schemas import DocenteCreate, DocenteUpdate, DocenteOut

router = APIRouter(prefix="/docentes", tags=["Docentes"])


@router.get("", response_model=list[DocenteOut])
def listar_docentes(
    solo_activos: bool = Query(False),
    busqueda: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _: UsuarioSistema = Depends(get_current_user),
):
    q = db.query(Docente)
    if solo_activos:
        q = q.filter(Docente.activo.is_(True))
    if busqueda:
        term = f"%{busqueda.strip()}%"
        q = q.filter(
            Docente.nombre.ilike(term) |
            Docente.apellido_paterno.ilike(term) |
            Docente.apellido_materno.ilike(term) |
            Docente.cedula_profesional.ilike(term)
        )
    return q.order_by(Docente.apellido_paterno).all()


@router.get("/{docente_id}", response_model=DocenteOut)
def obtener_docente(docente_id: int, db: Session = Depends(get_db),
                    _: UsuarioSistema = Depends(get_current_user)):
    d = db.query(Docente).filter(Docente.id == docente_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Docente no encontrado")
    return d


@router.post("", response_model=DocenteOut, status_code=201)
def crear_docente(data: DocenteCreate, db: Session = Depends(get_db),
                  _: UsuarioSistema = Depends(get_current_user)):
    if data.cedula_profesional:
        if db.query(Docente).filter(Docente.cedula_profesional == data.cedula_profesional).first():
            raise HTTPException(status_code=400, detail=f"Ya existe un docente con la cédula '{data.cedula_profesional}'")
            
    d = Docente(**data.model_dump())
    db.add(d)
    db.commit()
    db.refresh(d)
    return d


@router.put("/{docente_id}", response_model=DocenteOut)
def actualizar_docente(docente_id: int, data: DocenteUpdate, db: Session = Depends(get_db),
                       _: UsuarioSistema = Depends(get_current_user)):
    d = db.query(Docente).filter(Docente.id == docente_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Docente no encontrado")
        
    if data.cedula_profesional and data.cedula_profesional != d.cedula_profesional:
        if db.query(Docente).filter(Docente.cedula_profesional == data.cedula_profesional).first():
            raise HTTPException(status_code=400, detail=f"Ya existe otro docente con la cédula '{data.cedula_profesional}'")

    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(d, k, v)
    db.commit()
    db.refresh(d)
    return d


@router.delete("/{docente_id}", status_code=204)
def eliminar_docente(docente_id: int, db: Session = Depends(get_db),
                     _: UsuarioSistema = Depends(require_admin)):
    d = db.query(Docente).filter(Docente.id == docente_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Docente no encontrado")
    en_uso = db.query(Asignacion).filter(
        (Asignacion.docente_asesor_id == docente_id) |
        (Asignacion.docente_sinodal1_id == docente_id) |
        (Asignacion.docente_sinodal2_id == docente_id)
    ).first()
    if en_uso:
        raise HTTPException(status_code=409,
                            detail="El docente tiene defensas asignadas. Desactívelo en lugar de eliminarlo.")
    db.delete(d)
    db.commit()

