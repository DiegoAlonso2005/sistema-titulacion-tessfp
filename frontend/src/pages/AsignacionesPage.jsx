
import { useEffect, useState, useCallback } from 'react'
import { asignacionesApi, alumnosApi, docentesApi } from '../api'
import { mensajeError } from '../api/client'
import toast from 'react-hot-toast'
import { useAuth } from '../contexts/AuthContext'
import { Plus, X, Calendar, Search, AlertCircle, CheckCircle, ClipboardList } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

const ESTADO = {
  PENDIENTE: { label: 'Pendiente', color: 'bg-amber-50 text-amber-700 border border-amber-200' },
  CONFIRMADA: { label: 'Confirmada', color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
  REALIZADA: { label: 'Realizada', color: 'bg-slate-50 text-slate-700 border border-slate-200' },
  CANCELADA: { label: 'Cancelada', color: 'bg-rose-50 text-rose-700 border border-rose-200' },
}
const VACIO = {
  docente_asesor_id: '', docente_sinodal1_id: '', docente_sinodal2_id: '',
  fecha: '', hora_inicio: '', hora_fin: '', aula: '', observaciones: '',
}
const fmtHora = (h) => (h || '').slice(0, 5)
const num = (v) => (v ? Number(v) : null)

export default function AsignacionesPage() {
  const { isAdmin } = useAuth()
  const [lista, setLista] = useState([])
  const [docentes, setDocentes] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(VACIO)
  const [fEstado, setFEstado] = useState('')
  const [fFecha, setFFecha] = useState('')
  const [mat, setMat] = useState('')
  const [alumno, setAlumno] = useState(null)
  const [buscando, setBuscando] = useState(false)
  const [errorForm, setErrorForm] = useState('')

  useEffect(() => { docentesApi.listar({ solo_activos: true }).then((r) => setDocentes(r.data)).catch(() => {}) }, [])

  const cargar = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (fEstado) params.estado = fEstado
      if (fFecha) params.fecha = fFecha
      setLista((await asignacionesApi.listar(params)).data)
    } catch (e) { toast.error(mensajeError(e, 'Error al cargar defensas')) }
    finally { setLoading(false) }
  }, [fEstado, fFecha])

  useEffect(() => { cargar() }, [cargar])

  const buscarAlumno = async () => {
    if (!mat.trim()) return
    setBuscando(true)
    try { setAlumno((await alumnosApi.buscarMatricula(mat.trim())).data) }
    catch (e) { setAlumno(null); toast.error(mensajeError(e, 'Alumno no encontrado')) }
    finally { setBuscando(false) }
  }

  const abrirNueva = () => { setForm(VACIO); setAlumno(null); setMat(''); setErrorForm(''); setShowModal(true) }

  const guardar = async (e) => {
    e.preventDefault()
    setErrorForm('')
    if (!alumno) return setErrorForm('Busca y selecciona un alumno por matrícula')
    if (form.hora_fin <= form.hora_inicio) return setErrorForm('La hora de fin debe ser posterior a la de inicio')
    setSaving(true)
    try {
      await asignacionesApi.crear({
        alumno_id: alumno.id,
        docente_asesor_id: num(form.docente_asesor_id),
        docente_sinodal1_id: num(form.docente_sinodal1_id),
        docente_sinodal2_id: num(form.docente_sinodal2_id),
        fecha: form.fecha,
        hora_inicio: form.hora_inicio + ':00',
        hora_fin: form.hora_fin + ':00',
        aula: form.aula || null,
        observaciones: form.observaciones || null,
      })
      toast.success('Defensa programada')
      setShowModal(false); cargar()
    } catch (err) {
      setErrorForm(mensajeError(err, 'Error al programar la defensa')) // se muestra dentro del modal
    } finally { setSaving(false) }
  }

  const cambiarEstado = async (id, estado) => {
    if (estado === 'CANCELADA' && !window.confirm('¿Cancelar esta defensa?')) return
    try { await asignacionesApi.actualizar(id, { estado }); toast.success('Estado actualizado'); cargar() }
    catch (e) { toast.error(mensajeError(e, 'Error al actualizar')) }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Defensas</h1>
          <p className="text-slate-500 text-sm mt-1">Programa y da seguimiento a las defensas de titulación</p>
        </div>
        <button
          onClick={abrirNueva}
          className="bg-gradient-to-r from-red-700 to-rose-600 hover:from-red-800 hover:to-rose-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-md shadow-red-700/30 transition-all flex items-center gap-2 text-sm"
        >
          <Plus size={16} /> Programar defensa
        </button>
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-3 mb-6">
          <select className="input-field w-44" value={fEstado} onChange={(e) => setFEstado(e.target.value)}>
            <option value="">Todos los estados</option>
            {Object.entries(ESTADO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <input type="date" className="input-field w-44" value={fFecha} onChange={(e) => setFFecha(e.target.value)} />
          {(fEstado || fFecha) && <button onClick={() => { setFEstado(''); setFFecha('') }} className="btn-secondary text-sm flex items-center gap-1"><X size={14} /> Limpiar</button>}
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600" /></div>
        ) : lista.length === 0 ? (
          <div className="text-center py-12 text-slate-400"><ClipboardList size={40} className="mx-auto mb-3 opacity-20" /><p className="font-medium">No hay defensas registradas</p></div>
        ) : (
          <div className="space-y-4">
            {lista.map((a) => {
              const est = ESTADO[a.estado]
              const docs = [['Asesor', a.docente_asesor], ['Sinodal 1', a.docente_sinodal1], ['Sinodal 2', a.docente_sinodal2]].filter(([, d]) => d)
              return (
                <div key={a.id} className="bg-white border border-slate-200/80 rounded-2xl p-5 hover:shadow-md hover:border-red-200 transition-all">
                  <div className="flex flex-wrap items-start gap-4">
                    <div className="flex-1 min-w-48">
                      <p className="font-bold text-slate-800 text-base">
                        {a.alumno ? `${a.alumno.apellido_paterno} ${a.alumno.apellido_materno || ''} ${a.alumno.nombre}` : `Alumno ${a.alumno_id}`}
                      </p>
                      <p className="text-sm text-slate-500 mt-1">
                        Matrícula: <span className="font-mono text-red-700 font-semibold">{a.alumno?.matricula}</span>
                        {a.alumno?.modalidad && <> · <span className="font-medium">{a.alumno.modalidad.nombre}</span></>}
                      </p>
                    </div>
                    <div className="text-sm text-slate-700 flex items-center gap-3 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-100">
                      <Calendar size={18} className="text-red-600 flex-shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-800 capitalize">{format(new Date(a.fecha + 'T00:00:00'), "EEEE d 'de' MMMM yyyy", { locale: es })}</p>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">{fmtHora(a.hora_inicio)} — {fmtHora(a.hora_fin)}{a.aula ? <span className="font-sans"> · {a.aula}</span> : ''}</p>
                      </div>
                    </div>
                    <span className={`badge ${est.color}`}>{est.label}</span>
                  </div>

                  {docs.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2 text-xs">
                      {docs.map(([rol, d]) => (
                        <span key={rol} className="bg-red-50/60 text-slate-700 px-3 py-1.5 rounded-lg border border-red-100"><span className="font-semibold text-red-700 mr-1">{rol}:</span> {d.grado_academico ? `${d.grado_academico} ` : ''}{d.apellido_paterno} {d.nombre}</span>
                      ))}
                    </div>
                  )}

                  {(a.estado === 'PENDIENTE' || a.estado === 'CONFIRMADA') && (
                    <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-3">
                      {a.estado === 'PENDIENTE' && (
                        <button onClick={() => cambiarEstado(a.id, 'CONFIRMADA')} className="text-sm btn-secondary py-1.5 px-4 flex items-center justify-center gap-2 hover:border-red-200 hover:bg-red-50 hover:text-red-700"><CheckCircle size={16} /> Confirmar</button>
                      )}
                      {isAdmin() && a.estado === 'CONFIRMADA' && (
                        <button onClick={() => cambiarEstado(a.id, 'REALIZADA')} className="text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-4 py-1.5 rounded-lg transition-colors flex items-center justify-center gap-2"><CheckCircle size={16} /> Marcar realizada</button>
                      )}
                      <button onClick={() => cambiarEstado(a.id, 'CANCELADA')} className="text-sm text-rose-600 hover:bg-rose-50 px-4 py-1.5 rounded-lg transition-colors flex items-center justify-center gap-2 ml-auto font-medium"><X size={16} /> Cancelar</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm bg-slate-900/40 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl animate-scale-in w-full max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden">
            <div className="h-1.5 bg-gradient-to-r from-red-700 via-red-600 to-rose-600" />
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h3 className="font-bold text-slate-900">Programar Defensa</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <form onSubmit={guardar} className="px-6 py-4 space-y-4">
              {errorForm && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-700 flex gap-2">
                  <AlertCircle size={16} className="flex-shrink-0 mt-0.5" /> <span>{errorForm}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-red-700 mb-2 uppercase tracking-wide">1. Alumno (matrícula)</label>
                <div className="flex gap-2">
                  <input className="input-field flex-1 uppercase font-mono" placeholder="Matrícula" value={mat}
                    onChange={(e) => { setMat(e.target.value.toUpperCase()); setAlumno(null) }}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), buscarAlumno())} />
                  <button type="button" onClick={buscarAlumno} disabled={buscando} className="btn-secondary flex items-center gap-1 text-sm"><Search size={14} /> Buscar</button>
                </div>
                {alumno && (
                  <div className="mt-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm">
                    <p className="font-semibold text-emerald-800">{alumno.nombre} {alumno.apellido_paterno} {alumno.apellido_materno}</p>
                    <p className="text-emerald-700 text-xs">Modalidad: {alumno.modalidad?.nombre || 'Sin asignar'} · Estado: {alumno.estado}</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-red-700 mb-2 uppercase tracking-wide">2. Fecha y horario</label>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-3"><label className="block text-xs text-gray-600 mb-1">Fecha *</label><input type="date" required className="input-field" value={form.fecha} onChange={set('fecha')} /></div>
                  <div><label className="block text-xs text-gray-600 mb-1">Inicio *</label><input type="time" required className="input-field" value={form.hora_inicio} onChange={set('hora_inicio')} /></div>
                  <div><label className="block text-xs text-gray-600 mb-1">Fin *</label><input type="time" required className="input-field" value={form.hora_fin} onChange={set('hora_fin')} /></div>
                  <div><label className="block text-xs text-gray-600 mb-1">Aula</label><input className="input-field" placeholder="A-102" value={form.aula} onChange={set('aula')} /></div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-red-700 mb-2 uppercase tracking-wide">3. Docentes</label>
                <p className="text-xs text-gray-500 mb-2">Cada docente debe tener disponibilidad registrada que cubra el horario. El sistema valida empalmes automáticamente.</p>
                {[['Asesor', 'docente_asesor_id'], ['Sinodal 1', 'docente_sinodal1_id'], ['Sinodal 2', 'docente_sinodal2_id']].map(([lbl, k]) => (
                  <div key={k} className="mb-2">
                    <label className="block text-xs text-gray-600 mb-1">{lbl}</label>
                    <select className="input-field" value={form[k]} onChange={set(k)}>
                      <option value="">Sin asignar</option>
                      {docentes.map((d) => <option key={d.id} value={d.id}>{d.grado_academico ? `${d.grado_academico} ` : ''}{d.apellido_paterno} {d.nombre}</option>)}
                    </select>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs text-gray-600 mb-1">Observaciones</label>
                <textarea className="input-field" rows={2} value={form.observaciones} onChange={set('observaciones')} />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving || !alumno} className="btn-primary flex-1">{saving ? 'Verificando…' : 'Programar defensa'}</button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
