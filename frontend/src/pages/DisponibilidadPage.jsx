import { useEffect, useState, useCallback } from 'react'
import { disponibilidadApi, docentesApi } from '../api'
import { mensajeError } from '../api/client'
import toast from 'react-hot-toast'
import { Plus, Trash2, Calendar, X, Clock, Sparkles, BadgeCheck } from 'lucide-react'

const VACIO = { docente_id: '', dia_semana: 'Lunes', hora_inicio: '', hora_fin: '', notas: '' }
const fmtHora = (h) => (h || '').slice(0, 5)
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

export default function DisponibilidadPage() {
  const [bloques, setBloques] = useState([])
  const [docentes, setDocentes] = useState([])
  const [loading, setLoading] = useState(true)
  const [fDoc, setFDoc] = useState('')
  const [fDia, setFDia] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(VACIO)

  useEffect(() => {
    docentesApi
      .listar({ solo_activos: true })
      .then((r) => setDocentes(r.data || []))
      .catch(() => {})
  }, [])

  const cargar = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (fDoc) params.docente_id = fDoc
      if (fDia) params.dia_semana = fDia
      const r = await disponibilidadApi.listar(params)
      setBloques(r.data || [])
    } catch (e) {
      toast.error(mensajeError(e, 'Error al cargar disponibilidad'))
    } finally {
      setLoading(false)
    }
  }, [fDoc, fDia])

  useEffect(() => {
    cargar()
  }, [cargar])

  const guardar = async (e) => {
    e.preventDefault()
    if (form.hora_fin <= form.hora_inicio) return toast.error('La hora de fin debe ser posterior a la de inicio')
    setSaving(true)
    try {
      await disponibilidadApi.agregar({
        docente_id: Number(form.docente_id),
        dia_semana: form.dia_semana,
        hora_inicio: form.hora_inicio + ':00',
        hora_fin: form.hora_fin + ':00',
        notas: form.notas || null,
      })
      toast.success('Disponibilidad registrada')
      setShowModal(false)
      setForm(VACIO)
      cargar()
    } catch (err) {
      toast.error(mensajeError(err, 'Error al guardar'))
    } finally {
      setSaving(false)
    }
  }

  const alternar = async (b) => {
    try {
      await disponibilidadApi.actualizar(b.id, { disponible: !b.disponible })
      cargar()
    } catch (e) {
      toast.error(mensajeError(e))
    }
  }

  const eliminar = async (id) => {
    if (!window.confirm('¿Eliminar este bloque de horario?')) return
    try {
      await disponibilidadApi.eliminar(id)
      toast.success('Bloque eliminado')
      cargar()
    } catch (e) {
      toast.error(mensajeError(e))
    }
  }

  const porDocente = bloques.reduce((acc, b) => {
    ;(acc[b.docente_id] ||= { docente: b.docente, bloques: [] }).bloques.push(b)
    return acc
  }, {})

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-semibold mb-2">
            <Sparkles size={12} /> Agenda y Validador de Empalmes
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Disponibilidad Docente
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Bloques horarios semanales para asignación libre de conflictos en jurados de titulación
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-gradient-to-r from-red-700 to-rose-600 hover:from-red-800 hover:to-rose-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-md shadow-red-700/30 transition-all flex items-center gap-2 text-sm self-start sm:self-auto"
        >
          <Plus size={16} /> Agregar disponibilidad
        </button>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <select className="input-field w-64" value={fDoc} onChange={(e) => setFDoc(e.target.value)}>
            <option value="">Todos los docentes ({docentes.length})</option>
            {docentes.map((d) => (
              <option key={d.id} value={d.id}>
                {d.grado_academico ? `${d.grado_academico} ` : ''}
                {d.apellido_paterno} {d.apellido_materno || ''} {d.nombre}
              </option>
            ))}
          </select>
          <select className="input-field w-48" value={fDia} onChange={(e) => setFDia(e.target.value)}>
            <option value="">Todos los días</option>
            {DIAS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          {(fDoc || fDia) && (
            <button
              onClick={() => {
                setFDoc('')
                setFDia('')
              }}
              className="btn-secondary text-xs"
            >
              <X size={14} /> Limpiar filtros
            </button>
          )}
          <span className="ml-auto text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-full">
            {bloques.length} bloque(s) activo(s)
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600" />
          </div>
        ) : Object.keys(porDocente).length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <Calendar size={40} className="mx-auto mb-2 opacity-40" />
            <p className="font-semibold text-slate-600">No hay bloques de disponibilidad registrados</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Object.entries(porDocente).map(([id, { docente, bloques: bl }]) => (
              <div
                key={id}
                className="border border-slate-200/80 rounded-2xl overflow-hidden bg-white shadow-2xs hover:shadow-md hover:border-red-200 transition-all"
              >
                <div className="bg-gradient-to-r from-slate-50 via-red-50/40 to-rose-50/30 px-4 py-3 flex items-center gap-3 border-b border-slate-200/70">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-red-700 to-red-900 text-white flex items-center justify-center text-xs font-bold shadow-sm shadow-red-900/20">
                    {docente?.nombre?.[0]}
                    {docente?.apellido_paterno?.[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 text-sm truncate">
                      {docente?.grado_academico ? `${docente.grado_academico} ` : ''}
                      {docente?.nombre} {docente?.apellido_paterno} {docente?.apellido_materno || ''}
                    </p>
                    {docente?.cedula_profesional && (
                      <p className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                        <BadgeCheck size={11} className="text-red-600" /> Cédula: {docente.cedula_profesional}
                      </p>
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
                    {bl.length} horario(s)
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {bl.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-slate-50/80 transition-colors"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 bg-red-50 border border-red-100 px-2.5 py-1 rounded-lg w-28 justify-center">
                        <Calendar size={12} /> {b.dia_semana}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                        <Clock size={12} className="text-slate-500" />
                        {fmtHora(b.hora_inicio)} — {fmtHora(b.hora_fin)}
                      </span>
                      {b.notas && <span className="text-xs text-slate-400 truncate max-w-[180px]">{b.notas}</span>}
                      <button
                        onClick={() => alternar(b)}
                        title="Clic para cambiar estado"
                        className={`badge ml-auto cursor-pointer ${
                          b.disponible
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {b.disponible ? 'Disponible' : 'No disponible'}
                      </button>
                      <button
                        onClick={() => eliminar(b.id)}
                        className="p-1.5 hover:bg-rose-50 rounded-lg text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm bg-slate-900/40 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 animate-scale-in w-full max-w-md overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-red-700 via-red-600 to-rose-600" />
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">Agregar Bloque de Disponibilidad</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={guardar} className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Docente *</label>
                <select
                  required
                  className="input-field"
                  value={form.docente_id}
                  onChange={(e) => setForm({ ...form, docente_id: e.target.value })}
                >
                  <option value="">Seleccionar docente…</option>
                  {docentes.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.grado_academico ? `${d.grado_academico} ` : ''}
                      {d.apellido_paterno} {d.apellido_materno || ''} {d.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Día de la semana *</label>
                <select
                  required
                  className="input-field"
                  value={form.dia_semana}
                  onChange={(e) => setForm({ ...form, dia_semana: e.target.value })}
                >
                  {DIAS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hora inicio *</label>
                  <input
                    type="time"
                    required
                    className="input-field"
                    value={form.hora_inicio}
                    onChange={(e) => setForm({ ...form, hora_inicio: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hora fin *</label>
                  <input
                    type="time"
                    required
                    className="input-field"
                    value={form.hora_fin}
                    onChange={(e) => setForm({ ...form, hora_fin: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notas / Observaciones</label>
                <input
                  className="input-field"
                  placeholder="Ej. Horario exclusivo para sinodalías"
                  value={form.notas}
                  onChange={(e) => setForm({ ...form, notas: e.target.value })}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? 'Guardando…' : 'Guardar bloque'}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
