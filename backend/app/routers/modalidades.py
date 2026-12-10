from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Modalidad, UsuarioSistema
from ..auth import get_current_user
from ..schemas import ModalidadOut

router = APIRouter(prefix="/modalidades", tags=["Modalidades"])


@router.get("", response_model=list[ModalidadOut])
def listar_modalidades(db: Session = Depends(get_db), _: UsuarioSistema = Depends(get_current_user)):
    return db.query(Modalidad).filter(Modalidad.activa.is_(True)).order_by(Modalidad.nombre).all()

