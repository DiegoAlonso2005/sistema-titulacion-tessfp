from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from .database import engine, SessionLocal, Base, IS_SQLITE
from . import models  # noqa: F401  (registra las tablas en Base.metadata)
from .seed import run_seed
from .routers import auth, alumnos, modalidades, docentes, disponibilidad, asignaciones, dashboard


from sqlalchemy import inspect


def _ensure_schema_current():
    """Crea todas las tablas automáticamente; solo en SQLite local recrea si faltan columnas legadas."""
    if IS_SQLITE:
        insp = inspect(engine)
        tables = set(insp.get_table_names())
        if "docentes" in tables:
            doc_cols = {c["name"] for c in insp.get_columns("docentes")}
            disp_cols = {c["name"] for c in insp.get_columns("disponibilidad_docente")} if "disponibilidad_docente" in tables else set()
            alu_cols = {c["name"] for c in insp.get_columns("alumnos")} if "alumnos" in tables else set()
            if not ({"grado_academico", "cedula_profesional"} <= doc_cols and "dia_semana" in disp_cols and "carrera" in alu_cols):
                Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    _ensure_schema_current()
    db = SessionLocal()
    try:
        run_seed(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Sistema de Titulación — TESSFEP",
    description="API REST para la gestión de titulación de Ingeniería en Informática (TESSFEP).",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth, modalidades, alumnos, docentes, disponibilidad, asignaciones, dashboard):
    app.include_router(r.router)


@app.get("/", tags=["Root"])
def root():
    return {"sistema": "Sistema de Titulación TESSFEP", "version": "1.0.0", "docs": "/docs"}

