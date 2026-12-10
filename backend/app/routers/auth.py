from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import timedelta

from ..database import get_db
from ..models import UsuarioSistema
from ..auth import (
    verify_password, create_access_token, get_current_user,
    get_password_hash, require_admin, ACCESS_TOKEN_EXPIRE_MINUTES
)
from ..schemas import (
    LoginRequest, TokenResponse, UsuarioSistemaOut,
    UsuarioSistemaCreate, UsuarioSistemaUpdate
)

router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(UsuarioSistema).filter(UsuarioSistema.username == data.username).first()
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario o contraseña incorrectos")
    if not user.activo:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Usuario desactivado")

    token = create_access_token(
        data={"sub": user.username, "rol": user.rol.value},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return TokenResponse(access_token=token, rol=user.rol, nombre_completo=user.nombre_completo)


@router.get("/me", response_model=UsuarioSistemaOut)
def get_me(current_user: UsuarioSistema = Depends(get_current_user)):
    return current_user


@router.get("/usuarios", response_model=list[UsuarioSistemaOut])
def listar_usuarios(db: Session = Depends(get_db), _: UsuarioSistema = Depends(require_admin)):
    return db.query(UsuarioSistema).all()


@router.post("/usuarios", response_model=UsuarioSistemaOut, status_code=201)
def crear_usuario(data: UsuarioSistemaCreate, db: Session = Depends(get_db),
                  _: UsuarioSistema = Depends(require_admin)):
    if db.query(UsuarioSistema).filter(UsuarioSistema.username == data.username).first():
        raise HTTPException(status_code=400, detail="El nombre de usuario ya existe")
    user = UsuarioSistema(
        username=data.username, nombre_completo=data.nombre_completo,
        hashed_password=get_password_hash(data.password), rol=data.rol, activo=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.put("/usuarios/{usuario_id}", response_model=UsuarioSistemaOut)
def actualizar_usuario(usuario_id: int, data: UsuarioSistemaUpdate, db: Session = Depends(get_db),
                       _: UsuarioSistema = Depends(require_admin)):
    user = db.query(UsuarioSistema).filter(UsuarioSistema.id == usuario_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    if data.nombre_completo is not None:
        user.nombre_completo = data.nombre_completo
    if data.password is not None:
        user.hashed_password = get_password_hash(data.password)
    if data.rol is not None:
        user.rol = data.rol
    if data.activo is not None:
        user.activo = data.activo
    db.commit()
    db.refresh(user)
    return user

