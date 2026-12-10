"""Prueba de humo del backend. Usa una BD temporal; no toca titulacion.db.
Uso:  venv\\Scripts\\python.exe smoke_test.py   (desde la carpeta backend)
"""
import os
import tempfile

os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(tempfile.mkdtemp(), "t.db").replace("\\", "/")

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402

FALLAS = []


def check(nombre, cond, extra=""):
    print(("OK    " if cond else "FALLA ") + nombre + (f"  -> {extra}" if (extra and not cond) else ""))
    if not cond:
        FALLAS.append(nombre)


with TestClient(app) as c:
    def login(u, p):
        r = c.post("/auth/login", json={"username": u, "password": p})
        return r, ({"Authorization": f"Bearer {r.json()['access_token']}"} if r.status_code == 200 else {})

    r, J = login("jefa.division", "Tessfep2024!")
    check("login jefa", r.status_code == 200 and r.json()["rol"] == "ADMIN", r.text)
    r, S = login("secretaria", "Secretaria2024!")
    check("login secretaria", r.status_code == 200 and r.json()["rol"] == "SECRETARIA", r.text)
    check("login incorrecto => 401", login("secretaria", "mal")[0].status_code == 401)
    check("sin token => 401", c.get("/alumnos").status_code == 401)

    mods = c.get("/modalidades", headers=J).json()
    check("6 modalidades oficiales", sorted(m["nombre"] for m in mods) == sorted(
        ["DUAL", "ESTANCIA", "INFORME TÉCNICO", "PROYECTO DE INNOVACIÓN", "RESIDENCIA", "TESIS"]))
    tesis = next(m["id"] for m in mods if m["nombre"] == "TESIS")

    # Alumnos
    a = c.post("/alumnos", headers=S, json={"matricula": " 20220001 ", "nombre": "Ana", "apellido_paterno": "Lopez", "modalidad_id": tesis})
    check("crear alumno (matricula normalizada)", a.status_code == 201 and a.json()["matricula"] == "20220001", a.text)
    aid = a.json()["id"]
    check("matricula duplicada => 400", c.post("/alumnos", headers=S, json={"matricula": "20220001", "nombre": "X", "apellido_paterno": "Y"}).status_code == 400)
    check("modalidad inexistente => 400", c.post("/alumnos", headers=S, json={"matricula": "20220002", "nombre": "X", "apellido_paterno": "Y", "modalidad_id": 999}).status_code == 400)
    check("buscar por matricula", c.get("/alumnos/matricula/20220001", headers=S).status_code == 200)
    check("matricula inexistente => 404", c.get("/alumnos/matricula/NOEXISTE", headers=S).status_code == 404)
    check("secretaria no puede TITULADO => 403", c.put(f"/alumnos/{aid}", headers=S, json={"estado": "TITULADO"}).status_code == 403)
    b = c.post("/alumnos", headers=S, json={"matricula": "20220003", "nombre": "Beto", "apellido_paterno": "Ruiz", "modalidad_id": tesis}).json()
    sin_mod = c.post("/alumnos", headers=S, json={"matricula": "20220004", "nombre": "Cai", "apellido_paterno": "Paz"}).json()

    # Docentes + disponibilidad
    d = [c.post("/docentes", headers=S, json={"nombre": n, "apellido_paterno": "Doc"}).json()["id"] for n in ("D1", "D2", "D3", "D4")]
    F = "2030-05-10" # 2030-05-10 is Friday (Viernes)
    DIA = "Viernes"
    r = c.post("/disponibilidad", headers=S, json={"docente_id": d[0], "dia_semana": DIA, "hora_inicio": "09:00:00", "hora_fin": "13:00:00"})
    check("crear disponibilidad", r.status_code == 201, r.text)
    check("disponibilidad solapada => 409", c.post("/disponibilidad", headers=S, json={"docente_id": d[0], "dia_semana": DIA, "hora_inicio": "12:00:00", "hora_fin": "14:00:00"}).status_code == 409)
    check("hora fin <= inicio => 422", c.post("/disponibilidad", headers=S, json={"docente_id": d[0], "dia_semana": DIA, "hora_inicio": "12:00:00", "hora_fin": "11:00:00"}).status_code == 422)
    for i in (1, 2, 3):
        c.post("/disponibilidad", headers=S, json={"docente_id": d[i], "dia_semana": DIA, "hora_inicio": "09:00:00", "hora_fin": "13:00:00"})

    def prog(alumno, ases, s1, s2, ini, fin, aula=None):
        return c.post("/asignaciones", headers=S, json={"alumno_id": alumno, "docente_asesor_id": ases, "docente_sinodal1_id": s1,
                                                         "docente_sinodal2_id": s2, "fecha": F, "hora_inicio": ini, "hora_fin": fin, "aula": aula})

    r = prog(aid, d[0], d[1], d[2], "10:00:00", "11:00:00", "A-1")
    check("programar defensa valida", r.status_code == 201, r.text)
    asig = r.json()["id"] if r.status_code == 201 else None
    check("alumno => DEFENSA_PROGRAMADA", c.get(f"/alumnos/{aid}", headers=S).json()["estado"] == "DEFENSA_PROGRAMADA")
    check("empalme de docente => 409", prog(b["id"], d[0], d[3], None, "10:30:00", "11:30:00").status_code == 409)
    check("empalme de aula => 409", prog(b["id"], d[3], None, None, "10:30:00", "11:30:00", "A-1").status_code == 409)
    check("docente repetido => 400", prog(b["id"], d[3], d[3], None, "12:00:00", "12:30:00").status_code == 400)
    check("fuera de disponibilidad => 409", prog(b["id"], d[3], None, None, "14:00:00", "15:00:00").status_code == 409)
    check("alumno sin modalidad => 400", prog(sin_mod["id"], d[3], None, None, "12:00:00", "12:30:00").status_code == 400)
    check("alumno con defensa activa => 400", prog(aid, d[3], None, None, "12:00:00", "12:30:00").status_code == 400)
    check("horario contiguo permitido", prog(b["id"], d[0], None, None, "11:00:00", "12:00:00").status_code == 201)

    # Estados
    check("secretaria no marca REALIZADA => 403", c.put(f"/asignaciones/{asig}", headers=S, json={"estado": "REALIZADA"}).status_code == 403)
    check("cancelar defensa", c.put(f"/asignaciones/{asig}", headers=S, json={"estado": "CANCELADA"}).status_code == 200)
    check("alumno => EN_PROCESO", c.get(f"/alumnos/{aid}", headers=S).json()["estado"] == "EN_PROCESO")
    r = prog(aid, d[0], d[1], d[2], "10:00:00", "11:00:00", "A-1")
    check("reprogramar tras cancelar (libera docentes)", r.status_code == 201, r.text)
    c.put(f"/asignaciones/{r.json()['id']}", headers=S, json={"estado": "CONFIRMADA"})
    check("jefa marca REALIZADA", c.put(f"/asignaciones/{r.json()['id']}", headers=J, json={"estado": "REALIZADA"}).status_code == 200)
    check("alumno => TITULADO", c.get(f"/alumnos/{aid}", headers=S).json()["estado"] == "TITULADO")

    # Permisos de borrado y dashboard
    check("secretaria no elimina alumno => 403", c.delete(f"/alumnos/{aid}", headers=S).status_code == 403)
    check("docente con defensas no se elimina => 409", c.delete(f"/docentes/{d[0]}", headers=J).status_code == 409)
    st = c.get("/dashboard/stats", headers=J)
    check("dashboard", st.status_code == 200 and st.json()["total_alumnos"] == 3 and st.json()["por_estado"]["TITULADO"] == 1, st.text)
    check("jefa elimina alumno", c.delete(f"/alumnos/{sin_mod['id']}", headers=J).status_code == 204)

print()
print("RESULTADO:", "TODO OK" if not FALLAS else f"{len(FALLAS)} fallas -> {FALLAS}")
raise SystemExit(1 if FALLAS else 0)

