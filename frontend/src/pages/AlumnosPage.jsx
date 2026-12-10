import { useEffect, useState, useCallback } from 'react'
import { alumnosApi, modalidadesApi } from '../api'
import { mensajeError } from '../api/client'
import toast from 'react-hot-toast'
import { useAuth } from '../contexts/AuthContext'
import { Plus, Search, Pencil, Trash2, GraduationCap, X } from 'lucide-react'

const ESTADOS = ['REGISTRADO', 'EN_PROCESO', 'DEFENSA_PROGRAMADA', 'TITULADO', 'RECHAZADO']
const BADGE = {
  REGISTRADO: 'badge-registrado', EN_PROCESO: 'badge-en_proceso', DEFENSA_PROGRAMADA: 'badge-defensa',
  TITULADO: 'badge-titulado', RECHAZADO: 'badge-rechazado',
}
const LABEL = {
  REGISTRADO: 'Registrado', EN_PROCESO: 'En Proceso', DEFENSA_PROGRAMADA: 'Defensa Programada',
  TITULADO: 'Titulado', RECHAZADO: 'Rechazado',
}
const VACIO = {
  matricula: '', nombre: '', apellido_paterno: '', apellido_materno: '', correo: '',
  telefono: '', carrera: 'Ingeniería Informática', modalidad_id: '', periodo: '', observaciones: '', estado: 'REGISTRADO',
}

// Convierte '' en null para que el backend no reciba cadenas vacías
const limpiar = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v === '' ? null : v]))

export default function AlumnosPage() {
  const { isAdmin } = useAuth()
  const [alumnos, setAlumnos] = useState([])
  const [modalidades, setModalidades] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [fMod, setFMod] = useState('')
  const [fEst, setFEst] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(VACIO)
  const [saving, setSaving] = useState(false)
  const [mat, setMat] = useState('')
  const [resultado, setResultado] = useState(null)
  const [buscando, setBuscando] = useState(false)

  const cargar = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (fMod) params.modalidad_id = fMod
      if (fEst) params.estado = fEst
      if (search.trim()) params.busqueda = search.trim()
      setAlumnos((await alumnosApi.listar(params)).data)
    } catch (e) { toast.error(mensajeError(e, 'Error al cargar alumnos')) }
    finally { setLoading(false) }
  }, [fMod, fEst, search])

  // Debounce de 300 ms para no consultar en cada tecla
  useEffect(() => {
    const t = setTimeout(cargar, 300)
    return () => clearTimeout(t)
  }, [cargar])

  useEffect(() => { modalidadesApi.listar().then((r) => setModalidades(r.data)).catch(() => {}) }, [])

  const buscarMatricula = async () => {
    if (!mat.trim()) return
    setBuscando(true)
    try { setResultado((await alumnosApi.buscarMatricula(mat.trim())).data) }
    catch (e) { setResultado(null); toast.error(mensajeError(e, 'Error en la búsqueda')) }
    finally { setBuscando(false) }
  }

  const abrirNuevo = () => { setEditing(null); setForm(VACIO); setShowModal(true) }
  const abrirEditar = (a) => {
    setEditing(a)
    setForm({
      matricula: a.matricula, nombre: a.nombre, apellido_paterno: a.apellido_paterno,
      apellido_materno: a.apellido_materno || '', correo: a.correo || '', telefono: a.telefono || '',
      carrera: a.carrera || 'Ingeniería Informática', modalidad_id: a.modalidad_id || '',
      periodo: a.periodo || '', observaciones: a.observaciones || '', estado: a.estado,
    })
    setShowModal(true)
  }

  const guardar = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = limpiar({ ...form, modalidad_id: form.modalidad_id ? Number(form.modalidad_id) : '' })
      if (editing) {
        const { matricula, ...resto } = payload // la matrícula no se edita
        await alumnosApi.actualizar(editing.id, resto)
        toast.success('Alumno actualizado')
      } else {
        const { estado, ...nuevo } = payload
        await alumnosApi.crear(nuevo)
        toast.success('Alumno registrado')
      }
      setShowModal(false); setResultado(null); cargar()
    } catch (err) { toast.error(mensajeError(err, 'Error al guardar')) }
    finally { setSaving(false) }
  }

  const eliminar = async (a) => {
    if (!window.confirm(`¿Eliminar a ${a.nombre} ${a.apellido_paterno} y sus defensas?`)) return
    try { await alumnosApi.eliminar(a.id); toast.success('Alumno eliminado'); setResultado(null); cargar() }
    catch (e) { toast.error(mensajeError(e, 'Error al eliminar')) }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Alumnos</h1>
          <p className="text-slate-500 text-sm mt-1">Gestión de alumnos a titularse</p>
        </div>
        <button
          onClick={abrirNuevo}
          className="bg-gradient-to-r from-red-700 to-rose-600 hover:from-red-800 hover:to-rose-700 text-white font-bold px-4 py-2.5 rounded-xl shadow-md shadow-red-700/30 transition-all flex items-center gap-2 text-sm"
        >
          <Plus size={16} /> Nuevo alumno
        </button>
      </div>

      <div className="card">
        <h2 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2 uppercase tracking-wide"><Search size={16} className="text-red-700" /> Consulta rápida por matrícula</h2>
        <div className="flex gap-3">
          <input className="input-field max-w-xs uppercase font-mono" placeholder="MATRÍCULA" value={mat}
            onChange={(e) => { setMat(e.target.value.toUpperCase()); setResultado(null) }}
            onKeyDown={(e) => e.key === 'Enter' && buscarMatricula()} />
          <button onClick={buscarMatricula} disabled={buscando} className="btn-primary flex items-center gap-1.5 px-6"><Search size={16} /> Buscar</button>
        </div>
        {resultado && (
          <div className="mt-4 p-5 bg-red-50/50 border border-red-100 rounded-2xl flex items-start justify-between gap-4">
            <div className="text-sm text-slate-700 space-y-1">
              <p className="font-bold text-slate-900 text-base">{resultado.nombre} {resultado.apellido_paterno} {resultado.apellido_materno}</p>
              <p className="text-slate-500">Matrícula: <strong className="font-mono text-slate-800">{resultado.matricula}</strong></p>
              <p className="text-slate-500">Modalidad: <strong className="text-slate-800">{resultado.modalidad?.nombre || 'Sin asignar'}</strong></p>
              <p className="text-slate-500">Período: <strong className="text-slate-800">{resultado.periodo || '—'}</strong></p>
            </div>
            <div className="flex items-center gap-3">
              <span className={BADGE[resultado.estado]}>{LABEL[resultado.estado]}</span>
              <button onClick={() => abrirEditar(resultado)} className="p-2 hover:bg-red-100 text-red-700 rounded-xl transition-colors"><Pencil size={18} /></button>
            </div>
          </div>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-3 p-6 mb-2">
          <div className="relative flex-1 min-w-48">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input-field pl-9" placeholder="Filtrar por nombre o matrícula…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="input-field w-52" value={fMod} onChange={(e) => setFMod(e.target.value)}>
            <option value="">Todas las modalidades</option>
            {modalidades.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </select>
          <select className="input-field w-48" value={fEst} onChange={(e) => setFEst(e.target.value)}>
            <option value="">Todos los estados</option>
            {ESTADOS.map((x) => <option key={x} value={x}>{LABEL[x]}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600" /></div>
        ) : alumnos.length === 0 ? (
          <div className="text-center py-12 text-slate-400"><GraduationCap size={40} className="mx-auto mb-3 opacity-20" /><p className="font-medium">No se encontraron alumnos</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 border-y border-slate-200/80">
                <tr>
                  {['Matrícula', 'Nombre', 'Modalidad', 'Período', 'Estado', 'Acciones'].map((h) => (
                    <th key={h} className="text-left py-3 px-6 text-slate-600 font-semibold text-xs uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alumnos.map((a) => (
                  <tr key={a.id} className="hover:bg-red-50/30 transition-colors">
                    <td className="py-3 px-6 font-mono font-semibold text-red-700">{a.matricula}</td>
                    <td className="py-3 px-6">
                      <p className="font-medium text-slate-800">{a.apellido_paterno} {a.apellido_materno}</p>
                      <p className="text-slate-500 text-xs font-semibold">{a.nombre}</p>
                      <p className="text-slate-400 text-[10px] uppercase tracking-wider mt-1">{a.carrera || 'Ingeniería Informática'}</p>
                    </td>
                    <td className="py-3 px-6 text-slate-600">{a.modalidad?.nombre || <span className="text-slate-400 italic">Sin asignar</span>}</td>
                    <td className="py-3 px-6 text-slate-500">{a.periodo || '—'}</td>
                    <td className="py-3 px-6"><span className={BADGE[a.estado]}>{LABEL[a.estado]}</span></td>
                    <td className="py-3 px-6">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => abrirEditar(a)} className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-700 rounded-lg transition-colors"><Pencil size={16} /></button>
                        {isAdmin() && <button onClick={() => eliminar(a)} className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"><Trash2 size={16} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50">
              <p className="text-xs font-medium text-slate-500">{alumnos.length} alumno(s) listado(s)</p>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm bg-slate-900/40 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl animate-scale-in w-full max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden">
            <div className="h-1.5 bg-gradient-to-r from-red-700 via-red-600 to-rose-600" />
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h3 className="font-bold text-slate-900">{editing ? 'Editar Alumno' : 'Registrar Alumno'}</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <form onSubmit={guardar} className="px-6 py-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Matrícula / No. de Control *</label>
                  <input className="input-field uppercase font-mono" required disabled={!!editing} value={form.matricula}
                    minLength={8} maxLength={12} pattern="\d{8,12}" placeholder="Ej. 2022000100 (10 dígitos)" title="Debe contener entre 8 y 12 dígitos numéricos (ej. 10 dígitos)"
                    onChange={(e) => setForm({ ...form, matricula: e.target.value.toUpperCase() })} />
                </div>
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Nombre(s) *</label><input className="input-field" required value={form.nombre} onChange={set('nombre')} /></div>
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Apellido Paterno *</label><input className="input-field" required value={form.apellido_paterno} onChange={set('apellido_paterno')} /></div>
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Apellido Materno</label><input className="input-field" value={form.apellido_materno} onChange={set('apellido_materno')} /></div>
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Correo</label><input type="email" className="input-field" value={form.correo} onChange={set('correo')} /></div>
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Teléfono</label><input className="input-field" value={form.telefono} onChange={set('telefono')} /></div>
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Período</label><input className="input-field" placeholder="2024-A" value={form.periodo} onChange={set('periodo')} /></div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Carrera / Plan de Estudios</label>
                  <input className="input-field" required value={form.carrera} onChange={set('carrera')} />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Modalidad de titulación</label>
                  <select className="input-field" value={form.modalidad_id} onChange={set('modalidad_id')}>
                    <option value="">Sin asignar</option>
                    {modalidades.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                  </select>
                </div>
                {editing && (
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-gray-700 mb-1">Estado</label>
                    <select className="input-field" value={form.estado} onChange={set('estado')}>
                      {ESTADOS.map((x) => <option key={x} value={x}>{LABEL[x]}</option>)}
                    </select>
                    {(form.estado === 'TITULADO' || form.estado === 'RECHAZADO') && !isAdmin() && (
                      <p className="text-xs text-rose-500 mt-1">Solo la Jefa de División puede asignar este estado</p>
                    )}
                  </div>
                )}
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Observaciones</label>
                  <textarea className="input-field" rows={2} value={form.observaciones} onChange={set('observaciones')} />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Registrar alumno'}</button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
