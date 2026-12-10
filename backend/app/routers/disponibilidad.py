from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional

from ..database import get_db
from ..models import DisponibilidadDocente, Docente, UsuarioSistema, DiaSemana
from ..auth import get_current_user
from ..schemas import DisponibilidadCreate, DisponibilidadOut, DisponibilidadUpdate

router = APIRouter(prefix="/disponibilidad", tags=["Disponibilidad Docente"])


@router.get("", response_model=list[DisponibilidadOut])
def listar_disponibilidad(
    docente_id: Optional[int] = Query(None),
    dia_semana: Optional[DiaSemana] = Query(None),
    solo_disponible: bool = Query(False),
    db: Session = Depends(get_db),
    _: UsuarioSistema = Depends(get_current_user),
):
    q = db.query(DisponibilidadDocente)
    if docente_id:
        q = q.filter(DisponibilidadDocente.docente_id == docente_id)
    if dia_semana:
        q = q.filter(DisponibilidadDocente.dia_semana == dia_semana)
    if solo_disponible:
        q = q.filter(DisponibilidadDocente.disponible.is_(True))
    return q.order_by(DisponibilidadDocente.dia_semana, DisponibilidadDocente.hora_inicio).all()


@router.post("", response_model=DisponibilidadOut, status_code=201)
def agregar_disponibilidad(data: DisponibilidadCreate, db: Session = Depends(get_db),
                           _: UsuarioSistema = Depends(get_current_user)):
    if not db.query(Docente).filter(Docente.id == data.docente_id).first():
        raise HTTPException(status_code=404, detail="Docente no encontrado")

    solapado = db.query(DisponibilidadDocente).filter(
        DisponibilidadDocente.docente_id == data.docente_id,
        DisponibilidadDocente.dia_semana == data.dia_semana,
        DisponibilidadDocente.hora_inicio < data.hora_fin,
        DisponibilidadDocente.hora_fin > data.hora_inicio,
    ).first()
    if solapado:
        raise HTTPException(
            status_code=409,
            detail=f"El docente ya tiene un bloque que se solapa ({solapado.hora_inicio} - {solapado.hora_fin})",
        )

    disp = DisponibilidadDocente(**data.model_dump())
    db.add(disp)
    db.commit()
    db.refresh(disp)
    return disp


@router.put("/{disp_id}", response_model=DisponibilidadOut)
def actualizar_disponibilidad(disp_id: int, data: DisponibilidadUpdate, db: Session = Depends(get_db),
                              _: UsuarioSistema = Depends(get_current_user)):
    disp = db.query(DisponibilidadDocente).filter(DisponibilidadDocente.id == disp_id).first()
    if not disp:
        raise HTTPException(status_code=404, detail="Registro no encontrado")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(disp, k, v)
    db.commit()
    db.refresh(disp)
    return disp


@router.delete("/{disp_id}", status_code=204)
def eliminar_disponibilidad(disp_id: int, db: Session = Depends(get_db),
                            _: UsuarioSistema = Depends(get_current_user)):
    disp = db.query(DisponibilidadDocente).filter(DisponibilidadDocente.id == disp_id).first()
    if not disp:
        raise HTTPException(status_code=404, detail="Registro no encontrado")
    db.delete(disp)
    db.commit()

