"""Seed inicial: 6 modalidades oficiales, 2 usuarios del sistema, 21 docentes oficiales del TESSFP y disponibilidad base."""
from datetime import time
from sqlalchemy.orm import Session
from .models import (
    Modalidad, UsuarioSistema, RolUsuario, Docente,
    Asignacion, DisponibilidadDocente, DiaSemana,
)
from .auth import get_password_hash

MODALIDADES_OFICIALES = [
    ("DUAL", "Titulación en modalidad dual, combinando formación académica y empresarial."),
    ("ESTANCIA", "Titulación mediante estancia profesional en empresa u organización."),
    ("INFORME TÉCNICO", "Elaboración y presentación de un informe técnico documentado."),
    ("PROYECTO DE INNOVACIÓN", "Desarrollo de un proyecto innovador con impacto tecnológico o social."),
    ("RESIDENCIA", "Titulación a través de residencia profesional."),
    ("TESIS", "Investigación y elaboración de tesis para obtención del título."),
]

USUARIOS_INICIALES = [
    ("jefa.division", "Jefa de División — Ing. Informática TESSFEP", "Tessfep2024!", RolUsuario.ADMIN),
    ("secretaria", "Secretaria — División Ing. Informática TESSFEP", "Secretaria2024!", RolUsuario.SECRETARIA),
]

# (grado, nombre, ap. paterno, ap. materno, cédula)
DOCENTES_OFICIALES = [
    ("MTRA.", "Guillermina", "Reyes", "Juárez", "10887470"),
    ("MTRA.", "Ana Luisa", "Ramírez", "Noriega", "9498545"),
    ("ING.", "José Luis", "García", "Morales", "4751841"),
    ("MTRA.", "Martha Patricia", "Sánchez", "Guadarrama", "11923598"),
    ("MTRO.", "Andrés Felipe", "Eguía", "Rodríguez", "9120404"),
    ("ING.", "Lizeth", "José", "Ángeles", "12679972"),
    ("ING.", "Alondra Elvia", "Gaspar", "Bernal", "13048261"),
    ("ING.", "Annel Viridiana", "Franco", "Madrid", "8391295"),
    ("MTRO.", "Miguel Ángel", "López", "Pérez", "14011582"),
    ("ING.", "David", "Martínez", "Eulogio", None),
    ("ING.", "Mayra", "González", "Benigno", "13563397"),
    ("ING.", "Mariana", "Garduño", "Hernández", "14734275"),
    ("ING.", "Cristina", "Rojas", "Cecilio", "13316102"),
    ("ING.", "Belen Guadalupe", "Tapia", "Mondragón", "14869712"),
    ("ING.", "Elizabeth", "Escobar", "López", "13651349"),
    ("MTRO.", "Alex", "Ramírez", "Galindo", "10631069"),
    ("MTRA.", "Azucena", "Hernández", "Crisóstomo", "13709978"),
    ("DR.", "Octavio", "Catarino", "Aguilar", "13722912"),
    ("ING.", "Luis Ángel", "González", "Flores", "12674736"),
    ("DR.", "Jesús Alberto", "García", "Rojas", "11642583"),
    ("MTRA.", "Norma Elsa", "Reyes", "Piña", "14123751"),
]


def seed_docentes(db: Session, force: bool = False) -> None:
    """Inserta de forma idempotente la plantilla oficial de 21 docentes del TESSFP solo si la tabla está vacía."""
    if not force and db.query(Docente).count() > 0:
        return

    if force:
        db.query(Asignacion).update({
            Asignacion.docente_asesor_id: None,
            Asignacion.docente_sinodal1_id: None,
            Asignacion.docente_sinodal2_id: None,
        })
        db.query(DisponibilidadDocente).delete()
        db.query(Docente).delete()
        db.flush()

    docentes_creados = []
    for grado, nombre, ap, am, ced in DOCENTES_OFICIALES:
        doc = Docente(
            grado_academico=grado,
            nombre=nombre,
            apellido_paterno=ap,
            apellido_materno=am,
            cedula_profesional=ced or None,
            correo=None,
            telefono=None,
            especialidad="Ingeniería en Informática",
            activo=True,
        )
        db.add(doc)
        docentes_creados.append(doc)
    db.commit()

    # Sembrar bloques de disponibilidad iniciales solo si la tabla de disponibilidad está vacía
    if db.query(DisponibilidadDocente).count() == 0:
        dias_rotacion = [
            (DiaSemana.LUNES, time(9, 0), time(13, 0), "Horario matutino de asesorías y sinodales"),
            (DiaSemana.MARTES, time(10, 0), time(14, 0), "Evaluación de proyectos de titulación"),
            (DiaSemana.MIERCOLES, time(9, 0), time(13, 0), "Revisiones y comité de titulación"),
            (DiaSemana.JUEVES, time(11, 0), time(15, 0), "Defensas programadas en sala"),
            (DiaSemana.VIERNES, time(9, 0), time(13, 0), "Jurado y actos recepcionales"),
        ]
        for idx, doc in enumerate(docentes_creados[:10]):
            dia, h_ini, h_fin, nota = dias_rotacion[idx % len(dias_rotacion)]
            db.add(DisponibilidadDocente(
                docente_id=doc.id,
                dia_semana=dia,
                hora_inicio=h_ini,
                hora_fin=h_fin,
                disponible=True,
                notas=nota,
            ))
        db.commit()
    print(f"Docentes sembrados: {len(DOCENTES_OFICIALES)}")


def run_seed(db: Session) -> None:
    """Seed idempotente: inserta modalidades, usuarios base y 21 docentes solo si sus tablas están vacías."""
    if db.query(Modalidad).count() == 0:
        for nombre, desc in MODALIDADES_OFICIALES:
            db.add(Modalidad(nombre=nombre, descripcion=desc))
        db.commit()
        print("Modalidades sembradas.")

    if db.query(UsuarioSistema).count() == 0:
        for username, nombre, password, rol in USUARIOS_INICIALES:
            db.add(UsuarioSistema(
                username=username, nombre_completo=nombre,
                hashed_password=get_password_hash(password), rol=rol, activo=True
            ))
        db.commit()
        print("Usuarios sembrados: jefa.division / secretaria")

    if db.query(Docente).count() == 0:
        seed_docentes(db)
